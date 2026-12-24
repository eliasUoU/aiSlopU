// GRAVETREAD shore: what an island harbour and its drowned shrine left behind. Only the biome `tide` uses it; render.js calls it while it builds.
// Everything is invented and nameless: no crests, no writing, no sun. Nothing here stands in a walkable cell; what is flat lies in the painted floor.
import * as THREE from 'three';
import { FLAT, M, PROP, mulM, rng } from './props.js';
import { OUT, PREMUL } from './fx.js';

const { sin, cos, min, max, abs, floor, PI } = Math, col = h => new THREE.Color(h), mix = (a, b, t) => a + (b - a) * t;
export const SHORE = { tile: col(0x4c5666), rib: col(0x767f90), cap: col(0xa0a7ac), plaster: col(0xc9c8b2), stone: col(0x66706c), beam: col(0x3a2c20), red: col(0xc24a2c), redOld: col(0x7c4634), pale: col(0x8d8470), straw: col(0xa8925c), paper: col(0xdcd8c4), glass: col(0x4f9c88), pine: col(0x24402c), bamboo: col(0x8a8a4e) };
const S = SHORE, vary = (r, c, a = .12) => c.clone().multiplyScalar(1 - a + r() * a * 2);
const tri = (g, a, b, c, cl) => { // facing up or outward, whichever way it is wound
  const u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => c[i] - a[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const f = n[1] < 0 ? -1 : 1, l = f / (Math.hypot(...n) || 1); n = n.map(q => q * l);
  const i = g.vert(...a, ...n, cl); g.vert(...b, ...n, cl); g.vert(...c, ...n, cl); f < 0 ? g.i.push(i, i + 2, i + 1) : g.i.push(i, i + 1, i + 2); };
// a round bar without ends: hardly any of them can be seen into
const UP = new THREE.Vector3(0, 1, 0), stick = (g, m, a, b, r, cl, seg = 5, r1 = r) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), q = new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(L)), new THREE.Vector3(1, 1, 1)); g.lathe([[r, 0], [r1, L]], seg, m ? mulM(m, q) : q, cl); };
// a bar with a gable section laid on a slope: two faces, no underside
const ridge = (g, a, b, w, h, cl) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, px = -dz / l * w, pz = dx / l * w; for (const s of [-1, 1]) g.quad([a[0] + px * s, a[1], a[2] + pz * s], [b[0] + px * s, b[1], b[2] + pz * s], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], [px * s, w, pz * s], cl); };

