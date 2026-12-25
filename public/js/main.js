// Wires everything together: menus, solo runs, co-op hosting and joining, the frame loop.
// The host (or solo player) runs the simulation; guests draw the host's snapshots and predict only their own tank.
import { TICK, FOES, CLASSES, BIOMES, START_LIVES, LANTERN_EVERY, SNAP_HZ, LEVELS, modelName } from './const.js';
import { MISSIONS, CHAPTERS, foeOf } from './levels.js';
import { createGame, step, moveTank, castShell, packSnap, unpackSnap, wrapAngle, statsOf, speedOf, turnOf, traverseOf, penOf, useSkill, tickSkill, lobSpot, loose, canTake, DOOR_AT } from './sim.js';
import { lootIn } from './loot.js';
import { foresee, GUN } from './armour.js';
import { createHitcam } from './hitcam.js';
import * as D from './delve.js';
import { GUNS, PASSIVES, ITEMS, PAIRS, CREWS } from './items.js';
import { newLoadout, cleanLoadout, mulberry, roundsAfter, offer, take, dealRun, dealRelics, statsFor, fanOf, CHOICE_S, QUICK_PICKS } from './rogue.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createVoices, createCues } from './voices.js';
import { createUI } from './ui.js';
import { createInput, currentDevice, setPadMap } from './input.js';
import { createNet, cleanName, inviteLink, joinCodeFromHash, onJoinHash } from './net.js';

// Inside claude.ai the page runs in a frame and cannot see its own public address, so invites use this one.
const HOSTED_URL = 'https://claude.ai/artifact/ETgq2fdyzpGBpq5pkT9uDi';
const CARD_S = 3.4, BIOME_S = 2.6, COUNT_S = 2.4, OVER_S = 2.2, RESULT_S = 2.8, GATHER_S = 9;

const canvas = document.getElementById('view');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('gt.' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gt.' + k, JSON.stringify(v)); } catch { /* storage may be blocked */ } },
};
let best = Math.min(MISSIONS.length, Math.max(1, store.get('best', 1) | 0));

const A = createAudio(); A.setVoices(createVoices);
let net = { kind: null, note: '' };
let run = null;       // the current run, see newRun()
let guest = null;     // guest-side snapshot buffer, see guestReset()
let paused = false, inLobby = false;
let wantCode = null;  // an invite that arrived before co-op was ready

const U = createUI(document.getElementById('ui'), {
  solo: soloStart, pick: choose, pickClass: setClass,
  host: hostRoom, join: joinRoom, leave: toTitle,
  startCoop: (m, below) => below ? startBelow(true) : startRun(m, true),
  mode: b => { lobbyBelow = !!b; if (N.role === 'host') { tellRoom(); showLobby(); } }, friendly: v => { if (N.role === 'host' && inLobby) { store.set('ff', v); tellRoom(); showLobby(); } },
  level: v => { if (N.role === 'host' && inLobby) { store.set('level', v); tellRoom(); showLobby(); } },
  below: go => { if (go) { const d = savedBelow(); if (d) return startBelow(false, d); } pickAt = 'below'; N.leave(); U.show('pick', { kind: 'class', cls: myCls }); },
  deeper: () => { if (run?.below && run.role !== 'guest' && run.phase === 'victory') descend(run); },
  giveUp, ride: rideTo, map: () => setPaused(!(paused && U.screen === 'map'), 'map'),
  ready: b => N.setReady(b), setName: s => N.setName(s),
  resume: () => setPaused(false),
  restart: () => {
    if (!run || run.role === 'guest') return;
    if (run.below) return run.phase === 'gameover' ? startBelow(run.coop) : undefined;
    if (run.phase === 'gameover') return tryAgain(run);
    run.skip = [...run.at.skip]; run.kills = { ...run.at.kills }; run.time = run.at.time; run.load = structuredClone(run.at.load); run.found = structuredClone(run.at.found);   // a restart is no way to thin out the foes
    beginMission();
  },
  quit: () => { if (run?.below && run.role === 'solo') { if (run.phase === 'victory') store.set('below', null); else if (run.phase === 'play') saveBelow(run); } toTitle(); }, unpick: showTitle, settings: applySettings, uiSound: n => { A.unlock(); A.ui(n); },
  copyInvite: () => {},
});
const HC = createHitcam(document.getElementById('ui'));
const R = createRenderer(canvas, { quality: U.settings.quality, textures: U.settings.textures });
R.onSound = ev => A.event(ev);                  // what a hull does after its death: a lid, fists, the shells going
const I = createInput(canvas, () => {
  const t = myTank(); return t ? R.project(t.x, t.y, 0.45) : null;
});
const N = createNet({ onStatus: s => {
  net = s; if (U.screen === 'title') showTitle();
  if (s.kind && wantCode && !run && ['title', 'error'].includes(U.screen)) joinRoom(wantCode);
} });

let pickAt = 1;       // where the hull being picked will start: a mission, or 'below'
let lobbyBelow = false;   // host: the room goes to The Long Below; guests read it from the host's pick: [hull, below 0|1, friendly fire 0 on | 1 off | 2 full, difficulty]
/** Friendly fire: true (as ever), false, or 'full' (foes shoot each other down as well). A room goes by the host's choice, whoever plays alone by their own settings. */
const ffRoom = () => { const v = store.get('ff', true); return v === 'full' ? v : v !== false; }, ffAlone = () => U.settings.allFire ? 'full' : true, ffCode = v => v === 'full' ? 2 : v === false ? 0 : 1, ffFrom = n => n === 2 ? 'full' : n !== 0;
const tellRoom = () => N.setPick([myCls, lobbyBelow ? 1 : 0, [1, 0, 2][ffCode(ffRoom())], levelRoom()]);
const levelOf = v => LEVELS[v] ? v : 1, levelRoom = () => levelOf(store.get('level', 1)), levelAlone = () => levelOf(U.settings.level), levelHost = () => levelOf(N.players().find(p => p.slot === 0)?.pick?.[3]);
let myCls = Math.min(CLASSES.length - 1, Math.max(0, store.get('cls', 0) | 0));
N.setPick([myCls, 0, 0]);
/** Our hull for the next run; in a room everyone sees it. */
function setClass(cls) { if (!CLASSES[cls]) return; myCls = cls; store.set('cls', cls); if (inLobby && N.role === 'host') tellRoom(); else N.setPick([cls, 0, 0]); if (inLobby && N.role) showLobby(); }

const checkpoint = m => Math.floor((m - 1) / LANTERN_EVERY) * LANTERN_EVERY + 1;
const bossIn = m => (/[uvwyznrt]/.exec(m.map.join('')) || [''])[0], scoreFor = m => bossIn(m) ? 'boss-' + bossIn(m) : chapterOf(m).theme;
const chapterOf = m => CHAPTERS[m.chapter];
const lobbyLink = code => inviteLink(window.claude?.use ? HOSTED_URL : location.href, code);

function applySettings(s) {
  setPadMap(s.pad, s.padSwap); HC.on = s.hitcam !== false;
  A.setVolume({ master: s.master, music: s.music, sfx: s.sfx });
  R.setQuality(s.quality, s.textures); R.setShake(s.shake); R.setGore(s.gore !== false); A.setGore(s.gore !== false);
  if (run?.role === 'solo' && run.ff !== ffAlone()) { run.ff = ffAlone(); if (run.g) run.g.ff = run.ff; }
  if (run?.role === 'solo' && run.below) run.level = run.below.level = levelAlone();                 // counts from the next room; in the campaign from the next mission
}

// ---------- title and lobby ----------
function showTitle() {
  U.show('title', { maxMission: best, name: U.name, coopAvailable: !!net.kind, coopNote: net.note, below: belowTitle() });
}
function toTitle() {
  N.leave(); run = null; guest = null; paused = false; inLobby = false; I.enabled = false; wantCode = null;
  U.countdown(null); U.dark(false); A.engine(-1); A.music('title', 0.4);
  startAttract(); showTitle();
}
async function hostRoom() {
  A.unlock(); U.show('connecting', { text: 'Opening a room…' });
  lobbyBelow = false; tellRoom();
  try { await N.host({ name: U.name || 'Host' }); inLobby = true; showLobby(); }
  catch (e) { netError(e); }
}
async function joinRoom(code) {
  A.unlock(); U.show('connecting', { text: 'Looking for the room…' });
  lobbyBelow = false; N.setPick([myCls, 0, 0]);
  try { await N.join(code, { name: U.name || 'Guest' }); wantCode = null; inLobby = true; guest = null; run = null; showLobby(); }
  catch (e) { wantCode = e.code === 'unavailable' ? code : null; netError(e); }
}
function netError(e) {
  if (e.code === 'cancelled') return;
  N.leave(); inLobby = false;
  U.show('error', { title: 'Could not connect', text: e.message || 'Something went wrong.' });
}
function showLobby() {
  const note = net.kind === 'room' && N.role === 'host' && N.players().length < 2
    ? 'Friends must be signed in to Claude and able to open this page. Share it with them first.' : '';
  const below = N.role === 'host' ? lobbyBelow : N.players().find(p => p.slot === 0)?.pick?.[1] === 1;
  const ff = N.role === 'host' ? ffRoom() : [true, false, 'full'][N.players().find(p => p.slot === 0)?.pick?.[2]] ?? true;
  U.show('lobby', { below, ff, level: N.role === 'host' ? levelRoom() : levelHost(), code: N.code, link: lobbyLink(N.code), isHost: N.role === 'host', players: N.players(), note, maxMission: best, cls: myCls });
}
N.on('players', () => { if (inLobby && N.role) showLobby(); });
N.on('joined', p => {
  A.ui('join');
  if (!run) return;
  if (run.names[p.slot] !== p.name) {                            // someone new in an old berth
    run.kills[p.slot] = 0; delete run.load?.[p.slot]; if (run.below && run.role === 'host') delete run.below.loads[p.slot];
    if (run.choice?.offers) { delete run.choice.offers[p.slot]; delete run.choice.picked[p.slot]; }
  }
  if (run.below && run.role === 'host') delete run.below.hull[p.slot];
  U.toast(`${p.name} will join ${run.below ? 'in the next area' : 'at the next mission'}.`);
});
N.on('left', p => {
  if (!run) return;
  U.toast(`${p.name} has left.`);
  const t = run.g?.tanks.find(t => t.slot === p.slot);
  if (t) t.alive = false;
});
N.on('closed', ({ reason }) => {
  toTitle(); U.show('error', { title: 'The room has closed', text: reason || '' });
});
N.on('state', s => { if (N.role === 'guest') guestState(s); });

