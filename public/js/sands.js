// GRAVETREAD sands: the desert host of the biome `dune` and the fortress towns it rides through. render.js calls the masonry while it builds; the armies and the boss borrow the blades and stars.
// Everything is invented and nameless: ornament is geometry only. No writing or anything like it, no crescent, no creed, no real flag or arms, no place of worship. Nothing here stands in a walkable cell.
import * as THREE from 'three';
import { FLAT, M, PROP, mulM, put, rod } from './props.js';
import { box, prism } from './kit.js';

const { sin, cos, min, max, abs, floor, PI } = Math, TAU = PI * 2, col = h => new THREE.Color(h), mix = (a, b, t) => a + (b - a) * t;
export const SANDS = { green: 0x2f7d52, deep: 0x14402c, bone: 0xe9dfc4, brass: 0xb98a3c, steel: 0xc9ccc4, glaze: 0x2fa39c, glaze2: 0x1f6f8a, madder: 0x8c3a28 };
const S = Object.fromEntries(Object.entries({ ...SANDS, mud: 0xb87f4e, pale: 0xdcb98a, plinth: 0x8f7653, wood: 0x6a4527, dark: 0x120d09, clay: 0xb0683c, palm: 0x7a5c3a, frond: 0x8a8446, sand: 0xc89c60 }).map(([k, v]) => [k, col(v)]));
const vary = (r, c, a = .12) => c.clone().multiplyScalar(1 - a + r() * a * 2);

/* ================= shapes ================= */
/** Outline of a curved blade: root at the origin, running along +x, bending toward +z. */
export function sabrePts(L, w, bend, n = 7) {
  const a = [], b = []; for (let i = 0; i <= n; i++) { const t = i / n, x = L * t, z = bend * t ** 1.9, s = bend * 1.9 * t ** .9 / L, q = Math.hypot(1, s), W = i === n ? 0 : w / 2 * (.8 + .45 * sin(t * PI * .8)) * (t > .78 ? 1 - ((t - .78) / .22) ** 2 * .75 : 1);
    if (i === n) { a.push([x, z]); continue; } a.push([x + s / q * W, z - W / q]); b.unshift([x - s / q * W, z + W / q]); } return [...a, ...b];
}
/** A whole sabre lying flat in a model kit (kit.js): blade, brass guard, grip and pommel. */
export const sabre = (k, p, r, { L = .4, w = .05, bend = .12, t = .014, steel = SANDS.steel, hilt = true, s = 1 } = {}) => k.group(p, r, () => {
  k.add(prism(sabrePts(L, w, bend), t, { c: t * .4 }), steel, { ao: false });
  if (hilt) { k.add(box(.02, t * 2, w * 2.6, { c: .004 }), SANDS.brass, { p: [-.005, -t * .5, 0], ao: false }); k.add(box(.085, t * 1.6, w * .55, { c: .004 }), 0x2a1c14, { p: [-.055, -t * .3, 0], ao: false }); k.add(box(.028, t * 2, w * .9, { c: .006 }), SANDS.brass, { p: [-.105, -t * .5, 0], ao: false }); }
}, s);
/** n-rayed star, the one figure all their ornament grows from; q: how deep the notches go */
export const starPts = (R, n = 8, q = .62, a0 = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU + a0, r = i & 1 ? R * q : R; return [cos(a) * r, sin(a) * r]; });

