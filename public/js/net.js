// Host-authoritative co-op networking. One lobby protocol over interchangeable links:
//   web   - the game's own site: direct WebRTC, introduced (and if need be carried) by the site's /ws room
//   rtc   - PeerJS data channels, for a plain static host     room - claude.ai artifact rooms (presence only)     local - BroadcastChannel (?net=local)
// Every participant keeps ONE small absolute document current ("doc"); a link's only job is to show it to the others. Docs may be
// dropped or coalesced at any time, so nothing here depends on seeing every one. Everything received is untrusted.
// Host doc:  { v, b, h:claimTime, p:[[peer,slot,name,ready,ping,echoT,hold]...], x:[rejected peers], q:stateSeq, s:state }
// Guest doc: { v, b, n:name, r:0|1, o:host peer, t:clock ms, g:ping, i:[seq,mx,my,aim,fireHeld,fireCount,mineCount,skillCount,aimDist] }
import { MAX_PLAYERS, PLAYER } from './const.js';

const VER = 6, MAX_BYTES = 4096, FLUSH_MS = 33, BEAT_MS = 500, STALE_MS = 600, GONE_MS = 12000, LEFT_GRACE_MS = 1500;
const ROOM_WAIT_MS = 8000, FIND_HOST_MS = 12000, ADMIT_MS = 8000;
const ALPHABET = 'bcdfghjkmnpqrstvwxz';   // no look-alikes, no vowels (so no accidental words)
const PEERJS = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
const PEERJS_SRI = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
const RTC_PREFIX = 'gravetread-v1-';
const now = () => performance.now();
const enc = new TextEncoder(), bytes = v => enc.encode(JSON.stringify(v)).length;
const fail = (code, message) => Object.assign(new Error(message), { code });
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const isCount = v => Number.isSafeInteger(v) && v >= 0;
const isPeer = v => typeof v === 'string' && v.length > 0 && v.length <= 64;
const cleanPick = v => (Array.isArray(v) ? v : []).slice(0, 4).map(n => Number.isInteger(n) ? Math.min(9999, Math.max(0, n)) : 0);   // up to four small whole numbers
const HOLD_TAP_MS = 140, AIM_FAR = 30;      // no shot lands further away than the arena is wide
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function cleanName(s) {
  const chars = Array.from(String(s ?? '').slice(0, 200).replace(/\s+/gu, ' ').replace(/\p{C}/gu, '').trim());
  let out = '';
  for (const c of chars) { if ((out + c).length > 16) break; out += c; }
  return out.trim() || 'Wanderer';
}
export function normalizeCode(s) {   // accepts any case, stray spaces, or a whole pasted invite link
  const str = String(s ?? '').trim(), m = /#join-([a-z]{4})$/i.exec(str);
  const c = (m ? m[1] : str.replace(/[\s-]/g, '')).toLowerCase();
  return /^[a-z]{4}$/.test(c) ? c : null;
}
export function joinCodeFromHash(hash = globalThis.location?.hash) {
  const m = /^#join-([a-z]{4})$/i.exec(hash || '');
  return m ? m[1].toLowerCase() : null;
}
export const inviteLink = (base, code) => String(base).split('#')[0] + '#join-' + code;
export function onJoinHash(fn) {     // fn(code) whenever the address changes to an invite; returns an unsubscribe
  const h = () => { const c = joinCodeFromHash(); if (c) fn(c); };
  addEventListener('hashchange', h);
  return () => removeEventListener('hashchange', h);
}
const makeCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => ALPHABET[n % ALPHABET.length]).join('');

// ---- links: open(code, isHost, cb, opts) -> { me, set(doc, important), close() };  cb = { doc(peer,doc), left(peer), dead(message) }

async function openRoom(ns, code, isHost, cb) {
  let room, offs = [], keys = new Set(), last = null, closed = false, retries = 0;
  const send = doc => {
    const patch = { ...doc };
    for (const k of keys) if (!(k in doc)) patch[k] = null;
    keys = new Set(Object.keys(doc));
    room.presence(patch).catch(e => { if (e?.code === 'invalid_argument') console.warn('net: presence refused:', e.message); });
  };
  const lost = async e => {
    if (closed) return;
    offs.forEach(f => f()); offs = [];
    if (['limit_reached', 'upstream_error'].includes(e?.code) && retries++ < 3) {
      await sleep(1000);
      if (closed) return;
      try { await enter(); if (last && !closed) send(last); return; } catch (err) { return lost(err); }
    }
    cb.dead('The connection was closed.');
  };
  const enter = async () => {
    const r = await ns.join('gt-' + code);
    if (closed) { r.leave().catch(() => {}); return; }
    room = r; keys = new Set();
    offs.push(r.onPeers(ch => {
      if (closed) return;
      for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab && p.kind !== 'agent') cb.doc(p.peer, p.presence);
      for (const p of ch.left) if (!p.sameTab) cb.left(p.peer);
    }, lost));
  };
  try { await enter(); }
  catch (e) { throw fail(e?.code === 'not_permitted' ? 'unavailable' : 'network', 'Could not open the room. Try again in a moment.'); }
  // our own label shows up in peers() once the platform has answered
  let me = null;
  for (let i = 0; i < 100 && !(me = room.peers().find(p => p.sameTab)?.peer); i++) await sleep(50);
  const close = () => { closed = true; offs.forEach(f => f()); room.leave().catch(() => {}); };
  if (!me) { close(); throw fail('network', 'The room did not answer. Try again in a moment.'); }
  // the label may change when the room is entered again after a drop
  return { get me() { return me = room.peers().find(p => p.sameTab)?.peer || me; }, close, set(doc) { last = doc; if (!closed) send(doc); } };
}

