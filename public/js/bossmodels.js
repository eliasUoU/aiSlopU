// The five bosses. BOSSES[letter](glow, biome) -> blueprint, the same shape DESIGNS in models.js returns.
// Damage: named extras are shed as ctx.phase climbs (0..2) and show what burns underneath. ctx.st (tank.st) 2 or 3 = the special pose.
// Budget per boss: hull + turret + links + at most 5 extras, under 12k triangles.
import * as THREE from 'three';
import { PI, TAU, sin, cos, abs, min, max, lerp, clamp, ease, hash, mixHex, C, prism, ngon, box, sweep, lathe, latheX, cyl, ball, dome, ring, Kit, trackFrame, wornIron, chain, patch, sheet, rect } from './kit.js';
import { SANDS, sabre, sabrePts, starPts } from './sands.js';

// ---------------------------------------------------------------- helpers
const WHITE = 0xffffff, BLACK = 0x000000;
// Plate standing across the hull: pts are [height, z], thickness runs along +X
const across = (k, col, pts, t, x, o = {}) => k.add(prism(pts.map(([y, z]) => [-y, z]), t, { c: 0.014 }), col, { p: [x, 0, 0], r: [0, 0, -PI / 2], ...o });
// Plate standing along the hull: pts are [x, height], thickness runs along +Z from z
const along = (k, col, pts, t, z, o = {}) => k.add(prism(pts.map(([x, y]) => [x, -y]), t, { c: 0.014 }), col, { p: [0, 0, z], r: [PI / 2, 0, 0], ...o });
const hoop = (r, t, seg = 18, m = 4) => new THREE.TorusGeometry(r, t, m, seg).rotateY(PI / 2); // faces +X
const flame = (k, x, y, z, h, r, hot = 0xffd98a, tip = 0xff3a08) => k.add(lathe([[r * 0.5, 0], [r, h * 0.1], [r * 1.05, h * 0.26], [r * 0.7, h * 0.5], [r * 0.26, h * 0.76], [0, h]], 7), hot, { p: [x, y, z], g: 1.25, tip, r: [0, hash(x * 9 + z * 7) * 6, 0] });
// Snow, salt and ice must not wear rust: pin whatever fn adds to one clean texel of the iron texture
let spot = null;
export function clean(k, fn) {
  if (!spot) { spot = [0.5, 0.5]; const cv = wornIron().image, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let best = 1e9; for (let i = 0; i < d.length; i += 4) { const e = abs(d[i] - 226) + abs(d[i + 1] - 222) + abs(d[i + 2] - 214); if (e < best) { best = e; const n = i / 4; spot = [(n % cv.width + 0.5) / cv.width, 1 - (Math.floor(n / cv.width) + 0.5) / cv.height]; } } }
  const from = k.d.uv.length; fn(); for (let i = from; i < k.d.uv.length; i += 2) { k.d.uv[i] = spot[0]; k.d.uv[i + 1] = spot[1]; }
}
const calm = (m, v) => { m.material.userData.uRim.value = v; }; // bosses are big: the usual rim light would drown their paint
const rock = r => new THREE.IcosahedronGeometry(r, 0);
const spike = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0);
// A hooded crewman, about 0.24 tall. arms: reach forward (+X)
function crew(k, p, yaw = 0, { coat = 0x4a4034, skin = 0xb49a78, lean = 0, arms = 0.5, s = 1 } = {}) {
  k.group(p, [0, yaw, 0], () => k.group([0, 0, 0], [0, 0, -lean], () => {
    k.add(lathe([[0.05, 0], [0.056, 0.07], [0.044, 0.15], [0.018, 0.18]], 6), coat, { ao: false }); k.add(ball(0.034, 6, 4), skin, { p: [0.008, 0.2, 0], ao: false }); k.add(dome(0.041, 6, 2), C.ironDark, { p: [0, 0.207, 0], ao: false });
    k.sides(q => k.add(sweep([[0, 0.15, q * 0.045], [0.05, 0.11, q * 0.055], [0.11, 0.1 + arms * 0.06, q * 0.02]], 0.018, 0.013, { seg: 4, steps: 2 }), coat, { ao: false }));
  }), s);
}
// A hung part comes loose, tips and drops through the floor
function shed(c, name, y0, gone, tipX = 0.25, tipZ = 0) {
  const m = c.x[name], k = '_' + name, q = c.x[k] = gone ? min(1, (c.x[k] ?? 1) + c.dt * 1.3) : 0;
  m.visible = q < 1; m.position.y = y0 - q * q * 1.6; m.rotation.x = q * tipX; m.rotation.z = q * tipZ; return q;
}
const follow = (c, key, to, rate) => c.x[key] = lerp(c.x[key] ?? to, to, ease(c.dt, rate));
const flick = (t, a, b) => 1 + sin(t * a) * 0.13 + sin(t * b + 1) * 0.1;
const fires = (c, name, level) => { const m = c.x[name]; m.visible = level > 0.02; m.scale.set(0.75 + level * 0.25, max(0.01, level * flick(c.t, 17, 29) * (1 + c.tele * 0.25)), 0.75 + level * 0.25); };

