// The Rime Host (rime), the Tidebound (tide). ARMIES_B[faction][foe letter](glow, biome) -> blueprint, same shape as DESIGNS in models.js.
// Invented armies: the look comes from casting, rivets, paint, stowage and weather. Insignia: antlers round a lantern; a knot over a wave line.
import * as THREE from 'three';
import { FOES } from './const.js';
import { PI, TAU, sin, cos, abs, min, max, hypot, lerp, clamp, hash, lin, mixHex, C, finish, prism, rect, ngon, box, sheet, sweep, lathe, latheX, cyl, ball, dome, ring, arcWall, Kit, trackFrame, chain, ease } from './kit.js';

// ---------------------------------------------------------------- paint and wear
const n3 = (x, y, z) => { // value noise
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), h = (i, j, k) => hash((X + i) * 1.31 + (Y + j) * 7.77 + (Z + k) * 3.93), u = f(x - X), v = f(y - Y), w = f(z - Z);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
};
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Cut big faces down so that wear can be painted into the vertices
function fine(geo, size = 0.1) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, E = g.attributes.edge, pos = [], nor = [], edge = [];
  const vert = i => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), E ? E.getX(i) : 0], mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), len = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const cut = (a, b, c, d) => {
    const l = [len(a, b), len(b, c), len(c, a)], m = max(...l);
    if (m > size && d < 9 && !a[6]) { if (m === l[0]) { const q = mid(a, b); cut(a, q, c, d + 1); cut(q, b, c, d + 1); } else if (m === l[1]) { const q = mid(b, c); cut(a, b, q, d + 1); cut(a, q, c, d + 1); } else { const q = mid(c, a); cut(a, b, q, d + 1); cut(q, b, c, d + 1); } return; }
    for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); edge.push(v[6]); }
  };
  for (let i = 0; i < P.count; i += 3) cut(vert(i), vert(i + 1), vert(i + 2), 0);
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1)); return o;
}
// Add a part, then repaint its vertices: fn(p, normalY, colour)
const _k = new THREE.Color(), _w = new THREE.Color();
function painted(k, geo, colour, o, fn, size) {
  const s = k.d.position.length; k.add(fine(geo, size), colour, { ao: false, ...o }); const { position: P, normal: N, color: D } = k.d;
  for (let i = s; i < P.length; i += 3) { _k.setRGB(D[i], D[i + 1], D[i + 2]); fn(P[i], P[i + 1], P[i + 2], N[i + 1], _k); D[i] = _k.r; D[i + 1] = _k.g; D[i + 2] = _k.b; } return k;
}
const toward = (c, hex, t) => t > 0 && c.lerp(_w.set(hex), min(1, t));
function flat(pts) { // one-sided painted patch, facing up
  const tris = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(...p)), []), pos = [];
  for (const [a, b, c] of tris) { const A = pts[a], B = pts[b], D = pts[c], up = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) < 0; for (const q of up ? [A, B, D] : [A, D, B]) pos.push(q[0], 0, q[1]); }
  return finish(pos, new Array(pos.length / 3).fill(0));
}
function strokes(lines, w) { // brush lines, lying flat
  const pos = []; for (const l of lines) for (let i = 0; i < l.length - 1; i++) { const [a, b] = l[i], [c, d] = l[i + 1], L = hypot(c - a, d - b) || 1, x = -(d - b) / L * w / 2, z = (c - a) / L * w / 2, e = w * 0.3, ex = (c - a) / L * e, ez = (d - b) / L * e;
    const A = [a + x - ex, b + z - ez], B = [c + x + ex, d + z + ez], D = [c - x + ex, d - z + ez], F = [a - x - ex, b - z - ez]; for (const q of [A, B, D, A, D, F]) pos.push(q[0], 0, q[1]); }
  return finish(pos, new Array(pos.length / 3).fill(0));
}

// ---------------------------------------------------------------- things both armies carry
const gun = (t, segs, c, y = 0.45, seg = 9, o = {}) => t.add(latheX(segs, seg), c, { p: [0, y, 0], ao: false, ...o });
const bore = (t, x, r, y = 0.45, z = 0) => t.add(cyl(r, r, 0.004, 8), C.bore, { p: [x, y, z], r: [0, 0, -PI / 2], ao: false });
const helmet = (k, p, c, s = 1) => k.group(p, [0, 0, 0], () => { k.add(dome(0.05, 8, 3), c, { ao: false }); k.add(cyl(0.063, 0.052, 0.012, 9), c, { ao: false }); }, s);
// Open hatch: dark hole, faint light below, lid thrown back; man = coat and helmet colours of somebody looking out
function hatch(k, p, r, lid, { yaw = 0, open = 2.35, man, dim = 0.5 } = {}) {
  k.group(p, [0, yaw, 0], () => {
    k.add(ring(r, 0.014, 10, 4), C.ironDark, { ao: false }); k.add(cyl(r * 0.95, r * 0.95, 0.008, 10), C.bore, { ao: false }); k.light(cyl(r * 0.5, r * 0.5, 0.004, 7), { p: [0.01, 0.008, 0], c: 0x8a4a20, g: dim });
    k.group([-r - 0.012, 0.016, 0], [0, 0, open], () => { k.add(cyl(r, r, 0.02, 10), lid, { p: [r, 0, 0], ao: false }); k.add(box(0.03, 0.02, r * 1.1, { c: 0 }), C.ironDark, { p: [r, 0.018, 0], ao: false }); });
    if (man) { k.add(ball(0.066, 7, 4), man[0], { p: [0, 0.01, 0], s: [0.75, 0.75, 1.3], ao: false }); helmet(k, [0.01, 0.052, 0], man[1], 0.92); }
  });
}
const roll = (k, p, L, r, c, yaw = 0, strap = 0x2c2118) => k.group(p, [0, yaw, 0], () => { k.add(cyl(r, r, L, 8), c, { p: [0, 0, -L / 2], r: [PI / 2, 0, 0], ao: false }); for (const z of [-0.28, 0.28]) k.add(cyl(r * 1.12, r * 1.12, 0.018, 8), strap, { p: [0, 0, z * L], r: [PI / 2, 0, 0], ao: false }); });
const drum = (k, p, L, r, c, yaw = 0) => k.group(p, [0, yaw, 0], () => { k.add(latheX([[-L / 2, 0], [-L / 2, r * 0.9], [-L / 2 + 0.01, r], [-L * 0.18, r], [-L * 0.16, r * 1.08], [-L * 0.12, r], [L * 0.12, r], [L * 0.16, r * 1.08], [L * 0.18, r], [L / 2 - 0.01, r], [L / 2, r * 0.9], [L / 2, 0]], 9), c, { ao: false }); });
const lampAt = (k, p, r = 0.03, g = 1.2) => { k.add(cyl(r * 1.25, r * 1.1, r * 1.1, 7), C.soot, { p: [p[0], p[1] - r * 0.7, p[2]], ao: false }); k.light(ball(r, 7, 5), { p, g }); };
const slit = (k, p, w, d, yaw = 0, g = 1.1) => k.group(p, [0, yaw, 0], () => { k.add(box(w + 0.03, 0.014, d + 0.03, { c: 0.004 }), C.soot, { ao: false }); k.light(box(w, 0.012, d, { c: 0 }), { p: [0, 0.008, 0], g }); });
const crate = (k, p, w, h, d, c = C.wood, yaw = 0) => k.group(p, [0, yaw, 0], () => { k.add(box(w, h, d, { c: 0.008 }), c, { ao: false }); k.add(box(w * 0.16, 0.008, d * 1.02, { c: 0 }), C.ironDark, { p: [0, h, 0], ao: false }); });
const sway = (z = 0.015, lim = 0.05) => c => { c.body.rotation.z = clamp(c.accel * z, -lim, lim); };
// Steep, short, fat: the Howitzer's barrel, built along +X and tipped up
const PITCH = 0.92, MORTAR = [0.02 + cos(PITCH) * 0.5, 0.4 + sin(PITCH) * 0.5, 0];
function mortar(t, body, band, o = {}) { t.group([0.02, 0.4, 0], [0, 0, PITCH], () => {
  t.add(latheX([[-0.17, 0], [-0.17, 0.1], [-0.1, 0.125], [0.04, 0.125], [0.05, 0.108], [0.3, 0.1], [0.31, 0.128], [0.42, 0.132], [0.44, 0.118], [0.44, 0.082], [0.36, 0.078]], o.seg || 12), body, { ao: false });
  t.add(latheX([[0.12, 0.112], [0.13, 0.124], [0.19, 0.124], [0.2, 0.112]], o.seg || 12), band, { ao: false });
  t.add(cyl(0.08, 0.08, 0.004, 10), C.bore, { p: [0.37, 0, 0], r: [0, 0, -PI / 2], ao: false }); t.light(new THREE.TorusGeometry(0.094, 0.011, 4, 14), { p: [0.441, 0, 0], r: [0, PI / 2, 0], g: 1.0 });
  t.sides(s => { t.add(latheX([[-0.12, 0.028], [0.24, 0.028], [0.24, 0]], 6), C.ironDark, { p: [0, -0.05, s * 0.125], ao: false }); }); }); }
const bigShell = (k, p, c, L = 0.2, r = 0.042, up = false) => k.add(latheX([[-L / 2, 0], [-L / 2, r], [L * 0.1, r], [L * 0.32, r * 0.72], [L / 2, 0]], 8), c, { p, r: up ? [0, 0, PI / 2] : [0, 0, 0], ao: false });
// The Bulwark's plate in three states. Its angular width is exactly the arc that turns shells.
function plates(glow, style) {
  const half = FOES.f.shield, R0 = 0.43, R1 = 0.525, N = 7, w = half / N, out = {};
  for (const hits of [3, 2, 1]) {
    const q = new Kit(glow, style.paint), gone = { 3: [], 2: [5], 1: [1, 4, 5] }[hits], low = { 3: {}, 2: { 4: 0.36 }, 1: { 0: 0.36, 2: 0.3, 3: 0.4, 6: 0.33 } }[hits];
    for (let i = 0; i < N; i++) {
      const a = lerp(-half, half, (i + 0.5) / N), H = gone.includes(i) ? (hits === 2 ? 0.22 : 0.13) : low[i] ?? 0.47, off = hits < 3 && i > 3 ? 0.02 : 0;
      style.panel(q, arcWall(R0 + off, R1 + off, H, w * (hits === 3 ? 1.02 : 0.92), 2, 0.028), a, i, H, H > 0.45);
      if (H < 0.45) q.light(box(0.026, 0.01, 0.075, { c: 0 }), { p: [cos(a) * (0.478 + off), H + 0.028, sin(a) * (0.478 + off)], r: [0, -a, 0], c: 0xe0501c, g: 0.6 });
      else if (i % 2 && i < N - 1) { const b = a + w; q.light(box(0.03, 0.014, 0.036, { c: 0 }), { p: [cos(b) * 0.478, 0.5, sin(b) * 0.478], r: [0, -b, 0], c: 0xbcd6ee, g: hits === 3 ? 0.9 : 0.6 }); }
    }
    const spans = { 3: [[-1, 1]], 2: [[-1, 0.4], [0.72, 1]], 1: [[-0.42, 0.1], [0.72, 1]] }[hits];
    for (const [u, v] of spans) for (const y of [0.1, 0.31]) q.add(arcWall(R1 - 0.02, R1 + 0.028, 0.045, half * (v - u) / 2, 6, 0.012), style.band, { p: [0, y, 0], r: [0, -half * (u + v) / 2, 0], ao: false });
    for (const [f, lean] of { 3: [], 2: [[0.2, 0.4], [-0.45, -0.35]], 1: [[-0.8, 0.45], [-0.2, -0.5], [0.05, 0.4], [0.86, -0.4]] }[hits]) { const a = f * half; // black splits down the face and over the crest
      q.group([cos(a) * (R1 + 0.008), 0.25, sin(a) * (R1 + 0.008)], [0, -a, 0], () => q.add(box(0.014, 0.4, 0.026, { c: 0 }), C.bore, { r: [lean, 0, 0], p: [0, -0.2, -lean * 0.2], ao: false })); q.add(box(0.14, 0.012, 0.026, { c: 0 }), C.bore, { p: [cos(a) * 0.478, 0.504, sin(a) * 0.478], r: [0, -a + lean, 0], ao: false }); }
    out['plate' + hits] = { kit: q };
  }
  return out;
}
const plateAnim = c => { c.body.rotation.z = -min(1, abs(c.v)) * 0.012; for (let i = 1; i < 4; i++) c.x['plate' + i].visible = c.plate === i; };
const podAnim = c => { const o = max(c.tele, min(1, c.hatch * 1.6)), b = sin(c.t * 2.4 + c.seed); c.x.ribL.rotation.x = o * 0.8 + b * 0.02 + 0.02; c.x.ribR.rotation.x = -c.x.ribL.rotation.x; c.x.pods.scale.set(1, 1 + b * 0.03 + o * 0.12 * (1 + sin(c.t * 26) * 0.25), 1); };
const HINGE = [0, 0.24, 0.4];
// Torn cloth over a hull; every other hem point hangs low
const veil = (seg, R, y0, y1, rag, seed, back) => sheet(seg, 5, (u, v) => { const a = u * TAU, w = 1 - v, i = Math.round(u * seg) % seg, r = (R * w ** 0.7 * (1 + 0.09 * sin(a * 6 + seed) * w)) + 0.02, tear = w > 0.99 ? (i % 2 ? rag : -rag * 0.4) * (0.5 + hash(i + seed)) : 0;
  return [cos(a) * r * (cos(a) < 0 ? back : 1) + tear * cos(a) * -0.6, lerp(y0, y1, 1 - w * w) + max(tear, -y0 + 0.01), sin(a) * r * 0.88]; }, () => [0, 0.2, 0]);
