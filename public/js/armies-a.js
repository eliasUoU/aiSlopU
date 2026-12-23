// The Iron Chancel (trench), the Simoom Sabres (dune), the Pyre Guard (pyre).
// Each army is a small hull kit: hull, turret, gun, spoil heap, helmet and an invented insignia. The twelve roles below are built from
// whichever army is asked for, so a Lancer is always a needle gun and a Stoker always drags its fuel. Dull role paint marks the turret roof.
import * as THREE from 'three';
import { PI, TAU, sin, cos, abs, min, max, atan2, lerp, clamp, hash, mixHex, C, finish, prism, rect, ngon, box, sheet, sweep, latheX, cyl, ball, dome, ring, lathe, arcWall, Kit, trackFrame, chain } from './kit.js';
import { FOES } from './const.js';
import { clean } from './bossmodels.js';
import { SANDS, sabre, sabrePts, starPts } from './sands.js';

// ---------------------------------------------------------------- small shapes
// Flat paint: only the upward face of a polygon, for marks, stripes, gouges and seams
const flat = pts => {
  let area = 0; pts.forEach(([a, b], i) => { const [p, q] = pts[(i + 1) % pts.length]; area += a * q - p * b; });
  if (area < 0) pts = pts.slice().reverse(); const pos = [], edge = [];
  for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(...p)), [])) { pos.push(pts[a][0], 0, pts[a][1], pts[d][0], 0, pts[d][1], pts[b][0], 0, pts[b][1]); edge.push(0, 0, 0); }
  return finish(pos, edge);
};
// Side profile [x, y] given thickness w across Z, bevel on the +Z face
const prof = (pts, w, o) => prism(pts.map(([x, y]) => [x, -y]), w, { c: 0.012, ...o }).rotateX(PI / 2).translate(0, 0, -w / 2);
const paintOn = (k, c, pts, x, y, z, r = [0, 0, 0]) => k.add(flat(pts), c, { p: [x, y, z], r, ao: false });
// Shell strike: a bright ragged scar with a black heart
const gouge = (k, x, y, z, s = 0.03, r = [0, 0, 0]) => k.group([x, y, z], r, () => {
  const n = x * 31 + z * 17, rag = f => Array.from({ length: 7 }, (_, i) => { const a = i / 7 * TAU, q = s * f * (0.65 + hash(n + i) * 0.6); return [cos(a) * q * 1.3, sin(a) * q]; });
  k.add(flat(rag(1)), 0x85735e, { ao: false }); k.add(flat(rag(0.6)), C.bore, { p: [0, 0.002, 0], ao: false }); });
const streak = (k, x, y, z, l = 0.12, w = 0.05, c = C.rust) => paintOn(k, c, [[0, -w / 2], [-l * 0.5, -w * 0.3], [-l, -w * 0.05], [-l * 0.7, w * 0.2], [-l * 0.2, w / 2]], x, y, z);
const lidFace = 0x8b8472;
function hatch(k, q, x, y, z, { r = 0.068, a = PI, open = true, man = false } = {}) {
  k.add(cyl(r * 1.12, r, 0.022, 9), mixHex(q.paint, C.ironDark, 0.3), { p: [x, y, z], ao: false });
  if (!open) { k.add(cyl(r * 0.86, r * 0.8, 0.014, 8), q.lite, { p: [x, y + 0.026, z], ao: false }); k.add(box(r, 0.014, 0.016, { c: 0 }), C.ironPale, { p: [x, y + 0.04, z], r: [0, a, 0] }); return; }
  k.add(flat(ngon(r * 0.82, 8)), C.bore, { p: [x, y + 0.028, z], ao: false });
  k.group([x, y + 0.026, z], [0, -a, 0], () => k.group([r * 0.9, -0.008, 0], [0, 0, 0.95], () => { // lid thrown right back on its hinge
    k.add(cyl(r * 0.9, r * 0.9, 0.018, 8), q.paint, { p: [r * 0.9, 0, 0], ao: false }); k.add(flat(ngon(r * 0.7, 7)), lidFace, { p: [r * 0.9, 0.02, 0], ao: false }); k.add(box(0.03, 0.02, 0.07, { c: 0 }), C.ironDark, { p: [r * 0.9, 0.018, 0] }); }));
  if (man) { k.add(ball(r * 0.78, 7, 4), q.coat, { p: [x, y + 0.03, z], s: [0.7, 0.7, 1.05], ao: false }); k.add(ball(0.036, 6, 5), 0x4a3a30, { p: [x + 0.012, y + 0.09, z], ao: false }); q.F.helmet(k, q, [x, y + 0.095, z]); }
}
const scope = (k, q, x, y, z, a = 0) => k.group([x, y, z], [0, -a, 0], () => { k.add(box(0.045, 0.04, 0.05, { c: 0.008 }), q.dark, { ao: false }); k.light(box(0.006, 0.014, 0.034, { c: 0 }), { p: [0.024, 0.015, 0], g: 1.1 }); });
const lampAt = (k, x, y, z, r = 0.03) => { k.add(cyl(r * 1.25, r * 1.25, 0.05, 7), C.ironDark, { p: [x - 0.03, y, z], r: [0, 0, -PI / 2] }); k.light(dome(r, 7, 2), { p: [x + 0.018, y, z], r: [0, 0, -PI / 2], g: 1.15 }); };
const roll = (k, x, y, z, l = 0.26, c = 0x6b6046, r = 0.036, a = 0) => k.group([x, y, z], [0, a, 0], () => { k.add(cyl(r, r, l, 7), c, { p: [0, 0, -l / 2], r: [PI / 2, 0, 0], ao: false }); for (const s of [-0.28, 0.28]) k.add(new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.016, 7, 1, true), 0x33251a, { p: [0, 0, s * l], r: [PI / 2, 0, 0], ao: false }); });
const can = (k, x, y, z, c, a = 0) => k.group([x, y, z], [0, a, 0], () => { k.add(box(0.05, 0.11, 0.085, { c: 0.012 }), c, { ao: false }); k.add(box(0.018, 0.018, 0.05, { c: 0 }), C.ironDark, { p: [0, 0.11, 0] }); });
const spare = (k, n, p, r = [0, 0, 0], w = 0.13, gap = 0.072) => k.group(p, r, () => { for (let i = 0; i < n; i++) { k.add(box(0.06, 0.02, w, { c: 0.006 }), 0x5b4a3a, { p: [i * gap, 0, 0], ao: false }); k.add(box(0.02, 0.016, w * 0.55, { c: 0 }), C.ironPale, { p: [i * gap, 0.02, 0], ao: false }); } });
const cable = (k, pts, c = 0x2c2722) => k.add(sweep(pts, 0.013, 0.013, { seg: 4, steps: 9 }), c, { ao: false });
const grille = (k, x, y, z, w, d, n, c = C.soot) => { paintOn(k, C.bore, rect(w, d), x, y + 0.002, z); for (let i = 0; i < n; i++) k.add(box(0.014, 0.014, d, { c: 0 }), c === C.soot ? C.iron : c, { p: [x - w / 2 + (i + 0.5) / n * w, y, z], ao: false }); };
const bolts = (k, list, r = 0.011) => { for (const p of list) k.add(new THREE.ConeGeometry(r, r, 4, 1, true), C.ironPale, { p, ao: false }); };
const shellAt = (k, p, r, tip, s = 1) => k.group(p, r, () => { k.add(cyl(0.034, 0.034, 0.13, 7), C.brass, { ao: false }); k.add(new THREE.ConeGeometry(0.034, 0.08, 7), tip, { p: [0, 0.17, 0], ao: false }); }, s);

// ---------------------------------------------------------------- guns: one latheX, three foundries
function barrel(k, q, { x = 0.2, L = 0.66, r = 0.034, y = 0.42, z = 0, a = 0, up = 0, tip = true }) {
  k.group([0, y, z], [0, -a, up], () => {
    const f = q.F.key, g = mixHex(q.paint, C.ironDark, 0.35), m = L - x;
    if (f === 'trench') { // long tube, stepped sleeve, twin-chamber brake
      k.add(latheX([[x, r * 1.7], [x + m * 0.3, r * 1.6], [x + m * 0.32, r * 1.1], [L - 0.12, r * 0.86], [L - 0.12, 0]], 8), g, { ao: false });
      if (tip) { for (const o of [0.12, 0.055]) k.add(latheX([[L - o, r * 0.9], [L - o + 0.006, r * 1.75], [L - o + 0.034, r * 1.75], [L - o + 0.045, r * 0.9]], 8), C.ironPale, { ao: false }); k.add(latheX([[L - 0.12, r * 0.9], [L, r * 0.9], [L, 0]], 8), C.bore, { ao: false }); }
    } else if (f === 'dune') { // slim tube, canvas boot at the root, flared mouth
      k.add(latheX([[x - 0.03, r * 2.3], [x + 0.03, r * 2.5], [x + 0.06, r * 1.7], [x + 0.09, r * 1.9], [x + 0.12, r * 1.2]], 8), q.cloth, { ao: false });
      k.add(latheX([[x + 0.1, r * 1.1], [x + m * 0.55, r], [x + m * 0.57, r * 1.45], [x + m * 0.63, r * 1.45], [x + m * 0.65, r * 0.9], [L - 0.05, r * 0.85], [L, r * 1.6], [L, r * 0.8]], 8), g, { ao: false });
      k.add(latheX([[L - 0.004, r * 0.95], [L - 0.003, 0]], 8), C.bore, { ao: false });
    } else { // thick, cast in lumps, mouth burnt blue-black and scaled red
      k.add(latheX([[x, r * 2.1], [x + m * 0.28, r * 1.95], [x + m * 0.34, r * 1.35], [x + m * 0.62, r * 1.3], [x + m * 0.66, r * 1.6], [x + m * 0.74, r * 1.6], [x + m * 0.77, r * 1.2], [L - 0.07, r * 1.2]], 8), g, { ao: false });
      k.add(latheX([[L - 0.075, r * 1.2], [L - 0.07, r * 1.85], [L, r * 1.7], [L, r]], 8), 0x8a4a34, { ao: false }); k.add(latheX([[L - 0.004, r * 1.1], [L - 0.003, 0]], 8), C.bore, { ao: false });
    }
  });
  return [cos(up) * L * cos(a) + 0.01, y + sin(up) * L, z];
}

