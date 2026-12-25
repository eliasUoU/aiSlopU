// What a hit did, seen through the plates: a small panel at the edge of the screen after your own shot has struck, or after you were struck. Also the marker where the barrel
// really points, the hint whether a shot would go in, and the signs of your own broken modules. Brings its own few styles. Nothing here decides anything: the sim sends 'strike'.
import { HALF_L, HALF_W, INSIDE, TOP, OUT, MODULES, REPAIR, WEAK, ENGINE, TRACK, GUN, DRIVE, FIRE, AMMO, DRIVER, GUNNER, LOADER, COMMANDER } from './armour.js';
const TAU = Math.PI * 2, { cos, sin, min, max, abs, hypot } = Math, SHOW = 3.2, W = 172, H = 108, K = 78; // K: pixels to a cell
const CSS = `
.hitcam { position: fixed; right: calc(14px + env(safe-area-inset-right, 0px)); bottom: calc(18px + env(safe-area-inset-bottom, 0px)); width: ${W + 2}px; z-index: 3; pointer-events: none; background: rgb(18 21 20 / .76); border: 1px solid #4c524c; color: #d5d8cf; opacity: 0; transition: opacity .18s; font: 500 13px/1.25 'Roboto Condensed', 'Arial Narrow', Arial, sans-serif; }
.hitcam.on { opacity: 1; } .hitcam canvas { display: block; width: ${W}px; height: ${H}px; } .hitcam p { margin: 0; padding: 4px 8px 6px; border-top: 1px solid #3a403b; } .hitcam b { display: block; font-weight: 700; font-size: 14px; } .hitcam small { font-size: 12px; color: #9ba299; }
.hitcam.in { border-color: #8d4a3c; } .hitcam.left { right: auto; left: calc(14px + env(safe-area-inset-left, 0px)); }
[data-device=touch] .hitcam { width: 174px; right: auto; left: 50%; bottom: auto; top: calc(8px + env(safe-area-inset-top, 0px)); transform: translateX(-50%) scale(.72); transform-origin: 50% 0; }
.barrel, .aimdot { position: fixed; left: 0; top: 0; z-index: 59; pointer-events: none; } .barrel[hidden], .aimdot[hidden] { display: none; }
.barrel i { position: absolute; left: -8px; top: -8px; width: 16px; height: 16px; border-radius: 50%; border: 2px solid #e6e4d8; box-shadow: 0 0 0 1px rgb(0 0 0 / .7), inset 0 0 0 1px rgb(0 0 0 / .7); } .barrel.met i { left: -5px; top: -5px; width: 10px; height: 10px; }
.barrel.p2 i { border-color: #69c552; } .barrel.p1 i { border-color: #ecc23d; } .barrel.p0 i { border-color: #e2503a; }
.aimdot i { position: absolute; left: -11px; top: -11px; width: 22px; height: 22px; border: 2px solid; border-left-color: transparent; border-right-color: transparent; border-radius: 50%; opacity: .95; } .aimdot.p2 i { color: #69c552; } .aimdot.p1 i { color: #ecc23d; } .aimdot.p0 i { color: #e2503a; }
.aimdot.cross::before, .aimdot.cross::after { content: ''; position: absolute; background: #e6e4d8; box-shadow: 0 0 0 1px rgb(0 0 0 / .6); } .aimdot.cross::before { left: -7px; top: -1px; width: 14px; height: 2px; } .aimdot.cross::after { left: -1px; top: -7px; width: 2px; height: 14px; } .aimdot.none i { display: none; }
.h-broken { display: flex; flex-wrap: wrap; gap: 5px; max-width: 108px; } .h-broken:empty { display: none; } .h-broken span { position: relative; width: 32px; height: 32px; background: rgb(18 21 20 / .82); border: 1px solid #6a4038; color: #ec7a55; } .h-broken span.crew { border-color: #6b5a35; color: #d6b25a; }
.h-broken svg { position: absolute; inset: 3px; width: 24px; height: 24px; fill: currentColor; } .h-broken em { position: absolute; right: 1px; bottom: 0; font: 700 11px/1 Arial, sans-serif; color: #fff; text-shadow: 0 0 2px #000, 0 0 2px #000; }`;
const SIGN = {
  [ENGINE]: '<path d="M4 9h3V6h7v3h3l3 3v6H9l-3-3H4zM1 10h2v6H1z"/>', [TRACK]: '<path d="M6 7h12a5 5 0 0 1 0 10H6A5 5 0 0 1 6 7zm0 2.4a2.6 2.6 0 1 0 0 5.2h4l2-2.6-2-2.6zm8 0 2 2.6-2 2.6h4a2.6 2.6 0 1 0 0-5.2z"/>',
  [GUN]: '<path d="M2 9h6v6H2zM9 10.6h9V9h4v6h-4v-1.6H9z"/>', [DRIVE]: '<path d="M12 3a9 9 0 0 1 8.6 6.4L23 9l-3.6 5-4.6-4 3-.3A6 6 0 1 0 17 15.400l2.500 1.700A9 9 0 1 1 12 3zM9 10h6v4H9z"/>',
  [FIRE]: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 1.500.6 2.300 2 2.500 3.400C12 8 12.300 5 12 2z"/>', crew: '<path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-8 8-8s8 3 8 8z"/>',
};
const CREW = { [DRIVER]: ['D', 'Driver lost: slower'], [GUNNER]: ['G', 'Gunner lost: turret slower'], [LOADER]: ['L', 'Loader lost: reloads slower'], [COMMANDER]: ['C', 'Commander lost'] };
/** The one line that says what happened. */
export function verdictOf(ev) {
  const out = ev.c & 3, weak = ev.i & WEAK;
  if (out === OUT.ricochet) return 'Ricochet'; if (out === OUT.plate) return 'Add-on plate took it';
  if (out === OUT.stop) return 'No penetration' + (ev.i & 1 << TRACK ? ': track broken' : ev.i & 1 << GUN ? ': gun damaged' : '');
  const kill = ev.c & 32, order = [AMMO, FIRE, ENGINE, TRACK, GUN, DRIVE].filter((b) => ev.i & 1 << b), crew = [DRIVER, GUNNER, LOADER, COMMANDER].filter((b) => ev.i & 1 << b);
  const names = order.map((b) => b === FIRE ? 'fuel' : MODULES[b]); if (crew.length > 1) names.push('crew'); else if (crew.length) names.push(MODULES[crew[0]]);
  return (weak ? 'Weak spot: ' : 'Penetration: ') + (names.length ? names.slice(0, 3).join(', ') : 'hull') + (kill ? ', destroyed' : '');
}

