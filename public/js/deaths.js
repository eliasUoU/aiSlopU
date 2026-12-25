// Death scenes: what a crewed hull does in its last second and a half, and what it leaves on the floor.
// makeDeath() owns the wreck from the first frame, so a scene never pops into a different model when it ends. It is posed from fixed parts:
// hull and turret (or two hull halves) plus at most four small meshes. Fire, smoke and blood go through the shared pools in fx.js.
import * as THREE from 'three';
import { FOES, LIVERY, BIOMES, GRID_W, GRID_H } from './const.js';
import { PI, TAU, sin, cos, abs, min, max, hypot, lerp, clamp, hash, mixHex, C, box, prism, ball, dome, sweep, cyl, lathe, Kit, ironMaterial } from './kit.js';
import { makeWreck } from './models.js';
import { rotAt } from './props.js';
import { CAPS, createCrew, setBlood, wearOf } from './crew.js';

const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const STYLES = ['toss', 'hatch', 'burn', 'split', 'through'];
let gore = true;
export const setGore = b => { gore = !!b; setBlood(gore); };

/* ---------- what becomes of the crew ----------
   One draw decides the whole death. audio.js has already taken a line out of its bag, if one is to be heard, and the line's mood leans on the draw: three times in four the picture fits the words.
   moods: the lines it fits; w: how often it comes up; people: figures it needs from the pool (crew.js). 'blast' is one of the STYLES above, and nobody gets out. */
export const SCENES = {
  rush:    { w: 3, people: 1, moods: ['any', 'nodie'] },          // the lid flies, one to three climb out and run
  torch:   { w: 1.6, people: 1, moods: ['fire', 'scream'] },      // a man on fire
  furnace: { w: 1.6, people: 0, moods: ['fire', 'mother', 'air', 'scream'] }, // the hull burns from inside; hands at the hatch
  stuck:   { w: 1.6, people: 0, moods: ['hatch', 'nodie'] },      // the lid jumps, but does not open; then the shells go
  choke:   { w: 1.4, people: 1, moods: ['cough', 'air'] },        // on hands and knees out of thick smoke
  drag:    { w: 1.4, people: 1, moods: ['leg', 'groan', 'mother'] },
  blind:   { w: 1, people: 1, moods: ['blind', 'scream'] },
  fetch:   { w: 1.4, people: 2, moods: ['any', 'leg'] },          // one is away, stops, and goes back for the other
  blast:   { w: 4, people: 0, moods: [] },
};
const NAMES = Object.keys(SCENES), BLOODLESS = ['rush', 'blast'], LEAN = .7;
export const fits = (scene, mood) => !!SCENES[scene] && SCENES[scene].moods.includes(mood);
/** The scene for a death. mood: the tag of the line being spoken, or null in silence. friend: your own side, who are spared the worst. room: free figures. */
export function castScene(seed, { mood = null, blood = true, friend = false, room = 8 } = {}) {
  const r = n => hash(seed * 7.7 + n * 4.3 + 91), pick = l => { let sum = 0; for (const n of l) sum += SCENES[n].w; let x = r(2) * sum; for (const n of l) if ((x -= SCENES[n].w) <= 0) return n; return l[l.length - 1]; };
  const can = l => l.filter(n => SCENES[n].people <= room), all = can(friend ? ['rush', 'fetch'] : blood ? NAMES : BLOODLESS);
  if (!all.length) return 'blast'; const fit = mood ? all.filter(n => fits(n, mood)) : all; return pick(fit.length && r(1) < LEAN ? fit : all);
}