/* ================= masonry for render.js ================= */
/* an arch narrowing at its feet, standing in the XY plane of m: springs at height h, radius R; stones alternate */
export function keyholeArch(geo, det, m, R, h, band, depth, c1, c2, { t0 = 0, t1 = 1, fill = null, N = 11 } = {}) {
  const over = .42, at = (t, r) => { const a = PI + over - t * (PI + over * 2); return [cos(a) * r, h + sin(a) * r + .0]; }, D = depth / 2, old = geo.m; geo.m = m;
  for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; if (a < t0 - 1e-6 || b > t1 + 1e-6) continue; const p = at(a, R), q = at(b, R), P = at(a, R + band), Q = at(b, R + band), mx = p[0] + q[0], my = p[1] + q[1] - 2 * h, c = i & 1 ? c2 : c1; geo.quad([...p, D], [...q, D], [...Q, D], [...P, D], [0, 0, 1], c); geo.quad([...p, -D], [...q, -D], [...q, D], [...p, D], [-mx, -my, 0], c); geo.quad([...P, -D], [...Q, -D], [...Q, D], [...P, D], [mx, my + .1, 0], c); }
  geo.m = old; if (!fill) return; const o = det.m; det.m = m; const z = -D * .3, f = t => [...at(t, R), z]; for (let i = 0; i < 5; i++) { const t = i / 10, u = (i + 1) / 10; det.quad(f(t), f(1 - t), f(1 - u), f(u), [0, 0, 1], fill); } const foot = at(0, R); det.quad([foot[0], 0, z], [-foot[0], 0, z], [-foot[0], foot[1], z], [foot[0], foot[1], z], [0, 0, 1], fill); det.m = o;
}
/* turned wood in a window: a dark hole, slats both ways, a frame */
export function lattice(G, m, w, h, n = 4) {
  const { det, r } = G, old = det.m, c = vary(r, S.wood, .1).multiplyScalar(1.25), k = c.clone().multiplyScalar(.72); det.m = m; det.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], [0, 0, 1], S.dark);
  const bar = (a, b, q, z, cl) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * q, ny = dx / l * q; det.quad([a[0] - nx, a[1] - ny, z], [b[0] - nx, b[1] - ny, z], [b[0] + nx, b[1] + ny, z], [a[0] + nx, a[1] + ny, z], [0, 0, 1], cl); };
  const st = (w + h) / (n + 1); for (let i = 1; i <= n; i++) { const d = i * st; bar([-w / 2 + max(0, d - h), min(h, d)], [-w / 2 + min(w, d), max(0, d - w)], .011, .008, k); bar([w / 2 - max(0, d - h), min(h, d)], [w / 2 - min(w, d), max(0, d - w)], .011, .012, c); }
  for (const [a, b] of [[[-w / 2, 0], [w / 2, 0]], [[-w / 2, h], [w / 2, h]], [[-w / 2, 0], [-w / 2, h]], [[w / 2, 0], [w / 2, h]]]) bar(a, b, .022, .016, c); det.m = old;
}
/* a glazed star set in a wall: two squares, a heart in another colour */
export function tileStar(G, m, R, c = S.glaze, heart = S.pale) { const { det } = G, old = det.m; det.m = m; for (const [a, q, z, cl] of [[0, R, .002, c], [PI / 4, R, .003, c], [PI / 8, R * .42, .006, heart]]) { const p = i => [cos(a + i * PI / 2) * q, sin(a + i * PI / 2) * q, z]; det.quad(p(0), p(1), p(2), p(3), [0, 0, 1], cl); } det.m = old; }
/* a strip of tiles: lozenges between two lines; every now and then one has fallen out */
export function frieze(G, m, L, h, n, lost = .22) {
  const { det, r } = G, old = det.m; det.m = m; det.quad([-L / 2, 0, 0], [L / 2, 0, 0], [L / 2, h, 0], [-L / 2, h, 0], [0, 0, 1], S.pale); const w = L / n;
  for (let i = 0; i < n; i++) { if (r() < lost) continue; const x = -L / 2 + (i + .5) * w, c = vary(r, i & 1 ? S.glaze2 : S.glaze, .16); det.quad([x - w * .5, h / 2, .004], [x, h * .04, .004], [x + w * .5, h / 2, .004], [x, h * .96, .004], [0, 0, 1], c); } det.m = old;
}
/* one stepped merlon on m: only the faces that can be seen */
function step(g, m, w, h, d, c) {
  const old = g.m, W = w / 2, V = W * .52, Z = d / 2, H = h / 2; g.m = m; for (const s of [-1, 1]) { g.quad([-W, 0, s * Z], [W, 0, s * Z], [W, H, s * Z], [-W, H, s * Z], [0, 0, s], c); g.quad([-V, H, s * Z], [V, H, s * Z], [V, h, s * Z], [-V, h, s * Z], [0, 0, s], c); g.quad([s * V, H, -Z], [s * V, H, Z], [s * V, h, Z], [s * V, h, -Z], [s, 0, 0], c); g.quad([s * W, 0, -Z], [s * W, 0, Z], [s * W, H, Z], [s * W, H, -Z], [s, 0, 0], c); }
  g.quad([-W, H, -Z], [W, H, -Z], [W, H, Z], [-W, H, Z], [0, 1, 0], c); g.quad([-V, h, -Z], [V, h, -Z], [V, h, Z], [-V, h, Z], [0, 1, 0], c); g.m = old;
}
/* stepped battlements along the open sides of a cell */
function merlons(G, solid, x, y, y0, c, k = 1, lost = .2, back = 0) {
  const { mas, r } = G; for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { if (solid(x + nx, y + nz)) continue; for (const s of [-.25, .25]) { if (r() < lost) { if (r() < .5) mas.box(.2, .07, .16, M(x + .5 + nx * .36 + (nx ? 0 : s), y0 + .03, y + .5 + nz * .36 + (nx ? s : 0), .1, r() * 2, .1), c); continue; } const X = x + .5 + nx * (.41 - back) + (nx ? 0 : s), Z = y + .5 + nz * (.41 - back) + (nx ? s : 0), a = nx ? PI / 2 : 0; step(mas, M(X, y0, Z, 0, a, 0), .33, .24 * k, .14, c); } }
}
const N0 = (x, y, z) => M(x, y, z);
/* '#': a stretch of the fort's wall, about one high: stone foot, sloping mud brick, a walk behind battlements */
export function fortWall(G, isW, x, y, front, rich, bare) {
  const { mas, soft, det, r } = G, c = vary(r, S.mud, .07), p = vary(r, S.pale, .06), ft = vary(r, S.plinth, .08);
  mas.sweep(isW, x, y, [[0, 0], [0, .18], [.06, .7], [.02, .74], [.02, .82], [.17, .82], [.17, .76]], [ft, c, p, p, p, c]); mas.top(isW, x, y, .17, .76, vary(r, S.pale, .05).multiplyScalar(.86)); merlons(G, isW, x, y, .82, p, .78, bare ? 1 : .16, .03); if (rich && !bare && r() < .8) { const old = det.m; tileStar(G, M(x + .5, .765, y + .5, -PI / 2, 0, 0), .24, (x + y) & 1 ? S.glaze : S.glaze2); det.m = old; }
  if (r() < .3) soft.lathe([[.34, 0], [.24, .06], [0, .1]], 7, M(x + .3 + r() * .4, .75, y + .3 + r() * .4), vary(r, S.sand, .06));
  if (!front) return .77; const q = r(), z = y + .968;
  if (rich) { frieze(G, N0(x + .5, .56, z), 1, .14, 5); if (q < .55) tileStar(G, M(x + .5, .36, y + .985, -.05, 0, 0), .13, q < .3 ? S.glaze : S.glaze2); }
  else if (q < .24) keyholeArch(mas, det, M(x + .5, 0, y + .97), .17, .4, .075, .07, p, vary(r, S.clay, .1), { fill: S.dark, N: 9 });
  else if (q < .42) lattice(G, M(x + .5, .3, y + .965), .42, .32, 4); else if (q < .56) for (const s of [.22, .5, .78]) rod(det, null, [x + s, .64, y + .8], [x + s, .64, y + 1.04], .032, S.wood, 5);
  return .77;
}
/* 'H': a tower stump of a storey and a half. Alone it catches the wind, in a row it is a keep with a tiled brow */
export function fortTower(G, isH, x, y, front) {
  const { mas, soft, det, r } = G, c = vary(r, S.mud, .05).multiplyScalar(1.05), p = vary(r, S.pale, .05), ft = vary(r, S.plinth, .06), alone = ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => isH(x + a, y + b)); mas.sweep(isH, x, y, [[0, 0], [0, .22], [.09, .98], [.04, 1.02], [.04, 1.08]], [ft, c, p, p]);
  if (alone) { // a wind catcher: four posts, tall slots open to every side
    mas.top(isH, x, y, .04, 1.08, p); mas.box(.62, .42, .62, M(x + .5, 1.27, y + .5), S.dark); for (const a of [-1, 1]) for (const b of [-1, 1]) mas.box(.17, .42, .17, M(x + .5 + a * .33, 1.27, y + .5 + b * .33), c); for (const [a, b, q] of [[0, 1, 0], [0, -1, 0], [1, 0, PI / 2], [-1, 0, PI / 2]]) for (const s of [-.09, .09]) mas.box(.055, .42, .1, mulM(M(x + .5 + a * .33, 1.27, y + .5 + b * .33, 0, q, 0), M(s, 0, 0)), p); mas.box(.92, .09, .92, M(x + .5, 1.52, y + .5), p, .03); for (const s of [-.3, .3]) rod(det, null, [x - .06, 1.4, y + .5 + s], [x + 1.06, 1.4, y + .5 + s], .028, S.wood, 5);
  } else { mas.sweep(isH, x, y, [[.04, 1.08], [.08, 1.09], [.04, 1.3], [.04, 1.34], [.18, 1.34], [.18, 1.28]], [p, c, p, p, c]); mas.top(isH, x, y, .18, 1.28, p.clone().multiplyScalar(.86)); merlons(G, isH, x, y, 1.34, p, .78, .14, .05); if (r() < .3) soft.lathe([[.36, 0], [.24, .06], [0, .1]], 7, M(x + .5, 1.27, y + .5), vary(r, S.sand, .05)); else tileStar(G, M(x + .5, 1.285, y + .5, -PI / 2, 0, 0), .24, (x + y) & 1 ? S.glaze : S.glaze2); }
  if (front) { if (!alone) frieze(G, N0(x + .5, 1.11, y + .925), .98, .15, 5, .14); if (r() < .5) lattice(G, M(x + .5, .5, y + .945), .4, .4, 4); else keyholeArch(mas, det, M(x + .5, 0, y + .965), .2, .5, .085, .09, p, vary(r, S.clay, .08), { fill: S.dark, N: 9 }); }
  return 1.36;
}