// ---------- a run (solo or host) ----------
/** A new run asks for a hull first; going on where we left off brings back what we carried there. */
function soloStart(m) {
  N.leave();
  const kept = store.get('loads', {})?.[m];
  if (m > 1 && kept) return startRun(m, false, { hist: { [m]: { 0: cleanLoadout(kept) } } });
  U.show('pick', { kind: 'class', cls: myCls, mission: pickAt = m });
}
/** Back to the last lantern with what each of us carried there (or at the first mission after it that this run saw). */
function tryAgain(r) {
  const m = checkpoint(r.m), at = Object.keys(r.hist).map(Number).filter(k => k >= m).sort((a, b) => a - b)[0];
  startRun(m, r.coop, { hist: m > 1 && at ? { [m]: r.hist[at] } : {}, loads: r.load });
}
function startRun(mission, coop, { hist = {}, loads = {} } = {}) {
  A.unlock(); inLobby = false; paused = false; guest = null;
  run = { role: coop ? 'host' : 'solo', coop, m: Math.min(MISSIONS.length, Math.max(1, mission | 0)), level: coop ? levelRoom() : levelAlone(), lives: 0,
    stamp: (Math.random() * 1e9) | 0, skip: [], kills: {}, names: {}, time: 0, attempt: 0, n: 0, log: [],
    ff: coop ? ffRoom() : ffAlone(), load: {}, hist, queue: [], choice: null, round: (Math.random() * 8000) | 0, rng: mulberry((Math.random() * 1e9) | 0) };
  run.lives = START_LIVES + LEVELS[run.level].lives;
  const r = run, crew = r.coop ? N.players() : [{ slot: 0 }], byHand = hist[r.m] ? [] : quickPicks(r.m);
  for (const p of crew) {
    const kept = hist[r.m]?.[p.slot];
    r.load[p.slot] = kept ? cleanLoadout(kept) : newLoadout(r.coop ? p.pick?.[0] : loads[p.slot]?.cls ?? myCls);
    if (!kept) dealRun(r.rng, r.load[p.slot], r.m, crew.length, byHand);
  }
  r.queue = [...byHand];
  tellFire(r);
  if (r.queue.length) prepare(r);
  else beginMission();
}
/** A deep start without a saved loadout: one gun, one passive arm and a few items are chosen by hand, the rest is dealt. */
function quickPicks(m) {
  const n = { w: 0, p: 0, r: 0 }; for (let i = 1; i < m; i++) for (const k of roundsAfter(i, MISSIONS.length)) n[k]++;
  return [...(n.w ? ['w'] : []), ...(n.p ? ['p'] : []), ...Array(Math.min(QUICK_PICKS, n.r)).fill('r')];
}
const armsMax = load => statsFor(load).slots;
/** A new passive arm with every place taken: the player has to say which one goes, or keep them all. */
const mustSwap = (load, kind, id) => kind === 'p' && !load.p.includes(id) && load.p.length >= armsMax(load);
const KEEP = 3;          // the card number of 'keep what I have'
/** Late joiners get as much as the others had, dealt unseen. */
function loadOf(r, p) {
  return r.load[p.slot] ??= dealRun(r.rng, newLoadout(p.pick?.[0]), r.m + (r.won ? 1 : 0), N.players().length);
}
/** Quick picks before the first mission: the arena is already up behind the cards. */
function prepare(r) { beginMission(); nextChoice(r); }
function nextChoice(r) {
  if (!r.queue.length) {
    r.choice = null;
    if (r.below) return afterCards(r);
    if (r.won) { r.m++; r.skip = []; }
    return beginMission();
  }
  const kind = r.queue.shift(), crew = r.coop ? N.players() : [{ slot: 0 }], offers = r.below ? D.cards(r.below, crew.map(p => p.slot)).offers : {};
  if (!r.below) for (const p of crew) { const o = offer(kind, r.rng, loadOf(r, p), crew.length, r.won ? r.m : r.m - 1); if (o.length) offers[p.slot] = o; }
  if (!Object.keys(offers).length) return nextChoice(r);
  r.round = (r.round ?? 0) % 9998 + 1;
  r.choice = { id: r.round, kind, offers, picked: {}, into: {}, closing: false };
  r.phase = 'choice'; r.left = r.coop ? CHOICE_S : 1e9; I.enabled = false; U.countdown(null);
  showChoice(r);
}
/** Host and solo: gathers everyone's picks. Whoever is silent when time is up keeps the gun, or takes the first card. */
function tickChoice(r) {
  const c = r.choice, crew = r.coop ? N.players() : [{ slot: 0 }];
  for (const p of crew) if (c.offers[p.slot] && c.picked[p.slot] === undefined && p.slot !== 0 && p.pick?.[1] === c.id) settlePick(c, r.load[p.slot], p.slot, p.pick[2] - 1, p.pick[3] - 1);
  const waiting = crew.filter(p => c.offers[p.slot] && c.picked[p.slot] === undefined);
  if (!waiting.length && !c.closing) { c.closing = true; r.left = Math.min(r.left, r.coop ? 0.8 : 0.25); }      // long enough to see what was taken
  if (r.left > 0) return showChoice(r);
  for (const s in c.offers) if (r.load[s]) {
    const i = c.picked[s] ?? 0, id = c.offers[s][i];
    if (id === undefined || (c.into[s] === undefined && mustSwap(r.load[s], c.kind, id))) continue;                // keeps what they have
    take(r.load[s], c.kind, id, c.into[s]);
  }
  nextChoice(r);
}
/** Notes a pick if it makes sense: a card on offer (with the place it goes to, when all are taken), or keeping passive arms as they are. */
function settlePick(c, load, slot, i, into) {
  if (i === KEEP) { if (c.kind !== 'p' || load.p.length < armsMax(load)) return false; }
  else {
    const id = c.offers[slot]?.[i]; if (id === undefined) return false;
    if (mustSwap(load, c.kind, id)) { if (!(into >= 0 && into < load.p.length)) return false; c.into[slot] = into; }
  }
  c.picked[slot] = i; return true;
}
/** A card was pressed: a hull before the run, or a card between missions. into: which passive arm it replaces. */
function choose(i, into = -1) {
  if (!run && U.screen === 'pick') { setClass(i); return pickAt === 'below' ? startBelow(false) : startRun(pickAt, false); }
  const r = run, c = r?.choice, slot = guest ? N.mySlot : 0;
  if (r?.phase !== 'choice' || !c?.offers[slot] || c.picked[slot] !== undefined || !settlePick(c, (guest ? guest.load : r.load[slot]) ?? newLoadout(), slot, i, into)) return;
  if (guest) N.setPick([myCls, c.id, c.mine = i + 1, into + 1]);
  showChoice(r);
}
const CARD = { w: 'gun', p: 'arm', r: 'item' };
function showChoice(r) {
  const c = r.choice, slot = guest ? N.mySlot : 0, crew = r.coop ? N.players() : [];
  const load = guest ? guest.load : r.load[slot], loads = guest ? c?.loads ?? {} : r.load;
  U.show('pick', { kind: CARD[c?.kind] ?? 'item', id: c?.id ?? 0, crew: crew.filter(p => p.slot !== slot && loads[p.slot]).map(p => ({ slot: p.slot, name: p.name, load: loads[p.slot] })),
    full: !!load && c?.kind === 'p' && load.p.length >= armsMax(load), offers: c?.offers[slot] ?? [], picked: c?.picked[slot], load,
    left: r.coop ? Math.max(0, Math.ceil(r.left)) : null, waiting: crew.filter(p => p.slot !== slot && c?.offers[p.slot] && c.picked[p.slot] === undefined).map(p => p.name) });
}
function beginMission() {
  const r = run, ms = MISSIONS[r.m - 1];
  const roster = r.coop ? N.players() : [{ slot: 0, name: U.name || 'You' }];
  for (const p of roster) { r.names[p.slot] = p.name; loadOf(r, p); }
  r.won = false; if (!r.coop && !r.skip.length) r.level = levelAlone();
  if (!r.queue.length && r.here !== r.m) {                       // what each of us carried when we first came here
    r.here = r.m; r.hist[r.m] = JSON.parse(JSON.stringify(r.load));
    if (!r.coop) store.set('loads', { ...store.get('loads', {}), [r.m]: r.load[0] });
  }
  if (r.found?.m !== r.m) r.found = { m: r.m, spent: [], things: [] };                     // crates that gave something up stay open for as long as this mission is tried
  r.attempt++; r.at = { found: structuredClone(r.found), load: structuredClone(r.load), skip: [...r.skip], kills: { ...r.kills }, time: r.time };
  r.g = createGame({ mission: ms, players: roster.map(p => ({ slot: p.slot, name: p.name, load: r.load[p.slot] })), skipFoes: r.skip, seed: (Math.random() * 1e9) | 0, loot: lootIn(ms), spent: r.found.spent, things: structuredClone(r.found.things), ff: r.ff, level: r.level });
  r.acc = 0; r.pend = { fire: false, mine: false, skill: false };
  enterMission(r, ms, r.g.tiles, foeList(r.g.tanks));
}
const FF_OFF = 'Friendly fire is off: nothing a comrade fires or lays harms you.', FF_FULL = 'Full friendly fire: every shot hurts whoever it hits, enemies included.';
function tellFire(r) { if (r.ff !== true) U.toast(r.ff ? FF_FULL : FF_OFF); }
/** The crates still standing that hold something: every machine knows them by itself. A shell that strikes one makes it rattle. */
function hide(r, loot, tiles) { r.hidden = new Set(loot.map(l => l.i).filter(i => tiles[i] === 'x')); }
function rattle(r, ev) {
  for (const i of r.hidden) { const dx = Math.abs(i % 24 + 0.5 - ev.x), dy = Math.abs(Math.floor(i / 24) + 0.5 - ev.y); if (Math.max(dx, dy) < 0.75 && Math.min(dx, dy) < 0.52) { const o = { e: 'rattle', x: i % 24 + 0.5, y: Math.floor(i / 24) + 0.5, i }; A.event(o); if (!document.hidden) R.event(o); return; } }
}
function foeList(tanks) {
  const n = {};
  for (const t of tanks) if (t.slot < 0 && t.alive) n[t.k] = (n[t.k] || 0) + 1;
  return Object.entries(n).map(([k, n]) => ({ k, n }));
}
const firstSeen = {};
for (const ms of MISSIONS) for (const c of ms.map.join('')) if (foeOf(c)) firstSeen[foeOf(c)] ??= ms.id;