// ---------------------------------------------------------------- v
function chancelGun(glow, biome) { // a siege gun; the breech stands in what is left of a chapel, and the chapel turns with it
  const P = mixHex(biome.paint, WHITE, 0.16), T = biome.trim, stone = 0x857e6e, stoneD = 0x6d685c, lead = 0x4d5356;
  const h = new Kit(glow, [P]), tr = { L: 1.78, H: 0.3, w: 0.24, z: 0.62 }; trackFrame(h, { ...tr, wheels: 7 });
  h.add(prism([[-0.92, -0.48], [0.72, -0.48], [0.94, -0.28], [0.94, 0.28], [0.72, 0.48], [-0.92, 0.48]], 0.26, { c: 0.03, tx: 0.96 }), P, { p: [0, 0.12, 0] });
  h.sides(s => {
    h.add(box(1.72, 0.035, 0.3, { c: 0.01 }), T, { p: [-0.02, 0.31, s * 0.63] });
    for (let i = 0; i < 10; i++) h.add(box(0.135, 0.02, 0.27, { c: 0.005 }), i % 3 ? C.wood : 0x6d5433, { p: [-0.77 + i * 0.168, 0.345, s * 0.63], r: [0, (hash(i + s) - 0.5) * 0.12, 0], ao: false }); // duckboards
    for (let i = 0; i < 6; i++) h.add(cyl(0.011, 0.011, 0.22, 4), C.iron, { p: [-0.8 + i * 0.31, 0.35, s * 0.765] });
    h.add(box(1.0, 0.018, 0.018, { c: 0 }), C.ironPale, { p: [-0.3, 0.56, s * 0.765] }); h.add(box(0.5, 0.018, 0.018, { c: 0 }), C.rust, { p: [0.5, 0.52, s * 0.765], r: [0, 0, -0.18] });
    h.add(box(1.5, 0.15, 0.03, { c: 0.01 }), P, { p: [-0.02, 0.17, s * 0.755] }); h.rivets([-0.6, -0.3, 0, 0.3, 0.6].map(x => [x, 0.325, s * 0.755]), C.ironPale, 0.018); // bolted skirts
    h.light(ball(0.05, 7, 5), { p: [0.93, 0.33, s * 0.34], g: 1.3 }); h.add(hoop(0.055, 0.014, 9), C.ironDark, { p: [0.95, 0.33, s * 0.34] });
    along(h, C.rust, [[-1.1, 0.0], [-0.86, 0.34], [-0.8, 0.3], [-0.98, 0.0]], 0.2, s * 0.3 - 0.1); // recoil spades dug in behind
  });
  for (let i = -2; i <= 2; i++) h.add(spike(0.03, 0.2, 4), C.ironPale, { p: [0.93, 0.18, i * 0.11], r: [0, 0, -PI / 2 + 0.35] });
  h.add(ring(0.15, 0.022, 12, 4), biome.mark, { p: [0.73, 0.385, 0], ao: false }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; h.add(box(0.04, 0.02, 0.035, { c: 0 }), biome.mark, { p: [0.73 + cos(a) * 0.18, 0.38, sin(a) * 0.18], r: [0, -a, 0], ao: false }); } h.add(box(0.44, 0.025, 0.03, { c: 0.006 }), biome.mark, { p: [0.73, 0.385, 0], ao: false }); // nail through a cogwheel
  crew(h, [0.42, 0.365, 0.63], 0.2); crew(h, [-0.35, 0.365, -0.64], -0.7); crew(h, [-0.66, 0.365, 0.62], 2.2, { lean: 0.35 });

  const t = new Kit(glow, [P]), Y = 0.48;
  t.add(prism(ngon(0.6, 14), 0.1, { c: 0.025 }), T, { p: [0, 0.385, 0], ao: false }); t.add(prism([[-0.62, -0.38], [0.44, -0.38], [0.44, 0.38], [-0.62, 0.38]], 0.05, { c: 0.012 }), stoneD, { p: [0, Y, 0], ao: false });
  t.light(box(0.72, 0.012, 0.46, { c: 0 }), { p: [-0.12, Y + 0.05, 0], c: 0xff8a34, g: 0.55 }); // hot floor under the breech
  t.sides(s => {
    [[0.66, 0.6, 0.74, 0.7], [0.7, 0.4, 0.3, 0.62]][s > 0 ? 0 : 1].forEach((H, i) => { const x = -0.45 + i * 0.215;
      t.add(box(0.2, H, 0.09, { c: 0.012 }), i % 2 ? stone : 0x746d5f, { p: [x, Y, s * 0.35], ao: false });
      t.add(rock(0.05), stone, { p: [x + 0.06, Y + H + 0.005, s * 0.35], s: [1, 0.6, 0.8], ao: false });
      const g = min(0.34, H - 0.16); t.light(box(0.075, g, 0.012, { c: 0 }), { p: [x, Y + 0.08, s * 0.397], g: 0.95 }); t.light(box(0.053, 0.053, 0.012, { c: 0 }), { p: [x, Y + 0.08 + g - 0.038, s * 0.397], r: [0, 0, PI / 4], g: 0.95 }); t.light(box(0.07, g, 0.012, { c: 0 }), { p: [x, Y + 0.08, s * 0.302], g: 0.6 }); });
    for (let i = 0; i < 3; i++) { const x = -0.555 + i * 0.32, top = s < 0 && i === 1 ? 0.42 : 0.7; // buttresses
      t.add(box(0.08, top, 0.11, { c: 0.014, tx: 0.8, tz: 0.7 }), stone, { p: [x, 0.42, s * 0.53], ao: false }); if (top > 0.5) { t.add(spike(0.06, 0.2, 4), lead, { p: [x, 0.42 + top, s * 0.53], ao: false }); t.add(box(0.05, 0.2, 0.05, { c: 0.008 }), stone, { p: [x, 1.0, s * 0.52], r: [-s * 1.05, 0, 0], ao: false }); } }
  });
  across(t, stone, [[Y, -0.42], [1.16, -0.42], [1.3, -0.33], [1.42, -0.32], [1.76, -0.02], [1.74, 0.05], [1.52, 0.13], [1.5, 0.24], [1.3, 0.27], [1.24, 0.42], [Y, 0.42]], 0.12, 0.34, { ao: false }); // west front, one shoulder shot away
  across(t, stoneD, [[Y, -0.42], [0.98, -0.42], [1.06, -0.2], [0.98, 0.05], [0.8, 0.14], [0.86, 0.42], [Y, 0.42]], 0.09, -0.62, { ao: false });
  for (const [x, f] of [[0.466, 1.25], [0.328, 0.9]]) { const cy = 1.2; // the rose, lit from both sides
    t.add(cyl(0.225, 0.225, 0.012, 16), C.soot, { p: [x, cy, 0], r: [0, 0, -PI / 2], ao: false }); t.add(hoop(0.23, 0.03, 18), stone, { p: [x + 0.008, cy, 0], ao: false });
    for (let i = 0; i < 8; i++) { if (i === 1 || i === 6) continue; const a = i / 8 * TAU; t.light(cyl(0.058, 0.058, 0.012, 7), { p: [x + 0.012, cy + sin(a) * 0.145, cos(a) * 0.145], r: [0, 0, -PI / 2], g: f, c: i % 3 ? 0xffab3c : 0xd8401c }); }
    t.light(cyl(0.062, 0.062, 0.014, 8), { p: [x + 0.012, cy, 0], r: [0, 0, -PI / 2], g: f * 1.2, c: 0xffc870 }); }
  across(t, C.ironDark, [[Y, -0.25], [0.86, -0.25], [0.94, -0.12], [0.94, 0.12], [0.86, 0.25], [Y, 0.25]], 0.1, 0.42, { ao: false }); // gun port
  for (const x of [-0.5, -0.2, 0.12]) t.add(sweep([[x, 1.1, -0.34], [x, 1.42, -0.2], [x, 1.55, 0]], 0.028, 0.02, { seg: 4, steps: 5 }), stoneD, { ao: false }); // naked ribs
  t.add(sweep([[0.12, 1.1, 0.34], [0.12, 1.42, 0.2], [0.12, 1.55, 0]], 0.028, 0.02, { seg: 4, steps: 5 }), stoneD, { ao: false }); t.add(box(0.95, 0.045, 0.045, { c: 0.01 }), C.wood, { p: [-0.12, 1.53, 0], r: [0, 0, 0.05], ao: false });
  t.add(box(0.26, 0.6, 0.26, { c: 0.02 }), stone, { p: [-0.5, Y, 0.27], ao: false }); // stump of the bell tower
  crew(t, [-0.42, 0.53, -0.16], 0.4, { arms: 0.9 });

  const g = new Kit(glow, [P]); // the piece itself, origin on the bore axis
  g.add(latheX([[-0.52, 0], [-0.52, 0.17], [-0.48, 0.2], [-0.3, 0.2], [-0.29, 0.16], [0.36, 0.165], [0.38, 0.215], [0.6, 0.21], [0.62, 0.15], [0.84, 0.14], [0.85, 0.175], [0.93, 0.175], [0.94, 0.14], [1.1, 0.135], [1.12, 0.2], [1.28, 0.215], [1.29, 0.12], [1.18, 0.11], [1.17, 0]], 12), 0x6c675d, { ao: false });
  for (const x of [0.4, 0.57, 0.89, 1.14]) g.add(hoop(x < 0.7 ? 0.215 : x < 1 ? 0.178 : 0.208, 0.017, 14), C.brass, { p: [x, 0, 0], ao: false });
  g.light(cyl(0.108, 0.108, 0.01, 10), { p: [1.18, 0, 0], r: [0, 0, -PI / 2], g: 1.2, c: 0xffb45a }); g.light(hoop(0.09, 0.02, 10), { p: [-0.525, 0, 0], g: 1.3 });
  g.sides(s => { g.add(latheX([[0.1, 0], [0.1, 0.045], [0.82, 0.045], [0.82, 0]], 6), C.ironPale, { p: [0, 0.11, s * 0.14], ao: false }); g.light(box(0.16, 0.012, 0.022, { c: 0 }), { p: [0.73, 0.139, s * 0.035], g: 1, c: 0xff8a34 }); });
  const sp = new Kit(glow, [P]); // the last of the bell tower
  sp.add(box(0.21, 0.4, 0.21, { c: 0.02 }), stone, { ao: false }); for (const a of [0, 1, 2, 3]) sp.group([0, 0, 0], [0, a * PI / 2, 0], () => { sp.light(box(0.012, 0.2, 0.07, { c: 0 }), { p: [0.106, 0.1, 0], g: 1.1 }); sp.add(spike(0.025, 0.12, 4), lead, { p: [0.1, 0.4, 0.1], ao: false }); });
  sp.add(spike(0.17, 0.4, 4), lead, { p: [0, 0.4, 0], r: [0, PI / 4, 0], ao: false }); sp.add(box(0.03, 0.2, 0.03, { c: 0.004 }), C.brass, { p: [0, 0.76, 0], ao: false }); sp.add(cyl(0.05, 0.05, 0.02, 6), C.brass, { p: [0, 0.94, 0], ao: false });
  const pl = new Kit(glow, [P]); // roof and field armour that will not outlast the first third
  pl.add(box(0.86, 0.035, 0.56, { c: 0.01 }), lead, { p: [-0.12, 1.17, -0.4], r: [-0.86, 0, 0], ao: false }); pl.group([-0.12, 1.36, -0.21], [-0.86, 0, 0], () => { for (let i = 0; i < 6; i++) pl.add(box(0.02, 0.02, 0.54, { c: 0 }), C.ironPale, { p: [-0.38 + i * 0.15, 0.025, 0], ao: false }); });
  pl.sides(s => { pl.add(box(0.05, 0.34, 0.3, { c: 0.016 }), P, { p: [0.54, 0.5, s * 0.4], r: [0, -s * 0.35, 0.12], ao: false }); pl.rivets([[0.575, 0.6, s * 0.36], [0.575, 0.76, s * 0.36]], C.brass, 0.02); });
  const ho = new Kit(glow, [P]); // shell hoist, reaching over the open nave
  ho.add(cyl(0.035, 0.03, 0.95, 6), C.rust, { p: [0, 0, 0], ao: false }); ho.add(box(0.5, 0.05, 0.05, { c: 0.01 }), C.brass, { p: [0.18, 0.92, 0], r: [0, 0, 0.12], ao: false }); ho.add(cyl(0.06, 0.06, 0.05, 8), C.ironPale, { p: [0.4, 0.93, 0.025], r: [-PI / 2, 0, 0], ao: false });
  chain(ho, [0.4, 0.92, 0], [0.4, 0.78, 0], 3, C.ironPale); ho.add(latheX([[-0.17, 0], [-0.17, 0.075], [0.06, 0.075], [0.15, 0.045], [0.2, 0]], 8), C.ironDark, { p: [0.4, 0.68, 0], ao: false }); ho.light(latheX([[-0.1, 0.079], [-0.05, 0.079]], 8), { p: [0.4, 0.68, 0], g: 1.2 });
  const f = new Kit(glow); for (const [x, z, H, r] of [[-0.35, -0.2, 0.55, 0.12], [-0.12, -0.3, 0.7, 0.13], [0.12, -0.27, 0.45, 0.1], [-0.5, 0.05, 0.4, 0.1], [0.2, 0.3, 0.4, 0.09]]) flame(f, x, 0, z, H, r, 0xffc264);
  return { hull: h, turret: t, tracks: tr, muzzle: [1.3, 0.72, 0], recoil: 0.03,
    extra: { gun: { kit: g, p: [0, 0.72, 0], parent: 'turret' }, spire: { kit: sp, p: [-0.5, 1.06, 0.27], parent: 'turret' }, plates: { kit: pl, parent: 'turret' }, hoist: { kit: ho, p: [-0.66, 0.46, -0.26], parent: 'turret' }, fire: { kit: f, p: [0, 0.82, 0], parent: 'turret', noShadow: true } },
    anim(c) {
      const X = c.x; calm(X.gun, 0.6); const busy = c.st >= 2; if (busy && !X.was) X.rec = 1; X.was = busy; X.rec = max(0, (X.rec ?? 0) - c.dt * 0.75); // thrown back at once, run out again slowly
      const r = X.rec, back = r > 0.85 ? 1 : (r / 0.85) ** 1.4; X.gun.position.x = -0.42 * (r ? back : 0) + c.inner.position.x * 4 - c.tele * (busy ? 0 : 0.05);
      const load = follow(c, 'load', busy ? 1 : 0, 3); X.hoist.position.y = 0.46 - load * 0.2; X.hoist.rotation.y = sin(c.t * 0.7 + c.seed) * 0.1 * (1 - load) - load * 0.25;
      shed(c, 'plates', 0, c.phase > 0, -0.5);
      const lean = follow(c, 'lean', c.phase > 1 ? 1 : 0, 3); X.spire.rotation.set(lean * 0.55, 0, lean * 0.42 + sin(c.t * 1.3) * 0.012); X.spire.position.y = 1.06 - lean * 0.1;
      fires(c, 'fire', follow(c, 'burn', c.phase * 0.62, 2)); c.body.rotation.z = sin(c.t * 1.1) * 0.004 + (r ? back * 0.045 : 0);
    } };
}