/* ---------- the crew as a body beside the wreck: field dress of its army (WEAR in crew.js). Nobody in particular. ---------- */
const crewCache = new Map(); let crewMat = null;
function crewParts([coat, legs, hat, cap], key) {
  let p = crewCache.get(key); if (p) return p;
  const dark = mixHex(legs, 0x000000, .25), skin = 0x6e5846, F = { ao: false };
  const upper = arms => { const k = new Kit(0); // origin at the waist, up +Y, front +X
    k.add(prism([[-.05, -.062], [.05, -.062], [.055, .062], [-.05, .062]], .17, { c: .016, tx: .95, tz: 1.25 }), coat, F);
    k.add(box(.112, .024, .136, { c: .006 }), dark, { ...F, p: [0, .012, 0] });
    k.add(cyl(.046, .04, .04, 7), dark, { ...F, p: [0, .162, 0] }); k.add(ball(.044, 7, 5), skin, { ...F, p: [.004, .222, 0] });
    for (const s of [1, -1]) { const a = arms(s); k.add(sweep(a, .034, .024, { seg: 5, steps: 4 }), coat, F); k.add(ball(.025, 5, 4), skin, { ...F, p: a[a.length - 1] }); }
    return k.build(); };
  const lo = new Kit(0); // coat skirt and two legs, one bent
  lo.add(prism([[-.05, -.066], [.05, -.066], [.05, .066], [-.05, .066]], .1, { c: .008, tx: .9, tz: .9 }), coat, { ...F, p: [0, -.09, 0] });
  lo.add(sweep([[0, -.06, .04], [.012, -.16, .06], [0, -.25, .075]], .034, .026, { seg: 5, steps: 3 }), dark, F); lo.add(sweep([[0, -.06, -.04], [.05, -.15, -.085], [-.01, -.23, -.1]], .034, .026, { seg: 5, steps: 3 }), dark, F);
  lo.add(box(.085, .04, .046, { c: .01 }), C.soot, { ...F, p: [.018, -.285, .078] }); lo.add(box(.085, .04, .046, { c: .01 }), C.soot, { ...F, p: [.006, -.262, -.104] });
  const he = new Kit(0); CAPS[cap | 0](he, hat, F);
  const bo = new Kit(0); bo.add(box(.1, .045, .05, { c: .012 }), C.soot, F); bo.add(cyl(.028, .032, .085, 6), 0x2c241d, { ...F, p: [-.024, .035, 0] });
  p = { brace: upper(s => [[.0, .145, s * .07], [.07, .1, s * .115], [.15, .055, s * .1]]), sprawl: upper(s => [[0, .145, s * .07], [.0, .15 + .05 * s, s * .15], [.012, .2 + .08 * s, s * .2]]), lower: lo.build(), helmet: he.build(), boot: bo.build() };
  crewCache.set(key, p); return p;
}
let lidGeo = null;
const lid = () => { if (!lidGeo) { const k = new Kit(0); k.add(cyl(.1, .092, .024, 9), C.iron, { ao: false }); k.add(box(.05, .03, .06, { c: .008 }), C.ironDark, { p: [-.1, 0, 0], ao: false }); k.add(box(.08, .012, .02, { c: .004 }), C.ironPale, { p: [.01, .024, 0], ao: false }); lidGeo = k.build(); } return lidGeo; };

/* ---------- burning down: no paint survives a hit. The skin is swapped at once for the rust of the dead machines in props.js, hidden at first under fresh soot,
   which burns off within a few seconds; what is left is dull, dark and of one colour with the ground, never to be taken for a living hull. ---------- */
const burnt = new WeakMap(), ASH = new THREE.Color(0x3a322b), DULL = new THREE.Color(0xffffff), SOOT = new THREE.Color(0x1d1a18), spent = [];
function burnSkin(geo, key, stone) {
  let g = burnt.get(geo); if (g) return g; g = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox;
  const P = geo.attributes.position, N = geo.attributes.normal, c0 = geo.attributes.color, n = P.count, c = new Float32Array(n * 3), q = new THREE.Color();
  // black where it burned out: round the hatches, over the engine, in tongues down the sides
  for (let i = 0; i < n; i++) { if (i % 3) { c.copyWithin(i * 3, i * 3 - 3, i * 3); continue; } const l = c0.getX(i) * .3 + c0.getY(i) * .5 + c0.getZ(i) * .2; rotAt(key, P.getX(i) * 1.4, P.getY(i) * 1.4, P.getZ(i) * 1.4, N.getY(i), 0, q, 0).multiplyScalar(.6 + .4 * min(1, l * 4)); if (stone) q.setRGB(c0.getX(i), c0.getY(i), c0.getZ(i)).multiplyScalar(.62); const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), fire = Math.exp(-((X + .12) ** 2 + Z * Z * 1.6) / .11) * min(1, max(0, Y * 3)) + .5 * max(0, sin(X * 5.3 + 1) * sin(Z * 6.1 + Y * 4)); q.lerp(SOOT, min(.8, .16 + .75 * fire)); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1)); burnt.set(geo, g); return g;
}
/* rust(root, faction) dresses a makeWreck() model; cool(t) takes it from soot to rust, done() hands the material back */
export function rust(root, key, stone = null) { // stone: a mesh of concrete and sandbags, which only blackens
  const m = spent.pop() || ironMaterial({ roughness: 1, metalness: 0 }); m.userData.uGlow.value = 0; m.userData.uRim.value = .06; root.traverse(o => { if (o.isMesh) { o.geometry = burnSkin(o.geometry, key, o === stone); o.material = m; } });
  const cool = t => m.color.copy(ASH).lerp(DULL, ss(1.2, 6, t)); cool(0); return { m, cool, done() { if (!spent.includes(m)) spent.push(m); } };
}

