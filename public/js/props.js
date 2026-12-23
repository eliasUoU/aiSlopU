// GRAVETREAD props: the geometry builder, everything the armies left behind, dead machines used as cover, and the flat litter painted into the floor.
// Nothing here moves. 3D props stand on wall tops, in wreck cells and beyond the border; on walkable floor only litter() is used, which has no height at all.
import * as THREE from 'three';
import { prism as kitPrism, sweep as kitSweep } from './kit.js';

const { sin, cos, min, max, abs, floor, hypot, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const col = h => new THREE.Color(h);
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ================= geometry builder ================= */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
export class Geo {
  constructor(uvScale = .5) { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.s = uvScale; this.m = null; this.tint = null; }
  vert(x, y, z, nx, ny, nz, c, u, v) {
    if (this.m) { _a.set(x, y, z).applyMatrix4(this.m); x = _a.x; y = _a.y; z = _a.z; _n.set(nx, ny, nz).transformDirection(this.m); nx = _n.x; ny = _n.y; nz = _n.z; }
    const k = this.tint ? this.tint(x, y, z) : 1; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r * k, c.g * k, c.b * k);
    if (u === undefined) { const s = this.s, ax = abs(nx), ay = abs(ny), az = abs(nz); if (ay >= ax && ay >= az) { u = x * s; v = z * s; } else if (ax > az) { u = z * s; v = y * s; } else { u = x * s; v = y * s; } }
    this.u.push(u, v); return this.p.length / 3 - 1;
  }
  // quad a,b,c,d (arrays) facing dir
  quad(a, b, c, d, dir, cl, uv) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); let nx = _a.y * _b.z - _a.z * _b.y, ny = _a.z * _b.x - _a.x * _b.z, nz = _a.x * _b.y - _a.y * _b.x;
    if (nx * nx + ny * ny + nz * nz < 1e-12) { _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); nx = _a.y * _b.z - _a.z * _b.y; ny = _a.z * _b.x - _a.x * _b.z; nz = _a.x * _b.y - _a.y * _b.x; }
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, f = nx * dir[0] + ny * dir[1] + nz * dir[2] < 0; const s = (f ? -1 : 1) / l; nx *= s; ny *= s; nz *= s;
    const V = (q, k) => this.vert(q[0], q[1], q[2], nx, ny, nz, cl, uv && uv[k][0], uv && uv[k][1]), i = V(a, 0); V(b, 1); V(c, 2); V(d, 3);
    f ? this.i.push(i, i + 2, i + 1, i, i + 3, i + 2) : this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // chamfered box centred at origin of matrix; uv follows the long axis when grain is set
  box(w, h, d, m, cl, b = 0, grain = 0) {
    const old = this.m; this.m = m; const X = w / 2, Y = h / 2, Z = d / 2; b = min(b, X * .9, Y * .9, Z * .9);
    const uvf = grain ? (P => { const L = w >= h && w >= d ? 0 : h >= d ? 1 : 2; return P.map(q => [q[L] * .8 + grain * 1.7, (q[(L + 1) % 3] + q[(L + 2) % 3]) * .9 + grain * .37]); }) : () => undefined;
    const Q = (a, bb, c, dd, dir) => this.quad(a, bb, c, dd, dir, cl, uvf([a, bb, c, dd]));
    for (const s of [-1, 1]) {
      Q([-X + b, s * Y, -Z + b], [X - b, s * Y, -Z + b], [X - b, s * Y, Z - b], [-X + b, s * Y, Z - b], [0, s, 0]);
      Q([-X + b, -Y + b, s * Z], [X - b, -Y + b, s * Z], [X - b, Y - b, s * Z], [-X + b, Y - b, s * Z], [0, 0, s]);
      Q([s * X, -Y + b, -Z + b], [s * X, -Y + b, Z - b], [s * X, Y - b, Z - b], [s * X, Y - b, -Z + b], [s, 0, 0]);
      if (b) for (const t of [-1, 1]) {
        Q([-X + b, s * Y, t * (Z - b)], [X - b, s * Y, t * (Z - b)], [X - b, s * (Y - b), t * Z], [-X + b, s * (Y - b), t * Z], [0, s, t]);
        Q([s * X, t * (Y - b), -Z + b], [s * X, t * (Y - b), Z - b], [s * (X - b), t * Y, Z - b], [s * (X - b), t * Y, -Z + b], [s, t, 0]);
        Q([s * X, -Y + b, t * (Z - b)], [s * X, Y - b, t * (Z - b)], [s * (X - b), Y - b, t * Z], [s * (X - b), -Y + b, t * Z], [s, 0, t]);
      }
    }
    this.m = old;
  }
  // surface of revolution around Y: profile [[r,y],...]
  lathe(prof, seg, m, cl, flat) {
    const old = this.m; this.m = m;
    for (let k = 0; k < prof.length - 1; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], dl = hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / dl, ny = (r0 - r1) / dl;
      for (let s = 0; s < seg; s++) { const a0 = s / seg * 2 * PI, a1 = (s + 1) / seg * 2 * PI, am = (a0 + a1) / 2, na0 = flat ? am : a0, na1 = flat ? am : a1, i = this.p.length / 3;
        this.vert(cos(a0) * r0, y0, sin(a0) * r0, cos(na0) * nr, ny, sin(na0) * nr, cl); this.vert(cos(a1) * r0, y0, sin(a1) * r0, cos(na1) * nr, ny, sin(na1) * nr, cl);
        this.vert(cos(a1) * r1, y1, sin(a1) * r1, cos(na1) * nr, ny, sin(na1) * nr, cl); this.vert(cos(a0) * r1, y1, sin(a0) * r1, cos(na0) * nr, ny, sin(na0) * nr, cl); this.i.push(i, i + 2, i + 1, i, i + 3, i + 2); } }
    this.m = old;
  }
  // profile [[inset,height]...] swept round the exposed edges of a cell, mitred against its neighbours
  sweep(solid, cx, cy, prof, cl) {
    const ox = cx + .5, oz = cy + .5;
    for (const [nx, nz] of SIDES) { if (solid(cx + nx, cy + nz)) continue; const tx = -nz, tz = nx;
      const e = s => !solid(cx + tx * s, cy + tz * s) ? -1 : solid(cx + tx * s + nx, cy + tz * s + nz) ? 1 : 0, ea = e(-1), eb = e(1);
      const P = (q, s, k) => { const t = s * (.5 + k * q[0]), o = .5 - q[0]; return [ox + nx * o + tx * t, q[1], oz + nz * o + tz * t]; };
      for (let k = 0; k < prof.length - 1; k++) { const a = prof[k], b = prof[k + 1], di = b[0] - a[0], dh = b[1] - a[1]; this.quad(P(a, -1, ea), P(a, 1, eb), P(b, 1, eb), P(b, -1, ea), [nx * dh, di, nz * dh], Array.isArray(cl) ? cl[k] : cl); } }
  }
  top(solid, cx, cy, ins, y, cl) { const x0 = cx + (solid(cx - 1, cy) ? 0 : ins), x1 = cx + 1 - (solid(cx + 1, cy) ? 0 : ins), z0 = cy + (solid(cx, cy - 1) ? 0 : ins), z1 = cy + 1 - (solid(cx, cy + 1) ? 0 : ins); if (x1 > x0 && z1 > z0) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], cl); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g; }
}
export const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const _e = new THREE.Euler(), _q = new THREE.Quaternion();
export const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')).clone(), new THREE.Vector3(s, s, s));
export const mulM = (a, b) => a.clone().multiply(b);