const veilAnim = c => { const g = min(1, abs(c.v)), v = c.x.veil; v.scale.set(1 + sin(c.t * 2.1 + c.seed) * 0.03 + g * 0.05, 1 + sin(c.t * 2.7) * 0.035, 1 + sin(c.t * 1.7 + 2) * 0.05 - g * 0.05); v.rotation.z = sin(c.t * 1.9) * 0.02 - g * 0.03; };
const spade = (h, s, p, shaft, blade) => h.group(p, [s * 0.32, s * -0.42, -0.2], () => { // raised behind, trailing up and out
  h.add(latheX([[-0.2, 0.02], [0.22, 0.02], [0.22, 0]], 6), shaft, { ao: false }); h.add(box(0.03, 0.03, 0.13, { c: 0.008 }), shaft, { p: [0.21, -0.012, 0], ao: false });
  h.add(prism([[-0.16, -0.05], [-0.16, 0.05], [-0.2, 0.12], [-0.38, 0.11], [-0.49, 0], [-0.38, -0.11], [-0.2, -0.12]], 0.024, { c: 0.012 }), blade, { ao: false }); h.add(box(0.2, 0.02, 0.022, { c: 0.006 }), C.iron, { p: [-0.28, 0.022, 0], ao: false }); });
const minePot = (h, x, y, z, r = 0.062) => { h.add(prism(ngon(r, 8, PI / 8), 0.04, { c: 0.012 }), C.ironDark, { p: [x, y, z], ao: false }); h.light(dome(r * 0.52, 7, 3), { p: [x, y + 0.036, z], g: 1.1 }); };

// ================================================================ THE RIME HOST
const R = { green: 0x3f5238, deep: 0x2c3629, wash: 0xbccbd3, snow: 0xe4eaec, ice: 0xc4dce6, bark: 0x4a3626, cut: 0xb08f5e, tarp: 0x6d6446, coat: 0x7a6748, steel: 0x666c6c, mark: 0xa33a2c };
const RP = [R.green, R.wash, R.deep, R.snow, R.ice, R.steel, R.coat, R.tarp];
// Whitewash over green: thick on the flats, gone wherever boots, hands and branches have been; hoar on top
const rime = (k, geo, o = {}, { wash = 1, seed = 0, c = R.green, size = 0.105 } = {}) => painted(k, geo, c, o, (x, y, z, ny, q) => {
  const a = n3(x * 4.4 + seed, y * 4.4, z * 4.4 + seed), b = n3(x * 17 + 4, y * 17, z * 17 + seed);
  toward(q, R.wash, step(0.47, 0.54, a * 0.9 + b * 0.13) * 0.94 * wash); toward(q, C.rust, step(0.78, 0.9, b) * 0.4); q.multiplyScalar(lerp(0.5, 1, clamp(y / 0.22, 0, 1))); }, size);
const antlers = (k, p, s = 1, yaw = 0) => k.group(p, [0, yaw, 0], () => { // the mark: antlers round a lantern
  const L = [[0.03, 0.012], [-0.005, 0.045], [-0.05, 0.062], [-0.092, 0.05]], half = m => [L, [[-0.005, 0.045], [-0.03, 0.095]], [[-0.05, 0.062], [-0.09, 0.09]], [[0.012, 0.03], [0.02, 0.07]]].map(l => l.map(([x, z]) => [x, z * m]));
  k.add(flat(ngon(0.115, 10)), R.deep, { p: [-0.02, 0, 0], ao: false }); k.add(strokes([...half(1), ...half(-1)], 0.017), 0xd8d2bd, { p: [0, 0.003, 0], ao: false });
  k.add(flat([[-0.075, -0.018], [-0.035, -0.024], [-0.02, 0], [-0.035, 0.024], [-0.075, 0.018]]), R.mark, { p: [0, 0.004, 0], ao: false }); }, s);
const icicles = (k, pts, seed = 1) => pts.forEach(([x, y, z], i) => { const h = 0.05 + hash(i * 3 + seed) * 0.07; k.add(new THREE.ConeGeometry(0.015, h, 4, 1, true), R.ice, { p: [x, y - h / 2, z], r: [PI, 0, 0], ao: false }); });
const drift = (k, p, rx, ry, rz) => k.add(dome(1, 8, 2), R.snow, { p, s: [rx, ry, rz], ao: false });
const log = (k, p, L, r, yaw = 0, roll_ = 0) => k.group(p, [0, yaw, roll_], () => { // bark, sawn ends, frost along the top
  k.add(latheX([[-L / 2, r * 0.92], [-L * 0.1, r], [L / 2, r * 0.86]], 7), R.bark, { ao: false }); for (const e of [-1, 1]) k.add(cyl(r * 0.9, r * 0.9, 0.006, 7), R.cut, { p: [e * L / 2 - 0.003, 0, 0], r: [0, 0, -PI / 2], ao: false });
  k.add(box(L * 0.7, 0.01, r * 0.8, { c: 0 }), R.snow, { p: [L * 0.05, r * 0.88, 0], ao: false }); });