async function openLocal(code, isHost, cb) {
  const me = 'l' + makeCode() + makeCode(), ch = new BroadcastChannel('gravetread-' + code);
  let last = null;
  ch.onmessage = ({ data: m }) => {
    if (!isObj(m) || !isPeer(m.p) || m.p === me) return;
    if (m.bye) return cb.left(m.p);
    if (m.hi) { if (last) ch.postMessage({ p: me, d: last }); return; }
    if (isObj(m.d) && bytes(m.d) <= MAX_BYTES) cb.doc(m.p, m.d);
  };
  const bye = () => ch.postMessage({ p: me, bye: 1 });
  addEventListener('pagehide', bye);
  ch.postMessage({ p: me, hi: 1 });
  return { me, set(doc) { last = doc; ch.postMessage({ p: me, d: doc }); }, close() { bye(); removeEventListener('pagehide', bye); ch.close(); } };
}

let peerLib = null;
function loadPeerJs() {
  if (globalThis.Peer) return Promise.resolve(globalThis.Peer);
  return peerLib ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = PEERJS; s.crossOrigin = 'anonymous'; s.integrity = PEERJS_SRI;
    s.onload = () => globalThis.Peer ? res(globalThis.Peer) : rej(fail('network', 'The connection library did not load.'));
    s.onerror = () => { peerLib = null; s.remove(); rej(fail('network', 'The connection library did not load.')); };
    document.head.append(s);
  });
}
async function openRtc(code, isHost, cb, opts) {
  const Peer = await loadPeerJs(), hostId = RTC_PREFIX + code;
  const peer = isHost ? new Peer(hostId, opts.peerOptions || {}) : new Peer(opts.peerOptions || {});
  const far = new Map();   // peer id -> { lobby, state }: a reliable and an unordered channel
  let closed = false, last = null, ready = false;
  const put = (c, doc) => { if (c?.open && !(c.dataChannel?.bufferedAmount > 16384)) { try { c.send(doc); return true; } catch { /* closing */ } } return false; };
  const push = (f, doc, important) => { if (!put(f.state, doc) || important) { if (f.lobby?.open) try { f.lobby.send(doc); } catch { /* closing */ } } };
  const attach = c => {
    const id = c.peer, label = c.label === 'state' ? 'state' : 'lobby';
    if (!far.has(id)) { if (far.size >= MAX_PLAYERS + 4) { c.close(); return; } far.set(id, {}); }
    const f = far.get(id); f[label] = c;
    c.on('open', () => { if (last) push(f, last, true); });
    c.on('data', d => { if (!closed && isObj(d) && bytes(d) <= MAX_BYTES) cb.doc(id, d); });
    const gone = () => { if (closed || far.get(id) !== f || f[label] !== c) return; delete f[label]; if (label === 'lobby') { far.delete(id); cb.left(id); } };
    c.on('close', gone); c.on('error', gone);
  };
  const close = () => { closed = true; removeEventListener('pagehide', close); peer.destroy(); };
  addEventListener('pagehide', close);
  await new Promise((res, rej) => {
    const to = setTimeout(() => rej(fail('network', 'The matchmaking server did not answer.')), 10000);
    peer.on('open', () => { clearTimeout(to); if (!ready) { ready = true; res(); } });
    peer.on('error', e => {
      if (closed) return;
      if (e.type === 'peer-unavailable') return cb.nohost?.();
      if (!ready) { clearTimeout(to); rej(e.type === 'unavailable-id' ? fail('taken', 'Code in use') : fail('network', 'Could not reach the matchmaking server.')); }
    });
  }).catch(e => { close(); throw e; });
  // losing the broker does not hurt open channels, but the host needs it for later joiners
  peer.on('disconnected', () => { if (!closed && isHost) setTimeout(() => { if (!closed && peer.disconnected) peer.reconnect(); }, 2000); });
  if (isHost) peer.on('connection', attach);
  else for (const [label, reliable] of [['lobby', true], ['state', false]]) attach(peer.connect(hostId, { label, reliable, serialization: 'json' }));
  return { me: peer.id, close, set(doc, important) { last = doc; for (const f of far.values()) push(f, doc, important); } };
}