/* Tiled roof over one cell. It closes itself against neighbours that carry no such roof: runs get a ridge, ends and corners get hips. e, t: height of eave and ridge; out: how far the eave stands out. */
export function roof(G, solid, x, y, e, t, { out = 0, lift = 0 } = {}) {
  const g = G.slab, r = G.r, X = x + .5, Z = y + .5, h = .5 + out, c = vary(r, S.tile, .1), n = (a, b) => solid(x + a, y + b), C = [X, t, Z];
  const edge = (a, b) => n(a, b) ? [X + a * .5, t, Z + b * .5] : [X + a * h, e, Z + b * h], corner = (a, b) => { const p = n(a, 0), q = n(0, b); return [X + a * (p ? .5 : h), p && q && n(a, b) ? t : e + (p || q ? 0 : lift), Z + b * (q ? .5 : h)]; };
  let near = 0; for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const E = edge(a, b), q = a ? [[a, 1], [a, -1]] : [[1, b], [-1, b]]; for (const [i, j] of q) tri(g, C, E, corner(i, j), c);
    if (n(a, b)) { near++; ridge(G.det, C, E, .075, .075, S.cap); continue; }
    for (let i = -2; i <= 2; i++) { const s = i * .2, side = i < 0 ? -1 : 1, D = !i || n(a ? 0 : side, a ? side : 0) ? h : h - abs(s) - .02; if (D < .1) continue; const at = d => [X + a * (h - d) + (a ? 0 : s), e + (t - e) * d / h + .002, Z + b * (h - d) + (a ? s : 0)], P = at(-.008), Q = at(D), cl = vary(r, S.rib, .16); if (r() < .06) continue; // here and there a row of tiles has slid off
      ridge(G.det, P, Q, .046, .05, cl); G.det.quad([P[0] + (a ? 0 : -.05), P[1] - .06, P[2] + (a ? -.05 : 0)], [P[0] + (a ? 0 : .05), P[1] - .06, P[2] + (a ? .05 : 0)], [P[0] + (a ? 0 : .035), P[1] + .045, P[2] + (a ? .035 : 0)], [P[0] + (a ? 0 : -.035), P[1] + .045, P[2] + (a ? -.035 : 0)], [a, 0, b], S.cap); } }
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (!n(a, 0) && !n(0, b)) { const q = corner(a, b); q[1] += .02 + lift * .4; ridge(G.det, C, q, .055, .06, S.cap); }
  if (near < 2) { G.det.box(.19, .16, .19, M(X, t + .06, Z), S.tile, .05); G.det.lathe([[.07, 0], [.05, .06], [0, .16]], 6, M(X, t + .12, Z), S.cap); }
}
const lattice = (G, x, z, y0, y1) => { const w = .5, h = y1 - y0, L = Math.hypot(w, h), a = Math.atan2(h, w); for (const s of [0, 1]) for (const k of [-1, 1]) G.det.box(L, .035, .02, M(x + .25 + s * .5, (y0 + y1) / 2, z, 0, 0, k * a), S.plaster); };
/* the yard wall: dry-fitted stone, stained plaster between posts, tiles */
export function yardWall(G, isW, isRoof, x, y, front) {
  const { mas, soft, det, r } = G, st = vary(r, S.stone, .1), wet = col(0x2f4438); mas.sweep(isW, x, y, [[0, 0], [.0, .16], [.05, .46]], [wet, st]); soft.sweep(isW, x, y, [[.05, .46], [.075, .47], [.075, .84]], [st, vary(r, S.plaster, .1)]); det.sweep(isW, x, y, [[.075, .8], [.02, .82], [.0, .89]], S.beam); roof(G, isRoof, x, y, .89, 1.24);
  if (front) { det.box(.07, .4, .05, M(x + .02, .65, y + .945), S.beam); if (r() < .13) paperLantern(G, x + .3 + r() * .4, .8, y + .985, .8, r() < .6); else if (r() < .2) for (let i = 0; i < 3; i++) soft.box(.12 + r() * .2, .1 + r() * .16, .02, M(x + .2 + r() * .6, .52 + r() * .1, y + .93), vary(r, col(0x5c6650), .2), .005); }
}
/* the tall cells: a watch house of one floor, corners turned up */
export function watchHouse(G, isH, x, y, front) {
  const { mas, soft, det, r } = G, st = vary(r, S.stone, .08), wet = col(0x2f4438), slate = vary(r, S.tile, .1).multiplyScalar(.8); mas.sweep(isH, x, y, [[0, 0], [.0, .14], [.08, .55]], [wet, st]); det.sweep(isH, x, y, [[.08, .55], [.03, .56], [.03, .63], [.09, .64]], S.beam); soft.sweep(isH, x, y, [[.09, .64], [.09, .98]], slate); soft.sweep(isH, x, y, [[.09, .98], [.085, .985], [.085, 1.24]], vary(r, S.plaster, .08)); det.sweep(isH, x, y, [[.09, 1.2], [.0, 1.24], [-.03, 1.3]], S.beam);
  roof(G, isH, x, y, 1.3, 1.78, { out: .04, lift: .11 });
  if (front) { lattice(G, x, y + .925, .66, .97); det.box(.46, .17, .03, M(x + .5, 1.1, y + .915), col(0x0a0908)); for (let i = -2; i <= 2; i++) det.box(.035, .19, .04, M(x + .5 + i * .1, 1.1, y + .93), S.beam); }
}