/* ---------- tearing a hull across the middle: real cut, ragged lip, dark insides ---------- */
const torn = new WeakMap();
function tear(geo) {
  let out = torn.get(geo); if (out) return out;
  const N = { position: 3, normal: 3, color: 3, glow: 1, uv: 2 }, names = Object.keys(N), src = names.map(n => geo.attributes[n].array), size = names.map(n => N[n]), half = [0, 1].map(() => names.map(() => []));
  const vert = i => src.map((a, q) => Array.from(a.subarray(i * size[q], (i + 1) * size[q]))), side = v => v[0][0] - .1 * v[0][2] - .02;
  const mid = (a, b, f) => { const v = a.map((x, q) => x.map((e, j) => e + (b[q][j] - e) * f)), p = v[0]; p[0] += (hash(p[1] * 31 + p[2] * 17) - .5) * .09; return v; };
  const put = (h, tri) => { for (const o of [0, 1]) for (const i of o ? [0, 2, 1] : [0, 1, 2]) tri[i].forEach((e, q) => { for (const x of e) half[h][q].push(q === 1 && o ? -x : q === 2 && o ? x * .12 : q === 3 && o ? 0 : x); }); };
  for (let i = 0, n = geo.attributes.position.count; i < n; i += 3) {
    const v = [vert(i), vert(i + 1), vert(i + 2)], d = v.map(side), up = d.map(x => x >= 0), c = up[0] + up[1] + up[2];
    if (c === 3 || c === 0) { put(c ? 1 : 0, v); continue; }
    const a = up.findIndex(x => x === (c === 1)), b = (a + 1) % 3, e = (a + 2) % 3, p = mid(v[a], v[b], d[a] / (d[a] - d[b])), q = mid(v[a], v[e], d[a] / (d[a] - d[e])), h = c === 1 ? 1 : 0;
    put(h, [v[a], p, q]); put(1 - h, [p, v[b], v[e]]); put(1 - h, [p, v[e], q]);
  }
  out = half.map(h => { const g = new THREE.BufferGeometry(); names.forEach((n, q) => g.setAttribute(n, new THREE.Float32BufferAttribute(h[q], size[q]))); g.computeBoundingSphere(); return g; });
  torn.set(geo, out); return out;
}

/* ---------- one scene ----------
   o.seed picks the variant; o.style forces one. o.ta = turret yaw relative to the hull. o.fx = the effects facade (none: only the solid parts move).
   o.open(x, y) says whether a spot of floor is free, so nothing comes to rest inside a wall. */