function rimeHull(h, tr, { L = 0.86, W = 0.68, y = 0.19, H = 0.115, seed = 1, nose = 0.12, fit = true } = {}) {
  trackFrame(h, { wheels: 4, c: R.deep, hub: R.steel, ...tr });
  h.add(box(L * 0.86, 0.14, W * 0.5, { c: 0.02 }), R.deep, { p: [0, 0.06, 0] });
  const b = [[-L / 2, -W * 0.36], [-L * 0.4, -W / 2], [L * 0.2, -W / 2], [L * 0.5, -nose], [L * 0.5, nose], [L * 0.2, W / 2], [-L * 0.4, W / 2], [-L / 2, W * 0.36]];
  rime(h, prism(b, H, { c: 0.03, tx: 0.84, tz: 0.7, dx: -0.03 }), { p: [0, y, 0] }, { seed }); // cast upper hull: every side slopes
  if (!fit) return;
  h.sides(s => { // bent mudguards over the track ends, packed snow, tow eyes
    for (const e of [-1, 1]) h.add(box(0.13, 0.014, tr.w * 1.02, { c: 0.005 }), R.deep, { p: [e * (tr.L / 2 - 0.07), tr.H + 0.016, s * tr.z], r: [0, 0, e * -0.24], ao: false });
    drift(h, [-tr.L * 0.36, tr.H + 0.02, s * (tr.z + 0.02)], 0.07, 0.03, tr.w * 0.42); drift(h, [tr.L * 0.12, tr.H * 0.98, s * (tr.z + tr.w * 0.3)], 0.12, 0.022, tr.w * 0.18);
    icicles(h, [0.3, 0.16, -0.05, -0.2, -0.3].map(x => [x * L, y + 0.012, s * W * 0.49]), seed + s);
    h.add(ring(0.024, 0.009, 7, 4), C.ironDark, { p: [L * 0.47, 0.15, s * 0.07], r: [0, 0, 0.9], ao: false });
  });
}
function rimeTurret(t, { r = 0.225, x = 0, sx = 1.12, y = 0.285, H = 0.17, seed = 3, man = true, mark = true, rails = true } = {}) { // low, round, cast like a skillet
  const top = y + H;
  rime(t, lathe([[r * 0.86, 0], [r, H * 0.24], [r * 0.99, H * 0.46], [r * 0.84, H * 0.78], [r * 0.56, H * 0.97], [0, H]], 14), { p: [x, y, 0], s: [sx, 1, 1] }, { seed, size: 0.085 });
  t.add(cyl(r * 0.9, r * 0.9, 0.03, 12), C.soot, { p: [x, y - 0.02, 0], ao: false });
  if (rails) t.sides(s => t.add(sweep([[x - r * 0.75, y + H * 0.42, s * r * 0.8], [x - r * 0.4, y + H * 0.6, s * r * 1.06], [x + r * 0.35, y + H * 0.6, s * r * 1.06], [x + r * 0.6, y + H * 0.42, s * r * 0.84]], 0.009, 0.009, { seg: 3, steps: 5 }), R.steel, { ao: false }));
  if (man !== null) hatch(t, [x - r * 0.22, top - 0.006, r * 0.36], 0.068, R.deep, { yaw: 0.5, man: man && [R.coat, R.steel] });
  if (mark) antlers(t, [x - r * 0.1, top - 0.004, -r * 0.4], 0.85);
}
const mantlet = (t, x, r, y = 0.41, c = R.green) => rime(t, ball(r, 9, 6), { p: [x, y, 0], s: [0.8, 0.85, 1.35] }, { seed: 9, c, wash: 0.5 });
const RTR = { L: 0.86, H: 0.19, w: 0.2, z: 0.3 };
const RIME = {
  a(glow) { // Husk: a tank that sank, dug in behind logs and never dug out
    const h = new Kit(glow, RP);
    painted(h, sheet(20, 5, (u, v) => { const a = u * TAU, r = 0.52 * (1 + 0.1 * sin(a * 3 + 1) + 0.05 * sin(a * 7)) * cos(v * PI / 2) ** 0.75; return [cos(a) * r * 1.02, 0.2 * sin(v * PI / 2), sin(a) * r * 0.94]; }), 0x5a4c3c, {}, (x, y, z, ny, q) => { toward(q, R.snow, step(0.42, 0.6, n3(x * 7, y * 5, z * 7 + 3))); q.multiplyScalar(lerp(0.62, 1, clamp(y / 0.12, 0, 1))); });
    h.group([-0.16, 0.06, 0], [0.09, 0.12, 0.12], () => { rime(h, prism([[-0.36, -0.18], [0.3, -0.24], [0.4, 0], [0.3, 0.24], [-0.36, 0.18]], 0.16, { c: 0.03, tx: 0.86, tz: 0.72 }), { p: [0, 0.03, 0] }, { seed: 5 }); for (let i = 0; i < 4; i++) h.add(box(0.03, 0.012, 0.2, { c: 0 }), C.soot, { p: [-0.3 + i * 0.05, 0.192, 0], ao: false }); });
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.3; h.group([cos(a) * 0.45, 0, sin(a) * 0.45], [sin(a) * 0.2, 0, -cos(a) * 0.2], () => { const H = 0.19 + hash(i) * 0.09; h.add(cyl(0.056, 0.05, H, 7), R.bark, { ao: false }); h.add(cyl(0.05, 0.046, 0.008, 7), i % 3 ? R.cut : R.snow, { p: [0, H, 0], ao: false }); }); } // palisade
    h.sides(s => log(h, [-0.06, 0.1, s * 0.46], 0.52, 0.05, s * 0.14)); log(h, [-0.12, 0.17, 0.43], 0.4, 0.042, -0.2); for (let i = 0; i < 5; i++) h.add(box(0.075, 0.03, 0.17, { c: 0.008 }), C.tread, { p: [-0.5 + i * 0.02, 0.05 + i * 0.012, -0.3 + i * 0.1], r: [0, 0.3 * i, 0.2], ao: false }); // thrown track
    const t = new Kit(glow, RP); rimeTurret(t, { y: 0.25, H: 0.21, man: false, seed: 6 }); mantlet(t, 0.24, 0.085); gun(t, [[0.26, 0.06], [0.4, 0.056], [0.41, 0.072], [0.52, 0.074], [0.52, 0.045], [0.46, 0]], R.steel, 0.43); bore(t, 0.5, 0.045, 0.43);
    slit(t, [0.12, 0.442, 0], 0.03, 0.15, 0, 1.3); t.add(sheet(8, 3, (u, v) => [lerp(-0.27, -0.02, u), 0.47 - 0.2 * v * v - 0.03 * abs(u - 0.5) + 0.01 * sin(u * 14), -0.05 - v * 0.23], () => [0, 0, 0]), R.tarp, { ao: false }); icicles(t, [[0.34, 0.38, 0.02], [0.42, 0.37, -0.01], [0.49, 0.37, 0.02]], 2);
    return { hull: h, turret: t, muzzle: [0.54, 0.43, 0], anim(c) { c.inner.rotation.x = sin(c.t * 0.9 + c.seed) * 0.01; } };
  },
  b(glow) { // Pilgrim: the plain line tank, a crew's whole life lashed to it, a signal lantern on a bent pole
    const h = new Kit(glow, RP); rimeHull(h, RTR, { seed: 2 }); log(h, [-0.05, 0.27, 0.35], 0.62, 0.046); drum(h, [-0.36, 0.3, 0.12], 0.17, 0.06, R.green, 0.1); drum(h, [-0.36, 0.3, -0.12], 0.17, 0.06, R.deep, -0.1); roll(h, [-0.13, 0.27, -0.33], 0.26, 0.045, R.tarp, PI / 2);
    helmet(h, [0.17, 0.29, -0.28], R.steel); lampAt(h, [0.33, 0.3, 0.15]); slit(h, [0.29, 0.297, -0.07], 0.02, 0.09); h.add(sweep([[-0.3, 0.25, -0.3], [-0.32, 0.5, -0.32], [-0.26, 0.6, -0.3], [-0.2, 0.58, -0.28]], 0.013, 0.01, { seg: 4, steps: 6 }), R.steel, { ao: false }); h.light(cyl(0.035, 0.03, 0.07, 6), { p: [-0.19, 0.49, -0.28], g: 1.35 }); h.add(new THREE.ConeGeometry(0.045, 0.035, 6), C.soot, { p: [-0.19, 0.575, -0.28], ao: false });
    const t = new Kit(glow, RP); rimeTurret(t, { x: 0.05 }); mantlet(t, 0.28, 0.08); gun(t, [[0.3, 0.052], [0.4, 0.045], [0.62, 0.04], [0.63, 0.056], [0.68, 0.056], [0.68, 0.03], [0.62, 0]], R.steel, 0.42); bore(t, 0.681, 0.034, 0.42); roll(t, [-0.21, 0.37, 0], 0.26, 0.042, 0x7a6a50); slit(t, [0.17, 0.442, 0.02], 0.022, 0.1, 0, 1.2);
    return { hull: h, turret: t, tracks: RTR, muzzle: [0.69, 0.43, 0], anim: sway() };
  },
  c(glow) { // Lancer: a long low hunter, needle gun wound with rag
    const tr = { L: 0.94, H: 0.16, w: 0.145, z: 0.215 }, h = new Kit(glow, RP); rimeHull(h, { ...tr, wheels: 5 }, { L: 1.0, W: 0.46, y: 0.165, H: 0.1, nose: 0.035, seed: 7 });
    log(h, [-0.22, 0.225, 0.25], 0.42, 0.036); roll(h, [-0.4, 0.29, 0], 0.24, 0.045, R.tarp); h.sides(s => slit(h, [0.3, 0.266, s * 0.055], 0.13, 0.016, s * 0.25)); helmet(h, [-0.28, 0.265, -0.09], R.steel, 0.9);
    const t = new Kit(glow, RP); rimeTurret(t, { r: 0.155, sx: 1.6, x: -0.04, y: 0.26, H: 0.15, rails: false, man: null, mark: false, seed: 11 }); hatch(t, [-0.12, 0.408, 0], 0.058, R.deep, { man: [R.coat, R.steel] }); antlers(t, [0.05, 0.408, 0], 0.62); mantlet(t, 0.19, 0.06, 0.4);
    gun(t, [[0.2, 0.046], [0.36, 0.042], [0.38, 0.026], [0.9, 0.018], [0.91, 0.036], [0.98, 0.036], [0.98, 0]], R.steel, 0.42); for (const x of [0.47, 0.6, 0.73]) gun(t, [[x, 0.024], [x + 0.01, 0.033], [x + 0.06, 0.033], [x + 0.07, 0.022]], R.wash, 0.42, 7); for (const x of [0.41, 0.565, 0.69]) t.light(latheX([[x, 0.026], [x + 0.008, 0.034], [x + 0.022, 0.034], [x + 0.03, 0.025]], 7), { p: [0, 0.42, 0], g: 1.3 }); t.light(latheX([[0.985, 0.022], [0.99, 0]], 7), { p: [0, 0.42, 0], g: 1.4 });
    return { hull: h, turret: t, tracks: tr, muzzle: [1.0, 0.43, 0], recoil: 0.13, anim: sway(0.01, 0.04) };
  },
  d(glow) { // Sexton: open-backed grave tender, two spades and a rack of mines
    const tr = { L: 0.84, H: 0.16, w: 0.17, z: 0.275 }, h = new Kit(glow, RP); rimeHull(h, tr, { L: 0.86, W: 0.6, y: 0.155, H: 0.09, nose: 0.1, seed: 13 });
    h.sides(s => { spade(h, s, [-0.33, 0.25, s * 0.2], R.cut, 0xaeb2b2); lampAt(h, [0.33, 0.25, s * 0.13], 0.026); }); h.add(box(0.36, 0.06, 0.4, { c: 0.012 }), R.bark, { p: [-0.24, 0.225, 0], ao: false }); for (let i = 0; i < 6; i++) minePot(h, -0.35 + (i % 3) * 0.13, 0.28, (i > 2 ? 1 : -1) * 0.085);
    log(h, [0.12, 0.2, 0.33], 0.36, 0.034);
    const t = new Kit(glow, RP); rimeTurret(t, { r: 0.155, x: 0.13, y: 0.235, H: 0.15, rails: false, man: null, mark: false, seed: 15 }); hatch(t, [0.1, 0.38, 0.02], 0.06, R.deep, { man: [R.coat, R.steel], yaw: -0.5 }); t.light(box(0.02, 0.022, 0.11, { c: 0 }), { p: [0.235, 0.355, 0], g: 1.2 });
    gun(t, [[0.24, 0.05], [0.36, 0.044], [0.37, 0.062], [0.47, 0.066], [0.47, 0.04], [0.42, 0]], R.steel, 0.33); bore(t, 0.46, 0.04, 0.33);
    return { hull: h, turret: t, tracks: tr, muzzle: [0.5, 0.4, 0], anim: sway(0.02, 0.06) };
  },
  e(glow) { // Cantor: three guns in one swollen casting, exhausts ranked behind like pipes
    const h = new Kit(glow, RP); rimeHull(h, RTR, { seed: 17, L: 0.84 }); log(h, [-0.02, 0.27, -0.36], 0.6, 0.044); roll(h, [0.0, 0.265, 0.35], 0.3, 0.042, R.tarp, PI / 2); helmet(h, [0.23, 0.265, 0.33], R.steel, 0.9);
    const t = new Kit(glow, RP); rimeTurret(t, { r: 0.245, sx: 1.0, x: -0.03, H: 0.18, seed: 19 });
    t.add(box(0.1, 0.1, 0.44, { c: 0.016 }), R.deep, { p: [-0.29, 0.33, 0], ao: false }); for (let i = 0; i < 5; i++) { const H = 0.27 - abs(i - 2) * 0.045, z = (i - 2) * 0.09; t.add(cyl(0.03, 0.034, H, 7), C.rust, { p: [-0.29, 0.42, z], ao: false }); t.light(cyl(0.024, 0.024, 0.006, 6), { p: [-0.29, 0.42 + H, z], g: 1.0 }); }
    for (const i of [-1, 0, 1]) t.group([0.02, 0.42, i * 0.07], [0, -i * 0.26, 0], () => { const L = i ? 0.52 : 0.6; rime(t, ball(0.075, 8, 5), { p: [0.2, 0, 0] }, { seed: i, wash: 0.4 }); t.add(latheX([[0.2, 0.05], [L * 0.6, 0.042], [L - 0.09, 0.04], [L - 0.08, 0.062], [L, 0.066], [L, 0.044], [L - 0.04, 0]], 8), R.steel, { ao: false }); t.light(latheX([[L - 0.13, 0.042], [L - 0.12, 0.052], [L - 0.095, 0.052], [L - 0.09, 0.042]], 7), { g: 1.2 }); });
    return { hull: h, turret: t, tracks: RTR, muzzle: [0.62, 0.43, 0], anim(c) { sway()(c); c.inner.scale.setScalar(1 + c.tele * 0.04 * (1 + sin(c.t * 30) * 0.3)); } };
  },
  f(glow) { // Bulwark: half a dead tank's nose, carried in front on beams
    const tr = { L: 0.74, H: 0.2, w: 0.18, z: 0.27 }, h = new Kit(glow, RP); rimeHull(h, { ...tr, wheels: 3 }, { L: 0.7, W: 0.6, seed: 23 }); h.sides(s => { log(h, [0.27, 0.32, s * 0.14], 0.3, 0.036); h.add(box(0.1, 0.2, 0.05, { c: 0.02 }), R.deep, { p: [cos(0.62) * 0.4, 0.1, s * sin(0.62) * 0.4], r: [0, -s * 0.62, 0] }); });
    drum(h, [-0.33, 0.32, 0], 0.26, 0.055, R.deep, PI / 2); log(h, [-0.1, 0.27, 0.34], 0.42, 0.042); helmet(h, [-0.2, 0.265, -0.3], R.steel);
    const t = new Kit(glow, RP); rimeTurret(t, { r: 0.2, x: -0.08, H: 0.21, seed: 25 }); rime(t, ball(0.09, 8, 6), { p: [0.1, 0.49, 0], s: [1, 0.9, 1.2] }, { wash: 0.5 }); gun(t, [[0.12, 0.062], [0.3, 0.056], [0.31, 0.072], [0.4, 0.072], [0.4, 0.045], [0.36, 0]], R.steel, 0.56); bore(t, 0.4, 0.045, 0.56); t.light(ring(0.03, 0.012, 8, 4), { p: [-0.2, 0.47, 0], c: 0xb9dcff, g: 1.1 });
    const extra = plates(glow, { paint: RP, band: R.steel, panel(q, g, a, i, H, whole) { rime(q, g, { p: [0, 0.03, 0], r: [0, -a, 0] }, { seed: 3 + i * 1.7, wash: 0.9, size: 0.17 }); if (whole && i % 2) q.group([cos(a) * 0.5, 0.49, sin(a) * 0.5], [0, -a, 0], () => icicles(q, [[0.035, -0.02, -0.04], [0.035, -0.02, 0], [0.035, -0.02, 0.05]], i)); } });
    for (const n of ['plate3', 'plate2']) for (const z of [-1, 1]) extra[n].kit.group([cos(z * 0.35) * 0.55, 0.23, sin(z * 0.35) * 0.55], [0, -z * 0.35 + PI / 2, 0], () => log(extra[n].kit, [0, 0, 0], 0.26, 0.03));
    return { hull: h, turret: t, tracks: tr, muzzle: [0.42, 0.55, 0], extra, wreck: 'plate1', anim: plateAnim };
  },
  g(glow) { // Augur: a captured searchlight turned rangefinder, spiked to the ice on three beams
    const h = new Kit(glow, RP);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 3, P = (r, y, w = 0) => [cos(a + w) * r, y, sin(a + w) * r]; h.add(sweep([P(0.08, 0.27), P(0.3, 0.19), P(0.56, 0.05)], 0.055, 0.045, { seg: 6, steps: 3 }), R.bark, { ao: false }); h.add(cyl(0.085, 0.07, 0.035, 8), R.steel, { p: P(0.52, 0.0), ao: false }); h.add(cyl(0.02, 0.026, 0.2, 5), R.steel, { p: P(0.53, 0.02), ao: false }); drift(h, P(0.46, 0, 0.24), 0.11, 0.05, 0.09); h.light(ball(0.02, 5, 4), { p: P(0.36, 0.23), g: 0.9 }); h.add(ring(0.062, 0.012, 7, 3), 0x9a8460, { p: P(0.24, 0.215), r: [sin(a) * 1.2, 0, -cos(a) * 1.2], ao: false }); }
    crate(h, [-0.12, 0.02, 0.32], 0.2, 0.12, 0.14, C.wood, 0.4); helmet(h, [-0.12, 0.145, 0.32], R.steel); h.add(cyl(0.15, 0.13, 0.27, 9), R.deep);
    const t = new Kit(glow, RP), lens = mixHex(glow, 0x04180c, 0.85);
    rime(t, lathe([[0.13, 0.25], [0.25, 0.3], [0.27, 0.4], [0.24, 0.47], [0, 0.48]], 14), {}, { seed: 27, size: 0.09 });
    t.group([-0.02, 0.45, 0], [0, 0, -0.3], () => { rime(t, lathe([[0.2, -0.05], [0.235, 0.0], [0.235, 0.08], [0.205, 0.09]], 16), {}, { seed: 29, wash: 0.6 }); t.light(dome(0.2, 14, 3), { p: [0, 0.05, 0], s: [1, 0.36, 1], c: lens, tip: mixHex(glow, 0x0a3a1c, 0.4), g: 0.5 }); t.light(ring(0.12, 0.013, 14, 3), { p: [0, 0.112, 0], g: 1.3 }); t.add(cyl(0.035, 0.035, 0.012, 7), C.soot, { p: [0, 0.118, 0], ao: false }); for (const r of [0, PI / 2]) t.add(box(0.44, 0.014, 0.014, { c: 0 }), R.deep, { p: [0, 0.125, 0], r: [0, r + 0.5, 0], ao: false }); });
    t.sides(s => t.add(box(0.1, 0.07, 0.1, { c: 0.012 }), R.green, { p: [0, 0.38, s * 0.29], ao: false })); // rangefinder ears
    gun(t, [[0.24, 0.06], [0.38, 0.052], [0.4, 0.036], [0.78, 0.03], [0.79, 0.052], [0.88, 0.052], [0.88, 0.03], [0.82, 0]], R.steel, 0.4); bore(t, 0.881, 0.034, 0.4); t.light(latheX([[0.5, 0.034], [0.505, 0.046], [0.53, 0.046], [0.535, 0.034]], 7), { p: [0, 0.4, 0] }); icicles(t, [[0.45, 0.37, 0], [0.6, 0.37, 0.01], [0.68, 0.37, -0.01], [0.74, 0.37, 0]], 5);
    return { hull: h, turret: t, muzzle: [0.89, 0.43, 0], anim(c) { c.inner.rotation.z = sin(c.t * 0.8 + c.seed) * 0.012 - c.tele * 0.03; } };
  },
  h(glow) { // Shade: a snow sheet with a tank under it
    const tr = { L: 0.72, H: 0.16, w: 0.15, z: 0.21 }, h = new Kit(glow, RP); rimeHull(h, { ...tr, wheels: 3 }, { L: 0.72, W: 0.44, y: 0.14, H: 0.09, seed: 31, fit: false }); h.add(veil(24, 0.4, 0.09, 0.33, 0.1, 4, 1.25), 0x343745, { tip: 0x5d6076, ao: false });
    const s = new Kit(glow, [0x4c4e62, 0x6d6f88]); s.add(veil(28, 0.43, 0.05, 0.38, 0.13, 2, 1.34), 0x4c4e62, { tip: 0xa3a3bd, ao: false }); s.add(veil(20, 0.3, 0.2, 0.42, 0.09, 7, 1.2), 0x6d6f88, { tip: 0xdcdbea, ao: false }); s.add(sweep([[-0.33, 0.24, -0.26], [-0.1, 0.4, -0.12], [0.12, 0.38, 0.12], [0.28, 0.22, 0.29]], 0.014, 0.014, { seg: 3, steps: 8 }), 0x4a3d2c, { ao: false });
    const t = new Kit(glow, RP); painted(t, lathe([[0.19, 0.0], [0.2, 0.06], [0.16, 0.12], [0.08, 0.155], [0, 0.16]], 12), 0x8d8ea2, { p: [0, 0.34, 0], s: [1.2, 1, 1] }, (x, y, z, ny, q) => toward(q, 0x3e4048, step(0.5, 0.62, n3(x * 9, y * 9, z * 9)))); // turret bound in the same sheet
    t.add(sweep([[-0.05, 0.36, -0.2], [-0.03, 0.51, 0], [-0.05, 0.36, 0.2]], 0.013, 0.013, { seg: 3, steps: 7 }), 0x4a3d2c, { ao: false }); t.add(box(0.05, 0.07, 0.2, { c: 0.01 }), C.bore, { p: [0.19, 0.38, 0], ao: false }); t.sides(q => t.light(box(0.022, 0.03, 0.06, { c: 0 }), { p: [0.212, 0.4, q * 0.056], g: 1.8 }));
    gun(t, [[0.18, 0.045], [0.34, 0.036], [0.36, 0.055], [0.46, 0.052], [0.48, 0.034], [0.6, 0.034], [0.6, 0]], 0x8d8ea2, 0.44, 8); bore(t, 0.601, 0.026, 0.44);
    return { hull: h, turret: t, tracks: tr, muzzle: [0.61, 0.45, 0], extra: { veil: { kit: s, cloth: true } }, anim: veilAnim };
  },
  i(glow) { // Ossuary: a carrier whose armoured lids fold back off the brood
    const tr = { L: 0.76, H: 0.18, w: 0.18, z: 0.27 }, h = new Kit(glow, RP); trackFrame(h, { ...tr, wheels: 3, c: R.deep, hub: R.steel }); rime(h, prism(ngon(0.42, 12, PI / 12), 0.1, { c: 0.03 }), { p: [0, 0.14, 0] }, { seed: 37 });
    h.add(cyl(0.36, 0.36, 0.01, 12), C.soot, { p: [0, 0.236, 0], ao: false }); h.sides(s => { h.add(prism([[0, -0.03], [0.17, -0.012], [0.17, 0.012], [0, 0.03]], 0.07, { c: 0.015 }), R.steel, { p: [0.36, 0.16, s * 0.17], ao: false }); drift(h, [-0.36, 0.23, s * 0.12], 0.07, 0.03, 0.09); }); log(h, [-0.45, 0.2, 0], 0.44, 0.045, PI / 2);
    const pods = new Kit(glow); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, x = cos(a) * 0.27, z = sin(a) * 0.27; pods.add(cyl(0.092, 0.08, 0.07, 9), C.ironDark, { p: [x, 0.24, z], ao: false }); pods.light(ball(0.078, 8, 6), { p: [x, 0.33, z], c: 0x2a0616, tip: mixHex(glow, 0x5a0a34, 0.3), g: 0.55 }); pods.light(ball(0.034, 6, 4), { p: [x, 0.395, z], c: mixHex(glow, 0xffffff, 0.4), g: 1.2 }); }
    const lid = side => { const k = new Kit(glow, RP); for (let i = 0; i < 4; i++) { const a = side * (0.42 + i / 3 * (PI - 0.84)), w = 0.17; // four cast petals a side, slits between
      const petal = (u, v) => { const b = a + (u - 0.5) * w * 2 * (1 - v * 0.25), r = [0.425, 0.44, 0.41, 0.33, 0.25, 0.19][Math.round(v * 5)], y = [-0.03, 0.05, 0.13, 0.19, 0.225, 0.235][Math.round(v * 5)]; return [cos(b) * r, y, sin(b) * r - side * 0.4]; };
      rime(k, sheet(3, 5, petal, () => [0, -0.1, -side * 0.4]), {}, { seed: i * 3 + side, size: 0.2 }); k.add(sheet(3, 5, petal, () => [cos(a) * 3, 2, sin(a) * 3]), C.soot, { ao: false }); // outside, lining
      k.add(sweep([[cos(a) * 0.45, 0.03, sin(a) * 0.45 - side * 0.4], [cos(a) * 0.42, 0.15, sin(a) * 0.42 - side * 0.4], [cos(a) * 0.2, 0.25, sin(a) * 0.2 - side * 0.4]], 0.018, 0.014, { steps: 4, seg: 4 }), R.steel, { ao: false }); }
      for (const [r, y] of [[0.445, 0.0], [0.385, 0.165]]) k.add(sweep(Array.from({ length: 7 }, (_, i) => { const a = side * (0.3 + i / 6 * (PI - 0.6)); return [cos(a) * r, y, sin(a) * r - side * 0.4]; }), 0.02, 0.02, { steps: 9, seg: 4 }), R.steel, { ao: false }); return k; };
    const t = new Kit(glow, RP); rimeTurret(t, { r: 0.15, y: 0.42, H: 0.11, sx: 1, rails: false, man: null, mark: false }); hatch(t, [-0.04, 0.526, 0], 0.06, R.deep, { man: [R.coat, R.steel] }); gun(t, [[0.12, 0.05], [0.3, 0.042], [0.46, 0.04], [0.47, 0.06], [0.56, 0.06], [0.56, 0.04], [0.5, 0]], R.steel, 0.47); bore(t, 0.56, 0.04, 0.47); t.light(box(0.02, 0.02, 0.1, { c: 0 }), { p: [0.125, 0.5, 0], g: 1.2 });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.58, 0.46, 0], extra: { pods: { kit: pods }, ribL: { kit: lid(1), p: HINGE }, ribR: { kit: lid(-1), p: [0, 0.24, -0.4] } }, anim: podAnim };
  },
  j(glow) { // Mite: a powder keg on a sled's tracks
    const tr = { L: 0.44, H: 0.13, w: 0.085, z: 0.135 }, h = new Kit(glow, RP); trackFrame(h, { ...tr, wheels: 2, c: R.deep }); h.add(prism([[-0.2, -0.08], [0.14, -0.08], [0.24, 0], [0.14, 0.08], [-0.2, 0.08]], 0.08, { c: 0.015 }), R.green, { p: [0, 0.07, 0], ao: false });
    rime(h, latheX([[-0.17, 0], [-0.17, 0.08], [-0.05, 0.1], [0.07, 0.1], [0.17, 0.07], [0.17, 0]], 10), { p: [-0.01, 0.2, 0] }, { seed: 41 }); for (const x of [-0.1, 0.08]) h.light(latheX([[x - 0.012, 0.098], [x - 0.01, 0.112], [x + 0.022, 0.112], [x + 0.024, 0.098]], 10), { p: [-0.01, 0.2, 0], g: 1.4 });
    h.light(ball(0.034, 6, 5), { p: [0.19, 0.2, 0], g: 1.6 }); h.sides(s => h.add(new THREE.ConeGeometry(0.02, 0.13, 4), R.steel, { p: [0.26, 0.11, s * 0.06], r: [0, 0, -PI / 2], ao: false })); h.add(sweep([[-0.17, 0.24, 0], [-0.24, 0.3, 0.02], [-0.27, 0.27, 0.03]], 0.012, 0.01, { seg: 4, steps: 3 }), 0xc2a267, { ao: false }); h.light(ball(0.022, 5, 4), { p: [-0.27, 0.275, 0.03], c: 0xffd27a, g: 1.6 });
    return { hull: h, turret: new Kit(glow), tracks: tr, muzzle: [0.28, 0.25, 0], anim(c) { c.body.position.y = abs(sin(c.dist * 11)) * 0.015; c.body.scale.setScalar(1 + c.tele * 0.18 * (0.6 + 0.4 * sin(c.t * 40))); } };
  },
  k(glow) { // Howitzer: a cast pot on a slab bed, spades dug into the ice
    const tr = { L: 0.82, H: 0.17, w: 0.2, z: 0.29 }, h = new Kit(glow, RP); rimeHull(h, tr, { L: 0.8, W: 0.64, y: 0.165, H: 0.09, seed: 43 }); h.sides(s => { h.group([-0.36, 0.2, s * 0.2], [0, s * 0.3, 0.42], () => { h.add(box(0.26, 0.05, 0.06, { c: 0.012 }), R.steel, { p: [-0.1, 0, 0], ao: false }); h.add(box(0.03, 0.16, 0.17, { c: 0.01 }), R.deep, { p: [-0.23, -0.08, 0], ao: false }); }); for (let i = 0; i < 3; i++) bigShell(h, [-0.06 - i * 0.1, 0.26, s * 0.33], i % 2 ? C.brass : R.steel, 0.17, 0.037, true); }); crate(h, [0.31, 0.22, 0.13], 0.13, 0.08, 0.16); helmet(h, [0.31, 0.3, 0.13], R.steel);
    const t = new Kit(glow, RP); rime(t, prism([[-0.24, -0.17], [-0.05, -0.25], [0.2, -0.2], [0.2, 0.2], [-0.05, 0.25], [-0.24, 0.17]], 0.05, { c: 0.02 }), { p: [0, 0.255, 0] }, { seed: 45 }); t.sides(s => rime(t, prism([[-0.2, -0.03], [0.16, -0.03], [0.16, 0.03], [-0.2, 0.03]], 0.2, { c: 0.018, tx: 0.5 }), { p: [-0.01, 0.29, s * 0.185] }, { seed: 47 + s })); mortar(t, R.steel, R.wash); antlers(t, [-0.17, 0.308, 0], 0.7);
    t.sides(s => t.light(cyl(0.022, 0.022, 0.012, 6), { p: [0.0, 0.49, s * 0.185], g: 1.2 }));
    return { hull: h, turret: t, tracks: tr, muzzle: MORTAR, recoil: 0.04, anim(c) { c.body.position.y = -c.tele * 0.012; c.body.rotation.z = c.tele * 0.03; } };
  },
  l(glow) { // Stoker: fuel drums behind, a squat turret and a burning snout
    const h = new Kit(glow, RP); rimeHull(h, RTR, { seed: 51 }); h.sides(s => { h.add(latheX([[-0.21, 0], [-0.2, 0.06], [-0.16, 0.098], [0.13, 0.098], [0.17, 0.06], [0.18, 0]], 11), s > 0 ? 0x7d4a2a : C.rust, { p: [-0.27, 0.35, s * 0.115], ao: false }); for (const x of [-0.38, -0.2]) h.add(latheX([[x, 0.099], [x + 0.005, 0.11], [x + 0.03, 0.11], [x + 0.035, 0.099]], 11), R.steel, { p: [0, 0.35, s * 0.115], ao: false }); h.light(cyl(0.024, 0.024, 0.016, 7), { p: [-0.29, 0.448, s * 0.115], g: 1.2 }); lampAt(h, [0.32, 0.3, s * 0.13], 0.024); });
    roll(h, [0.06, 0.26, 0.35], 0.24, 0.04, R.tarp, PI / 2); log(h, [0.08, 0.255, -0.35], 0.36, 0.04);
    const t = new Kit(glow, RP); rimeTurret(t, { r: 0.18, x: 0.1, sx: 1, H: 0.16, seed: 53, mark: false }); antlers(t, [0.08, 0.446, -0.075], 0.62); mantlet(t, 0.27, 0.075, 0.4); t.add(sweep([[-0.06, 0.4, -0.12], [0.1, 0.5, -0.2], [0.27, 0.44, -0.12], [0.36, 0.42, -0.03]], 0.02, 0.018, { steps: 7 }), C.copper, { ao: false });
    gun(t, [[0.28, 0.055], [0.4, 0.05], [0.41, 0.075], [0.5, 0.075], [0.52, 0.05], [0.58, 0.088], [0.62, 0.092], [0.62, 0.07], [0.56, 0.03]], R.steel, 0.4, 10); t.light(latheX([[0.57, 0.066], [0.571, 0]], 9), { p: [0, 0.4, 0], g: 1.1, c: 0xff6a18 }); t.light(ball(0.03, 6, 4), { p: [0.62, 0.4, 0], c: 0xffc070, g: 1.5 }); for (let i = 0; i < 3; i++) t.light(box(0.04, 0.008, 0.018, { c: 0 }), { p: [0.455, 0.474, (i - 1) * 0.03], g: 1 });
    return { hull: h, turret: t, tracks: RTR, muzzle: [0.64, 0.41, 0], recoil: 0.02, anim(c) { sway()(c); c.inner.position.y = c.tele * sin(c.t * 43) * 0.004; } };
  },
};