/* pieces */
export function pointedArch(geo, m, half, spring, rise, band, depth, cl, t0 = 0, t1 = 1) { // two-centred arch band standing in the XY plane
  const N = 9, pt = (t, o) => { const s = t < .5 ? -1 : 1, q = t < .5 ? t * 2 : (1 - t) * 2; const R = (half * half + rise * rise) / (2 * half), full = Math.atan2(rise, R - half), a = q * full; return [s * (-(R - half) + (R + o) * cos(a)), spring + (R + o) * sin(a)]; };
  const old = geo.m; geo.m = m; const D = depth / 2;
  for (let k = 0; k < N * 2; k++) { const a = k / (N * 2), b = (k + 1) / (N * 2); if (a < t0 || b > t1) continue; const i0 = pt(a, 0), i1 = pt(b - 1e-6, 0), o0 = pt(a, band), o1 = pt(b - 1e-6, band), mx = (i0[0] + i1[0]) / 2, my = (i0[1] + i1[1]) / 2 - spring;
    for (const s of [-1, 1]) geo.quad([...i0, s * D], [...i1, s * D], [...o1, s * D], [...o0, s * D], [0, 0, s], cl);
    geo.quad([...i0, -D], [...i1, -D], [...i1, D], [...i0, D], [-mx, -my - .2, 0], cl); geo.quad([...o0, -D], [...o1, -D], [...o1, D], [...o0, D], [mx, my + .2, 0], cl);
    if (k === 0 && 0) break; const cap = (p, q, dx) => geo.quad([...p, -D], [...q, -D], [...q, D], [...p, D], dx, cl); if (a - 1 / (N * 2) < t0 - 1e-6 && t0 > 0) cap(i0, o0, [-1, .3, 0]); if (b + 1 / (N * 2) > t1 + 1e-6 && t1 < 1) cap(i1, o1, [1, .3, 0]); }
  geo.m = old;
}
export function skull(det, m, s, bone, dark) { const q = (x, y, z, k) => mulM(m, M(x * s, y * s, z * s, 0, 0, 0, k * s)); const pr = []; for (let i = 0; i <= 5; i++) { const a = -PI / 2 + PI * i / 5; pr.push([cos(a), sin(a)]); }
  det.lathe(pr, 7, q(0, .1, 0, .1), bone); det.box(.12, .08, .1, mulM(M(0, 0, 0), q(0, .02, .05, 1)), bone, .02, .3); for (const e of [-1, 1]) det.box(.05, .05, .03, q(e * .04, .1, .092, 1), dark, 0, .2); }
export function bone(det, m, len, cl) { det.lathe([[0, 0], [.035, .01], [.018, .05], [.016, len - .05], [.036, len - .01], [0, len]], 5, m, cl); }

const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
// a straight round bar between two points, in the frame of m
export function rod(geo, m, a, b, r, cl, seg = 6, r1 = r) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _d.length(); _d.divideScalar(L);
  const q = new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(UP, _d), new THREE.Vector3(1, 1, 1));
  geo.lathe([[0, 0], [r, 0], [r1, L], [0, L]], seg, m ? mulM(m, q) : q, cl);
}
// any three.js geometry (kit.js prisms, sweeps) poured into a builder
export function put(geo, g, m, cl) {
  if (g.index) g = g.toNonIndexed(); const P = g.attributes.position, N = g.attributes.normal, old = geo.m; geo.m = m;
  for (let i = 0; i < P.count; i++) geo.i.push(geo.vert(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), cl)); geo.m = old;
}
const slabOf = (pts, h, o) => kitPrism(pts, h, { c: .025, ...o });
// side profile [x,y] extruded across Z, centred: hull sides, boats, rhomboid tracks
export const profile = (geo, m, pts, w, cl, o) => put(geo, slabOf(pts, w, o), mulM(m, new THREE.Matrix4().makeRotationX(-PI / 2).setPosition(0, 0, w / 2)), cl);

/* ================= colours of each army's leavings ================= */
export const PAL = {
  trench: { wood: 0x5e4427, paint: 0x4e5044, metal: 0x4a3a2c, rust: 0x70431f, stone: 0x857a62, bag: 0x8a7650, cloth: 0x5a4a30, dress: 0x4a3823, bone: 0xb5a47c, pale: 0x8c826a },
  rime: { wood: 0x54412f, paint: 0x5c6a5c, metal: 0x3f454a, rust: 0x5c3d28, stone: 0x77828a, bag: 0x75746a, cloth: 0x4a4f44, dress: 0xbccbd8, bone: 0xb6b6a6, pale: 0xb8bdb8 },
  tide: { wood: 0x5c5038, paint: 0x35504f, metal: 0x37403d, rust: 0x7a4426, stone: 0x64706a, bag: 0x6f6c50, cloth: 0x4a5a50, dress: 0x2e4a2c, bone: 0xaaa88c, pale: 0x8c9684 },
  dune: { wood: 0x8a6a42, paint: 0x94784c, metal: 0x5c4630, rust: 0x8a5228, stone: 0xb09468, bag: 0xa88a58, cloth: 0xa8946c, dress: 0xb8935a, bone: 0xd8caa4, pale: 0xc8b488 },
  pyre: { wood: 0x3c2a1e, paint: 0x3a2e2a, metal: 0x2c2624, rust: 0x5e3520, stone: 0x4d423b, bag: 0x4a4038, cloth: 0x3a2620, dress: 0x191513, bone: 0x8c8070, pale: 0x5c5550 },
};
const DARK = col(0x0b0a09);

/* G = { mas, slab, det, iron, soft, glow, r, key, c } -- the open builders, the seeded dice, the biome key and its colours (from palette) */
export const palette = key => { const o = {}; for (const [k, v] of Object.entries(PAL[key])) o[k] = col(v); return o; };
const v = (G, c, a = .14) => c.clone().multiplyScalar(1 - a + G.r() * a * 2);

export function wheel(G, m, R = .3, n = 6, cl = G.c.metal, w = .06) {
  G.iron.lathe([[R * .8, -w / 2], [R, -w / 2], [R, w / 2], [R * .8, w / 2], [R * .8, -w / 2]], 12, m, cl, true); G.iron.lathe([[0, -w * .7], [R * .24, -w * .7], [R * .2, w * .9], [0, w]], 7, m, cl);
  for (let i = 0; i < n; i++) G.det.box(R * .84, w * .5, R * .13, mulM(m, mulM(M(0, 0, 0, 0, i / n * 6.283, 0), M(R * .42, 0, 0))), cl, 0, i + 1);
}
export const bag = (G, m, cl = v(G, G.c.bag, .26), L = .46, w = .27, h = .2) => { G.soft.box(L, h, w, m, cl, .1); };