export function makeDeath(k, { faction = 'trench', cls = 0, livery, seed = 1, ta = 0, fx = null, open = null, low = false, style = null, crew: pool = null, mood = null, scene = null, away = null, sound = null } = {}) {
  if (k === 'j' || k === 'm' || FOES[k]?.small) return null; // no crew
  const boss = !!FOES[k]?.boss, fixed = 'nqrs'.includes(k), root = makeWreck(k, { cls, faction, whole: boss || fixed }), u = root.userData, skin = rust(root, faction, 'ars'.includes(k) ? u.hull : null), blood = gore, rn = n => hash(seed * 13.7 + n * 3.1);
  const friend = k === 'p', act = !pool || k === 'h' ? 'blast' : SCENES[scene] ? scene : castScene(seed, { mood, blood, friend, room: pool.room }), staged = act !== 'blast' && !boss, calm = !blood || friend;
  const kind = boss ? 'boss' : staged ? 'crew' : STYLES.includes(style) ? style : u.turret ? STYLES[Math.floor(rn(0) * 5) % 5] : ['burn', 'split', 'through'][Math.floor(rn(0) * 3) % 3];
  const slot = typeof livery === 'number' ? livery : max(0, LIVERY.indexOf(livery)), coat = wearOf(faction, k === 'p' ? slot : -1);
  crewMat ||= ironMaterial({ roughness: .95, metalness: 0 }); crewMat.userData.uRim.value = .25;
  const S = crewParts(coat, k === 'p' ? 'p' + slot : faction), hull = u.hull, tur = u.turret, R = boss ? max(1.3, FOES[k].r * 2.2) : 1, loose = boss ? u.extra.filter(e => !e.userData.world) : [], top0 = min(u.top, boss ? 1.1 : .5);
  const add = (geo, mat = crewMat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.rotation.order = 'YXZ'; m.visible = false; root.add(m); return m; };
  const figure = g => { const m = add(g); m.scale.setScalar(SZ); return m; };
  const SZ = boss ? .56 : .52, man = (pose, legs) => blood ? { up: figure(S[pose]), lo: legs ? figure(S.lower) : null, px: 0, pz: 0, py: 0, dir: 0 } : null;
  if (!fixed && u.links && rn(9) < .4) u.links.count >>= 1; // one track is off and lies somewhere behind it
  let half = null; if (kind === 'split') { const g = tear(hull.geometry); hull.geometry = g[0]; half = new THREE.Mesh(g[1], hull.material); half.castShadow = half.receiveShadow = true; root.add(half); }
  const falls = kind === 'through' || kind === 'split', crew = staged ? null : man(falls || boss ? 'sprawl' : 'brace', falls || boss), mate = boss ? man('sprawl', true) : null;
  const drop = blood && !boss && !staged ? figure(kind === 'toss' && rn(1) < .5 ? S.boot : S.helmet) : null, hatch = !low && !boss && kind !== 'toss' && kind !== 'split' ? add(lid(), hull.material) : null;
  const fly = { on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0, rest: .07 }, hf = { on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0, rest: .012 };
  let t = 0, prev = 0, started = false, X = 0, Y = 0, ca = 1, sa = 0, scale = 1, puff = 0, flick = 0, ooze = 0, dir = 0, dist = 0, landed = false, side = 1, base = 0, topY = top0;
  const px = (x, z) => X + scale * (x * ca - z * sa), py = (x, z) => Y + scale * (x * sa + z * ca), yaw = d => Math.atan2(sa, ca) + d;
  const at = time => prev < time && t >= time; // true on the one frame that crosses `time`
  const free = (x, z) => { const wx = px(x, z), wy = py(x, z); return wx > .3 && wy > .3 && wx < GRID_W - .3 && wy < GRID_H - .3 && (!open || open(wx, wy)); };
  const pick = (d0, r) => { for (let i = 0; i < 8; i++) { const d = d0 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * PI / 4; if (free(cos(d) * r, sin(d) * r) && free(cos(d) * (r + .22), sin(d) * (r + .22))) return d; } return null; };
  const toss = (f, x, y, z, d, v, up, w) => { f.on = true; f.x = x; f.y = y; f.z = z; f.vx = cos(d) * v; f.vz = sin(d) * v; f.vy = up; f.w = w; };
  const step = (f, dt) => { if (!f.on) return; f.vy -= 9 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < f.rest) { f.y = f.rest; f.vy = abs(f.vy) > .8 ? -f.vy * .3 : 0; f.vx *= .5; f.vz *= .5; f.w *= .4; if (!f.vy) { f.vx = f.vz = f.w = 0; } } };
  const pose = (m, x, y, z, d, pitch, roll = 0, legs = pitch) => { m.px = x; m.py = y; m.pz = z; m.dir = d; m.up.visible = true; m.up.position.set(x, y, z); m.up.rotation.set(roll, -d, -pitch); if (m.lo) { m.lo.visible = true; m.lo.position.set(x, y, z); m.lo.rotation.set(roll, -d, -legs); } };
  const wear = (m, off = 0) => { // the helmet sits on the head until it is knocked off
    const p = m.up.rotation; drop.visible = true; _v.set(-.002, .232 + off, 0).multiplyScalar(SZ).applyEuler(p); drop.position.set(m.px + _v.x, m.py + _v.y, m.pz + _v.z); drop.rotation.copy(p); };
  const seep = (x, z, r, from, to) => { r *= boss ? .7 : .5; // a stain, not a lake
    if (!blood || !fx || t < from || prev > to || ooze > 0) return; const f = ss(0, 1, (t - from) / (to - from)); fx.pool(px(x, z), py(x, z), (.18 + .82 * f) * r * scale, seed + r * 7, .56, t > to - .15); };
  const fan = (d, r, n, h = topY) => { r *= .55; n = Math.ceil(n * .5); if (blood && fx) fx.spray(px(cos(d) * .1, sin(d) * .1), h * scale, py(cos(d) * .1, sin(d) * .1), yaw(d), n, r * scale, seed); };

  function begin() {
    started = true; X = root.position.x; Y = root.position.z; ca = cos(root.rotation.y); sa = -sin(root.rotation.y); scale = root.scale.x; side = rn(2) < .5 ? 1 : -1;
    const want = kind === 'toss' ? ta + PI + (rn(3) - .5) * 2 : side * PI / 2 + (rn(3) - .5) * 1.1; dist = boss ? 1.25 : kind === 'toss' ? .78 : .6;
    let d = pick(want, dist); if (d === null) { d = want; dist *= .45; } dir = d; if (tur) tur.rotation.set(0, -ta, 0); for (const e of u.extra) if (e.userData.world) e.position.x = (GRID_W / 2 - X) / scale; // the railway line stays where it was laid
    if (pool) people(); if (!fx) return; const c = staged ? BLAST[act] : boss ? .8 : kind === 'toss' ? .95 : kind === 'split' ? .9 : kind === 'hatch' ? .62 : .42; fx.explosion(X, Y, c, fx.C.ember, boss ? 0 : 1);
    if (kind === 'toss') { fan(dir + PI, .85, 14, .3); fan(dir + PI / 2, .7, 8, .3); } else if (kind === 'split') { fan(dir, 1.35, 26, .25); fan(dir + PI, .8, 10, .25); }
    else if (kind === 'through') { fx.sparks(px(cos(dir) * .4, sin(dir) * .4), .4, py(cos(dir) * .4, sin(dir) * .4), 22, 7, fx.C.hot, yaw(dir), .35, 1.4); fan(dir, 1, 16, .35); }
    else if (kind === 'hatch') { fan(dir, .8, 14); fan(dir + 2.3, .65, 8, .28); }
  }
  // the hull settles: springs shot, belly on the floor
  // Steel does not melt: it sinks a hand's breadth on broken springs, no more. Concrete and rolling stock stay as they stand.
  function settle(s0, s1, flat) {
    flat = fixed ? 1 : 1 - (1 - flat) * .16; const f = ss(s0, s1, t), jolt = max(0, 1 - t * 5) * (fixed ? .012 : .06); hull.scale.y = lerp(1, flat, f); hull.position.y = jolt - .012 * f; hull.rotation.x = u.tilt[0] * f + sin(t * 46) * jolt * .6; hull.rotation.z = u.tilt[1] * f;
    if (tur && kind !== 'toss') { tur.position.y = u.mid - (u.mid - .02) * (1 - flat) * f - (fixed ? 0 : .02) * f + jolt * (boss ? .3 : 1.6);  tur.rotation.x = u.lean[0] * f; tur.rotation.z = u.lean[1] * f; topY = tur.position.y + top0 - u.mid; } else topY = kind === 'toss' ? .3 * hull.scale.y : top0 * hull.scale.y;
  }
  /* who gets out, and when. The roles are played by crew.js; from here on the hull only burns behind them. */
  function people() {
    const wear = wearOf(faction, friend ? slot : -1), a = yaw(dir), HATCH = [[0, 0, 1], [.25, .1 * side, .62], [-.24, -.12 * side, .7]], send = (role, wait, o = {}) => { const h = HATCH[o.hatch | 0], top = () => topY * scale * h[2]; return pool.spawn(px(h[0], h[1]), py(h[0], h[1]), top(), { role, wait, dir: a, away, friend, wear, calm, owner: root, top, ...o }); }, many = low ? 1 : 1 + Math.floor(rn(7) * 2.6), fate = i => calm ? (rn(9 + i) < .3 ? 1 : 0) : Math.floor(rn(9 + i) * 2.99);
    if (boss) { const n = low ? 2 : 4, hurt = !blood ? 'run' : fits('torch', mood) ? 'torch' : fits('choke', mood) ? 'choke' : fits('blind', mood) ? 'blind' : fits('drag', mood) ? 'drag' : rn(8) < .5 ? 'torch' : 'choke'; for (let i = 0; i < n; i++) { const d = yaw(dir + .7 + i * 1.7); send(i === 1 ? hurt : 'run', .5 + i * .45, { dir: d, fate: fate(i), reach: 1.15, hatch: i % 3 }); } return; }
    if (act === 'rush') for (let i = 0; i < many; i++) send('run', .28 + i * .42, { fate: fate(i), hatch: i });
    else if (act === 'torch') { send('torch', .26); if (!low && rn(7) < .4) send('run', .95, { fate: 0, hatch: 1 }); }
    else if (act === 'furnace') { if (blood) send('hands', .35); }
    else if (act === 'choke') { send('choke', .4); if (!low && rn(7) < .35) send('choke', 1.5, { hatch: 1 }); }
    else if (act === 'drag') send('drag', .34);
    else if (act === 'blind') send('blind', .32);
    else if (act === 'fetch') { const first = send('back', .24), mate = first && send('mate', .8); if (mate) { first.mate = mate; mate.mate = first; } }
  }
  const play = {
    crew() { // the hull behind the people: hit, open or jammed, and on fire as the scene asks
      const blow = act === 'stuck' ? 2.35 : -1, jam = act === 'stuck' && t < blow, h = topY; settle(.15, .9, jam ? .8 : .5);
      if (jam) { // somebody is hammering at it from below
        const b = t > .4 ? max(0, sin(t * 10.5)) * (sin(t * 2.6 + 1) > -.55 ? 1 : .15) : 0; if (hatch) { hatch.visible = true; hatch.position.set(.02 * b, topY + .015 + .06 * b, 0); hatch.rotation.set(.22 * b * side, 0, .12 * b); } if (tur) tur.position.y += .008 * b;
        if (fx && b > .5 && flick <= 0) { const q = rn(floor(t * 5)) * TAU; fx.fume(px(cos(q) * .13, sin(q) * .13), h * scale, py(cos(q) * .13, sin(q) * .13), .25, .5); if (t > 1.3) fx.jet(px(cos(q) * .1, sin(q) * .1), h * scale, py(cos(q) * .1, sin(q) * .1), yaw(q), .28, .8); }
        if (fx) for (let i = 0; i < 5; i++) if (at(.6 + i * .3)) { fx.sparks(X, h * scale + .05, Y, 3, 1.2, fx.C.hot); sound?.('thump', X, Y); }
        return; }
      if (act === 'stuck') { if (at(blow)) { if (hatch) toss(hf, 0, topY, 0, dir + 1, 1.3, 5.2, 16); if (fx) { fx.explosion(X, Y, 1.05, fx.C.ember, 1); fx.debris(X, Y, 14, fx.C.iron, 5, .2); fx.decals.scorch(X, Y, 1, 0, .9); fx.shake(.42); } sound?.('cook', X, Y); fan(dir, 1, 14, .4); fan(dir + 2.4, .8, 10, .3); }
        const s = t - blow, f = min(1, s / .5); if (tur) { tur.position.y += .9 * f * (1 - f); tur.rotation.y = -ta + .7 * side * f; tur.rotation.z += .28 * f; tur.position.x = .12 * f; } hull.rotation.x += .5 * f * (1 - f) * side; if (hatch) place(hatch, hf, 0); if (s < .9) jets(blow + .9, 0, topY, 0, 1.6); return; }
      if (at(.1) && hatch) toss(hf, 0, topY, 0, dir + 2.4, .8, 3.4, 11); if (hatch) place(hatch, hf, 0); if (at(.22)) sound?.('lid', X, Y);
      if (act === 'furnace') { jets(3.9, 0, h, 0, 1.15); if (fx && t < 3.4 && flick <= 0) { const i = floor(t * 9) % 3, q = i * TAU / 3 + seed; fx.jet(px(cos(q) * .33, sin(q) * .33), .22 * scale, py(cos(q) * .33, sin(q) * .33), yaw(q), .42 * (1 - t / 4.4), 1.6); } if (fx) for (let i = 0; i < 4; i++) if (at(.5 + i * .85)) fx.lights.flash(X, 1.1, Y, fx.C.ember, 26 - i * 4, .9, 5); }
      else if (act === 'torch') { jets(2.2, 0, h, 0, .85); if (at(.3) && fx) fx.lights.flash(X, 1, Y, fx.C.ember, 20, 1.2, 4.5); }
      else if (act === 'choke') { if (fx && t < 3.6 && puff2 <= 0) { puff2 = low ? .16 : .08; const q = rn(floor(t * 30)) * TAU, r = .15 + .3 * rn(floor(t * 30) + .5); fx.fume(px(cos(q) * r, sin(q) * r), h * scale * .8, py(cos(q) * r, sin(q) * r), 1.5, 1); fx.smoke(X, .12, Y, 1, .9, .5, 1.6, fx.C.char, .5, .15); } }
      else jets(.6, 0, h, 0, .55); },
    toss() {
      settle(.05, .5, .44); const T = .78, f = min(1, t / T), h = tur.position; // the magazine goes; the turret takes the short way out
      const lie = u.lie, r = dist * f; if (t < T) { h.set(cos(dir) * r, lerp(u.mid, lie, f) + 4 * 1.25 * f * (1 - f), sin(dir) * r); tur.rotation.set(side * f * (PI * .92 + TAU), -ta + f * 1.4, f * .5); }
      else { const b = min(1, (t - T) / .3); h.set(cos(dir) * (dist + .07 * b), lie + .1 * 4 * b * (1 - b), sin(dir) * (dist + .07 * b)); tur.rotation.set(side * PI * .92 + side * .16 * b, -ta + 1.4 + b * .25, .5 * (1 - b)); }
      if (at(T) && fx) { const x = px(h.x, h.z), y = py(h.x, h.z); fx.sparks(x, .1, y, 12, 3, fx.C.hot, null, PI, 1.6); fx.thud(x, y, .5); }
      if (crew) { const s = ss(.3, .95, t), d = dir + PI; pose(crew, cos(d) * .1, topY - .16 * (1 - ss(.18, .4, t)) + .02, sin(d) * .1, d, lerp(.25, 1.9, s), side * .35 * s); crew.up.visible = t > .16; }
      if (drop) { if (at(.12)) { fly.rest = .03; toss(fly, 0, .4, 0, dir + PI * .7 * side, .8, 3, 9); } place(drop, fly, 1.2); }
      jets(.45, 0, topY, 0, 1.25); seep(-.1, .3 * side, .62, .35, 1.75); },
    hatch() {
      settle(.12, .6, .48); if (at(.02) && hatch) toss(hf, 0, topY, 0, dir + 2.2, 1, 4.4, 14); if (hatch) place(hatch, hf, 0);
      jets(.8, 0, topY, 0, 1); if (fx && t < .7 && t > .06) for (let i = 0; i < 3; i++) { const d = i * TAU / 3 + seed; if (flick <= 0) fx.jet(px(cos(d) * .32, sin(d) * .32), .24, py(cos(d) * .32, sin(d) * .32), yaw(d), .5 * (1 - t), 1.7); }
      if (crew) { const s = ss(.62, 1.15, t), up = ss(.3, .55, t); pose(crew, cos(dir) * .1 * s, topY - .24 * (1 - up) - .01, sin(dir) * .1 * s, dir, lerp(-.25, 2.0, s), side * .3 * s); crew.up.visible = t > .28; if (at(.85)) fan(dir, .55, 6); helm(crew, .8, dir); }
      seep(cos(dir) * .42, sin(dir) * .42, .58, .5, 1.95); },
    burn() {
      settle(.3, 1.2, .48); if (at(.12) && hatch) toss(hf, 0, topY, 0, dir + 2.6, .7, 2.6, 8); if (hatch) place(hatch, hf, 0); jets(.5, -.02, topY, 0, .45);
      if (crew) { const up = ss(.22, .8, t), s = ss(1.02, 1.5, t), w = sin(t * 11) * .16 * up * (1 - s); // climbs, wavers, folds over the rim
        pose(crew, cos(dir) * .11 * up, topY - .26 * (1 - up) + .01, sin(dir) * .11 * up, dir, lerp(.3 + w, 2.05, s), w * .8 + side * .25 * s); crew.up.visible = t > .2; if (at(1.05)) fan(dir, .5, 5); helm(crew, 1.12, dir); }
      seep(cos(dir) * .45, sin(dir) * .45, .52, .7, 2.1); },
    split() {
      const f = ss(0, .28, t), g = ss(.28, .7, t), j = max(0, 1 - t * 4) * .1; settle(.1, .6, .46);
      hull.position.x = -.11 * f; hull.rotation.z = .3 * f * (1 - g) - .13 * g; hull.rotation.x = .1 * f; hull.position.y += j; half.scale.y = hull.scale.y; half.position.set(.13 * f, hull.position.y, .05 * side * f); half.rotation.set(-.12 * f, -.22 * side * f, -.34 * f * (1 - g) + .12 * g);
      if (tur) { tur.position.y -= .06 * g; tur.position.x = -.13 * g; tur.rotation.y = -ta - .5 * side * g; tur.rotation.z = .3 * g; }
      jets(.4, .02, .16, 0, .9); if (fx && flick <= 0 && t < 5) fx.coal(px(.02, 0), .1, py(.02, 0), .3 * (1 - t / 5));
      if (crew) { const s = ss(.1, .62, t), r = lerp(.12, dist * .72, s); pose(crew, cos(dir) * r, lerp(.2, .055, s) + .5 * s * (1 - s), sin(dir) * r, dir, lerp(.5, PI / 2, s), side * .1, lerp(.2, PI / 2, s)); crew.up.visible = crew.lo.visible = t > .08; helm(crew, .3, dir + side * .8); }
      seep(cos(dir) * dist * .75, sin(dir) * dist * .75, .5, .5, 2); },
    through() {
      settle(.15, .8, .48); if (at(.05) && hatch) toss(hf, 0, topY, 0, dir + PI, .9, 3, 9); if (hatch) place(hatch, hf, 0); jets(.28, 0, topY, 0, .5);
      if (crew) { const a = ss(.12, .34, t), f = clamp((t - .34) / .36, 0, 1), s = ss(.8, 1.45, t), r = .1 * a + (dist - .1) * f + .17 * s; // over the side, then a little further on his own
        const y = f < 1 ? lerp(topY - .2 + .22 * a, .055, f * f) : .055 + .012 * abs(sin(t * 9)) * s * (1 - s) * 4; pose(crew, cos(dir) * r, y, sin(dir) * r, dir, lerp(.1, PI / 2, f), side * .5 * f * (1 - f) * 4 * .5, lerp(0, PI / 2, f)); crew.up.visible = t > .12; crew.lo.visible = t > .25;
        if (s > 0 && s < 1 && fx && ooze <= 0) fx.smear(px(cos(dir) * (r - .08), sin(dir) * (r - .08)), py(cos(dir) * (r - .08), sin(dir) * (r - .08)), yaw(dir), .08 * scale, seed); if (at(.7) && fx) fx.thud(px(crew.px, crew.pz), py(crew.px, crew.pz), .2); helm(crew, .7, dir + side * .9); }
      seep(cos(dir) * (dist + .2), sin(dir) * (dist + .2), .4, 1, 2.3); seep(.1, sin(dir) > 0 ? -.3 : .3, .55, .4, 1.8); },
    boss() { // a big thing takes a while to understand that it is dead
      const c = ss(2.25, 3, t), q = t < 2.3 ? .03 * (1 + sin(t * 9)) : 0; settle(2.2, 2.95, .42); hull.rotation.x += sin(t * 41) * q * .5; hull.rotation.z += sin(t * 33) * q * .4;
      if (tur) { const l = ss(.8, 2.2, t) * (1 - c); tur.rotation.x += side * .1 * l; tur.rotation.z -= .07 * l; const j = clamp((t - 2.3) / .7, 0, 1), heave = fixed ? .35 : 1; // the last magazine lifts the turret off its ring, and it comes down across the hull
        tur.position.y += 2.6 * heave * j * (1 - j); tur.position.z = side * .26 * heave * j; tur.rotation.y = -ta - .8 * j * side * heave; tur.rotation.x += side * (.2 * j + .5 * j * (1 - j)) * heave; }
      for (let i = 0; i < 6; i++) { const bt = .12 + i * .34 + rn(i + 20) * .12; if (!at(bt)) continue; const d = rn(i + 30) * TAU, r = .25 + rn(i + 40) * .55, x = px(cos(d) * r, sin(d) * r), y = py(cos(d) * r, sin(d) * r);
        const e = loose[i]; if (e) e.visible = false; if (fx) { fx.explosion(x, y, .42 + rn(i) * .22, fx.C.ember, 1); fx.debris(x, y, 5, fx.C.iron, 4.5, .24); fx.shake(.24); if (i & 1) fan(d, 1, 10, .5); } }
      if (at(2.28)) { for (const e of loose) e.visible = false; if (fx) { fx.explosion(X, Y, 1.7, fx.C.ember, 2); fx.debris(X, Y, 20, fx.C.iron, 6, .28); fx.shake(.8); fan(dir, 1.7, 24, .4); fan(dir + 2.4, 1.4, 16, .4); } }
      if (fx && flick <= 0 && t < 2.3) for (let i = 0; i < 3; i++) { const d = i * 2.1 + seed; if (sin(t * 5 + i * 2) > 0) fx.jet(px(cos(d) * .55, sin(d) * .55), .5, py(cos(d) * .55, sin(d) * .55), yaw(d), .7, 2); }
      if (t > 2.3) jets(3.3, 0, .4, 0, 1.4);
      bail(crew, .75, dir); bail(mate, 1.4, dir + PI * .8); seep(cos(dir) * 1.3, sin(dir) * 1.3, .4, 1.6, 2.9); seep(cos(dir + PI * .8) * 1.3, sin(dir + PI * .8) * 1.3, .42, 2.2, 3.4); seep(.1, 0, 1.15, 2.4, 3.9); },
  };
  function bail(m, t0, d) { if (!m || t < t0) return; const f = clamp((t - t0) / .55, 0, 1), s = ss(t0 + .6, t0 + 1, t), r = lerp(.35, 1.2, f) + .14 * s, y = lerp(top0 * .8, .055, f * f) + .5 * f * (1 - f); pose(m, cos(d) * r, y, sin(d) * r, d, lerp(.1, PI / 2, f), .25 * f * (1 - f) * 4, lerp(-.2, PI / 2, f)); if (at(t0 + .55) && fx) fx.thud(px(m.px, m.pz), py(m.px, m.pz), .2); }
  function helm(m, when, d) { if (!drop) return; if (t < when) { if (m.up.visible) wear(m); return; } if (at(when)) { fly.rest = .055; wear(m); const p = drop.position; toss(fly, p.x, p.y, p.z, d, .75, 1.3, 7); } place(drop, fly, PI * .86); }
  function place(m, f, lie) { m.visible = f.on; if (!f.on) return; m.position.set(f.x, f.y, f.z); if (f.w) m.rotation.set(m.rotation.x + f.w * prevDt, m.rotation.y + f.w * .3 * prevDt, 0); else m.rotation.x += (lie - m.rotation.x % TAU) * min(1, prevDt * 14); }
  let prevDt = 0, puff2 = 0; const heat = !staged ? 1 : { furnace: 1.9, torch: 1.5, stuck: 1.3, choke: .5 }[act] || (mood === 'fire' ? 1.4 : .85);
  function jets(dur, x, h, z, k) { if (fx && t < dur && flick <= 0) fx.jet(px(x, z), h * scale, py(x, z), null, k * (1 - .5 * t / dur), 3.4 * k); }

  const END = boss ? 4 : staged ? 4.6 : 2.35, OUT = boss ? 15 : 10;
  return { root, kind, act, mood, motion: boss ? 3.5 : 1.6,
    update(dt) {
      if (!started) begin(); prev = t; prevDt = dt; t += dt; if (t < 7) skin.cool(t); puff2 -= dt; flick -= dt; ooze -= dt; puff -= dt;
      if (prev <= END) { step(fly, dt); step(hf, dt); play[kind](); }
      if (fx) { // a fire in the belly that burns down, and a column that thins
        const cold = staged && act === 'stuck' && t < 2.35 ? .35 : 1, f = 1 - t / OUT, hx = kind === 'split' ? .02 : 0, x = px(hx, 0), y = py(hx, 0), h = max(.12, topY * .8) * scale;
        if (flick <= 0) { if (f > .25) fx.fire(x, h, y, R * heat * cold * (f - .15)); if (f > .3) fx.coal(x, h * .5, y, .34 * min(1.5, heat) * cold * f * (.7 + .3 * sin(t * 17 + seed)), R); flick = low ? .09 : .05; }
        if (puff <= 0) { fx.fume(x, h, y, max(0, f) * R, f); puff = lerp(.42, .11, max(0, f)) * (low ? 1.7 : 1); }
      }
      if (ooze <= 0) ooze = .09; return t < OUT; },
    dispose() { pool?.leave(root); u.links?.dispose(); root.removeFromParent(); skin.done(); } };
}
const BLAST = { rush: .5, torch: .62, furnace: .85, stuck: .45, choke: .42, drag: .6, blind: .6, fetch: .5 }, floor = Math.floor;
const _v = new THREE.Vector3();