/** Shared by host, solo and guest: puts the arena and its card up. */
function enterMission(r, ms, tiles, foes) {
  const biome = r.chapter !== ms.chapter; r.chapter = ms.chapter;
  r.phase = 'card'; r.left = CARD_S + (biome ? BIOME_S : 0); r.count = -1; I.enabled = false; attract = null; paused = false;
  hide(r, lootIn(ms), tiles); r.shownLoad = null; r.gathers = false;
  R.loadMission(ms, tiles, chapterOf(ms).theme, { loot: r.hidden, dolly: !calm.matches }); r.tileRev = null;
  U.countdown(null);
  const load = r.role === 'guest' ? null : r.load[0]; if (load) U.record(load);
  U.show('card', { biome: biome && BIOME_S, mission: ms, chapter: chapterOf(ms), lives: r.lives, foes, newFoes: foes.map(f => f.k).filter(k => firstSeen[k] === ms.id) });
  A.setBiome(chapterOf(ms).theme); A.setPlayer({ slot: r.role === 'guest' ? N.mySlot : 0, cls: load?.cls ?? myCls, w: load?.w ?? 0, p: load?.p ?? [] }); A.music(scoreFor(ms), 0.15);
}
function enterPhase(r, p, seconds) {
  r.phase = p; r.left = seconds;
  if (r.below) {                                               // no numbers here, and in a quiet room not even a word
    if (U.screen !== 'hud' && !paused) U.show('hud', {});
    if (p === 'play') { I.enabled = !paused; if (!r.quiet) U.countdown(0); }
    return;
  }
  if (p === 'count') { U.show('hud', {}); r.count = -1; }
  if (p === 'play') { I.enabled = !paused; U.countdown(0); }
}
function tickPhase(dt) {          // solo and host only
  const r = run;
  r.left -= dt;
  if (r.phase === 'card') { r.left -= lag; lag = 0; }      // the seconds spent on building the arena count as reading time
  if (r.phase === 'card' && r.left <= 0 && (!R.busy || document.hidden || r.left < -SLOW_S)) enterPhase(r, 'count', COUNT_S);
  else if (r.phase === 'count') { showCount(r); if (r.left <= 0) enterPhase(r, 'play', 0); }
  else if (r.phase === 'play' && r.g.over && !gather(r)) { r.phase = 'over'; r.left = OVER_S; onOver(r, r.g.over); }
  else if (r.phase === 'over' && r.left <= 0) settle(r);
  else if (r.phase === 'result' && r.left <= 0) {
    r.queue = r.won ? roundsAfter(r.m, MISSIONS.length) : [];
    nextChoice(r);
  } else if (r.phase === 'choice') tickChoice(r);
}
function showCount(r) {
  const n = Math.max(1, Math.ceil(r.left / (COUNT_S / 3)));
  if (n !== r.count) { r.count = n; U.countdown(n); A.ui('countdown'); }
}
function onOver(r, over) {
  I.enabled = false; A.engine(-1);
  if (paused) { paused = false; U.show('hud', {}); }
}
/** What came out of crates and is still wanted keeps a won mission open for a while. */
function gather(r) {
  const g = r.g; if (g.over !== 'win' || g.overT > GATHER_S) return false;
  const some = g.things?.some(q => q.found && !loose(q) && g.tanks.some(t => t.slot >= 0 && canTake(q, t)));
  if (some && !r.gathers) { r.gathers = true; U.toast('Area clear. Collect what you found.'); }
  return some;
}
function settle(r) {
  r.won = r.g.over === 'win';
  if (!r.won) { r.found.spent.push(...r.g.spent); r.found.things = r.g.things.filter(q => q.found || !loose(q)).map(q => ({ ...q, hold: 0, lock: undefined })); }
  if (r.won) {
    if (r.m >= MISSIONS.length) { r.phase = 'victory'; return showEnd(r); }
    if (r.m % LANTERN_EVERY === 0) { r.lives++; U.toast('A reserve tank has arrived.'); }
    if (r.m + 1 > best) store.set('best', best = r.m + 1);
  } else if (--r.lives <= 0) { r.phase = 'gameover'; return showEnd(r); }
  r.phase = 'result'; r.left = RESULT_S; showEnd(r);
}
function tally(r) { return Object.keys(r.names).map(s => ({ slot: +s, name: r.names[s], n: r.kills[s] || 0 })); }
function showEnd(r) {
  I.enabled = false; A.engine(-1); if (r.below) return showBelowEnd(r);
  const kills = tally(r);
  if (r.phase === 'result') { A.music(r.won ? 'win' : 'lose', 0.5); U.show('result', { win: r.won, mission: MISSIONS[r.m - 1], kills, lives: r.lives }); }
  if (r.phase === 'gameover') { A.music('lose', 0.6); U.show('gameover', { reached: r.m, kills, best, canRestart: r.role !== 'guest' }); }
  if (r.phase === 'victory') { A.music('win', 1); U.show('victory', { kills, time: r.time }); }
}
const loadOn = t => cleanLoadout({ cls: t.cls, w: t.w, wg: t.wg, p: t.p, pg: t.pg, r: t.relics });
const playersNow = () => (guest ? guest.snaps.at(-1)?.tanks ?? [] : run?.g?.tanks ?? []).filter(t => t.slot >= 0);
function setPaused(b, screen = 'pause') {
  if (!run || !['count', 'play'].includes(run.phase) || (screen === 'map' && !run.below)) return;
  paused = b; I.enabled = !b && run.phase === 'play';
  if (run.below) run.riding = b && screen === 'map' && ridesOf(run).length > 0;
  if (!run.coop) A.engine(-1);
  const me = myTank();
  U.show(b ? screen : 'hud', { ff: run.ff, level: run.role === 'guest' ? levelHost() : run.level, below: !!run.below, giveUp: !!run.below && run.role !== 'guest', view: run.below && viewOf(run), travel: !!run.riding, coop: run.coop, load: me && loadOn(me), crew: run.coop ? playersNow().filter(t => t.slot !== me?.slot).map(t => ({ slot: t.slot, name: t.name, load: loadOn(t) })) : [] });
}
I.onPause(() => setPaused(!paused)); I.onMap(() => setPaused(true, 'map'));
I.onZoom(() => { if (run && !paused && U.screen === 'hud') R.zoom = R.zoom < 1.25 ? 1.5 : R.zoom < 1.75 ? 2 : 1; });          // one button: closer, closest, all of it

// ---------- The Long Below ----------
// run.below holds the run itself (js/delve.js) on every machine: the host's own, or what the guests unpacked from its packets (gd).
const FLOOR_S = 2.6, DARK_S = 0.12, READY_S = 0.6, LOST_S = 2, SLOW_S = 2.5, RIDE_S = 0.34, RISE_S = 0.3, STILL_S = 0.5, PAN_S = 0.85, FADE_S = 0.25, NEAR_DOOR = 4.5, CALM_S = 1.1;      // SLOW_S: how much longer a room may take to build before the fight begins without its picture
const crewOf = r => r.coop ? N.players() : [{ slot: 0, name: U.name || 'You' }];
/** One run waits in storage, solo only. Anything that is not a run in good order counts as none. */
function savedBelow() { try { const d = D.unpackDelve(store.get('below', null)); return d?.loads[0] && d.lives > 0 && !d.over ? d : null; } catch { return null; } }
function saveBelow(r) {
  const d = r.below; if (r.coop || d.over) return;
  D.tick(d, r.g, 0); if (d.rooms[d.at].cleared) D.noteHulls(d, r.g);
  store.set('below', D.packDelve(d, true));
}
const readBest = () => { const b = store.get('belowBest', null); return Number.isInteger(b?.depth) && b.depth > 0 ? { depth: b.depth, kills: int(b.kills, 0, 99999) } : null; };
/** The deepest floor counts, then the kills. r.newBest: this run holds the record. */
function noteBest(r) {
  const b = readBest(), now = { depth: D.depthOf(r.below) + 1, kills: killsBelow(r) }; if (now.depth === 1 && !now.kills || b && (b.depth > now.depth || b.depth === now.depth && b.kills >= now.kills)) return;
  store.set('belowBest', now); r.newBest = true;
}
function belowTitle() {
  const d = savedBelow();
  return { best: readBest(), save: d && { depth: D.depthOf(d) + 1, chapter: D.floorOf(d).chapter, lives: d.lives, items: itemsIn(d.loads[0]) } };
}
const itemsIn = l => l.r.reduce((a, n) => a + n, 0) + l.p.length + (l.w ? 1 : 0);
function killsBelow(r) {
  if (r.coop) return Object.values(r.kills).reduce((a, n) => a + n, 0);
  return r.below.kills + (r.g && !r.below.rooms[r.below.at].cleared ? r.g.tanks.reduce((a, t) => a + (t.slot >= 0 ? t.kills | 0 : 0), 0) : 0);
}
function startBelow(coop, kept = null) {
  A.unlock(); inLobby = false; paused = false; guest = null;
  const crew = coop ? N.players() : [{ slot: 0 }], d = kept ?? D.newRun((Math.random() * 2 ** 32) >>> 0, crew.length);
  d.level = coop ? levelRoom() : levelAlone();
  if (!kept) { d.lives += LEVELS[d.level].lives; d.loads = {}; for (const p of crew) d.loads[p.slot] = newLoadout(coop ? p.pick?.[0] : myCls); }
  run = { role: coop ? 'host' : 'solo', coop, ff: coop ? ffRoom() : ffAlone(), level: d.level, below: d, m: 1, lives: d.lives, stamp: (Math.random() * 1e9) | 0, skip: [], kills: {}, names: {}, time: d.time, attempt: 0, n: 0, log: [], rng: mulberry((Math.random() * 1e9) | 0) };
  tellFire(run);
  roomUp(run, D.roomGame(d, d.at, d.from, dealIn(run)), true);
}
/** Everyone who is here for the next room. Newcomers get about as many items as the others carry. */
function dealIn(r) {
  const crew = crewOf(r), l = r.below.loads, old = crew.filter(p => l[p.slot]);
  for (const p of crew) { r.names[p.slot] = p.name; if (!l[p.slot]) l[p.slot] = dealRelics(r.rng, newLoadout(p.pick?.[0]), old.length ? Math.round(old.reduce((a, q) => a + itemsIn(l[q.slot]), 0) / old.length) : 0, crew.length); }
  return crew.map(p => ({ slot: p.slot, name: p.name }));
}
/** Host and solo: a new room, or the same one again. */
function roomUp(r, g, card = false) {
  g.ff = r.ff;
  const was = placeOf(r);
  Object.assign(r, { g, m: g.mission.id, lives: r.below.lives, acc: 0, pend: { fire: false, mine: false, skill: false }, room: g.mission.room, kind: g.mission.kind, quiet: g.over === 'win', won: false, dirty: performance.now() });
  r.attempt++; saveBelow(r); if (card) noteBest(r);
  showRoom(r, g.mission, g.tiles, g.tanks, card, was);
}
/** What a guest knows of the room, enough for the renderer: the ground plan with the foes that stand on it. */
function guestRoom(d, snap, id) {
  const fl = D.floorOf(d), q = fl.rooms[snap.room], m = q.map.map(l => [...l]);
  for (const t of snap.tanks) if (t.slot < 0) { const l = m[Math.floor(t.y)], x = Math.floor(t.x); if (l && x in l) l[x] = t.k === 'i' ? 'I' : t.k; }
  return { id, name: q.name, intro: '', chapter: fl.chapter, map: m.map(l => l.join('')), delve: true, kind: q.kind, room: q.id, floor: d.floor, depth: fl.depth };
}
/** The doors of this room that lead to the boss, so that they can look the part. */
function bossDoors(d, ms) {
  const { rooms } = D.floorOf(d), at = rooms[ms.room];
  return Object.fromEntries(D.SIDES.filter(s => at.kind === 'boss' || rooms[at.doors[s]]?.kind === 'boss').map(s => [s, 'boss']));
}
/** Sounds for what the crew's purse and the floor show, the same for host and guest. */
function belowCues(v) {
  const scrap = v.bank?.scrap ?? 0, open = !!v.shaft;
  if (run.purse !== null && scrap < run.purse) A.ui('buy');
  if (run.open === false && open) A.event({ e: 'shaft', x: v.shaft.x ?? 12, y: v.shaft.y ?? 8 });
  run.purse = scrap; run.open = open;
  if (run.lift && run.lit !== run.quiet) {
    if (run.lit === false) A.event({ e: 'liftfree', x: run.lift.x, y: run.lift.y });
    if (run.quiet && run.kind !== 'start' && !store.get('rode', 0)) U.toast('The freight lift here is free. Stand still on it to ride to another one.');
    run.lit = run.quiet;
  }
}
const placeOf = r => r?.below && r.room !== undefined && r.depth !== undefined ? { room: r.room, depth: r.depth } : null, calm = matchMedia('(prefers-reduced-motion: reduce)');
/** The side by which the crew has driven in from the room next door, or null: then there is no way to show. */
function wayIn(d, ms, was) { const q = was && was.depth === ms.depth && D.SIDES.includes(d.from) ? D.floorOf(d).rooms[was.room] : null; return q && was.room !== ms.room && q.doors[D.OPPOSITE[d.from]] === ms.room ? d.from : null; }
/** Every frame in a quiet room: whoever comes near an open door has the room behind it built, a slice at a time. */
function lookAhead(r, v) {
  if (r.phase !== 'play' || !r.quiet || !v.doors || !R.prepare) return; let to = null, bd = NEAR_DOOR ** 2;
  for (const s of D.SIDES) if (v.doors[s] === 'open') { const a = DOOR_AT[s]; for (const t of v.tanks) if (t.slot >= 0 && t.alive) { const q = (t.x - a.x) ** 2 + (t.y - a.y) ** 2; if (q < bd) { bd = q; to = s; } } }
  const d = r.below, id = to ? D.floorOf(d).rooms[r.room]?.doors[to] : -1; if (!(id >= 0) || r.ahead === id) return; const q = D.peek(d, id, D.OPPOSITE[to]); if (!q) return;
  r.ahead = id; R.prepare(q.mission, q.tiles, BIOMES[q.mission.chapter].key, { loot: D.hidden(d, id).map(l => l.i).filter(i => q.tiles[i] === 'x'), key: `${d.seed}/${q.mission.depth}/${id}`, doorKinds: bossDoors(d, q.mission) });
}
/** Shared by host, solo and guest: puts a room up, behind the name of the floor, along the way from the last one, or after a blink of dark. was: where we have just been; left: guests, what the host has left of the change. */
function showRoom(r, ms, tiles, tanks, card, was = null, left = PAN_S) {
  const d = r.below, theme = BIOMES[ms.chapter].key;
  attract = null; paused = false; const from = card ? null : wayIn(d, ms, was), fade = calm.matches; r.way = !!from; r.phase = card ? 'card' : 'dark'; r.left = card ? FLOOR_S : from ? fade && !r.coop ? FADE_S : PAN_S : DARK_S; r.ahead = null; r.tileRev = null; r.viewAt = 0; r.drop = null; r.boss = bossIn(ms); r.via = !card && d.from === 'lift'; r.riseAt = r.dropAt = null; r.lift = D.floorOf(d).rooms[ms.room]?.lift ?? null; r.lit = null; r.liftT = 0; r.liftOff = false; r.riding = false;
  hide(r, D.hidden(d, ms.room), tiles);
  R.loadMission(ms, tiles, theme, { loot: r.hidden, room: true, key: `${d.seed}/${ms.depth}/${ms.room}`, doorKinds: bossDoors(d, ms), ...(from && { pan: { from, fade, secs: fade ? FADE_S : Math.min(PAN_S, Math.max(0.4, left)) } }) });
  if (card && r.depth !== undefined && r.depth !== ms.depth) A.ui('descend');
  r.depth = ms.depth; r.purse = null; r.open = null;
  U.countdown(null);
  if (card) { I.enabled = false; U.show('floor', { view: viewOf(r) }); A.setBiome(theme); } else if (U.screen !== 'hud') U.show('hud', {});
  const slot = r.role === 'guest' ? N.mySlot : 0, me = tanks.find(t => t.slot === slot);
  A.setPlayer({ slot, cls: me?.cls ?? myCls, w: me?.w ?? 0, p: me?.p ?? [] }); A.music(belowScore(r, tanks.filter(t => t.slot < 0 && t.alive).length), r.quiet ? 0.1 : 0.3);
  const fresh = [...new Set(tanks.filter(t => t.slot < 0).map(t => t.k))].filter(k => !U.hasMet(k)); fresh.forEach(U.meet);
  for (const k of fresh.slice(0, 2)) U.toast(`New: ${modelName(k, theme)}. ${FOES[k].blurb}`);
}
const belowScore = (r, foes) => r.boss && foes ? 'boss-' + r.boss : r.kind === 'shop' ? 'shop' : 'below-' + D.floorOf(r.below).biome;
/** The map as this player may see it, not older than a fifth of a second. */
function viewOf(r) { const t = performance.now(); if (!r.view || !r.viewAt || t - r.viewAt > 200) { r.viewAt = t; r.view = D.view(r.below, r.role === 'guest' ? N.mySlot : 0); for (const q of r.view.rooms) if (q.name) q.ground = D.ground(r.below, q.id); } return r.view; }