export const PROP = {
  helmet(G, m) { const c = v(G, G.key === 'dune' ? G.c.pale : G.c.paint, .2).multiplyScalar(1.15); G.iron.lathe([[.155, 0], [.13, .035], [.12, .08], [.075, .125], [0, .14]], 9, m, c); },
  skull(G, m) { skull(G.det, m, 1.15 + G.r() * .3, G.c.bone, DARK); },
  bones(G, m) { for (let i = 0; i < 3; i++) bone(G.det, mulM(m, M(-.12 + i * .1, .03, -.14 + G.r() * .1, PI / 2, G.r() * 2 - 1, 0)), .3, G.c.bone); },
  cases(G, m) { const c = col(0x7a5a2a); for (let i = 0; i < 5; i++) { const x = (G.r() - .5) * .5, z = (G.r() - .5) * .4, a = G.r() * 6.3; if (i > 2) G.iron.lathe([[.045, 0], [.045, .02], [.036, .03], [.034, .22], [.02, .22], [0, .05]], 7, mulM(m, M(x, 0, z)), c); else rod(G.iron, m, [x, .04, z], [x + cos(a) * .24, .04, z + sin(a) * .24], .038, c, 7); } },
  ammo(G, m) { const c = v(G, G.c.wood, .2); G.det.box(.5, .2, .3, mulM(m, M(0, .1, 0)), c, .012, 2); for (const s of [-1, 1]) G.iron.box(.03, .21, .32, mulM(m, M(s * .16, .105, 0)), G.c.metal); G.det.box(.5, .025, .3, mulM(m, M(-.02, .25, -.13, -.9, 0, 0)), c, 0, 4); rod(G.iron, m, [-.16, .22, .05], [.12, .22, .06], .035, col(0x7a5a2a)); },
  wire(G, m, L = .8, R = .17) { const n = Math.round(L / .1), c = G.c.rust, S = 9; for (let k = 0; k < n * S; k++) { const a = k / S * 6.283, b = (k + 1) / S * 6.283, x = -L / 2 + k / (n * S) * L; rod(G.iron, m, [x, R + sin(a) * R, cos(a) * R], [x + L / (n * S), R + sin(b) * R, cos(b) * R], .009, c, 3); } },
  ladder(G, m, L = 1.2) { const c = v(G, G.c.wood); for (const s of [-1, 1]) G.det.box(L, .05, .05, mulM(m, M(0, .03, s * .15)), c, 0, 2); for (let i = 0; i < 5; i++) if (i !== 3) G.det.box(.04, .03, .34, mulM(m, M(-L / 2 + .14 + i * (L - .28) / 4, .05, 0)), c, 0, 3); },
  boots(G, m) { for (const s of [-1, 1]) { const q = mulM(m, M(s * .07, 0, s * .03, 0, s * .3, 0)); G.det.box(.09, .06, .22, mulM(q, M(0, .03, .04)), DARK, .015); G.det.box(.085, .17, .09, mulM(q, M(0, .1, -.03)), col(0x2a2018), .015); } },
  bedroll(G, m) { const c = v(G, G.c.cloth, .2); rod(G.soft, m, [-.26, .1, 0], [.26, .1, 0], .1, c, 8); for (const s of [-1, 1]) G.det.box(.03, .21, .21, mulM(m, M(s * .15, .1, 0)), G.c.metal, .04); },
  jerrycan(G, m) { const c = v(G, G.c.rust.clone().lerp(G.c.paint, .5), .2); G.iron.box(.24, .32, .11, mulM(m, M(0, .16, 0)), c, .03); G.iron.box(.13, .03, .03, mulM(m, M(-.02, .355, 0)), c); rod(G.iron, m, [.08, .3, 0], [.12, .37, 0], .025, G.c.metal, 5); G.iron.box(.18, .02, .12, mulM(m, M(0, .16, 0, 0, 0, .8)), c); },
  barrel(G, m, cl) { const c = cl || v(G, G.c.rust, .25); G.iron.lathe([[0, 0], [.17, 0], [.175, .14], [.19, .15], [.175, .16], [.175, .3], [.19, .31], [.175, .32], [.17, .46], [.15, .46], [.15, .44], [0, .44]], 10, m, c); },
  chain(G, m, L = .7) { for (let i = 0; i < L / .07; i++) { const x = -L / 2 + i * .07; G.iron.box(.09, .02, .045, mulM(m, M(x, .02, sin(i * .5) * .08, i & 1 ? .8 : 0, cos(i * .5) * .5, 0)), G.c.rust, .006); } },
  anchor(G, m, s = 1) { const c = G.c.rust, q = mulM(m, M(0, 0, 0, 0, 0, 0, s)); rod(G.iron, q, [0, .06, -.3], [0, .06, .3], .03, c); rod(G.iron, q, [-.16, .06, -.22], [.16, .06, -.22], .022, c); for (const e of [-1, 1]) { rod(G.iron, q, [0, .06, .32], [e * .2, .06, .2], .032, c); rod(G.iron, q, [e * .2, .06, .2], [e * .25, .07, .06], .032, c, 5, .01); } G.iron.lathe([[.05, 0], [.07, .02], [.05, .04], [.05, 0]], 8, mulM(q, M(0, .05, -.36)), c); },
  buoy(G, m) { G.iron.lathe([[0, 0], [.16, .02], [.24, .14], [.2, .27], [.06, .36], [.05, .5], [0, .5]], 9, m, v(G, col(0x7a3a26), .2)); for (let i = 0; i < 3; i++) rod(G.iron, m, [cos(i * 2.1) * .18, .26, sin(i * 2.1) * .18], [0, .62, 0], .014, G.c.metal, 4); },
  net(G, m) { const c = G.c.cloth; for (let i = 0; i < 9; i++) G.soft.box(.2 + G.r() * .2, .08, .16 + G.r() * .16, mulM(m, M((G.r() - .5) * .5, .04 + G.r() * .08, (G.r() - .5) * .4, G.r() * .4, G.r() * 3, 0)), v(G, c, .3), .03); for (let i = 0; i < 4; i++) G.det.lathe([[0, -.05], [.05, -.02], [.05, .02], [0, .05]], 6, mulM(m, M((G.r() - .5) * .6, .13, (G.r() - .5) * .45)), col(0x9a6a3a)); },
  birch(G, m, L = .9) { const c = col(0xa8a698); for (let i = 0; i < 3; i++) { const z = i < 2 ? (i - .5) * .22 : 0, y = i < 2 ? .1 : .27; rod(G.det, m, [-L / 2, y, z], [L / 2, y, z + .02], .1, v(G, c, .1), 7); for (let k = 0; k < 4; k++) G.det.box(.03, .02, .09, mulM(m, M(-L / 2 + .1 + G.r() * (L - .2), y + .096, z)), DARK); } },
  sled(G, m) { const c = G.c.wood; for (const s of [-1, 1]) { G.det.box(.8, .035, .04, mulM(m, M(0, .02, s * .17)), c, 0, 1); G.det.box(.2, .035, .04, mulM(m, M(.45, .08, s * .17, 0, 0, .7)), c, 0, 1); } for (let i = 0; i < 5; i++) G.det.box(.1, .03, .42, mulM(m, M(-.32 + i * .16, .12, 0)), v(G, c, .2), 0, i); PROP.bedroll(G, mulM(m, M(-.05, .13, 0, 0, 1.57, 0))); },
  ingots(G, m) { const c = v(G, col(0x6c655e), .1); for (let i = 0; i < 6; i++) { const t = i < 3 ? 0 : i < 5 ? 1 : 2; put(G.iron, slabOf([[-.17, -.05], [.17, -.05], [.17, .05], [-.17, .05]], .08, { tx: .85, tz: .6 }), mulM(m, M(0, t * .08, (i - [1, 3.5, 5][t]) * .125)), c); } },
  tools(G, m) { G.det.box(.6, .035, .035, mulM(m, M(0, .03, 0, 0, .3, 0)), G.c.wood, 0, 1); G.iron.box(.2, .02, .16, mulM(m, M(.32, .03, -.1, 0, .3, 0)), G.c.metal, .005); G.det.box(.44, .035, .035, mulM(m, M(-.03, .05, .02, 0, -.6, 0)), G.c.wood, 0, 1); G.iron.box(.08, .09, .2, mulM(m, M(.16, .06, .16, 0, -.6, 0)), G.c.metal, .01); },
  planks(G, m) { for (let i = 0; i < 3; i++) G.det.box(.72 - i * .08, .035, .12, mulM(m, M((G.r() - .5) * .1, .02 + i * .035, (G.r() - .5) * .24, 0, (G.r() - .5) * .7, 0)), v(G, G.c.wood, .25), .006, i + 1); },
  plate(G, m) { const w = .5 + G.r() * .2, d = .44 + G.r() * .2; G.iron.box(w, .03, d, mulM(m, M(0, .015, 0)), v(G, G.c.rust, .25), .008); for (const i of [-1, 0, 1]) for (const k of [-1, 1]) G.iron.box(.04, .02, .04, mulM(m, M(i * (w / 2 - .06), .035, k * (d / 2 - .055))), G.c.metal); },
  wheel(G, m) { wheel(G, mulM(m, M(0, .06, 0, .12, 0, .1)), .3, 6, v(G, G.c.wood, .1)); },
  bucket(G, m) { G.iron.lathe([[.085, 0], [.125, .22], [.14, .225], [.11, .21], [.07, .03], [0, .03]], 9, m, v(G, G.c.rust)); },
  // a mound, a stake and whatever they had to hang on it; the mark is a bent nail, a lantern hook, a knot, a key ring or a crucible cup
  grave(G, m) { const c = v(G, G.c.dress, .1); G.soft.lathe([[.42, 0], [.36, .07], [.2, .14], [0, .16]], 8, mulM(m, M(0, 0, .1, 0, 0, 0)), c); const w = G.c.wood; G.det.box(.07, .75, .05, mulM(m, M(0, .36, -.25, 0, 0, G.r() * .24 - .12)), w, .01, 2); G.det.box(.36, .07, .04, mulM(m, M(0, .5, -.22, 0, 0, .12)), w, .01, 3);
    G.iron.lathe([[.06, 0], [.08, .015], [.06, .03], [.06, 0]], 7, mulM(m, M(.02, .52, -.17, PI / 2, 0, 0)), G.c.rust); if (G.r() < .8) PROP.helmet(G, mulM(m, M(-.02, .7, -.25, .2, 0, .15))); },
  rib(G, m, s = 1) { put(G.det, kitSweep([[0, 0, .5 * s], [0, .7 * s, .62 * s], [0, 1.25 * s, .3 * s], [0, 1.42 * s, -.05 * s]], .085 * s, .03 * s, { seg: 5, steps: 6 }), m, v(G, G.c.bone, .12)); },
  tent(G, m) { const c = v(G, G.c.cloth, .1); for (const s of [-1, 1]) G.soft.quad([-.8, 1.1, 0], [.8, .95, 0], [.75, .15, s * .8], [-.7, .1, s * .75], [0, .6, s], c); },
};
/* what turns up on wall tops in each biome; repeats are weights */
export const TOPS = {
  trench: ['helmet', 'cases', 'ammo', 'planks', 'skull', 'bones', 'boots', 'bedroll', 'tools', 'plate', 'bucket', 'wire'],
  rime: ['birch', 'helmet', 'jerrycan', 'ammo', 'sled', 'bedroll', 'tools', 'cases', 'skull'],
  tide: ['net', 'chain', 'buoy', 'anchor', 'barrel', 'planks', 'chain', 'cases', 'helmet', 'bones'],
  dune: ['skull', 'jerrycan', 'bones', 'bedroll', 'cases', 'helmet', 'plate', 'ammo', 'wheel'],
  pyre: ['ingots', 'tools', 'chain', 'plate', 'bucket', 'ingots', 'cases', 'barrel', 'skull'],
};