/* ---------- what stays on the floor: at most `cap` hulks; the oldest sinks away ---------- */
export function createRemains(scene, cap = 10) {
  const list = [], hulks = [], crew = createCrew(scene); let again = null, fresh = 0;
  const bury = i => { const e = list[i]; e.d ? e.d.dispose() : (e.root.removeFromParent(), e.skin.done()); list.splice(i, 1); };
  return { list, crew,
    /** build(mood) -> [root, d, key]: a hull has just died. If its line is only known a moment later (the last foe never goes without words), recast() plays it anew before a frame was shown. */
    stage(build, mood) { again = build; fresh = 0; this.add(...build(mood)); },
    recast(mood) { const e = list[list.length - 1]; if (!again || !e?.d || fresh || !mood || e.d.mood === mood) return; bury(list.length - 1); this.add(...again(mood)); again = null; },
    add(root, d, key) { scene.add(root); list.push({ root, d, skin: d ? null : rust(root, key), age: 0, live: !!d, sink: 0, big: d?.kind === 'boss' }); let n = 0; for (const e of list) if (!e.sink) n++; for (let i = 0; n > cap && i < list.length; i++) if (!list[i].sink) { list[i].sink = 1e-4; n--; } },
    update(dt, tanks, fx) { fresh = 1; if (crew.alive) { hulks.length = list.length; for (let i = 0; i < list.length; i++) { const p = list[i].root.position, h = hulks[i] ||= { x: 0, y: 0, r: .4 }; h.x = p.x; h.y = p.z; h.r = list[i].big ? .85 : .4; } } crew.update(dt, tanks, fx, hulks); for (let i = list.length; i--;) { const e = list[i]; if (e.live) e.live = e.d.update(dt); if (e.skin && e.age < 7) e.skin.cool(e.age += dt); if (e.sink) { e.sink += dt / 1.4; if (e.sink >= 1) bury(i); else e.root.position.y = -.45 * e.sink * e.sink; } } },
    clear() { while (list.length) bury(list.length - 1); crew.clear(); again = null; } };
}