/* ================= what stands about ================= */
export function jar(G, m, s = 1, c = vary(G.r, S.clay, .16)) { G.soft.lathe([[.07, 0], [.16, .2], [.12, .32], [.06, .37], [.085, .42], [.03, .4]].map(([a, b]) => [a * s, b * s]), 7, m, c); if (G.r() < .5) G.det.lathe([[.15 * s, .2 * s], [.158 * s, .225 * s], [.15 * s, .25 * s]], 7, m, S.glaze); }
/* a brass lantern of six panes; from y downward if hung */
export function brassLamp(G, x, y, z, { s = 1, lit = true, hang = 0 } = {}) {
  const { iron, glow, det } = G, br = S.brass, top = hang ? y - hang : y + .3 * s; if (hang) rod(det, null, [x, y, z], [x, top, z], .009, S.dark, 3); const m = M(x, top - .3 * s, z, 0, x * 3, 0, s); iron.lathe([[.05, 0], [.085, .02], [.085, .045], [.06, .05]], 6, m, br, true); (lit ? glow : det).lathe([[.055, .05], [.075, .12], [.055, .19]], 6, m, lit ? col(0xffb860).multiplyScalar(1.35) : S.dark, true); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4, q = [cos(a), sin(a)]; rod(iron, m, [q[0] * .078, .045, q[1] * .078], [q[0] * .078, .195, q[1] * .078], .009, br, 3); } iron.lathe([[.09, .19], [.075, .22], [.03, .27], [.012, .3]], 6, m, br, true);
}
export function palmStump(G, x, y, z, h, { crown = false, lean = 0 } = {}) {
  const { det, soft, r } = G, n = max(2, Math.round(h / .22)), a = r() * 6.3; let p = [x, y, z]; for (let i = 0; i < n; i++) { const t = i / n, m = M(p[0], p[1], p[2], 0, i * .9 + a, 0); det.lathe([[.13 - t * .03, 0], [.17 - t * .03, h / n * .9], [.12 - t * .03, h / n * 1.02]], 7, m, vary(r, S.palm, .16), true); p = [p[0] + lean * h / n * (t + .3), p[1] + h / n, p[2]]; }
  if (!crown) { det.lathe([[.13, 0], [.05, .07], [0, .02]], 7, M(...p), S.palm.clone().multiplyScalar(1.4), true); return; }
  for (let i = 0; i < 9; i++) { const b = a + i * TAU / 9 + r() * .3, L = .8 + r() * .5, dead = r() < .6, c = vary(r, dead ? S.frond.clone().lerp(S.palm, .5) : S.frond, .15), dx = cos(b), dz = sin(b), P = t => [p[0] + dx * L * t, p[1] + .35 * sin(t * PI * .75) - t * t * (dead ? 1 : .55), p[2] + dz * L * t]; for (let k = 0; k < 4; k++) { const A = P(k / 4), B = P((k + 1) / 4), w0 = [.05, .13, .13, .08][k], w1 = [.13, .13, .08, .01][k]; for (const s of [-1, 1]) soft.quad(A, B, [B[0] - dz * w1 * s, B[1] - .05, B[2] + dx * w1 * s], [A[0] - dz * w0 * s, A[1] - .05, A[2] + dx * w0 * s], [0, 1, 0], s > 0 ? c : c.clone().multiplyScalar(.75)); } }
}
export function well(G, m) { const { mas, det, soft, r } = G; mas.lathe([[.56, 0], [.52, .42], [.4, .44], [.38, .1]], 12, m, S.pale); det.lathe([[.39, .14], [0, .14]], 12, m, S.dark); for (const s of [-1, 1]) rod(det, m, [s * .52, 0, 0], [s * .36, 1.15, 0], .05, S.wood, 6); rod(det, m, [-.5, 1.1, 0], [.5, 1.1, 0], .045, S.wood, 6); det.lathe([[.1, -.12], [.1, .12]], 8, mulM(m, M(0, 1.1, 0, 0, 0, PI / 2)), S.palm); rod(det, m, [0, 1.05, .08], [0, .4, .05], .012, S.pale, 3); jar(G, mulM(m, M(.66, 0, .3)), .9); }
/* a wind tower of the town outside: battered shaft, slots, beams */
export function windTower(G, m, h, w = 1.3) {
  const { mas, det, r } = G, c = vary(r, S.mud, .06), p = vary(r, S.pale, .05), q = (a, b, d, y, cl, e = 0) => mas.box(a, b, d, mulM(m, M(0, y, 0)), cl, e); put(mas, prism([[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]], h, { c: 0, tx: .86, tz: .86 }), m, c); q(w, .1, w, h + .05, p); q(w * .62, 1, w * .62, h + .6, S.dark);
  for (const a of [-1, 1]) for (const b of [-1, 1]) mas.box(w * .16, 1, w * .16, mulM(m, M(a * w * .37, h + .6, b * w * .37)), c); for (let k = 0; k < 4; k++) for (const s of [-.15, 0, .15]) mas.box(.07, 1, .12, mulM(m, mulM(M(0, h + .6, 0, 0, k * PI / 2, 0), M(s * w, 0, w * .37))), p); q(w * .98, .14, w * .98, h + 1.16, p, .03); for (const s of [-.28, .28]) for (const y of [.3, h * .55]) rod(det, m, [-w * .72, y + h * .3, s * w], [w * .72, y + h * .3, s * w], .045, S.wood, 5);
}
const stripes = [S.green, S.bone];
/* striped tent cloth between four points, sagging; torn where the dice say so. a, b: back corners, c, d: front ones */
export function awning(G, a, b, d, c, n = 8, sag = .18, cols = stripes) { const { soft, r } = G, L = (p, q, t) => [0, 1, 2].map(i => mix(p[i], q[i], t)); for (let i = 0; i < n; i++) { if (r() < .1) continue; const t = i / n, u = (i + 1) / n, cl = vary(r, cols[i & 1], .1), e = r() < .2 ? .7 + r() * .2 : 1, P = (s, v) => { const q = L(L(a, b, s), L(c, d, s), v); q[1] -= sin(s * PI) * sag + sin(v * PI) * sag * .5; return q; }; for (const [v, w] of [[0, e / 2], [e / 2, e]]) soft.quad(P(t, v), P(u, v), P(u, w), P(t, w), [0, 1, .3], v ? cl : cl.clone().multiplyScalar(.9)); } }
export function rug(G, m, w = 1.2, h = .7, c = S.madder) { const { soft } = G, old = soft.m; soft.m = m; for (const [k, y, cl] of [[1, 0, c], [.86, .006, S.bone], [.76, .012, S.deep]]) soft.quad([-w / 2 * (k + (1 - k) * .4), y, -h / 2 * k], [w / 2 * (k + (1 - k) * .4), y, -h / 2 * k], [w / 2 * (k + (1 - k) * .4), y, h / 2 * k], [-w / 2 * (k + (1 - k) * .4), y, h / 2 * k], [0, 1, 0], cl); for (const x of [-.27, 0, .27]) soft.quad([(x - .1) * w, .018, 0], [x * w, .018, -h * .24], [(x + .1) * w, .018, 0], [x * w, .018, h * .24], [0, 1, 0], x ? c : S.brass); soft.m = old; }
export const blade = (G, m, L = .7, bend = .2, c = S.steel) => { put(G.iron, prism(sabrePts(L, .07, bend), .018, { c: .005 }), m, c); G.iron.box(.03, .04, .2, mulM(m, M(-.01, .01, 0)), S.brass); G.iron.box(.14, .035, .045, mulM(m, M(-.09, .01, 0)), S.dark); };