function tickBelow(r, dt) {        // solo and host only
  r.left -= dt;
  const built = !R.busy || document.hidden || r.left < -SLOW_S;
  if ((r.phase === 'card' || r.phase === 'dark') && r.left <= 0 && built) enterPhase(r, r.quiet || r.way ? 'play' : 'count', READY_S);      // whoever has driven in has seen the room come
  else if (r.phase === 'count' && r.left <= 0) enterPhase(r, 'play', 0);
  else if (r.phase === 'lift' && r.left <= 0) { const crew = dealIn(r); return roomUp(r, D.ride(r.below, r.g, r.to, crew)); }
  else if (r.phase === 'choice') tickChoice(r);
  else if (r.phase === 'play' && r.quiet && r.below.owed && (r.calm = (r.calm ?? 0) + dt) > CALM_S) belowCards(r);
  else if (r.phase === 'play' && r.coop && r.quiet) hearRides(r);
  else if (r.phase === 'over' && r.left <= 0) {
    const g = D.retry(r.below, r.g, dealIn(r));
    if (!g) { r.phase = 'gameover'; r.lives = 0; r.dirty = performance.now(); return showEnd(r); }
    roomUp(r, g); U.toast(`Tank lost. ${r.lives === 1 ? 'This is the last one.' : r.lives + ' are left.'}`);
  }
}
/** A won fight, and a moment to see it: everybody chooses a card, then the room goes on as it was. */
function belowCards(r) {
  r.calm = 0; r.load = r.below.loads; r.queue = [D.cards(r.below, []).kind]; r.dirty = performance.now();
  if (paused) paused = false;
  A.engine(-1); nextChoice(r);
}
function afterCards(r) {
  D.dealt(r.below, r.g); r.dirty = performance.now(); saveBelow(r);
  const t = r.g.tanks.find(t => t.slot === 0); if (t) A.setPlayer({ slot: 0, cls: t.cls, w: t.w, p: t.p });
  enterPhase(r, 'play', 0);
}
/** After every step: pays, opens, ends or leaves the room. True when the room is not the one it was. */
function belowStep(r) {
  const d = r.below, g = r.g, was = r.quiet, news = D.tick(d, g, TICK);
  r.quiet = g.over === 'win'; r.time = d.time;
  if (news) r.dirty = performance.now();
  if (r.phase !== 'play') return false;
  if (r.quiet && !was && r.kind === 'boss') U.toast('The way to the next sector is open.');
  if (D.fate(d, g) === 'lost') {
    r.phase = 'over'; r.left = LOST_S; r.dirty = performance.now(); onOver(r);
    if (!r.coop) { if (d.lives > 1) { d.lives--; saveBelow(r); d.lives++; } else store.set('below', null); }     // closing the page now does not undo it
    return false;
  }
  if (g.exit && d.owed) { r.calm = CALM_S; return false; }           // nobody drives off without a card; the way on is still there afterwards
  if (g.exit) {
    if (g.exit.door === 'down' && d.floor === D.FLOORS - 1) { r.phase = 'victory'; r.won = true; r.dirty = performance.now(); saveBelow(r); showEnd(r); } else descend(r);
    return true;
  }
  if (news && r.quiet) saveBelow(r);
  return false;
}
/** Through the door or down the shaft that the crew stands in. */
function descend(r) { const down = r.g.exit.door === 'down', crew = dealIn(r); roomUp(r, D.pass(r.below, r.g, crew), down); }
// ---------- coffin lifts: the short way between quiet rooms ----------
/** Where our own hull could go from where it stands; empty when it does not stand on a lift that runs. */
function ridesOf(r) { return r.phase === 'play' && r.quiet && r.below.at === r.room && D.inCage(r.lift, myTank()) ? D.liftsFrom(r.below) : []; }
/** Host and solo: the lid goes down, the whole crew with it. */
function startRide(r, to, slot) {
  if (r.phase !== 'play' || r.below.owed || !D.mayRide(r.below, r.g, slot, to)) return false;
  hostEvent(r, { e: 'lift', x: r.lift.x, y: r.lift.y, slot, i: to });
  r.phase = 'lift'; r.left = RIDE_S; r.to = to; dropLid(r); return true;
}
function dropLid(r) { r.dropAt = performance.now(); if (paused) { paused = false; U.show('hud', {}); } }
/** A lit lift was picked on the map. A guest asks the host with its pick: [hull, 0, which room this was asked in and the how-manieth time, where to + 1]. */
function rideTo(id) {
  const r = run; if (!r?.below || !r.riding) return;
  setPaused(false); store.set('rode', 1);
  if (guest) { guest.ask = ((guest.ask ?? 0) + 1) % 9; N.setPick([myCls, 0, guest.a % 1000 * 9 + guest.ask + 1, id + 1]); }
  else if (!startRide(r, id, 0)) U.toast('You have to stand on the lift.');
}
/** Host: what the guests ask for. An ask holds for a moment, as their hull may still be on its way here; then it is void. */
function hearRides(r) {
  const now = performance.now(); r.asks ??= {};
  for (const p of N.players()) {
    const n = p.pick?.[2], to = p.pick?.[3]; if (p.slot === 0 || !n || !to || Math.floor((n - 1) / 9) !== r.attempt % 1000) continue;
    const id = r.attempt + ':' + n; if (r.asks[p.slot]?.id !== id) r.asks[p.slot] = { id, till: now + 800 };
    if (now < r.asks[p.slot].till && startRide(r, to - 1, p.slot)) return;
  }
}
/** Every frame: counts how long we stand still on the lid and then opens the map. Whoever has just come up, or closed the map, drives off first. */
function liftStep(r, me, input, dt) {
  if (!r.lift || r.phase !== 'play') { r.liftT = 0; return; }
  if (!D.inCage(r.lift, me)) { r.liftOff = true; r.liftT = 0; return; }
  if (paused || U.screen !== 'hud' || !r.liftOff || !r.quiet || input.fire || Math.hypot(input.mx, input.my) > 0.15 || !ridesOf(r).length) { r.liftT = 0; return; }
  if ((r.liftT += dt) >= STILL_S) { r.liftOff = false; r.liftT = 0; setPaused(true, 'map'); }
}
/** The lift as the renderer wants it, and the dark that hides the change of rooms. */
function liftView(r) {
  const now = performance.now(); if (r.via && r.riseAt === null && !R.busy && r.phase !== 'dark') r.riseAt = now;
  const rise = !r.via ? 1 : r.riseAt === null ? 0 : Math.min(1, (now - r.riseAt) / 1000 / RISE_S);
  U.dark(r.phase === 'lift' || (r.via && r.riseAt === null));
  return r.lift && { x: r.lift.x, y: r.lift.y, lit: r.quiet, drop: r.phase === 'lift' && r.dropAt ? Math.min(1, (now - r.dropAt) / 1000 / RIDE_S) : 0, rise };
}
function liftCard(r, me) {
  if (!r.lift || !r.quiet || r.phase !== 'play' || !D.inCage(r.lift, me)) return null;
  const n = ridesOf(r).length, how = !n ? 'No other lift is running yet. Clear an area that has one.' : r.liftOff ? 'Stand still to choose where to go.' : 'Open the map to ride, or drive off and back on.';
  return { id: 'lift', kind: 'lift', sign: 'klift', name: 'Freight lift', text: `It goes to any other lift that is running.${r.coop ? ' The whole crew rides along.' : ''}`, rarity: -1, css: '#bfe85c', itemBad: '', price: 0, swaps: '', how, can: n > 0 && r.liftOff, hold: r.liftT / STILL_S, low: r.lift.y < 8.5 };
}
const placeName = id => { const q = D.floorOf(run.below).rooms[id]; return !q ? '' : q.kind === 'fight' || q.kind === 'start' ? q.name : D.KIND_NAMES[q.kind]; };
function giveUp() { const r = run; if (!r?.below || r.role === 'guest' || !['count', 'play'].includes(r.phase)) return; paused = false; r.below.over = 'lost'; r.gaveUp = true; r.phase = 'gameover'; r.dirty = performance.now(); showEnd(r); }
function showBelowEnd(r) {
  const d = r.below, win = r.phase === 'victory', slot = r.role === 'guest' ? N.mySlot : 0, load = cleanLoadout(d.loads[slot] ?? newLoadout()); noteBest(r);
  if (r.role === 'solo' && !win) store.set('below', null);
  A.music(win ? 'win' : 'lose', win ? 1 : 0.6); U.countdown(null);
  r.viewAt = 0; U.show('belowEnd', { win, gaveUp: !!r.gaveUp, view: viewOf(r), kills: killsBelow(r), items: itemsIn(load), time: d.time, best: readBest(), newBest: !!r.newBest, tally: tally(r), load, canRestart: r.role !== 'guest' });
}
const SUPPLY = { armor: ['Armour plate', () => '+1 armour.'], spare: ['Spare shells', i => `+${i} spare shells.`], key: ['Key', () => 'It opens one locked door.'], life: ['Reserve tank', () => 'One more tank for the crew.'] };
function belowEvent(ev) {
  const slot = guest ? N.mySlot : 0, mine = ev.slot === slot, q = CARDS[ev.kind]?.[ev.i], s = SUPPLY[ev.kind];
  if (ev.e === 'pick' && (q || s)) {
    if (mine) { U.toast(q ? `${q.name}: ${q.text}${q.bad ? ' But: ' + q.bad : ''}` : `${s[0]}: ${s[1](ev.i)}`); if (ev.kind === 'w' || ev.kind === 'p') run.drop = { x: ev.x, y: ev.y }; }
    else if (run.coop && (q || ev.kind === 'life' || ev.kind === 'key')) U.toast(`${run.names[ev.slot] || 'An ally'} takes: ${q ? q.name : s[0]}.`);
  }
  if (ev.e === 'lift' && !mine && run.coop && placeName(ev.i)) U.toast(`${run.names[ev.slot] || 'An ally'} takes the crew to: ${placeName(ev.i)}.`);
  if (ev.e === 'door' && ev.i === 1) U.toast('Unlocked.');
  if (ev.e === 'door' && ev.i === 2) U.toast('The wall is down. There is a way through.');
  if (ev.e === 'door' && ev.i === 3) U.toast('Locked. You need a key.');
  if (ev.e === 'canary' && mine) U.toast('A hollow wall is near.');
}
/** What we carry has changed: into the record with it, and say what a bargain or a contract took. */
function watchLoad(r, me) {
  const l = loadShown(me), was = r.shownLoad; if (l === was) return; r.shownLoad = l;
  U.record(l); A.setPlayer({ slot: me.slot, cls: l.cls, w: l.w, p: l.p });
  if (was) l.r.forEach((n, i) => { if (n < was.r[i] && r.told !== i) U.toast(`${ITEMS[i].name} is gone.`); }); r.told = null;
}
const NO_PURSE = { scrap: 0, keys: 0, lives: 0 };
/** The nearest thing that wants a decision, as its card shows it. */
function thingNear(r, v, me) {
  if (!me?.alive || !v.things?.length || r.phase !== 'play') return null;
  let q = null, best = 1.35; for (const o of v.things) if (!loose(o)) { const d = Math.hypot(o.x - me.x, o.y - me.y); if (d < best) { best = d; q = o; } }
  if (r.drop && Math.hypot(r.drop.x - me.x, r.drop.y - me.y) > 1.1) r.drop = null;
  if (!q) return null;
  const got = r.role === 'guest' ? (r.below && r.below.at === r.room ? r.below.rooms[r.room]?.got : null) : v.got, bank = v.bank ?? r.below ?? NO_PURSE, i = D.thingInfo(q, me, bank, got), poor = i.price > bank.scrap;
  const mineYet = r.drop && Math.hypot(r.drop.x - q.x, r.drop.y - q.y) < 0.3 && (q.kind === 'w' || q.kind === 'p');
  const how = mineYet ? 'You have just put this down.' : q.off ? 'You cannot afford this now.' : i.served ? 'One for each of you. You have had yours.' : poor ? `You need ${i.price - bank.scrap} more spare parts.` : i.can ? 'Stand still to take it. Drive on to leave it.'
    : q.kind === 'w' ? 'You carry this gun already.' : q.kind === 'armor' ? 'You cannot carry more armour.' : 'You cannot carry more of these.';
  return { ...i, id: `${q.id},${q.kind},${q.i},${i.price},${i.rarity},${i.swaps},${poor}`, kind: q.kind, sign: CARDS[q.kind]?.[q.i]?.key ?? q.kind, how, poor, can: i.can && !mineYet, hold: q.hold || 0, low: q.y < 8.5 };
}
function belowHud(r, v, me) {
  const view = viewOf(r), dots = v.tanks.filter(t => t.slot >= 0 && t.alive && Number.isFinite(t.x + t.y)).map(t => ({ slot: t.slot, x: t.x, y: t.y })), bank = v.bank ?? r.below, here = view.rooms.find(q => q.id === r.room), fight = !here || here.kind === 'fight' || here.kind === 'start';
  if (paused && U.screen === 'map') U.show('map', { view, dots, coop: r.coop, travel: r.riding });
  return { title: `Sector ${view.floor + 1 + view.deep * D.FLOORS}`, room: fight ? D.floorOf(r.below).rooms[r.room]?.name ?? '' : D.KIND_NAMES[here.kind], scrap: bank.scrap, keys: bank.keys, view, dots, quiet: v.over === 'win', thing: thingNear(r, v, me) ?? liftCard(r, me) };
}
/** The run for the guests: for a while after every change, and now and then for whoever missed it. */
function belowWire(r, seq) {
  const t = performance.now(); if (t - r.dirty > 2000 && seq % 12) return '';
  if (!(t - r.wireAt < 100) || r.wireOf !== r.attempt) { r.wireAt = t; r.wireOf = r.attempt; r.wire = D.packDelve(r.below); }
  return r.wire;
}
let gd = null;                     // guest: the last run that arrived in good order
/** The host's run, or 'wait' while a new room has come without the run it belongs to. */
function readBelow(s, snap, now, fresh) {
  if (!snap.visit) return 'wait';
  if (typeof s.d === 'string' && s.d !== gd?.text && !(gd && now - gd.at < 0.04)) {
    let d = null; try { d = D.unpackDelve(s.d); } catch { /* not a run */ }
    if (d) gd = { text: s.d, d, id: s.id, at: now };
  }
  if (gd?.id !== s.id || (fresh && gd.d.at !== snap.room) || !gd.d.rooms[snap.room]) return fresh || !run?.below ? 'wait' : run.below;
  return gd.d;
}