// ---------------------------------------------------------------- w
function motherAvalanche(glow, biome) { // a cast fortress behind an ice plough; two small turrets, one great one, antlers round a lantern
  const P = mixHex(biome.paint, 0xe6f0f4, 0.42), G = biome.trim, ice = 0x9fd0e6, snow = 0xdfe9ee, dead = 0x86a4b2;
  const h = new Kit(glow, [P, snow, ice]), tr = { L: 1.66, H: 0.4, w: 0.32, z: 0.58 }; trackFrame(h, { ...tr, wheels: 5, hub: G });
  const slab = [[-0.86, -0.3], [-0.7, -0.48], [0.5, -0.48], [0.72, -0.26], [0.72, 0.26], [0.5, 0.48], [-0.7, 0.48], [-0.86, 0.3]];
  h.add(prism(slab, 0.4, { c: 0.05, tx: 0.95, tz: 0.9 }), G, { p: [0, 0.14, 0] }); h.add(prism(slab.map(([x, z]) => [x * 0.9 - 0.04, z * 0.98]), 0.2, { c: 0.07, tx: 0.84, tz: 0.8 }), P, { p: [0, 0.5, 0] });
  h.sides(s => {
    h.add(prism([[-0.84, -0.17], [0.6, -0.17], [0.6, 0.15], [0.5, 0.19], [-0.76, 0.19], [-0.84, 0.12]], 0.06, { c: 0.025 }), P, { p: [0, 0.42, s * 0.6], s: [1, 1, s] });
    h.add(cyl(0.055, 0.05, 0.72, 7), C.wood, { p: [-0.12, 0.53, s * 0.7], r: [0, 0, -PI / 2] }); h.add(cyl(0.05, 0.05, 0.66, 7), 0x6a4c2c, { p: [-0.1, 0.53, s * 0.6], r: [0, 0, -PI / 2] }); for (const x of [0.02, 0.44]) h.add(box(0.03, 0.09, 0.25, { c: 0.004 }), C.ironDark, { p: [x, 0.49, s * 0.65] }); // unditching logs
    h.add(cyl(0.21, 0.2, 0.12, 12), G, { p: [-0.52, 0.48, s * 0.46] }); h.light(cyl(0.16, 0.16, 0.01, 10), { p: [-0.52, 0.602, s * 0.46], c: 0xff6a20, g: 0.9 }); // turret rings: when the turret goes, its fire is already lit
    for (let i = 0; i < 4; i++) { const a = i * 1.7; flame(h, -0.52 + cos(a) * 0.06, 0.6, s * 0.46 + sin(a) * 0.06, 0.17 + (i % 2) * 0.05, 0.05, 0xffb050); }
    h.add(cyl(0.075, 0.06, 0.42, 8), C.rust, { p: [-0.84, 0.42, s * 0.16], r: [0, 0, 0.12] }); h.add(ring(0.07, 0.02, 9, 4), C.ironDark, { p: [-0.89, 0.84, s * 0.16], ao: false }); // stacks
    h.light(ball(0.05, 7, 5), { p: [0.62, 0.56, s * 0.3], g: 1.3 });
  });
  for (let i = -1; i <= 1; i++) h.light(box(0.012, 0.05, 0.14, { c: 0 }), { p: [0.62, 0.62, i * 0.18], r: [0, 0, 0.5], g: 1 }); // vision slits
  h.add(box(0.5, 0.012, 0.09, { c: 0 }), biome.mark, { p: [0.28, 0.7, 0.26], ao: false }); patch(h, [-0.1, 0.705, -0.26], 0.24, 0.16, 5);

  const t = new Kit(glow, [P, snow, ice]);
  t.add(cyl(0.42, 0.4, 0.1, 16), G, { p: [0, 0.68, 0], ao: false }); t.add(lathe([[0.42, 0], [0.45, 0.08], [0.43, 0.2], [0.33, 0.31], [0.18, 0.37], [0, 0.385]], 18), P, { p: [-0.02, 0.75, 0], s: [1.08, 1, 0.98], ao: false });
  t.add(prism(ngon(0.19, 8, PI / 8), 0.24, { c: 0.04 }), G, { p: [0.36, 0.76, 0], s: [1, 1, 1.5], ao: false }); // mantlet
  t.sides(s => { t.add(latheX([[0.4, 0.075], [0.6, 0.068], [0.61, 0.09], [0.67, 0.09], [0.68, 0.065], [0.84, 0.065], [0.85, 0.1], [0.96, 0.1], [0.96, 0.05], [0.88, 0]], 10), 0x6b716c, { p: [0, 0.88, s * 0.13], ao: false }); t.light(cyl(0.05, 0.05, 0.01, 8), { p: [0.9, 0.88, s * 0.13], r: [0, 0, -PI / 2], g: 1.2 });
    clean(t, () => t.add(dome(0.22, 9, 3), snow, { p: [-0.2, 1.01, s * 0.2], s: [1.1, 0.32, 0.8], r: [s * 0.5, 0, 0.2], ao: false })); });
  t.add(cyl(0.12, 0.11, 0.07, 9), C.ironDark, { p: [-0.08, 1.12, 0], ao: false }); t.light(cyl(0.1, 0.085, 0.18, 8), { p: [-0.08, 1.19, 0], g: 1.35 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; t.add(box(0.02, 0.2, 0.02, { c: 0 }), C.soot, { p: [-0.08 + cos(a) * 0.105, 1.18, sin(a) * 0.105], ao: false }); }
  t.add(spike(0.14, 0.12, 8), biome.mark, { p: [-0.08, 1.37, 0], ao: false });
  t.sides(s => { const B = 0xd8cba8, o = { ao: false }; // antlers, wide as the hull
    t.add(sweep([[-0.1, 1.12, s * 0.1], [-0.22, 1.26, s * 0.34], [-0.2, 1.46, s * 0.62], [0.08, 1.72, s * 0.78]], 0.046, 0.014, { steps: 7 }), B, o); t.add(sweep([[-0.21, 1.3, s * 0.4], [0.0, 1.44, s * 0.42], [0.2, 1.62, s * 0.46]], 0.032, 0.008, { seg: 4, steps: 4 }), B, o);
    t.add(sweep([[-0.2, 1.46, s * 0.6], [-0.36, 1.56, s * 0.74], [-0.42, 1.74, s * 0.78]], 0.03, 0.008, { seg: 4, steps: 4 }), B, o); t.add(sweep([[-0.2, 1.25, s * 0.32], [-0.42, 1.34, s * 0.4], [-0.56, 1.5, s * 0.42]], 0.03, 0.008, { seg: 4, steps: 4 }), B, o);
    t.add(spike(0.02, 0.16, 4), ice, { p: [-0.2, 1.42, s * 0.56], r: [PI, 0, 0], ao: false }); });

  const r = new Kit(glow, [P, ice, snow]); // the plough
  const V2 = [[0.6, 0], [0.42, -0.24], [0.02, -0.84], [-0.1, -0.84], [0.22, -0.2], [0.22, 0.2], [-0.1, 0.84], [0.02, 0.84], [0.42, 0.24]];
  r.add(prism(V2, 0.58, { c: 0.04, tx: 0.9, tz: 0.98 }), 0x5b5b5a, { p: [0, 0.05, 0] }); r.add(prism(V2.map(([x, z]) => [x * 1.03 + 0.01, z * 1.01]), 0.09, { c: 0.02 }), C.rust, { p: [0, 0.03, 0] });
  r.sides(s => { for (let i = 0; i < 5; i++) { const q = (i + 0.3) / 5, x = lerp(0.56, 0.0, q) * 0.9, z = s * lerp(0.05, 0.8, q); r.add(spike(0.06, 0.27 - q * 0.08, 4), 0xb9b4a6, { p: [x, 0.6, z], r: [0, 0, -0.9], ao: false }); }
    clean(r, () => {
    r.add(rock(0.12), ice, { p: [0.32, 0.3, s * 0.42], s: [0.9, 1.3, 1.2], ao: false }); r.add(rock(0.1), ice, { p: [0.12, 0.44, s * 0.66], s: [1, 1.1, 1.3], ao: false }); r.add(rock(0.08), snow, { p: [0.42, 0.12, s * 0.28], s: 1.2 });
    for (const [x, z, y] of [[0.1, 0.7, 0.03], [0.24, 0.5, 0.03], [0.4, 0.2, 0.03]]) r.add(rock(0.11), snow, { p: [x + 0.09, y, s * z], s: [1.1, 0.7, 1.2], ao: false }); }); });
  clean(r, () => { crew(r, [0.42, 0.46, 0.22], -0.5, { coat: dead, skin: 0xc4d4d8, lean: 1.0, arms: 1.6, s: 1.3 }); crew(r, [0.16, 0.5, -0.54], 0.9, { coat: 0x6d8a98, skin: 0xc4d4d8, lean: 0.8, arms: 1.8, s: 1.3 }); crew(r, [0.5, 0.36, -0.14], 0.4, { coat: dead, skin: 0xc4d4d8, lean: 1.4, arms: 2, s: 1.25 }); crew(r, [0.06, 0.44, 0.66], -0.7, { coat: 0x6d8a98, skin: 0xc4d4d8, lean: 1.1, arms: 0.4, s: 1.25 }); }); // caught in the plough, frozen
  for (const [x, z] of [[0.43, 0.13], [0.28, -0.36], [0.13, 0.55]]) r.add(prism([[-0.05, -0.05], [0.05, -0.08], [0.07, 0.06], [-0.04, 0.09]], 0.008, { c: 0 }), 0x5e1a16, { p: [x - 0.03, 0.632, z], ao: false });
  const gun = s => { const k = new Kit(glow, [P, snow]); k.add(lathe([[0.18, 0], [0.2, 0.06], [0.17, 0.19], [0.08, 0.26], [0, 0.265]], 12), P, { ao: false }); k.add(latheX([[0.12, 0.05], [0.34, 0.042], [0.35, 0.06], [0.43, 0.06], [0.43, 0]], 8), C.ironPale, { p: [0, 0.13, 0], ao: false }); k.light(box(0.012, 0.03, 0.12, { c: 0 }), { p: [0.165, 0.2, 0], r: [0, 0, 0.5], g: 1 }); k.add(ring(0.07, 0.016, 8, 3), biome.mark, { p: [0, 0.262, 0], ao: false }); return { kit: k, p: [-0.52, 0.6, s * 0.46] }; };
  const sn = new Kit(glow, [snow, ice]); // the winter it has been carrying
  clean(sn, () => { for (const [x, y, z, a, b, H] of [[-0.05, 0.69, 0.4, 0.36, 0.13, 0.08], [0.42, 0.69, -0.24, 0.16, 0.2, 0.08], [-0.75, 0.66, 0, 0.14, 0.34, 0.12], [0.3, 0.6, 0.64, 0.28, 0.17, 0.09], [-0.1, 0.6, -0.66, 0.46, 0.17, 0.1], [0.46, 0.68, 0.18, 0.13, 0.15, 0.06]]) sn.add(dome(1, 9, 3), snow, { p: [x, y - 0.03, z], s: [a, H, b], ao: false });
  sn.sides(s => { for (let i = 0; i < 8; i++) sn.add(spike(0.022, 0.12 + hash(i * 3 + s) * 0.14, 4), ice, { p: [-0.74 + i * 0.17, 0.45, s * 0.795], r: [PI, 0, 0], ao: false }); }); });
  const st = new Kit(0xdfe8ec); st.sides(s => { for (let i = 0; i < 5; i++) st.add(ball(0.055 + i * 0.022, 7, 5), 0xd2dce0, { p: [-i * 0.075, 0.04 + i * 0.13, s * 0.16 + sin(i * 2) * 0.03], ao: false }); });
  return { hull: h, turret: t, tracks: tr, muzzle: [0.98, 0.88, 0], extra: { ram: { kit: r, p: [0.55, 0, 0] }, gunL: gun(-1), gunR: gun(1), snow: { kit: sn }, steam: { kit: st, p: [-0.9, 0.86, 0], cloth: true, noShadow: true } },
    anim(c) {
      const X = c.x; calm(X.ram, 0.35); const ch = follow(c, 'charge', c.st >= 2 ? 1 : 0, 6), ph = c.phase, hurt = follow(c, 'hurt', ph > 1 ? 1 : 0, 3), T = c.t + c.seed;
      X.ram.position.set(0.55 + ch * 0.1 - c.tele * (1 - ch) * 0.07, -ch * 0.035 + sin(T * 31) * 0.008 * ch, 0); X.ram.rotation.set(hurt * 0.09, hurt * -0.07, 0); // rears back, then drops its head
      shed(c, 'gunL', 0.6, ph > 0, -1.2); shed(c, 'gunR', 0.6, ph > 1, 1.2); X.gunL.rotation.y = sin(T * 0.6) * 0.8 + 0.5; X.gunR.rotation.y = sin(T * 0.47 + 2) * 0.8 - 0.5;
      const q = X._snow; shed(c, 'snow', 0, ph > 0, 0.35, 0.1); if (!q && X._snow === 0) X.snow.position.y = -0.012 * abs(sin(T * 2)) * min(1, abs(c.v));
      const p = 1 + sin(T * 2.1) * 0.12; X.steam.scale.set(p * (1 + ch * 1.8), (0.9 + sin(T * 1.3) * 0.12) * (1 + ph * 0.15) * (1 - ch * 0.4), p); X.steam.rotation.set(sin(T * 0.8) * 0.06, 0, sin(T * 1.7) * 0.05 + min(0.5, abs(c.v) * 0.2)); 
      c.body.rotation.z = -ch * 0.05 + sin(T * 27) * 0.006 * (ch + c.tele * 0.6) + sin(T * 1.4) * 0.004; c.body.rotation.x = hurt * 0.03 + sin(T * 23) * 0.004 * ch;
    } };
}

// ---------------------------------------------------------------- y
const bellPart = (pts, a0, a1, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(max(r, 1e-4), y)), seg, PI / 2 - a1, a1 - a0); // from bearing a0 to a1, 0 = +X, PI/2 = +Z
const hoopArc = (r, t, a0, a1, seg) => new THREE.TorusGeometry(r, t, 4, seg, a1 - a0).rotateX(PI / 2).rotateY(-a0);
function drownedBell(glow, biome) { // a diving-bell barge: the bell hangs torn open toward the gun, with something still lit inside
  const P = mixHex(biome.paint, WHITE, 0.14), R = biome.trim, bronze = 0x57907e, pale = 0x8fc4b0, weed = 0x35583a, plank = 0x574537;
  const h = new Kit(glow, [P, R]), tr = { L: 1.5, H: 0.24, w: 0.22, z: 0.5 }; trackFrame(h, { ...tr, wheels: 5 });
  const hullLine = [[-0.98, -0.22], [-0.8, -0.56], [-0.3, -0.76], [0.42, -0.74], [0.86, -0.42], [1.08, 0], [0.86, 0.42], [0.42, 0.74], [-0.3, 0.76], [-0.8, 0.56], [-0.98, 0.22]];
  h.add(prism(hullLine.map(([x, z]) => [x * 0.9, z * 0.9]), 0.2, { c: 0.02, tx: 1.08, tz: 1.08 }), R, { p: [0, 0.12, 0] }); h.add(prism(hullLine, 0.09, { c: 0.03 }), P, { p: [0, 0.31, 0] }); h.add(prism(hullLine.map(([x, z]) => [x * 0.86, z * 0.84]), 0.02, { c: 0.004 }), plank, { p: [0, 0.395, 0], ao: false });
  for (let i = 0; i < 9; i++) h.add(box(0.012, 0.006, 1.1 - abs(i - 4) * 0.07, { c: 0 }), 0x2c231d, { p: [-0.72 + i * 0.18, 0.414, 0], ao: false });
  const lidsAt = [[-0.62, 0.42], [-0.62, -0.42], [0.42, 0.56], [0.42, -0.56]];
  for (const [x, z] of lidsAt) { h.add(cyl(0.15, 0.14, 0.05, 9), P, { p: [x, 0.4, z], ao: false }); h.add(ring(0.128, 0.022, 9, 3), C.brass, { p: [x, 0.45, z], ao: false }); h.light(cyl(0.112, 0.112, 0.012, 10), { p: [x, 0.443, z], g: 1.3 });
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + x * 5, q = [cos(a) * 0.09, sin(a) * 0.09]; h.add(sweep([[x + q[0] * 0.5, 0.44, z + q[1] * 0.5], [x + q[0], 0.52, z + q[1]], [x + q[0] * 1.5, 0.5, z + q[1] * 1.5]], 0.018, 0.012, { seg: 4, steps: 2 }), 0x9db8a6, { ao: false }); } } // hands on the coaming
  h.sides(s => {
    for (let i = 0; i < 4; i++) { const x = -0.55 + i * 0.36, z = i === 0 ? 0.68 : i === 3 ? 0.7 : 0.77; h.add(cyl(0.05, 0.05, 0.02, 8), C.brass, { p: [x, 0.355, s * (z - 0.012)], r: [s * PI / 2, 0, 0] }); h.light(cyl(0.032, 0.032, 0.026, 7), { p: [x, 0.355, s * (z - 0.012)], r: [s * PI / 2, 0, 0], g: 1 }); }
    for (let i = 0; i < 5; i++) { const x = -0.7 + i * 0.34 + hash(i + s) * 0.1, z = 0.7 - abs(i - 2) * 0.05; h.add(sweep([[x, 0.42, s * z * 0.85], [x + 0.03, 0.42, s * (z + 0.05)], [x - 0.03, 0.2, s * (z + 0.09)], [x + 0.04, 0.02, s * (z + 0.08)]], 0.042, 0.014, { seg: 4, steps: 4, flat: 0.4 }), i % 2 ? weed : 0x4a6a35, { ao: false }); }
    for (let i = 0; i < 6; i++) h.add(new THREE.ConeGeometry(0.03, 0.03, 5), 0xc7bda2, { p: [-0.75 + hash(i * 7 + s) * 1.4, 0.405, s * (0.56 + hash(i * 3 + s) * 0.1)], ao: false }); // barnacles
    chain(h, [1.02, 0.42, s * 0.05], [0.62, 0.42, s * 0.5], 7, C.rustPale);
  });
  h.add(sweep([[0.9, 0.38, 0], [1.12, 0.48, 0], [1.14, 0.66, 0], [1.03, 0.7, 0]], 0.05, 0.022), C.rust); h.light(ball(0.065, 8, 6), { p: [1.02, 0.61, 0], g: 1.5 }); // stem lamp
  h.add(ring(0.09, 0.02, 10, 4), biome.mark, { p: [-0.84, 0.42, 0.05], ao: false }); h.add(ring(0.09, 0.02, 10, 4), biome.mark, { p: [-0.84, 0.425, -0.05], ao: false }); // the knot
  crew(h, [-0.3, 0.41, 0.6], -1.2, { coat: 0x3d5450, skin: 0xb79a55, arms: 0.2 });

  const t = new Kit(glow, [P, R]);
  t.add(prism(ngon(0.5, 14), 0.1, { c: 0.03 }), 0x46524f, { p: [0, 0.41, 0], ao: false }); t.light(cyl(0.42, 0.42, 0.012, 14), { p: [0, 0.505, 0], g: 0.45 }); t.add(ring(0.44, 0.03, 16, 4), R, { p: [0, 0.515, 0], ao: false }); t.add(prism(ngon(0.24, 8), 0.14, { c: 0.03 }), R, { p: [0.1, 0.5, 0], ao: false }); // the bell's own black water, lit
  t.add(latheX([[0.28, 0.16], [0.6, 0.13], [0.62, 0.16], [0.7, 0.16], [0.72, 0.12], [0.92, 0.13], [0.98, 0.18], [1.07, 0.185], [1.07, 0.11], [0.95, 0]], 12), 0x77705c, { p: [0, 0.62, 0], ao: false }); t.light(cyl(0.11, 0.11, 0.01, 10), { p: [0.99, 0.62, 0], r: [0, 0, -PI / 2], g: 1.1 });
  t.sides(s => { // A-frames carrying the headstock
    for (const x of [-0.36, 0.2]) t.add(sweep([[x, 0.44, s * 0.6], [x * 0.75, 1.0, s * 0.68], [x * 0.35 - 0.05, 1.86, s * 0.5]], 0.05, 0.036, { seg: 5, steps: 5 }), C.ironDark, { ao: false }); t.add(box(0.72, 0.05, 0.14, { c: 0.014 }), P, { p: [-0.08, 0.43, s * 0.6], ao: false }); t.add(box(0.44, 0.04, 0.04, { c: 0.008 }), C.rust, { p: [-0.07, 1.05, s * 0.67], ao: false });
    t.add(cyl(0.09, 0.09, 0.05, 9), C.brass, { p: [-0.07, 1.86, s * 0.5 - 0.025], r: [PI / 2, 0, 0], ao: false }); chain(t, [-0.07, 1.88, s * 0.42], [-0.02, 1.82, s * 0.12], 4, C.ironPale);
    t.add(sweep([[-0.05, 1.84, s * 0.55], [-0.1, 1.5, s * 0.66], [-0.05, 1.15, s * 0.7]], 0.04, 0.012, { seg: 4, steps: 3, flat: 0.4 }), weed, { ao: false }); t.light(ball(0.045, 7, 5), { p: [0.02, 1.8, s * 0.6], g: 1.4 });
  });
  t.add(box(0.13, 0.1, 1.06, { c: 0.02 }), C.wood, { p: [-0.07, 1.84, 0], ao: false }); t.add(sweep([[-0.07, 1.95, -0.3], [-0.14, 1.92, -0.12], [-0.07, 1.95, 0.05], [0, 1.9, 0.26]], 0.05, 0.03, { seg: 4, steps: 5, flat: 0.5 }), 0x4a6a35, { ao: false });

  const out = [[0.57, -0.98], [0.6, -0.96], [0.585, -0.9], [0.5, -0.76], [0.455, -0.55], [0.43, -0.32], [0.35, -0.13], [0.16, -0.04], [0, -0.03]], inn = out.map(([r, y]) => [max(0, r - 0.045), y - 0.015]).reverse(), M = 0.62, S1 = 2.1, E = TAU - 0.62;
  const shell = (k, a0, a1, seg) => { k.add(bellPart(out, a0, a1, seg), bronze, { tip: pale, ao: false }); k.add(bellPart(inn, a0, a1, seg), glow, { g: 0.3 }); // lit on the inside
    k.add(hoopArc(0.462, 0.022, a0, a1, seg), C.brass, { p: [0, -0.55, 0], ao: false }); k.add(hoopArc(0.4, 0.02, a0, a1, seg), C.brass, { p: [0, -0.23, 0], ao: false }); k.light(hoopArc(0.6, 0.02, a0, a1, seg), { p: [0, -0.95, 0], g: 1.2 });
    const n = Math.max(1, Math.round((a1 - a0) / 0.85)); for (let i = 0; i < n; i++) { const a = lerp(a0, a1, (i + 0.5) / n); k.group([0, 0, 0], [0, -a, 0], () => { k.add(hoop(0.075, 0.022, 10), C.brass, { p: [0.445, -0.39, 0], r: [0, 0, 0.1], ao: false }); k.light(cyl(0.066, 0.066, 0.02, 9), { p: [0.437, -0.39, 0], r: [0, 0, -PI / 2 + 0.1], g: 1.3 }); }); } };
  const b = new Kit(glow, [bronze, pale]); shell(b, S1, E, 16);
  const tear = (k, a, d) => { for (const [q, r, y] of [[0.05, 0.55, -0.88], [0.12, 0.47, -0.68], [0.04, 0.44, -0.46], [0.14, 0.42, -0.3]]) k.add(rock(0.055), pale, { p: [cos(a + d * q) * r, y, sin(a + d * q) * r], s: [0.8, 1.3, 0.8], ao: false }); };
  tear(b, E, 0.3); tear(b, S1, -0.3); b.add(new THREE.TorusGeometry(0.1, 0.035, 5, 10), C.brass, { p: [0, 0.02, 0], ao: false }); b.light(ball(0.15, 9, 6), { p: [0, -0.36, 0], g: 1.1 });
  for (let i = 0; i < 5; i++) { const a = 2.5 + i * 0.7; b.add(sweep([[cos(a) * 0.2, -0.03, sin(a) * 0.2], [cos(a) * 0.46, -0.28, sin(a) * 0.46], [cos(a + 0.1) * 0.52, -0.7, sin(a + 0.1) * 0.52]], 0.03, 0.012, { seg: 4, steps: 4, flat: 0.5 }), i % 2 ? weed : 0x4a6a35, { ao: false }); }
  const sh = new Kit(glow, [bronze, pale]); shell(sh, M, S1, 7); tear(sh, M, -0.2);
  const cl = new Kit(glow); cl.add(cyl(0.028, 0.035, 0.8, 6), C.iron, { p: [0, -0.84, 0], ao: false }); cl.add(lathe([[0, -1.05], [0.09, -1.0], [0.13, -0.9], [0.11, -0.8], [0.04, -0.74]], 9), 0xa8843c, { ao: false }); cl.light(ring(0.128, 0.02, 12, 4), { p: [0, -0.9, 0], g: 1.4 });
  const li = new Kit(glow, [P]); for (const [x, z] of lidsAt) { li.add(lathe([[0.15, 0], [0.145, 0.06], [0.09, 0.11], [0, 0.125]], 8), P, { p: [x, 0.44, z], ao: false }); li.add(ring(0.045, 0.014, 8, 3), C.brass, { p: [x, 0.565, z], ao: false }); li.light(box(0.03, 0.02, 0.1, { c: 0 }), { p: [x + 0.1, 0.505, z], r: [0, 0, -0.7], g: 0.8 }); }
  const wa = new Kit(glow); for (const [r, w, g] of [[0.98, 0.07, 0.12], [0.7, 0.05, 0.22], [0.42, 0.045, 0.4]]) wa.add(ring(r, w, 16, 3), mixHex(glow, 0xa8c8c0, 0.5), { s: [1.05, 0.5, 0.95], g }); wa.light(ball(0.2, 9, 5), { p: [0, 0, 0], s: [1, 0.35, 1], g: 0.9 }); // rings, and a light coming up
  for (let i = 0; i < 9; i++) { const a = i * 0.7; wa.add(ball(0.05 + hash(i) * 0.05, 6, 4), 0xc4dcd4, { p: [cos(a) * (0.5 + hash(i * 5) * 0.45), 0.02, sin(a) * (0.45 + hash(i * 5) * 0.4)], g: 0.2 }); }
  return { hull: h, turret: t, tracks: tr, muzzle: [1.08, 0.62, 0], extra: { bell: { kit: b, p: [-0.05, 1.8, 0], parent: 'turret' }, shard: { kit: sh, p: [-0.05, 1.8, 0], parent: 'turret' }, clapper: { kit: cl, p: [-0.05, 1.78, 0], parent: 'turret' }, lids: { kit: li }, wash: { kit: wa, p: [0, 0.05, 0], cloth: true, noShadow: true } },
    anim(c) {
      const X = c.x; calm(X.bell, 0.45); const T = c.t + c.seed, deep = follow(c, 'deep', c.st >= 2 ? 1 : 0, 3.2), toll = follow(c, 'toll', c.st >= 2 ? 0 : c.tele, 6), ph = c.phase, hurt = follow(c, 'hurt', ph > 1 ? 1 : 0, 3), k = 0.035 + ph * 0.02;
      const rz = sin(T * 1.5) * k * (1 - toll) + sin(T * 7) * 0.2 * toll - hurt * 0.1, rx = cos(T * 1.1) * k * 0.6 + hurt * 0.2; X.bell.rotation.set(rx, 0, rz); X.bell.position.y = 1.8 - hurt * 0.1;
      if (shed(c, 'shard', 1.8, ph > 0, 0.6) === 0) X.shard.rotation.set(rx, 0, rz); X.clapper.rotation.z = -sin(T * 1.5 - 0.5) * 0.06 * (1 - toll) + (0.3 - sin(T * 7 - 0.7) * 0.42) * toll; X.clapper.rotation.x = rx * 0.5; // strikes against the swing
      shed(c, 'lids', 0, ph > 1, 0.3); const B = c.body; B.position.y = -2.15 * deep + sin(T * 1.2) * 0.012; B.rotation.x = sin(T * 0.9) * 0.014 + hurt * 0.035; B.rotation.z = sin(T * 0.7) * 0.01 + deep * (1 - deep) * 0.5;
      X.wash.visible = deep > 0.02; X.wash.position.y = 0.05 - B.position.y; const w = min(1, 0.4 + deep) + sin(T * 2.2) * 0.05; X.wash.scale.set(w, 1 + deep, w); X.wash.rotation.set(-B.rotation.x, T * 0.12, -B.rotation.z);
    } };
}