/* ================= the walls round the arena and the town beyond them ================= */
/* on the inner face of the far wall, where no banner hangs */
export function farWall(G, { W, free, pools, fc }) {
  const { mas, r } = G; for (let x = 1, k = 0; x < W; x += 1.5) { if (!free(x)) continue; const q = k++ % 4, z = .035; if (q === 0) { keyholeArch(mas, G.det, M(x, .06, z), .24, .52, .1, .06, S.pale, vary(r, S.clay, .08), { fill: S.dark }); if (r() < .7) { brassLamp(G, x, .78, z + .06, { hang: .1, s: .9, lit: r() < .75 }); pools.push({ x, y: .02, z: .45, s: .9, color: fc, k: .2 }); } } else if (q === 1) { for (const s of [-.3, 0, .3]) tileStar(G, M(x + s, .62 + (s ? 0 : .06), z), .14, s ? S.glaze : S.glaze2); frieze(G, M(x, .22, z), 1.1, .13, 6); } else if (q === 2) lattice(G, M(x, .26, z), .62, .56, 6); else { frieze(G, M(x, .7, z), 1.1, .15, 6, .3); blade(G, M(x - .3, .34, z + .02, PI / 2, 0, .12), .62, -.17); } } }
export function* town(G, { W, H, part, spots, pools, flame, fc, prop, lamp, brazier }) {
  const { mas, slab, det, soft, r, c } = G, n = 9, dx = (W + .8) / n, side = f => { for (const s of [-1, 1]) f(s, s < 0 ? -.5 : W + .5); };
  for (let i = 0; i <= n; i++) { const x = -.4 + i * dx, h = i % 3 === 1 ? .5 + r() * .5 : 1.55; mas.lathe([[.3, 0], [.3, .1], [.2, .16], [.19, h - .14], [.31, h]], 8, M(x, 1.12, -.62), S.pale); if (h > 1.5) mas.box(.72, .15, .62, M(x, 1.12 + h + .07, -.62), S.pale, .03); // an arcade that has lost every third pillar
    if (i < n && i % 3 === 2) { keyholeArch(mas, det, M(x + dx / 2, 1.3, -.62), dx / 2 - .4, 1.5, .34, .42, S.pale, vary(r, S.clay, .06), { N: 13 }); mas.box(dx, .3, .5, M(x + dx / 2, 4.55, -.62), S.mud); } else if (i < n && i % 3 === 0) keyholeArch(mas, det, M(x + dx / 2, 1.3, -.62), dx / 2 - .4, 1.5, .34, .42, S.pale, vary(r, S.clay, .06), { N: 13, t1: .38 });
    if (i < n) { const X = x + dx * .5; if (i & 1) awning(G, [x + .2, 2.5, -1], [x + dx - .2, 2.45, -1], [x + dx - .25, 1.75, .02], [x + .25, 1.7, 0]); jar(G, M(X - .7, 1.12, -.42), 1.1); if (r() < .6) jar(G, M(X - .36, 1.12, -.56), .8); if (i % 3 === 1) { brassLamp(G, X + .4, 1.12, -.35, { s: 1.25 }); spots.push({ x: X + .4, y: 2, z: .6, color: flame, k: 8, d: 7, w: .8 }); pools.push({ x: X + .4, y: 1.14, z: -.35, s: 1.2, color: fc, k: .25 }); } else prop(X + .3, 1.12, -.4, 1.1); if (i % 4 === 2) rug(G, M(X + 1, 1.135, -.45, 0, .1, .02), 1, .6); } } yield;
  side((s, x) => { for (let i = 0; i < 12; i++) { const z = .5 + i * 1.36; step(mas, M(x + s * .36, .96, z, 0, PI / 2, 0), .5, .27, .2, S.pale); } // battlements, low enough to see over
    for (let i = 0; i < 6; i++) { const z = 1.2 + i * 2.7, X = x - s * .1; i & 1 ? (jar(G, M(X, .97, z), 1.15), jar(G, M(X + s * .1, .97, z + .4), .85)) : prop(X, .97, z, 1.1); if (r() < .6) soft.lathe([[.4, 0], [.26, .08], [0, .14]], 7, M(X, .95, z + 1.3), vary(r, S.sand, .05)); if (i % 3 === 0) { brassLamp(G, X, .97, z + .85, { s: 1.2 }); pools.push({ x: X, y: 1, z: z + .85, s: 1.1, color: fc, k: .25 }); } } brazier(x, .96, 5.4, .8);
    const o = part ? .6 : 0; palmStump(G, x + s * 1.35, -.5, 2.2 + o, 1.5, { crown: true, lean: s * .15 }); palmStump(G, x + s * 1.5, -.5, 9.6 - o, .9); palmStump(G, x + s * 1.9, -.5, 13.2, 1.3, { crown: s < 0, lean: -s * .1 }); palmStump(G, x + s * 3, -.4, 6.2, 1.2);
    windTower(G, M(x + s * 2.6, -.8, s < 0 ? 4.4 : 11.2, 0, .1 * s, 0), 1.7); windTower(G, M(x + s * 4.6, -.8, s < 0 ? 11.4 : 3.6, 0, .4, .04), 2.6, 1.7); if (s > 0) well(G, M(x + 1.7, -.42, 6.9, 0, .4, 0)); else well(G, M(x - 1.8, -.42, 7.6, 0, 1.2, 0));
    const T = [x + s * 1.2, s < 0 ? 11.5 : 14.2]; awning(G, [T[0], 1.25, T[1] - .9], [T[0], 1.2, T[1] + .9], [T[0] + s * 1.5, .75, T[1] + .9], [T[0] + s * 1.5, .7, T[1] - .9], 8, .12); for (const [a, b, h] of [[0, -.9, 1.7], [0, .9, 1.65], [1.5, .9, 1.2], [1.5, -.9, 1.15]]) rod(det, null, [T[0] + s * a, -.5, T[1] + b], [T[0] + s * a, h - .45, T[1] + b], .035, S.wood, 5); rug(G, M(T[0] + s * .8, -.33, T[1], .04, PI / 2, .05), 1.6, .9);
    mas.box(.5, 1.6, 2.6, M(x + s * 3.6, -.1, s < 0 ? 1.2 : 8.6, 0, .2, .05), S.mud, .08); for (const k of [0, 1, 2]) mas.box(.5, .24, .34, M(x + s * 3.6, .8, (s < 0 ? .3 : 7.7) + k * .85, 0, .2, .05), S.pale); }); yield;
  for (const [x, z, h, w] of [[1.5, -3.6, 1.7, 1.6], [7.5, -5, 2.6, 1.5], [15.5, -3.8, 2, 1.4], [21.5, -4.6, 3, 1.7]]) windTower(G, M(x, -.6, z, 0, x * .3, 0), h, w); for (let i = 0; i < 6; i++) palmStump(G, -3 + i * 5.8, -.5, -3 - r() * 2, 2 + r(), { crown: i % 3 !== 1, lean: (r() - .5) * .3 }); yield;
}
/* the kerb nearest the player: nothing here may hide a hull */
export function kerb(G, x, z) { const { mas, soft, r } = G; if (x % 3 === 1) { step(mas, M(x, .24, z), .62, .19, .4, S.pale); } else if (x % 3 === 2) soft.lathe([[.5, 0], [.36, .07], [0, .13]], 7, M(x, .24, z + .1), vary(r, S.sand, .05)); else mas.box(.8, .1, .5, M(x, .28, z, 0, r() * .1, 0), vary(r, S.mud)); }