/* ================= dead machines ================= */
export function fieldGun(G, m, L = 1.7, s = 1) { // wheels, shield, barrel along +X, split trail behind
  const c = v(G, G.c.paint).lerp(G.c.rust, .35), q = mulM(m, M(0, 0, 0, 0, 0, 0, s)); for (const e of [-1, 1]) { wheel(G, mulM(q, M(0, .3, e * .33, PI / 2, 0, 0)), .3, 7, v(G, G.c.wood, .1), .07); G.iron.box(L * .5, .08, .08, mulM(q, M(-L * .25, .13, e * .13, 0, e * .16, .2)), c, .01); }
  rod(G.iron, q, [0, .3, -.33], [0, .3, .33], .05, G.c.metal); G.iron.box(.05, .5, .66, mulM(q, M(.1, .55, 0, 0, 0, .18)), c, .012); G.iron.box(.05, .2, .3, mulM(q, M(.14, .86, .15, 0, 0, .3)), c, .012); G.iron.box(.4, .17, .18, mulM(q, M(-.12, .52, 0, 0, 0, .1)), G.c.metal, .03);
  rod(G.iron, q, [0, .54, 0], [L * .56, .66, 0], .062, c, 8, .05); rod(G.iron, q, [L * .5, .647, 0], [L * .58, .665, 0], .075, G.c.metal, 8); rod(G.iron, q, [0, .44, 0], [L * .3, .51, 0], .04, G.c.metal, 6);
}
function tracks(G, m, L, h, w, z, c) { for (const s of [-1, 1]) { profile(G.iron, mulM(m, M(0, 0, s * z)), [[-L / 2 + .06, h * .55], [-L / 2 + .16, h], [L / 2 - .16, h], [L / 2 - .02, h * .6], [L / 2 - .2, 0], [-L / 2 + .2, 0]], w, G.c.metal); const n = Math.round(L / .3); for (let i = 0; i < n; i++) G.iron.lathe([[h * .38, 0], [h * .36, .03], [h * .12, .05], [0, .05]], 8, mulM(m, M(-L / 2 + .24 + i * (L - .48) / max(1, n - 1), h * .42, s * (z + w / 2 - .005), s * PI / 2, 0, 0)), v(G, c, .2)); for (let x = -L / 2 + .2; x < L / 2 - .15; x += .11) G.iron.box(.07, .025, w + .03, mulM(m, M(x, h + .008, s * z)), G.c.metal); } }
export const HULL = {
  trench(G, m, L) { const c = v(G, G.c.paint).lerp(G.c.rust, .3), t = min(L, 1.9); tracks(G, m, L, .4, .2, .34, c); G.iron.box(L - .16, .26, .5, mulM(m, M(-.02, .4, 0)), c, .02); G.iron.box(.5, .04, .72, mulM(m, M(L / 2 - .24, .5, 0, 0, 0, -.42)), c, .01);
    G.iron.box(t * .5, .035, .1, mulM(m, M(-.1, .46, .44, .5, 0, .06)), G.c.rust, .008); const q = mulM(m, M(-L * .06, .54, 0, .05, .5, -.09)); G.iron.box(.62, .27, .52, mulM(q, M(0, .14, 0)), c, .035); G.iron.box(.14, .2, .26, mulM(q, M(.36, .14, 0)), G.c.metal, .02); rod(G.iron, q, [.4, .15, 0], [max(.62, L * .55), .02, 0], .05, c, 8, .042); G.iron.lathe([[.13, 0], [.13, .06], [.1, .06], [.1, .02], [0, .02]], 8, mulM(q, M(-.1, .27, .05)), G.c.metal); G.iron.box(.22, .03, .22, mulM(q, M(-.27, .36, .05, 0, 0, 1)), c); G.det.box(.12, .005, .12, mulM(q, M(-.1, .3, .05)), DARK); },
  rime(G, m, L) { const c = v(G, G.c.paint).lerp(col(0x9aa49c), .35); tracks(G, m, L, .36, .26, .33, c); profile(G.iron, mulM(m, M(0, .26, 0)), [[-L / 2 + .06, 0], [-L / 2 + .2, .24], [L / 2 - .45, .24], [L / 2 - .04, 0]], .6, c); const q = mulM(m, M(L * .05, .5, 0, -.04, -.5, .06)); G.iron.lathe([[.36, 0], [.38, .08], [.3, .2], [.16, .27], [0, .28]], 11, q, c); rod(G.iron, q, [.3, .12, 0], [max(.6, L * .5), .05, 0], .055, c, 8, .045); G.iron.lathe([[.1, .24], [.1, .31], [0, .32]], 7, mulM(q, M(-.06, 0, .06)), G.c.metal);
    rod(G.det, m, [-L * .4, .46, .42], [L * .2, .46, .42], .07, G.c.wood, 6); G.soft.lathe([[.31, .19], [.24, .26], [.12, .31], [0, .325]], 9, mulM(q, M(-.05, 0, -.05)), G.c.dress); G.soft.box(L * .4, .09, .56, mulM(m, M(-L * .28, .53, 0)), v(G, G.c.dress, .05), .06); G.soft.box(L * .5, .05, .28, mulM(m, M(.05, .39, -.33)), G.c.dress, .025); },
  tide(G, m, L) { const c = v(G, G.c.paint).lerp(G.c.rust, .22); tracks(G, m, L * .94, .32, .18, .34, c); G.iron.box(L - .2, .34, .56, mulM(m, M(0, .4, 0)), c, .05); for (let x = -L / 2 + .25; x < L / 2 - .15; x += .2) G.iron.box(.035, .035, .59, mulM(m, M(x, .5, 0)), G.c.metal); for (const s of [-1, 1]) for (let i = 0; i < Math.round(L / .5); i++) { G.iron.lathe([[.08, 0], [.08, .02], [.055, .025], [.055, .008], [0, .008]], 9, mulM(m, M(-L / 2 + .35 + i * .5, .4, s * .28, s * PI / 2, 0, 0)), G.c.rust); }
    const q = mulM(m, M(-L * .1, .57, 0, 0, .7, .07)); G.iron.lathe([[.27, 0], [.27, .2], [.24, .24], [0, .25]], 10, q, c); rod(G.iron, q, [.2, .12, .05], [.62, .06, .05], .035, G.c.metal, 7); rod(G.iron, q, [.2, .12, -.06], [.58, .1, -.06], .035, G.c.metal, 7); rod(G.iron, m, [-L * .36, .56, .16], [-L * .4, 1.0, .1], .05, G.c.rust, 7); for (let i = 0; i < 7; i++) G.soft.box(.05 + G.r() * .06, .02, .3 + G.r() * .5, mulM(m, M((G.r() - .5) * (L - .3), .585, (G.r() - .5) * .3, 0, G.r() - .5, 0)), v(G, G.c.dress, .3), .008); PROP.chain(G, mulM(m, M(L * .28, .57, .1, 0, .6, 0)), .5); },
  dune(G, m, L) { const c = v(G, G.c.paint).lerp(G.c.rust, .2), h = .72; for (const s of [-1, 1]) { profile(G.iron, mulM(m, M(0, 0, s * .35)), [[-L / 2 + .04, .2], [-L / 2 + .3, h - .06], [L * .2, h], [L / 2 - .02, h * .62], [L / 2 - .24, 0], [-L / 2 + .3, 0]], .2, c); for (let x = -L / 2 + .36; x < L / 2 - .3; x += .13) G.iron.box(.09, .03, .23, mulM(m, M(x, h - .03, s * .35, 0, 0, .04)), G.c.metal); G.iron.box(.42, .24, .12, mulM(m, M(.02, .4, s * .46)), c, .03); }
    G.iron.box(L * .66, .42, .5, mulM(m, M(-.05, .34, 0)), c, .03); G.iron.box(.4, .24, .44, mulM(m, M(L * .1, .68, 0, 0, 0, -.05)), c, .035); rod(G.iron, m, [.1, .4, .46], [.62, .36, .47], .045, G.c.metal, 7); G.soft.quad([-L * .42, .76, -.42], [-.02, .84, -.4], [.02, .72, .42], [-L * .38, .58, .46], [0, 1, 0], v(G, G.c.cloth, .1)); G.soft.lathe([[.5, 0], [.36, .16], [.16, .3], [0, .34]], 9, mulM(m, M(-L / 2 + .42, 0, .12)), G.c.dress); PROP.jerrycan(G, mulM(m, M(L * .3, .66, -.2, 0, .4, 0))); },
  pyre(G, m, L) { const c = v(G, G.c.paint).lerp(col(0x5a5048), .4); tracks(G, m, L, .38, .2, .35, c); G.iron.box(L - .24, .5, .58, mulM(m, M(-.03, .5, 0)), c, .06); G.iron.box(.36, .3, .5, mulM(m, M(-L * .22, .85, 0, 0, 0, .06)), c, .05); for (const s of [-1, 1]) G.iron.lathe([[.08, 0], [.08, .34], [.11, .35], [.11, .42], [.07, .42], [.07, .3], [0, .3]], 8, mulM(m, M(-L * .36, .72, s * .16, .1 * s, 0, .16)), G.c.rust);
    G.det.box(.34, .3, .02, mulM(m, M(L * .1, .48, .295)), DARK); for (let i = 0; i < 4; i++) G.iron.box(.025, .3, .03, mulM(m, M(L * .1 - .12 + i * .08, .48, .305)), G.c.rust); G.glow.box(.3, .05, .012, mulM(m, M(L * .1, .36, .3)), col(0xff4a10).multiplyScalar(.55)); rod(G.iron, m, [L * .2, .66, .02], [L / 2 - .05, .5, .1], .08, c, 9, .07); for (let i = 0; i < 4; i++) G.iron.box(.03, .5, .62, mulM(m, M(-L / 2 + .3 + i * (L - .6) / 3, .5, 0)), G.c.metal, .01); },
};
function lorry(G, m, L) { const c = v(G, G.c.paint).lerp(G.c.rust, .4), w = G.c.wood, cab = L / 2 - .5; for (const e of [-1, 1]) for (const x of [-L / 2 + .35, L / 2 - .3]) if (e > 0 || x < 0) wheel(G, mulM(m, M(x, .22, e * .4, PI / 2, 0, 0)), .22, 6, G.c.metal, .1); else G.iron.lathe([[0, 0], [.2, 0], [.2, .08], [0, .08]], 9, mulM(m, M(x + .1, .02, -.36)), G.c.metal);
  G.iron.box(L - .1, .1, .5, mulM(m, M(0, .3, 0, .06, 0, 0)), G.c.metal, .01); G.iron.box(.42, .3, .48, mulM(m, M(L / 2 - .24, .48, 0, .06, 0, -.03)), c, .05); G.iron.box(.36, .5, .74, mulM(m, M(cab - .12, .6, 0, .06, 0, 0)), c, .03); G.det.box(.02, .18, .56, mulM(m, M(cab + .066, .7, 0, .06, 0, 0)), DARK);
  const bl = L - 1.0, bx = -L / 2 + bl / 2 + .06; G.det.box(bl, .05, .8, mulM(m, M(bx, .4, 0, .06, 0, 0)), w, .01, 2); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) if (s > 0 || i < 1) G.det.box(bl, .12, .03, mulM(m, M(bx, .5 + i * .15, s * .4 - .02, .06, 0, 0)), v(G, w, .2), .006, i + 3);
  for (let i = 0; i < 3; i++) put(G.iron, kitSweep([[0, .42, .39], [0, .85, .34], [0, .98, 0], [0, .85, -.36], [0, .42, -.41]], .018, .018, { seg: 4, steps: 8 }), mulM(m, M(bx - bl / 2 + .06 + i * (bl - .12) / 2, 0, 0)), G.c.metal); const t = v(G, G.key === 'rime' ? G.c.dress : G.c.cloth, .1); G.soft.quad([bx - bl / 2, .98, 0], [bx + bl * .16, .97, .02], [bx + bl * .1, .84, .37], [bx - bl / 2, .8, .37], [0, 1, .4], t); G.soft.quad([bx - bl / 2, .98, 0], [bx + bl * .34, .97, 0], [bx + bl * .4, .82, -.37], [bx - bl / 2, .84, -.37], [0, 1, -.4], t); PROP.cases(G, mulM(m, M(bx + bl * .24, .43, .1))); }