// The site's own room server introduces the browsers. Until a direct channel is up, and whenever it goes quiet, docs travel through the
// server instead, so a blocked or flaky network costs some latency but never the game. Doc counters make duplicates harmless.
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const QUIET_MS = 900, REDIAL_MS = 6000;
const token = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');
async function openWeb(code, isHost, cb, opts) {
  const me = token(), key = token(), far = new Map(), base = location.origin.replace(/^http/, 'ws');
  const relayOnly = opts.relayOnly || new URLSearchParams(location.search).has('relay');
  let ws = null, hostId = null, closed = false, last = null, tries = 0;
  const tell = m => { if (ws?.readyState === 1 && ws.bufferedAmount < 32768) ws.send(JSON.stringify(m)); };
  const direct = f => f.state?.readyState === 'open' && now() - f.heard < QUIET_MS;
  const shut = f => { clearTimeout(f.redial); const pc = f.pc; f.pc = f.state = f.lobby = null; pc?.close(); };

  function peerFor(id) {
    let f = far.get(id);
    if (!f) { if (far.size >= MAX_PLAYERS + 4) return null; far.set(id, f = { id, pc: null, state: null, lobby: null, heard: 0, deaf: -1e9, ice: [], sid: '' }); }
    return f;
  }
  function useChannel(f, pc, ch) {
    if (ch.label !== 'state' && ch.label !== 'lobby') return ch.close();
    f[ch.label] = ch;
    ch.onopen = () => { if (f.pc !== pc) return; f.heard = now(); if (last) try { ch.send(JSON.stringify(last)); } catch { /* closing */ } };
    ch.onmessage = ({ data }) => {
      if (closed || f.pc !== pc || typeof data !== 'string' || data.length > MAX_BYTES) return;
      let d; try { d = JSON.parse(data); } catch { return; }
      f.heard = now(); cb.doc(f.id, d);
    };
  }
  function newPc(f, sid) {
    shut(f); f.sid = sid; f.ice = [];
    const pc = f.pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = e => { if (e.candidate && f.pc === pc) tell({ t: 'sig', to: [f.id], d: { sid, ice: e.candidate.toJSON() } }); };
    pc.onconnectionstatechange = () => { if (f.pc === pc && ['failed', 'closed'].includes(pc.connectionState)) { shut(f); again(f); } };
    pc.ondatachannel = e => useChannel(f, pc, e.channel);
    return pc;
  }
  function again(f) { if (!isHost && !closed) { clearTimeout(f.redial); f.redial = setTimeout(() => dial(f), REDIAL_MS); } }
  async function dial(f) {                  // always the guest: exactly one side makes the offer
    if (closed || relayOnly || !window.RTCPeerConnection || direct(f)) return;
    const sid = token(), pc = newPc(f, sid);
    useChannel(f, pc, pc.createDataChannel('state', { ordered: false, maxRetransmits: 0 }));
    useChannel(f, pc, pc.createDataChannel('lobby'));
    try { await pc.setLocalDescription(); if (f.pc === pc) tell({ t: 'sig', to: [f.id], d: { sid, sdp: pc.localDescription.toJSON() } }); } catch { /* retried below */ }
    f.redial = setTimeout(() => { if (f.pc === pc && !direct(f)) dial(f); }, 15000);
  }
  async function signal(f, d) {
    if (!isObj(d) || typeof d.sid !== 'string' || relayOnly || !window.RTCPeerConnection) return;
    try {
      if (d.sdp?.type === 'offer' && isHost) {
        const pc = newPc(f, d.sid); await pc.setRemoteDescription(d.sdp); await pc.setLocalDescription();
        if (f.pc !== pc) return;
        tell({ t: 'sig', to: [f.id], d: { sid: d.sid, sdp: pc.localDescription.toJSON() } });
      } else if (d.sid !== f.sid || !f.pc) return;
      else if (d.sdp?.type === 'answer' && !isHost) await f.pc.setRemoteDescription(d.sdp);
      else if (d.ice) { if (f.pc.remoteDescription) await f.pc.addIceCandidate(d.ice); else f.ice.push(d.ice); return; }
      for (const c of f.ice.splice(0)) await f.pc?.addIceCandidate(c);
    } catch (e) { console.warn('net: direct connection attempt failed:', e.message); }
  }
  const send = (doc, important) => {
    const relay = [], text = JSON.stringify(doc);
    for (const f of far.values()) {
      if (f.state?.readyState === 'open' && f.state.bufferedAmount < 16384) try { f.state.send(text); } catch { /* closing */ }
      if (important && f.lobby?.readyState === 'open') try { f.lobby.send(text); } catch { /* closing */ }
      if (!direct(f) || now() - f.deaf < QUIET_MS) relay.push(f.id);
    }
    if (relay.length) tell({ t: 'doc', to: relay, d: doc });
  };
  function connect() {
    return new Promise((res, rej) => {
      const sock = ws = new WebSocket(`${base}/ws/${code}?id=${me}&key=${key}${isHost ? '&host=1' : ''}`);
      const to = setTimeout(() => sock.close(), 10000);
      sock.onmessage = ({ data }) => {
        let m; try { m = JSON.parse(data); } catch { return; }
        if (closed || ws !== sock || !isObj(m)) return;
        if (m.t === 'hi') {
          clearTimeout(to); tries = 0; hostId = m.host;
          if (!isHost) { const f = peerFor(hostId); if (!direct(f)) dial(f); }
          if (last) send(last, true);
          return res();
        }
        if (!isPeer(m.from) || (!isHost && m.from !== hostId)) return;
        if (m.t === 'left') { const f = far.get(m.from); if (f && (m.bye || !direct(f))) { shut(f); if (isHost) far.delete(m.from); cb.left(m.from); } return; }
        const f = peerFor(m.from); if (!f) return;
        if (m.t === 'sig') signal(f, m.d);
        else if (m.t === 'doc' && isObj(m.d) && data.length <= MAX_BYTES + 200) { f.deaf = now(); cb.doc(m.from, m.d); }   // the other side relays, so it does not hear us directly
      };
      sock.onclose = e => {
        clearTimeout(to);
        const why = e.code === 4409 ? fail('taken', 'Code in use') : e.code === 4404 ? fail('nohost', 'No open crew answers to that code.')
          : e.code === 4429 ? fail('full', 'That crew is already full.') : fail('network', 'Could not reach the game server. Try again in a moment.');
        rej(why);
        if (!closed && ws === sock && hostId) setTimeout(() => { if (!closed && ws === sock) connect().catch(() => {}); }, Math.min(8000, 400 * 2 ** tries++));   // direct channels carry on meanwhile
      };
    });
  }
  const close = () => { closed = true; removeEventListener('pagehide', close); for (const f of far.values()) shut(f); ws?.close(4000); };
  addEventListener('pagehide', close);
  try { await connect(); } catch (e) { close(); throw e; }
  return { me, close, set(doc, important) { last = doc; if (!closed) send(doc, important); },
    path: () => { const l = [...far.values()]; return !l.length ? '' : l.every(direct) ? 'direct' : 'relay'; } };
}