// ================================================================ THE TIDEBOUND
const S = { sea: 0x5d7f84, dark: 0x2f454b, pale: 0x9fb3ae, red: 0x7d3f2c, deck: 0x7c6b50, cream: 0xd8cfae, kelp: 0x3d4a22, weed: 0x6a6a2c, net: 0xa08c5c, coat: 0x8a7234, cap: 0x6f7f7c, shell: 0xc9c4b0, gun: 0x7f8a88 };
const SP = [S.sea, S.dark, S.pale, S.red, S.cream, S.gun, S.coat, S.cap];
// Sea paint gone chalky, rust weeping from every rivet, red lead under the waterline
const tide = (k, geo, o = {}, { seed = 0, c = S.sea, size = 0.12, line = 0 } = {}) => painted(k, geo, c, o, (x, y, z, ny, q) => {
  const a = n3(x * 6 + seed, y * 3, z * 6 + seed), b = n3(x * 15 + seed, y * 4, z * 15);
  toward(q, S.pale, step(0.52, 0.74, a) * 0.6); toward(q, 0x8a4a26, step(0.58, 0.74, b) * 0.85); if (y < line) toward(q, S.red, 0.9); q.multiplyScalar(lerp(0.52, 1, clamp(y / 0.22, 0, 1))); }, size);
