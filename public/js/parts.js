// Stowage and fittings that gear (js/gear.js), passive arms (js/drones.js) and finds (js/pickups.js) are built from: boxes, cans, shells, bottles, cables, plates.
// Plain painted things in plain colours. g.p(...) wears the crew's own paint (js/kit.js), everything else has its own colour; nothing glows but lamps and fire.
import * as THREE from 'three';
import { PI, TAU, sin, cos, min, max, lerp, C, prism, ngon, rect, box, sheet, sweep, lathe, latheX, cyl, ball } from './kit.js';
import { Steel, solid, plan, slabOf, jerry, crate, roll, spareLinks, drum, tube, hatch, cupola, mg, aerial, headlamp, towrope, rodOf } from './hulls.js';
export { solid, plan, slabOf, jerry, crate, roll, spareLinks, drum, tube, hatch, cupola, mg, aerial, headlamp, towrope, rodOf };

export const STEEL = 0x6d6c67, DARK = 0x2b2a27, BARE = 0x8d8b84, RUB = 0x1c1b1a, BLACK = 0x15140f, LEATHER = 0x5e4028, PAPER = 0xcfc4a2, OAK = 0x7d6340, OAKD = 0x5c4629, BRASS = 0xa9853f, COPPER = 0x8f5a36, RED = 0x7c2a22, YELLOW = 0xc09a2e, WHITE = 0xcfccc0, OLIVE = 0x575b38,
  OLIVED = 0x3b3e28, KHAKI = 0x857a58, CANVAS = 0x8a8162, GREY = 0x7b7f7e, ROPE = 0x9c8a62, SOIL = 0x4a3a27, TAR = 0x15120f, GLASS = 0x10161a, LINEN = 0xb5ad92;

/* Measures of the crews' tanks (js/hulls.js), as drawn. Turret: ry its ring, tt roof, ax gun axis, gx front of the mantlet, tf / tr front and rear, tw half width at half height, own muzzle M. Hull: dk rear deck height, dx its [rear, front] end, dw half width of it,
   ft / fz height and middle of the shelf over the tracks, side: outer face at height sy, nose [x, y, slope] on the bow plate, tail: rear face at height ty. bore: radius of its own gun. */
export const SITES = [
  { ry: 0.33, tt: 0.462, ax: 0.405, gx: 0.2, tf: 0.2, tr: -0.245, tw: 0.17, M: 0.66, bore: 0.02, dk: 0.312, dx: [-0.44, -0.24], dw: 0.24, ft: 0.33, fz: 0.215, side: 0.262, sy: 0.215, nose: [0.385, 0.25, 0.7], tail: -0.5, ty: 0.2 },
  { ry: 0.29, tt: 0.415, ax: 0.36, gx: 0.19, tf: 0.16, tr: -0.285, tw: 0.158, M: 0.66, bore: 0.021, dk: 0.292, dx: [-0.46, -0.28], dw: 0.17, ft: 0.258, fz: 0.225, side: 0.287, sy: 0.12, nose: [0.385, 0.182, 0.22], tail: -0.505, ty: 0.18 },
  { ry: 0.25, tt: 0.362, ax: 0.315, gx: 0.18, tf: 0.17, tr: -0.23, tw: 0.15, M: 0.64, bore: 0.016, dk: 0.254, dx: [-0.36, -0.22], dw: 0.2, ft: 0.253, fz: 0.18, side: 0.218, sy: 0.155, nose: [0.335, 0.2, 0.445], tail: -0.445, ty: 0.14 },
  { ry: 0.27, tt: 0.392, ax: 0.335, gx: 0.175, tf: 0.14, tr: -0.17, tw: 0.15, M: 0.58, bore: 0.022, dk: 0.268, dx: [-0.4, -0.2], dw: 0.2, ft: 0.272, fz: 0.19, side: 0.232, sy: 0.195, nose: [0.36, 0.168, 0.28], tail: -0.475, ty: 0.14 },
];