Object.assign(PROP, {
  jar(G, m) { jar(G, m, 1); if (G.r() < .4) jar(G, mulM(m, M(.27, .13, .05, 0, 1, PI / 2)), .75); },
  carpet(G, m) { for (let i = 0; i < 2 + (G.r() < .4); i++) { const c = [S.madder, S.green, S.glaze2][i], y = i < 2 ? .085 : .22, z = i < 2 ? (i - .5) * .19 : 0; rod(G.soft, m, [-.3, y, z], [.3, y, z], .088, vary(G.r, c, .12), 6); for (const s of [-1, 1]) { G.det.lathe([[.092, -.03], [.094, .03]], 8, mulM(m, M(s * .22, y, z, 0, 0, PI / 2)), S.bone); } } },
  brasslamp(G, m) { const e = m.elements; brassLamp(G, e[12], e[13], e[14], { s: 1.2, lit: G.r() < .6 }); },
  tiles(G, m) { for (let i = 0; i < 4; i++) G.det.box(.24, .035, .24, mulM(m, M((G.r() - .5) * .05, .02 + i * .038, 0, 0, (G.r() - .5) * .4, 0)), vary(G.r, i & 1 ? S.glaze2 : S.glaze, .14)); G.det.box(.2, .03, .2, mulM(m, M(.28, .02, .12, .1, .5, 0)), S.pale); },
  sabres(G, m) { blade(G, mulM(m, M(-.28, .03, .05, 0, .3, 0)), .6, .17); G.iron.lathe([[.03, 0], [.12, .03], [.2, .035], [.2, .01]], 10, mulM(m, M(.16, .02, .12)), S.brass); },
  dates(G, m) { G.det.lathe([[.12, 0], [.19, .13], [.17, .14], [.1, .05]], 8, m, vary(G.r, col(0xa8864c), .1)); G.soft.lathe([[.17, .12], [.1, .17], [0, .19]], 7, m, col(0x4a2216)); },
  stump(G, m) { const e = m.elements; palmStump(G, e[12], e[13] - .1, e[14], .8 + G.r() * .5); },
  rug(G, m) { rug(G, mulM(m, M(0, .02, 0, .05, 0, .04)), 1.1, .65); },
});
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
Object.assign(FLAT, {
  carpet(k, p) { // lies half under the sand
    const h = k.R(.62, .8), w = h * .56, c = [['92,34,24', '176,156,116', '24,58,44'], ['24,62,46', '176,156,116', '96,40,26'], ['30,74,86', '176,156,116', '92,38,26']][floor(k.r() * 3)], s = k.r() * 1e6 | 0; k.raised(p, g => g.fillRect(-h, -w, h * 2, w * 2), `rgb(${c[0]})`, 10);
    k.at(p, (g, e) => { if (e) return; g.fillStyle = `rgba(${c[1]},.75)`; g.fillRect(-h * .92, -w * .86, h * 1.84, w * 1.72); g.fillStyle = `rgb(${c[2]})`; g.fillRect(-h * .85, -w * .74, h * 1.7, w * 1.48); g.fillStyle = `rgb(${c[0]})`; for (const x of [-.55, 0, .55]) poly(g, starPts(w * .52, 8, .68).map(([a, b]) => [a + x * h, b])); g.fillStyle = `rgba(${c[1]},.85)`; for (const x of [-.55, 0, .55]) poly(g, starPts(w * .24, 4, .5).map(([a, b]) => [a + x * h, b])); g.strokeStyle = `rgba(${c[1]},.8)`; g.lineWidth = .018; for (let y = -w; y < w; y += .05) for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * h, y); g.lineTo(q * (h + .06), y + .01); g.stroke(); } g.fillStyle = 'rgb(168,128,78)'; k.blob(g, h * .75, w * .7, h * .62, s, 12, .4); g.fillStyle = 'rgba(168,128,78,.55)'; k.blob(g, h * .35, w * .8, h * .6, s + 3, 12, .4); k.blob(g, -h * .9, -w * .8, h * .3, s + 5, 9, .4); }); },
  mosaic(k, p) { const s = .13, R = k.r() * 9 | 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (abs(i) + abs(j) > 3 || k.r() < .3) continue; const q = { x: p.x + (i * cos(p.a) - j * sin(p.a)) * s * 1.9, y: p.y + (i * sin(p.a) + j * cos(p.a)) * s * 1.9, a: p.a + k.R(-.08, .08) }; k.raised(q, g => { if ((i + j) & 1) g.fillRect(-s * .62, -s * .62, s * 1.24, s * 1.24); else poly(g, starPts(s * .98, 8, .74)); }, (i + j) & 1 ? 'rgb(150,132,96)' : (i + R) & 1 ? 'rgb(44,112,110)' : 'rgb(36,82,104)', 10); } },
  shards(k, p) { for (let i = 0; i < 6; i++) { const q = { x: p.x + k.R(-.3, .3), y: p.y + k.R(-.25, .25), a: k.r() * 6 }, z = k.R(.05, .11); k.raised(q, g => { g.beginPath(); g.arc(0, 0, z, .2, 2.6); g.fill(); }, i % 3 ? 'rgb(132,78,46)' : 'rgb(46,108,106)', 26); } },
  scimitar(k, p) { k.raised(p, g => poly(g, sabrePts(.62, .075, .18).map(([x, y]) => [x - .28, y - .05])), 'rgb(150,148,134)', 30); k.raised(p, g => { g.fillRect(-.31, -.15, .035, .2); }, 'rgb(150,110,50)', 34); k.raised(p, g => g.fillRect(-.43, -.075, .12, .045), 'rgb(44,28,18)', 30); },
  palmleaf(k, p) { const L = k.R(.7, 1.1); k.raised(p, g => { g.lineWidth = .03; g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -.1, L / 2, .04); g.stroke(); g.lineWidth = .016; for (let i = 1; i < 15; i++) { const t = i / 15, x = -L / 2 + t * L, y = -.1 * 2 * t * (1 - t) + .04 * t * t, l = .2 * sin(t * PI * .85 + .2); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * .6, y + s * l); g.stroke(); } } }, 'rgb(122,108,58)', 12); },
});