// ---------------------------------------------------------------- the three armies
const T = {};

// THE IRON CHANCEL: slab plate, bolted skirts, box turrets. A nail through a cogwheel.
T.trench = {
  key: 'trench', top: 0.3, ring: 0.3, lite: 0.24,
  sign(k, q, p, r, s) { k.group(p, r, () => {
    const cog = []; for (let i = 0; i < 8; i++) for (const [d, e] of [[-0.3, 0.78], [-0.2, 1], [0.2, 1], [0.3, 0.78]]) { const a = (i + d) / 8 * TAU; cog.push([cos(a) * e, sin(a) * e]); }
    paintOn(k, q.mark, cog, 0, 0, 0); paintOn(k, q.dark, ngon(0.46, 8), 0, 0.03, 0); paintOn(k, q.mark, [[-1.5, -0.32], [-1.3, -0.32], [-1.3, -0.12], [1.1, -0.1], [1.6, 0], [1.1, 0.1], [-1.3, 0.12], [-1.3, 0.32], [-1.5, 0.32]], 0, 0.06, 0, [0, 0.6, 0]); }, s); },
  helmet(k, q, p, r = [0, 0, 0]) { k.group(p, r, () => { k.add(dome(0.05, 8, 3), 0x767a70, { s: [1.1, 0.95, 1], ao: false }); k.add(cyl(0.064, 0.05, 0.014, 8), 0x55584f, { p: [0, -0.006, 0], ao: false }); k.add(box(0.09, 0.014, 0.012, { c: 0 }), q.mark, { p: [0, 0.042, 0], ao: false }); }); },
  hull(h, q, { s = [1, 1, 1], deck = true, skirts = true } = {}) {
    const tr = { L: 0.86, H: 0.2, w: 0.15, z: 0.27 };
    h.group([0, 0, 0], [0, 0, 0], () => {
      trackFrame(h, { ...tr, wheels: 5, hub: q.lite });
      h.add(prof([[-0.41, 0.09], [0.34, 0.09], [0.43, 0.17], [0.22, 0.3], [-0.38, 0.3], [-0.43, 0.22]], 0.39), q.paint, { ao: true });
      h.sides(e => {
        h.add(box(0.88, 0.018, 0.17, { c: 0.006 }), q.lite, { p: [0, 0.212, e * 0.285], ao: false });
        h.add(box(0.1, 0.014, 0.17, { c: 0.004 }), q.paint, { p: [0.445, 0.2, e * 0.285], r: [0, 0, -0.45], ao: false });
        if (skirts) for (let i = 0; i < 4; i++) { if (e > 0 ? i === 3 : i === 1) continue; // each side has lost one
          const x = -0.315 + i * 0.212, w = hash(i * 3 + e) - 0.5; h.add(box(0.198, 0.165, 0.016, { c: 0.006 }), i % 2 ? q.paint : q.lite, { p: [x, 0.06 + w * 0.02, e * 0.385], r: [e * (0.05 + abs(w) * 0.16), 0, w * 0.1] }); bolts(h, [[x - 0.07, 0.232, e * 0.355], [x + 0.07, 0.232, e * 0.355]]); }
        h.add(box(0.2, 0.05, 0.07, { c: 0.01 }), q.dark, { p: [-0.2, 0.23, e * 0.31], ao: false }); // tool boxes
        h.add(cyl(0.032, 0.032, 0.16, 7), 0x7a4a30, { p: [-0.43, 0.2, e * 0.12], r: [0, 0, 0.12] }); paintOn(h, C.bore, ngon(0.024, 6), -0.45, 0.362, e * 0.12); // mufflers
      });
      lampAt(h, 0.42, 0.25, 0.27); h.add(box(0.05, 0.05, 0.05), q.dark, { p: [0.4, 0.23, -0.27] });
      spare(h, 3, [0.262, 0.285, -0.09], [0, 0, -0.55], 0.12, 0.066); gouge(h, 0.31, 0.257, 0.1, 0.03, [0, 0, -0.55]);
      h.add(box(0.012, 0.014, 0.16, { c: 0 }), C.bore, { p: [0.24, 0.285, 0.09], r: [0, 0, -0.55], ao: false });
      cable(h, [[0.36, 0.24, -0.33], [0.1, 0.245, -0.34], [-0.05, 0.245, -0.3], [-0.38, 0.245, -0.34]]);
      if (deck) { grille(h, -0.3, 0.3, 0, 0.13, 0.26, 5); }
      paintOn(h, q.band, rect(0.12, 0.1), 0.35, 0.232, 0.31); streak(h, 0.1, 0.232, 0.29, 0.16, 0.05); streak(h, -0.05, 0.232, -0.25, 0.12, 0.04, 0x3a3128);
    }, s);
    return { L: tr.L * s[0], H: tr.H * s[1], w: tr.w * s[2], z: tr.z * s[2] };
  },
  turret(t, q, { y = 0.3, s = [1, 1, 1], gun = {}, man = false, open = true, bustle = true, mark = true } = {}) {
    t.group([0, y, 0], [0, 0, 0], () => {
      t.add(cyl(0.165, 0.165, 0.025, 10), C.soot, { ao: false });
      t.add(prism([[-0.24, -0.17], [0.1, -0.185], [0.21, -0.11], [0.21, 0.11], [0.1, 0.185], [-0.24, 0.17]], 0.155, { c: 0.016, tx: 0.88, tz: 0.8 }), q.paint, { p: [0, 0.022, 0], ao: false });
      if (bustle) { t.add(box(0.13, 0.1, 0.27, { c: 0.012 }), q.lite, { p: [-0.29, 0.05, 0], ao: false }); roll(t, -0.3, 0.18, 0, 0.27, q.cloth); t.add(box(0.012, 0.03, 0.29, { c: 0 }), C.ironDark, { p: [-0.35, 0.15, 0] }); }
      t.sides(e => { spare(t, 2, [-0.14, 0.1, e * 0.165], [e * 1.36, 0, 0], 0.09); });
      hatch(t, q, -0.1, 0.176, 0.07, { man, open, a: 2.5 }); scope(t, q, 0.09, 0.172, 0.075, 0.1); scope(t, q, 0.07, 0.172, -0.08, -0.15);
      paintOn(t, q.band, [[-0.035, -0.142], [0.025, -0.142], [0.025, 0.142], [-0.035, 0.142]], 0.02, 0.179, 0);
      if (mark) this.sign(t, q, [-0.115, 0.181, -0.07], [0, 0, 0], 0.05);
      t.add(box(0.09, 0.12, 0.19, { c: 0.016, tz: 0.85 }), q.lite, { p: [0.2, 0.035, 0], ao: false }); gouge(t, 0.165, 0.18, -0.02, 0.022);
      this.helmet(t, q, [0.0, 0.1, -0.2], [-1.2, 0, 0]);
    }, s);
    return gun === null ? [0.3, y + 0.1 * s[1], 0] : barrel(t, q, { y: y + 0.095 * s[1], L: 0.68, r: 0.032, x: 0.22 * s[0], ...gun });
  },
  mound(h, q) { // sandbags, timber and mud
    heap(h, 0x5a4f3c, 0x8a7a5e, 0.12, 1);
    for (let i = 0; i < 15; i++) { const a = -2.0 + i * 0.267 + 0.1, R = 0.5 + (i % 2) * 0.02; h.add(ball(0.07, 6, 4), i % 3 ? 0xa39674 : 0x837759, { p: [cos(a) * R, 0.11 + (i % 2) * 0.012, sin(a) * R], r: [0, -a + PI / 2, 0], s: [1.15, 0.55, 0.72], ao: false }); }
    for (let i = 0; i < 4; i++) h.add(box(0.07, 0.02, 0.3, { c: 0.004 }), C.wood, { p: [-0.56 + i * 0.08, 0.1 + i * 0.025, 0.05], r: [0, (hash(i) - 0.5) * 0.3, 0.3], ao: false });
    h.sides(e => { h.add(cyl(0.016, 0.012, 0.26, 5), C.wood, { p: [-0.3, 0.05, e * 0.5], r: [e * 0.2, 0, 0.1] }); }); cable(h, [[-0.32, 0.28, -0.54], [-0.5, 0.17, -0.2], [-0.52, 0.2, 0.2], [-0.32, 0.28, 0.54]], 0x7a5a40);
  },
};