/* A gate of two posts and two beams, whichever way m stands. w: between the posts, h: up to the lower beam. broken: one end of the top beam has gone */
export function gate(G, m, w = 1.2, h = 1.6, { broken = 0, old = 0, k = 1 } = {}) {
  const { det, slab, r } = G, c = vary(r, S.red.clone().lerp(S.pale, old), .08), bk = col(0x4a4a4e), R = .075 * k, at = (...a) => mulM(m, M(...a)), g = k > 2 ? slab : det;
  for (const s of [-1, 1]) { stick(g, m, [s * (w / 2 + .1 * k), 0, 0], [s * w / 2, h + .34 * k, 0], R, c, 8, R * .85); g.lathe([[R * 1.6, 0], [R * 1.5, .16 * k], [R, .2 * k]], 8, at(s * (w / 2 + .1 * k), 0, 0), bk); }
  g.box(w + .5 * k, .11 * k, .08 * k, at(0, h, 0), c, 0, 2); g.box(.09 * k, .26 * k, .06 * k, at(0, h + .16 * k, 0), c, 0, 3);
  const n = 6, L = w + .95 * k, a = broken ? 1 : 0; for (let i = a; i < n; i++) { const u = (i + .5) / n * 2 - 1, up = q => .13 * k * q * q, x0 = (i / n - .5) * L, x1 = ((i + 1) / n - .5) * L, t = Math.atan2(up((i + 1) / n * 2 - 1) - up(i / n * 2 - 1), x1 - x0); g.box((x1 - x0) * 1.04, .09 * k, .12 * k, at((x0 + x1) / 2, h + .36 * k + up(u), 0, 0, 0, t), c, 0, 4); g.box((x1 - x0) * 1.06, .06 * k, .2 * k, at((x0 + x1) / 2, h + .435 * k + up(u) * 1.08, 0, 0, 0, t), bk.clone().lerp(S.pale, .35), 0, 5); }
}
export function paperLantern(G, x, y, z, s = 1, lit = true, red = false) { // hangs from y downward; torn ones are dark
  const { glow, det, soft, r } = G, base = red ? col(0xb8402a) : col(0xe0a860), c = lit ? base.multiplyScalar(red ? .85 : .95) : vary(r, S.paper, .15).multiplyScalar(.6), g = lit ? glow : soft, m = M(x, y - .3 * s, z, (r() - .5) * .16, r() * 3, (r() - .5) * .2), dim = c.clone().multiplyScalar(.62), P = [[.05, 0], [.095, .045], [.108, .11], [.095, .175], [.05, .22]].map(([a, b]) => [a * s, b * s]);
  for (let i = 0; i < 4; i++) if (lit || i !== 2) g.lathe([P[i], P[i + 1]], 8, m, i & 1 ? c : dim.clone().lerp(c, .5)); for (const h of [-.012, .215]) det.lathe([[.055 * s, 0], [.055 * s, .03 * s], [0, .03 * s]], 6, mulM(m, M(0, h * s, 0)), col(0x17120e)); stick(det, null, [x, y - .07 * s, z], [x, y, z], .007, S.beam, 3);
}
export function stoneLantern(G, x, y, z, s = 1, lit = true, lean = 0) {
  const { glow, det, r } = G, slab = det, c = vary(r, col(0x7e8680), .1), m = M(x, y, z, lean, r() * .3, lean * .7, s), L = (p, n = 6, q = c, h = 0) => slab.lathe(p, n, mulM(m, M(0, h, 0)), q, true); L([[.2, 0], [.2, .06], [.13, .1], [.075, .13], [.065, .4], [.09, .43], [.18, .48], [.18, .53], [.11, .54]]);
  for (let i = 0; i < 4; i++) slab.box(.045, .2, .045, mulM(m, M(i & 1 ? .09 : -.09, .63, i & 2 ? .09 : -.09)), c); (lit ? glow : det).box(.15, .17, .15, mulM(m, M(0, .63, 0)), lit ? col(0xffb45a).multiplyScalar(1.15) : col(0x0b0b0a)); L([[.13, .72], [.27, .735], [.25, .77], [.13, .85], [.06, .9], [.045, .94]], 6, c.clone().multiplyScalar(.92)); L([[.05, .93], [.07, .97], [.04, 1.02], [0, 1.08]], 6); slab.box(.2, .03, .14, mulM(m, M(-.06, .845, .02, .1, .4, .3)), S.pine, .012);
}
/* thick straw rope between two points, folded paper hanging from it */
export function sacredRope(G, a, b, sag, R = .055, n = 13) {
  const { det, r } = G, P = t => [mix(a[0], b[0], t), mix(a[1], b[1], t) - sin(t * PI) * sag, mix(a[2], b[2], t)]; let k = 0;
  for (let i = 0; i < n; i++) { const p = P(i / n), q = P((i + 1) / n), w = R * (.62 + .5 * sin((i + .5) / n * PI)); for (const s of [-1, 1]) stick(det, null, [p[0], p[1] + s * w * .5, p[2]], [q[0], q[1] - s * w * .5, q[2] + (s > 0 ? w * .5 : 0)], w * .72, vary(r, S.straw, .14), 5); }
  for (let i = 2; i < n - 1; i += 3) { if (r() < .16) continue; const p = P((i + .5) / n); let x = p[0], y = p[1] - R * .6, z = p[2] + .05; const s = k++ & 1 ? -1 : 1, c = vary(r, S.paper, .08); for (let j = 0; j < 4; j++) { const d = s * (j & 1 ? -1 : 1) * .04, w = .05; det.quad([x - w, y, z], [x + w, y, z], [x + w + d, y - .1, z + .025], [x - w + d, y - .1, z + .025], [0, .3, 1], j & 1 ? c.clone().multiplyScalar(.72) : c); x += d * .5; y -= .09; z += .02; } }
}
export function pine(G, x, y, z, s = 1, dir = 1) { // bent by one wind all its life
  const { det, r } = G, bk = col(0x3a2a20); let p = [x, y, z]; const pts = [p]; for (let i = 0; i < 5; i++) { const q = [p[0] + dir * (.08 + i * .05) * s + (r() - .5) * .16 * s, p[1] + (.3 - i * .03) * s, p[2] + (r() - .4) * .16 * s]; stick(det, null, p, q, (.075 - i * .012) * s, bk, 6, (.063 - i * .012) * s); pts.push(p = q); }
  const pad = (a, b, c, R) => { const g = vary(r, S.pine, .2), m = M(a, b, c, (r() - .5) * .2, r() * 3, (r() - .5) * .24); det.lathe([[R, 0], [R * .72, .09 * s], [0, .14 * s]], 7, m, g); }; for (let i = 2; i < 6; i++) { const [a, b, c] = pts[i], o = i < 5 ? 1 : 0; for (const q of o ? [-1, 1] : [0]) { const d = q * (.24 + r() * .14) * s; if (q) stick(det, null, [a, b - .05, c], [a + dir * .1 + d * .4, b, c + d], .02 * s, bk, 4); pad(a + dir * .1 + d * .5, b + .03, c + d, (.3 - i * .025) * s); } }
}
export function fence(G, x0, z0, x1, z1, y, h) { // bamboo, lashed, half of it down
  const { det, r } = G, L = Math.hypot(x1 - x0, z1 - z0), n = floor(L / .15); for (let i = 0; i <= n; i++) { if (r() < .16) continue; const t = i / n, a = mix(x0, x1, t), b = mix(z0, z1, t), k = h * (.7 + r() * .4), l = (r() - .5) * .16; stick(det, null, [a, y, b], [a + l, y + k, b + l], .035, vary(r, S.bamboo, .22), 5); } for (const q of [.3, .72]) stick(det, null, [x0, y + h * q, z0], [x1, y + h * q + .04, z1], .026, vary(r, S.bamboo, .1).multiplyScalar(.8), 4);
}
export function sampan(G, m, L = 2.6) { // a fishing boat, clinker built, swamped
  const { det, r } = G, w = .42, N = 6, P = (i, s, k) => { const t = i / N * 2 - 1, q = Math.pow(abs(t), 2.6); return [t * L / 2 * (1 + k * .05), .1 + k * .34 + q * .28 * k, s * w * (1 - q * .82) * (.62 + .38 * k)]; }, old = det.m; det.m = m; for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const c = vary(r, col(0x6e5a40), .16); for (let i = 0; i < N; i++) { const a = P(i, s, k / 2), b = P(i + 1, s, k / 2), d = P(i + 1, s, (k + 1) / 2), e = P(i, s, (k + 1) / 2); det.quad(a, b, d, e, [0, -.2, s], c); det.quad(a, b, d, e, [0, .2, -s], c.clone().multiplyScalar(.6)); } } for (let i = 0; i < N; i++) det.quad(P(i, -1, 0), P(i + 1, -1, 0), P(i + 1, 1, 0), P(i, 1, 0), [0, 1, 0], col(0x2c2a22)); det.m = old; for (let i = 1; i < N; i += 1.5) det.box(.09, .035, w * 1.7, mulM(m, M((i / N - .5) * L, .36, 0)), vary(r, S.pale, .2), 0, i); stick(det, m, [-L * .3, .42, -.5], [L * .5, .5, .55], .022, S.pale, 5);
}
export function pagoda(G, m, tiers = 3) { // far off, its crown fallen in
  const { det, r } = G, slab = det, soft = det, iron = det; let y = 0; for (let i = 0; i < tiers; i++) { const w = 1.5 - i * .28, h = 1.25 - i * .1; soft.box(w * 1.5, h, w * 1.5, mulM(m, M(0, y + h / 2, 0)), S.redOld); y += h; if (i < tiers - 1 || r() < 2) slab.lathe([[w * 1.72, .1], [w * 1.35, .22], [w * .7, .55]], 4, mulM(m, M(0, y, 0, 0, PI / 4, 0)), S.tile, true); for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; stick(iron, mulM(m, M(0, y, 0)), [cos(a) * w * .8, .5, sin(a) * w * .8], [cos(a) * w * 1.78, .22, sin(a) * w * 1.78], .07, S.cap, 4); } y += .42; } stick(iron, mulM(m, M(0, y, 0)), [0, 0, 0], [.5, 1.7, .1], .06, S.beam, 5);
}
/* what drifts in the basins */
export function basin(G, x, y, lvl) {
  const { soft, det, glow, r } = G, q = r(); if (q < .1) { const a = x + .35 + r() * .3, b = y + .35 + r() * .3, m = M(a, lvl, b, (r() - .5) * .1, r() * 3, (r() - .5) * .16); det.box(.27, .04, .27, mulM(m, M(0, .02, 0)), S.beam); glow.box(.16, .19, .16, mulM(m, M(0, .13, 0)), col(0xc09868).multiplyScalar(.5)); for (const i of [-1, 1]) for (const k of [-1, 1]) det.box(.024, .22, .024, mulM(m, M(i * .085, .13, k * .085)), S.beam); return; }
  if (q < .46) for (let i = 0; i < 3; i++) { const R = .1 + r() * .1, c = vary(r, col(0x3d6a45), .25), a = x + .22 + r() * .56, b = y + .22 + r() * .56, o = r() * 6, h = lvl + .012 + i * .004; for (let k = 0; k < 6; k++) tri(soft, [a, h, b], [a + cos(o + k * .94) * R, h, b + sin(o + k * .94) * R], [a + cos(o + k * .94 + .94) * R, h, b + sin(o + k * .94 + .94) * R], c); if (!i && r() < .4) soft.lathe([[.012, 0], [.05, .05], [.0, .07]], 6, M(a, h, b), col(0xc8a8a4)); }
}
// a gate that fell into the basin and lies on its back under the brim: x, y = first of 2 x 2 cells
export function drownedGate(G, x, y, lvl) { gate(G, mulM(M(x + 1, lvl - .2, y + 1.72, 0, (G.r() - .5) * .3, 0), M(0, 0, 0, -PI / 2 + .17, 0, 0)), .92, 1.0, { old: .25 + G.r() * .2, k: .82 }); }