// ---------- input ----------
let last = { mx: 0, my: 0, aim: 0, aimDist: 6, fire: false, mine: false, skill: false };
/** A stick has no exact distance (on touch, firing even needs it at the rim): lob at the foe it points to, else as far as it is pushed. */
function stickRange(t, aim, reach) {
  let best = 0.22, dist = 1.5 + 7.5 * reach;
  for (const f of (guest ? guest.snaps.at(-1)?.tanks : run?.g?.tanks) ?? []) if (f.slot < 0 && f.alive && !(f.cloak > 0.5)) {
    const off = Math.abs(wrapAngle(Math.atan2(f.y - t.y, f.x - t.x) - aim)); if (off < best) { best = off; dist = Math.hypot(f.x - t.x, f.y - t.y); }
  }
  return dist;
}
function readInput() {
  const i = I.read(), t = myTank();
  let aim = i.aim, aimDist = last.aimDist;
  if (i.aimMode === 'pointer') { if (t) { const p = R.pick(i.px, i.py); if (Number.isFinite(p.x)) { aim = Math.atan2(p.y - t.y, p.x - t.x); aimDist = Math.hypot(p.x - t.x, p.y - t.y); } } }
  else if (t && statsOf(t).lob) aimDist = stickRange(t, aim, i.reach);
  if (!I.enabled) { aim = last.aim; aimDist = last.aimDist; }
  // On touch the stick that aims also fires: it waits for the barrel, or every first shot would go wide.
  const early = i.fire && currentDevice() === 'touch' && t && !statsOf(t).wind && Math.abs(wrapAngle(aim - t.ta)) > 0.14;
  return last = { mx: i.mx, my: i.my, aim, aimDist, fire: i.fire && !early, mine: i.mine, skill: i.skill };
}
function myTank() {
  if (guest) return guest.me;
  return run?.g?.tanks.find(t => t.slot === 0);
}

// ---------- simulation (solo and host) ----------
let sendAcc = 0;
const coolsOf = g => { const c = {}; for (const t of g.tanks) if (t.slot >= 0) c[t.slot] = statsOf(t).cooldown; return c; };
function advance(dt, input) {
  const r = run;
  const frozen = paused && !r.coop;
  if (!frozen) r.below ? tickBelow(r, dt) : tickPhase(dt);
  if (run !== r || !r.g) return;
  if (!frozen && (r.phase === 'play' || r.phase === 'over' || r.phase === 'result' || (r.phase === 'choice' && r.g.over))) {
    r.time += dt; r.acc = Math.min(r.acc + dt, 0.25);
    r.pend.fire ||= input.fire; r.pend.mine ||= input.mine; r.pend.skill ||= input.skill;
    const live = r.phase === 'play';
    while (r.acc >= TICK) {
      r.acc -= TICK;
      const inputs = live && r.coop ? N.inputs(coolsOf(r.g)) : {};
      if (live) inputs[0] = { ...input, fire: r.pend.fire, mine: r.pend.mine, skill: r.pend.skill };
      r.pend.fire = input.fire && live; r.pend.mine = r.pend.skill = false;
      step(r.g, inputs, TICK);
      const evs = r.g.events.splice(0); dealLines(r, evs); for (const ev of evs) hostEvent(r, ev);
      if (r.below && belowStep(r)) break;
    }
  }
  const gap = ['web', 'rtc'].includes(net.kind) ? 1 / 30 : 1 / SNAP_HZ;       // the claude.ai room cannot take more than SNAP_HZ
  if (r.coop && (sendAcc += dt) >= gap - 0.002) {
    sendAcc = Math.min(Math.max(0, sendAcc - gap), gap);
    const now = performance.now();
    r.log = r.log.filter(e => now - e.at < 600);
    N.sendState(hostState(r));
  }
}
/** [round, kind, [[slot, taken + 1 or 0, ...cards], ...], [[slot, hull, gun + 64 for each further copy of it, items two to a hex digit, [passive arms], [their copies]], ...]] */
const ROUND = ['r', 'w', 'p'], CARDS = { w: GUNS, p: PASSIVES, r: ITEMS };
function packChoice(r) {
  const c = r.choice, s = Object.keys(c.offers), on = N.players().map(p => p.slot).filter(k => r.load[k]);
  return [c.id, ROUND.indexOf(c.kind), s.map(k => [+k, (c.picked[k] ?? -1) + 1, ...c.offers[k]]), on.map(k => { const l = r.load[k]; return [k, l.cls, l.w + 64 * ((l.wg || 1) - 1), packItems(l.r), l.p, l.pg]; })];
}
const packItems = a => { let s = ''; for (let i = 0; i < a.length; i += 2) s += (a[i] * 4 + (a[i + 1] | 0)).toString(16); return s; };
const readItems = s => [...(typeof s === 'string' ? s.slice(0, ITEMS.length) : '')].flatMap(c => { const n = parseInt(c, 16) || 0; return [n >> 2, n & 3]; });
function readChoice(v) {
  if (!Array.isArray(v) || !Number.isInteger(v[0]) || v[0] < 1 || v[0] > 9999 || !Array.isArray(v[2]) || !Array.isArray(v[3])) return null;
  const kind = Number.isInteger(v[1]) ? ROUND[v[1]] : null; if (!kind) return null;
  const cards = CARDS[kind], offers = {}, picked = {}, loads = {};
  for (const q of v[2].slice(0, 4)) {
    if (!Array.isArray(q) || !(int(q[0], -1, 9) in [0, 1, 2, 3])) continue;
    const o = q.slice(2, 5); if (!o.length || !o.every(i => Number.isInteger(i) && cards[i])) continue;
    offers[q[0]] = o; if (Number.isInteger(q[1]) && q[1] >= 1 && (q[1] <= o.length || q[1] === KEEP + 1)) picked[q[0]] = q[1] - 1;
  }
  for (const q of v[3].slice(0, 4)) if (Array.isArray(q) && int(q[0], -1, 9) in [0, 1, 2, 3]) loads[q[0]] = cleanLoadout({ cls: q[1], w: q[2] % 64, wg: Math.floor(q[2] / 64) + 1, r: readItems(q[3]), p: q[4], pg: q[5] });
  return { id: v[0], kind, offers, picked, into: {}, loads };
}
const COSMETIC = new Set(['beep', 'fizzle', 'bounce', 'fire', 'clang', 'hatch', 'mine', 'toll', 'pas', 'pull', 'crack', 'strike']);
/** Session state plus snapshot. A crowded fight with long names can outgrow the 4 KiB limit: then the oldest and least telling events go. */
function hostState(r) {
  let evs = r.log.map(e => e.ev);
  const done = ENDS.includes(r.phase), room = N.stateRoom(), seq = ++r.n;     // names travel here only for the tally
  const make = () => ({ a: r.attempt, id: r.stamp, ph: r.phase, l: +Math.max(0, r.left).toFixed(2), m: r.m, lv: r.lives, w: r.won ? 1 : 0,
    ...(r.ff !== true && { ff: ffCode(r.ff) }), k: tally(r).map(p => done ? [p.slot, p.n, p.name] : [p.slot, p.n]), tm: Math.round(r.time), ...(r.phase === 'choice' && { c: packChoice(r) }), ...(r.below && { b: 1, ...(pack && { d: pack }) }), s: packSnap(r.g, evs, seq) });
  let pack = r.below ? belowWire(r, seq) : '', s = make();
  while (evs.length && enc.encode(JSON.stringify(s)).length > room) {
    const calm = evs.filter(e => !COSMETIC.has(e.e));
    evs = calm.length < evs.length ? calm : evs.slice(Math.ceil(evs.length / 2));
    s = make();
  }
  if (pack && enc.encode(JSON.stringify(s)).length > room) { pack = ''; s = make(); }   // the fight first; the map comes with a later packet
  return s;
}
const enc = new TextEncoder(), ENDS = ['result', 'gameover', 'victory'];
let evN = 0;
const cues = createCues();
/** Which line a dying crew cries is settled here, once for everybody in the room. The last foe and a boss never go without words. */
function dealLines(r, evs) {
  const won = evs.some(e => e.e === 'win'); let mute = null, any = false; const key = BIOMES[r.g.mission.chapter]?.key, t = performance.now() / 1000;
  for (const ev of evs) if (ev.e === 'die' && !(ev.slot >= 0)) { ev.say = cues.cue(key, ev.k, t, !!FOES[ev.k]?.boss); if (ev.say) any = true; else mute = ev; }
  if (won && !any && mute) mute.say = cues.cue(key, mute.k, t, true);
}
function hostEvent(r, ev) {
  if (ev.e === 'die' && ev.slot < 0) {
    if (ev.id[0] === 'e') r.skip.push(ev.id);
    const by = /^p(\d)$/.exec(ev.by || ''); if (by) r.kills[by[1]] = (r.kills[by[1]] || 0) + 1;
  }
  if (r.coop) r.log.push({ at: performance.now(), ev: { ...ev, n: evN = (evN + 1) % 8000000 } });
  playEvent(ev);
}
function playEvent(ev) {
  const mood = A.event(ev);                                        // the line a dying crew is given, if any: the picture is told of it, so that fire is fire
  if (!document.hidden) R.event(mood ? { ...ev, mood } : ev);
  if (run?.hidden?.size) {
    if (ev.e === 'bounce' || ev.e === 'fizzle') rattle(run, ev);
    else if (ev.e === 'crate') { const i = ev.i ?? Math.floor(ev.y) * 24 + Math.floor(ev.x); if (run.hidden.delete(i)) { A.event({ e: 'unbox', x: ev.x, y: ev.y }); if (!document.hidden) R.event({ e: 'unbox', x: ev.x, y: ev.y }); } }
  }
  if (ev.e === 'strike') { const me = 'p' + (guest ? N.mySlot : 0), t = (guest ? guest.snaps.at(-1)?.tanks : run?.g?.tanks)?.find(t => t.id === ev.id); if (ev.id === me || ev.by === me) HC.show(ev, t, ev.id === me); }
  if (ev.e === 'phase') U.banner(ev.phase === 1 ? 'Armour damaged' : 'On fire', 'It will attack faster now', 1800);
  if (ev.e === 'pair') wake(ev);
  if (run) belowEvent(ev);
  if (ev.e === 'spent' && ev.slot === (guest ? N.mySlot : 0) && ITEMS[ev.i]) { U.toast(`${ITEMS[ev.i].name} is gone.`); if (run) run.told = ev.i; }
  if (ev.e === 'die' && ev.slot >= 0 && run?.coop) U.toast(ev.slot === (guest ? N.mySlot : 0) ? 'Your tank is knocked out. Watching the others.' : `${run.names[ev.slot] || 'An ally'} is knocked out.`);
}

