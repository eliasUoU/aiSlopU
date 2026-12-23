// Serves the game and introduces players to each other. Each room code is one Durable Object: it passes connection offers between
// browsers so that they can talk directly, and carries the game itself for players whose network blocks direct connections.
import { DurableObject } from 'cloudflare:workers';

const MAX_SOCKETS = 8, MAX_BYTES = 16384, HOLD_MS = 60000, RATE = 150;   // messages a second, per player
const ID = /^[a-z0-9]{12,32}$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/ws') return new Response('gravetread', { headers: { 'cache-control': 'no-store' } });
    const m = /^\/ws\/([a-z]{4})$/.exec(url.pathname);
    if (!m) return env.ASSETS.fetch(req);
    if (req.headers.get('upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    let from = ''; try { from = new URL(req.headers.get('origin')).host; } catch { /* no origin */ }
    if (from !== url.host) return new Response('Forbidden', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

export class Room extends DurableObject {
  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id') || '', key = q.get('key') || '', host = q.get('host') === '1';
    const [client, ws] = Object.values(new WebSocketPair());
    const refuse = (code, why) => { ws.accept(); ws.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
    if (!ID.test(id) || !ID.test(key)) return refuse(4400, 'bad request');
    const old = this.live().filter(s => s.deserializeAttachment().id === id);
    if (old.some(s => s.deserializeAttachment().key !== key)) return refuse(4400, 'bad request');
    const owner = await this.ctx.storage.get('host');
    if (host) {   // a code belongs to its host, and stays theirs through a short dropout
      const there = this.live().some(s => s.deserializeAttachment().host);
      if (owner && owner.key !== key && (there || Date.now() - owner.at < HOLD_MS)) return refuse(4409, 'taken');
      await this.ctx.storage.put('host', { id, key, at: Date.now() });
    } else if (!owner || (!this.live().some(s => s.deserializeAttachment().host) && Date.now() - owner.at > HOLD_MS)) return refuse(4404, 'no host');
    if (!old.length && this.live().length >= MAX_SOCKETS) return refuse(4429, 'full');
    for (const s of old) { s.serializeAttachment({ ...s.deserializeAttachment(), replaced: true }); s.close(4408, 'replaced'); }
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ id, key, host });
    ws.send(JSON.stringify({ t: 'hi', host: host ? id : owner.id }));
    return new Response(null, { status: 101, webSocket: client });
  }
  live() { return this.ctx.getWebSockets().filter(s => s.readyState === WebSocket.OPEN && !s.deserializeAttachment()?.replaced); }

  webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_BYTES) return ws.close(1009, 'too big');
    const me = ws.deserializeAttachment(), now = Date.now();
    this.rate ??= new Map();
    const r = this.rate.get(ws) || { at: now, n: RATE }; this.rate.set(ws, r);
    r.n = Math.min(RATE, r.n + (now - r.at) * RATE / 1000); r.at = now;
    if (--r.n < 0) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || (m.t !== 'sig' && m.t !== 'doc')) return;
    const out = JSON.stringify({ t: m.t, from: me.id, d: m.d }), to = Array.isArray(m.to) ? m.to : [];
    for (const s of this.live()) {          // guests reach the host only; the host names whom it means
      const a = s.deserializeAttachment();
      if (s !== ws && (me.host ? to.includes(a.id) : a.host)) try { s.send(out); } catch { /* closing */ }
    }
  }
  async webSocketClose(ws, code) {
    const me = ws.deserializeAttachment(); this.rate?.delete(ws);
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* already closed */ }
    if (!me || me.replaced) return;
    for (const s of this.live()) if (s !== ws) try { s.send(JSON.stringify({ t: 'left', from: me.id, bye: code === 4000 })); } catch { /* closing */ }
    if (me.host) {
      if (code === 4000) await this.ctx.storage.deleteAll();       // left on purpose: the code is free again
      else { await this.ctx.storage.put('host', { id: me.id, key: me.key, at: Date.now() }); await this.ctx.storage.setAlarm(Date.now() + HOLD_MS + 5000); }
    }
  }
  webSocketError(ws) { return this.webSocketClose(ws, 1006); }
  async alarm() { if (!this.live().length) await this.ctx.storage.deleteAll(); }
}