export function createHitcam(root) {
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; };
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const box = el('div', 'hitcam'), cv = document.createElement('canvas'), p = document.createElement('p'), head = document.createElement('b'), sub = document.createElement('small'), ratio = min(2, globalThis.devicePixelRatio || 1);
  cv.width = W * ratio; cv.height = H * ratio; p.append(head, sub); box.append(cv, p);
  const barrel = el('div', 'barrel'), dot = el('div', 'aimdot'); barrel.append(document.createElement('i')); dot.append(document.createElement('i')); barrel.hidden = dot.hidden = true; root.append(box, barrel, dot);
  const x = cv.getContext('2d'); let shown = null, left = 0, on = true, row = null, rowKey = '';
  const HIT = '#f0603c', DIM = '#596159', FAINT = 'rgba(140,152,140,.28)';

  /** The vehicle from above as it stood in the world, its insides, and the shell's way. */
  function draw(ev, age) {
    const out = ev.c & 3, face = ev.c >> 2 & 3, turret = !!(ev.c & 16), hitBit = (b) => out !== OUT.ricochet && ev.i & 1 << b, dx = cos(ev.a), dy = sin(ev.a), q = ev.big ? 0.72 : 1, L = HALF_L * K * q, B = HALF_W * K * q;
    x.setTransform(ratio, 0, 0, ratio, 0, 0); x.clearRect(0, 0, W, H); x.lineWidth = 1; x.strokeStyle = 'rgba(120,130,120,.13)'; x.beginPath(); for (let i = 8; i < W; i += 16) { x.moveTo(i, 0); x.lineTo(i, H); } for (let i = 4; i < H; i += 16) { x.moveTo(0, i); x.lineTo(W, i); } x.stroke();
    x.translate(W / 2, H / 2); x.save(); x.rotate(ev.a2);
    const rect = (cx, cy, w, h, b, fill = true) => { x.fillStyle = hitBit(b) ? HIT : FAINT; x.strokeStyle = hitBit(b) ? '#ffb199' : DIM; if (fill) x.fillRect(cx - w / 2, cy - h / 2, w, h); x.strokeRect(cx - w / 2, cy - h / 2, w, h); };
    for (const s of [-1, 1]) { x.fillStyle = hitBit(TRACK) && s === (ev.y0 < 0 ? -1 : 1) ? HIT : 'rgba(30,34,31,.95)'; x.strokeStyle = DIM; x.fillRect(-L, s * B * 0.84 - B * 0.17, 2 * L, B * 0.34); x.strokeRect(-L, s * B * 0.84 - B * 0.17, 2 * L, B * 0.34); x.beginPath(); for (let i = -L + 5; i < L; i += 6) { x.moveTo(i, s * B * 0.68); x.lineTo(i, s * B); } x.strokeStyle = 'rgba(120,130,120,.3)'; x.stroke(); }
    x.strokeStyle = '#a9b0a5'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(L, -B * 0.62); x.lineTo(L, B * 0.62); x.lineTo(-L, B * 0.62); x.lineTo(-L, -B * 0.62); x.closePath(); x.stroke(); x.lineWidth = 1;
    if (!turret && !ev.dug) { x.strokeStyle = '#e8c45a'; x.lineWidth = 3; x.beginPath(); if (face === 1) { const s = ev.y0 < 0 ? -1 : 1; x.moveTo(-L, s * B); x.lineTo(L, s * B); } else { const s = face ? -L : L; x.moveTo(s, -B * 0.62); x.lineTo(s, B * 0.62); } x.stroke(); x.lineWidth = 1; } // the plate it met
    const k = K * q; for (const [b, u, v, r] of INSIDE) b === DRIVER ? man(u, v, r, b) : rect(u * k, v * k, (b === ENGINE ? 0.24 : 0.12) * k, (b === ENGINE ? 0.26 : 0.075) * k, b);
    function man(u, v, r, b) { x.beginPath(); x.arc(u * k, v * k, r * 0.85 * k, 0, TAU); x.fillStyle = hitBit(b) ? HIT : 'rgba(170,182,168,.32)'; x.fill(); x.strokeStyle = hitBit(b) ? '#ffb199' : '#8b948a'; x.stroke(); }
    x.restore(); x.save(); x.rotate(ev.a3); x.strokeStyle = turret ? '#e8c45a' : '#a9b0a5'; x.lineWidth = turret ? 2 : 1.5; x.beginPath(); x.ellipse(-0.02 * k, 0, 0.215 * k, 0.185 * k, 0, 0, TAU); x.stroke(); x.lineWidth = 1;
    x.fillStyle = hitBit(GUN) ? HIT : 'rgba(120,130,120,.4)'; x.fillRect(0.12 * k, -0.018 * k, 0.5 * k, 0.036 * k); for (const [b, u, v, r] of TOP) if (b === GUN || b === DRIVE) rect(u * k, v * k, r * 1.7 * k, r * 1.7 * k, b); else man(u, v, r, b);
    x.restore();
    // the shell: in from outside, then on, off or to pieces
    const px = ev.dx0 * k, py = ev.dy0 * k, u = min(1, age / 0.22), sx = px - dx * 95, sy = py - dy * 95; x.lineWidth = 2; x.strokeStyle = '#f2ead0'; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + dx * 95 * u, sy + dy * 95 * u); x.stroke();
    if (u < 1) return; const w = min(1, (age - 0.22) / 0.16);
    if (out === OUT.pierce) {
      const more = min(1.4, max(0, ev.pen / max(1, ev.mm) - 1)), len = (0.35 + more * 0.68) * k * w, a = 0.16 + more * 0.1; x.fillStyle = 'rgba(240,96,60,.24)'; x.beginPath(); x.moveTo(px, py); x.arc(px, py, len, ev.a - a, ev.a + a); x.closePath(); x.fill();
      x.strokeStyle = HIT; x.setLineDash([5, 3]); x.beginPath(); x.moveTo(px, py); x.lineTo(px + dx * len, py + dy * len); x.stroke(); x.setLineDash([]);
    } else if (out === OUT.ricochet) { x.strokeStyle = '#f2ead0'; x.setLineDash([5, 3]); x.beginPath(); x.moveTo(px, py); x.lineTo(px + cos(ev.off) * 60 * w, py + sin(ev.off) * 60 * w); x.stroke(); x.setLineDash([]); }
    else for (let i = 0; i < 7; i++) { const a = ev.a + Math.PI + (i - 3) * 0.36; x.strokeStyle = '#cfd3c6'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + cos(a) * (9 + i % 3 * 4) * w, py + sin(a) * (9 + i % 3 * 4) * w); x.stroke(); }
    x.beginPath(); x.arc(px, py, 3.2, 0, TAU); x.fillStyle = out === OUT.pierce ? HIT : '#e8c45a'; x.fill();
  }

  return {
    set on(v) { on = !!v; if (!on) { shown = null; box.classList.remove('on'); } }, get on() { return on; }, get text() { return shown ? head.textContent : ''; },
    /** ev = 'strike'; tank = the one that was struck, if it still stands; mine: it is ours. */
    show(ev, tank, mine, name = '') {
      if (!on) return; const big = (tank?.r ?? 0.42) > 0.6, q = tank && tank.r ? 0.42 / tank.r : 1;
      let dx0 = -cos(ev.a) * 0.42, dy0 = -sin(ev.a) * 0.42; if (tank && hypot(ev.x - tank.x, ev.y - tank.y) < (tank.r || 0.42) * 2) { dx0 = (ev.x - tank.x) * q; dy0 = (ev.y - tank.y) * q; }
      const l = hypot(dx0, dy0); if (l > 0.6) { dx0 *= 0.6 / l; dy0 *= 0.6 / l; }
      const face = ev.c >> 2 & 3, y0 = dy0 * cos(ev.a2) - dx0 * sin(ev.a2), n = ev.c & 16 ? ev.a3 + (face === 2 ? Math.PI : face ? Math.PI / 2 * (sin(ev.a + Math.PI - ev.a3) < 0 ? -1 : 1) : 0) : ev.a2 + (face === 2 ? Math.PI : face ? Math.PI / 2 * (y0 < 0 ? -1 : 1) : 0);
      shown = { ...ev, dx0, dy0, y0, big, dug: ev.k === 'a', off: 2 * n + Math.PI - ev.a }; left = SHOW;
      head.textContent = (mine ? 'You were hit. ' : '') + verdictOf(ev); sub.textContent = `${ev.c & 16 ? 'Turret' : 'Hull'} ${['front', 'side', 'rear'][face] ?? ''}: ${ev.mm > 900 ? 'add-on plate' : ev.mm + ' mm'}, shell ${ev.pen} mm`;
      box.classList.toggle('in', !!mine); box.classList.add('on'); draw(shown, 0);
    },
    /** at: where tanks stand on the screen. The panel moves to the other corner when it would hide one of them. */
    tick(dt, at) {
      if (!shown) return; left -= dt; const w = innerWidth, y = innerHeight - 230, side = box.classList.contains('left'), hides = (l) => at().some((q) => q.y > y && (l ? q.x < 215 : q.x > w - 215));
      if (hides(side) && !hides(!side)) box.classList.toggle('left', !side);
      if (left <= 0) { shown = null; box.classList.remove('on'); } else if (SHOW - left < 0.6) draw(shown, SHOW - left);
    },
    /** The barrel's marker and the hint. b, a = { x, y } on the screen or null; pb, pa = 2 | 1 | 0 as foresee says, or null; met: the barrel is where the aim is; cross: draw the aim point too (no mouse pointer shows it). */
    aim(b, a, pb, pa, met, cross) {
      barrel.hidden = !b; if (b) { barrel.style.transform = `translate(${b.x}px, ${b.y}px)`; barrel.className = 'barrel' + (met ? ' met' : '') + (pb === null ? '' : ' p' + pb); }
      dot.hidden = !a || (pa === null && !cross); if (!dot.hidden) { dot.style.transform = `translate(${a.x}px, ${a.y}px)`; dot.className = 'aimdot' + (cross ? ' cross' : '') + (pa === null ? ' none' : ' p' + pa); }
    },
    /** Our own broken modules in the HUD, with the seconds that are left. */
    modules(t) {
      const list = t?.alive && t.brk ? REPAIR.map((_, b) => b).filter((b) => t.brk[b] > 0) : [], crew = t?.alive ? [DRIVER, GUNNER, LOADER, COMMANDER].filter((b) => t.lost >> b & 1) : [];
      const key = list.map((b) => b + ':' + Math.ceil(t.brk[b])).join() + '|' + crew; if (key === rowKey && row?.isConnected) return; rowKey = key;
      if (!row) row = el('div', 'h-broken'); if (!row.isConnected) root.querySelector('.h-own')?.append(row);
      const sign = (svg, text, title, cls = '') => { const s = document.createElement('span'); s.className = cls; s.title = title; s.innerHTML = `<svg viewBox="0 0 24 24">${svg}</svg>`; const n = document.createElement('em'); n.textContent = text; s.append(n); return s; };
      row.replaceChildren(...list.map((b) => sign(SIGN[b], Math.ceil(t.brk[b]), MODULES[b])), ...crew.map((b) => sign(SIGN.crew, CREW[b][0], CREW[b][1], 'crew')));
    },
  };
}