function siegeGun(G, m, L) { const c = v(G, G.c.paint).lerp(G.c.rust, .45); G.iron.box(L - .3, .16, .66, mulM(m, M(-.05, .16, 0)), G.c.metal, .03); for (const s of [-1, 1]) profile(G.iron, mulM(m, M(-.1, .22, s * .3)), [[-L * .4, 0], [-L * .1, .5], [L * .12, .54], [L * .34, 0]], .08, c); const a = [-L * .36, .5, 0], b = [L / 2 - .02, .86, 0]; rod(G.iron, m, a, b, .19, c, 11, .11); rod(G.iron, m, a, [-L * .1, .6, 0], .23, G.c.metal, 11, .2); rod(G.iron, m, [L / 2 - .16, .826, 0], [L / 2, .865, 0], .14, G.c.metal, 11, .14); G.iron.box(.1, .4, .4, mulM(m, M(-L * .38, .48, 0, 0, 0, .14)), c, .04); wheel(G, mulM(m, M(-L * .16, .52, .37, PI / 2, 0, 0)), .16, 5, G.c.rust, .04); for (let i = 0; i < 3; i++) rod(G.iron, m, [-.2 + i * .24, .08, .43], [-.2 + i * .24, .42, .43], .06, col(0x6a4e28), 7, .02); }
// W cells: a run of n cells centred on (cx, cz), along X or Z. A scorched, drifted-in base fills the cells so that the cover's true outline is plain.
export function wreckRun(G, cx, cz, n, alongZ, spill) {
  const r = G.r, flip = r() < .5 ? PI : 0, m = M(cx, 0, cz, 0, (alongZ ? PI / 2 : 0) + flip, 0), base = v(G, G.key === 'rime' || G.key === 'dune' ? G.c.dress : G.c.dress.clone().lerp(DARK, .25), .06), q = r();
  put(G.soft, slabOf([[-n / 2 + .02, -.4], [-n / 2 + .12, -.49], [n / 2 - .14, -.48], [n / 2 - .02, -.38], [n / 2 - .03, .4], [n / 2 - .16, .49], [-n / 2 + .15, .48], [-n / 2 + .02, .38]], .2, { c: .1 }), m, base);
  const up = mulM(m, M(0, .1, 0, 0, (r() - .5) * .06, (r() - .5) * .05)), L = n - .06;
  if (n === 1) { if (q < .45) { fieldGun(G, mulM(up, M(-.08, .02, 0)), .95, .98); bag(G, mulM(up, M(.3, .16, .36))); bag(G, mulM(up, M(.32, .16, -.34))); } else { const t = mulM(up, M(0, 0, 0, 0, 0, 0)); HULL[G.key](G, t, .97); } }
  else if (n === 2) { q < .5 ? HULL[G.key](G, up, L) : q < .72 ? lorry(G, up, L) : q < .88 ? siegeGun(G, up, L) : (fieldGun(G, mulM(up, M(-.1, 0, 0)), 1.75, 1.05), PROP.ammo(G, mulM(up, M(-.62, .1, .28)))); }
  else { q < .4 ? siegeGun(G, up, L) : q < .75 ? lorry(G, up, L) : (HULL[G.key](G, mulM(up, M(-.45, 0, 0)), 2), fieldGun(G, mulM(up, M(L / 2 - .5, 0, 0, 0, 2.6, 0)), 1, .95)); }
  for (let i = 0; i < n + 1; i++) { const p = PROP[TOPS[G.key][floor(r() * TOPS[G.key].length)]], s = r() < .5 ? -1 : 1; if (p !== PROP.wire && p !== PROP.sled && p !== PROP.birch) p(G, mulM(m, M((r() - .5) * (n - .5), .19, s * .36, 0, r() * 6, 0, .72))); }
}