/* everything on and behind the quay. part: the border is shared by rooms with four doors */
export function* quay(G, { W, H, part, spots, pools, fc, flame, hung, tiles }) {
  const { r } = G, wallAt = x => !part && '#H'.includes(tiles[floor(max(0, min(W - 1, x)))]);
  for (const s of [-1, 1]) { const x = s < 0 ? -.52 : W + .52; // small gates over the plank way, one after another
    for (const [i, z] of (part ? [4.7, 10.5, 15.2] : [1.9, 6.1, 10.5, 14.9]).entries()) gate(G, M(x + s * .1, 1, z, (r() - .5) * .1, 0, s * -.03 + (r() - .5) * .08), 1.02, 1.02, { old: r() * .35, broken: (i + (s > 0)) % 3 === 1 });
    for (const [i, z] of (part ? [1.2, 6.3, 9.7, 13] : [.7, 5, 9.4, 13.8]).entries()) { const X = x + s * .28; if (i & 1) stoneLantern(G, X - s * .12, 1.02, z, .92, true, (r() - .5) * .12); else stoneLantern(G, X, 1.02, z, .92, i !== 2, .06); pools.push({ x: X, y: 1.035, z, s: 1.1, color: fc, k: .2 }); if (i === 1) spots.push({ x: x - s * .8, y: 1.9, z, color: flame, k: 11, d: 8, w: 2 }); }
    pine(G, x + s * .7, .2, part ? 2 : 3.4, 1.35, -s * .2); for (const [a, b] of part ? [[-.6, 1.6], [10, 12.6]] : [[-.6, 1.7], [7, 9]]) fence(G, x + s * .5, a, x + s * .55, b, .95, .62);
    sampan(G, M(x + s * 1.75, -.86, part ? 3.4 : 4.4, .1, 1.35 + s * .2, s * .16), 2.7); } yield;
  // along the far wall: rope with folded paper where no banner hangs, paper lanterns between
  const free = []; let a = .35; for (const b of [...hung.map(h => h.x), W + .9]) { if (b - 1.25 - a > 1.1) free.push([a, b - 1.25]); a = b + 1.25; }
  for (let [p, q] of free) { q = min(q, W - .35); for (const [u, v] of part && p < 12 && q > 12 ? [[p, 10.7], [13.3, q]] : [[p, q]]) { const n = max(1, Math.round((v - u) / 2.6)), d = (v - u) / n; for (let i = 0; i < n; i++) { const x = u + d * i; if (wallAt(x) || wallAt(x + d) || wallAt(x + d / 2) || d < .9) continue; sacredRope(G, [x + .06, 1.13, .06], [x + d - .06, 1.13, .06], .26, .062, max(7, floor(d * 5))); } for (let i = 0; i <= n; i++) if (!wallAt(u + d * i)) { paperLantern(G, u + d * i, 1.2, .1, 1.05, r() < .72, i & 1); if (i & 1) pools.push({ x: u + d * i, y: .02, z: .5, s: .9, color: fc, k: .16 }); } } } yield;
  for (const x of part ? [1.3, 5.7, 18.3, 22.7] : [1, 8.6, 14.2, 22.8]) stoneLantern(G, x, 1.17, -.55, .8, r() < .8);
  // the great gate in the water behind the wall: seen from the arena it is only a shadow over the boards
  gate(G, M(part ? 12 : 11.0, -1.6, -2.2, 0, .04, .025), 5.4, 5.9, { k: 3.1, old: .1 }); pagoda(G, M(19.5, -.9, -6.4, .05, .3, -.07)); yield;
}