/** A secret pair: a moment for whoever carries it, a line for the others. Once per run, however often the sim says so. */
function wake(ev) {
  const q = PAIRS[ev.i], id = ev.slot + ':' + ev.i; if (!q || !run || (run.awake ??= new Set()).has(id)) return;
  run.awake.add(id);
  if (ev.slot !== (guest ? N.mySlot : 0)) { if (run.coop) U.toast(`${run.names[ev.slot] || 'An ally'} found a combination: ${q.name}.`); return; }
  U.recordPair(ev.i);
  const now = performance.now(), at = Math.max(now, run.pairTill || 0), r = run; r.pairTill = at + 3600;        // two at once: one after the other
  const say = () => { if (run === r && ['play', 'over'].includes(r.phase)) { U.banner(q.name, q.text, 3400, 'pair'); } };
  if (at > now) setTimeout(say, at - now); else say();
}

// ---------- guest ----------
const PHASES = ['card', 'dark', 'lift', 'count', 'play', 'over', 'choice', ...ENDS], EVENTS = new Set([...COSMETIC, 'boom', 'crate', 'hit', 'die', 'phase', 'win', 'lose', 'skill', 'pair', 'mark', 'flame', 'lob', 'charge', 'burrow', 'surface', 'pick', 'spent', 'door', 'canary', 'lift', 'fuse']), SUPPLIES = ['armor', 'spare', 'scrap', 'key', 'life'];
const int = (v, lo, hi) => Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : lo;
/** The snapshot comes from another person's browser: keep only what the sim could have produced. */
function saneSnap(snap) {
  const ids = new Set();
  snap.tanks = snap.tanks.filter(t => (t.k === 'p' ? /^p[0-3]$/ : /^[em]\d+$/).test(t.id) && !ids.has(t.id) && ids.add(t.id));
  snap.events = snap.events.map(saneEvent).filter(Boolean);
  if (snap.things) { const seen = new Set(); snap.things = snap.things.filter(q => !seen.has(q.id) && seen.add(q.id)); }
  return snap;
}
const NEAR = [-3, 27], ID = /^([pem]\d{1,5})?$/;            // positions: the arena and a little beyond
const FIELDS = { x: NEAR, y: NEAR, x2: NEAR, y2: NEAR, a: [-7, 7], a2: [-7, 7], a3: [-7, 7], r: [0, 8], t: [0, 10], hp: [0, 9999] }, WHOLE = { slot: [-1, 3], w: [0, GUNS.length - 1], i: [0, 9999], plate: [0, 9], phase: [0, 9], say: [0, 11], c: [0, 63], mm: [0, 4095], pen: [0, 4095] };
/** Copies the fields we know, each within its bounds; anything else about the event makes it void. */
function saneEvent(e) {
  if (!e || !EVENTS.has(e.e) || !Number.isSafeInteger(e.n)) return null;
  const o = { e: e.e, n: e.n };
  for (const k in FIELDS) if (e[k] !== undefined) { if (!Number.isFinite(e[k]) || e[k] < FIELDS[k][0] || e[k] > FIELDS[k][1]) return null; o[k] = e[k]; }
  for (const k in WHOLE) if (e[k] !== undefined) { if (!Number.isInteger(e[k]) || e[k] < WHOLE[k][0] || e[k] > WHOLE[k][1]) return null; o[k] = e[k]; }
  for (const k of ['id', 'by']) if (e[k] !== undefined) { if (typeof e[k] !== 'string' || !ID.test(e[k])) return null; o[k] = e[k]; }
  const nowhere = ['win', 'lose', 'pair', 'spent'].includes(e.e); if (!nowhere && (o.x === undefined || o.y === undefined)) return null;
  if (e.k !== undefined) {                                   // whose doing: a hull, a passive arm, or a kind of tank
    const n = e.e === 'skill' ? CREWS.length : e.e === 'pas' ? PASSIVES.length : 0;
    if (n ? !Number.isInteger(e.k) || e.k < 0 || e.k >= n : e.k !== 'p' && !(typeof e.k === 'string' && Object.hasOwn(FOES, e.k))) return null;
    o.k = e.k;
  }
  if (e.e === 'pair' && !(PAIRS[o.i] && o.slot >= 0)) return null;
  if (e.e === 'spent' && !(ITEMS[o.i] && o.slot >= 0)) return null;
  if (e.e === 'pick') { if (!SUPPLIES.includes(e.kind) && (!Object.hasOwn(CARDS, e.kind) || !CARDS[e.kind][o.i])) return null; o.kind = e.kind; }
  if (e.e === 'door' && !(o.i <= 3) || ['canary', 'lift'].includes(e.e) && !(o.slot >= 0)) return null;
  if (e.e === 'strike' && !['a', 'a2', 'a3', 'id', 'k', 'c', 'i', 'mm', 'pen'].every(k => o[k] !== undefined)) return null;
  return o;
}
function guestState(s) {
  if (!s || typeof s !== 'object' || !Number.isInteger(s.m) || !MISSIONS[s.m - 1] || !Number.isInteger(s.id) || !Number.isInteger(s.a) || !PHASES.includes(s.ph)) return;
  const fresh = !guest || guest.id !== s.id || guest.a !== s.a, prev = fresh ? null : guest.snaps.at(-1);
  const now = performance.now() / 1000, ms = MISSIONS[s.m - 1];
  if (fresh && guest && now - guest.born < 0.5) return;         // building an arena is dear: not more than twice a second
  const raw = unpackSnap(s.s, prev);
  if (!raw || (prev && raw.t < prev.t)) return;
  const below = s.b === 1 ? readBelow(s, raw, now, fresh) : null; if (below ? below === 'wait' : raw.visit) return;
  const snap = saneSnap(raw), left = Number.isFinite(s.l) ? Math.min(20, Math.max(0, s.l)) : 0;
  if (fresh) {
    const same = guest?.id === s.id, place = same ? placeOf(run) : null;
    guest = { id: s.id, a: s.a, born: now, snaps: [], evs: [], seen: same ? guest.seen : -1, off: null, offTo: 0, offs: [], me: null, hist: [], ex: 0, ey: 0, cd: 0, shots: [], dashes: [], skillTo: 0, ghosts: [], known: new Set(), gap: 0.05 };
    run = { role: 'guest', coop: true, below, room: raw.room, chapter: same ? run.chapter : undefined, awake: same ? run.awake : undefined, names: same ? run.names : {}, kills: {}, ff: ffFrom(s.ff), g: null, m: s.m, lives: int(s.lv, 0, 99), phase: '' };
    inLobby = false;
    if (below) { run.quiet = snap.over === 'win'; run.kind = D.floorOf(below).rooms[raw.room].kind; showRoom(run, guestRoom(below, snap, s.m), snap.tiles, snap.tanks, s.ph === 'card', place, left); }
    else enterMission(run, ms, snap.tiles, foeList(snap.tanks));
    if (!same) tellFire(run);
    if (guest.seen < 0) guest.seen = Math.max(-1, ...snap.events.map(e => e.n));
  }
  const g = guest, r = run; r.ff = ffFrom(s.ff);
  if (below) { r.below = below; r.quiet = snap.over === 'win'; }
  r.lives = int(s.lv, 0, 99); r.won = s.w === 1; r.time = Number.isFinite(s.tm) ? Math.max(0, s.tm) : 0; r.left = left;
  for (const t of snap.tanks) if (t.slot >= 0) r.names[t.slot] = cleanName(t.name);
  for (const k of Array.isArray(s.k) ? s.k.slice(0, 4) : []) if (Array.isArray(k)) {
    const slot = int(k[0], 0, 3); r.kills[slot] = int(k[1], 0, 9999);
    if (typeof k[2] === 'string') r.names[slot] = cleanName(k[2]);
  }
  if (s.ph === 'choice') {
    const c = readChoice(s.c), was = r.choice, me = N.mySlot;
    if (c && was?.id === c.id && was.mine && c.picked[me] === undefined) { c.picked[me] = was.mine - 1; c.mine = was.mine; }   // the host has yet to hear of it
    if (r.phase !== 'choice') { r.phase = 'choice'; paused = false; I.enabled = false; U.countdown(null); }
    if (c) { r.choice = c; g.load = c.loads[me]; }
    showChoice(r);
  } else if (s.ph !== r.phase) {
    r.choice = null;
    r.phase = s.ph;
    if (s.ph === 'count') enterPhase(r, 'count', left);
    else if (s.ph === 'play') { if (!paused && U.screen !== 'hud') U.show('hud', {}); enterPhase(r, 'play', 0); }
    else if (s.ph === 'lift') dropLid(r);
    else if (s.ph === 'over') { onOver(r); if (U.screen !== 'hud') U.show('hud', {}); }
    else if (ENDS.includes(s.ph)) {
      if (!below && r.won && r.m < MISSIONS.length && r.m + 1 > best) store.set('best', best = r.m + 1);
      paused = false; showEnd(r);
    }
  }
  syncClock(g, snap, prev, now);
  g.snaps.push(snap); if (g.snaps.length > 12) g.snaps.shift();
  for (const e of snap.events) if (e.n > g.seen || g.seen - e.n > 4000000) {
    g.seen = e.n;
    if (e.e === 'fire' && e.id === 'p' + N.mySlot && g.shots.length) g.shots.shift();   // already seen and heard here
    else if (e.e === 'skill' && e.id === 'p' + N.mySlot && g.dashes.length) g.dashes.shift();
    else if (!document.hidden) g.evs.push({ t: snap.t, e });
  }
  reconcile(snap, now);
}
/** Chooses how far behind the host to draw: enough that late and lost packets rarely leave a gap. */
function syncClock(g, snap, prev, now) {
  if (prev && snap.t === prev.t) g.offs = [];                   // the host's clock stands still between missions
  if (prev && snap.t > prev.t && snap.t - prev.t < 0.2) g.gap += (snap.t - prev.t - g.gap) * 0.1;      // usual time between packets
  g.offs.push(snap.t - now); if (g.offs.length > 24) g.offs.shift();
  const o = [...g.offs].sort((a, b) => a - b);
  g.offTo = Math.min(o.at(-1) - g.gap * 1.6 - 0.012, o[Math.floor(o.length * 0.1)] - g.gap * 1.1);
  if (g.off == null || g.offs.length < 3 || Math.abs(g.offTo - g.off) > 0.6) g.off = g.offTo;
}
const FROM_HOST = ['hp', 'shellsOut', 'minesOut', 'name', 'cls', 'w', 'p', 'pg', 'relics', 'pairs', 'armor', 'spare', 'pas', 'stun', 'slow', 'brk', 'lost'], SKILL = ['skill', 'skillN', 'act', 'under'];
/** Compares where the host has us with where we were when that input left. Packet times wobble, so the nearest point of our own
 *  recent path counts: only real disagreement (a shove, a lost input) moves the tank. */
