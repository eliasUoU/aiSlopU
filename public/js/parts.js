// Small shared shapes and the kit that gear (js/gear.js) and drones (js/drones.js) are built from.
import * as THREE from 'three';
import { RARITY } from './items.js';
import { PI, TAU, sin, cos, abs, min, max, lerp, clamp, ease, hash, mixHex, C, prism, ngon, box, sheet, sweep, lathe, latheX, cyl, ball, dome, ring, Kit } from './kit.js';

export const TRIM = RARITY.map(q => mixHex(q.color, 0x5a4636, 0.42)); // grade colours as old enamel, not as sweets
export const WAX = 0xe6d9b4, STEEL = 0xb9b4a6, BLACK = 0x26232a, LEATHER = 0x6e4626, PAPER = 0xddcfa2, BONE = 0xd8caa0, GOLD = 0xd9a83a, SOIL = 0x4a3522, OAK = 0x6b4527, PEWTER = 0x8d9298, BRONZE = 0x9a6a34, RED = 0xa02c24, TAR = 0x15120f;

// Gear is cleaner than the hull it hangs on: its lights and middles are a step brighter, its blacks stay black, so every part keeps an edge against the livery.
const lifted = new Map(), lift = c => { let q = lifted.get(c); if (q === undefined) { const a = new THREE.Color(c), l = a.r * 0.3 + a.g * 0.55 + a.b * 0.15; lifted.set(c, q = l > 0.03 ? a.multiplyScalar(min(1.35, 0.95 / Math.max(a.r, a.g, a.b))).getHex() : c); } return q; };
export class GKit extends Kit { // hull parts keep the kit's ground shading, everything else is lit evenly
  constructor(glow, paint, ao) { super(glow, paint); this.ao = ao; }
  add(geo, c, o = {}) { if (!(o.g > 0) && !this.paint.includes(c)) c = lift(c); if (o.g > 0 && o.g <= 0.5 && TRIM.includes(c)) o = { ...o, g: o.g * 0.55 }; return super.add(geo, c, { ao: this.ao, ...o }); }
}
// ---------------------------------------------------------------- small shared shapes
export const bx = (k, w, h, d, c, x, y, z, r = [0, 0, 0], o) => k.add(box(w, h, d, { c: min(0.012, h * 0.3) }), c, { p: [x, y, z], r, ...o });
export const rod = (k, a, b, r, c, seg = 5, o) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return k.add(cyl(r, Array.isArray(o?.r2) ? r : o?.r2 ?? r, l, seg), c, { p: a, r: [e.x, e.y, e.z], ...(o?.g ? { g: o.g } : {}) }); };
export const fire = (k, x, y, z, h, r = h * 0.3, hot = 0xffd488, tip = 0xff4a10) => k.add(lathe([[0, 0], [r, h * 0.16], [r * 0.9, h * 0.4], [r * 0.35, h * 0.74], [0, h]], 6), hot, { p: [x, y, z], g: 1.25, tip });
export const wick = (k, x, y, z, h, r, hot, tip) => { k.add(cyl(r * 1.12, r, h, 7), WAX, { p: [x, y, z] }); k.add(ball(r * 0.4, 4, 3), WAX, { p: [x + r, y + h * 0.7, z] }); fire(k, x, y + h, z, r * 3.6, r * 0.95, hot, tip); };
export const hoop = (k, r, t, c, p, rot = [0, 0, 0], seg = 14, o) => k.add(new THREE.TorusGeometry(r, t, 4, seg), c, { p, r: rot, ...o });
export const spike = (k, p, r, l, w, c = STEEL) => k.add(new THREE.ConeGeometry(w, l, 4), c, { p, r });
export const gearWheel = (k, r, h, n, c, hub) => { const pts = []; for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, q = i % 4 < 2 ? r : r * 0.76; pts.push([cos(a) * q, sin(a) * q]); } k.add(prism(pts, h, { c: 0.006 }), c); for (let i = 0; i < 3; i++) k.add(box(0.03, 0.006, r * 0.46, { c: 0 }), C.bore, { p: [cos(i * TAU / 3) * r * 0.42, h, sin(i * TAU / 3) * r * 0.42], r: [0, -i * TAU / 3 + PI / 2, 0] }); k.add(cyl(r * 0.26, r * 0.2, h * 0.8, 7), hub, { p: [0, h * 0.7, 0] }); };
export const coffin = (k, l, w, h, c, p, r = [0, 0, 0]) => k.add(prism([[-l / 2, -w * 0.28], [l * 0.18, -w / 2], [l / 2, -w * 0.3], [l / 2, w * 0.3], [l * 0.18, w / 2], [-l / 2, w * 0.28]], h, { c: min(0.02, h * 0.4), tz: 0.86, tx: 0.95 }), c, { p, r });
export const bellAt = (k, r, c, p, s = 1) => k.add(lathe([[0, 0], [r, 0], [r * 1.04, r * 0.18], [r * 0.74, r * 0.5], [r * 0.62, r * 1.1], [r * 0.42, r * 1.42], [0, r * 1.5]], 10), c, { p, s });
export const coin = (k, r, c, p, rot) => { k.add(cyl(r, r, 0.018, r > 0.05 ? 12 : 8), c, { p, r: rot }); };
export const links = (k, a, b, n, c, r = 0.024) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.add(new THREE.TorusGeometry(r, r * 0.34, 3, 5), c, { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], r: [i % 2 ? PI / 2 : 0, 0.5, 0] }); } };
export const crowBody = k => { // folded tin plates, seen from above: a black dart with a beak
  k.add(prism([[0.09, 0], [0.03, -0.045], [-0.07, -0.03], [-0.15, -0.045], [-0.15, 0.045], [-0.07, 0.03], [0.03, 0.045]], 0.07, { c: 0.02, tz: 0.6 }), 0x5a6070); k.add(ball(0.042, 6, 4), 0x6c7384, { p: [0.09, 0.08, 0] });
  k.add(new THREE.ConeGeometry(0.018, 0.075, 4), GOLD, { p: [0.155, 0.075, 0], r: [0, 0, -PI / 2] }); for (const s of [1, -1]) k.light(ball(0.013, 4, 3), { p: [0.115, 0.1, s * 0.026], c: 0xff5a30, g: 1.4 });
};
export const crowWing = (k, s) => k.add(prism([[0.05, 0], [0.02, 0.14 * s], [-0.05, 0.2 * s], [-0.07, 0.1 * s], [-0.08, 0]], 0.012, { c: 0.004 }), 0x757c8c);