/* a few petals and small red leaves on the wind: one draw */
let leaf = null;
export function petals(uT, low) {
  leaf ||= new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, uniforms: { uT }, vertexShader: `attribute vec4 iS; uniform float uT; varying vec2 vP; varying float vK,vA,vL; void main(){ vP=position.xy; vK=iS.w; float s=.7+.6*fract(iS.w*7.); vec3 B=vec3(34.,5.,24.), q=fract(iS.xyz+vec3(1.5,-.34,.55)*s*uT/B); vA=smoothstep(0.,.06,q.y)*smoothstep(1.,.9,q.y)*smoothstep(0.,.04,q.x)*smoothstep(1.,.96,q.x);
      vec3 p=q*B+vec3(-5.,.05,-4.); p.x+=.4*sin(uT*1.1+iS.w*40.); p.z+=.3*sin(uT*1.6+iS.x*50.); float a=uT*(1.+iS.w)+iS.x*40., b=uT*1.7*s+iS.z*30.; vec3 X=vec3(cos(a),.5*sin(b),sin(a)), Y=vec3(-sin(a)*cos(b),sin(b)*.6,cos(a)*cos(b)); vL=.6+.4*abs(cos(b)); gl_Position=projectionMatrix*viewMatrix*vec4(p+(X*position.x+Y*position.y)*(vK>.72?.075:.058),1.); }`,
    fragmentShader: `varying vec2 vP; varying float vK,vA,vL; void main(){ float r=length(vP), t=atan(vP.y,vP.x), e=vK>.72?.55+.4*abs(cos(t*2.5)):.62+.3*cos(t)*step(0.,vP.x); float a=(1.-smoothstep(e-.12,e,r))*vA*.85; vec3 c=(vK>.72?vec3(.30,.045,.02):vec3(.52,.36,.33))*vL; gl_FragColor=vec4(c*a,a); ${OUT} }` });
  const n = low ? 22 : 44, g = new THREE.InstancedBufferGeometry(), r = rng(31), s = new Float32Array(n * 4).map(() => r()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, leaf); m.frustumCulled = false; m.renderOrder = 7; return m;
}