// ---------------------------------------------------------------- u
const SHEAR = 0.38;
/* ribbed dome: r at the foot, h high */
const ribbed = (k, col, tip, p, r, h, ribs = 12) => { k.add(sheet(ribs * 2, 5, (u, v) => { const a = u * TAU, q = [[0.92, 0], [1, 0.22], [0.86, 0.52], [0.5, 0.78], [0.16, 0.95], [0, 1]][Math.round(v * 5)], R = r * q[0] * (1 + 0.05 * cos(a * ribs)); return [cos(a) * R, q[1] * h, sin(a) * R]; }, () => [0, h * 0.3, 0]), col, { p, tip, ao: false }); k.add(lathe([[r * 0.09, 0], [r * 0.13, 0.03], [r * 0.05, 0.06], [r * 0.09, 0.09], [0, 0.2]], 6), C.brass, { p: [p[0], p[1] + h - 0.02, p[2]], ao: false }); };
const battle = (k, col, list, s = 1) => { for (const [x, y, z, a] of list) k.group([x, y, z], [0, a, 0], () => { k.add(box(0.13, 0.055, 0.07, { c: 0 }), col, { ao: false }); if (s === 1) k.add(box(0.065, 0.05, 0.07, { c: 0 }), col, { p: [0, 0.055, 0], ao: false }); }, s); };
function buriedQasr(glow, biome) { // a fort that burrows: belts right round it, mud-brick keep and corner towers between them, a dome that opens on one great lens, a drum of sabres for a mouth
  const P = mixHex(biome.paint, WHITE, 0.08), K = biome.trim, salt = 0xe4dccd, saltD = 0xc3b3a2, wall = 0xdcc79c, wallD = 0xb99a68, bone = SANDS.bone;
  const h = new Kit(glow, [P, salt, saltD, wall, wallD, bone, C.brass]), tr = { L: 1.52, H: 1.0, w: 0.25, z: 0.69 };
  const loop = (g, n = 8) => { const R = tr.H / 2 - g, S = (tr.L - tr.H) / 2, pts = []; for (const e of [1, -1]) for (let i = 0; i <= n; i++) { const a = -PI / 2 + i / n * PI, x = e * (S + cos(a) * R), y = e * sin(a) * R; pts.push([x + SHEAR * y, y + tr.H / 2]); } return pts; };
  h.sides(s => {
    along(h, K, loop(0.05), 0.2, s * 0.69 - 0.1, {}); along(h, P, loop(0.17, 6), 0.03, s * 0.805 - 0.015); // frame and its bolted cheek
    for (let i = 0; i < 4; i++) { const x = -0.51 + i * 0.34, y = 0.34 + x * SHEAR * 0.3; h.light(box(0.1, 0.17, 0.012, { c: 0 }), { p: [x, y, s * 0.826], c: 0xffa04a, g: 1.0 }); h.light(cyl(0.066, 0.066, 0.014, 9), { p: [x, y + 0.19, s * 0.822], r: [s * PI / 2, 0, 0], c: 0xffa04a, g: 1.0 }); h.add(new THREE.TorusGeometry(0.08, 0.016, 3, 7, PI * 1.3), bone, { p: [x, y + 0.19, s * 0.83], r: [0, 0, -PI * 0.15], ao: false }); } // an arcade, lit from within
    for (let i = 0; i < 3; i++) h.add(prism(starPts(i === 1 ? 0.13 : 0.09, 8, 0.64), 0.02, { c: 0 }), C.brass, { p: [-0.32 + i * 0.4, 0.8 + (i - 1) * 0.02, s * 0.822], r: [s * PI / 2, 0, 0], s: [1, 1, s], ao: false });
  });
  h.add(prism([[-0.84, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.84, 0.5]], 0.84, { c: 0.02, tx: 0.94, tz: 0.9 }), wall, { p: [0, 0.18, 0] }); for (const [y, c] of [[0.42, wallD], [0.7, P], [0.95, bone]]) h.add(prism([[-0.835, -0.495], [0.495, -0.495], [0.495, 0.495], [-0.835, 0.495]], 0.045, { c: 0.01, tx: 0.99, tz: 0.99 }), c, { p: [0, y, 0], s: [1 - (y - 0.18) * 0.06, 1, 1 - (y - 0.18) * 0.1], ao: false }); // the keep
  battle(h, bone, [...[-0.3, 0, 0.3].map(z => [-0.77, 1.01, z, PI / 2]), ...[-0.42, -0.2, 0.02, 0.24].flatMap(x => [[x, 1.01, 0.42, 0], [x, 1.01, -0.42, 0]]), ...[-0.32, 0.32].map(z => [0.43, 1.01, z, PI / 2])]);
  h.light(cyl(0.15, 0.15, 0.012, 12), { p: [0.485, 0.78, 0], r: [0, 0, -PI / 2], c: 0xffa04a, g: 1.0 }); h.add(hoop(0.165, 0.03, 14), C.brass, { p: [0.49, 0.78, 0], ao: false }); // the gate behind the drum
  h.sides(s => { h.add(lathe([[0.2, 0], [0.165, 0.9], [0.2, 0.93], [0.2, 1.0], [0.16, 1.0], [0.16, 0.97], [0, 0.97]], 12), wall, { p: [-0.8, 0.16, s * 0.38] }); h.add(ring(0.176, 0.02, 12, 3), P, { p: [-0.8, 0.8, s * 0.38], ao: false }); battle(h, bone, [0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU; return [-0.8 + cos(a) * 0.175, 1.16, s * 0.38 + sin(a) * 0.175, -a + PI / 2]; }), 0.8); ribbed(h, P, bone, [-0.8, 1.12, s * 0.38], 0.13, 0.2, 8); // corner towers, a pennon on each
    h.add(cyl(0.013, 0.01, 0.5, 5), C.brass, { p: [-0.86, 1.3, s * 0.42], ao: false }); const F = (k, c, y) => h.group([-0.86, 1.78 + y, s * 0.42], [0.75, 0.25 * s, 0.1], () => h.light(prism([[0, 0], [-0.52 * k, 0.03], [-0.36 * k, 0.12], [-0.52 * k, 0.24 * k + 0.02], [0, 0.24]].map(([x, z]) => [x, z]), 0.01, { c: 0 }), { c, g: 0.4 })); F(1, SANDS.green, 0); });
  h.sides(s => { h.add(box(0.5, 0.1, 0.07, { c: 0.02 }), C.rust, { p: [0.62, 0.4, s * 0.53], r: [0, 0, -0.1] }); h.light(ball(0.045, 7, 5), { p: [0.84, 0.84, s * 0.5], g: 1.3 }); h.add(cyl(0.05, 0.05, 0.16, 7), K, { p: [0.7, 0.84, s * 0.5], r: [0, 0, -PI / 2], ao: false }); }); // drum arms

  const t = new Kit(glow, [P, salt, wall, bone, SANDS.steel, C.brass]);
  t.add(cyl(0.4, 0.38, 0.06, 14), K, { p: [0, 1.03, 0], ao: false }); t.add(prism(ngon(0.4, 12), 0.12, { c: 0.015, tx: 0.94, tz: 0.94 }), wall, { p: [-0.06, 1.08, 0], ao: false }); t.add(ring(0.375, 0.022, 16, 4), C.brass, { p: [-0.06, 1.2, 0], ao: false }); clean(t, () => ribbed(t, P, SANDS.glaze, [-0.14, 1.2, 0], 0.35, 0.42, 14));
  t.add(latheX([[-0.12, 0], [-0.1, 0.2], [0.1, 0.27], [0.38, 0.29], [0.4, 0.34], [0.5, 0.35], [0.51, 0.28], [0.44, 0.27]], 16), P, { p: [0.05, 1.4, 0], r: [0, 0, 0.16], ao: false }); // the great lens, tipped a little skyward
  t.group([0.05, 1.4, 0], [0, 0, 0.16], () => { t.light(new THREE.SphereGeometry(0.31, 14, 4, 0, TAU, 0, 1.05).rotateZ(-PI / 2), { p: [0.31, 0, 0], g: 1.0 }); t.light(new THREE.SphereGeometry(0.13, 10, 3, 0, TAU, 0, 1.2).rotateZ(-PI / 2), { p: [0.52, 0, 0], g: 1.5, c: 0xd8fff2 });
    t.add(hoop(0.35, 0.03, 20), C.brass, { p: [0.45, 0, 0], ao: false }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; t.add(box(0.12, 0.05, 0.05, { c: 0.01 }), C.brass, { p: [0.44, cos(a) * 0.34, sin(a) * 0.34], r: [a, 0, 0], ao: false }); } });
  t.sides(s => { t.add(latheX([[0.1, 0.07], [0.5, 0.06], [0.52, 0.085], [0.6, 0.085], [0.62, 0.055], [0.84, 0.055], [0.86, 0.085], [0.96, 0.085], [0.96, 0]], 9), 0x71695c, { p: [0, 1.16, s * 0.38], ao: false }); t.light(cyl(0.05, 0.05, 0.012, 7), { p: [0.955, 1.16, s * 0.38], r: [0, 0, -PI / 2], g: 1.1 }); t.add(box(0.28, 0.17, 0.17, { c: 0.03 }), P, { p: [0.05, 1.08, s * 0.38], ao: false });
    clean(t, () => sabre(t, [0.06, 1.33, s * 0.5], [s * 0.18, 0, -0.03], { L: 1.12, w: 0.16, bend: s * 0.3, t: 0.03 })); t.add(box(0.2, 0.14, 0.1, { c: 0.02 }), C.brass, { p: [0.02, 1.2, s * 0.49], ao: false }); }); // two great sabres, held out like horns
  t.add(box(0.25, 0.42, 0.25, { c: 0.012, tx: 0.92, tz: 0.92 }), wall, { p: [-0.47, 1.1, 0], ao: false }); t.add(box(0.15, 0.24, 0.15, { c: 0 }), C.soot, { p: [-0.47, 1.5, 0], ao: false }); for (const a of [-1, 1]) for (const b of [-1, 1]) t.add(box(0.055, 0.24, 0.055, { c: 0.006 }), wall, { p: [-0.47 + a * 0.09, 1.5, b * 0.09], ao: false }); for (let i = 0; i < 4; i++) t.group([-0.47, 1.5, 0], [0, i * PI / 2, 0], () => t.add(box(0.025, 0.24, 0.04, { c: 0 }), bone, { p: [0, 0, 0.095], ao: false })); t.add(box(0.28, 0.045, 0.28, { c: 0.012 }), bone, { p: [-0.47, 1.73, 0], ao: false }); // the wind tower: its lungs
  t.add(prism(starPts(0.1, 8, 0.6), 0.03, { c: 0.008 }), C.brass, { p: [-0.47, 1.79, 0], ao: false });

  const d = new Kit(glow, [salt, SANDS.steel]); // a drum set with curved blades, axis across the hull
  d.add(cyl(0.2, 0.2, 1.02, 12).translate(0, -0.51, 0), C.ironDark, { r: [PI / 2, 0, 0], ao: false }); for (const z of [-0.5, 0, 0.5]) d.add(cyl(0.25, 0.25, 0.05, 12).translate(0, -0.025, 0), C.rust, { p: [0, 0, z], r: [PI / 2, 0, 0], ao: false });
  for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) { const z = -0.42 + j * 0.14, a = i / 4 * TAU + abs(z) * 3; d.add(prism(sabrePts(0.2, 0.08, -0.07, 3), 0.028, { c: 0 }).translate(0, -0.013, 0).rotateX(-PI / 2), i % 2 ? SANDS.steel : 0xc4b490, { p: [cos(a) * 0.18, sin(a) * 0.18, z], r: [0, 0, a], ao: false }); }
  const lump = (k, x, y, z, r, i) => clean(k, () => { k.add(rock(r), i % 3 ? salt : saltD, { p: [x, y, z], r: [i, i * 2.3, i * 0.7], s: [1.25, 0.7, 1.1], ao: false }); k.add(prism(ngon(r * 0.34, 5), r * 1.5, { c: r * 0.1, tx: 0.5, tz: 0.5 }), salt, { p: [x, y, z], r: [sin(i * 4) * 0.6, i, cos(i * 5) * 0.6], ao: false }); });
  const c1 = new Kit(glow, [salt, saltD]), c2 = new Kit(glow, [salt, saltD, P, bone]);
  c1.sides(s => { [[-0.62, 0.9, 0.7, 0.15], [-0.34, 1.02, 0.74, 0.16], [0.02, 1.05, 0.72, 0.13], [0.5, 1.07, 0.7, 0.13]].forEach(([x, y, z, r], i) => lump(c1, x, y, s * z, r, i + (s > 0 ? 1 : 5))); }); lump(c1, -0.66, 0.86, 0, 0.2, 3); lump(c1, -0.36, 1.03, 0.12, 0.16, 8); lump(c1, 0.6, 1.02, 0.1, 0.13, 6);
  c2.sides(s => { along(c2, P, [[-0.62, 0.3], [-0.5, 0.74], [0.3, 0.8], [0.16, 0.26]], 0.035, s * 0.85 - 0.017); for (let j = 1; j >= 0; j--) for (let i = 0; i < 6; i++) c2.add(prism([[-0.066, -0.05], [0.066, -0.05], [0.066, 0.05], [0, 0.12], [-0.066, 0.05]], 0.012, { c: 0.004 }), (i + j) % 2 ? P : bone, { p: [-0.46 + i * 0.135 - j * 0.02, 0.68 - j * 0.12 + i * 0.012, s * (0.878 - j * 0.004)], r: [s * PI / 2, 0, 0], s: [1, 1, s], ao: false }); [[-0.5, 0.38, 0.13], [-0.1, 0.32, 0.12]].forEach(([x, y, r], i) => lump(c2, x, y, s * 0.86, r, i + 3)); }); lump(c2, -0.78, 0.62, -0.3, 0.14, 4); lump(c2, -0.8, 0.5, 0.3, 0.15, 2);
  const mo = new Kit(glow, [salt, saltD]); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = 0.75 + hash(i) * 0.2; lump(mo, cos(a) * r, 0.02, sin(a) * r * 0.85, 0.15 + hash(i * 3) * 0.1, i); } for (let i = 0; i < 6; i++) lump(mo, cos(i) * 0.35, 0.05, sin(i) * 0.3, 0.2, i); for (let i = 0; i < 6; i++) mo.light(box(0.7, 0.01, 0.035, { c: 0 }), { p: [cos(i * 1.05) * 0.5, 0.14, sin(i * 1.05) * 0.45], r: [0, -i * 1.05, 0], g: 1.1 });
  const f = new Kit(glow); for (const [x, y, z, H, r] of [[-0.6, 0, 0.14, 0.62, 0.14], [-0.45, 0.02, -0.22, 0.52, 0.13], [-0.74, -0.1, -0.1, 0.5, 0.12], [0.44, 0.02, 0.36, 0.4, 0.1], [-0.24, 0.03, 0.64, 0.5, 0.12], [0.1, 0.05, -0.66, 0.5, 0.12], [0.36, 0.05, 0.7, 0.36, 0.09]]) flame(f, x, y, z, H, r, 0xffc264);
  return { hull: h, turret: t, tracks: tr, muzzle: [0.98, 1.16, 0], extra: { drum: { kit: d, p: [0.82, 0.36, 0] }, crust: { kit: c1 }, crust2: { kit: c2 }, mound: { kit: mo, noShadow: true }, fire: { kit: f, p: [0, 0.96, 0], noShadow: true } },
    anim(c) {
      const X = c.x; calm(X.drum, 0.35); const B = c.body, T = c.t + c.seed; if (!X.belt) { const l = X.belt = B.children.find(o => o.isInstancedMesh); if (l) { calm(l, 0.3); l.matrixAutoUpdate = false; l.matrix.set(1, SHEAR, 0, -SHEAR * 0.5, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); } } // lean the belts into a rhomboid
      const deep = follow(c, 'deep', c.st >= 2 ? 1 : 0, 3), ph = c.phase, hurt = follow(c, 'hurt', ph > 1 ? 1 : 0, 3), dig = deep * (1 - deep) * 4;
      X.drum.rotation.z = X.spin = ((X.spin ?? 0) - c.dt * (0.7 + abs(c.v) * 2 + c.tele * 9 + dig * 6)) % TAU; X.drum.position.y = 0.36 + c.tele * 0.05;
      shed(c, 'crust', 0, ph > 0, 0.12); shed(c, 'crust2', 0, ph > 1, -0.12); fires(c, 'fire', follow(c, 'burn', ph * 0.55, 2));
      B.position.y = -2.1 * deep; B.rotation.z = sin(T * 0.8) * 0.006 - dig * 0.22 + sin(T * 29) * 0.006 * c.tele; B.rotation.x = hurt * 0.05; c.inner.rotation.x = hurt * 0.13; c.inner.position.y = sin(T * 1.6) * 0.012;
      const m = X.mound; m.visible = deep > 0.03; m.position.y = -B.position.y; m.rotation.set(-B.rotation.x, 0, -B.rotation.z); const w = min(1, deep * 1.6); m.scale.set(w, w * (1 + sin(T * 21) * 0.08), w);
    } };
}