export class GKit extends Steel { // evenly lit wherever it hangs: the ground shading belongs to the hull
  add(geo, c, o = {}) { return super.add(geo, c, { ao: false, ...o }); }
}
// ---------------------------------------------------------------- small shapes. y is the underside unless said otherwise
export const bx = (k, w, h, d, c, x, y, z, r = [0, 0, 0], o) => k.add(box(w, h, d, { c: min(w, h, d) < 0.028 ? 0 : 0.007 }), c, { p: [x, y, z], r, ...o });
export const rod = (k, a, b, r, c, seg = 6) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return k.add(cyl(r, r, l, seg), c, { p: a, r: [e.x, e.y, e.z] }); };
export const hoop = (k, r, t, c, p, rot = [0, 0, 0], seg = 12, o) => k.add(new THREE.TorusGeometry(r, t, 4, seg), c, { p, r: rot, ...o });
/** Lying cylinder along z. */
export const can = (k, r, l, c, x, y, z, seg = 10) => k.add(new THREE.CylinderGeometry(r, r, l, seg).rotateX(PI / 2), c, { p: [x, y, z] });
/** A steel box with a lid, handles and a stencilled patch. */
export const tin = (k, w, h, d, c, x, y, z, a = 0, mark) => k.group([x, y, z], [0, a, 0], () => { bx(k, w, h * 0.8, d, c, 0, 0, 0); bx(k, w * 1.04, h * 0.22, d * 1.04, c, 0, h * 0.78, 0); for (const s of [1, -1]) bx(k, 0.006, h * 0.18, d * 0.4, DARK, s * w * 0.52, h * 0.5, 0); if (mark) { bx(k, w * 0.42, 0.003, d * 0.3, mark, 0, h, 0); bx(k, w * 0.4, h * 0.3, 0.003, mark, 0, h * 0.28, d * 0.5); } });
/** An open or shut wooden box with battens; what: colour of the bands on it. */
export const chest = (k, w, h, d, x, y, z, a = 0, band = OAKD) => k.group([x, y, z], [0, a, 0], () => { bx(k, w, h, d, OAK, 0, 0, 0); for (const e of [-0.36, 0.36]) bx(k, 0.016, h + 0.006, d + 0.008, band, w * e, -0.001, 0); for (const s of [1, -1]) bx(k, 0.008, 0.012, d * 0.5, ROPE, s * (w / 2 + 0.004), h * 0.55, 0); });
/** A complete round of ammunition, nose along +X, middle at its base. */
export const round = (k, l, r, c, p, rot = [0, 0, 0], seg = 9) => k.group(p, rot, () => { k.add(latheX([[0, 0], [0, r * 1.12], [l * 0.04, r * 1.12], [l * 0.05, r], [l * 0.55, r * 0.97], [l * 0.6, r * 0.8]], seg), BRASS); k.add(latheX([[l * 0.6, r * 0.8], [l * 0.74, r * 0.78], [l * 0.92, r * 0.36], [l, 0]], seg), c); });
/** The shell alone, as it flies or stands in a rack. */
export const slug = (k, l, r, c, p, rot = [0, 0, 0], band = COPPER) => k.group(p, rot, () => { k.add(latheX([[0, 0], [0, r * 0.94], [l * 0.12, r], [l * 0.55, r], [l * 0.8, r * 0.62], [l, 0]], 10), c); k.add(latheX([[l * 0.13, r * 1.05], [l * 0.2, r * 1.05]], 10), band); });
/** Gas or air bottle lying along x. */
export const bottle = (k, l, r, c, p, rot = [0, 0, 0]) => k.group(p, rot, () => { k.add(latheX([[0, 0], [l * 0.03, r * 0.8], [l * 0.1, r], [l * 0.8, r], [l * 0.9, r * 0.6], [l * 0.93, r * 0.25], [l, r * 0.25], [l, 0]], 10), c); bx(k, 0.012, 0.016, 0.022, BRASS, l * 0.97, -0.008, 0); });
export const reel = (k, r, w, c, x, y, z) => { can(k, r * 0.72, w * 0.8, c, x, y, z, 12); for (const s of [1, -1]) can(k, r, w * 0.09, STEEL, x, y, z + s * w * 0.45, 14); can(k, r * 0.18, w * 1.25, DARK, x, y, z, 6); };
export const wheelAt = (k, r, w, x, y, z) => { can(k, r, w, RUB, x, y, z, 14); can(k, r * 0.62, w * 1.06, STEEL, x, y, z, 12); can(k, r * 0.22, w * 1.2, DARK, x, y, z, 7); };
/** Plate mine lying flat. */
export const plateMine = (k, r, x, y, z, c = OLIVE) => { k.add(lathe([[r * 0.86, 0], [r, r * 0.12], [r, r * 0.26], [r * 0.86, r * 0.36], [r * 0.52, r * 0.38], [r * 0.5, r * 0.46], [0, r * 0.46]], 14), c, { p: [x, y, z] }); k.add(cyl(r * 0.17, r * 0.15, r * 0.12, 8), BRASS, { p: [x, y + r * 0.45, z] }); };
export const strap = (k, w, x, y, z, c = LEATHER) => bx(k, 0.014, 0.006, w, c, x, y, z);
export const mesh = (k, w, h, nx, ny, c, p, r = [0, 0, 0]) => k.group(p, r, () => { for (let i = 0; i <= nx; i++) k.add(box(0.005, h, 0.005, { c: 0 }), c, { p: [(i / nx - 0.5) * w, 0, 0] }); for (let i = 0; i <= ny; i++) k.add(box(w, 0.005, 0.005, { c: 0 }), c, { p: [0, i / ny * h - 0.0025, 0] }); });
export const fire = (k, x, y, z, h, r = h * 0.3, r3 = [0, 0, 0]) => k.add(lathe([[0, 0], [r, h * 0.16], [r * 0.9, h * 0.4], [r * 0.35, h * 0.74], [0, h]], 6), 0xffc060, { p: [x, y, z], r: r3, g: 1.25, tip: 0xe04a10 });
/** A small rocket, nose along +X, from its nozzle on. */
export const rocket = (k, l, r, c, p, rot = [0, 0, 0]) => k.group(p, rot, () => { k.add(latheX([[0, 0], [0, r * 0.62], [l * 0.06, r * 0.8], [l * 0.62, r * 0.8], [l * 0.66, r], [l * 0.82, r], [l, 0]], 9), c); k.add(latheX([[l * 0.63, r * 1.03], [l * 0.7, r * 1.03]], 9), YELLOW); for (let i = 0; i < 4; i++) k.add(prism([[0, r * 0.6], [l * 0.2, r * 0.6], [l * 0.06, r * 2.1], [0, r * 2.1]], 0.006, { c: 0 }), DARK, { r: [i * PI / 2 + PI / 4, 0, 0] }); });
/** The tracked demolition charge, a little over a quarter of a cell long. y0: the ground. */
export const trackedCharge = (k, y0 = 0, paint = OLIVE) => {
  for (const s of [1, -1]) { k.add(slabOf([[-0.13, 0.008], [0.11, 0.008], [0.145, 0.045], [0.125, 0.085], [-0.12, 0.085], [-0.145, 0.05]], 0.04), DARK, { p: [0, y0, s * 0.085] }); k.add(slabOf([[-0.1, 0.024], [0.09, 0.024], [0.108, 0.048], [0.09, 0.068], [-0.1, 0.068]], 0.044), STEEL, { p: [0, y0, s * 0.085] }); }
  k.add(slabOf([[-0.12, 0.03], [0.115, 0.03], [0.14, 0.066], [0.07, 0.118], [-0.09, 0.118], [-0.13, 0.085]], 0.125), paint, { p: [0, y0, 0] }); bx(k, 0.08, 0.014, 0.08, OLIVED, -0.03, y0 + 0.117, 0); can(k, 0.026, 0.05, ROPE, -0.115, y0 + 0.11, 0, 9); k.light(ball(0.01, 6, 4), { p: [0.05, y0 + 0.122, 0.035], c: 0xff5030, g: 1.1 });
};
/** The radio plane: high wing, one engine, about a third of a cell long; x forward, origin in its middle. */
export const planeBody = (k, s = 1) => k.group([0, 0, 0], [0, 0, 0], () => {
  k.add(latheX([[-0.17, 0], [-0.165, 0.008], [-0.03, 0.026], [0.06, 0.032], [0.1, 0.03], [0.115, 0.018], [0.12, 0]], 8), 0x8f8a52); k.add(solid(rect(0.07, 0.42).map(([a, b]) => [a + 0.03, 0.03, b]), rect(0.055, 0.41).map(([a, b]) => [a + 0.028, 0.042, b]), 0.004), 0x9d965c);
  for (const q of [1, -1]) { bx(k, 0.072, 0.003, 0.03, 0xe8e4d6, 0.03, 0.0425, q * 0.13); rod(k, [0.05, -0.02, 0], [0.06, -0.05, q * 0.05], 0.004, DARK, 4); } bx(k, 0.045, 0.006, 0.15, 0x9d965c, -0.145, 0.002, 0); k.add(prism([[-0.17, 0], [-0.12, 0], [-0.15, 0.06], [-0.175, 0.06]], 0.006, { c: 0 }), 0x8e2c22, { p: [0, 0.004, 0.003], r: [-PI / 2, 0, 0] }); bx(k, 0.03, 0.03, 0.05, STEEL, 0.09, 0.012, 0); }, s);
export const airscrew = (k, r = 0.07) => { k.add(box(0.008, r * 2, 0.014, { c: 0 }), OAKD, { p: [0, -r, 0] }); k.add(ball(0.012, 6, 4), STEEL); };