/* the wave: arcs over arcs, each row covering the feet of the one behind. x, y in radii; returns how near a point is to a line, 0..1 */
const WX = 128, WY = 64; let waveMap = null; // the pattern repeats every 2 x 1
function wave(x, y) { for (let k = floor((y + 1) * 2); k > y * 2 - 2; k--) { const c = k * .5, u = x - (k & 1), dx = u - 2 * Math.round(u / 2), d = Math.hypot(dx, c - y); if (d < 1) { let v = 0; for (const q of [.93, .62, .31]) v = max(v, 1 - abs(d - q) / .085); return v; } } return 0; }
export function wavesAt(x, y) { if (!waveMap) { waveMap = new Float32Array(WX * WY); for (let j = 0; j < WY; j++) for (let i = 0; i < WX; i++) waveMap[j * WX + i] = wave(i / WX * 2, j / WY); } return waveMap[(y * WY & WY - 1) * WX + (x * WX / 2 & WX - 1)]; }
export function drawWaves(g, x0, y0, x1, y1, R, line, fill) { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.lineWidth = R * .1; for (let k = 0; y0 + k * R * .5 < y1 + R; k++) for (let x = x0 + (k & 1 ? 0 : R); x < x1 + R; x += 2 * R) { const y = y0 + k * R * .5 + R * .5; g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = fill; g.fill(); g.strokeStyle = line; for (const q of [.93, .62, .31]) { g.beginPath(); g.arc(x, y, R * q, PI, 2 * PI); g.stroke(); } } g.restore(); }