// ---- lobby and session logic, the same on every link

let beat = 0, inputSeq = 0, stateSeq = 0, fireCount = 0, mineCount = 0, skillCount = 0;   // page-wide, so they never run backwards on a rejoin

/** opts: onStatus({kind,note}); for tests: drop (0..1 share of incoming docs to lose), peerOptions (PeerJS broker options) */
export function createNet({ onStatus, drop = 0, peerOptions } = {}) {
  const handlers = new Map();
  const emit = (ev, ...a) => { for (const f of [...(handlers.get(ev) || [])]) try { f(...a); } catch (e) { console.error(e); } };
  let S = null;            // current session
  let myPick = [];
  let gen = 0;             // bumped by host/join/leave so that a superseded attempt gives up
  let status = null, detecting = null, roomNs = null;

  const setStatus = (kind, note = '') => {
    const changed = !status || status.kind !== kind || status.note !== note;
    status = { kind, note };
    if (changed) onStatus?.({ ...status });
  };
  function detect() {
    if (new URLSearchParams(location.search).get('net') === 'local') { setStatus('local', 'Local test mode: open a second tab.'); return Promise.resolve(); }
    if (!window.claude?.use) {
      return fetch('/ws', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => '').then(t => {
        if (t === 'gravetread') setStatus('web');
        else if (window.RTCPeerConnection) setStatus('rtc');
        else setStatus(null, 'This browser cannot connect to other players.');
      });
    }
    const off = 'Co-op is played on the game\'s own site, with no account needed: https://aislopu.gravetread.workers.dev';
    const settled = Promise.resolve(window.claude.use('room')).catch(() => null).then(async ns => {
      if (!ns || typeof ns.join !== 'function') return setStatus(null, off);
      let dead = false;
      const live = new Promise(res => {
        ns.onConnection(c => { if (c) res(); }, () => { dead = true; roomNs = null; setStatus(null, off); res(); });
      });
      await Promise.race([live, sleep(4000)]);
      if (!dead) { roomNs = ns; setStatus('room'); }
    });
    return Promise.race([settled, sleep(ROOM_WAIT_MS).then(() => { if (!status) setStatus(null, 'Still reaching for other players...'); })]);
  }
  async function available() { await (detecting ||= detect()); return { ...status }; }

  const flushMs = () => ['web', 'rtc'].includes(status?.kind) ? 15 : FLUSH_MS;   // presence is limited to 30 a second, direct channels are not
  const openLink = (kind, code, isHost, cb) =>
    kind === 'web' ? openWeb(code, isHost, cb, {}) : kind === 'room' ? openRoom(roomNs, code, isHost, cb) : kind === 'rtc' ? openRtc(code, isHost, cb, { peerOptions }) : openLocal(code, isHost, cb);

  function newSession(role, code, name) {
    return { role, code, name, ready: false, pick: myPick, link: null, claim: 0, mySlot: role === 'host' ? 0 : -1, list: [],
      guests: new Map(), refused: new Map(), oldSlots: new Map(), state: undefined, stateN: 0,            // host
      hosts: new Map(), hostPeer: null, input: null, prevIn: {}, ping: 0, lastEcho: -1, seenState: -1, rosterAt: 0,   // guest
      lastFlush: -1e9, timer: 0, tick: 0, tickAt: now(), sig: '', pingAt: 0, wait: null };
  }
  function start(s) { S = s; s.tickAt = now(); s.tick = setInterval(() => onTick(s), BEAT_MS); }
  function stop(s) {
    if (!s) return;
    clearInterval(s.tick); clearTimeout(s.timer); s.link?.close(); s.link = null;
    if (S === s) S = null;
  }
  function closeWith(s, code, reason) {
    if (S !== s) return;
    if (s.wait) return s.wait.rej(fail(code, reason));   // still joining: the join() promise tells it
    stop(s); gen++;
    emit('players', []); emit('closed', { code, reason });
  }

  // -- sending
  function buildDoc(s) {
    const t = now();
    if (s.role === 'guest') {
      const d = { v: VER, b: ++beat, n: s.name, r: s.ready ? 1 : 0, c: s.pick, t: Math.round(t), g: Math.round(s.ping) };
      if (s.hostPeer) d.o = s.hostPeer;
      if (s.input) d.i = s.input;
      return d;
    }
    const p = [[s.link.me, 0, s.name, s.ready ? 1 : 0, 0, 0, 0, s.pick]];
    for (const [peer, g] of s.guests) p.push([peer, g.slot, g.name, g.ready ? 1 : 0, g.ping, g.t, Math.round(t - g.tAt), g.pick]);
    const d = { v: VER, b: ++beat, h: s.claim, p };
    if (s.refused.size) d.x = [...s.refused.keys()].slice(-4);
    if (s.state !== undefined) { d.q = s.stateN; d.s = s.state; }
    return d;
  }
  const room4state = s => { const d = buildDoc(s); delete d.s; delete d.q; return MAX_BYTES - bytes(d) - 24; };   // 24: the two keys and the sequence number
  function flush(s, important) {
    if (!s.link) return true;
    clearTimeout(s.timer); s.timer = 0; s.lastFlush = now();
    const d = buildDoc(s), size = bytes(d), ok = size <= MAX_BYTES;
    if (!ok) { if (!s.warned) { s.warned = 1; console.warn(`net: state left out, ${size} bytes > ${MAX_BYTES}`); } delete d.s; delete d.q; }
    s.link.set(d, important);
    return ok;
  }
  function flushSoon(s) {
    if (s.timer) return;
    const wait = flushMs() - (now() - s.lastFlush);
    if (wait <= 0) flush(s); else s.timer = setTimeout(() => flush(s), wait);
  }

  // -- player list
  function listOf(s) {
    if (s.role === 'guest') return s.list.map(p => ({ ...p, ping: p.me ? Math.round(s.ping) : p.ping }));
    const l = [{ slot: 0, name: s.name, ready: s.ready, pick: s.pick, me: true, ping: 0, connected: true }];
    for (const g of s.guests.values()) l.push({ slot: g.slot, name: g.name, ready: g.ready, pick: g.pick, me: false, ping: g.ping, connected: now() - g.seen < 1500 });
    return l.sort((a, b) => a.slot - b.slot);
  }
  function playersChanged(s) {
    if (s.wait) return;
    const l = listOf(s), sig = JSON.stringify(l.map(p => [p.slot, p.name, p.ready, p.connected, p.pick]));
    if (sig === s.sig && now() - s.pingAt < 1000) return;
    s.sig = sig; s.pingAt = now(); emit('players', l);
  }

  // -- receiving
  function hostGotDoc(s, peer, d) {
    let g = s.guests.get(peer);
    if (d.v !== VER || d.o !== s.link.me || !isCount(d.b) || (g && d.b <= g.b)) return;
    const t = now(), name = cleanName(d.n), isNew = !g;
    if (isNew) {
      const used = new Set([...s.guests.values()].map(x => x.slot)), old = s.oldSlots.get(peer);
      let slot = old && !used.has(old) ? old : 1;
      while (used.has(slot)) slot++;
      if (slot >= MAX_PLAYERS) {
        const first = !s.refused.has(peer);
        s.refused.delete(peer); s.refused.set(peer, t);
        if (first) flush(s, true);
        return;
      }
      if (s.oldSlots.size > 32) s.oldSlots.clear();
      s.oldSlots.set(peer, slot); s.refused.delete(peer);
      const i = Array.isArray(d.i) ? d.i : [];
      g = { slot, iSeq: -1, iAt: -1e9, inp: { mx: 0, my: 0, aim: 0, aimDist: 6, fire: false }, fc: isCount(i[5]) ? i[5] : 0, mc: isCount(i[6]) ? i[6] : 0, sc: isCount(i[7]) ? i[7] : 0,
        fires: 0, mines: 0, skills: 0, fireAt: 0, mineAt: 0, skillAt: 0, shotAt: -1e9, t: 0, tAt: t, ping: 0 };
      s.guests.set(peer, g);
    }
    const ready = d.r === 1, pick = cleanPick(d.c), changed = isNew || name !== g.name || ready !== g.ready || String(pick) !== String(g.pick);
    Object.assign(g, { b: d.b, seen: t, name, ready, pick, ping: Math.round(num(d.g, 0, 9999)) });
    if (d.t !== g.t) { g.t = Math.round(num(d.t, 0, 1e12)); g.tAt = t; }
    const i = d.i;
    if (Array.isArray(i) && isCount(i[0]) && i[0] > g.iSeq) {
      g.iSeq = i[0]; g.iAt = t;
      g.inp = { mx: num(i[1], -1, 1), my: num(i[2], -1, 1), aim: wrap(num(i[3], -100, 100, g.inp.aim)), aimDist: num(i[8], 0, AIM_FAR, g.inp.aimDist), fire: i[4] === 1 };
      if (isCount(i[5]) && i[5] > g.fc) { g.fires = Math.min(3, g.fires + i[5] - g.fc); g.fc = i[5]; g.fireAt = t; }
      if (isCount(i[6]) && i[6] > g.mc) { g.mines = Math.min(8, g.mines + i[6] - g.mc); g.mc = i[6]; g.mineAt = t; }
      if (isCount(i[7]) && i[7] > g.sc) { g.skills = Math.min(2, g.skills + i[7] - g.sc); g.sc = i[7]; g.skillAt = t; }   // no tank stores more than two charges
      emit('input', g.slot, { ...g.inp });
    }
    if (isNew) emit('joined', { slot: g.slot, name });
    if (changed) { flush(s, true); playersChanged(s); }
  }
  function dropGuest(s, peer) {
    const g = s.guests.get(peer);
    s.guests.delete(peer); flush(s, true);
    emit('left', { slot: g.slot, name: g.name }); playersChanged(s);
  }

  function readRoster(s, rows) {
    if (!Array.isArray(rows)) return null;
    const out = [], slots = new Set();
    for (const r of rows.slice(0, MAX_PLAYERS)) {
      if (!Array.isArray(r) || !isPeer(r[0]) || !Number.isInteger(r[1]) || r[1] < 0 || r[1] >= MAX_PLAYERS || slots.has(r[1])) continue;
      slots.add(r[1]);
      out.push({ slot: r[1], name: cleanName(r[2]), ready: r[3] === 1, me: r[0] === s.link.me, ping: Math.round(num(r[4], 0, 9999)), connected: true, pick: cleanPick(r[7]), t: r[5], hold: r[6] });
    }
    return out.sort((a, b) => a.slot - b.slot);
  }
  function guestGotDoc(s, peer, d) {
    if (!isCount(d.b) || typeof d.h !== 'number' || !Number.isFinite(d.h)) return;
    if (!s.hostPeer) {                       // still choosing: earliest claim wins
      if (!s.hosts.size) setTimeout(() => pin(s), 400);
      if (s.hosts.size < 16 || s.hosts.has(peer)) s.hosts.set(peer, d);
      return;
    }
    if (peer !== s.hostPeer || d.b <= s.hostB) return;   // pinned: other claims are ignored from here on
    if (d.v !== VER) return closeWith(s, 'version', 'The host runs a different version. Reload the page and try again.');
    const t = now(), roster = readRoster(s, d.p) || [], mine = roster.find(p => p.me);
    s.hostB = d.b; s.hostSeen = t;
    if (!mine) {
      if (Array.isArray(d.x) && d.x.includes(s.link.me)) return closeWith(s, 'full', 'That crew is already full.');
      return;                                // not admitted yet, or dropped after a stall: our next doc gets us back in
    }
    s.rosterAt = t;
    if (typeof mine.t === 'number' && mine.t > s.lastEcho && mine.t <= t + 1) {
      s.lastEcho = mine.t;
      const rtt = Math.max(0, Math.min(9999, t - mine.t - num(mine.hold, 0, 1e5)));
      s.ping = s.ping ? s.ping * 0.8 + rtt * 0.2 : rtt;
    }
    s.list = roster.map(({ t: _t, hold: _h, ...p }) => p);
    s.mySlot = mine.slot;
    s.wait?.res();
    playersChanged(s);
    if (isCount(d.q) && d.q !== s.seenState && d.s !== undefined && d.s !== null) {
      s.seenState = d.q;
      s.pending = s.wait ? d.s : undefined;  // join() has not returned yet: keep it for right after
      if (!s.wait) emitState(d.s);
    }
  }
  const emitState = st => emit('state', JSON.parse(JSON.stringify(st)));   // room snapshots are frozen; hand out a free copy
  function pin(s) {
    if (S !== s || s.hostPeer || !s.hosts.size || !s.link) return;
    const [peer, d] = [...s.hosts].sort((a, b) => a[1].h - b[1].h || (a[0] < b[0] ? -1 : 1))[0];
    s.hostPeer = peer; s.hostB = -1; s.hostSeen = s.rosterAt = now();
    flush(s, true); guestGotDoc(s, peer, d);
  }

  function onTick(s) {
    const t = now(), stall = t - s.tickAt - BEAT_MS; s.tickAt = t;
    if (S !== s || !s.link) return;
    if (stall > 1000) {                      // WE were frozen (level load, hidden tab): do not blame the others for the silence
      for (const g of s.guests.values()) g.seen += stall;
      s.hostSeen += stall; s.rosterAt += stall;
    }
    if (s.role === 'host') {
      for (const [p, g] of [...s.guests]) if (t - g.seen > GONE_MS) dropGuest(s, p);
      for (const [p, at] of [...s.refused]) if (t - at > GONE_MS) s.refused.delete(p);
    } else if (s.hostPeer && !s.wait) {
      if (t - s.hostSeen > GONE_MS) return closeWith(s, 'host-lost', s.hostLeft ? 'The host has left.' : 'Lost contact with the host.');
      if (t - s.rosterAt > GONE_MS) return closeWith(s, 'dropped', 'The host dropped this connection.');
    }
    flush(s); playersChanged(s);
  }

  const callbacks = s => ({
    doc(peer, d) {
      if (S !== s || !s.link || !isPeer(peer) || !isObj(d) || (drop && Math.random() < drop)) return;
      if (s.role === 'host') hostGotDoc(s, peer, d); else guestGotDoc(s, peer, d);
    },
    left(peer) {                             // short grace: links reconnect now and then
      const cap = now() - (GONE_MS - LEFT_GRACE_MS);
      const g = s.guests.get(peer);
      if (g) g.seen = Math.min(g.seen, cap);
      s.refused.delete(peer); s.hosts.delete(peer);
      if (s.hostPeer === peer) { s.hostSeen = Math.min(s.hostSeen, cap); s.hostLeft = true; }
    },
    dead(msg) { closeWith(s, 'network', msg); },
    nohost() { closeWith(s, 'nohost', 'No open crew answers to that code.'); },
  });
  async function connect(kind, role, code, name, my) {
    const s = newSession(role, code, name);
    if (role === 'host') s.claim = Date.now();
    const early = [], cb = callbacks(s), gate = { ...cb, doc: (p, d) => s.link ? cb.doc(p, d) : early.push([p, d]) };
    const link = await openLink(kind, code, role === 'host', gate);
    if (my !== gen) { link.close(); throw fail('cancelled', 'Cancelled'); }
    s.link = link; start(s);
    s.early = early;
    return s;
  }
  async function kindOrThrow(my) {
    const a = await available();
    if (my !== gen) throw fail('cancelled', 'Cancelled');
    if (!a.kind) throw fail('unavailable', a.note || 'Co-op is not available here.');
    return a.kind;
  }

  const N = {
    available,
    get role() { return S && !S.wait ? S.role : null; },
    get mySlot() { return S ? S.mySlot : -1; },
    get code() { return S ? S.code : null; },
    /** How the game travels just now: 'direct', 'relay', or '' where that has no meaning. */
    get path() { return S?.link?.path?.() || ''; },
    get ping() { return S ? Math.round(S.ping) : 0; },
    players: () => S && !S.wait ? listOf(S) : [],
    on(ev, fn) { if (!handlers.has(ev)) handlers.set(ev, new Set()); handlers.get(ev).add(fn); return () => handlers.get(ev).delete(fn); },
    off(ev, fn) { handlers.get(ev)?.delete(fn); },
    inviteLink, joinCodeFromHash,

    async host({ name } = {}) {
      N.leave(); const my = gen, kind = await kindOrThrow(my);
      for (let tries = 0; tries < 5; tries++) {
        const code = makeCode();
        let s;
        try { s = await connect(kind, 'host', code, cleanName(name), my); } catch (e) { if (e.code === 'taken') continue; throw e; }
        if (kind !== 'rtc' && kind !== 'web') {   // there the broker already guarantees a free code; elsewhere listen for a sitting host
          let taken = false;
          const see = d => { if (isObj(d) && typeof d.h === 'number') taken = true; };
          s.early.forEach(([, d]) => see(d));
          const link = s.link; s.link = null; s.early.length = 0;   // hold traffic back while listening
          await sleep(kind === 'room' ? 900 : 200);
          s.early.forEach(([, d]) => see(d));
          if (my !== gen) { link.close(); throw fail('cancelled', 'Cancelled'); }
          if (taken) { link.close(); stop(s); continue; }
          s.link = link;
        }
        flush(s, true); s.early.splice(0).forEach(([p, d]) => hostGotDoc(s, p, d));
        playersChanged(s);
        return code;
      }
      throw fail('network', 'Could not find a free code. Try again.');
    },

    async join(rawCode, { name } = {}) {
      N.leave(); const my = gen, code = normalizeCode(rawCode);
      if (!code) throw fail('badcode', 'A code is four letters.');
      const kind = await kindOrThrow(my), s = await connect(kind, 'guest', code, cleanName(name), my);
      let to;
      const admitted = new Promise((res, rej) => { s.wait = { res, rej }; });
      const arm = (ms, c, m) => { clearTimeout(to); to = setTimeout(() => s.wait?.rej(fail(c, m)), ms); };
      arm(FIND_HOST_MS + ADMIT_MS, 'timeout', 'The host did not answer.');
      const probe = setTimeout(() => { if (!s.hostPeer) s.wait?.rej(fail('nohost', 'No open crew answers to that code.')); }, FIND_HOST_MS);
      flush(s, true); s.early.splice(0).forEach(([p, d]) => guestGotDoc(s, p, d));
      try { await admitted; } catch (e) { stop(s); throw e; } finally { clearTimeout(to); clearTimeout(probe); s.wait = null; }
      setTimeout(() => { if (S !== s) return; playersChanged(s); if (s.pending !== undefined) { const p = s.pending; s.pending = undefined; emitState(p); } });
      return { code, slot: s.mySlot };
    },

    leave() { gen++; const s = S; if (s) { s.wait?.rej(fail('cancelled', 'Cancelled')); stop(s); } },

    /** Up to four whole numbers 0-9999 that everyone sees in players()[i].pick: tank class, choices between missions. Survives across rooms. */
    setPick(v) { myPick = cleanPick(v); if (S && String(S.pick) !== String(myPick)) { S.pick = myPick; flush(S, true); if (S.role === 'host') playersChanged(S); } },
    setReady(b) { if (S && S.ready !== !!b) { S.ready = !!b; flush(S, true); if (S.role === 'host') playersChanged(S); } },
    setName(n) { if (S) { S.name = cleanName(n); flush(S, true); if (S.role === 'host') playersChanged(S); } },

    /** Host. Returns false if the state is too big to travel (guests then keep the previous one). */
    sendState(obj) {
      if (S?.role !== 'host') return false;
      S.state = obj; S.stateN = ++stateSeq;
      return flush(S);
    },
    /** Host. How many bytes of JSON the next state may take beside the player list. */
    stateRoom() { return S?.role === 'host' && S.link ? room4state(S) : 0; },
    /** Keeps the connection's heartbeat going when the browser throttles timers in a hidden tab. Cheap; call it as often as you like. */
    pulse() { if (S && now() - S.tickAt > BEAT_MS * 1.5) onTick(S); },
    /** Host. Call once per simulation step: mine and skill are true for exactly one call per press;
     *  a tap of fire lost between two packets still comes out once, spaced by the gun's cooldown. Guests only, no slot 0. */
    inputs(cools = {}) {                     // cools: seconds between shots by slot, where they differ from the standard gun
      const out = {}, t = now();
      if (S?.role !== 'host') return out;
      for (const g of S.guests.values()) {
        if (t - g.iAt > STALE_MS) { g.fires = g.mines = g.skills = 0; out[g.slot] = { mx: 0, my: 0, aim: g.inp.aim, aimDist: g.inp.aimDist, fire: false, mine: false, skill: false }; continue; }
        if (t - g.fireAt > STALE_MS) g.fires = 0;
        if (t - g.mineAt > STALE_MS) g.mines = 0;
        if (t - g.skillAt > STALE_MS) g.skills = 0;
        let fire = g.inp.fire;
        if ((fire || g.fires) && t - g.shotAt >= (cools[g.slot] ?? PLAYER.cooldown) * 1000 + 20) { g.fires = Math.max(0, g.fires - 1); g.shotAt = t; fire = true; }  // space taps so the gun has cooled
        const mine = g.mines > 0, skill = g.skills > 0;
        if (mine) g.mines--;
        if (skill) g.skills--;
        out[g.slot] = { ...g.inp, fire, mine, skill };
      }
      return out;
    },
    /** Guest. Call every frame; it thins itself out to 30/s. fire, mine and skill may be held flags or one-frame edges. */
    sendInput({ mx, my, aim, fire, mine, skill, aimDist } = {}) {
      const s = S;
      if (s?.role !== 'guest' || s.wait) return;
      if (fire && !s.prevIn.fire) { fireCount++; s.pressAt = now(); }
      if (mine && !s.prevIn.mine) mineCount++;
      if (skill && !s.prevIn.skill) skillCount++;
      s.prevIn = { fire: !!fire, mine: !!mine, skill: !!skill };
      const held = fire && now() - s.pressAt > HOLD_TAP_MS;   // a tap travels as a count only: a late "released" must not fire again
      const r2 = v => Math.round(num(v, -1, 1) * 100) / 100;
      const body = [r2(mx), r2(my), Math.round(wrap(num(aim, -1e6, 1e6)) * 1000) / 1000, held ? 1 : 0, fireCount, mineCount, skillCount, Math.round(num(aimDist, 0, AIM_FAR, 6) * 10) / 10];
      const same = s.input && body.every((v, k) => v === s.input[k + 1]);
      if (!same) s.changedAt = now();        // repeat every change for a while: a lost "released" must not keep the gun firing
      if (same && now() - s.inputAt < (now() - s.changedAt < 200 ? flushMs() : 150)) return;
      s.inputAt = now(); s.input = [++inputSeq, ...body];
      flushSoon(s);
    },
  };
  return N;
}