const knot = (k, p, s = 1, yaw = 0) => k.group(p, [0, yaw, 0], () => { // the mark: a knot over a wave line
  const loop = Array.from({ length: 19 }, (_, i) => { const a = i / 18 * TAU; return [-0.025 + 0.045 * sin(a * 2), 0.08 * cos(a)]; }), wave = Array.from({ length: 9 }, (_, i) => [0.064 + (i % 2 ? 0.01 : -0.01), (i - 4) * 0.018]);
  k.add(flat(ngon(0.115, 10)), S.dark, { ao: false }); k.add(strokes([loop], 0.016), S.cream, { p: [0, 0.003, 0], ao: false }); k.add(strokes([wave], 0.014), S.cream, { p: [0, 0.004, 0], ao: false }); }, s);
const cowl = (k, p, s = 1, yaw = 0) => k.group(p, [0, yaw, 0], () => { // ship's ventilator
  k.add(cyl(0.036, 0.034, 0.14, 8), S.pale, { ao: false }); k.add(ball(0.056, 9, 6), S.pale, { p: [0.008, 0.155, 0], ao: false }); k.add(new THREE.TorusGeometry(0.056, 0.012, 4, 10), S.red, { p: [0.046, 0.17, 0], r: [0, PI / 2, 0.35], ao: false }); k.add(cyl(0.053, 0.053, 0.006, 9), C.bore, { p: [0.05, 0.171, 0], r: [0, 0, -PI / 2 + 0.35], ao: false }); }, s);
