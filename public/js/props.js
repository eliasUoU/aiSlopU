// GRAVETREAD props: the geometry builder everything that stands is poured into, a few plain shapes, and the colours of dead iron.
import * as THREE from 'three';
import { prism as kitPrism } from './kit.js';
import { SPAN } from './land.js';

const { sin, cos, min, max, abs, floor, hypot, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const col = h => new THREE.Color(h);
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ================= geometry builder ================= */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
/** A paint: colour, layer of the stack (js/land.js), how sooty it is, how readily snow, dust or moss settles on it. */
export const paint = (hex, l = 0, so = 0, co = .5) => Object.assign(new THREE.Color(hex), { l, so, co });
/** The same paint, a little lighter or darker; o overrides layer, soot or cover. */
export const shade = (c, k, o) => Object.assign(new THREE.Color(c.r * k, c.g * k, c.b * k), { l: c.l || 0, so: c.so || 0, co: c.co ?? 0, ...o });
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.k = []; this.m = null; this.tint = null; }
  vert(x, y, z, nx, ny, nz, c, u, v) {
    if (this.m) { _a.set(x, y, z).applyMatrix4(this.m); x = _a.x; y = _a.y; z = _a.z; _n.set(nx, ny, nz).transformDirection(this.m); nx = _n.x; ny = _n.y; nz = _n.z; }
    const k = this.tint ? this.tint(x, y, z) : 1, l = c.l || 0; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r * k, c.g * k, c.b * k); this.k.push(l, c.so || 0, c.co ?? 0);
    if (u === undefined) { const s = 1 / SPAN[l], ax = abs(nx), ay = abs(ny), az = abs(nz); if (ay >= ax && ay >= az) { u = x * s; v = z * s; } else if (ax > az) { u = z * s; v = y * s; } else { u = x * s; v = y * s; } }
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
    const S = 1 / SPAN[cl.l || 0], uvf = grain ? (P => { const L = w >= h && w >= d ? 0 : h >= d ? 1 : 2; return P.map(q => [(q[L] + grain * 1.7) * S, (q[(L + 1) % 3] + q[(L + 2) % 3] + grain * .37) * S]); }) : () => undefined;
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
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('mt', new THREE.Float32BufferAttribute(this.k, 3)); g.setIndex(this.i); return g; }
}
export const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const _e = new THREE.Euler(), _q = new THREE.Quaternion();
export const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')).clone(), new THREE.Vector3(s, s, s));
export const mulM = (a, b) => a.clone().multiply(b);

/* pieces */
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


/* ================= the colour of dead iron: linear colours for soot, old rust, fresh rust, ground, what settles on top and how much of it ================= */
const h3 = (x, y, z) => { let v = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; v = Math.imul(v ^ v >>> 13, 1103515245); return ((v ^ v >>> 16) >>> 0) / 4294967296; }, sm = t => t * t * (3 - 2 * t), step01 = (a, b, x) => sm(min(1, max(0, (x - a) / (b - a))));
const n3 = (x, y, z) => { const a = floor(x), b = floor(y), c = floor(z), u = sm(x - a), v = sm(y - b), w = sm(z - c), l = (i, j) => mix(h3(a, b + i, c + j), h3(a + 1, b + i, c + j), u); return mix(mix(l(0, 0), l(1, 0), v), mix(l(0, 1), l(1, 1), v), w); };
/* linear colours: soot, old rust, fresh rust, ground, what settles on top and how much of it */
const lin = a => new THREE.Color(...a);
const ROT = {
  trench: { soot: lin([.058, .046, .034]), old: lin([.150, .082, .042]), rust: lin([.250, .112, .040]), earth: lin([.235, .185, .120]), top: lin([.230, .180, .115]), fall: .35 },
  rime: { soot: lin([.040, .044, .050]), old: lin([.130, .070, .042]), rust: lin([.250, .115, .050]), earth: lin([.270, .310, .370]), top: lin([.480, .550, .630]), fall: .3 },
  tide: { soot: lin([.040, .048, .044]), old: lin([.160, .086, .048]), rust: lin([.250, .110, .044]), earth: lin([.190, .200, .165]), top: lin([.085, .100, .060]), fall: .3 },
  dune: { soot: lin([.075, .054, .036]), old: lin([.185, .108, .056]), rust: lin([.270, .145, .064]), earth: lin([.400, .285, .160]), top: lin([.450, .325, .185]), fall: .55 },
  pyre: { soot: lin([.020, .018, .017]), old: lin([.105, .060, .038]), rust: lin([.200, .092, .042]), earth: lin([.120, .105, .096]), top: lin([.175, .160, .150]), fall: .42 },
};
const _c = new THREE.Color();
/* the colour of dead iron at a point; ny = how far the face looks up, h = height above ground */
export function rotAt(key, x, y, z, ny, h, out = _c, old = 1) { // old = 0: burnt today, nothing has settled on it yet
  const q = ROT[key] || ROT.trench, a = n3(x * 3.7 + 5, y * 3.7, z * 3.7), b = n3(x * 9.1, y * 9.1 + 3, z * 9.1);
  out.copy(q.soot).lerp(q.old, step01(.22, .5, a)).lerp(q.rust, step01(.52, .8, a * .55 + b * .45) * .85); if (!old) return out; out.lerp(q.earth, step01(.42, .06, h + (b - .5) * .24) * .75);
  if (ny > .45) out.lerp(q.top, step01(1 - q.fall, 1.15 - q.fall, n3(x * 2.6 + 40, z * 2.6, y) * .7 + b * .3 + (ny - .7) * .2) * .85); return out;
}