// THE SIMOOM SABRES: desert riders. Tall tracks under skirts of scale, a ribbed dome on the turret, curved blades along the fenders, a green pennon on the wind. Two sabres back to back round an eight-rayed star.
const SCALE = [[-0.052, -0.02], [0.052, -0.02], [0.052, 0.045], [0.026, 0.07], [0, 0.092], [-0.026, 0.07], [-0.052, 0.045]];
const tassel = (k, p, c = SANDS.madder, s = 1) => k.group(p, [0, 0, 0], () => { k.add(ball(0.014, 5, 3), C.brass, { ao: false }); k.add(new THREE.ConeGeometry(0.022, 0.075, 5, 1, true), c, { p: [0, -0.045, 0], ao: false }); }, s);
T.dune = {
  key: 'dune', top: 0.33, ring: 0.33, lite: 0.22,
  sign(k, q, p, r, s) { k.group(p, r, () => { paintOn(k, q.mark, starPts(0.62, 8, 0.66), 0, 0, 0); paintOn(k, q.dark, starPts(0.3, 4, 0.5), 0, 0.03, 0); for (const e of [-1, 1]) k.group([-0.95, 0.02, e * 0.5], [0, 0, 0], () => paintOn(k, q.mark, sabrePts(2.1, 0.26, e * 0.42, 5), 0, 0, 0), [1, 1, 1]); }, s); },
  helmet(k, q, p, r = [0, 0, 0]) { k.group(p, r, () => { // a round steel cap with a short spike, a brass brow and mail down the neck
    k.add(lathe([[0.054, 0], [0.056, 0.022], [0.04, 0.052], [0.012, 0.07], [0.006, 0.1], [0, 0.102]], 8), 0xaeb4ac, { ao: false }); k.add(ring(0.054, 0.007, 9, 3), C.brass, { p: [0, 0.006, 0], ao: false }); k.add(arcWall(0.04, 0.056, 0.05, 1.7, 5, 0.004), 0x6b706a, { p: [0, -0.048, 0], r: [0, PI, 0], ao: false }); k.add(box(0.008, 0.045, 0.01, { c: 0 }), C.brass, { p: [0.057, -0.03, 0], ao: false }); }); },
  hull(h, q, { s = [1, 1, 1], deck = true, sponsons = true, skirts = true } = {}) {
    const tr = { L: 0.92, H: 0.31, w: 0.11, z: 0.25 };
    h.group([0, 0, 0], [0, 0, 0], () => {
      h.add(prof([[-0.36, 0.08], [0.32, 0.06], [0.43, 0.2], [0.28, 0.335], [-0.3, 0.335], [-0.42, 0.24]], 0.37), q.paint, {});
      h.sides(e => {
        h.group([0, 0, 0], [0, 0, 0], () => { h.add(prof([[-0.33, 0.03], [0.26, 0.02], [0.4, 0.2], [0.27, 0.285], [-0.27, 0.285], [-0.41, 0.13]], 0.02, { c: 0 }), q.dark, { p: [0, 0, 0.306] }); }, [1, 1, e]);
        h.add(box(0.66, 0.016, 0.15, { c: 0.006 }), q.paint, { p: [-0.02, 0.325, e * 0.265], ao: false }); h.add(box(0.66, 0.02, 0.014, { c: 0 }), C.brass, { p: [-0.02, 0.33, e * 0.342], ao: false }); // fender and its brass edge
        if (skirts) for (let j = 1; j >= 0; j--) for (let i = 0; i < 6; i++) { if (sponsons && j === 1 && (i === 2 || i === 3) || hash(i * 5 + j * 3 + e) < 0.1) continue; h.add(flat(SCALE), j ? q.paint : q.bone, { p: [-0.3 + i * 0.108 + j * 0.054, 0.3 - j * 0.075, e * (0.342 - j * 0.008)], r: [e * PI / 2, 0, 0], s: [1, 1, e], ao: false }); } // scale skirts, pale over green
        if (sponsons) { h.add(prism([[-0.13, 0], [-0.1, 0.105], [0.07, 0.105], [0.11, 0]], 0.17, { c: 0.014, tz: 0.9 }), q.lite, { p: [0, 0.1, e * 0.315], s: [1, 1, e], ao: false });
          h.add(latheX([[0.08, 0.032], [0.13, 0.03], [0.135, 0.018], [0.25, 0.014], [0.255, 0.024], [0.28, 0.024], [0.28, 0]], 6), C.brass, { p: [0, 0.19, e * 0.375], ao: false }); }
        if (skirts) clean(h, () => sabre(h, [0.06, 0.349, e * 0.275], [0, 0, -0.03], { L: 0.45, w: 0.07, bend: e * 0.12 })); // a blade along each fender, sweeping out past the bow
      });
      h.add(prof([[0.28, 0.33], [0.32, 0.36], [0.44, 0.2], [0.41, 0.18]], 0.07, { c: 0.006 }), C.brass, {}); // prow
      h.sides(e => lampAt(h, 0.36, 0.28, e * 0.12, 0.024)); gouge(h, 0.19, 0.338, 0.12, 0.026);
      if (deck) { // a wooden lattice over the engine, a tent rolled up behind it, tassels off its ends
        paintOn(h, C.bore, rect(0.14, 0.26), -0.3, 0.337, 0); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) h.add(flat(rect(0.15, 0.014)), 0x8a6238, { p: [-0.3, 0.342 + (e > 0) * 0.004, -0.09 + i * 0.06], r: [0, e * 0.75, 0], ao: false });
        roll(h, -0.44, 0.27, 0, 0.34, q.bone, 0.045); h.sides(e => { h.add(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 7, 1, true), q.cloth, { p: [-0.44, 0.27, e * 0.05], r: [PI / 2, 0, 0], ao: false }); tassel(h, [-0.45, 0.27, e * 0.19]); });
      }
    }, s);
    return { L: tr.L * s[0], H: tr.H * s[1], w: tr.w * s[2], z: tr.z * s[2] };
  },
  turret(t, q, { y = 0.33, s = [1, 1, 1], gun = {}, man = false, open = true, bustle = true, mark = true } = {}) {
    t.group([0, y, 0], [0, 0, 0], () => {
      t.add(cyl(0.14, 0.14, 0.03, 10), C.soot, { ao: false });
      t.add(prism([[-0.2, -0.11], [-0.1, -0.19], [0.09, -0.175], [0.21, -0.07], [0.21, 0.07], [0.09, 0.175], [-0.1, 0.19], [-0.2, 0.11]], 0.1, { c: 0.012, tx: 0.9, tz: 0.88 }), q.lite, { p: [0, 0.025, 0], ao: false });
      if (mark) { // the ribbed dome, sitting in a collar of the role's own colour
        t.add(ring(0.158, 0.021, 12, 3), q.band, { p: [-0.045, 0.128, 0], ao: false });
        clean(t, () => t.add(sheet(16, 4, (u, v) => { const a = u * TAU, P = [[0.15, 0.01], [0.15, 0.06], [0.11, 0.108], [0.05, 0.142], [0, 0.166]][Math.round(v * 4)], r = P[0] * (1 + 0.07 * cos(a * 8)); return [cos(a) * r, P[1], sin(a) * r]; }, () => [0, 0.03, 0]), q.paint, { p: [-0.045, 0.13, 0], tip: q.bone, ao: false }));
        t.add(lathe([[0.016, 0], [0.022, 0.014], [0.008, 0.03], [0.013, 0.04], [0, 0.09]], 6), C.brass, { p: [-0.045, 0.288, 0], ao: false });
      } else { t.add(cyl(0.13, 0.12, 0.05, 10), q.dark, { p: [-0.03, 0.12, 0], ao: false }); t.add(ring(0.14, 0.014, 12, 3), q.band, { p: [-0.03, 0.13, 0], ao: false }); }
      paintOn(t, q.band, [[-0.03, -0.1], [0.03, -0.085], [0.03, 0.085], [-0.03, 0.1]], 0.145, 0.128, 0); scope(t, q, 0.13, 0.12, -0.11);
      if (bustle) { t.add(box(0.11, 0.075, 0.24, { c: 0.012 }), q.paint, { p: [-0.255, 0.03, 0], ao: false }); hatch(t, q, -0.255, 0.105, 0.045, { man, open, r: 0.05, a: 2.6 }); roll(t, -0.335, 0.07, 0, 0.24, q.cloth, 0.034); this.helmet(t, q, [-0.25, 0.115, -0.08], [0, 0.3, 0]); }
      t.add(box(0.08, 0.1, 0.13, { c: 0.014 }), q.bone, { p: [0.2, 0.04, 0], ao: false }); this.sign(t, q, [0.2, 0.146, 0], [0, 0, 0], 0.032);
    }, s);
    return gun === null ? [0.3, y + 0.095 * s[1], 0] : barrel(t, q, { y: y + 0.095 * s[1], L: 0.7, r: 0.026, x: 0.24 * s[0], ...gun });
  },
  mound(h, q) { // a ring of fallen mud brick with the drift over it, two blades standing in it
    heap(h, 0x9b7c4c, 0xd9bd8a, 0.13, 5);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.2, R = 0.49 + (i % 2) * 0.03; if (i % 5 === 3) continue; h.add(box(0.13, 0.07, 0.09, { c: 0.012 }), i % 3 ? 0xb99462 : 0xd2b482, { p: [cos(a) * R, 0.085, sin(a) * R], r: [(hash(i) - 0.5) * 0.4, -a + PI / 2, (hash(i + 4) - 0.5) * 0.3], ao: false }); }
    h.sides(e => { sabre(h, [-0.34, 0.1, e * 0.44], [e * 0.5 + PI / 2 * e, 0, 1.05], { L: 0.36, w: 0.055, bend: 0.09, hilt: false }); });
    for (let i = 0; i < 3; i++) h.add(prism(starPts(0.05, 4, 0.75, i), 0.02, { c: 0.004 }), SANDS.glaze, { p: [0.45 - i * 0.12, 0.135, 0.33 + i * 0.05], r: [0.4, i, -0.4], ao: false });
  },
  /* what every rider carries: a swallow-tailed pennon. It flies with the desert's wind, whichever way the hull turns */
  dress(k, bp, q) {
    if (k === 'j') return bp; const P = { a: [-0.3, 0.2, 0.26], c: [-0.36, 0.28, 0.14], d: [-0.02, 0.28, -0.26], g: [-0.2, 0.28, 0.2], h: [-0.36, 0.22, 0.16], i: [-0.44, 0.28, 0.2], l: [-0.16, 0.3, 0.24], k: [-0.46, 0.3, 0.24] }[k] || [-0.36, 0.3, 0.24], top = 0.88, L = 0.56, H = 0.31, f = new Kit(q.glow, [q.cloth, q.bone]);
    bp.hull.add(cyl(0.011, 0.008, top + 0.03 - P[1], 5), C.brass, { p: P, ao: false }); bp.hull.add(lathe([[0.012, 0], [0.024, 0.02], [0.008, 0.045], [0, 0.085]], 6), SANDS.steel, { p: [P[0], top + 0.02, P[2]], ao: false });
    const at = (u, v, e = 0) => { const w = 0.03 * sin(u * 6.5) * u, n = u * (1 - abs(2 * v - 1)) * 0.3 * u; return [u * L - n * L, -v * H * 0.42 + w + e - u * 0.05, v * H * 0.95 + w * 0.5 + e * 0.5]; }; // leaning back, so that it is seen from above
    const strip = (c, v0, v1, e) => f.add(sheet(5, 2, (u, v) => at(u, lerp(v0, v1, v), e), () => [0.2, -9, -9]), c, { g: 0.42 }), mark = (c, pts, e) => f.add(flat(pts), c, { g: 0.5, r: [0.42, 0, 0], p: [0, e, 0] });
    strip(q.cloth, 0, 1, 0); strip(q.bone, 0, 0.13, 0.004); strip(q.bone, 0.87, 1, 0.004); f.add(sheet(5, 2, (u, v) => at(u, v, -0.004), () => [0.2, 9, 9]), q.cloth, { g: 0.42 });
    mark(q.bone, starPts(0.085, 8, 0.56).map(([x, z]) => [L * 0.34 + x, H * 0.5 + z]), 0.016); // only the star: sabres this small read as letters
    bp.extra = { ...bp.extra, pennon: { kit: f, p: [P[0], top, P[2]], noShadow: true } }; const old = bp.anim;
    bp.anim = c => { old?.(c); const m = c.x.pennon, g = min(1, abs(c.v) * 0.5); m.rotation.set(sin(c.t * 5.3 + c.seed) * 0.07, 0.1 + sin(c.t * 2.3 + c.seed) * (0.2 - g * 0.08) - (c.body.parent ? c.body.parent.rotation.y : 0), sin(c.t * 3.7 + c.seed) * 0.06, 'YXZ'); m.scale.x = 1 + sin(c.t * 7 + c.seed) * 0.03; }; return bp;
  },
};