const buoy = (k, p, r = 0.075, rot = [0, 0, 0]) => k.group(p, rot, () => { for (let i = 0; i < 8; i++) k.add(new THREE.TorusGeometry(r, r * 0.3, 5, 2, TAU / 8).rotateX(PI / 2), i % 2 ? S.red : S.cream, { r: [0, i * TAU / 8, 0], ao: false }); });
const winch = (k, p, L = 0.2, r = 0.05, yaw = 0) => k.group(p, [0, yaw, 0], () => { k.add(cyl(r, r, L, 9), C.rustPale, { p: [0, 0, -L / 2], r: [PI / 2, 0, 0], ao: false }); for (let i = 0; i < 4; i++) k.add(cyl(r * 1.16, r * 1.16, L * 0.13, 9), i % 2 ? 0x6f6656 : 0x8f8468, { p: [0, 0, (i - 2) * L * 0.2 + L * 0.03], r: [PI / 2, 0, 0], ao: false }); k.sides(s => k.add(cyl(r * 1.55, r * 1.55, 0.018, 10), S.dark, { p: [0, 0, s * L / 2 - 0.009], r: [PI / 2, 0, 0], ao: false })); k.add(box(0.02, r * 1.7, 0.02, { c: 0 }), C.ironPale, { p: [0, 0, L / 2 + 0.018], r: [0, 0, -0.7], ao: false }); });
const barnacles = (k, x, y, z, n, spread, seed = 1) => { for (let i = 0; i < n; i++) { const r = 0.011 + hash(i + seed) * 0.01; k.add(new THREE.CylinderGeometry(r * 0.4, r, r * 1.1, 5, 1, true), S.shell, { p: [x + (hash(i * 3 + seed) - 0.5) * spread, y + r * 0.6, z + (hash(i * 7 + seed) - 0.5) * spread * 0.7], ao: false }); } };
const kelp = (k, pts, w = 0.034, c = S.kelp) => k.add(sweep(pts, w, w * 0.35, { seg: 4, steps: 6, flat: 0.28 }), c, { ao: false });
const netting = (k, p, w, d, rot = [0, 0, 0], n = 5) => k.group(p, rot, () => { const l = []; for (let i = -n; i <= n; i++) for (const m of [1, -1]) { const o = i / n * (w + d) / 2, a = max(-w / 2, o - d / 2), b = min(w / 2, o + d / 2); if (b - a > 0.02) l.push([[a, m * (a - o)], [b, m * (b - o)]]); } k.add(strokes(l, 0.009), S.net, { ao: false }); for (let i = 0; i < 4; i++) k.add(ball(0.02, 5, 4), 0x9a6a3c, { p: [lerp(-w / 2, w / 2, i / 3), 0.012, d / 2], ao: false }); });
const porthole = (k, p, r, rot, g = 0.7) => k.group(p, rot, () => { k.add(ring(r, r * 0.28, 7, 3), C.brass, { ao: false }); k.light(flat(ngon(r * 0.95, 6)), { p: [0, 0.004, 0], g }); }); // faces +Y before rot
const coil = (k, p, r = 0.055) => { for (let i = 0; i < 2; i++) k.add(ring(r - i * 0.012, 0.014, 8, 3), 0xa8905c, { p: [p[0], p[1] + 0.012 + i * 0.02, p[2]], ao: false }); };
const anchor = (k, p, s = 1, yaw = 0) => k.group(p, [0, yaw, 0], () => { k.add(box(0.2, 0.022, 0.026, { c: 0.005 }), C.ironDark, { ao: false }); k.add(box(0.022, 0.022, 0.13, { c: 0.005 }), C.ironDark, { p: [-0.065, 0, 0], ao: false }); k.sides(q => k.add(prism([[0.1, 0], [0.07, 0.07 * q], [0.015, 0.105 * q], [0.03, 0.075 * q], [0.07, 0.0]], 0.022, { c: 0.004 }), C.ironDark, { ao: false })); k.add(ring(0.024, 0.007, 7, 3), C.rust, { p: [-0.115, 0.012, 0], ao: false }); }, s);
function tideHull(h, tr, { L = 0.86, W = 0.48, y = 0.16, H = 0.115, seed = 1, deck = true, ports = 3, bow = 0.05 } = {}) {
  trackFrame(h, { wheels: 4, c: S.dark, hub: C.rustPale, ...tr });
  const b = k => [[-L * 0.5, -W * 0.34 * k], [-L * 0.42, -W * 0.5 * k], [L * 0.16, -W * 0.5 * k], [L * 0.38, -W * 0.3 * k], [L * 0.53, -bow * k], [L * 0.53, bow * k], [L * 0.38, W * 0.3 * k], [L * 0.16, W * 0.5 * k], [-L * 0.42, W * 0.5 * k], [-L * 0.5, W * 0.34 * k]];
  tide(h, prism(b(0.76), y - 0.05, { c: 0, tz: 1.2, tx: 1.04 }), { p: [0, 0.055, 0] }, { c: S.red, seed, size: 0.25 }); tide(h, prism(b(1), H, { c: 0.016, tz: 1.04 }), { p: [0, y, 0] }, { seed }); const top = y + H; // boat hull, flaring to a gunwale
  if (deck) { h.add(prism(b(0.86), 0.008, { c: 0, tx: 0.93 }), S.deck, { p: [0, top - 0.002, 0], ao: false }); h.add(strokes(Array.from({ length: 6 }, (_, i) => [[-L * 0.44, (i - 2.5) * W * 0.13], [L * (0.36 - abs(i - 2.5) * 0.06), (i - 2.5) * W * 0.13]]), 0.007), 0x2e251b, { p: [0, top + 0.009, 0], ao: false }); }
  h.sides(s => { const e = s * W * 0.52;
    h.rivets([-0.38, -0.26, -0.14, -0.02, 0.1].map(x => [x * L / 0.86, top + 0.002, e * 0.94]), S.pale, 0.014); h.add(box(L * 0.56, 0.02, 0.022, { c: 0.004 }), C.rust, { p: [-L * 0.13, y + 0.02, e * 1.02], ao: false }); // rubbing strake
    for (let i = 0; i < ports; i++) porthole(h, [L * (-0.3 + i * 0.2), y + H * 0.62, e * 1.01], 0.026, [s * PI / 2, 0, 0], 0.55);
    h.add(prism([[-tr.L * 0.44, -0.4 * tr.w], [tr.L * 0.36, -0.4 * tr.w], [tr.L * 0.44, 0.1 * tr.w], [tr.L * 0.36, 0.5 * tr.w], [-tr.L * 0.44, 0.5 * tr.w]], 0.016, { c: 0.006 }), S.sea, { p: [0, tr.H + 0.012, s * tr.z], ao: false }); h.rivets([-0.3, -0.1, 0.1, 0.28].map(x => [x, tr.H + 0.03, s * (tr.z + tr.w * 0.3)]), S.pale, 0.012); barnacles(h, -tr.L * (0.27 - s * 0.1), tr.H + 0.028, s * tr.z, 5, 0.1, seed + s * 3);
  });
  return top;
}
// Small riveted drum turret: flat roof, bolted seams, a porthole for a sight
function tideTurret(t, { r = 0.175, n = 7, x = 0, y = 0.275, H = 0.17, seed = 3, man = true, mark = true, sx = 1.08 } = {}) {
  const top = y + H; tide(t, prism(ngon(r, n, PI / n, sx), H, { c: 0.016, tx: 0.95, tz: 0.95 }), { p: [x, y, 0] }, { seed }); t.add(prism(ngon(r * 1.07, n, PI / n, sx), 0.022, { c: 0.006 }), S.dark, { p: [x, y + 0.012, 0], ao: false });
  t.rivets(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI + PI / n, q = i % 2 ? 0.79 : 0.85; return [x + cos(a) * r * q * sx, top, sin(a) * r * q]; }), S.pale, 0.012);
  if (man !== null) hatch(t, [x - r * 0.32, top + 0.004, r * 0.3], 0.06, S.sea, { yaw: 0.6, man: man && [S.coat, S.cap] }); if (mark) knot(t, [x + r * 0.05, top + 0.003, -r * 0.42], 0.68);
}
// Deck gun: angled splinter shield, open at the back, breech and layers' seats in plain sight
function deckGun(t, { w = 0.44, H = 0.2, y = 0.27, x = 0.06, seed = 5 } = {}) {
  t.add(cyl(0.17, 0.15, 0.03, 12), S.dark, { p: [0, y - 0.01, 0], ao: false }); t.add(cyl(0.075, 0.05, 0.13, 8), S.gun, { p: [0, y + 0.02, 0], ao: false });
  t.group([x, y + 0.02, 0], [0, 0, 0.24], () => { tide(t, prism([[0, -w / 2], [0.03, -w / 2], [0.13, -w * 0.2], [0.13, w * 0.2], [0.03, w / 2], [0, w / 2], [0.095, w * 0.18], [0.095, -w * 0.18]], H, { c: 0.01 }), {}, { seed }); t.rivets([-0.42, -0.3, 0.3, 0.42].map(z => [0.05, H, z * w]), S.pale, 0.012); });
  t.sides(s => { t.add(cyl(0.035, 0.035, 0.016, 7), C.wood, { p: [-0.13, y + 0.08, s * 0.13], ao: false }); t.add(sweep([[0, y + 0.03, s * 0.05], [-0.08, y + 0.03, s * 0.12], [-0.13, y + 0.08, s * 0.13]], 0.012, 0.012, { seg: 4, steps: 3 }), C.ironDark, { ao: false }); t.add(new THREE.TorusGeometry(0.036, 0.007, 3, 9), C.brass, { p: [-0.02, y + 0.13, s * 0.1], ao: false }); });
}
const TTR = { L: 0.82, H: 0.17, w: 0.13, z: 0.29 };
const TIDE = {
  a(glow) { // Husk: a gun raft run aground and sandbagged where it stuck
    const h = new Kit(glow, SP);
    painted(h, sheet(20, 4, (u, v) => { const a = u * TAU, r = 0.53 * (1 + 0.09 * sin(a * 3 + 2) + 0.05 * sin(a * 8)) * cos(v * PI / 2) ** 0.7; return [cos(a) * r, 0.16 * sin(v * PI / 2), sin(a) * r * 0.95]; }), 0x4d4636, {}, (x, y, z, ny, q) => { toward(q, S.kelp, step(0.5, 0.66, n3(x * 8, y * 5, z * 8 + 3)) * 0.8); q.multiplyScalar(lerp(0.55, 1, clamp(y / 0.12, 0, 1))); });
    h.group([-0.1, 0.04, 0.02], [-0.1, 0.2, 0.1], () => { tide(h, prism([[-0.36, -0.15], [-0.3, -0.22], [0.2, -0.22], [0.5, 0], [0.2, 0.22], [-0.3, 0.22], [-0.36, 0.15]], 0.17, { c: 0.016, tz: 1.08 }), { p: [0, 0, 0] }, { seed: 4, line: 0.12 }); h.add(prism([[-0.3, -0.18], [0.16, -0.18], [0.36, 0], [0.16, 0.18], [-0.3, 0.18]], 0.008, { c: 0 }), S.deck, { p: [0, 0.17, 0], ao: false }); h.sides(s => { for (let i = 0; i < 3; i++) porthole(h, [-0.22 + i * 0.16, 0.12, s * 0.233], 0.026, [s * PI / 2, 0, 0], 0.5); }); });
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.27; h.add(ball(0.07, 7, 4), i % 3 ? 0x8a7a58 : 0x6f6448, { p: [cos(a) * 0.47, 0.07 + (i % 2) * 0.012, sin(a) * 0.47], s: [0.72, 0.62, 1.15], r: [0, -a, 0], ao: false }); if (i % 2) h.add(ball(0.066, 7, 4), 0x94845f, { p: [cos(a) * 0.45, 0.145, sin(a) * 0.45], s: [0.7, 0.55, 1.15], r: [0, -a, 0], ao: false }); }
    for (let i = 0; i < 4; i++) { const a = 1.7 + i * 0.95; kelp(h, [[cos(a) * 0.2, 0.2, sin(a) * 0.2], [cos(a + 0.15) * 0.36, 0.16, sin(a + 0.15) * 0.36], [cos(a) * 0.5, 0.05, sin(a) * 0.5], [cos(a - 0.12) * 0.6, 0.012, sin(a - 0.12) * 0.6]], 0.036, i % 2 ? S.weed : S.kelp); } buoy(h, [-0.36, 0.24, 0.15], 0.07, [0.2, 0, 0.2]); anchor(h, [-0.4, 0.17, -0.22], 1, 2.4); barnacles(h, -0.2, 0.2, -0.17, 8, 0.2, 5);
    const t = new Kit(glow, SP); tideTurret(t, { r: 0.2, n: 8, y: 0.25, H: 0.2, man: false }); tide(t, box(0.12, 0.12, 0.17, { c: 0.012 }), { p: [0.21, 0.36, 0] }, { seed: 6 }); gun(t, [[0.26, 0.055], [0.38, 0.05], [0.39, 0.066], [0.5, 0.068], [0.5, 0.04], [0.45, 0]], S.gun, 0.43); bore(t, 0.5, 0.042, 0.43); slit(t, [0.12, 0.45, 0], 0.028, 0.14, 0, 1.3);
    return { hull: h, turret: t, muzzle: [0.53, 0.43, 0], anim(c) { c.inner.rotation.x = sin(c.t * 0.9 + c.seed) * 0.01; } };
  },
  b(glow) { // Pilgrim: the common launch on tracks, deck gun forward, somebody's washing-up aft
    const h = new Kit(glow, SP), y = tideHull(h, TTR, { seed: 2 }); cowl(h, [-0.3, y, -0.13], 1, 0.5); buoy(h, [-0.31, y + 0.02, 0.1], 0.07); coil(h, [0.32, y + 0.004, 0]); netting(h, [-0.04, y + 0.014, -0.29], 0.42, 0.13, [-0.14, 0, 0]); roll(h, [-0.08, 0.235, 0.3], 0.26, 0.04, 0x6f6a4c, PI / 2);
    h.add(cyl(0.012, 0.009, 0.4, 5), C.wood, { p: [-0.38, y, 0], ao: false }); h.add(box(0.012, 0.012, 0.16, { c: 0 }), C.wood, { p: [-0.38, y + 0.3, 0], ao: false }); lampAt(h, [-0.38, y + 0.42, 0], 0.034, 1.4); lampAt(h, [0.4, y + 0.03, 0], 0.024); 
    const t = new Kit(glow, SP); deckGun(t); t.add(ball(0.055, 7, 5), S.coat, { p: [-0.13, 0.4, 0.13], s: [0.85, 1, 1.05], ao: false }); helmet(t, [-0.125, 0.45, 0.13], S.cap); t.add(box(0.2, 0.09, 0.1, { c: 0.012 }), S.gun, { p: [-0.02, 0.39, 0], ao: false }); gun(t, [[0.08, 0.05], [0.28, 0.046], [0.29, 0.034], [0.6, 0.028], [0.61, 0.044], [0.66, 0.044], [0.66, 0.026], [0.6, 0]], S.gun, 0.43); bore(t, 0.661, 0.026, 0.43); slit(t, [0.11, 0.49, 0.13], 0.02, 0.07, 0, 1.2); slit(t, [0.11, 0.49, -0.13], 0.02, 0.07, 0, 1.2);
    return { hull: h, turret: t, tracks: TTR, muzzle: [0.67, 0.44, 0], anim(c) { sway()(c); c.body.rotation.x = sin(c.t * 1.1 + c.seed) * 0.014; } };
  },
  c(glow) { // Lancer: a torpedo boat's lines, a harpoon of a gun
    const tr = { L: 0.92, H: 0.15, w: 0.09, z: 0.19 }, h = new Kit(glow, SP), y = tideHull(h, { ...tr, wheels: 5 }, { L: 1.06, W: 0.33, y: 0.145, H: 0.11, bow: 0.012, seed: 7, ports: 4 }); winch(h, [-0.36, y + 0.045, 0], 0.17, 0.038); h.sides(s => { h.add(latheX([[-0.3, 0], [-0.28, 0.022], [0.12, 0.024], [0.17, 0]], 7), C.brass, { p: [-0.05, 0.2, s * 0.215], ao: false }); }); h.add(prism([[0.3, -0.01], [0.58, 0], [0.3, 0.01]], 0.05, { c: 0.006 }), S.pale, { p: [0, y, 0], ao: false }); slit(h, [0.25, y + 0.01, 0.06], 0.1, 0.014, -0.18); slit(h, [0.25, y + 0.01, -0.06], 0.1, 0.014, 0.18);
    const t = new Kit(glow, SP); tide(t, prism([[-0.26, -0.06], [-0.1, -0.12], [0.12, -0.085], [0.2, -0.035], [0.2, 0.035], [0.12, 0.085], [-0.1, 0.12], [-0.26, 0.06]], 0.14, { c: 0.014, tz: 0.9 }), { p: [0, 0.27, 0] }, { seed: 8 }); t.rivets([[-0.2, 0.055], [-0.09, 0.09], [0.08, 0.065], [-0.2, -0.055], [-0.09, -0.09], [0.08, -0.065]].map(([a, b]) => [a, 0.41, b]), S.pale, 0.012); hatch(t, [-0.12, 0.413, 0], 0.052, S.sea, { man: [S.coat, S.cap] }); knot(t, [0.04, 0.413, 0], 0.5);
    gun(t, [[0.18, 0.045], [0.33, 0.042], [0.34, 0.022], [0.9, 0.013], [0.91, 0.03], [0.94, 0.03], [1.0, 0]], S.gun, 0.4); for (const x of [0.37, 0.5, 0.63]) t.light(latheX([[x, 0.022], [x + 0.008, 0.032], [x + 0.026, 0.032], [x + 0.034, 0.02]], 7), { p: [0, 0.4, 0], g: 1.3 }); t.light(latheX([[0.93, 0.031], [0.99, 0.01], [1.0, 0]], 7), { p: [0, 0.4, 0], g: 1.3 }); t.sides(s => t.add(sweep([[0.12, 0.42, s * 0.07], [0.4, 0.43, s * 0.055], [0.7, 0.41, s * 0.008]], 0.006, 0.005, { seg: 3, steps: 4 }), S.net, { ao: false })); // stays
    return { hull: h, turret: t, tracks: tr, muzzle: [1.0, 0.42, 0], recoil: 0.13, anim: sway(0.01, 0.04) };
  },
  d(glow) { // Sexton: a minelayer, rails aft and digging spades over the stern
    const tr = { L: 0.84, H: 0.15, w: 0.13, z: 0.27 }, h = new Kit(glow, SP), y = tideHull(h, tr, { L: 0.9, W: 0.42, y: 0.13, H: 0.09, seed: 13, ports: 2 }); h.sides(s => { spade(h, s, [-0.34, 0.24, s * 0.2], C.wood, 0x9fa9a6); h.add(box(0.46, 0.02, 0.02, { c: 0 }), C.rustPale, { p: [-0.24, y + 0.014, s * 0.03], ao: false }); h.add(box(0.46, 0.02, 0.02, { c: 0 }), C.rustPale, { p: [-0.24, y + 0.014, s * 0.165], ao: false }); lampAt(h, [0.33, y + 0.02, s * 0.08], 0.024); });
    for (let i = 0; i < 6; i++) { const x = -0.38 + (i % 3) * 0.125, z = (i > 2 ? 1 : -1) * 0.098; h.add(ball(0.056, 8, 5), S.dark, { p: [x, y + 0.06, z], ao: false }); for (let j = 0; j < 3; j++) { const a = j * TAU / 3 + i; h.add(new THREE.ConeGeometry(0.01, 0.03, 4), S.pale, { p: [x + cos(a) * 0.045, y + 0.1, z + sin(a) * 0.045], r: [sin(a) * 0.8, 0, -cos(a) * 0.8], ao: false }); } h.light(dome(0.026, 6, 3), { p: [x, y + 0.106, z], g: 1.2 }); } coil(h, [0.34, y + 0.004, 0], 0.045);
    const t = new Kit(glow, SP); tideTurret(t, { r: 0.13, n: 6, x: 0.13, y: 0.215, H: 0.15, man: null, mark: false, seed: 15 }); hatch(t, [0.11, 0.37, 0], 0.056, S.sea, { man: [S.coat, S.cap], yaw: 0.7 }); t.light(box(0.018, 0.02, 0.09, { c: 0 }), { p: [0.255, 0.33, 0], g: 1.2 }); gun(t, [[0.23, 0.042], [0.36, 0.036], [0.37, 0.052], [0.46, 0.058], [0.46, 0.036], [0.42, 0]], S.gun, 0.3); bore(t, 0.455, 0.036, 0.3);
    return { hull: h, turret: t, tracks: tr, muzzle: [0.5, 0.4, 0], anim: sway(0.02, 0.06) };
  },
  e(glow) { // Cantor: triple deck gun fanned behind one shield, voice pipes aft
    const h = new Kit(glow, SP), y = tideHull(h, TTR, { seed: 17, W: 0.5 }); for (let i = 0; i < 5; i++) { const H = 0.25 - abs(i - 2) * 0.05, z = (i - 2) * 0.08; h.add(cyl(0.024, 0.02, H, 7), C.brass, { p: [-0.38, y, z], ao: false }); h.add(new THREE.CylinderGeometry(0.042, 0.02, 0.05, 8, 1), C.copper, { p: [-0.38, y + H + 0.02, z], ao: false }); h.light(cyl(0.032, 0.032, 0.005, 7), { p: [-0.38, y + H + 0.044, z], g: 1.0 }); } buoy(h, [-0.13, 0.215, 0.3], 0.06); netting(h, [0.0, y + 0.014, -0.3], 0.4, 0.13, [-0.14, 0, 0]); coil(h, [0.36, y + 0.004, 0], 0.045); helmet(h, [0.16, 0.2, 0.3], S.cap);
    const t = new Kit(glow, SP); deckGun(t, { w: 0.56, H: 0.19, seed: 18 }); t.add(box(0.22, 0.1, 0.27, { c: 0.014 }), S.gun, { p: [-0.05, 0.36, 0], ao: false }); knot(t, [-0.05, 0.463, 0], 0.85); for (const i of [-1, 0, 1]) t.group([-0.02, 0.43, i * 0.075], [0, -i * 0.26, 0], () => { const L = i ? 0.56 : 0.64; t.add(latheX([[0.04, 0.046], [L * 0.52, 0.042], [L * 0.54, 0.03], [L - 0.07, 0.03], [L - 0.06, 0.054], [L, 0.06], [L, 0.036], [L - 0.04, 0]], 8), S.gun, { ao: false }); t.light(latheX([[L * 0.62, 0.03], [L * 0.63, 0.044], [L * 0.68, 0.044], [L * 0.69, 0.03]], 7), { g: 1.2 }); });
    t.sides(s => { t.add(ball(0.052, 7, 5), S.coat, { p: [-0.13, 0.37, s * 0.19], ao: false }); helmet(t, [-0.125, 0.415, s * 0.19], S.cap, 0.95); });
    return { hull: h, turret: t, tracks: TTR, muzzle: [0.64, 0.44, 0], anim(c) { sway()(c); c.inner.scale.setScalar(1 + c.tele * 0.04 * (1 + sin(c.t * 30) * 0.3)); } };
  },
  f(glow) { // Bulwark: the stem plates of a sunk ship, still studded and still red below
    const tr = { L: 0.72, H: 0.18, w: 0.14, z: 0.265 }, h = new Kit(glow, SP), y = tideHull(h, { ...tr, wheels: 4 }, { L: 0.68, W: 0.46, seed: 23, ports: 2 }); h.sides(s => { h.add(sweep([[0, y + 0.02, s * 0.13], [0.24, 0.31, s * 0.16], [0.42, 0.33, s * 0.17]], 0.024, 0.022, { seg: 5, steps: 3 }), C.rust, { ao: false }); h.add(box(0.1, 0.18, 0.05, { c: 0.02 }), S.dark, { p: [cos(0.62) * 0.4, 0.1, s * sin(0.62) * 0.4], r: [0, -s * 0.62, 0] }); }); winch(h, [-0.28, y + 0.055, 0], 0.22, 0.045); barnacles(h, -0.12, y, 0.14, 5, 0.1, 4);
    const t = new Kit(glow, SP); tideTurret(t, { r: 0.17, x: -0.07, H: 0.2, seed: 25 }); tide(t, box(0.16, 0.13, 0.13, { c: 0.012 }), { p: [0.06, 0.46, 0] }, { seed: 2 }); gun(t, [[0.13, 0.052], [0.3, 0.046], [0.31, 0.06], [0.4, 0.06], [0.4, 0.038], [0.36, 0]], S.gun, 0.55); bore(t, 0.4, 0.038, 0.55); t.light(ring(0.028, 0.011, 8, 4), { p: [0.05, 0.595, 0], c: 0xb9dcff, g: 1.1 });
    const extra = plates(glow, { paint: SP, band: C.rust, panel(q, g, a, i, H, whole) { tide(q, g, { p: [0, 0.03, 0], r: [0, -a, 0] }, { seed: 3 + i * 1.7, size: 0.17, line: 0.2, c: i % 2 ? S.sea : S.pale }); q.group([0, 0, 0], [0, -a, 0], () => { q.rivets([-0.045, 0, 0.045].map(z => [0.478, H + 0.03, z]), S.cream, 0.013); if (whole && i % 2) porthole(q, [0.53, 0.42, 0], 0.03, [0, 0, -PI / 2], 0.6); if (whole && i % 3 === 0) kelp(q, [[0.47, 0.5, 0.03], [0.55, 0.47, 0.04], [0.56, 0.3, 0.02], [0.56, 0.16, 0.05]], 0.028); if (i % 2 === 0) for (let j = 0; j < 3; j++) q.add(new THREE.ConeGeometry(0.018, 0.018, 5, 1, true), S.shell, { p: [0.532, 0.1 + j * 0.03, (hash(i + j) - 0.5) * 0.08], r: [0, 0, -PI / 2], ao: false }); }); } });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.42, 0.55, 0], extra, wreck: 'plate1', anim: plateAnim };
  },
  g(glow) { // Augur: a harbour light on a caisson, its great lens turned on the living
    const h = new Kit(glow, SP);
    tide(h, lathe([[0.4, 0], [0.4, 0.1], [0.37, 0.12], [0.2, 0.14], [0.17, 0.27], [0, 0.27]], 12), {}, { seed: 27, line: 0.085 }); h.add(ring(0.4, 0.022, 16, 4), C.rust, { p: [0, 0.11, 0], ao: false }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 3, P = (r, y, w = 0) => [cos(a + w) * r, y, sin(a + w) * r]; h.add(cyl(0.062, 0.058, 0.2, 8), C.wood, { p: P(0.45, 0), ao: false }); h.add(cyl(0.066, 0.066, 0.022, 8), C.rust, { p: P(0.45, 0.13), ao: false }); chain(h, P(0.45, 0.15), P(0.45, 0.15, TAU / 3), 8, C.rustPale); kelp(h, [P(0.34, 0.14, 0.5), P(0.42, 0.13, 0.52), P(0.47, 0.05, 0.56), P(0.58, 0.012, 0.5)], 0.034, S.weed); h.light(ball(0.022, 5, 4), { p: P(0.45, 0.215), g: 0.9 }); } barnacles(h, 0.2, 0.13, 0.2, 7, 0.16, 3); buoy(h, [-0.27, 0.15, 0.02], 0.065, [0, 0, 0.15]);
    const t = new Kit(glow, SP), lens = mixHex(glow, 0x04180c, 0.85); tide(t, prism(ngon(0.225, 9, 0), 0.15, { c: 0.014, tx: 0.96, tz: 0.96 }), { p: [0, 0.27, 0] }, { seed: 29 }); t.group([0, 0.42, 0], [0, 0, -0.26], () => { t.add(ring(0.2, 0.034, 18, 5), C.brass, { p: [0, 0.03, 0], ao: false }); t.light(dome(0.18, 14, 4), { p: [0, 0.03, 0], s: [1, 0.55, 1], c: lens, tip: mixHex(glow, 0x0a3a1c, 0.4), g: 0.5 }); for (const [r, q] of [[0.14, 0.082], [0.085, 0.118]]) t.light(ring(r, 0.009, 14, 3), { p: [0, q, 0], g: 1.2 }); t.add(ball(0.035, 7, 4), C.soot, { p: [0, 0.13, 0], ao: false }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; t.add(box(0.05, 0.03, 0.03, { c: 0.006 }), C.brass, { p: [cos(a) * 0.215, 0.04, sin(a) * 0.215], r: [0, -a, 0], ao: false }); } });
    gun(t, [[0.2, 0.052], [0.36, 0.046], [0.37, 0.03], [0.8, 0.025], [0.81, 0.046], [0.88, 0.05], [0.88, 0.03], [0.82, 0]], S.gun, 0.38); bore(t, 0.881, 0.03, 0.38); t.light(latheX([[0.48, 0.029], [0.485, 0.042], [0.51, 0.042], [0.515, 0.029]], 7), { p: [0, 0.38, 0] }); 
    return { hull: h, turret: t, muzzle: [0.89, 0.42, 0], anim(c) { c.inner.rotation.z = sin(c.t * 0.8 + c.seed) * 0.012 - c.tele * 0.03; } };
  },
  h(glow) { // Shade: a skiff creeping under its own torn sail
    const tr = { L: 0.72, H: 0.15, w: 0.1, z: 0.2 }, h = new Kit(glow, SP), y = tideHull(h, { ...tr, wheels: 3 }, { L: 0.74, W: 0.32, y: 0.12, H: 0.09, seed: 31, ports: 0, deck: false }); h.add(veil(24, 0.39, 0.09, 0.32, 0.1, 6, 1.3), 0x262e3c, { tip: 0x49536a, ao: false });
    const s = new Kit(glow, [0x3c4458, 0x59607a]); s.add(veil(28, 0.42, 0.06, 0.37, 0.14, 5, 1.42), 0x3c4458, { tip: 0x9a9cba, ao: false }); s.add(veil(20, 0.29, 0.2, 0.41, 0.1, 3, 1.3), 0x59607a, { tip: 0xc4c0de, ao: false }); for (const z of [-0.2, 0.2]) s.add(sweep([[-0.5, 0.12, z * 1.2], [-0.2, 0.33, z], [0.1, 0.34, z * 0.8], [0.34, 0.14, z]], 0.01, 0.01, { seg: 3, steps: 7 }), S.net, { ao: false }); for (let i = 0; i < 5; i++) s.add(ball(0.026, 6, 4), 0xa06a3a, { p: [-0.42 + i * 0.18, 0.16 + 0.12 * sin(i / 4 * PI), 0.27], ao: false });
    const t = new Kit(glow, [0x77789a]); painted(t, prism(ngon(0.18, 6, 0, 1.25), 0.15, { c: 0.03, tx: 0.62, tz: 0.62, dx: -0.03 }), 0x77789a, { p: [0, 0.35, 0] }, (x, yy, z, ny, q) => toward(q, 0x343b4c, step(0.5, 0.64, n3(x * 9, yy * 9, z * 9)))); t.add(box(0.05, 0.075, 0.18, { c: 0.01 }), C.bore, { p: [0.17, 0.38, 0], ao: false }); t.sides(q => t.light(cyl(0.028, 0.028, 0.01, 8), { p: [0.195, 0.418, q * 0.048], r: [0, 0, -PI / 2 + 0.5], g: 1.8 })); t.add(ring(0.17, 0.012, 10, 3), S.net, { p: [0, 0.39, 0], s: [1.2, 1, 1], ao: false });
    gun(t, [[0.17, 0.04], [0.36, 0.034], [0.37, 0.05], [0.42, 0.05], [0.43, 0.03], [0.6, 0.028], [0.6, 0]], S.gun, 0.44, 8); bore(t, 0.601, 0.022, 0.44); kelp(t, [[-0.05, 0.5, 0.06], [-0.15, 0.46, 0.12], [-0.2, 0.36, 0.18]], 0.026, S.weed);
    return { hull: h, turret: t, tracks: tr, muzzle: [0.61, 0.45, 0], extra: { veil: { kit: s, cloth: true } }, anim: veilAnim };
  },
  i(glow) { // Ossuary: a spawning tender under crab-pot cages
    const tr = { L: 0.76, H: 0.17, w: 0.14, z: 0.27 }, h = new Kit(glow, SP); trackFrame(h, { ...tr, c: S.dark, hub: C.rustPale }); tide(h, prism(ngon(0.42, 14), 0.1, { c: 0.016, tx: 1.02, tz: 1.02 }), { p: [0, 0.135, 0] }, { seed: 37 }); h.add(cyl(0.37, 0.37, 0.01, 14), 0x3a3226, { p: [0, 0.23, 0], ao: false }); h.rivets(Array.from({ length: 14 }, (_, i) => [cos(i / 14 * TAU) * 0.4, 0.236, sin(i / 14 * TAU) * 0.4]), S.cream, 0.015); h.add(prism([[0.38, -0.12], [0.55, 0], [0.38, 0.12]], 0.09, { c: 0.012 }), S.red, { p: [0, 0.13, 0], ao: false }); winch(h, [-0.46, 0.21, 0], 0.24, 0.04);
    const pods = new Kit(glow); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, x = cos(a) * 0.27, z = sin(a) * 0.27; pods.light(ball(0.092, 9, 6), { p: [x, 0.31, z], s: [1, 1.05, 1], c: 0x2a0616, tip: mixHex(glow, 0x5a0a34, 0.3), g: 0.55 }); pods.light(ball(0.036, 6, 4), { p: [x, 0.39, z], c: mixHex(glow, 0xffffff, 0.4), g: 1.2 }); }
    const cage = side => { const k = new Kit(glow, SP), Q = (a, r, y) => [cos(a) * r, y - 0.24, sin(a) * r - side * 0.4]; for (let i = 0; i < 7; i++) { const a = side * (0.1 + i / 6 * (PI - 0.2)); k.add(sweep([Q(a, 0.42, 0.22), Q(a, 0.445, 0.33), Q(a, 0.36, 0.45), Q(a, 0.19, 0.49)], 0.02, 0.016, { steps: 5, seg: 4 }), i % 3 ? C.rust : S.pale, { ao: false }); } for (const [r, y] of [[0.445, 0.33], [0.36, 0.45]]) k.add(sweep(Array.from({ length: 7 }, (_, i) => Q(side * (0.1 + i / 6 * (PI - 0.2)), r, y)), 0.014, 0.014, { steps: 10, seg: 4 }), S.net, { ao: false }); kelp(k, [Q(side * 1.9, 0.38, 0.45), Q(side * 2.0, 0.46, 0.33), Q(side * 1.95, 0.47, 0.18)], 0.03, S.weed); return k; };
    const t = new Kit(glow, SP); tideTurret(t, { r: 0.14, n: 8, y: 0.42, H: 0.11, man: null, mark: false, sx: 1 }); hatch(t, [-0.03, 0.533, 0], 0.058, S.sea, { man: [S.coat, S.cap] }); gun(t, [[0.12, 0.044], [0.28, 0.04], [0.46, 0.034], [0.47, 0.052], [0.56, 0.055], [0.56, 0.036], [0.5, 0]], S.gun, 0.47); bore(t, 0.56, 0.036, 0.47); t.light(box(0.018, 0.02, 0.09, { c: 0 }), { p: [0.13, 0.49, 0], g: 1.2 });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.58, 0.46, 0], extra: { pods: { kit: pods }, ribL: { kit: cage(1), p: HINGE }, ribR: { kit: cage(-1), p: [0, 0.24, -0.4] } }, anim: podAnim };
  },
  j(glow) { // Mite: a contact mine that learned to roll
    const h = new Kit(glow, SP); tide(h, new THREE.IcosahedronGeometry(0.155, 2), { p: [0, 0.19, 0] }, { c: S.dark, seed: 41, size: 0.2 }); h.add(ring(0.156, 0.014, 14, 4), C.rust, { p: [0, 0.19, 0], ao: false });
    for (const [a, e] of [[0, 0.55], [PI, 0.55], [PI / 2, 0.75], [-PI / 2, 0.75], [0.8, 0], [-0.8, 0], [PI - 0.8, 0], [PI + 0.8, 0]]) h.group([0, 0.19, 0], [0, -a, e], () => { h.add(cyl(0.022, 0.016, 0.06, 5), S.pale, { p: [0.15, 0, 0], r: [0, 0, -PI / 2], ao: false }); h.light(ball(0.02, 5, 4), { p: [0.215, 0, 0], g: 1.5 }); });
    h.light(cyl(0.052, 0.046, 0.02, 9), { p: [0, 0.338, 0], g: 1.4 }); h.light(ring(0.095, 0.01, 12, 3), { p: [0, 0.313, 0], g: 1.2 }); barnacles(h, -0.06, 0.31, 0.07, 3, 0.06);
    const w = new Kit(glow, SP), r = 0.12; w.sides(s => { w.add(cyl(r, r, 0.045, 10), C.rust, { p: [0, 0, s * 0.19 - 0.022], r: [PI / 2, 0, 0], ao: false }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; w.add(box(0.05, 0.03, 0.06, { c: 0 }), C.ironPale, { p: [cos(a) * r, sin(a) * r, s * 0.19], r: [0, 0, a], ao: false }); } });
    return { hull: h, turret: new Kit(glow), muzzle: [0.28, 0.25, 0], extra: { wheels: { kit: w, p: [0, r + 0.015, 0] } }, anim(c) { c.x.wheels.rotation.z -= c.v * c.dt / r; c.body.position.y = abs(sin(c.dist * 11)) * 0.02; c.body.rotation.x = sin(c.dist * 9) * 0.05; c.body.scale.setScalar(1 + c.tele * 0.18 * (0.6 + 0.4 * sin(c.t * 40))); } };
  },
  k(glow) { // Howitzer: a bomb ketch, one mortar and a deck full of shells
    const h = new Kit(glow, SP), tr = { L: 0.84, H: 0.16, w: 0.13, z: 0.295 }, y = tideHull(h, tr, { L: 0.88, W: 0.52, y: 0.14, H: 0.09, seed: 43 }); for (let i = 0; i < 4; i++) bigShell(h, [-0.37, y + 0.085, -0.135 + i * 0.09], i % 2 ? S.red : C.brass, 0.17, 0.038, true); h.sides(s => { h.add(cyl(0.02, 0.02, 0.09, 6), C.ironDark, { p: [0.34, y, s * 0.09], ao: false }); h.add(cyl(0.032, 0.032, 0.014, 7), C.ironDark, { p: [0.34, y + 0.08, s * 0.09], ao: false }); h.group([-0.36, 0.17, s * 0.26], [0, s * 0.4, 0.4], () => { h.add(box(0.22, 0.04, 0.05, { c: 0.01 }), C.rust, { p: [-0.08, 0, 0], ao: false }); h.add(box(0.026, 0.13, 0.14, { c: 0.008 }), S.dark, { p: [-0.19, -0.07, 0], ao: false }); }); }); anchor(h, [0.12, 0.185, 0.3], 0.8, 0); buoy(h, [0.1, 0.205, -0.3], 0.055); 
    const t = new Kit(glow, SP); t.add(cyl(0.235, 0.215, 0.045, 14), S.dark, { p: [0, y, 0], ao: false }); t.add(ring(0.225, 0.014, 16, 3), C.brass, { p: [0, y + 0.03, 0], ao: false }); t.sides(s => { tide(t, prism([[-0.17, -0.02], [0.15, -0.02], [0.15, 0.02], [-0.17, 0.02]], 0.22, { c: 0.01, tx: 0.42 }), { p: [0.01, y + 0.03, s * 0.165] }, { seed: 47 + s }); t.add(cyl(0.04, 0.04, 0.03, 8), C.brass, { p: [0.02, 0.4, s * 0.18 - 0.015 + s * 0.012], r: [PI / 2, 0, 0], ao: false }); t.light(cyl(0.02, 0.02, 0.012, 6), { p: [0.01, y + 0.248, s * 0.165], g: 1.2 }); }); mortar(t, S.gun, S.red); knot(t, [-0.155, y + 0.05, 0], 0.6); t.add(ball(0.05, 7, 5), S.coat, { p: [-0.16, 0.31, 0.15], ao: false }); helmet(t, [-0.155, 0.355, 0.15], S.cap, 0.95);
    return { hull: h, turret: t, tracks: tr, muzzle: MORTAR, recoil: 0.04, anim(c) { c.body.position.y = -c.tele * 0.012; c.body.rotation.z = c.tele * 0.03; } };
  },
  l(glow) { // Stoker: an oiler. Two tanks of bunker fuel and a fire monitor on the foredeck
    const h = new Kit(glow, SP), y = tideHull(h, TTR, { seed: 51, W: 0.5 }); h.sides(s => { tide(h, latheX([[-0.21, 0], [-0.2, 0.06], [-0.16, 0.094], [0.13, 0.094], [0.17, 0.06], [0.18, 0]], 11), { p: [-0.24, y + 0.085, s * 0.11] }, { c: S.red, seed: 52 + s }); h.light(cyl(0.024, 0.024, 0.014, 7), { p: [-0.16, y + 0.176, s * 0.11], g: 1.2 }); for (const x of [-0.36, -0.2]) h.add(latheX([[x, 0.095], [x + 0.005, 0.106], [x + 0.028, 0.106], [x + 0.033, 0.095]], 11), S.cream, { p: [0, y + 0.085, s * 0.11], ao: false }); lampAt(h, [0.34, y + 0.03, s * 0.07], 0.022); }); h.add(cyl(0.022, 0.022, 0.24, 6), C.copper, { p: [-0.3, y + 0.16, -0.12], r: [PI / 2, 0, 0], ao: false }); cowl(h, [-0.03, 0.18, -0.3], 0.8, 0.4); roll(h, [0.02, 0.23, 0.31], 0.2, 0.036, 0x6f6a4c, PI / 2);
    const t = new Kit(glow, SP); tideTurret(t, { r: 0.145, x: 0.13, H: 0.14, seed: 53, mark: false }); knot(t, [0.16, 0.418, -0.06], 0.5); t.add(sweep([[-0.05, 0.38, -0.1], [0.08, 0.5, -0.19], [0.27, 0.45, -0.12], [0.37, 0.41, -0.02]], 0.02, 0.018, { steps: 7 }), 0x8f4a2a, { ao: false });
    gun(t, [[0.24, 0.06], [0.3, 0.05], [0.42, 0.036], [0.43, 0.06], [0.48, 0.06], [0.49, 0.036], [0.56, 0.08], [0.62, 0.088], [0.62, 0.066], [0.54, 0.03]], C.brass, 0.39, 10); t.light(latheX([[0.565, 0.062], [0.566, 0]], 9), { p: [0, 0.39, 0], g: 1.1, c: 0xff6a18 }); t.light(ball(0.03, 6, 4), { p: [0.615, 0.39, 0], c: 0xffc070, g: 1.5 }); t.add(new THREE.TorusGeometry(0.05, 0.01, 4, 10), S.red, { p: [0.36, 0.47, 0], r: [PI / 2, 0, 0], ao: false });
    return { hull: h, turret: t, tracks: TTR, muzzle: [0.64, 0.4, 0], recoil: 0.02, anim(c) { sway()(c); c.inner.position.y = c.tele * sin(c.t * 43) * 0.004; } };
  },
  m(glow) { // Brander: a dead lighter packed with powder. Nobody aboard: a lashed wheel, a harbour lantern, rope wards, and a charge on a spar
    const tr = { L: 0.82, H: 0.15, w: 0.11, z: 0.225 }, h = new Kit(glow, SP), y = tideHull(h, tr, { L: 0.98, W: 0.4, y: 0.13, H: 0.1, bow: 0.02, seed: 61, ports: 0 }), R = 0xc4ad78, no = { ao: false };
    const cask = (p, r, H, c, rot = [0, 0, 0]) => h.group(p, rot, () => { h.add(lathe([[0, 0], [r * 0.82, 0], [r, H * 0.35], [r, H * 0.65], [r * 0.82, H], [r * 0.74, H * 0.96], [0, H * 0.96]], 9), c, no); for (const v of [0.17, 0.83]) h.add(cyl(r * 0.92 + 0.007, r * 0.92 + 0.007, 0.016, 9), C.rust, { p: [0, H * v - 0.008, 0], ao: false }); h.add(cyl(0.018, 0.016, 0.012, 6), C.soot, { p: [0, H * 0.96, 0], ao: false }); });
    for (const [x, z, c] of [[0.12, 0.082, 0x74512c], [0.12, -0.082, 0x5d4024], [-0.045, 0.088, 0x5d4024], [-0.045, -0.088, 0x74512c]]) cask([x, y, z], 0.076, 0.165, c); cask([0.04, y + 0.16, 0], 0.076, 0.165, 0x845c32); cask([0.27, y + 0.062, -0.075], 0.058, 0.15, 0x74512c, [PI / 2, 0, 0]);
    for (const l of [[[-0.12, y + 0.17, 0.09], [-0.03, y + 0.2, 0.05], [0.04, y + 0.34, 0], [0.13, y + 0.2, -0.05], [0.2, y + 0.12, -0.09]], [[0.04, y + 0.335, 0], [0.16, y + 0.2, 0.06], [0.24, y + 0.1, 0.05], [0.4, y + 0.03, 0]]]) h.add(sweep(l, 0.011, 0.011, { seg: 4, steps: 8 }), 0xb09a68, no); // the fuse runs from cask to cask
    h.sides(s => { h.add(sweep([[-0.14, y, s * 0.17], [0.03, y + 0.2, s * 0.12], [0.2, y, s * 0.16]], 0.012, 0.012, { seg: 4, steps: 6 }), S.net, no); h.add(sweep([[-0.41, y + 0.17, s * 0.05], [-0.36, y + 0.1, s * 0.12], [-0.3, y + 0.01, s * 0.17]], 0.009, 0.009, { seg: 4, steps: 4 }), R, no); });
    h.add(prism([[0.36, -0.08], [0.56, -0.012], [0.56, 0.012], [0.36, 0.08]], 0.09, { c: 0.012, tx: 1.03 }), S.dark, { p: [0, y - 0.07, 0], ao: false }); knot(h, [0.33, y + 0.013, 0.05], 0.55); // the ram
    h.group([-0.4, y + 0.115, 0], [0, 0, 0.35], () => { h.add(new THREE.TorusGeometry(0.075, 0.011, 4, 12), C.wood, { r: [0, PI / 2, 0], ao: false }); for (let i = 0; i < 4; i++) h.add(cyl(0.007, 0.007, 0.19, 4).translate(0, -0.095, 0), C.wood, { r: [i * PI / 4, 0, 0], ao: false }); h.add(ring(0.02, 0.012, 7, 4), R, { p: [0.012, 0.06, 0.03], r: [0.4, 0, 0.5], ao: false }); }); h.add(cyl(0.02, 0.016, 0.12, 6), C.ironDark, { p: [-0.37, y, 0], ao: false }); // the wheel, tied straight ahead
    const T = y + 0.44, lamp = [-0.105, T - 0.12, 0]; h.add(cyl(0.02, 0.014, 0.45, 6), C.wood, { p: [-0.23, y, 0], ao: false }); h.add(box(0.17, 0.016, 0.02, { c: 0 }), C.wood, { p: [-0.17, T, 0], ao: false });
    h.group(lamp, [0, 0, 0], () => { h.add(cyl(0.06, 0.06, 0.018, 6), C.brass, { p: [0, -0.075, 0], ao: false }); h.add(cyl(0.078, 0.02, 0.05, 6), C.verdigris, { p: [0, 0.066, 0], ao: false }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; h.add(box(0.008, 0.13, 0.008, { c: 0 }), C.brass, { p: [cos(a) * 0.056, 0, sin(a) * 0.056], ao: false }); } });
    barnacles(h, -0.3, y, -0.13, 5, 0.08, 4); kelp(h, [[-0.34, y + 0.01, 0.12], [-0.4, y, 0.2], [-0.42, 0.13, 0.24], [-0.4, 0.03, 0.27]], 0.03);
    const glass = new Kit(glow); glass.light(lathe([[0, -0.06], [0.036, -0.058], [0.05, 0], [0.036, 0.055], [0, 0.058]], 8), { c: mixHex(glow, 0xffd890, 0.55), g: 1.5 });
    const wards = new Kit(glow, SP); wards.sides(s => { // blank folded strips on a thick rope: a ward against what the sea sends back
      wards.add(sweep([[-0.23, T, 0], [-0.05, T - 0.2, s * 0.17], [0.16, y + 0.13, s * 0.19], [0.4, y + 0.05, s * 0.07]], 0.017, 0.013, { seg: 5, steps: 10 }), R, no);
      for (const p of [[-0.12, T - 0.13, 0.115], [0.03, T - 0.26, 0.182], [0.2, y + 0.115, 0.175]]) wards.group([p[0], p[1], p[2] * s], [s * 0.2, 0, 0], () => { for (let q = 0; q < 3; q++) wards.add(box(0.036, 0.042, 0.007, { c: 0 }), S.cream, { p: [q % 2 ? -0.012 : 0.014, -0.05 - q * 0.036, 0], r: [0, 0, q % 2 ? 0.35 : -0.35], ao: false }); }); });
    const spar = new Kit(glow, SP); spar.add(latheX([[-0.06, 0.022], [0.4, 0.016], [0.4, 0]], 7), C.wood, no); for (const x of [0.02, 0.2]) spar.add(latheX([[x, 0.02], [x + 0.004, 0.03], [x + 0.03, 0.03], [x + 0.034, 0.02]], 7), C.rust, no);
    spar.add(latheX([[0.34, 0], [0.34, 0.05], [0.36, 0.066], [0.46, 0.066], [0.485, 0.045], [0.5, 0]], 10), S.dark, no); spar.light(latheX([[0.392, 0.067], [0.395, 0.073], [0.423, 0.073], [0.426, 0.067]], 10), { g: 1.3 }); for (const [u, v] of [[0, 0.03], [0.03, -0.022], [-0.03, -0.022]]) spar.add(cyl(0.011, 0.007, 0.05, 5), C.ironPale, { p: [0.485, v, u], r: [0, 0, -PI / 2], ao: false });
    return { hull: h, turret: new Kit(glow), tracks: tr, muzzle: [0.84, 0.22, 0], extra: { glass: { kit: glass, p: lamp, noShadow: true }, wards: { kit: wards }, spar: { kit: spar, p: [0.4, y + 0.03, 0] } },
      anim(c) { // the spar drops and the lantern flares as it winds up; the bow lifts in the run; stranded, it shivers with its nose down
        const X = c.x, run = X.run = lerp(X.run ?? 0, +(c.st === 2), ease(c.dt, 9)), sunk = X.sunk = lerp(X.sunk ?? 0, +(c.st === 3), ease(c.dt, 8)), k = c.st === 1 ? c.tele : 0, w = X.wards;
        X.spar.rotation.z = lerp(0.72 + 0.03 * sin(c.t * 1.3 + c.seed), 0.02, c.tele) - 0.18 * sunk; X.glass.scale.setScalar(1 + c.tele * (0.55 + 0.35 * sin(c.t * (c.st === 3 ? 34 : 22))));
        w.rotation.x = 0.03 * sin(c.t * 1.9 + c.seed) * (1 - run); w.rotation.z = 0.05 * run * (1 + sin(c.t * 31)); w.scale.y = 1 - 0.1 * run;
        c.body.position.x = k * (0.006 * sin(c.t * 61) - 0.05); c.body.position.y = 0.006 * (k + sunk) * sin(c.t * 73); c.body.rotation.z = 0.075 * run - 0.055 * k - 0.12 * sunk; c.body.rotation.x = 0.02 * sin(c.t * 1.1 + c.seed) + 0.03 * run * sin(c.t * 19); } };
  },
};
export const ARMIES_B = { rime: RIME, tide: TIDE };