function reconcile(snap, now) {
  const g = guest, t = snap.tanks.find(t => t.slot === N.mySlot);
  if (!t) { g.me = null; return; }
  if (!g.me) { if (t.alive) { g.me = { ...t, dead: false }; g.hist = []; } return; }
  if (!t.alive) { if (!g.me.dead) { g.me.dead = true; g.ex = t.x - g.me.x; g.ey = t.y - g.me.y; } return; }
  if (g.me.dead) { g.me = { ...t, dead: false }; g.hist = []; }
  for (const k of FROM_HOST) g.me[k] = t[k];
  if (now > g.skillTo) for (const k of SKILL) g.me[k] = t[k];   // until our own press has made the round trip, we know better
  const then = now - N.ping / 1000;
  let h = null, dist = Infinity;
  for (const p of g.hist) {
    if (p.t < then - 0.2) continue;
    if (p.t > then + 0.1 && h) break;
    const d = Math.hypot(t.x - p.x, t.y - p.y); if (d < dist) { dist = d; h = p; }
  }
  h ??= g.hist.at(-1); if (!h) { if (run.phase !== 'play') Object.assign(g.me, { x: t.x, y: t.y, a: t.a }); return; }
  g.ex = t.x - h.x; g.ey = t.y - h.y;
  const d = Math.hypot(g.ex, g.ey);
  if (d > 1.5) { Object.assign(g.me, { x: t.x, y: t.y, a: t.a }); g.hist = []; g.ex = g.ey = 0; }
  else if (d > 0.3) g.me.a = wrapAngle(g.me.a + wrapAngle(t.a - h.a) * 0.3);
}
const lerp = (a, b, f) => a + (b - a) * f;
const lerpA = (a, b, f) => wrapAngle(a + wrapAngle(b - a) * f);
/** Our own tank answers at once; walls and other hulls are felt here too, so the host seldom has to correct it. */
function predict(g, dt, input, tanks, tiles, now) {
  const m = g.me, k = Math.min(1, dt * 8), dx = g.ex * k, dy = g.ey * k, arena = { tiles, w: 24, h: 16 };
  m.x += dx; m.y += dy; g.ex -= dx; g.ey -= dy;
  for (const h of g.hist) { h.x += dx; h.y += dy; }
  if (m.dead || run.phase !== 'play') return;
  dt = Math.min(dt, 0.1);
  const st = statsOf(m); if (m.stun > 0) { m.stun -= dt; input = { ...input, mx: 0, my: 0, fire: false, skill: false }; }
  if (input.skill && useSkill(m, input)) {                     // the ability answers at once too: a dash is moveTank with m.act running
    g.skillTo = now + m.act + N.ping / 1000 + 0.35; g.dashes.push(now); playEvent({ e: 'skill', x: m.x, y: m.y, a: m.a, k: m.cls, id: m.id, slot: m.slot });
  }
  g.dashes = g.dashes.filter(at => now - at < 1.5 + N.ping / 1000);
  moveTank(arena, m, input.mx, input.my, speedOf(m), turnOf(m), dt);
  tickSkill(m, dt);
  const gone = m.under > 0.5 || (m.cls === 2 && m.act > 0);    // nothing touches us, and we cannot fire
  if (!gone) for (const t of tanks) if (t.alive && t.slot !== m.slot && !(t.under > 0.5)) {
    const x = m.x - t.x, y = m.y - t.y, d = Math.hypot(x, y), over = m.r + t.r - d;
    if (over > 0 && d > 1e-3) { m.x += x / d * over; m.y += y / d * over; }
  }
  moveTank(arena, m, 1, 0, 1e-6, 0, dt);                        // no drive, only clear of the walls
  const turn = wrapAngle(input.aim - m.ta), most = traverseOf(m) * dt;
  m.ta = wrapAngle(m.ta + Math.min(most, Math.max(-most, turn)));
  g.hist.push({ t: now, x: m.x, y: m.y, a: m.a }); while (g.hist[0].t < now - 1.2) g.hist.shift();
  g.cd -= dt;
  g.shots = g.shots.filter(at => now - at < 1 + N.ping / 1000);
  if (input.fire && g.cd <= 0 && !gone && !(m.brk?.[GUN] > 0) && !st.flame && !st.lob && !st.wind && m.shellsOut + g.shots.length < st.shells + m.spare) {   // flash and report now, the shell follows from the host
    g.cd = st.cooldown; g.shots.push(now);
    const at = castShell({ tiles, w: 24, h: 16 }, m.x, m.y, m.ta, 0, m.r + 0.2).at(-1);
    playEvent({ e: 'fire', x: at.x, y: at.y, a: m.ta, k: 'p', id: m.id, w: m.w });
    for (const [i, { da, side }] of fanOf(st).entries()) {       // the same fan as addShell in sim.js
      const a = m.ta + da, sx = -Math.sin(a) * side, sy = Math.cos(a) * side, from = i || side ? castShell(arena, m.x + sx, m.y + sy, a, 0, m.r + 0.2).at(-1) : at;
      g.ghosts.push({ id: 'g' + now + '-' + i, at: now, real: null, v: st.shellSpeed, w: m.w, path: castShell(arena, from.x, from.y, a, st.bounces, st.shellSpeed * (st.ret ? st.ret / st.shellSpeed : st.life || 1.2), st.pierce) });
    }
  }
}
/** Our own shell leaves the barrel at once, then eases back over GHOST_S onto the host's copy, which arrives a round trip later and takes over. */
const GHOST_S = 0.55;
function ownShells(g, shells, now) {
  const lag = Math.min(0.4, N.ping / 1000 + (g.offs.length ? Math.max(...g.offs) - g.off : 0.05)), me = 'p' + N.mySlot;
  for (const s of shells) if (s.owner === me && !g.known.has(s.id)) {
    g.known.add(s.id); const w = g.ghosts.find(w => w.real == null); if (w) w.real = s.id;
  }
  const hide = new Set(), out = [];
  g.ghosts = g.ghosts.filter(w => {
    const age = now - w.at, there = w.real != null && shells.some(s => s.id === w.real);
    if (age >= GHOST_S && (there || w.real != null || age > lag + 0.25)) return false;    // the host's copy takes over, or the host never fired it
    if (w.real != null && !there) return false;                                          // it has already hit something
    if (there) hide.add(w.real);
    let d = w.v * Math.max(0, age - lag * Math.min(1, age / GHOST_S));
    for (let i = 0; i + 1 < w.path.length; i++) {
      const a = w.path[i], b = w.path[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= len && len > 0) {
        const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        out.push({ id: w.id, x: a.x + ux * d, y: a.y + uy * d, vx: ux * w.v, vy: uy * w.v, owner: me, k: 'p', w: w.w, b: 0 }); break;
      }
      d -= len;
    }
    return true;
  });
  return out.concat(shells.filter(s => !hide.has(s.id)));
}
function guestView(dt, input) {
  const g = guest, now = performance.now() / 1000;
  if (run.phase === 'count' && !run.below) { run.left -= dt; showCount(run); }
  g.off += Math.min(0.3, Math.max(-0.5, (g.offTo - g.off) * 3)) * dt;
  const t = now + g.off;
  let i = g.snaps.length - 1; while (i > 0 && g.snaps[i].t > t) i--;
  const a = g.snaps[i], b = g.snaps[i + 1] || a, span = b.t - a.t, f = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 0;
  const ahead = b === a && run.phase === 'play' ? Math.min(0.12, Math.max(0, t - a.t)) : 0;     // a late packet: coast briefly
  const cur = f > 0.5 ? b : a, before = new Map(a.tanks.map(q => [q.id, q]));
  const tanks = b.tanks.map(q => {
    const p = before.get(q.id);
    return p ? { ...q, x: lerp(p.x, q.x, f), y: lerp(p.y, q.y, f), a: lerpA(p.a, q.a, f), ta: lerpA(p.ta, q.ta, f), alive: cur === b ? q.alive : p.alive } : q;
  });
  for (const p of a.tanks) if (b !== a && f < 0.5 && !b.tanks.some(q => q.id === p.id)) tanks.push(p);
  const now2 = new Map(b.shells.map(q => [q.id, q])), shells = [];
  for (const p of a.shells) {
    const q = now2.get(p.id);
    if (q) { shells.push({ ...q, x: lerp(p.x, q.x, f) + q.vx * ahead, y: lerp(p.y, q.y, f) + q.vy * ahead }); now2.delete(p.id); }
    else if (f < 0.6) shells.push({ ...p, x: p.x + p.vx * f * span, y: p.y + p.vy * f * span });
  }
  for (const q of now2.values()) if (f > 0.4) shells.push({ ...q, x: q.x - q.vx * (1 - f) * span, y: q.y - q.vy * (1 - f) * span });

  if (g.me) predict(g, dt, input, tanks, cur.tiles, now);
  const mine = tanks.findIndex(q => q.slot === N.mySlot);
  if (mine >= 0 && g.me) {
    if (tanks[mine].alive) tanks[mine] = { ...tanks[mine], ...g.me, alive: true };    // drawn until its death reaches the screen
    else if (g.me.dead) g.me = null;
  }
  while (g.evs.length && g.evs[0].t <= t + 0.02) playEvent(g.evs.shift().e);
  N.sendInput(run.phase === 'play' && g.me && !g.me.dead ? input : { mx: 0, my: 0, aim: input.aim, aimDist: input.aimDist });
  return { tanks, shells: ownShells(g, shells, now), mines: cur.mines, tiles: cur.tiles, tileRev: cur.tileRev, embers: cur.embers, t: cur.t, w: 24, h: 16, over: cur.over, things: cur.things, doors: cur.doors, shaft: cur.shaft, bank: cur.bank };
}