// THE PYRE GUARD: one-piece castings slumped over the tracks, stacks and fire boxes, crude weld. A crowned crucible.
const casting = (rx, rz, y0, y1, p = 0.5, top = 0.72, seg = 20) => sheet(seg, 5, (u, v) => { // superellipse body with rolled shoulders and a flat crown
  const a = u * TAU, sg = Math.sign, f = v < 0.8 ? lerp(1, top + 0.12, (v / 0.8) ** 2.6) : v < 0.99 ? top : 0, y = v < 0.8 ? lerp(y0, y1 - 0.015, (v / 0.8) ** 0.9) : y1, l = 1 + 0.012 * sin(a * 5 + v * 9);
  return [sg(cos(a)) * abs(cos(a)) ** p * rx * f * l, y, sg(sin(a)) * abs(sin(a)) ** p * rz * f * l]; }, () => [0, (y0 + y1) / 2 - 0.05, 0]);
const weld = (k, pts) => k.add(sweep(pts, 0.012, 0.01, { seg: 4, steps: 8 }), 0x9a8c7c, { ao: false });
T.pyre = {
  key: 'pyre', top: 0.35, ring: 0.34, lite: 0.3,
  sign(k, q, p, r, s) { k.group(p, r, () => { paintOn(k, q.mark, [[0.05, -0.95], [0.05, 0.95], [-0.25, 0.8], [-0.95, 0.5], [-0.95, -0.5], [-0.25, -0.8]], 0, 0, 0); paintOn(k, q.mark, [[0.25, -0.75], [0.25, 0.75], [1.0, 0.85], [0.62, 0.38], [1.25, 0], [0.62, -0.38], [1.0, -0.85]], 0, 0, 0); paintOn(k, q.dark, rect(0.5, 0.18), -0.45, 0.03, 0); }, s); },
  helmet(k, q, p, r = [0, 0, 0]) { k.group(p, r, () => { k.add(dome(0.054, 8, 3), 0x3b302b, { s: [1, 1.15, 1], ao: false }); k.add(box(0.03, 0.05, 0.075, { c: 0.008 }), 0x8a5a40, { p: [0.034, -0.02, 0], ao: false }); k.light(box(0.006, 0.012, 0.045, { c: 0 }), { p: [0.052, 0.006, 0], c: 0xff8a40, g: 0.7 }); }); }, // furnace mask
  fire: (k, p, r, w, h) => k.group(p, r, () => { k.add(box(0.05, h, w, { c: 0.01 }), C.soot, { ao: false }); k.light(box(0.004, h * 0.6, w * 0.76, { c: 0 }), { p: [0.026, h * 0.2, 0], c: 0xd4450f, g: 0.75 }); for (let i = 0; i < 4; i++) k.add(box(0.012, h * 0.72, 0.012, { c: 0 }), C.ironDark, { p: [0.034, h * 0.14, (i - 1.5) * w * 0.22], ao: false }); }),
  chimney: (k, x, y, z, h = 0.24, r = 0.042, tilt = 0.12) => k.group([x, y, z], [0, 0, tilt], () => { k.add(cyl(r, r * 0.85, h, 8), 0x5a3a30, { ao: false }); k.add(cyl(r * 1.15, r * 1.15, 0.03, 8), C.ironDark, { p: [0, h - 0.02, 0], ao: false }); k.light(flat(ngon(r * 0.85, 7)), { p: [0, h + 0.012, 0], c: 0x9c4a22, g: 0.4 }); k.add(cyl(r * 1.12, r * 1.12, 0.02, 8), C.rust, { p: [0, h * 0.4, 0], ao: false }); }),
  hull(h, q, { s = [1, 1, 1], deck = true } = {}) {
    const tr = { L: 0.8, H: 0.22, w: 0.17, z: 0.26 };
    h.group([0, 0, 0], [0, 0, 0], () => {
      trackFrame(h, { ...tr, wheels: 3, hub: q.oxide });
      h.add(box(0.7, 0.16, 0.34, { c: 0.02 }), q.dark, { p: [0, 0.07, 0] });
      h.add(casting(0.43, 0.35, 0.17, 0.35, 0.55, 0.78), q.paint, { ao: false });
      weld(h, [[0.4, 0.23, -0.2], [0.43, 0.23, 0], [0.4, 0.23, 0.2]]); weld(h, [[0.12, 0.345, -0.27], [0.15, 0.355, -0.05], [0.11, 0.355, 0.1], [0.14, 0.345, 0.27]]); weld(h, [[-0.2, 0.33, 0.29], [0.02, 0.29, 0.33], [0.2, 0.33, 0.29]]);
      h.add(prism([[-0.08, -0.07], [0.09, -0.06], [0.07, 0.08], [-0.09, 0.06]], 0.018, { c: 0.006 }), q.oxide, { p: [0.24, 0.348, 0.13], r: [0, 0.3, -0.06], ao: false }); h.add(prism([[-0.09, -0.05], [0.09, -0.06], [0.08, 0.06], [-0.08, 0.05]], 0.018, { c: 0.006 }), q.oxide, { p: [-0.06, 0.3, -0.31], r: [-0.75, 0.1, 0], ao: false });
      h.sides(e => { h.add(box(0.1, 0.09, 0.09, { c: 0.02 }), q.dark, { p: [0.4, 0.09, e * 0.13] }); h.add(ring(0.03, 0.01, 7, 3), C.ironPale, { p: [0.47, 0.14, e * 0.13], r: [0, 0, PI / 2] }); });
      h.add(box(0.025, 0.05, 0.2, { c: 0.006 }), q.oxide, { p: [0.385, 0.255, 0], r: [0, 0, 0.4], ao: false }); h.light(box(0.01, 0.014, 0.15, { c: 0 }), { p: [0.402, 0.283, 0], r: [0, 0, 0.4], g: 1.1 }); // driver's slit
      lampAt(h, 0.38, 0.3, -0.2, 0.026); gouge(h, 0.27, 0.352, -0.1, 0.032);
      if (deck) { this.chimney(h, -0.36, 0.3, 0.2); this.chimney(h, -0.36, 0.3, -0.2, 0.19); this.fire(h, [-0.41, 0.17, 0], [0, PI, 0], 0.22, 0.14); }
      paintOn(h, 0x2a211e, [[0, -0.09], [-0.12, -0.05], [-0.16, 0.07], [-0.02, 0.1]], -0.17, 0.352, 0);
    }, s);
    return { L: tr.L * s[0], H: tr.H * s[1], w: tr.w * s[2], z: tr.z * s[2] };
  },
  turret(t, q, { y = 0.34, s = [1, 1, 1], gun = {}, man = false, open = true, bustle = true, mark = true } = {}) {
    t.group([0, y, 0], [0, 0, 0], () => {
      t.add(casting(0.22, 0.205, 0.0, 0.18, 0.86, 0.8, 16), q.lite, { ao: false }); t.add(ring(0.218, 0.017, 16, 4), q.dark, { p: [0, 0.03, 0], ao: false });
      hatch(t, q, -0.075, 0.176, 0.06, { man, open, a: 2.4, r: 0.072 }); scope(t, q, 0.09, 0.172, 0.06); scope(t, q, 0.08, 0.172, -0.08);
      paintOn(t, q.band, [[-0.03, -0.155], [0.03, -0.155], [0.03, 0.155], [-0.03, 0.155]], 0.03, 0.183, 0);
      if (mark) this.sign(t, q, [-0.085, 0.184, -0.075], [0, 0, 0], 0.052);
      if (bustle) { t.add(box(0.1, 0.1, 0.2, { c: 0.016 }), q.oxide, { p: [-0.25, 0.03, 0], ao: false }); for (let i = 0; i < 5; i++) t.add(new THREE.IcosahedronGeometry(0.03, 0), 0x1d1917, { p: [-0.27 + (i % 2) * 0.04, 0.135, -0.07 + i * 0.035], r: [i, i, 0], ao: false }); }
      t.add(casting(0.09, 0.12, 0, 0.13, 0.6, 0.7, 10), q.oxide, { p: [0.2, 0.02, 0], ao: false }); gouge(t, 0.12, 0.182, -0.01, 0.022);
      this.helmet(t, q, [-0.02, 0.09, -0.22], [-1.0, 0, 0]);
    }, s);
    return gun === null ? [0.3, y + 0.09 * s[1], 0] : barrel(t, q, { y: y + 0.09 * s[1], L: 0.6, r: 0.036, x: 0.24 * s[0], ...gun });
  },
  mound(h, q) { // slag heap, still warm in the cracks
    heap(h, 0x2e2825, 0x57504a, 0.15, 9);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + hash(i) * 0.4; h.add(new THREE.IcosahedronGeometry(0.06 + hash(i + 5) * 0.045, 0), i % 3 ? 0x4c4540 : 0x6b4a3c, { p: [cos(a) * 0.5, 0.09, sin(a) * 0.48], r: [i, i * 2, 0], s: [1.2, 0.8, 1], ao: false }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, b = a + 0.2; h.light(sweep([[cos(a) * 0.38, 0.165, sin(a) * 0.37], [cos(b) * 0.44, 0.15, sin(b) * 0.42], [cos(a) * 0.52, 0.085, sin(a) * 0.5]], 0.011, 0.006, { seg: 3, steps: 4 }), { c: 0x9c4a22, g: 0.55 }); }
  },
};
// Spoil thrown up round a dug-in hull: an uneven bank, open over the deck
const heap = (h, lo, hi, H, n) => h.add(sheet(22, 5, (u, v) => { const a = u * TAU, w = 1 + 0.07 * sin(a * 3 + n) + 0.05 * sin(a * 7 + n * 2), r = lerp(0.6, 0.3, v) * w, y = sin(min(1, v * 1.45) * PI / 2) * H * (1 + 0.25 * sin(a * 2 + n)) - (v > 0.8 ? 0.02 : 0); return [cos(a) * r, max(0, y), sin(a) * r * 0.96]; }, () => [0, -0.5, 0]), lo, { tip: hi, ao: false });

