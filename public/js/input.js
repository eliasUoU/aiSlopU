// Keyboard + mouse, twin-stick gamepad and touch sticks, folded into one reading per step.
// Fire and drive are held; mine and skill are edges. Aim distance matters to guns that lob.
// Also tracks which device was used last, so the UI can show matching instructions.

import { icon } from './icons.js';

const coarse = () => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch { return false; } };
let device = coarse() ? 'touch' : 'keys';            // 'keys' | 'pad' | 'touch'
const deviceSubs = new Set(), pauseSubs = new Set(), mapSubs = new Set(), zoomSubs = new Set();
const stamp = () => { document.documentElement.dataset.device = device; };
function setDevice(d) { if (d === device) return; device = d; stamp(); for (const f of deviceSubs) f(d); }
stamp();

export const currentDevice = () => device;
export const onDevice = f => { deviceSubs.add(f); return () => deviceSubs.delete(f); };
/** Lets the HUD's pause button take the same path as Esc / Start. */
export const requestPause = () => { for (const f of pauseSubs) f(); };

addEventListener('pointerdown', e => setDevice(e.pointerType === 'touch' ? 'touch' : 'keys'), true);
addEventListener('keydown', () => setDevice('keys'), true);

/** First connected standard pad, or null. getGamepads may be blocked by a frame's permissions policy. */
export function readPad() {
  let list; try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch { return null; }
  let found = null;
  for (const p of list) if (p && p.connected) {
    const busy = p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > 0.5);
    if (busy) { setDevice('pad'); return p; }
    found = found || p;
  }
  return found;
}