// ---------- the arena behind the title ----------
let attract = null;
function startAttract() {
  const ms = MISSIONS[[6, 10, 16, 23][(Math.random() * 4) | 0]];
  attract = createGame({ mission: ms, players: [], seed: 7 });
  R.loadMission(ms, attract.tiles, chapterOf(ms).theme);
}

// ---------- frame loop ----------
/** What belongs at the cursor: the wait for the next shot (and for a shell, when all are in the air), and the thing under the pointer. */
const gunWait = { left: 0, full: 0 };
function atCursor(v, me, st, aimAt) {
  const pad = currentDevice() === 'pad', p = pad ? null : U.mouse, by = p ?? (me && st && pad ? R.project(aimAt?.x ?? me.x + Math.cos(me.ta) * 2.2, aimAt?.y ?? me.y + Math.sin(me.ta) * 2.2, 0.45) : null);
  if (!by) return null;
  let gun = null, thing = null;
  if (st) {
    const left = Math.max(0, guest && !st.lob && !st.flame && !st.wind ? guest.cd : me.cd), wound = st.wind && left <= 0 ? me.wound || 0 : 0;
    if (left > gunWait.left + 0.02) gunWait.full = left; gunWait.left = left;
    gun = { left: wound ? 1 - wound : left, full: wound ? 1 : Math.max(gunWait.full, 0.01), shells: st.flame ? 1 : Math.max(0, st.shells + me.spare - me.shellsOut) };
  }
  if (p && v.things?.length) {
    let best = 38; for (const q of v.things) { const s = R.project(q.x, q.y, 0.5), d = Math.hypot(s.x - p.x, s.y - p.y); if (d < best) { best = d; thing = q; } }
    if (thing) { const i = D.thingInfo(thing, me, v.bank ?? run.below ?? NO_PURSE, null); thing = { name: i.name, grade: i.rarity, text: i.text, bad: [i.itemBad, i.deal && i.deal.text + ' ' + (i.deal.bad ?? '')].filter(Boolean).join(' '), price: i.price }; }
  }
  return { x: by.x, y: by.y, gun, thing };
}
let hudBoss = null;
function drawHud(v, slot) {
  const r = run, ps = v.tanks.filter(t => t.slot >= 0), me = ps.find(t => t.slot === slot), foes = v.tanks.filter(t => t.slot < 0 && t.alive), boss = foes.find(t => FOES[t.k].boss);
  if (me) watchLoad(r, me);
  hudBoss = boss ? { name: FOES[boss.k].name, hp: boss.hp, max: boss.maxHp } : null; if (boss?.k === 't') hudBoss = { name: 'Tank Aces', hp: foes.reduce((n, t) => n + (t.k === 't' ? t.hp : 0), 0), max: boss.maxHp * 2 };
  U.hud({ mission: r.m, below: r.below && belowHud(r, v, me), thing: r.below ? null : thingNear(r, v, me), lives: r.below ? (v.bank ?? r.below).lives : r.lives, foesLeft: foes.length, boss: hudBoss, ping: r.role === 'guest' ? N.ping : 0, spectating: !!r.coop && r.phase === 'play' && !me?.alive,
    players: ps.map(t => { const st = statsOf(t); return { slot: t.slot, name: t.name, alive: t.alive, me: t.slot === slot, maxShells: st.shells + t.spare, maxMines: st.mines,
      shells: st.shells + t.spare - t.shellsOut, mines: st.mines - t.minesOut, armor: t.armor }; }),
    skill: me && skillOf(me), load: me && loadShown(me), pas: me?.pas });
}
/** The ability: how full (0..1), charges ready, running or not. */
function skillOf(t) {
  const st = statsOf(t), c = CREWS[t.cls] ?? CREWS[0], n = t.skillN ?? (t.skill > 0 ? 0 : 1);
  const s = { cls: t.cls, name: c.skill, full: t.skill > 0 ? 1 - Math.min(1, t.skill / st.skillCool) : 1, n, on: t.act > 0 };
  I.setSkill('skill' + t.cls, s.full, n, s.on); return s;
}
let shownLoad = null;    // one object per loadout, so the HUD can tell at a glance that nothing changed
function loadShown(t) {
  const s = shownLoad, key = `${t.cls},${t.w},${t.wg},${t.p},${t.pg},${t.relics}`;
  return s?.key === key ? s : shownLoad = { key, ...loadOn(t) };
}
const aimReach = st => st.flame ? st.flame : st.ret ? st.ret : st.life ? st.life * st.shellSpeed : 9;
/** Where a shot would go. The mortar's bomb flies over everything to where you point; a Blind Oracle sees no line at all. */
function lineOf(v, me, input) {
  const st = statsOf(me); if (st.noAim) return null;
  if (st.lob) return [{ x: me.x, y: me.y }, lobSpot(v, me, input.aimDist)];
  return castShell(v, me.x, me.y, me.ta, st.bounces, aimReach(st), st.pierce);
}
/** Where the barrel really points, at the distance of the cursor, and whether a shot would go in: along the barrel and along the aim. */
function sight(v, me, input) {
  const st = me && statsOf(me); if (!st || st.noAim) return HC.aim(null);
  const d = currentDevice(), p = d === 'keys' ? U.mouse : null, reach = p ? Math.max(0.7, input.aimDist) : st.lob ? input.aimDist : 3.2, off = Math.abs(wrapAngle(input.aim - me.ta)), at = a => R.project(me.x + Math.cos(a) * reach, me.y + Math.sin(a) * reach, 0.45);
  if (d === 'keys' && !p) return HC.aim(null);
  const plain = !st.lob && !st.flame && !st.burst, army = v.army ?? BIOMES[run.chapter]?.key, others = v.tanks.filter(t => t.id !== me.id), pen = penOf(me, army, st.wind ? me.wound || 0 : 0), look = (a, bounces) => plain ? foresee(castShell(v, me.x, me.y, a, bounces, aimReach(st), st.pierce), others.filter(t => t.slot < 0 || run.ff === 'full'), pen, army) : null;
  const met = off < 0.035, px = me.x + Math.cos(input.aim) * reach, py = me.y + Math.sin(input.aim) * reach, over = !met && others.some(t => t.alive && t.slot < 0 && Math.hypot(t.x - px, t.y - py) < t.r + 0.25);
  HC.aim(at(me.ta), p ?? at(input.aim), look(me.ta, st.bounces), over ? look(input.aim, 0) : null, met, !p);
}
let mood = 0, moodAt = 0;
function frame(dt) {
  if (attract) {
    step(attract, {}, Math.min(dt, 0.033));
    for (const ev of attract.events.splice(0)) if (ev.e !== 'lose' && ev.e !== 'win') R.event(ev);
    R.frame({ tanks: attract.tanks, shells: attract.shells, mines: attract.mines, embers: attract.embers, t: attract.t, mySlot: -1, aimLine: null, attract: true }, dt);
    return;
  }
  if (!run) return;
  const input = readInput();
  let v, slot = 0;
  if (guest) { if (!guest.snaps.length) return; v = guestView(dt, input); slot = N.mySlot; }
  else { advance(dt, input); if (!run?.g) return; v = run.g; }
  if (v.tileRev !== run.tileRev) { run.tileRev = v.tileRev; R.setTiles(v.tiles); }
  const me = v.tanks.find(t => t.slot === slot);
  const playing = run.phase === 'play', alive = me?.alive;
  const line = playing && alive && U.settings.aimLine ? lineOf(v, me, input) : null;
  const st = playing && alive ? statsOf(me) : null, aimAt = st?.lob && !st.noAim ? lobSpot(v, me, input.aimDist) : null; // the mortar's mark stays even with the aim line switched off
  if (run.below) { belowCues(v); liftStep(run, me, input, dt); lookAhead(run, v); }
  R.frame({ tanks: v.tanks, shells: v.shells, mines: v.mines, embers: v.embers, t: v.t, mySlot: slot, aimLine: line, aimAt, aim: input.aim, attract: false, things: v.things, doors: v.doors, shaft: v.shaft, lift: run.below ? liftView(run) : null }, paused && !run.coop ? 0 : dt);
  drawHud(v, slot); HC.modules(me); HC.tick(paused && !run.coop ? 0 : dt, () => v.tanks.filter(t => t.alive).map(t => R.project(t.x, t.y, 0.2)));
  if (playing && !paused && alive && U.screen === 'hud') sight(v, me, input); else HC.aim(null);
  U.cursor(playing && !paused && U.screen === 'hud' ? atCursor(v, me, alive ? statsOf(me) : null, aimAt) : null);
  if (playing && !paused) A.engine(alive ? Math.min(1, Math.hypot(input.mx, input.my)) : -1);
  if (playing && performance.now() - moodAt > 700) {   // the score leans in as danger grows
    moodAt = performance.now();
    const foes = v.tanks.filter(t => t.slot < 0 && t.alive).length;
    mood = Math.min(1, 0.3 + foes * 0.05 + v.shells.length * 0.06 + (hudBoss ? 0.3 * (1 - hudBoss.hp / hudBoss.max) + 0.2 : 0));
    A.music(run.below ? belowScore(run, foes) : scoreFor(MISSIONS[run.m - 1]), mood);
  }
}
let prevT = performance.now(), broken = 0, lag = 0;        // lag: what a slow frame took beyond the longest step
function loop(now) {
  requestAnimationFrame(loop);
  if (window.__gt.hold) return;
  const took = Math.max(0, (now - prevT) / 1000), dt = Math.min(0.1, took); lag = Math.min(3, took) - dt; prevT = now;
  try { frame(dt); } catch (e) { if (broken++ < 5) console.error(e); }
}
// A hidden tab gets no frames, but a host must keep the room alive and a guest its place: a worker's timer is not throttled.
function hiddenTick() {
  if (!document.hidden || window.__gt.hold) return;
  N.pulse();
  if (run?.role !== 'host') return;
  const now = performance.now(), dt = Math.min(0.25, Math.max(0, (now - prevT) / 1000)); prevT = now;
  try { advance(dt, { mx: 0, my: 0, aim: last.aim, aimDist: last.aimDist, fire: false, mine: false, skill: false }); } catch (e) { if (broken++ < 5) console.error(e); }
}
const slowTick = () => setInterval(hiddenTick, 250);     // where workers are refused: about one tick a second
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })));
  w.onmessage = hiddenTick; w.onerror = slowTick;
} catch { slowTick(); }

addEventListener('wheel', e => { if (e.ctrlKey || !run || paused || U.screen !== 'hud' || !e.deltaY) return; R.zoom *= Math.exp(-Math.sign(e.deltaY) * Math.min(120, Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1)) * 0.0015); }, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (run && !run.coop && run.phase === 'play' && !paused) setPaused(true); if (!run?.coop) A.suspend(true); }
  else A.suspend(false);
});
addEventListener('resize', () => R.resize());
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => A.unlock(), { capture: true, passive: true });

window.__gt = { get run() { return run; }, get guest() { return guest; }, get attract() { return attract; }, R, U, N, A, I, frame, hold: false };   // for tests and the curious

applySettings(U.settings);
toTitle();
requestAnimationFrame(loop);
N.available().then(s => { net = s; if (U.screen === 'title') showTitle(); });
const invited = joinCodeFromHash(); if (invited) joinRoom(invited);
onJoinHash(code => { if (N.code !== code) { toTitle(); joinRoom(code); } });