/* ---- small things: PROP for wall tops and border, FLAT painted into the floor ---- */
Object.assign(PROP, {
  glassfloat(G, m) { const n = 1 + floor(G.r() * 3); for (let i = 0; i < n; i++) { const R = .1 + G.r() * .05, q = mulM(m, M(i * .2 - .15, R, (i & 1) * .17)), p = []; for (let k = 0; k <= 5; k++) { const a = -PI / 2 + PI * k / 5; p.push([cos(a) * R, sin(a) * R]); } G.iron.lathe(p, 8, q, vary(G.r, S.glass, .2)); for (const a of [0, 1.57]) G.det.lathe([[R * 1.04, -.012], [R * 1.06, .012]], 8, mulM(q, M(0, 0, 0, a, .5, 0)), S.straw); } },
  basket(G, m) { G.det.lathe([[.13, 0], [.19, .16], [.21, .17], [.17, .15], [.11, .04], [0, .04]], 8, m, vary(G.r, S.straw, .2)); G.soft.box(.2, .05, .16, mulM(m, M(0, .13, 0, .1, .4, 0)), G.c.cloth, .02); },
  bamboo(G, m) { for (let i = 0; i < 4; i++) stick(G.det, m, [-.4 + G.r() * .1, .04 + (i > 2) * .06, (i % 3 - 1) * .085], [.4 - G.r() * .1, .04 + (i > 2) * .06, (i % 3 - 1) * .085 + .03], .038, vary(G.r, S.bamboo, .2), 5); },
});
const line = (g, p, w) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
Object.assign(FLAT, {
  screen(k, p) { // a sliding screen: thin lattice, most of the paper gone
    const w = .52, h = .88, s = k.r() * 1e6 | 0; k.at(p, (g, e) => { const q = rng(s); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) if (q() < .5) { g.fillStyle = e ? 'rgb(133,0,0)' : `rgba(176,170,146,${.35 + q() * .35})`; g.beginPath(); const x = -h + j * h / 3, y = -w + i * w / 2, a = h / 3, b = w / 2; g.moveTo(x, y); g.lineTo(x + a, y + b * q() * .3); g.lineTo(x + a * (.6 + q() * .4), y + b); g.lineTo(x, y + b * (.6 + q() * .4)); g.fill(); } });
    k.raised(p, g => { for (let j = 0; j <= 6; j++) if (j !== 4) line(g, [[-h + j * h / 3, -w], [-h + j * h / 3, w]], j % 6 ? .028 : .075); for (let i = 0; i <= 4; i++) line(g, [[-h, -w + i * w / 2], [i === 1 ? h * .3 : h, -w + i * w / 2]], i % 4 ? .028 : .075); }, 'rgb(74,54,38)', 20); },
  strips(k, p) { for (let i = 0; i < 3; i++) { const q = { x: p.x + k.R(-.3, .3), y: p.y + k.R(-.3, .3), a: k.r() * 6.3 }; k.raised(q, g => { g.beginPath(); g.moveTo(-.18, -.035); for (const [x, y] of [[-.06, -.035], [-.06, .0], [.06, 0], [.06, .035], [.18, .035], [.18, .1], [0, .1], [0, .065], [-.12, .065], [-.12, .03], [-.18, .03]]) g.lineTo(x, y); g.fill(); }, 'rgb(150,146,126)', 8); } },
  leaves(k, p) { for (let i = 0; i < 12; i++) { const q = { x: p.x + k.R(-.6, .6), y: p.y + k.R(-.5, .5), a: k.r() * 6.3 }, red = i % 4 === 0, z = k.R(.03, .05); k.at(q, (g, e) => { if (e) return; g.fillStyle = red ? 'rgba(112,38,22,.85)' : 'rgba(156,120,112,.7)'; g.beginPath(); if (red) for (let n = 0; n < 10; n++) { const a = n * .628, l = z * (n & 1 ? .5 : 1.5); g.lineTo(cos(a) * l, sin(a) * l); } else g.ellipse(0, 0, z, z * .6, 0, 0, 7); g.fill(); }); } },
  sandal(k, p) { for (const s of [0, 1]) { const q = { x: p.x + s * .2, y: p.y + s * k.R(-.1, .1), a: p.a + k.R(-.6, .6) }; k.raised(q, g => { g.beginPath(); g.ellipse(0, 0, .15, .065, 0, 0, 7); g.fill(); }, 'rgb(118,98,58)', 14); k.at(q, (g, e) => { if (e) return; g.strokeStyle = 'rgba(40,24,18,.9)'; line(g, [[-.04, -.05], [.08, 0], [-.04, .05]], .018); }); } },
  mat(k, p) { const w = .4, h = .8; k.raised(p, g => g.fillRect(-h, -w, h * 2, w * 2), 'rgb(96,94,60)', 10); k.at(p, (g, e) => { if (e) return; g.fillStyle = 'rgba(24,30,40,.85)'; for (const s of [-1, 1]) g.fillRect(-h, s * w - .04, h * 2, .08); g.strokeStyle = 'rgba(30,28,14,.35)'; for (let x = -h; x < h; x += .055) line(g, [[x, -w + .04], [x, w - .04]], .012); }); }, // rush matting with a dark hem
});