/* ================= flat litter ================= */
/* k = { raised, at, R, r, blob, stain, each, near, mid } from the floor bake. Colours are dull on purpose: nothing down here may look like cover, a mine or a foe. */
const line = (g, p, w) => { g.lineWidth = w; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); };
const FLAT = {
  helmet(k, p, c = '58,56,44') { k.raised(p, g => { g.beginPath(); g.ellipse(0, 0, .145, .12, 0, 0, 7); g.fill(); }, `rgb(${c})`, 46); k.at(p, (g, e) => { if (e) return; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = .02; g.beginPath(); g.ellipse(0, 0, .105, .085, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(200,190,160,.18)'; g.beginPath(); g.ellipse(-.03, -.03, .05, .03, .5, 0, 7); g.fill(); g.fillStyle = 'rgba(10,8,6,.8)'; g.beginPath(); g.arc(.05, .02, .02, 0, 7); g.fill(); }); },
  cases(k, p) { for (let i = 0; i < 4 + k.r() * 4; i++) { const q = { x: p.x + k.R(-.3, .3), y: p.y + k.R(-.3, .3), a: k.r() * 6.3 }; k.raised(q, g => g.fillRect(-.085, -.02, .17, .04), 'rgb(104,82,44)', 36); } },
  wire(k, p, c = '66,44,30') { k.raised(p, g => { for (let i = 0; i < 5; i++) { g.lineWidth = .014; g.beginPath(); g.ellipse((i - 2) * .11, .02 * (i % 2), .1, .15, .2, 0, 7); g.stroke(); } line(g, [[-.4, .1], [-.1, .02], [.2, -.05], [.5, .05]], .012); }, `rgb(${c})`, 24); },
  ladder(k, p) { k.raised(p, g => { for (const s of [-.14, .14]) line(g, [[-.6, s], [.6, s]], .045); for (let i = 0; i < 6; i++) if (i !== 2) line(g, [[-.5 + i * .2, -.15], [-.5 + i * .2, .15]], .035); }, 'rgb(78,58,36)', 34); },
  boots(k, p) { for (const s of [0, 1]) k.raised({ x: p.x + s * .16, y: p.y + s * .07, a: p.a + s * 1.1 }, g => { g.beginPath(); g.ellipse(0, 0, .11, .042, 0, 0, 7); g.fill(); g.fillRect(-.12, -.045, .1, .085); }, 'rgb(38,29,21)', 40); },
  bedroll(k, p, c = '78,70,50') { k.raised(p, g => { g.fillRect(-.24, -.085, .48, .17); }, `rgb(${c})`, 40); k.at(p, (g, e) => { g.fillStyle = e ? 'rgb(140,0,0)' : 'rgba(20,14,8,.7)'; g.fillRect(-.14, -.085, .03, .17); g.fillRect(.11, -.085, .03, .17); g.fillStyle = 'rgba(0,0,0,.2)'; if (!e) g.fillRect(-.24, .03, .48, .05); }); },
  bones(k, p, c = '142,122,84') { for (let i = 0; i < 1 + floor(k.r() * 3); i++) { const q = { x: p.x + k.R(-.18, .18), y: p.y + k.R(-.18, .18), a: k.r() * 6.28 }, L = k.R(.1, .17); k.raised(q, g => { line(g, [[-L, 0], [L, .015]], .034); for (const s of [-1, 1]) for (const t of [-1, 1]) { g.beginPath(); g.arc(s * L, t * .02, .027, 0, 7); g.fill(); } }, `rgb(${c})`, 40); } },
  skull(k, p, c = '150,132,96') { k.raised(p, g => { g.beginPath(); g.arc(0, 0, .085, 0, 7); g.fill(); g.fillRect(-.045, .05, .09, .07); }, `rgb(${c})`, 44); k.at(p, (g, e) => { g.fillStyle = e ? 'rgb(90,0,0)' : 'rgb(20,15,11)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * .034, .018, .021, 0, 7); g.fill(); } }); },
  anchor(k, p) { k.raised(p, g => { line(g, [[0, -.36], [0, .34]], .055); line(g, [[-.18, -.25], [.18, -.25]], .04); g.lineWidth = .06; g.beginPath(); g.arc(0, .06, .28, .35, 2.8); g.stroke(); g.lineWidth = .025; g.beginPath(); g.arc(0, -.4, .05, 0, 7); g.stroke(); }, 'rgb(74,48,34)', 40); },
  chain(k, p) { const n = 12 + floor(k.r() * 12), b = k.R(-.5, .5); k.raised(p, g => { for (let i = 0; i < n; i++) { g.save(); g.translate((i - n / 2) * .075, sin(i * .4) * b * .4); g.rotate(cos(i * .4) * b); g.lineWidth = .016; g.beginPath(); g.ellipse(0, 0, .042, i & 1 ? .006 : .024, 0, 0, 7); g.stroke(); g.restore(); } }, 'rgb(74,52,38)', 34); },
  net(k, p) { const w = k.R(.4, .7), h = k.R(.3, .5), s = k.r() * 9; k.raised(p, g => { for (let i = -6; i <= 6; i++) { const f = i / 6, q = Math.sqrt(1 - f * f * .8); line(g, [[f * w, -h * q], [f * w + .05 * sin(i + s), 0], [f * w, h * q]], .011); line(g, [[-w * q, f * h], [0, f * h + .05 * sin(i * 2 + s)], [w * q, f * h]], .011); } }, 'rgb(96,92,66)', 16); for (let i = 0; i < 4; i++) k.raised({ x: p.x + k.R(-w, w) * .8, y: p.y + k.R(-h, h) * .8, a: 0 }, g => { g.beginPath(); g.arc(0, 0, .035, 0, 7); g.fill(); }, 'rgb(120,82,50)', 30); },
  kelp(k, p) { for (let i = 0; i < 5; i++) { const a = p.a + k.R(-.7, .7), L = k.R(.3, .8), b = k.R(-.2, .2); k.raised({ ...p, a }, g => { g.lineWidth = .035; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * .3, b, L * .6, -b, L, b); g.stroke(); }, `rgb(${36 + i * 4},${52 + i * 4},28)`, 12); } },
  fish(k, p) { k.raised(p, g => { line(g, [[-.2, 0], [.16, 0]], .02); for (let i = 0; i < 6; i++) { const h = .07 * (1 - abs(i - 2) / 6); line(g, [[-.12 + i * .045, -h], [-.12 + i * .045, h]], .012); } g.beginPath(); g.moveTo(.24, 0); g.lineTo(.14, -.05); g.lineTo(.14, .05); g.fill(); line(g, [[-.26, -.06], [-.2, 0], [-.26, .06]], .018); }, 'rgb(140,138,112)', 26); },
  birch(k, p) { const L = k.R(.7, 1.3); k.raised(p, g => { g.fillRect(-L / 2, -.055, L, .11); line(g, [[L * .1, 0], [L * .3, .2]], .035); }, 'rgb(150,150,140)', 44); k.at(p, (g, e) => { if (e) return; g.fillStyle = 'rgba(22,20,18,.8)'; for (let i = 0; i < L * 9; i++) g.fillRect(-L / 2 + k.r() * L, k.R(-.05, .02), .03, k.R(.02, .05)); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-L / 2, .025, L, .03); }); },
  sled(k, p) { k.raised(p, g => { for (const s of [-.17, .17]) line(g, [[-.45, s], [.42, s], [.52, s * .8]], .035); for (let i = 0; i < 5; i++) g.fillRect(-.36 + i * .16, -.19, .1, .38); }, 'rgb(74,56,38)', 34); },
  jerrycan(k, p, c = '84,66,42') { k.raised(p, g => { g.fillRect(-.15, -.105, .3, .21); g.fillRect(.15, -.06, .05, .05); }, `rgb(${c})`, 38); k.at(p, (g, e) => { g.strokeStyle = e ? 'rgb(140,0,0)' : 'rgba(0,0,0,.4)'; line(g, [[-.1, -.07], [.1, .07]], .02); line(g, [[-.1, .07], [.1, -.07]], .02); }); },
  ribs(k, p, c = '168,152,116') { const s = k.R(.7, 1.2); k.raised(p, g => { for (let i = 0; i < 6; i++) { const q = s * (1 - abs(i - 2) * .12) * .42; for (const e of [-1, 1]) { g.lineWidth = .04 * s; g.beginPath(); g.moveTo((i - 2.5) * .17 * s, e * .03); g.quadraticCurveTo((i - 2.1) * .17 * s, e * q * .8, (i - 3) * .17 * s, e * q); g.stroke(); } } line(g, [[-.55 * s, 0], [.6 * s, .02]], .055 * s); }, `rgb(${c})`, 34); },
  ingots(k, p) { for (let i = 0; i < 3; i++) k.raised({ x: p.x + k.R(-.2, .2), y: p.y + k.R(-.2, .2), a: p.a + k.R(-.5, .5) }, g => g.fillRect(-.14, -.05, .28, .1), 'rgb(78,74,70)', 42); },
  tools(k, p) { k.raised(p, g => { line(g, [[-.34, 0], [.2, 0]], .035); }, 'rgb(80,58,36)', 32); k.raised(p, g => { g.beginPath(); g.moveTo(.18, -.08); g.lineTo(.36, -.07); g.lineTo(.42, 0); g.lineTo(.36, .07); g.lineTo(.18, .08); g.fill(); }, 'rgb(52,46,42)', 36); },
  grave(k, p, c = '60,45,28') { const s = k.r() * 1e6 | 0; k.raised(p, g => { g.save(); g.scale(1.7, 1); k.blob(g, 0, 0, .3, s, 11, .22); g.restore(); }, `rgb(${c})`, 10); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = { x: p.x + cos(p.a) * cos(a) * .5 - sin(p.a) * sin(a) * .28, y: p.y + sin(p.a) * cos(a) * .5 + cos(p.a) * sin(a) * .28, a }; k.raised(q, g => k.blob(g, 0, 0, .055, s + i, 6, .4), 'rgb(96,88,72)', 22); } k.raised({ x: p.x + .1, y: p.y, a: p.a + .4 }, g => { line(g, [[-.28, 0], [.28, 0]], .06); line(g, [[.12, -.14], [.12, .14]], .05); g.lineWidth = .02; g.beginPath(); g.arc(-.12, 0, .07, 0, 7); g.stroke(); }, 'rgb(82,62,40)', 34); },
  canvas(k, p, c = '150,130,92') { const s = k.r() * 1e6 | 0; k.raised(p, g => k.blob(g, 0, 0, .5, s, 8, .55), `rgb(${c})`, 14); k.at(p, (g, e) => { for (let i = 0; i < 6; i++) { g.strokeStyle = e ? 'rgba(104,0,0,.7)' : i & 1 ? 'rgba(0,0,0,.28)' : 'rgba(255,240,200,.14)'; g.lineWidth = .025; g.beginPath(); g.moveTo(-.25, k.R(-.2, .2)); g.quadraticCurveTo(0, k.R(-.2, .2), .26, k.R(-.2, .2)); g.stroke(); } }); },
  plate(k, p) { const w = k.R(.2, .34), h = k.R(.16, .26); k.raised(p, g => g.fillRect(-w, -h, w * 2, h * 2), 'rgb(62,44,33)', 26); k.at(p, (g, e) => { g.fillStyle = e ? 'rgb(176,0,0)' : 'rgb(92,72,56)'; for (const a of [-1, 0, 1]) for (const b of [-1, 1]) { g.beginPath(); g.arc(a * (w - .045), b * (h - .045), .017, 0, 7); g.fill(); } }); },
  rag(k, p) { FLAT.canvas(k, { ...p }, ['58,30,22', '66,56,38', '44,44,36'][floor(k.r() * 3)]); },
  plank(k, p) { for (let i = 0; i < 2 + floor(k.r() * 2); i++) { const q = { x: p.x + k.R(-.12, .12), y: p.y + k.R(-.12, .12), a: p.a + 1.57 + k.R(-.35, .35) }, L = k.R(.4, .75), c = 34 + floor(k.r() * 16); k.raised(q, g => g.fillRect(-L / 2, -.055, L, .11), `rgb(${c * 2},${c * 1.42},${c})`, 34); k.at(q, (g, e) => { if (e) return; g.fillStyle = 'rgba(12,8,5,.8)'; for (const s of [-1, 1]) g.fillRect(s * (L / 2 - .06) - .01, -.01, .024, .024); g.fillRect(-L / 2, .02, L * k.R(.4, .9), .012); }); } },
  // walkways of slats over the mud
  duckboard(k, p) { const L = 1.6 + floor(k.r() * 4) * .8, a = k.r() < .5 ? 0 : PI / 2, q = { ...p, a: a + k.R(-.05, .05) }; k.raised(q, g => { for (const s of [-.24, .24]) line(g, [[-L / 2, s], [L / 2, s]], .05); }, 'rgb(52,38,24)', 14); for (let x = -L / 2 + .06; x < L / 2; x += .15) if (k.r() > .09) { const c = 56 + floor(k.r() * 26), j = k.R(-.03, .03), t = k.R(-.06, .06); k.raised({ x: q.x + cos(q.a) * x, y: q.y + sin(q.a) * x, a: q.a + t }, g => g.fillRect(-.05, -.34 + j, .1, .68), `rgb(${c * 2},${c * 1.5},${c})`, 30); } },
  // a shallow shell hole, softened by rain: thrown rim, wet bottom
  crater(k, p, c = '44,32,20', rim = '96,74,48', dry = false) { const R = k.R(.4, .75), s = k.r() * 1e6 | 0; k.at(p, (g, e) => { const h = g.createRadialGradient(0, 0, R * .2, 0, 0, R * 1.25); if (e) { h.addColorStop(0, 'rgba(98,0,0,.9)'); h.addColorStop(.62, 'rgba(112,0,0,.8)'); h.addColorStop(.75, 'rgba(158,0,0,.8)'); h.addColorStop(1, 'rgba(128,0,0,0)'); } else { h.addColorStop(0, `rgba(${c},.9)`); h.addColorStop(.6, `rgba(${c},.75)`); h.addColorStop(.76, `rgba(${rim},.7)`); h.addColorStop(1, `rgba(${rim},0)`); } g.fillStyle = h; k.blob(g, 0, 0, R * 1.35, s, 14, .3); if (!dry) { g.fillStyle = e ? 'rgba(100,170,0,.9)' : 'rgba(30,24,16,.7)'; k.blob(g, 0, R * .06, R * .5, s + 3, 10, .3); } }); for (let i = 0; i < 9; i++) { const a = k.r() * 6.3, d = R * k.R(1, 1.7); k.raised({ x: p.x + cos(a) * d, y: p.y + sin(a) * d, a }, g => k.blob(g, 0, 0, k.R(.03, .06), s + i, 6, .4), `rgb(${rim})`, 20); } },
  rail(k, p) { const L = 3 + floor(k.r() * 4); k.raised(p, g => { for (let x = 0; x < L; x += .4) g.fillRect(x - L / 2, -.42, .15, .84); }, 'rgb(44,32,24)', 8); k.raised(p, g => { for (const s of [-.27, .27]) line(g, [[-L / 2, s], [L / 2, s]], .05); }, 'rgb(88,70,58)', 26); },
  mould(k, p) { k.raised(p, g => g.fillRect(-.36, -.26, .72, .52), 'rgb(50,42,38)', 18); k.at(p, (g, e) => { g.fillStyle = e ? 'rgb(90,0,0)' : 'rgb(22,17,15)'; for (const s of [-1, 0, 1]) g.fillRect(s * .22 - .08, -.19, .16, .38); }); },
};
const NEAR = {
  trench: ['plank', 'cases', 'helmet', 'bones', 'wire', 'boots', 'bedroll', 'rag', 'skull', 'ladder', 'tools', 'cases', 'grave', 'wire', 'bones'],
  rime: ['birch', 'cases', 'helmet', 'boots', 'bedroll', 'jerrycan', 'sled', 'skull', 'birch', 'tools', 'bones', 'grave'],
  tide: ['kelp', 'net', 'chain', 'anchor', 'fish', 'kelp', 'plate', 'chain', 'helmet', 'cases', 'plank', 'bones', 'fish'],
  dune: ['bones', 'ribs', 'canvas', 'jerrycan', 'skull', 'cases', 'helmet', 'bedroll', 'boots', 'grave', 'bones', 'canvas'],
  pyre: ['ingots', 'tools', 'chain', 'plate', 'cases', 'mould', 'bones', 'plate', 'helmet', 'skull', 'ingots', 'boots'],
};
const TINT = { dune: { helmet: '128,104,66', bones: '196,178,136', skull: '204,188,148', grave: '150,118,72', bedroll: '132,112,76', jerrycan: '116,86,50' }, rime: { helmet: '62,68,64', bones: '156,152,134', skull: '160,158,142', grave: '132,146,158', bedroll: '70,72,62', jerrycan: '64,70,62' }, tide: { helmet: '56,72,68', bones: '146,146,120', skull: '150,150,126' }, pyre: { helmet: '52,44,40', bones: '112,100,84', skull: '120,108,92' } };
export function litterBase(k, key) { // goes under the stains
  if (key === 'trench') { k.each(7, k.mid, p => FLAT.crater(k, p)); k.each(9, k.mid, p => FLAT.duckboard(k, { x: floor(p.x) + .5, y: floor(p.y) + .5, a: 0 })); }
  if (key === 'dune') k.each(3, k.mid, p => FLAT.crater(k, p, '150,112,66', '176,144,96', true));
  if (key === 'pyre') k.each(3, k.mid, p => FLAT.rail(k, { x: floor(p.x) + .5, y: floor(p.y) + .5, a: k.r() < .6 ? 0 : PI / 2 }));
}
export function litterTop(k, key) { const N = NEAR[key], t = TINT[key] || {}, one = n => p => FLAT[n](k, p, t[n]); for (let i = 0; i < 30; i++) k.each(1, k.near, one(N[(i + floor(k.r() * 2)) % N.length])); for (let i = 0; i < 6; i++) k.each(1, k.mid, one(N[floor(k.r() * N.length)])); }

/* The Undertaker's shop stands on the tall cells of its room, two by two: his cart, then the counter. n: which one. m: middle of the two cells. */
export function wares(G, m, n, { candle, lamp, vary, dark, two }) {
  const { det, iron, soft, glow } = G, c = G.c, L = two ? 1.92 : .94, at = (...a) => mulM(m, M(...a)), w = vary(c.wood, .08), blk = col(0x241d1c), cl = col(0x4a1c1a), P = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(m); return [v.x, v.y, v.z]; };
  if (n % 2) { // a hearse with a roof on four posts, a coffin inside, pots and lamps hanging off it, shafts down
    det.box(L, .12, .8, at(0, .42, 0), w, .02, 2); for (const s of [-1, 1]) { for (const x of two ? [-.58, .58] : [0]) { wheel(G, at(x, .32, s * .45, PI / 2, 0, 0), .32, 8, vary(c.wood, .1).multiplyScalar(1.3), .07); } det.box(L, .16, .05, at(0, .55, s * .39), blk, .01, 3); for (const x of [-1, 1]) det.box(.07, .95, .07, at(x * (L / 2 - .08), .92, s * .36), blk, .01, 4); }
    iron.box(L, .04, .82, at(0, .2, 0), c.metal, .01); det.box(L * .72, .24, .4, at(0, .66, .02), col(0x6b4527), .05, 5); det.box(L * .5, .02, .07, at(.02, .79, .02), col(0xb08a3e), .004, 1); det.box(.07, .02, .28, at(.16, .79, .02), col(0xb08a3e), .004, 1);
    for (const s of [-1, 1]) soft.quad(P(-L / 2 - .06, 1.66, 0), P(L / 2 + .06, 1.66, 0), P(L / 2 + .1, 1.36, s * .5), P(-L / 2 - .1, 1.36, s * .5), [0, 1, s * .6], cl); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const x = -L / 2 + (i + .5) * L / 7, q = L / 14; soft.quad(P(x - q, 1.36, s * .5), P(x + q, 1.36, s * .5), P(x + q * .5, 1.2, s * .51), P(x - q * .5, 1.2, s * .51), [0, 0, s], i & 1 ? cl : col(0xa08a5c)); }
    for (const x of [-1, 1]) { skull(det, at(x * (L / 2 - .02), 1.72, 0), 1.3, c.bone, dark); const p = P(x * (L / 2 - .12), .92, .5); lamp(p[0], p[1], p[2], .12); } for (let i = 0; i < 4; i++) iron.lathe([[0, 0], [.07, .02], [.08, .1], [.05, .15], [0, .16]], 8, at(-.45 + i * .3, 1.0 - (i & 1) * .1, .47), i & 1 ? c.rust : col(0x9a6a34)); // his pots
    if (two) for (const s of [-1, 1]) rod(det, m, [L / 2 - .1, .4, s * .22], [L / 2 + .02, .12, s * .24], .035, w, 6); return; }
  det.box(L, .1, .78, at(0, .78, 0), w, .02, 3); det.box(L - .1, .7, .66, at(0, .38, 0), blk, .02, 4); for (let i = 0; i < (two ? 5 : 2); i++) det.box(.05, .7, .03, at(-L / 2 + .16 + i * .4, .38, .345), w, .005, i); // the counter: scales, books, candles, three small coffins for sale
  soft.box(L * .45, .02, .8, at(-L * .2, .84, 0), cl, .005); rod(iron, m, [-.5 * L / 1.92, .84, 0], [-.5 * L / 1.92, 1.25, 0], .025, col(0xb08a3e), 6); rod(iron, m, [-.5 * L / 1.92 - .25, 1.22, 0], [-.5 * L / 1.92 + .25, 1.17, 0], .018, col(0xb08a3e), 5); for (const s of [-1, 1]) iron.lathe([[0, 0], [.1, .02], [.11, .05], [0, .03]], 9, at(-.5 * L / 1.92 + s * .24, .95 - s * .02, 0), col(0xb08a3e));
  if (two) for (let i = 0; i < 3; i++) det.box(.17, .12 + i * .03, .5, at(.2 + i * .24, .9, -.03, 0, .1 - i * .06, 0), i & 1 ? col(0x6b4527) : col(0x86653e), .03, i + 1); for (const [x, z] of [[-.02, .24], [.04, -.24], [-L / 2 + .1, .28], [L / 2 - .1, .28]]) { const p = P(x, .83, z); candle(p[0], p[1], p[2], .1 + G.r() * .1, 1); }
}