// ---------------------------------------------------------------- roles
const start = (F, glow, biome) => {
  const f = F.key, mud = { trench: 0xb4bda2, dune: 0x8fa878, pyre: 0x6a5a52 }[f], paint = mixHex(biome.paint, mud, { trench: 0.42, dune: 0.12, pyre: 0.25 }[f]);
  const q = { F, glow, paint, lite: f === 'pyre' ? 0xa04c33 : mixHex(biome.paint, mud, f === 'dune' ? 0.55 : 0.8), dark: mixHex(biome.trim, 0x8a8070, 0.12), mark: mixHex(biome.mark, 0xe8dcc0, f === 'dune' ? 0.05 : 0.25), band: mixHex(glow, paint, 0.3), oxide: 0xa04c33, bone: SANDS.bone,
    cloth: { trench: 0x7e7866, dune: SANDS.green, pyre: 0x4a3c34 }[f], coat: { trench: 0x5c6254, dune: 0xd8ccb0, pyre: 0x5a3a2e }[f] };
  const own = [paint, q.lite, q.band, q.mark, ...(f === 'dune' ? [q.bone, SANDS.steel, C.brass, q.cloth] : [])]; return { q, h: new Kit(glow, own), t: new Kit(glow, own) };
};
const rock = (c, k = 0.012) => { c.body.rotation.z = clamp(c.accel * k, -0.05, 0.05); };