// ---------------------------------------------------------------- z
function pyreRegent(glow, biome) { // an iron sovereign fused to a walking throne, pouring its own court
  const P = mixHex(biome.paint, WHITE, 0.08), black = 0x463d3a, red = 0x7c2a20, trim = 0xa6722f, hot = 0xff8a30;
  const h = new Kit(glow, [red]);
  h.add(prism([[-0.86, -0.5], [-0.7, -0.66], [0.56, -0.66], [0.8, -0.4], [0.8, 0.4], [0.56, 0.66], [-0.7, 0.66], [-0.86, 0.5]], 0.14, { c: 0.03, tx: 0.95, tz: 0.95 }), black, { p: [0, 0.58, 0] });
  h.add(prism([[-0.7, -0.44], [0.56, -0.44], [0.7, -0.24], [0.7, 0.24], [0.56, 0.44], [-0.7, 0.44]], 0.36, { c: 0.02, tx: 1.05, tz: 1.05 }), P, { p: [0, 0.24, 0] });
  h.sides(s => {
    for (let i = 0; i < 4; i++) { const x = -0.51 + i * 0.32; h.light(box(0.2, 0.2, 0.02, { c: 0 }), { p: [x, 0.32, s * 0.455], g: 1.1, c: hot }); for (const q of [-0.05, 0.05]) h.add(box(0.022, 0.22, 0.03, { c: 0 }), C.soot, { p: [x + q, 0.31, s * 0.462], ao: false }); flame(h, x, 0.32, s * 0.5, 0.24, 0.05, 0xffb050); } // fireboxes
    h.add(box(1.3, 0.02, 0.05, { c: 0.006 }), trim, { p: [-0.08, 0.72, s * 0.62], ao: false }); chain(h, [-0.66, 0.62, s * 0.68], [0.5, 0.62, s * 0.68], 13, C.rustPale);
    h.add(box(0.86, 0.04, 0.24, { c: 0.01 }), C.rust, { p: [-0.02, 0.675, s * 0.75] }); // stokers' gantry
    h.add(box(0.2, 0.14, 0.16, { c: 0.02, tx: 1.2, tz: 1.2 }), C.rust, { p: [-0.02, 0.71, s * 0.74], ao: false }); for (let i = 0; i < 4; i++) h.light(rock(0.045), { c: i % 2 ? 0xff6a20 : 0x5a2010, g: 0.8, p: [-0.075 + i * 0.035, 0.86, s * (0.71 + (i % 2) * 0.05)], ao: false }); // coal bins
    for (const x of [-0.56, 0.5]) { h.light(cyl(0.12, 0.12, 0.012, 9), { p: [x, 0.72, s * 0.3], g: 1.2, c: hot }); for (const q of [-0.04, 0.05]) flame(h, x + q, 0.72, s * (0.3 + q * 0.6), 0.13 + q * 0.4, 0.05, 0xffb050); } // fire pits under the deck covers
    h.add(spike(0.06, 0.3, 5), trim, { p: [0.74, 0.62, s * 0.3], r: [0, 0, -PI / 2 + 0.25] }); h.add(spike(0.05, 0.24, 5), trim, { p: [0.66, 0.62, s * 0.48], r: [0, -s * 0.4, -PI / 2 + 0.25] });
  });
  for (let i = -2; i <= 2; i++) h.light(box(0.02, 0.24, 0.055, { c: 0 }), { p: [0.715, 0.3, i * 0.09], g: 1.35, c: hot }); 
  h.group([-0.78, 0.68, 0], [0, 0, 0.13], () => { // the throne's back: ingot moulds stood on end, still glowing
    for (let i = -2; i <= 2; i++) { const H = [1.05, 0.86, 0.62][abs(i)]; h.add(box(0.13, H, 0.19, { c: 0.02, tx: 0.8 }), i % 2 ? red : black, { p: [0, 0, i * 0.2], ao: false }); h.light(box(0.02, H * 0.56, 0.06, { c: 0 }), { p: [0.066, H * 0.28, i * 0.2], g: 1.15, c: hot }); h.light(box(0.02, H * 0.4, 0.04, { c: 0 }), { p: [-0.066, H * 0.35, i * 0.2], g: 0.8, c: hot }); h.add(spike(0.09, 0.22, 4), trim, { p: [0, H, i * 0.2], r: [0, PI / 4, 0], ao: false }); }
    h.add(box(0.05, 0.07, 1.04, { c: 0.01 }), trim, { p: [-0.09, 0.4, 0], ao: false });
  });
  const leg = list => { const k = new Kit(glow, [red]); for (const [x, s] of list) { k.add(sweep([[x, 0.52, s * 0.4], [x * 1.12, 0.56, s * 0.72], [x * 1.18, 0.3, s * 0.78], [x * 1.2, 0.08, s * 0.76]], 0.11, 0.075, { seg: 6, steps: 6 }), P); k.add(ball(0.11, 7, 5), trim, { p: [x * 1.12, 0.53, s * 0.72], ao: false }); k.light(ring(0.088, 0.016, 9, 3), { p: [x * 1.19, 0.27, s * 0.775], g: 1, c: hot }); k.add(prism([[-0.15, -0.09], [0.1, -0.11], [0.2, 0], [0.1, 0.11], [-0.15, 0.09]], 0.11, { c: 0.02, tx: 0.7, tz: 0.7 }), black, { p: [x * 1.2, 0, s * 0.76] }); } return k; };

  const t = new Kit(glow, [red]);
  t.add(prism(ngon(0.4, 12), 0.12, { c: 0.03 }), trim, { p: [-0.05, 0.71, 0], ao: false }); t.add(lathe([[0.34, 0], [0.33, 0.1], [0.42, 0.28], [0.44, 0.42], [0.34, 0.54], [0.2, 0.58]], 14), black, { p: [-0.05, 0.8, 0], s: [0.86, 1, 1.05], ao: false }); // waist and breastplate
  for (let i = -2; i <= 2; i++) t.light(box(0.02, 0.3 - abs(i) * 0.05, 0.045, { c: 0 }), { p: [0.315 - abs(i) * 0.022, 0.92, i * 0.085], r: [0, -i * 0.12, -0.16], g: 1.4, c: hot }); // ribs: the furnace door
  t.sides(s => {
    t.add(dome(0.2, 9, 4), red, { p: [-0.06, 1.2, s * 0.44], s: [1.05, 0.85, 0.95], r: [s * 0.3, 0, 0], ao: false }); t.add(ring(0.2, 0.026, 12, 4), trim, { p: [-0.06, 1.2, s * 0.44], r: [s * 0.3, 0, 0], ao: false }); t.add(spike(0.045, 0.22, 5), trim, { p: [-0.1, 1.34, s * 0.52], r: [s * 0.5, 0, 0], ao: false });
    t.add(sweep([[-0.04, 1.16, s * 0.5], [0.24, 0.98, s * 0.56], [0.52, 0.98, s * 0.46], [0.76, 1.0, s * 0.31]], 0.1, 0.07, { seg: 7, steps: 7 }), P, { ao: false }); t.add(ball(0.11, 8, 5), trim, { p: [0.25, 0.99, s * 0.56], ao: false }); t.add(cyl(0.085, 0.085, 0.09, 8), trim, { p: [0.8, 1.0, s * 0.34 - 0.045], r: [PI / 2, 0, 0], ao: false }); // arms that end in the crucible's yoke
  });
  t.add(cyl(0.2, 0.24, 0.34, 12), P, { p: [-0.08, 1.34, 0], ao: false }); // the head is a cupola furnace
  t.group([0.1, 1.42, 0], [0, 0, 0.62], () => { // a visor of fire, tipped up to look over its own crucible
    t.add(prism([[-0.12, -0.16], [0.06, -0.19], [0.12, -0.1], [0.12, 0.1], [0.06, 0.19], [-0.12, 0.16]], 0.32, { c: 0.03, tx: 0.92, tz: 0.86 }), 0x5a4a44, { p: [0, -0.08, 0], ao: false }); t.add(box(0.06, 0.05, 0.36, { c: 0.012 }), trim, { p: [0.09, 0.17, 0], ao: false });
    for (const q of [1, -1]) t.light(box(0.02, 0.06, 0.105, { c: 0 }), { p: [0.122, 0.085, q * 0.068], r: [q * 0.35, 0, 0], g: 1.7, c: 0xffd070 }); for (let i = -1; i <= 1; i++) t.light(box(0.02, 0.1, 0.024, { c: 0 }), { p: [0.122, -0.045, i * 0.05], g: 1.3, c: hot }); });
  t.light(cyl(0.15, 0.15, 0.012, 12), { p: [-0.1, 1.682, 0], g: 0.9, c: 0xff5a18 }); t.add(ring(0.175, 0.03, 12, 4), black, { p: [-0.1, 1.685, 0], ao: false }); t.add(ring(0.24, 0.035, 14, 4), trim, { p: [-0.08, 1.67, 0], ao: false });
  const crown = []; for (let i = 0; i < 7; i++) { const a = PI + (i - 3) * 0.66, H = 0.38 - abs(i - 3) * 0.045; crown.push([-0.08 + cos(a) * (0.25 + H * 0.24), 1.62 + H * 0.96, sin(a) * (0.25 + H * 0.24)]); t.group([-0.08 + cos(a) * 0.25, 1.62, sin(a) * 0.25], [sin(a) * 0.24, 0, -cos(a) * 0.24], () => { t.add(cyl(0.045, 0.052, H, 7), black, { ao: false, tip: 0x8a5a3c }); t.add(ring(0.052, 0.016, 8, 3), trim, { p: [0, H, 0], ao: false }); t.light(cyl(0.044, 0.044, 0.01, 7), { p: [0, H, 0], g: 1.3, c: hot }); }); }

  const cr = new Kit(glow); // crucible, hung on its trunnions
  cr.add(lathe([[0, -0.3], [0.15, -0.29], [0.21, -0.2], [0.26, 0.05], [0.28, 0.07], [0.27, 0.1], [0.225, 0.09], [0.215, 0.03]], 14), 0x55443c, { ao: false }); cr.light(cyl(0.22, 0.22, 0.01, 14), { p: [0, 0.045, 0], g: 1.5, c: 0xffb048 }); cr.add(ring(0.265, 0.025, 16, 4), trim, { p: [0, -0.03, 0], ao: false });
  cr.add(prism([[0.18, -0.09], [0.38, -0.035], [0.38, 0.035], [0.18, 0.09]], 0.05, { c: 0.01 }), 0x55443c, { p: [0, 0.03, 0], ao: false }); cr.light(box(0.2, 0.012, 0.05, { c: 0 }), { p: [0.27, 0.078, 0], g: 1.6, c: 0xffd070 }); // lip, already running
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; cr.light(sweep([[cos(a) * 0.27, 0.08, sin(a) * 0.27], [cos(a) * 0.285, -0.04 - (i % 2) * 0.08, sin(a) * 0.285], [cos(a) * 0.25, -0.12 - (i % 2) * 0.08, sin(a) * 0.25]], 0.02, 0.012, { seg: 4, steps: 3 }), { g: 1.1, c: hot }); }
  const cw = new Kit(glow); cw.sides(s => { crew(cw, [-0.3, 0.0, s * 0.76], 0.1, { coat: 0x9a8468, lean: 0.35, arms: 0.2, s: 1.45 }); crew(cw, [0.26, 0, s * 0.76], PI - 0.1, { coat: 0x8a7358, lean: 0.35, arms: 0.2, s: 1.45 }); cw.add(box(0.2, 0.012, 0.012, { c: 0 }), C.wood, { p: [-0.14, 0.12, s * 0.76], r: [0, 0, 0.3], ao: false }); chain(cw, [-0.36, 0.15, s * 0.74], [-0.66, 0.06, s * 0.6], 5, C.ironPale); chain(cw, [0.3, 0.15, s * 0.74], [0.52, 0.02, s * 0.6], 4, C.ironPale); });
  const pl = new Kit(glow, [red]); pl.sides(s => { for (const x of [-0.56, 0.5]) { pl.add(dome(0.17, 9, 4), red, { p: [x, 0.71, s * 0.3], s: [1, 1.05, 1], ao: false }); pl.add(ring(0.17, 0.022, 11, 3), trim, { p: [x, 0.725, s * 0.3], ao: false }); } for (let i = 0; i < 3; i++) { const x = -0.52 + i * 0.44; pl.add(box(0.41, 0.4, 0.045, { c: 0.02, tx: 0.94 }), i % 2 ? black : red, { p: [x, 0.17, s * 0.62], r: [-s * 0.12, 0, 0], ao: false }); pl.add(ring(0.07, 0.016, 9, 3), trim, { p: [x, 0.39, s * 0.625], r: [PI / 2, 0, 0], ao: false }); pl.rivets([[-0.15, 0.54], [0.15, 0.54]].map(([a, y]) => [x + a, y, s * 0.6]), C.brass, 0.022); } }); pl.add(box(0.05, 0.34, 0.6, { c: 0.02 }), red, { p: [-0.9, 0.2, 0], ao: false });
  const f = new Kit(glow); flame(f, -0.08, -0.2, 0, 0.75, 0.18); crown.forEach(([x, y, z], i) => flame(f, x, y - 1.88, z, i % 2 ? 0.34 : 0.26, 0.07, 0xffc060)); f.sides(s => { flame(f, -0.12, -0.55, s * 0.36, 0.6, 0.11, 0xffb050); });
  return { hull: h, turret: t, muzzle: [1.18, 1.0, 0], recoil: 0.05, extra: { legsA: { kit: leg([[-0.6, 1], [0, -1], [0.56, 1]]) }, legsB: { kit: leg([[-0.6, -1], [0, 1], [0.56, -1]]) }, crucible: { kit: cr, p: [0.8, 1.0, 0], parent: 'turret' }, crew: { kit: cw, p: [0, 0.72, 0] }, fire: { kit: f, p: [0, 1.88, 0], parent: 'turret', noShadow: true } , plates: { kit: pl } },
    anim(c) {
      const X = c.x; calm(X.crew, 0.4); const T = c.t + c.seed, ph = c.phase, go = follow(c, 'go', min(1, abs(c.v) * 1.2), 6), g = c.dist * 5.2, hurt = follow(c, 'hurt', ph > 1 ? 1 : 0, 3), B = c.body;
      const step = (m, a) => { m.position.set(sin(a) * 0.11 * go, max(0, cos(a)) * 0.1 * go, 0); }; step(X.legsA, g); step(X.legsB, g + PI); B.position.y = abs(sin(g)) * 0.03 * go; B.rotation.x = sin(g) * 0.022 * go + hurt * 0.05; B.rotation.z = -hurt * 0.03;
      const heave = max(0, sin(T * 2.4)); X.crew.position.set(heave * 0.035, 0.72, 0); X.crew.rotation.y = heave * 0.02; X.crew.visible = true;
      shed(c, 'plates', 0, ph > 0, 0.05); X.crucible.rotation.set(hurt * 0.22, 0, sin(T * 1.7) * 0.05 * (1 - c.tele) - c.tele * 0.8 - hurt * 0.12); c.inner.rotation.z = c.tele * 0.05 + sin(T * 1.2) * 0.008;
      fires(c, 'fire', follow(c, 'burn', [0.02, 0.75, 1.25][ph] ?? 1.25, 2.5));
    } };
}

export const BOSSES = { v: chancelGun, w: motherAvalanche, y: drownedBell, u: buriedQasr, z: pyreRegent };