const DEAD = 0.2, AIM_DEAD = 0.35, FIRE_RIM = 0.8, STICK_R = 52, TAP_MS = 220;
const KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
/** What the buttons of a pad do unless told otherwise: numbers of the standard layout. */
export const PAD_DEFAULT = Object.freeze({ fire: [7, 5, 0], mine: [6, 2], skill: [4, 1], zoom: [11], map: [8], pause: [9] });
export const PAD_ACTIONS = Object.keys(PAD_DEFAULT);
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'Left stick click', 'Right stick click', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'];
const SONY = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', ...XBOX.slice(12, 16), 'PS'];
/** The name of a button on the pad that is plugged in. */
export const padName = i => (/054c|playstation|dualshock|dualsense|wireless controller/i.test(readPad()?.id ?? '') ? SONY : XBOX)[i] ?? 'Button ' + (i + 1);
/** A stored mapping, or whatever claims to be one, made whole: every action has a button, no button does two things. */
export function cleanPadMap(m) {
  const used = new Set(), out = {};
  for (const a of PAD_ACTIONS) out[a] = (Array.isArray(m?.[a]) ? m[a] : PAD_DEFAULT[a]).filter(i => Number.isInteger(i) && i >= 0 && i < 32 && !used.has(i) && used.add(i)).slice(0, 3);
  for (const a of PAD_ACTIONS) if (!out[a].length) return m === PAD_DEFAULT ? out : cleanPadMap(PAD_DEFAULT);
  return out;
}
/** The mapping with one button given to an action. Whatever it did before gets the button that this frees, if it would be left with none. */
export function bindPad(m, action, button) {
  const out = cleanPadMap(m), old = out[action], from = PAD_ACTIONS.find(a => a !== action && out[a].includes(button));
  out[action] = [button];
  if (from) { out[from] = out[from].filter(i => i !== button); if (!out[from].length) out[from] = [old.find(i => i !== button)]; }
  return out;
}
let padMap = cleanPadMap(PAD_DEFAULT), padSwap = false;
export function setPadMap(m, swap = false) { padMap = cleanPadMap(m ?? PAD_DEFAULT); padSwap = !!swap; }
const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function createInput(canvas, getAimOrigin) {
  const held = new Set();
  let enabled = false, mouseFire = false, fireTap = false, mineTap = false, skillTap = false;
  let px = innerWidth / 2, py = innerHeight / 3;
  let aim = 0, aimed = false, reach = 0.6;             // reach: 0..1, how far out a stick points
  let padPrev = [], padMuted = new Set();

  // ---- touch layer: drawn here, never receives events itself except its two buttons
  const layer = document.createElement('div');
  layer.className = 'touch'; layer.setAttribute('aria-hidden', 'true');
  const mk = side => {
    const base = document.createElement('div'); base.className = 'stick stick-' + side;
    const nub = document.createElement('i'); base.append(nub); layer.append(base);
    return { side, base, nub, id: null, ox: 0, oy: 0, x: 0, y: 0, mag: 0, at: 0, moved: false };
  };
  const L = mk('move'), R = mk('aim');
  const mineBtn = document.createElement('button');
  mineBtn.type = 'button'; mineBtn.tabIndex = -1; mineBtn.className = 'touch-mine'; mineBtn.textContent = 'Mine';
  const skillBtn = document.createElement('button'), skillPic = document.createElement('span');
  skillBtn.type = 'button'; skillBtn.tabIndex = -1; skillBtn.className = 'touch-skill'; skillBtn.append(skillPic);
  layer.append(mineBtn, skillBtn);
  (canvas.parentNode || document.body).insertBefore(layer, canvas.nextSibling);
  mineBtn.addEventListener('pointerdown', e => { e.preventDefault(); if (enabled) { mineTap = true; mineBtn.classList.add('down'); } });
  skillBtn.addEventListener('pointerdown', e => { e.preventDefault(); if (enabled) { skillTap = true; skillBtn.classList.add('down'); } });
  for (const b of [mineBtn, skillBtn]) {
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('down'));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }

  const drawStick = s => {
    s.nub.style.transform = s.id == null ? '' : `translate(${s.x * STICK_R}px,${s.y * STICK_R}px)`;
    s.base.classList.toggle('held', s.id != null);
    s.base.classList.toggle('firing', s === R && s.mag > FIRE_RIM);
  };
  const dropStick = s => { s.id = null; s.x = s.y = s.mag = 0; s.base.style.left = s.base.style.top = s.base.style.right = s.base.style.bottom = ''; drawStick(s); };
  function moveStick(s, x, y) {
    let dx = (x - s.ox) / STICK_R, dy = (y - s.oy) / STICK_R; const m = Math.hypot(dx, dy);
    if (m > 1) { // the base trails the thumb, so reversing never needs a long swipe back
      s.ox += (dx - dx / m) * STICK_R; s.oy += (dy - dy / m) * STICK_R; dx /= m; dy /= m;
      placeStick(s);
    }
    s.x = dx; s.y = dy; s.mag = Math.min(1, m); if (m > 0.25) s.moved = true;
    if (s === R && s.mag > 0.25) { aim = Math.atan2(dy, dx); aimed = true; reach = s.mag; }
    drawStick(s);
  }
  function placeStick(s) {
    const st = s.base.style; st.left = s.ox - STICK_R + 'px'; st.top = s.oy - STICK_R + 'px'; st.right = st.bottom = 'auto';
  }

  canvas.addEventListener('pointerdown', e => {
    if (!enabled) return;
    e.preventDefault();
    if (e.pointerType === 'touch') {
      const s = e.clientX < innerWidth / 2 ? L : R;
      if (s.id != null) return;
      s.id = e.pointerId; s.ox = e.clientX; s.oy = e.clientY; s.x = s.y = s.mag = 0; s.at = performance.now(); s.moved = false;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      placeStick(s); drawStick(s); return;
    }
    px = e.clientX; py = e.clientY;
    if (e.button === 0) { mouseFire = fireTap = true; } else if (e.button === 2) mineTap = true;
  });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') { for (const s of [L, R]) if (s.id === e.pointerId) moveStick(s, e.clientX, e.clientY); return; }
    px = e.clientX; py = e.clientY;
    if (enabled && device === 'pad' && Math.hypot(e.movementX, e.movementY) > 3) setDevice('keys');
    // left button released outside the frame, or while another button was down
    if (mouseFire && !(e.buttons & 1)) mouseFire = false;
    if (enabled && e.button === 2 && (e.buttons & 2)) mineTap = true; // chorded right click arrives as a move
    if (enabled && e.button === 0 && (e.buttons & 1) && e.target === canvas) mouseFire = fireTap = true;
  });
  const up = e => {
    if (e.pointerType === 'touch') {
      for (const s of [L, R]) if (s.id === e.pointerId) {
        if (s === R && enabled && e.type === 'pointerup' && !s.moved && performance.now() - s.at < TAP_MS) fireTap = true;
        dropStick(s);
      }
    } else if (e.button === 0 || e.type === 'pointercancel') mouseFire = false;
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => { if (enabled) e.preventDefault(); });
  canvas.addEventListener('touchstart', e => { if (enabled && e.cancelable) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchmove', e => { if (enabled && e.cancelable) e.preventDefault(); }, { passive: false });

  addEventListener('keydown', e => {
    // defaultPrevented: a menu already used this key press (Esc closing the pause screen must not reopen it)
    if (!enabled || e.defaultPrevented || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) requestPause(); return; }
    if ((e.code === 'KeyM' || e.code === 'Tab') && mapSubs.size) { e.preventDefault(); if (!e.repeat) for (const f of mapSubs) f(); return; }
    if (KEYS[e.code]) { held.add(e.code); e.preventDefault(); }
    else if (e.code === 'Space' || e.code === 'KeyE') { if (!e.repeat) mineTap = true; e.preventDefault(); }
    else if (e.code === 'KeyQ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (!e.repeat) skillTap = true; e.preventDefault(); }
  });
  addEventListener('keyup', e => held.delete(e.code));
  const release = () => { held.clear(); mouseFire = fireTap = mineTap = skillTap = false; dropStick(L); dropStick(R); mineBtn.classList.remove('down'); skillBtn.classList.remove('down'); };
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  function readGamepad(out) {
    const p = readPad(); if (!p) return;
    const down = p.buttons.map(b => b.pressed || b.value > 0.4);
    // buttons already held when play (re)starts are ignored until let go
    for (const i of padMuted) if (!down[i]) padMuted.delete(i);
    const on = i => down[i] && !padMuted.has(i), edge = i => on(i) && !padPrev[i];
    const L0 = padSwap ? 2 : 0, R0 = 2 - L0, taken = i => PAD_ACTIONS.some(a => padMap[a].includes(i));
    let x = p.axes[L0] || 0, y = p.axes[L0 + 1] || 0, m = Math.hypot(x, y);
    if (m > DEAD) { const k = Math.min(1, (m - DEAD) / (0.95 - DEAD)) / m; out.mx = x * k; out.my = y * k; }
    const way = i => on(i) && !taken(i);                         // the D-pad drives, but for what has been given another job
    if (way(14)) out.mx = -1; if (way(15)) out.mx = 1; if (way(12)) out.my = -1; if (way(13)) out.my = 1;
    x = p.axes[R0] || 0; y = p.axes[R0 + 1] || 0;
    m = Math.hypot(x, y); if (m > AIM_DEAD) { aim = Math.atan2(y, x); aimed = true; reach = Math.min(1, m); }
    if (padMap.fire.some(on)) out.fire = true;
    if (padMap.mine.some(edge)) out.mine = true;
    if (padMap.skill.some(edge)) out.skill = true;
    const pause = padMap.pause.some(edge), map = padMap.map.some(edge), zoom = padMap.zoom.some(edge);
    padPrev = down;
    if (pause) requestPause(); else if (map) for (const f of mapSubs) f(); else if (zoom) for (const f of zoomSubs) f();
  }

  let shown = '';
  const I = {
    /** What the touch button for the ability shows: its sign, how full it is (0..1), charges ready, running or not. Cheap when nothing changed. */
    setSkill(key, full, n = 1, on = false) {
      const deg = Math.round(Math.min(1, Math.max(0, full)) * 60) * 6, s = `${key},${deg},${n},${on}`; if (s === shown) return;
      if (shown.split(',')[0] !== key) skillPic.replaceChildren(icon(key));
      shown = s; skillBtn.style.setProperty('--full', deg + 'deg'); skillBtn.classList.toggle('ready', n > 0); skillBtn.classList.toggle('on', on); skillBtn.dataset.n = n > 1 ? n : '';
    },
    get device() { return device; },
    get enabled() { return enabled; },
    set enabled(v) {
      v = !!v; if (v === enabled) return; enabled = v; release();
      const p = readPad(); padPrev = []; padMuted = new Set(p ? p.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0) : []);
      canvas.classList.toggle('aiming', v); layer.classList.toggle('on', v);
    },
    /** cb fires on Esc, P, Start or the HUD's pause button, and only while enabled (the HUD button always). */
    onPause(cb) { pauseSubs.add(cb); return () => pauseSubs.delete(cb); },
    /** cb fires on the pad's zoom button, while enabled. */
    onZoom(cb) { zoomSubs.add(cb); return () => zoomSubs.delete(cb); },
    /** cb fires on M, Tab or the pad's select button, while enabled. */
    onMap(cb) { mapSubs.add(cb); return () => mapSubs.delete(cb); },
    /** mine, skill, and a fire press shorter than a step, are consumed by the read that reports them. */
    read() {
      const out = { mx: 0, my: 0, aimMode: 'pointer', px, py, aim, reach, fire: false, mine: false, skill: false };
      if (!enabled) return out;
      for (const c of held) { out.mx += KEYS[c][0]; out.my += KEYS[c][1]; }
      out.mx = Math.sign(out.mx); out.my = Math.sign(out.my);
      if (L.id != null && L.mag > 0.18) { out.mx = L.x; out.my = L.y; }
      readGamepad(out);
      const m = Math.hypot(out.mx, out.my); if (m > 1) { out.mx /= m; out.my /= m; }
      out.fire = out.fire || mouseFire || fireTap || (R.id != null && R.mag > FIRE_RIM);
      out.mine = out.mine || mineTap;
      out.skill = out.skill || skillTap;
      fireTap = mineTap = skillTap = false;
      if (device === 'keys') {
        const o = getAimOrigin && getAimOrigin(); if (o) aim = Math.atan2(py - o.y, px - o.x);
      } else {
        out.aimMode = 'angle';
        if (!aimed && m > 0.3) aim = Math.atan2(out.my, out.mx); // until the player first aims, the turret looks ahead
      }
      out.aim = aim; out.reach = reach;
      return out;
    },
  };
  return I;
}