const ROLES = {
  a(F, { q, h, t }) { // Husk: driven into the ground up to its deck and left there
    h.group([-0.02, -0.12, 0], [0.09, 0, 0.07], () => F.hull(h, q, { s: [0.94, 1, 0.94], deck: false, skirts: false, sponsons: false })); F.mound(h, q);
    const m = F.turret(t, q, { y: F.ring - 0.09, gun: { L: 0.6 } }); lampAt(t, 0.13, F.ring + 0.04, 0.17, 0.028);
    return { hull: h, turret: t, muzzle: m, anim(c) { c.inner.rotation.x = sin(c.t * 0.9 + c.seed) * 0.01; } };
  },
  b(F, { q, h, t }) { // Pilgrim: the line tank, carrying everything its crew owns
    const tr = F.hull(h, q), y = F.top, m = F.turret(t, q, { y: F.ring, man: true });
    h.add(sheet(10, 4, (u, v) => { const a = u * TAU, r = cos(v * PI / 2) ** 0.5; return [cos(a) * r * 0.085, sin(v * PI / 2) * 0.12, sin(a) * r * 0.2 * (1 + 0.06 * sin(a * 5))]; }, () => [0, 0, 0]), mixHex(q.cloth, q.glow, 0.35), { p: [-0.41, y - 0.05, 0], ao: false }); // tarped baggage
    h.sides(e => cable(h, [[-0.48, y - 0.02, e * 0.08], [-0.42, y + 0.08, e * 0.08], [-0.33, y - 0.01, e * 0.09]], 0x2a1f16)); roll(h, -0.5, y - 0.07, 0, 0.36, 0x7a6547, 0.042);
    h.add(cyl(0.01, 0.008, 0.34, 4), C.ironDark, { p: [-0.36, y - 0.03, -0.24] }); h.add(box(0.1, 0.012, 0.012, { c: 0 }), C.ironDark, { p: [-0.33, y + 0.3, -0.24] }); h.light(ball(0.03, 6, 4), { p: [-0.29, y + 0.25, -0.24], g: 1.15 }); // lantern on a crook
    return { hull: h, turret: t, tracks: tr, muzzle: m, anim: rock };
  },
  c(F, { q, h, t }) { // Lancer: narrow hull, needle gun twice as long as its turret
    const tr = F.hull(h, q, { s: [1.04, 0.9, 0.76], sponsons: false }), y = F.ring * 0.9; F.turret(t, q, { y, s: [1.1, 0.86, 0.7], gun: null, open: false, bustle: false });
    const Y = y + 0.09, g = mixHex(q.paint, 0x9fb2c4, 0.4);
    t.add(latheX([[0.2, 0.05], [0.36, 0.046], [0.37, 0.03], [0.66, 0.024], [0.67, 0.018], [0.98, 0.013], [0.98, 0]], 8), g, { p: [0, Y, 0], ao: false });
    t.add(latheX([[0.93, 0.013], [0.935, 0.032], [0.96, 0.032], [0.965, 0.022], [1.0, 0.022], [1.0, 0]], 7), C.ironPale, { p: [0, Y, 0], ao: false });
    for (const x of [0.42, 0.49, 0.56]) t.light(latheX([[x, 0.028], [x + 0.008, 0.036], [x + 0.022, 0.036], [x + 0.03, 0.028]], 7), { p: [0, Y, 0], g: 0.85 }); // hot collars
    t.sides(e => t.add(sweep([[0.18, Y - 0.02, e * 0.08], [0.32, Y + 0.02, e * 0.05], [0.4, Y + 0.03, e * 0.02]], 0.014, 0.01, { seg: 4, steps: 5 }), C.ironDark, { ao: false }));
    t.add(prism([[-0.44, -0.05], [-0.22, -0.085], [-0.22, 0.085], [-0.44, 0.05]], 0.1, { c: 0.014 }), q.dark, { p: [0, y + 0.04, 0], ao: false }); paintOn(t, q.band, rect(0.07, 0.1), -0.36, y + 0.143, 0); // counterweight
    h.add(cyl(0.02, 0.02, 0.05, 5), C.ironDark, { p: [0.4, F.top * 0.78, 0] }); // travel lock
    return { hull: h, turret: t, tracks: tr, muzzle: [1.02, Y, 0], recoil: 0.14, anim: c => rock(c, 0.015) };
  },
  d(F, { q, h, t }) { // Sexton: low and quick, two grave spades cocked up behind, open crate of mines between them
    const tr = F.hull(h, q, { s: [0.98, 0.84, 0.94], deck: false, sponsons: false }), y = F.top * 0.84;
    h.sides(e => { for (let i = 0; i < 4; i++) paintOn(h, i % 2 ? q.dark : q.glow, [[-0.03, -0.06], [0.03, -0.06], [0.06, 0.06], [0, 0.06]], 0.12 + i * 0.06, (F.key === 'pyre' ? y + 0.006 : F.key === 'dune' ? y + 0.03 : 0.2), e * (F.key === 'pyre' ? 0.2 : 0.25));
      h.group([-0.32, y - 0.02, e * 0.19], [e * 0.25, e * 0.42, -0.16], () => { h.add(box(0.36, 0.035, 0.035, { c: 0.008 }), C.ironDark, { p: [-0.02, 0, 0], ao: false }); h.add(cyl(0.026, 0.026, 0.12, 6), C.ironPale, { p: [0.08, 0.015, -0.06], r: [PI / 2, 0, 0], ao: false });
        h.add(prism([[-0.15, -0.055], [-0.15, 0.055], [-0.19, 0.12], [-0.38, 0.115], [-0.48, 0.03], [-0.48, -0.03], [-0.38, -0.115], [-0.19, -0.12]], 0.026, { c: 0.012 }), 0xb0a998, { ao: false }); h.add(box(0.24, 0.022, 0.03, { c: 0 }), q.dark, { p: [-0.27, 0.024, 0], ao: false }); streak(h, -0.24, 0.03, 0.06, 0.18, 0.07, 0x6a4028); streak(h, -0.3, 0.03, -0.06, 0.15, 0.07, 0x4e4032); }, 0.84); });
    h.add(box(0.2, 0.08, 0.25, { c: 0.01, tx: 1.06, tz: 1.06 }), C.wood, { p: [-0.32, y - 0.01, 0], ao: false });
    for (let i = 0; i < 4; i++) { const x = -0.37 + (i % 2) * 0.098, z = (i >> 1) * 0.11 - 0.055; h.add(cyl(0.048, 0.044, 0.035, 8), 0x4a463a, { p: [x, y + 0.06, z], ao: false }); h.light(dome(0.02, 6, 2), { p: [x, y + 0.093, z], g: 1.1 }); }
    const m = F.turret(t, q, { y: F.ring * 0.84, s: [0.78, 0.86, 0.8], bustle: false, gun: { L: 0.42, r: 0.036 } });
    return { hull: h, turret: t, tracks: tr, muzzle: m, anim: c => rock(c, 0.02) };
  },
  e(F, { q, h, t }) { // Cantor: three barrels fanned from one wide mantlet, shells standing in a choir behind
    const tr = F.hull(h, q); F.turret(t, q, { y: F.ring, s: [1, 1, 1.1], gun: null, bustle: false }); const Y = F.ring + 0.1;
    t.add(prism([[0.1, -0.16], [0.24, -0.15], [0.29, 0], [0.24, 0.15], [0.1, 0.16]], 0.13, { c: 0.018 }), q.dark, { p: [0, Y - 0.065, 0], ao: false });
    for (const i of [-1, 0, 1]) t.group([0.02, 0, i * 0.055], [0, -i * 0.27, 0], () => { const L = i ? 0.56 : 0.64; barrel(t, q, { y: Y, x: 0.2, L, r: 0.034 }); t.add(latheX([[L - 0.21, 0.05], [L - 0.205, 0.056], [L - 0.155, 0.056], [L - 0.15, 0.05]], 8), q.band, { p: [0, Y, 0], ao: false }); });
    t.add(box(0.1, 0.09, 0.36, { c: 0.012 }), q.dark, { p: [-0.27, F.ring + 0.03, 0], ao: false }); for (let i = 0; i < 5; i++) shellAt(t, [-0.27, F.ring + 0.1, (i - 2) * 0.072], [0, 0, 0.12], mixHex(q.glow, 0x8a4a2a, 0.35), 1 - abs(i - 2) * 0.08);
    return { hull: h, turret: t, tracks: tr, muzzle: [0.65, Y, 0], anim(c) { rock(c); c.inner.scale.setScalar(1 + c.tele * 0.03 * (1 + sin(c.t * 30) * 0.3)); } };
  },
  f(F, { q, h, t }) { // Bulwark: the plate's angular width is exactly the arc that turns shells
    const tr = F.hull(h, q, { s: [0.8, 1, 0.92], sponsons: false }), half = FOES.f.shield, R0 = 0.43, R1 = 0.52, f = F.key, main = { trench: q.lite, dune: q.lite, pyre: mixHex(q.oxide, q.lite, 0.45) }[f], alt = { trench: 0x8a6248, dune: SANDS.bone, pyre: 0x6a5f58 }[f];
    const door = hits => { const k = new Kit(q.glow, [main, q.band, q.mark]), N = 7, w = half / N, gone = { 3: [], 2: [5], 1: [1, 4, 5] }[hits], low = { 3: {}, 2: { 4: 0.36, 6: 0.42 }, 1: { 0: 0.38, 2: 0.3, 3: 0.4, 6: 0.28 } }[hits];
      for (let i = 0; i < N; i++) { const a = lerp(-half, half, (i + 0.5) / N), out = gone.includes(i), H = out ? (hits === 2 ? 0.24 : 0.14) : low[i] ?? 0.47 + (f === 'dune' ? (i % 2) * 0.05 : f === 'pyre' ? 0.02 : (i === 3) * 0.05);
        k.add(arcWall(R0, R1, H, w * (hits === 3 ? 0.98 : 0.92), 2, 0.026), i % 3 === 1 ? alt : main, { p: [0, 0.03, 0], r: [0, -a, 0] });
        if (out || low[i]) k.light(box(0.07, 0.01, 0.045, { c: 0 }), { p: [cos(a) * 0.475, H + 0.028, sin(a) * 0.475], r: [0, -a, 0], c: 0xb85a2a, g: 0.4 }); // torn edge, still hot
        else { if (f !== 'pyre') bolts(k, [-0.5, 0.5].map(e => [cos(a + e * w) * 0.475, H + 0.03, sin(a + e * w) * 0.475]), 0.017); else if (i < N - 1) { const b = a + w; weld(k, [[cos(b) * R1, 0.1, sin(b) * R1], [cos(b) * (R1 + 0.006), 0.3, sin(b) * (R1 + 0.006)], [cos(b) * 0.475, H + 0.03, sin(b) * 0.475]]); } }
        if (f === 'dune' && !out && !low[i] && i % 3 === 0) k.add(prism(starPts(i === 3 ? 0.085 : 0.06, 8, 0.66), 0.022, { c: 0.006 }), C.brass, { p: [cos(a) * R1, 0.24, sin(a) * R1], r: [0, -a, -PI / 2], ao: false }); // star bosses
        if (i % 2 && !out) k.group([cos(a) * (R1 + 0.005), 0.2, sin(a) * (R1 + 0.005)], [0, -a, 0], () => gouge(k, 0, 0, 0, 0.03, [0, 0, -PI / 2])); }
      const spans = { 3: [[-1, 1]], 2: [[-1, 0.4], [0.72, 1]], 1: [[-1, -0.72], [-0.42, 0.14], [0.72, 1]] }[hits];
      for (const [u, v] of spans) { for (const y of [0.09, 0.34]) k.add(arcWall(R1 - 0.015, R1 + 0.026, 0.05, half * (v - u) / 2, 5, 0.012), q.dark, { p: [0, y, 0], r: [0, -half * (u + v) / 2, 0] }); }
      if (hits === 3) for (const e of [-1, 1]) k.group([cos(e * w) * 0.475, 0.53, sin(e * w) * 0.475], [0, -e * w, 0], () => k.add(box(0.05, 0.014, 0.1, { c: 0 }), q.band, { ao: false }));
      const cracks = { 3: [], 2: [[0.12, 0.4], [-0.45, -0.35]], 1: [[-0.3, 0.5], [0.02, -0.45], [-0.85, 0.4]] }[hits];
      for (const [e, lean] of cracks) { const a = e * half, i = Math.floor((e + 1) / 2 * N), H = gone.includes(i) ? 0.14 : low[i] ?? 0.47 + (f === 'dune' ? (i % 2) * 0.05 : f === 'pyre' ? 0.02 : (i === 3) * 0.05); // splits follow the height of the slab they run through
        k.group([cos(a) * (R1 + 0.006), 0.04 + H / 2, sin(a) * (R1 + 0.006)], [0, -a, 0], () => k.add(box(0.012, H * 0.92, 0.026, { c: 0 }), C.bore, { r: [lean * 0.6, 0, 0], p: [0, -H * 0.44, -lean * H * 0.26], ao: false })); k.add(box(0.13, 0.014, 0.028, { c: 0 }), C.bore, { p: [cos(a) * 0.475, H + 0.026, sin(a) * 0.475], r: [0, -a + lean, 0], ao: false }); }
      return k; };
    h.sides(e => { h.add(sweep([[0.12, 0.2, e * 0.16], [0.3, 0.27, e * 0.19], [0.42, 0.33, e * 0.19]], 0.026, 0.022, { seg: 5, steps: 5 }), C.ironDark); }); // braces behind the plate
    t.add(cyl(0.17, 0.15, 0.09, 10), q.dark, { p: [0, F.ring - 0.01, 0], ao: false }); const y = F.ring + 0.07, m = F.turret(t, q, { y, s: [0.84, 1, 0.9], gun: { L: 0.52, r: 0.036 }, bustle: true });
    return { hull: h, turret: t, tracks: tr, muzzle: m, extra: { plate3: { kit: door(3) }, plate2: { kit: door(2) }, plate1: { kit: door(1) } }, wreck: 'plate1',
      anim(c) { c.body.rotation.z = -min(1, abs(c.v)) * 0.012; for (let i = 1; i < 4; i++) c.x['plate' + i].visible = c.plate === i; } };
  },
  g(F, { q, h, t }) { // Augur: gun platform jacked up on four outriggers, a great ranging lens and a long rangefinder tube
    const n = { trench: 4, dune: 8, pyre: 12 }[F.key];
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2;
      h.group([0, 0, 0], [0, -a, 0], () => { h.add(prof([[0.1, 0.12], [0.5, 0.06], [0.55, 0.1], [0.5, 0.14], [0.1, 0.24]], 0.085), i % 2 ? q.paint : q.lite, { ao: false }); h.add(cyl(0.1, 0.075, 0.035, 8), q.dark, { p: [0.51, 0, 0], ao: false }); h.add(cyl(0.022, 0.022, 0.2, 6), C.ironPale, { p: [0.51, 0.02, 0], ao: false }); h.add(box(0.012, 0.014, 0.09, { c: 0 }), C.ironDark, { p: [0.51, 0.215, 0], r: [0, i, 0], ao: false }); }); }
    h.add(prism(ngon(0.31, n, n === 4 ? PI / 4 : 0), 0.18, { c: 0.02, tx: 0.86, tz: 0.86 }), q.paint, { p: [0, 0.12, 0], ao: false }); h.add(cyl(0.2, 0.18, F.ring - 0.28, 10), q.dark, { p: [0, 0.29, 0], ao: false });
    can(h, -0.02, 0.18, 0.31, 0x4d5a46, PI / 2); h.add(box(0.2, 0.08, 0.1), C.wood, { p: [-0.02, 0.1, -0.33] }); cable(h, [[-0.25, 0.25, 0.1], [-0.4, 0.1, 0.12], [-0.52, 0.02, 0.02], [-0.58, 0.015, -0.14]]);
    const m = F.turret(t, q, { y: F.ring, open: false, bustle: false, mark: false, s: [1, 0.9, 1], gun: { L: 0.86, r: 0.028 } }), y = F.ring + 0.17;
    t.group([-0.07, y, 0], [0, 0, -0.42], () => { // the lens, tipped toward its aim and far too big for the hull
      t.add(cyl(0.12, 0.165, 0.1, 14), q.dark, { ao: false }); t.add(ring(0.168, 0.024, 16, 4), C.brass, { p: [0, 0.11, 0], ao: false });
      t.light(dome(0.15, 12, 3), { p: [0, 0.095, 0], s: [1, 0.4, 1], c: mixHex(q.glow, 0x04180c, 0.68), g: 0.6 }); t.light(ring(0.09, 0.011, 14, 3), { p: [0, 0.15, 0], g: 0.8 }); t.add(dome(0.05, 8, 2), 0x040806, { p: [0, 0.145, 0], s: [1, 0.4, 1], ao: false });
      t.sides(e => t.add(box(0.05, 0.12, 0.03, { c: 0.006 }), q.paint, { p: [0, 0.0, e * 0.185], ao: false })); });
    t.add(cyl(0.032, 0.032, 0.66, 8), q.lite, { p: [-0.23, y + 0.0, -0.33], r: [PI / 2, 0, 0], ao: false }); t.sides(e => { t.add(box(0.09, 0.09, 0.075, { c: 0.014 }), q.paint, { p: [-0.23, y - 0.045, e * 0.32], ao: false }); t.light(ngonDisc(0.026), { p: [-0.183, y, e * 0.32], r: [0, 0, -PI / 2], g: 1.0 }); });
    return { hull: h, turret: t, muzzle: m, anim(c) { c.inner.rotation.z = sin(c.t * 0.8 + c.seed) * 0.01 - c.tele * 0.02; } };
  },
  h(F, { q, h, t }) { // Shade: a light hull under a torn shroud, two slits looking out
    const tr = F.hull(h, q, { s: [0.8, 0.86, 0.78], deck: false, skirts: false, sponsons: false }), Y = F.ring * 0.86, k = new Kit(q.glow), f = F.key, cl = { trench: 0x5e6064, dune: 0x2b5a40, pyre: 0x33292a }[f], hi = { trench: 0xa9a9a4, dune: 0x5c8a68, pyre: 0x6e5148 }[f];
    // cloth height over the hull: flat on the deck, falling in folds to a torn hem
    const at = (a, d) => { const b = 0.8 / max(abs(cos(a)), abs(sin(a)), 0.8), R = b * (1 + 0.3 * (b - 0.8)), fold = 1 + 0.055 * sin(a * 11 + 1) * d * d, r = d * R * fold, y = (Y + 0.012) * (d < 0.68 ? 1 - 0.05 * d : lerp(0.966, 0.13, ((d - 0.68) / 0.32) ** 1.25)); return [cos(a) * r * (cos(a) < 0 ? 0.6 : 0.53), y, sin(a) * r * 0.45]; };
    k.add(sheet(32, 6, (u, v) => { const a = u * TAU, i = Math.round(u * 32) % 32, p = at(a, [1, 0.88, 0.76, 0.68, 0.4, 0.2, 0][Math.round(v * 6)]); if (v < 0.01) p[1] += (i % 3 === 1 ? 0.07 : 0) * hash(i) + (i % 9 === 4 ? 0.12 : 0) - 0.02; return p; }, () => [0, 0, 0]), cl, { tip: hi, ao: false });
    const over = (z0, x0) => [1, 0.86, 0.72, 0.5].map(d => { const p = at(atan2(z0, x0), d); return [p[0], p[1] + 0.012, p[2]]; });
    k.sides(e => { for (const x of [-0.75, 0.7]) k.add(sweep(over(e, x), 0.008, 0.008, { seg: 4, steps: 6 }), 0x8a7452, { ao: false }); });
    if (f === 'dune') for (const x of [-0.36, -0.24, 0.24, 0.33]) paintOn(k, q.bone, rect(0.045, 0.36), x, Y + 0.004, 0, [0, 0.05, 0]); // awning stripes
    if (f === 'trench') for (let i = 0; i < 9; i++) paintOn(k, i % 2 ? 0x4b5140 : 0x807a62, ngon(0.05, 5, i), -0.38 + (i % 5) * 0.19, Y + 0.004 + i * 0.0005, (i % 3 - 1) * 0.14); // rags knotted in the net
    if (f === 'pyre') for (let i = 0; i < 5; i++) { paintOn(k, q.oxide, [[-0.05, -0.04], [0.05, -0.05], [0.06, 0.04], [-0.04, 0.05]], [-0.36, 0.3, -0.3, 0.26, -0.4][i], Y + 0.004, [-0.13, 0.12, 0.14, -0.14, 0][i], [0, i, 0]); k.light(flat(ngon(0.012, 5)), { p: [0.3 - i * 0.16, Y + 0.008, 0.17 * (i % 2 ? 1 : -1)], c: 0x9c4a22, g: 0.5 }); } // hide patched and singed
    const hood = sheet(16, 6, (u, v) => { const a = u * TAU, r = cos(v * PI / 2) ** 0.55 * (1 + 0.05 * sin(a * 6) * (1 - v)); return [cos(a) * r * 0.21 - 0.07 * v * v, sin(v * PI / 2) * 0.2 * (1 - 0.18 * (cos(a) < 0)), sin(a) * r * 0.17]; }, () => [0, 0.05, 0]);
    t.add(hood, cl, { p: [-0.02, Y - 0.01, 0], tip: hi, ao: false }); t.add(box(0.06, 0.09, 0.2, { c: 0.012 }), C.soot, { p: [0.165, Y + 0.045, 0], ao: false }); t.sides(e => t.light(box(0.014, 0.022, 0.055, { c: 0 }), { p: [0.2, Y + 0.1, e * 0.052], g: 1.3 }));
    cable(t, [[-0.02, Y + 0.02, -0.19], [-0.06, Y + 0.185, -0.09], [-0.06, Y + 0.185, 0.09], [-0.02, Y + 0.02, 0.19]], 0x3a2c20); F.helmet(t, q, [-0.2, Y + 0.1, 0.09], [0.5, 0, 0.9]);
    const m = barrel(t, q, { y: Y + 0.075, L: 0.6, r: 0.03, x: 0.18 }); t.add(latheX([[0.3, 0.04], [0.31, 0.05], [0.4, 0.046], [0.41, 0.036]], 7), cl, { p: [0, Y + 0.075, 0], ao: false }); // rag round the barrel
    return { hull: h, turret: t, tracks: tr, muzzle: m, extra: { veil: { kit: k } },
      anim(c) { const g = min(1, abs(c.v)); c.x.veil.scale.set(1 + sin(c.t * 2.1 + c.seed) * 0.015 + g * 0.03, 1 + sin(c.t * 2.7) * 0.02, 1 + sin(c.t * 1.7 + 2) * 0.03 - g * 0.03); c.x.veil.rotation.z = sin(c.t * 1.9) * 0.008 - g * 0.015; } };
  },
  i(F, { q, h, t }) { // Ossuary: carrier with a cradle of pods down each flank, under barred clamshells that swing out
    const tr = F.hull(h, q, { s: [0.96, 0.8, 1], deck: false, skirts: false, sponsons: false }), y = F.top * 0.8, X = [-0.25, 0, 0.25];
    h.sides(e => { h.add(box(0.76, 0.07, 0.2, { c: 0.012 }), q.dark, { p: [0, y - 0.05, e * 0.28], ao: false }); h.add(box(0.8, 0.09, 0.03, { c: 0.01 }), q.lite, { p: [0, y - 0.05, e * 0.39], ao: false }); bolts(h, X.map(x => [x + 0.12, y + 0.04, e * 0.39]), 0.014); });
    h.add(box(0.1, 0.1, 0.4, { c: 0.014 }), q.paint, { p: [-0.41, y - 0.05, 0], ao: false }); roll(h, -0.42, y + 0.09, 0, 0.34, q.cloth, 0.04); F.sign(h, q, [0.3, y + 0.01, 0], [0, 0, 0], 0.055);
    const pods = new Kit(q.glow); pods.sides(e => { for (const x of X) { pods.light(ball(0.09, 8, 5), { p: [x, 0.05, e * 0.27], s: [1.05, 0.95, 0.95], c: mixHex(q.glow, 0x3a0a24, 0.62), g: 0.42 }); pods.add(ring(0.092, 0.014, 10, 3), C.ironDark, { p: [x, 0.055, e * 0.27], ao: false }); pods.light(ball(0.032, 6, 4), { p: [x, 0.13, e * 0.27], c: mixHex(q.glow, 0xffe0d0, 0.3), g: 0.75 }); } });
    const lid = e => { const k = new Kit(q.glow, [q.paint, q.lite]), z = v => -e * v; // origin at the hinge on the outer rim
      for (let i = 0; i < 4; i++) { const x = -0.375 + i * 0.25; k.add(sweep([[x, 0, 0], [x, 0.1, z(0.012)], [x, 0.17, z(0.08)], [x, 0.175, z(0.21)]], 0.021, 0.017, { seg: 4, steps: 6 }), i % 3 ? q.lite : C.ironPale, { ao: false }); }
      k.add(box(0.77, 0.1, 0.02, { c: 0.006 }), q.paint, { p: [0, 0.01, 0], ao: false }); k.add(box(0.79, 0.022, 0.045, { c: 0.006 }), q.lite, { p: [0, 0.165, z(0.21)], ao: false }); k.add(box(0.79, 0.018, 0.04, { c: 0.006 }), q.lite, { p: [0, 0.155, z(0.05)], ao: false }); return k; };
    const m = F.turret(t, q, { y: y + 0.03, s: [0.74, 1.05, 0.72], bustle: false, open: false, gun: { L: 0.56, r: 0.036 } });
    return { hull: h, turret: t, tracks: tr, muzzle: m, extra: { pods: { kit: pods, p: [0, y, 0] }, ribL: { kit: lid(1), p: [0, y, 0.39] }, ribR: { kit: lid(-1), p: [0, y, -0.39] } },
      anim(c) { const o = max(c.tele, min(1, c.hatch * 1.6)), b = sin(c.t * 2.4 + c.seed); c.x.ribL.rotation.x = o * 0.95 + b * 0.012 + 0.012; c.x.ribR.rotation.x = -c.x.ribL.rotation.x; c.x.pods.scale.y = 1 + b * 0.04 + o * 0.12 * (1 + sin(c.t * 26) * 0.25); } };
  },
  j(F, { q, h, t }) { // Mite: a crawling charge on a wire. Nobody inside
    const f = F.key, tr = { L: f === 'dune' ? 0.44 : 0.4, H: f === 'dune' ? 0.19 : 0.14, w: 0.07, z: 0.14 }; trackFrame(h, { ...tr, wheels: 3 });
    h.add(box(0.32, 0.09, 0.2, { c: 0.012 }), q.paint, { p: [0, 0.07, 0] });
    if (f === 'trench') { h.add(prof([[-0.16, 0.14], [0.13, 0.14], [0.2, 0.17], [0.1, 0.25], [-0.16, 0.25]], 0.2), q.lite, { ao: false }); h.sides(e => h.add(box(0.36, 0.014, 0.08, { c: 0.004 }), q.paint, { p: [0, 0.155, e * 0.14], ao: false })); }
    else if (f === 'dune') { h.add(cyl(0.095, 0.095, 0.3, 9), q.bone, { p: [-0.15, 0.2, 0], r: [0, 0, -PI / 2], ao: false }); for (const x of [-0.08, 0.08]) h.add(new THREE.CylinderGeometry(0.102, 0.102, 0.022, 9, 1, true), q.dark, { p: [x, 0.2, 0], r: [0, 0, PI / 2], ao: false }); }
    else { h.add(casting(0.19, 0.13, 0.12, 0.27, 0.8, 0.7, 12), q.lite, { ao: false }); weld(h, [[-0.02, 0.2, -0.14], [0, 0.275, 0], [-0.02, 0.2, 0.14]]); }
    h.light(box(0.2, 0.012, 0.022, { c: 0 }), { p: [-0.02, f === 'trench' ? 0.25 : f === 'dune' ? 0.29 : 0.272, 0], g: 1.2 }); h.light(dome(0.036, 7, 3), { p: [0.03, f === 'trench' ? 0.25 : 0.275, 0], g: 1.35 }); h.sides(e => { h.light(ball(0.018, 5, 4), { p: [0.19, 0.16, e * 0.05], g: 1.2 }); h.add(sweep([[0.15, 0.13, e * 0.06], [0.23, 0.14, e * 0.07], [0.28, 0.12, e * 0.04]], 0.014, 0.008, { seg: 4, steps: 3 }), C.ironPale, { ao: false }); });
    h.add(cyl(0.05, 0.05, 0.07, 8), C.wood, { p: [-0.2, 0.2, -0.035], r: [PI / 2, 0, 0], ao: false }); cable(h, [[-0.22, 0.22, 0], [-0.3, 0.12, 0.03], [-0.34, 0.02, -0.03]]); paintOn(h, q.band, rect(0.05, 0.13), -0.1, f === 'trench' ? 0.254 : 0.3, 0);
    return { hull: h, turret: t, tracks: tr, muzzle: [0.26, 0.2, 0], anim(c) { c.body.position.y = abs(sin(c.dist * 11)) * 0.012; c.body.rotation.x = sin(c.dist * 9) * 0.04; c.body.scale.setScalar(1 + c.tele * 0.14 * (0.6 + 0.4 * sin(c.t * 40))); } };
  },
  k(F, { q, h, t }) { // Howitzer: open fighting bay, a fat short tube pointed at the sky
    const tr = F.hull(h, q, { deck: false, sponsons: false }), y = F.ring, up = 0.8;
    h.add(box(0.24, 0.05, 0.5, { c: 0.01 }), q.dark, { p: [-0.4, y - 0.07, 0], ao: false }); for (let i = 0; i < 5; i++) shellAt(h, [-0.32, y - 0.005, (i - 2) * 0.095], [0, 0, PI / 2 - 0.05], q.glow, [1.25, 1.1, 1.25]); // fat rounds laid out ready
    h.sides(e => { h.group([-0.46, y - 0.12, e * 0.24], [0, 0, 0.3], () => { h.add(box(0.05, 0.2, 0.16, { c: 0.01 }), C.ironPale, { ao: false }); h.add(box(0.08, 0.03, 0.03, { c: 0 }), C.ironDark, { p: [0.03, 0.12, 0] }); }); });
    t.add(cyl(0.22, 0.22, 0.03, 12), q.dark, { p: [0, y, 0], ao: false }); paintOn(t, C.soot, ngon(0.2, 10), 0, y + 0.032, 0);
    const wall = F.key === 'trench' ? [[0.1, 0.23, 0.02], [0.25, 0.1, 0.62]] : F.key === 'dune' ? [[0.1, 0.23, 0.12], [0.24, 0.09, 0.9]] : [[0.08, 0.24, -0.05], [0.25, 0.1, 0.75]];
    t.sides(e => { // splinter shield, open at the back
      t.add(box(0.3, 0.2, 0.024, { c: 0.008 }), q.paint, { p: [wall[0][0] - 0.12, y + 0.02, e * wall[0][1]], r: [0, e * wall[0][2], 0], ao: false }); t.add(box(0.2, 0.24, 0.026, { c: 0.008 }), q.lite, { p: [wall[1][0] - 0.03, y + 0.02, e * (wall[1][1] + 0.055)], r: [0, e * wall[1][2], 0], ao: false });
      t.add(ball(0.055, 6, 4), q.coat, { p: [-0.11, y + 0.1, e * 0.125], s: [0.8, 1.1, 1], ao: false }); F.helmet(t, q, [-0.1, y + 0.17, e * 0.125]); // two of the crew at the breech
      t.add(box(0.12, 0.17, 0.03, { c: 0.008 }), q.dark, { p: [0.0, y + 0.03, e * 0.09], ao: false }); });
    t.group([-0.04, y + 0.13, 0], [0, 0, up], () => {
      t.add(latheX([[-0.12, 0], [-0.12, 0.09], [0.04, 0.095], [0.05, 0.08], [0.24, 0.08], [0.25, 0.1], [0.39, 0.108], [0.41, 0.095], [0.41, 0.07]], 11), mixHex(q.paint, C.ironDark, 0.3), { ao: false }); t.add(latheX([[0.405, 0.074], [0.36, 0.068], [0.355, 0]], 10), C.bore, { ao: false });
      t.add(latheX([[0.285, 0.107], [0.29, 0.113], [0.335, 0.115], [0.34, 0.109]], 11), q.band, { ao: false }); t.add(latheX([[0.4, 0.1], [0.415, 0.1], [0.415, 0.072]], 11), C.ironPale, { ao: false });
      t.sides(e => t.add(latheX([[-0.05, 0], [-0.05, 0.024], [0.2, 0.024], [0.2, 0]], 6), C.ironPale, { p: [0, 0.075, e * 0.06], ao: false })); });
    lampAt(t, 0.24, y + 0.12, 0.1, 0.02); t.add(box(0.06, 0.012, 0.14, { c: 0 }), q.band, { p: [0.17, y + 0.25, 0], ao: false });
    return { hull: h, turret: t, tracks: tr, muzzle: [-0.04 + cos(up) * 0.43, y + 0.13 + sin(up) * 0.43, 0], recoil: 0.05, anim(c) { rock(c); c.inner.position.y = -abs(c.inner.position.x) * 0.5; } };
  },
  l(F, { q, h, t }) { // Stoker: two great fuel drums on the back, a hose, and a wide scorched nozzle
    const tr = F.hull(h, q, { deck: false, sponsons: false }), y = F.top, drum = { trench: 0x8f5a34, dune: 0x9c6a34, pyre: 0x96502e }[F.key];
    h.add(box(0.36, 0.04, 0.46, { c: 0.008 }), q.dark, { p: [-0.37, y - 0.06, 0], ao: false });
    h.sides(e => { h.group([-0.565, y + 0.065, e * 0.13], [0, 0, 0], () => { h.add(latheX([[0, 0], [0.004, 0.09], [0.03, 0.115], [0.34, 0.115], [0.366, 0.09], [0.37, 0]], 11), drum, { ao: false }); for (const x of [0.08, 0.27]) h.add(new THREE.CylinderGeometry(0.121, 0.121, 0.026, 11, 1, true), C.ironDark, { p: [x, 0, 0], r: [0, 0, PI / 2], ao: false });
        h.add(new THREE.CylinderGeometry(0.118, 0.118, 0.06, 11, 1, true), q.band, { p: [0.175, 0, 0], r: [0, 0, PI / 2], ao: false }); h.add(cyl(0.022, 0.022, 0.035, 6), C.brass, { p: [0.03, 0.105, 0], ao: false }); streak(h, 0.14, 0.123, 0.0, 0.1, 0.04, 0x1e1713); }); });
    cable(h, [[-0.5, y + 0.19, 0.12], [-0.46, y + 0.25, 0], [-0.5, y + 0.19, -0.12]], C.copper); h.add(ring(0.04, 0.009, 8, 3), 0xb03a24, { p: [-0.46, y + 0.27, 0], ao: false });
    F.turret(t, q, { y: F.ring, s: [0.86, 1, 0.92], bustle: false, gun: null }); const Y = F.ring + 0.1;
    t.add(latheX([[0.18, 0.07], [0.27, 0.066], [0.28, 0.042], [0.39, 0.042], [0.4, 0.06], [0.5, 0.098], [0.51, 0.092], [0.43, 0.045], [0.42, 0]], 10), 0x5e5046, { p: [0, Y, 0], ao: false }); t.light(latheX([[0.434, 0.05], [0.435, 0]], 8), { p: [0, Y, 0], g: 0.9 });
    t.add(latheX([[0.47, 0.09], [0.5, 0.104], [0.515, 0.1]], 10), 0x2a211d, { p: [0, Y, 0], ao: false }); for (const x of [0.3, 0.335, 0.37]) t.add(ring(0.05, 0.009, 9, 3), C.copper, { p: [x, Y, 0], r: [0, 0, PI / 2], ao: false });
    cable(t, [[-0.12, Y + 0.0, 0.2], [0.08, Y + 0.05, 0.22], [0.25, Y + 0.05, 0.12], [0.33, Y + 0.02, 0.04]], C.copper); t.add(cyl(0.012, 0.012, 0.14, 5), C.brass, { p: [0.4, Y - 0.085, 0.0], r: [0, 0, -1.3], ao: false }); t.light(ball(0.022, 6, 4), { p: [0.53, Y - 0.05, 0], g: 1.3 }); // pilot flame
    return { hull: h, turret: t, tracks: tr, muzzle: [0.53, Y, 0], recoil: 0.02, anim(c) { rock(c); if (c.tele > 0.3) c.inner.position.x -= 0.012 * (1 + sin(c.t * 60)) * c.tele; } };
  },
};
const ngonDisc = r => flat(ngon(r, 7));

const army = F => Object.fromEntries(Object.entries(ROLES).map(([k, f]) => [k, (glow, biome) => { const o = start(F, glow, biome), bp = f(F, o); return F.dress ? F.dress(k, bp, o.q) : bp; }]));
export const ARMIES_A = { trench: army(T.trench), dune: army(T.dune), pyre: army(T.pyre) };
