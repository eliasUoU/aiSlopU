// Tanks, shells, mines, wrecks and previews. Army looks live in armies.js, bosses in bossmodels.js, death scenes in deaths.js.
import * as THREE from 'three';
import { FOES, LIVERY, BIOMES } from './const.js';
import { PI, TAU, sin, cos, abs, min, max, atan2, lerp, clamp, ease, hash, lin, mixHex, C, prism, ngon, box, sheet, sweep, lathe, latheX, cyl, ball, dome, ring, arcWall, Kit, ironMaterial, pools, borrow, ARMY, paintArmy, HULL, borrowLine, returnLine, lineFor, LINE_W, GLOW, trackFrame, linkGeometry, linkCount, placeLinks, flame, cross, chain, patch, stack } from './kit.js';
import { ARMIES } from './armies.js';
import { BOSSES } from './bossmodels.js';
export { makeDeath } from './deaths.js';

// ---------------------------------------------------------------- designs
// Each returns { hull, turret, tracks?, muzzle:[x,y,z], extra:{name:{geo, parent, cloth?, p?}}, anim(ctx) }
// The four crews' hulls share one kit: iron underneath, livery on fenders and turret, a lantern on top. Told apart from above by outline.
// The plain gun is an extra of its own (x.gun) so that js/gear.js can hang another one in its place. S.act (seconds left) and S.under (0..1) drive the abilities.
const lampTurret = (t, x, y, main, k = 1) => { // the coal lantern every crew carries
  t.add(ring(0.115 * k, 0.018, 12, 4), C.brass, { p: [x, y, 0] }); t.light(cyl(0.095 * k, 0.085 * k, 0.12, 8), { p: [x, y, 0] });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; t.add(box(0.018, 0.14, 0.018, { c: 0 }), C.soot, { p: [x + cos(a) * 0.1 * k, y, sin(a) * 0.1 * k], r: [0, -a, 0] }); }
  t.add(new THREE.ConeGeometry(0.075 * k, 0.07, 6), main, { p: [x, y + 0.155, 0], ao: false }); t.light(ball(0.02, 6, 4), { p: [x, y + 0.2, 0] });
};
const barrel = (glow, bands, brass = [], y = 0.45) => { const g = new Kit(glow); g.add(latheX(bands, 10), C.ironPale, { p: [0, y, 0] }); for (const b of brass) g.add(latheX(b, 10), C.brass, { p: [0, y, 0] }); return { kit: g, parent: 'turret' }; };
const blaze = (h, r, seg = 6) => lathe([[0, 0], [r * 0.6, h * 0.02], [r, h * 0.12], [r * 1.05, h * 0.26], [r * 0.7, h * 0.5], [r * 0.26, h * 0.76], [0, h]], seg);
const jet = (k, x, y, z, l, r) => k.add(blaze(l, r), 0xffd080, { p: [x, y, z], r: [0, 0, PI / 2], g: 1.2, tip: 0xff3a08 });
const DARK = 0x231d24; // mourning cloth

function hearse(glow, main) { // class 0, the undertaker: a glazed casket house on tracks, black plumes at its corners, curtains along the sides
    const pale = mixHex(main, 0xffffff, 0.3), h = new Kit(glow, [main, pale]), tr = { L: 0.88, H: 0.2, w: 0.17, z: 0.275 };
    trackFrame(h, tr);
    h.add(box(0.8, 0.16, 0.4, { tx: 0.86, dx: -0.03 }), C.iron, { p: [0, 0.1, 0] });
    h.add(prism([[0.47, 0], [0.42, 0.12], [0.28, 0.19], [0.28, -0.19], [0.42, -0.12]], 0.14, { tx: 0.86 }), C.ironDark, { p: [0, 0.07, 0] });
    h.sides(s => { // enamel fenders, swept up at both ends like a carriage
      h.add(prism([[-0.34, -0.09], [0.3, -0.09], [0.3, 0.09], [-0.34, 0.09]], 0.035, { c: 0.014 }), main, { p: [0, 0.212, s * 0.275], ao: false });
      h.add(prism([[0, -0.09], [0.13, -0.07], [0.17, 0], [0.13, 0.08], [0, 0.09]], 0.03, { c: 0.012 }), main, { p: [0.29, 0.216, s * 0.275], r: [0, 0, 0.2], ao: false });
      h.add(prism([[0, -0.09], [-0.13, -0.09], [-0.13, 0.09], [0, 0.09]], 0.03, { c: 0.012 }), main, { p: [-0.33, 0.216, s * 0.275], r: [0, 0, -0.24], ao: false });
      h.add(box(0.6, 0.012, 0.03, { c: 0.004 }), pale, { p: [-0.02, 0.245, s * 0.3], ao: false });
      for (let i = 0; i < 6; i++) h.add(prism([[-0.055, 0], [0.055, 0], [0.034, 0.07], [0, 0.088], [-0.034, 0.07]], 0.014, { c: 0.004 }), DARK, { p: [-0.32 + i * 0.125, 0.225, s * 0.366], r: [s * PI / 2, 0, 0], s: [1, s, 1], ao: false }); // curtain swags
      h.light(ball(0.034, 7, 5), { p: [0.45, 0.27, s * 0.24] }); h.add(ring(0.04, 0.01, 9, 3), C.brass, { p: [0.45, 0.255, s * 0.24] });
      for (const x of [-0.45, -0.21]) { h.add(cyl(0.015, 0.012, 0.16, 5), C.brass, { p: [x, 0.22, s * 0.165] }); h.add(lathe([[0, 0], [0.024, 0.01], [0.05, 0.05], [0.036, 0.09], [0, 0.13]], 6), DARK, { p: [x, 0.36, s * 0.165], r: [s * 0.25, 0, x < -0.3 ? 0.3 : -0.1], ao: false }); }
      h.add(box(0.25, 0.018, 0.018, { c: 0.004 }), C.brass, { p: [-0.33, 0.35, s * 0.165] });
      chain(h, [0.42, 0.13, s * 0.37], [0.24, 0.13, s * 0.37], 4, C.rustPale);
    });
    h.add(box(0.28, 0.05, 0.33), C.ironDark, { p: [-0.33, 0.25, 0] });
    h.add(prism([[-0.12, -0.045], [0.04, -0.085], [0.12, -0.05], [0.12, 0.05], [0.04, 0.085], [-0.12, 0.045]], 0.075, { c: 0.02, tz: 0.8 }), 0x8a5a3a, { p: [-0.315, 0.285, 0], ao: false }); // the passenger
    h.add(box(0.19, 0.014, 0.026, { c: 0.003 }), 0xe0c070, { p: [-0.315, 0.356, 0], ao: false }); h.add(box(0.026, 0.014, 0.1, { c: 0.003 }), 0xe0c070, { p: [-0.28, 0.356, 0], ao: false });
    patch(h, [0.17, 0.25, 0.28], 0.15, 0.12, 3); patch(h, [-0.1, 0.25, -0.28], 0.17, 0.13, 8);
    stack(h, -0.47, 0.13, -0.06, 0.07, 0.5); stack(h, -0.47, 0.13, 0.06, 0.07, 0.5);
    const t = new Kit(glow, [main, pale]);
    patch(t, [-0.12, 0.44, -0.11], 0.12, 0.1, 6);
    t.add(prism(ngon(0.225, 8, PI / 8), 0.17, { c: 0.03, tx: 0.9, tz: 0.9 }), main, { p: [0, 0.27, 0], ao: false });
    t.add(prism(ngon(0.238, 8, PI / 8), 0.045, { c: 0.012 }), C.iron, { p: [0, 0.3, 0], ao: false });
    t.rivets(Array.from({ length: 8 }, (_, i) => [cos(i * PI / 4) * 0.178, 0.442, sin(i * PI / 4) * 0.178]), C.brass);
    lampTurret(t, 0, 0.44, main); t.add(box(0.1, 0.09, 0.2), pale, { p: [-0.23, 0.31, 0] });
    const f = new Kit(glow); for (const [x, z] of [[-0.45, 1], [-0.21, 1], [-0.45, -1], [-0.21, -1]]) f.add(blaze(0.2, 0.05), 0xffd98a, { p: [x, 0, z * 0.165], g: 1.2, tip: 0xff3a08 }); // the cortege lights its lamps
    return { hull: h, turret: t, tracks: tr, muzzle: [0.58, 0.45, 0], extra: {
      gun: barrel(glow, [[0.12, 0.08], [0.2, 0.082], [0.21, 0.066], [0.36, 0.058], [0.37, 0.078], [0.41, 0.078], [0.42, 0.06], [0.48, 0.062], [0.53, 0.09], [0.56, 0.09], [0.56, 0.05], [0.5, 0.0]], [[[0.365, 0.082], [0.415, 0.082]], [[0.515, 0.086], [0.54, 0.097], [0.57, 0.094], [0.57, 0.052]]]),
      vigil: { kit: f, p: [0, 0.4, 0], noShadow: true } },
      anim(c) { const q = c.x.vigil; q.visible = c.on > 0.02; q.scale.y = c.on * (1 + sin(c.t * 19) * 0.12); c.body.rotation.x = c.on * sin(c.t * 5) * 0.025; c.body.rotation.z = sin(c.dist * 5) * 0.012; } }; // rolls on soft old springs
}
function anvil(glow, main) { // class 1, the bellfounder: a broad slab with an anvil's horn, a cast bell for a turret and a hammer on the back
  const pale = mixHex(main, 0xffffff, 0.3), deep = mixHex(main, 0x000000, 0.45), h = new Kit(glow, [main, pale]), tr = { L: 0.86, H: 0.23, w: 0.2, z: 0.3 };
  trackFrame(h, tr);
  h.add(box(0.8, 0.2, 0.46, { c: 0.03, tx: 0.94 }), C.iron, { p: [-0.02, 0.1, 0] });
  h.add(prism([[0.52, 0], [0.44, -0.09], [0.3, -0.13], [0.3, 0.13], [0.44, 0.09]], 0.09, { c: 0.025 }), C.ironPale, { p: [0, 0.2, 0] }); // the horn
  h.sides(s => {
    for (let i = 0; i < 3; i++) { h.add(box(0.27, 0.045, 0.23, { c: 0.016 }), i === 1 ? deep : main, { p: [-0.29 + i * 0.285, 0.245 + (i === 1 ? 0.012 : 0), s * 0.305], ao: false }); h.rivets([[-0.1, -0.08], [0.1, -0.08], [0.1, 0.08], [-0.1, 0.08]].map(([a, b]) => [-0.29 + i * 0.285 + a, 0.292 + (i === 1 ? 0.012 : 0), s * 0.305 + b]), C.brass, 0.018); }
    h.add(box(0.8, 0.12, 0.03, { c: 0.01 }), C.rust, { p: [0, 0.11, s * 0.41] }); for (let i = 0; i < 4; i++) h.add(box(0.04, 0.16, 0.022, { c: 0.006 }), C.iron, { p: [-0.33 + i * 0.22, 0.1, s * 0.425] });
    h.light(ball(0.034, 7, 5), { p: [0.42, 0.27, s * 0.34] }); stack(h, -0.45, 0.24, s * 0.12, 0.15, 0.3);
  });
  patch(h, [0.29, 0.305, -0.3], 0.16, 0.15, 5); patch(h, [-0.3, 0.305, 0.31], 0.18, 0.14, 9);
  h.add(latheX([[-0.2, 0.018], [0.2, 0.015], [0.2, 0]], 6), C.wood, { p: [-0.36, 0.33, 0.02], r: [0, PI / 2, 0] }); h.add(box(0.15, 0.1, 0.1, { c: 0.02 }), C.ironPale, { p: [-0.36, 0.285, -0.14] }); // founder's hammer across the deck
  const t = new Kit(glow, [main, pale]);
  t.add(lathe([[0.2, 0.27], [0.265, 0.275], [0.27, 0.3], [0.235, 0.335], [0.21, 0.38], [0.195, 0.43], [0.165, 0.475], [0.11, 0.5], [0, 0.505]], 16), main, { ao: false });
  t.add(ring(0.262, 0.02, 18, 4), C.brass, { p: [0, 0.295, 0], ao: false }); t.add(ring(0.212, 0.012, 16, 4), C.ironDark, { p: [0, 0.38, 0], ao: false }); t.add(ring(0.197, 0.01, 16, 4), pale, { p: [0, 0.428, 0], ao: false });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; t.add(box(0.03, 0.035, 0.06, { c: 0.008 }), C.ironDark, { p: [cos(a) * 0.14, 0.475, sin(a) * 0.14], r: [0, -a, 0], ao: false }); }
  lampTurret(t, 0, 0.49, main, 0.95); t.add(box(0.16, 0.15, 0.22, { c: 0.02 }), pale, { p: [0.19, 0.35, 0], ao: false });
  const a = new Kit(glow, [main, pale]); // the spare plate, painted, hung on chains; gone once it has done its work
  a.add(prism([[-0.03, -0.4], [0.05, -0.32], [0.05, 0.32], [-0.03, 0.4], [-0.06, 0.4], [-0.06, -0.4]], 0.26, { c: 0.02 }), main, { p: [0.51, 0.06, 0] });
  for (const z of [-0.27, 0, 0.27]) a.add(box(0.13, 0.03, 0.05, { c: 0.008 }), C.ironPale, { p: [0.49, 0.32, z] }); a.rivets([-0.33, -0.18, 0.18, 0.33].map(z => [0.49, 0.325, z]), C.brass, 0.02); a.sides(s => a.add(box(0.12, 0.03, 0.035, { c: 0.006 }), C.rust, { p: [0.42, 0.24, s * 0.2] }));
  const p = new Kit(glow); // the plough comes down for a charge, edge already hot
  p.add(prism([[0.1, 0], [0, -0.4], [-0.05, -0.4], [-0.02, 0], [-0.05, 0.4], [0, 0.4]], 0.2, { c: 0.02 }), C.ironPale); p.light(prism([[0.13, 0], [0.02, -0.42], [0, -0.42], [0.09, 0], [0, 0.42], [0.02, 0.42]], 0.05, { c: 0 }), { c: 0xffa040, p: [0, 0.03, 0], g: 1.4 }); p.sides(s => { jet(p, -0.98, 0.34, s * 0.12, 0.26, 0.06); });
  return { hull: h, turret: t, tracks: tr, muzzle: [0.57, 0.45, 0], extra: { armour: { kit: a }, plough: { kit: p, p: [0.52, 0.03, 0], noShadow: true },
      gun: barrel(glow, [[0.2, 0.09], [0.32, 0.092], [0.33, 0.075], [0.42, 0.075], [0.43, 0.105], [0.55, 0.108], [0.56, 0.06], [0.5, 0]], [[[0.46, 0.112], [0.52, 0.114]]]) },
    anim(c) { c.x.armour.visible = c.armor > 0 && c.on < 0.05; const p = c.x.plough; p.visible = c.on > 0.02; p.position.y = 0.03 + (1 - c.on) * 0.25; c.body.rotation.z = -min(1, abs(c.v)) * 0.01 - c.on * 0.06; c.body.position.y = c.on * abs(sin(c.t * 31)) * 0.012; } };
}
function courier(glow, main) { // class 2, the dispatch rider: half motorcycle, one spoked wheel in front, post bags and a torn ribbon behind
  const pale = mixHex(main, 0xffffff, 0.3), h = new Kit(glow, [main, pale]), tr = { L: 0.68, H: 0.17, w: 0.1, z: 0.175 };
  trackFrame(h, tr);
  h.add(prism([[-0.4, -0.08], [0.1, -0.12], [0.36, -0.045], [0.36, 0.045], [0.1, 0.12], [-0.4, 0.08]], 0.14, { c: 0.024, tz: 0.8 }), C.iron, { p: [0, 0.1, 0] });
  h.add(prism([[0, -0.05], [0.24, -0.028], [0.27, 0], [0.24, 0.028], [0, 0.05]], 0.026, { c: 0.01 }), main, { p: [0.27, 0.285, 0], r: [0, 0, -0.18], ao: false }); // front mudguard
  h.sides(s => {
    h.add(sweep([[0.2, 0.24, s * 0.06], [0.32, 0.23, s * 0.07], [0.41, 0.13, s * 0.06]], 0.018, 0.014, { steps: 4 }), C.ironPale); // fork
    h.add(sweep([[0.24, 0.27, 0], [0.24, 0.31, s * 0.1], [0.17, 0.31, s * 0.19]], 0.013, 0.015, { steps: 4 }), C.ironPale, { ao: false }); // handlebars
    h.add(prism([[-0.44, 0.02 * s], [-0.36, 0.07 * s], [0.2, 0.06 * s], [0.34, -0.03 * s], [0.18, -0.05 * s], [-0.4, -0.05 * s]], 0.03, { c: 0.01 }), main, { p: [0, 0.185, s * 0.18], ao: false });
    h.add(box(0.2, 0.11, 0.1, { c: 0.025 }), 0x5a3f28, { p: [-0.27, 0.21, s * 0.185], ao: false }); h.add(box(0.03, 0.12, 0.11, { c: 0.004 }), C.brass, { p: [-0.27, 0.21, s * 0.185], ao: false });
    for (let i = 0; i < 3; i++) h.add(box(0.07, 0.05, 0.008, { c: 0 }), 0xcfc4a4, { p: [-0.32 + i * 0.04, 0.3, s * (0.17 + i * 0.012)], r: [0, 0.2 * i, 0.2 - i * 0.2], ao: false }); // undelivered
    h.add(sweep([[0.02, 0.17, s * 0.25], [-0.28, 0.15, s * 0.262], [-0.47, 0.2, s * 0.25]], 0.02, 0.028, { steps: 5 }), C.copper, { ao: false });
    h.light(ball(0.03, 7, 5), { p: [0.33, 0.27, s * 0.09] });
  });
  patch(h, [0.12, 0.243, 0.02], 0.12, 0.1, 8);
  const t = new Kit(glow, [main, pale]);
  t.add(prism([[-0.2, -0.08], [0.04, -0.13], [0.2, -0.05], [0.2, 0.05], [0.04, 0.13], [-0.2, 0.08]], 0.14, { c: 0.028, tx: 0.88, tz: 0.85 }), main, { p: [0, 0.27, 0], ao: false });
  t.add(prism([[-0.21, -0.09], [0.04, -0.14], [0.21, -0.055], [0.21, 0.055], [0.04, 0.14], [-0.21, 0.09]], 0.03, { c: 0.01 }), C.ironDark, { p: [0, 0.29, 0], ao: false });
  lampTurret(t, -0.03, 0.41, pale, 0.72);
  const f = new Kit(glow, [main, pale]); f.add(prism([[0, -0.03], [-0.3, -0.02], [-0.23, 0.02], [-0.3, 0.07], [0, 0.06]], 0.012, { c: 0.003 }), main, { r: [PI / 2 + 0.8, 0, 0], ao: false });
  const w = new Kit(glow); w.add(new THREE.TorusGeometry(0.105, 0.03, 5, 14), C.tread, { ao: false }); for (let i = 0; i < 3; i++) w.add(box(0.016, 0.18, 0.016, { c: 0 }), C.ironPale, { p: [sin(i * PI / 3) * 0.09, -cos(i * PI / 3) * 0.09, 0], r: [0, 0, i * PI / 3], ao: false });
  const j = new Kit(glow); j.sides(s => jet(j, 0, 0, s * 0.25, 0.34, 0.075));
  return { hull: h, turret: t, tracks: tr, muzzle: [0.7, 0.45, 0], recoil: 0.1, extra: { flag: { kit: f, p: [-0.34, 0.36, 0] }, wheel: { kit: w, p: [0.41, 0.135, 0] }, jets: { kit: j, p: [-0.45, 0.2, 0], noShadow: true },
      gun: barrel(glow, [[0.12, 0.052], [0.24, 0.05], [0.25, 0.034], [0.62, 0.028], [0.63, 0.05], [0.69, 0.05], [0.69, 0.028], [0.62, 0]], [[[0.36, 0.033], [0.37, 0.044], [0.4, 0.044], [0.41, 0.033]]]) },
    anim(c) { const g = min(1, abs(c.v) / 2), f = c.x.flag; f.rotation.y = sin(c.t * (7 + c.on * 16)) * (0.35 - g * 0.15); f.scale.x = 1 + c.on * 0.5; c.x.wheel.rotation.z -= c.v * c.dt / 0.13; c.x.jets.visible = c.on > 0.02; c.x.jets.scale.x = max(0.01, c.on) * (1 + sin(c.t * 47) * 0.2);
      c.body.rotation.z = clamp(c.accel * 0.012, -0.05, 0.05) + c.on * 0.14; c.body.position.y = c.on * 0.03; } }; // rears up on a dash
}
function digger(glow, main) { // class 3, the gravedigger: a toothed scoop in front, gun set forward, long flat bed behind with two racks of mines
  const pale = mixHex(main, 0xffffff, 0.3), h = new Kit(glow, [main, pale]), tr = { L: 0.86, H: 0.18, w: 0.14, z: 0.265 };
  trackFrame(h, tr);
  h.add(box(0.84, 0.13, 0.4, { c: 0.022 }), C.iron, { p: [0, 0.09, 0] });
  h.sides(s => {
    h.add(prism([[-0.02, -0.08], [0.34, -0.08], [0.4, 0], [0.32, 0.09], [-0.02, 0.09]], 0.034, { c: 0.012 }), main, { p: [0, 0.2, s * 0.27], ao: false });
    h.add(box(0.46, 0.075, 0.03, { c: 0.008 }), main, { p: [-0.25, 0.21, s * 0.335], ao: false }); h.add(box(0.46, 0.02, 0.05, { c: 0.006 }), pale, { p: [-0.25, 0.285, s * 0.335], ao: false });
    h.light(ball(0.03, 7, 5), { p: [0.35, 0.25, s * 0.29] });
    for (let i = 0; i < 3; i++) { const x = -0.4 + i * 0.15, z = s * 0.155; h.add(prism(ngon(0.068, 8, PI / 8), 0.05, { c: 0.014 }), C.ironDark, { p: [x, 0.225, z], ao: false }); h.add(ring(0.058, 0.011, 9, 3), C.brass, { p: [x, 0.275, z], ao: false }); h.light(dome(0.034, 7, 3), { p: [x, 0.272, z], c: 0xff7a35, g: 0.9 }); }
  });
  h.add(box(0.5, 0.02, 0.6, { c: 0.006 }), C.wood, { p: [-0.25, 0.205, 0] }); h.add(latheX([[-0.5, 0.02], [0.02, 0.02], [0.02, 0]], 6), 0x8a6238, { p: [0, 0.25, 0] }); // spade laid down the middle
  h.add(prism([[-0.5, 0], [-0.47, -0.075], [-0.32, -0.075], [-0.32, 0.075], [-0.47, 0.075]], 0.022, { c: 0.01 }), 0xa39a86, { p: [0, 0.25, 0] });
  h.add(box(0.05, 0.05, 0.62, { c: 0.01 }), C.rust, { p: [-0.45, 0.12, 0] }); chain(h, [-0.48, 0.14, -0.26], [-0.48, 0.14, 0.26], 7, C.rustPale);
  const t = new Kit(glow, [main, pale]), X = 0.12;
  t.add(prism(ngon(0.17, 6, 0), 0.15, { c: 0.028, tx: 0.88, tz: 0.88 }), main, { p: [X - 0.02, 0.24, 0], ao: false }); t.add(prism(ngon(0.18, 6, 0), 0.035, { c: 0.01 }), C.ironDark, { p: [X - 0.02, 0.265, 0], ao: false });
  lampTurret(t, X - 0.03, 0.385, main, 0.78); t.add(box(0.12, 0.08, 0.13), pale, { p: [X + 0.08, 0.35, 0] });
  const b = new Kit(glow, [main, pale]); // the scoop, hinged on the front axle: open side up, soil still in it
  b.sides(s => { b.add(sweep([[-0.05, 0, s * 0.17], [0.1, 0.09, s * 0.19], [0.17, 0.03, s * 0.17]], 0.024, 0.02, { steps: 4 }), pale, { ao: false }); b.add(prism([[0, 0], [0.18, 0.02], [0.15, 0.12], [0, 0.13]], 0.02, { c: 0.004 }), main, { p: [0.12, -0.06, s * 0.3 - 0.01], r: [-PI / 2, 0, 0], s: [1, -1, 1], ao: false }); });
  b.add(box(0.03, 0.17, 0.6, { c: 0.008 }), C.rust, { p: [0.13, -0.07, 0], ao: false }); b.add(box(0.17, 0.025, 0.6, { c: 0.006 }), C.iron, { p: [0.21, -0.075, 0], ao: false });
  b.add(sheet(8, 3, (u, v) => { const a = u * PI; return [0.2 + cos(v * PI / 2) * 0.05 * cos(a) , -0.05 + 0.1 * sin(v * PI / 2) + 0.012 * sin(u * 17), (u - 0.5) * 0.54 * cos(v * PI / 2)]; }, () => [0.2, -0.2, 0]), C.earth, { ao: false });
  for (let i = 0; i < 5; i++) b.add(prism([[0, -0.035], [0.07, 0], [0, 0.035]], 0.025, { c: 0.006 }), C.ironPale, { p: [0.28, -0.072, -0.24 + i * 0.12], ao: false });
  return { hull: h, turret: t, tracks: tr, muzzle: [0.56, 0.45, 0], extra: { scoop: { kit: b, p: [0.2, 0.2, 0] }, gun: barrel(glow, [[0.22, 0.07], [0.34, 0.072], [0.35, 0.055], [0.47, 0.06], [0.48, 0.085], [0.55, 0.085], [0.55, 0.05], [0.5, 0]], [], 0.43) },
    anim(c) { const dig = max(c.on, c.under), way = sin(min(1, c.under) * PI); c.x.scoop.rotation.z = lerp(0.06 + sin(c.dist * 6) * 0.03, -0.5 + sin(c.t * 22) * 0.35, dig);
      c.body.rotation.z = clamp(c.accel * 0.015, -0.05, 0.05) - way * 0.55; c.body.position.y = -c.under * 0.85; c.body.rotation.x = way * sin(c.t * 40) * 0.05; } }; // nose first into the ground
}
const DESIGNS = {
  p(glow, main, cls = 0) { return [hearse, anvil, courier, digger][cls](glow, main); },

  a(glow) { // Husk: coffin-lid slab turret over a grave mound, held by roots
    const h = new Kit(glow);
    h.add(sheet(18, 5, (u, v) => { const a = u * TAU, n = 1 + 0.13 * sin(a * 3 + 1) + 0.07 * sin(a * 7), r = 0.53 * n * cos(v * PI / 2) ** 0.8; return [cos(a) * r * 1.04, 0.25 * sin(v * PI / 2) + 0.012 * sin(a * 9 + v * 9), sin(a) * r * 0.92]; }), 0x7d684b, { tip: 0xb39a6e });
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + hash(i) * 0.4, R = 0.52 + hash(i + 20) * 0.12, w = (hash(i + 40) - 0.5) * 0.7;
      h.add(sweep([[cos(a) * 0.2, 0.3, sin(a) * 0.2], [cos(a + w * 0.4) * 0.34, 0.27, sin(a + w * 0.4) * 0.34], [cos(a + w) * 0.46, 0.11, sin(a + w) * 0.46], [cos(a + w * 1.7) * R, -0.02, sin(a + w * 1.7) * R]], 0.042, 0.014, { steps: 7 }), C.root, { ao: false });
    }
    for (let i = 0; i < 7; i++) { const a = i * 0.93 + 0.5; h.add(new THREE.IcosahedronGeometry(0.04 + hash(i) * 0.025, 0), C.stone, { p: [cos(a) * 0.47, 0.06, sin(a) * 0.44], r: [i, i * 2, 0] }); }
    h.group([-0.44, 0.05, 0.02], [0, 0, 0.22], () => { h.add(prism([[-0.03, -0.12], [0.03, -0.12], [0.03, 0.12], [-0.03, 0.12]], 0.3), C.stone); h.add(cyl(0.12, 0.12, 0.06, 12), C.stone, { p: [0.03, 0.3, 0], r: [0, 0, PI / 2] }); });
    const t = new Kit(glow), lid = s => [[-0.3 * s, -0.12 * s], [0.1 * s, -0.215 * s], [0.31 * s, -0.12 * s], [0.31 * s, 0.12 * s], [0.1 * s, 0.215 * s], [-0.3 * s, 0.12 * s]];
    t.add(prism(lid(1), 0.17, { c: 0.028 }), 0xc9bd9c, { p: [0, 0.31, 0] });
    t.add(prism(lid(0.76), 0.035, { c: 0.012 }), 0x7a6f58, { p: [0, 0.475, 0] });
    t.light(box(0.3, 0.02, 0.035, { c: 0 }), { p: [-0.02, 0.503, 0], g: 1.15 }); t.light(box(0.035, 0.02, 0.17, { c: 0 }), { p: [0.06, 0.503, 0], g: 1.15 });
    t.add(sweep([[-0.25, 0.32, -0.13], [-0.12, 0.5, -0.17], [-0.06, 0.53, 0.03], [-0.16, 0.44, 0.2], [-0.13, 0.3, 0.2]], 0.024, 0.018, { steps: 10 }), C.root);
    t.add(latheX([[0.26, 0.085], [0.34, 0.085], [0.35, 0.062], [0.5, 0.056], [0.51, 0.076], [0.57, 0.076], [0.57, 0.042], [0.5, 0]], 8), C.boneDark, { p: [0, 0.42, 0] });
    return { hull: h, turret: t, muzzle: [0.58, 0.45, 0], anim(c) { c.inner.rotation.x = sin(c.t * 0.9 + c.seed) * 0.012; } };
  },

  b(glow) { // Pilgrim: hunched, shrouded hand-cart on two tall wheels, staff barrel with a hanging light
    const h = new Kit(glow), cloth = 0x86a058, cloth2 = 0x5a7040;
    h.add(box(0.72, 0.09, 0.36), C.wood, { p: [0, 0.16, 0] });
    h.sides(s => { h.add(sweep([[0.25, 0.22, s * 0.16], [0.42, 0.2, s * 0.15], [0.5, 0.06, s * 0.13]], 0.022, 0.016), C.wood); h.add(cyl(0.02, 0.02, 0.12, 5), C.ironDark, { p: [-0.02, 0.22, s * 0.18], r: [s * PI / 2, 0, 0] }); });
    const drape = (scale, y0, y1, col, tip, seed) => h.add(sheet(26, 6, (u, v) => { // hump of cloth, higher at the back
      const a = u * TAU, fold = 1 + 0.07 * sin(a * 9 + seed) * (1 - v), hem = v < 0.01 ? 0.04 * sin(a * 7 + seed * 3) : 0, r = cos(v * PI / 2) ** 0.62 * scale * fold;
      return [cos(a) * r * 0.41 - 0.06 - 0.06 * v, lerp(y0, y1, sin(v * PI / 2)) + hem, sin(a) * r * 0.27]; }, () => [-0.08, 0.2, 0]), col, { tip });
    drape(1.0, 0.13, 0.4, cloth2, cloth, 1); drape(0.72, 0.31, 0.47, cloth, 0xaac878, 4);
    h.add(sweep([[-0.12, 0.44, -0.27], [-0.14, 0.5, 0], [-0.12, 0.44, 0.27]], 0.02, 0.02, { steps: 8 }), 0xc2a267); // rope
    for (let i = 0; i < 3; i++) h.add(cyl(0.045, 0.045, 0.3, 7), [0x8d6a44, C.boneDark, 0x7a4a3a][i], { p: [-0.36 + i * 0.035, 0.27 + i * 0.065, -0.15], r: [PI / 2, 0, 0] }); // bedroll and scrolls
    chain(h, [0.42, 0.18, -0.14], [0.42, 0.18, 0.14], 5, C.rust);
    const t = new Kit(glow);
    t.add(sheet(14, 5, (u, v) => { const a = u * TAU, r = cos(v * PI / 2) ** 0.7; return [cos(a) * r * 0.19 - 0.07 * v, 0.41 + 0.23 * sin(v * PI / 2), sin(a) * r * (0.16 + 0.01 * sin(a * 6))]; }, () => [0, 0.45, 0]), cloth2, { tip: 0xbcd68a }); // cowl
    t.add(ball(0.095, 8, 6), C.soot, { p: [0.115, 0.5, 0], s: [0.8, 1, 1.1] });
    t.sides(s => t.light(ball(0.03, 6, 5), { p: [0.185, 0.53, s * 0.045], g: 1.4 }));
    t.add(latheX([[0.05, 0.036], [0.6, 0.03], [0.6, 0]], 7), 0x9a7448, { p: [0, 0.45, 0] });
    for (const x of [0.24, 0.4]) t.add(latheX([[x, 0.03], [x + 0.01, 0.046], [x + 0.03, 0.046], [x + 0.04, 0.03]], 7), C.brass, { p: [0, 0.45, 0] });
    t.add(new THREE.TorusGeometry(0.085, 0.018, 5, 12, TAU * 0.8), 0xc49a5c, { p: [0.63, 0.45, 0], r: [PI / 2, 0, 2.5] }); // crook, lying flat so it reads from above
    t.light(ball(0.045, 8, 6), { p: [0.63, 0.45, 0], g: 1.3 });
    const w = new Kit(glow), R = 0.21; // both wheels on one axle
    w.sides(s => {
      w.add(new THREE.TorusGeometry(R - 0.02, 0.026, 5, 16), C.iron, { p: [0, 0, s * 0.315], ao: false });
      for (let i = 0; i < 4; i++) w.add(box(0.028, (R - 0.03) * 2, 0.024, { c: 0 }), 0x8a6644, { p: [sin(i * PI / 4) * (R - 0.03), -cos(i * PI / 4) * (R - 0.03), s * 0.315], r: [0, 0, i * PI / 4], ao: false });
      w.add(new THREE.ConeGeometry(0.045, 0.07, 7), C.brass, { p: [0, 0, s * 0.35], r: [s * PI / 2, 0, 0], ao: false });
    });
    return { hull: h, turret: t, muzzle: [0.68, 0.45, 0], extra: { wheels: { kit: w, p: [-0.03, R, 0] } },
      anim(c) { c.x.wheels.rotation.z -= c.v * c.dt / R; const g = min(1, abs(c.v)); c.body.rotation.z = sin(c.dist * 7) * 0.035 * g; c.body.position.y = abs(sin(c.dist * 7)) * 0.012 * g; c.inner.rotation.x = sin(c.t * 1.3 + c.seed) * 0.03; } };
  },

  c(glow) { // Lancer: long keel-like hull, needle barrel
    const h = new Kit(glow), tr = { L: 0.92, H: 0.16, w: 0.1, z: 0.185 }, steel = 0x86a9c6, dark = 0x3f6280;
    trackFrame(h, { ...tr, wheels: 5 });
    h.add(prism([[-0.5, -0.09], [-0.34, -0.15], [0.26, -0.15], [0.62, 0], [0.26, 0.15], [-0.34, 0.15], [-0.5, 0.09]], 0.15, { c: 0.03, tx: 0.95, tz: 0.78 }), steel, { p: [0, 0.12, 0] });
    h.sides(s => {
      h.add(prism([[-0.5, 0], [0.4, 0], [0.32, 0.1 * s], [-0.42, 0.1 * s]], 0.024, { c: 0.01 }), dark, { p: [0, 0.18, s * 0.14] });
      h.add(prism([[-0.62, 0.14 * s], [-0.5, 0.02 * s], [-0.18, 0.02 * s], [-0.36, 0.07 * s]], 0.02, { c: 0.008 }), 0xa9bccd, { p: [0, 0.24, s * 0.09], r: [s * -0.45, 0, 0] }); // swept tail fins
      h.light(box(0.26, 0.014, 0.016, { c: 0 }), { p: [0.3, 0.262, s * 0.05], r: [0, s * 0.2, 0] });
    });
    h.add(prism([[0.36, -0.012], [0.62, 0], [0.36, 0.012]], 0.07, { c: 0.01 }), 0xc6d6e4, { p: [0, 0.24, 0] });
    h.light(cyl(0.045, 0.035, 0.05, 6), { p: [-0.4, 0.25, 0] });
    patch(h, [-0.17, 0.272, 0.07], 0.2, 0.1, 4); patch(h, [0.14, 0.272, -0.07], 0.15, 0.09, 13); stack(h, -0.5, 0.19, 0, 0.1, 0.6);
    const t = new Kit(glow);
    t.add(prism([[-0.27, -0.045], [-0.1, -0.13], [0.14, -0.075], [0.24, -0.03], [0.24, 0.03], [0.14, 0.075], [-0.1, 0.13], [-0.27, 0.045]], 0.15, { c: 0.03, tz: 0.8 }), steel, { p: [0, 0.29, 0] });
    t.add(prism([[-0.25, -0.012], [0.12, -0.012], [0.12, 0.012], [-0.25, 0.012]], 0.09, { c: 0.01, tx: 0.7 }), 0xb7cadb, { p: [0, 0.44, 0] });
    t.sides(s => t.light(box(0.16, 0.012, 0.022, { c: 0 }), { p: [0, 0.44, s * 0.06], r: [0, s * 0.35, 0], g: 1.3 }));
    t.add(latheX([[0.1, 0.05], [0.3, 0.048], [0.32, 0.03], [0.62, 0.024], [0.64, 0.04], [0.67, 0.04], [0.69, 0.02], [0.98, 0.012], [0.98, 0]], 8), 0x9fb2c4, { p: [0, 0.45, 0] });
    for (const x of [0.38, 0.46, 0.54]) t.light(latheX([[x, 0.03], [x + 0.012, 0.037], [x + 0.03, 0.037], [x + 0.042, 0.03]], 8), { p: [0, 0.45, 0] });
    t.light(latheX([[0.9, 0.013], [0.96, 0.024], [1.03, 0]], 6), { p: [0, 0.45, 0], g: 1.4 });
    return { hull: h, turret: t, tracks: tr, muzzle: [1.0, 0.45, 0], recoil: 0.13 };
  },

  d(glow) { // Sexton: low skimming hull, two grave-spades raised behind, crate of mines
    const h = new Kit(glow), tr = { L: 0.84, H: 0.16, w: 0.15, z: 0.275 }, coat = 0xb09030, dark = 0x3e3a2e;
    trackFrame(h, tr);
    h.add(prism([[-0.4, -0.2], [0.26, -0.2], [0.46, -0.1], [0.46, 0.1], [0.26, 0.2], [-0.4, 0.2]], 0.13, { c: 0.024, tx: 0.88, tz: 0.9, dx: -0.02 }), coat, { p: [0, 0.08, 0] });
    h.sides(s => {
      h.add(prism([[-0.4, -0.07], [0.38, -0.07], [0.44, 0.03], [0.34, 0.08], [-0.4, 0.08]], 0.024, { c: 0.01 }), dark, { p: [0, 0.17, s * 0.275], ao: false });
      for (let i = 0; i < 4; i++) h.add(prism([[-0.03, -0.075], [0.02, -0.075], [0.06, 0.075], [0.01, 0.075]], 0.006, { c: 0 }), glow, { p: [-0.26 + i * 0.17, 0.194, s * 0.275], ao: false }); // hazard strokes
      h.group([-0.36, 0.2, s * 0.2], [s * 0.3, s * -0.42, -0.16], () => { // the spades: shaft and broad pale blade trailing up and out
        h.add(latheX([[-0.2, 0.02], [0.24, 0.02], [0.24, 0]], 6), 0x9a6f42);
        h.add(box(0.03, 0.03, 0.14, { c: 0.008 }), 0x9a6f42, { p: [0.23, -0.012, 0] });
        h.add(prism([[-0.16, -0.05], [-0.16, 0.05], [-0.2, 0.125], [-0.4, 0.115], [-0.52, 0], [-0.4, -0.115], [-0.2, -0.125]], 0.026, { c: 0.012 }), 0xc3c7cc);
        h.add(box(0.2, 0.02, 0.022, { c: 0.006 }), 0x80868e, { p: [-0.28, 0.024, 0] });
      });
      h.light(ball(0.03, 6, 5), { p: [0.4, 0.2, s * 0.17] });
    });
    h.add(box(0.19, 0.1, 0.24, { tx: 1.08, tz: 1.08 }), C.wood, { p: [-0.29, 0.2, 0] });
    for (let i = 0; i < 4; i++) { const x = -0.335 + (i % 2) * 0.09, z = (i >> 1) * 0.11 - 0.055; h.light(ball(0.042, 7, 5), { p: [x, 0.31, z] }); h.add(ring(0.043, 0.009, 7, 3), C.soot, { p: [x, 0.31, z] }); }
    patch(h, [0.2, 0.212, 0.08], 0.2, 0.17, 7); patch(h, [-0.02, 0.212, -0.1], 0.17, 0.13, 12); chain(h, [0.4, 0.13, -0.38], [0, 0.13, -0.38], 6, C.rust);
    const t = new Kit(glow);
    t.add(prism(ngon(0.17, 7, 0, 1.1), 0.11, { c: 0.03, tx: 0.8, tz: 0.8 }), dark, { p: [0.05, 0.21, 0] });
    t.add(dome(0.115, 9, 3), coat, { p: [0.05, 0.31, 0], s: [1.1, 0.75, 1] });
    t.add(cyl(0.2, 0.16, 0.022, 12), 0xa8913e, { p: [0.05, 0.318, 0] }); // wide hat-brim
    t.light(box(0.03, 0.028, 0.16, { c: 0 }), { p: [0.175, 0.345, 0], r: [0, 0, 0.3], g: 1.3 });
    t.add(latheX([[0.12, 0.055], [0.3, 0.05], [0.31, 0.066], [0.46, 0.08], [0.46, 0.05], [0.4, 0]], 9), C.ironPale, { p: [0.03, 0.4, 0], s: [1, 0.85, 0.85] });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.5, 0.42, 0], anim(c) { c.body.rotation.z = clamp(c.accel * 0.02, -0.06, 0.06); } };
  },

  e(glow) { // Cantor: a walking organ. Three splayed pipes forward, a rank of pipes behind
    const h = new Kit(glow), tr = { L: 0.82, H: 0.2, w: 0.15, z: 0.29 }, wood = 0x4d2c26;
    trackFrame(h, tr);
    h.add(box(0.72, 0.18, 0.44, { tx: 0.92, tz: 0.94, c: 0.028 }), wood, { p: [0, 0.1, 0] });
    h.sides(s => { h.add(box(0.78, 0.03, 0.17, { c: 0.012 }), 0x643829, { p: [0, 0.21, s * 0.29], ao: false }); h.rivets([-0.32, -0.1, 0.12, 0.33].map(x => [x, 0.24, s * 0.29]), C.brass, 0.02); });
    for (let i = 0; i < 5; i++) h.add(box(0.1, 0.022, 0.05, { c: 0.006 }), i % 2 ? C.soot : C.bone, { p: [0.33, 0.262, -0.13 + i * 0.065] }); // keys
    patch(h, [0.13, 0.243, -0.29], 0.2, 0.13, 2); patch(h, [-0.18, 0.243, 0.29], 0.22, 0.12, 11); chain(h, [0.4, 0.2, -0.2], [0.4, 0.2, 0.2], 6, C.rustPale);
    const t = new Kit(glow);
    t.add(prism(ngon(0.21, 6, PI / 6), 0.12, { c: 0.03 }), wood, { p: [-0.02, 0.28, 0] });
    t.add(box(0.13, 0.17, 0.46, { c: 0.024 }), 0x5a3228, { p: [-0.21, 0.29, 0] });
    for (let i = 0; i < 7; i++) { // rear rank, tallest in the middle
      const z = (i - 3) * 0.066, y = 0.8 - abs(i - 3) * 0.075, r = 0.033 - abs(i - 3) * 0.002;
      t.add(cyl(r * 0.85, r, y - 0.44, 8), C.copper, { p: [-0.21, 0.44, z], tip: 0xffd08a, ao: false }); t.light(cyl(r * 0.7, r * 0.7, 0.012, 7), { p: [-0.21, y - 0.004, z], g: 1.1 });
    }
    for (const i of [-1, 0, 1]) t.group([0.02, 0.45, i * 0.055], [0, -i * 0.26, 0], () => { // three singing barrels
      const L = i ? 0.5 : 0.6;
      t.add(latheX([[0.02, 0.05], [L * 0.42, 0.05], [L * 0.44, 0.064], [L * 0.5, 0.064], [L * 0.52, 0.05], [L - 0.07, 0.054], [L, 0.082], [L, 0.056], [L - 0.05, 0.0]], 9), 0xffa552, { ao: false });
      t.light(box(0.075, 0.012, 0.035, { c: 0 }), { p: [L * 0.68, 0.047, 0], g: 1.3 }); t.light(latheX([[L - 0.035, 0.05], [L - 0.034, 0]], 8), { g: 0.8 });
    });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.62, 0.45, 0], anim(c) { const b = sin(c.t * 1.8 + c.seed); c.inner.scale.setScalar(1 + (b * 0.5 + 0.5) * 0.015 + c.tele * 0.05 * (1 + sin(c.t * 30) * 0.3)); } };
  },

  f(glow) { // Bulwark: a chapel door bolted to a tractor. The crescent is the shield arc, fixed to the hull
    const h = new Kit(glow), tr = { L: 0.72, H: 0.22, w: 0.17, z: 0.28 }, half = FOES.f.shield, pale = 0xc4cbca, mid = 0x7f8686;
    trackFrame(h, { ...tr, wheels: 3 });
    h.add(box(0.62, 0.17, 0.42, { c: 0.028, tx: 0.9 }), C.ironDark, { p: [-0.07, 0.12, 0] });
    h.sides(s => { h.add(box(0.56, 0.03, 0.18, { c: 0.012 }), mid, { p: [-0.08, 0.23, s * 0.28] }); h.add(sweep([[0, 0.26, s * 0.12], [0.2, 0.3, s * 0.16], [0.38, 0.32, s * 0.16]], 0.03, 0.026), C.ironDark); });
    h.add(cyl(0.075, 0.06, 0.16, 8), C.ironDark, { p: [-0.32, 0.26, 0.1] }); h.light(cyl(0.05, 0.05, 0.012, 7), { p: [-0.32, 0.42, 0.1], c: 0xff8a40, g: 0.9 }); h.add(box(0.13, 0.1, 0.16), mid, { p: [-0.32, 0.27, -0.1] });
    // Three states of the same door. Its angular width is exactly the arc that turns shells: what you see is what it covers.
    const R0 = 0.43, R1 = 0.525, door = hits => { const q = new Kit(glow), N = 9, gone = hits === 3 ? [] : hits === 2 ? [6] : [1, 5, 6], low = { 3: {}, 2: { 5: 0.38, 7: 0.42 }, 1: { 0: 0.4, 2: 0.33, 4: 0.36, 7: 0.3 } }[hits], w = half / N;
      for (let i = 0; i < N; i++) { const a = lerp(-half, half, (i + 0.5) / N), H = gone.includes(i) ? (hits === 2 ? 0.27 : 0.16) : low[i] ?? 0.5, off = hits < 3 && i > 5 ? 0.02 : 0;
        q.add(arcWall(R0 + off, R1 + off, H, w * (hits === 3 ? 1.02 : 0.9), 2, 0.03), i % 3 === 1 ? 0x9a6a44 : pale, { p: [0, 0.03, 0], r: [0, -a, 0] });
        if (H > 0.45) { const r = (R0 + R1) / 2, big = i === 4 ? 1.7 : i % 2 ? 0.8 : 1.15; q.add(new THREE.ConeGeometry(0.036, 0.13 * big, 4), 0xcfc6b2, { p: [cos(a) * r, 0.52 + 0.06 * big, sin(a) * r], r: [0, -a, 0] }); if (i < N - 1) { const b = a + w; q.light(box(0.03, 0.02, 0.06, { c: 0 }), { p: [cos(b) * r, 0.53, sin(b) * r], r: [0, -b, 0], c: 0xcfe4ff, g: hits === 3 ? 1.2 : hits === 2 ? 0.9 : 0.6 }); } }
        else q.light(box(0.075, 0.012, 0.05, { c: 0 }), { p: [cos(a) * 0.478, H + 0.03, sin(a) * 0.478], r: [0, -a, 0], c: 0xff8a3c, g: 0.8 }); // torn edge still hot
      }
      const spans = hits === 3 ? [[-1, 1]] : hits === 2 ? [[-1, 0.3], [0.56, 1]] : [[-0.56, 0.1], [0.56, 0.8]];
      for (const [u, v] of spans) for (const y of [0.09, 0.3]) q.add(arcWall(R1 - 0.02, R1 + 0.028, 0.06, half * (v - u) / 2, 10, 0.02), mid, { p: [0, y, 0], r: [0, -half * (u + v) / 2, 0] });
      const cracks = hits === 2 ? [[0.25, 0.4], [0.25, -0.35]] : hits === 1 ? [[-0.35, 0.5], [-0.1, -0.5], [0.32, 0.4], [0.75, -0.4]] : []; // black splits seen from the front and along the crest
      for (const [f, lean] of cracks) { const a = f * half; q.group([cos(a) * (R1 + 0.006), 0.26, sin(a) * (R1 + 0.006)], [0, -a, 0], () => { q.add(box(0.012, 0.42, 0.024, { c: 0 }), C.bore, { r: [lean, 0, 0], ao: false, p: [0, -0.2, -lean * 0.2] }); }); q.add(box(0.13, 0.012, 0.022, { c: 0 }), C.bore, { p: [cos(a) * 0.478, 0.536, sin(a) * 0.478], r: [0, -a + lean, 0], ao: false }); }
      return q; };
    h.sides(s => { h.add(box(0.1, 0.2, 0.05, { c: 0.02 }), C.rust, { p: [cos(half) * 0.4, 0.1, s * sin(half) * 0.4], r: [0, -s * half, 0] }); }); patch(h, [-0.1, 0.262, 0.28], 0.2, 0.14, 4); chain(h, [-0.4, 0.2, -0.2], [-0.4, 0.2, 0.2], 6, C.rust);
    const t = new Kit(glow);
    t.add(prism(ngon(0.2, 8, PI / 8), 0.17, { c: 0.035, tx: 0.88, tz: 0.88 }), mid, { p: [-0.05, 0.29, 0] });
    t.add(cyl(0.1, 0.09, 0.05, 8), C.ironDark, { p: [-0.07, 0.45, 0] }); t.light(ring(0.065, 0.016, 10, 4), { p: [-0.07, 0.505, 0], c: 0xb9dcff, g: 1.2 });
    t.add(latheX([[0.08, 0.07], [0.3, 0.062], [0.31, 0.078], [0.42, 0.078], [0.42, 0.045], [0.36, 0]], 9), C.ironPale, { p: [0, 0.6, 0], s: 0.9 });
    t.add(box(0.2, 0.17, 0.13, { c: 0.02 }), mid, { p: [0.04, 0.44, 0] });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.4, 0.55, 0], extra: { plate3: { kit: door(3) }, plate2: { kit: door(2) }, plate1: { kit: door(1) } }, wreck: 'plate1',
      anim(c) { c.body.rotation.z = -min(1, abs(c.v)) * 0.012; for (let i = 1; i < 4; i++) c.x['plate' + i].visible = c.plate === i; } };
  },

  g(glow) { // Augur: a brass seer on three rooted legs, one huge ringed eye turned to the sky
    const h = new Kit(glow), bronze = 0x8f7c52, dark = 0x3f4a3c;
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU + PI / 3, d = r => [cos(a) * r, sin(a) * r], P = (r, y) => { const [x, z] = d(r); return [x, y, z]; };
      h.add(sweep([P(0.1, 0.3), P(0.3, 0.4), P(0.44, 0.24), P(0.52, 0.0)], 0.06, 0.036, { seg: 6, steps: 8 }), bronze, { ao: false });
      h.add(ball(0.062, 7, 5), C.brass, { p: P(0.33, 0.385) });
      for (const w of [-0.55, 0, 0.55]) h.add(sweep([P(0.5, 0.07), [cos(a + w * 0.35) * 0.6, 0.05, sin(a + w * 0.35) * 0.6], [cos(a + w * 0.55) * 0.68, -0.03, sin(a + w * 0.55) * 0.68]], 0.03, 0.01, { steps: 4 }), C.root, { ao: false });
      h.light(ball(0.022, 5, 4), { p: P(0.44, 0.285), g: 0.9 });
    }
    h.add(lathe([[0.12, 0.0], [0.17, 0.06], [0.1, 0.14], [0.15, 0.24], [0.2, 0.31], [0, 0.33]], 9), dark);
    const t = new Kit(glow);
    t.add(lathe([[0.1, 0.29], [0.24, 0.33], [0.28, 0.42], [0.26, 0.5], [0.2, 0.54], [0, 0.55]], 14), dark, { tip: 0x5c5a44 });
    t.add(ring(0.262, 0.026, 18, 5), C.brass, { p: [0, 0.48, 0] });
    t.group([0, 0.52, 0], [0, 0, -0.22], () => { // eye, tipped a little toward its aim
      t.add(ring(0.2, 0.034, 18, 5), 0xc9a25a, { p: [0, 0.015, 0] });
      t.light(dome(0.175, 14, 4), { s: [1, 0.62, 1], c: mixHex(glow, 0x04180c, 0.5), g: 0.85 });
      t.light(ring(0.115, 0.017, 16, 4), { p: [0.01, 0.083, 0], g: 1.5 });
      t.add(dome(0.07, 10, 3), 0x030604, { p: [0.015, 0.082, 0], s: [1.15, 0.55, 0.62] }); t.light(ball(0.016, 5, 4), { p: [0.05, 0.12, 0.03], c: 0xf2fff6, g: 1.5 });
    });
    for (let i = 0; i < 5; i++) { const a = PI * (0.55 + i * 0.225); t.add(new THREE.ConeGeometry(0.022, 0.17, 4), C.brass, { p: [cos(a) * 0.3, 0.52, sin(a) * 0.3], r: [sin(a) * 0.9, 0, -cos(a) * 0.9] }); } // lashes
    t.add(latheX([[0.22, 0.066], [0.36, 0.06], [0.37, 0.042], [0.58, 0.036], [0.59, 0.056], [0.64, 0.056], [0.65, 0.036], [0.8, 0.032], [0.82, 0.062], [0.88, 0.07], [0.88, 0.05], [0.84, 0]], 9), 0x9a8455, { p: [0, 0.45, 0] });
    t.light(latheX([[0.86, 0.048], [0.861, 0]], 8), { p: [0, 0.45, 0] }); t.light(latheX([[0.46, 0.036], [0.465, 0.046], [0.485, 0.046], [0.49, 0.036]], 8), { p: [0, 0.45, 0] });
    return { hull: h, turret: t, muzzle: [0.89, 0.45, 0], anim(c) { c.inner.rotation.z = sin(c.t * 0.8 + c.seed) * 0.02 - c.tele * 0.04; } };
  },

  h(glow) { // Shade: something small and iron under a torn, drifting shroud
    const h = new Kit(glow), tr = { L: 0.7, H: 0.16, w: 0.12, z: 0.2 };
    trackFrame(h, { ...tr, wheels: 3 });
    h.add(box(0.58, 0.14, 0.3, { tx: 0.85 }), 0x4b4860, { p: [0, 0.09, 0] });
    h.light(ball(0.05, 6, 5), { p: [-0.16, 0.26, 0], g: 0.8 });
    const veil = (seg, R, y0, y1, rag, seed, back) => sheet(seg, 5, (u, v) => { const a = u * TAU, w = 1 - v, i = Math.round(u * seg) % seg; // torn hem: every other column hangs low
      const r = (R * w ** 0.75 * (1 + 0.09 * sin(a * 6 + seed) * w)) + 0.02, tear = w > 0.99 ? (i % 2 ? rag : -rag * 0.4) * (0.5 + hash(i + seed)) : 0;
      return [cos(a) * r * (cos(a) < 0 ? back : 1) + tear * cos(a) * -0.6, lerp(y0, y1, 1 - w * w) + max(tear, -y0 + 0.01), sin(a) * r * 0.86]; }, () => [0, 0.2, 0]);
    const s = new Kit(glow);
    s.add(veil(28, 0.42, 0.06, 0.42, 0.13, 2, 1.42), 0x6d6796, { tip: 0xd8d4ff, ao: false }); s.add(veil(22, 0.31, 0.2, 0.47, 0.09, 7, 1.25), 0x8f89c0, { tip: 0xf0eeff, ao: false });
    const t = new Kit(glow);
    t.add(sheet(14, 6, (u, v) => { const a = u * TAU, r = cos(v * PI / 2) ** 0.6; return [cos(a) * r * 0.2 - 0.13 * v * v, 0.36 + 0.34 * sin(v * PI / 2) ** 1.2, sin(a) * r * 0.165]; }, () => [0, 0.45, 0]), 0x6f699a, { tip: 0xe6e3ff }); // peaked hood
    t.add(ball(0.1, 8, 6), 0x08070d, { p: [0.12, 0.49, 0], s: [0.8, 1, 1.15] });
    t.sides(s => t.light(ball(0.034, 6, 5), { p: [0.19, 0.53, s * 0.052], s: [0.8, 0.7, 1.3], g: 1.8 }));
    t.add(latheX([[0.1, 0.045], [0.34, 0.036], [0.36, 0.05], [0.4, 0.05], [0.42, 0.034], [0.56, 0.03], [0.6, 0.05], [0.6, 0]], 8), 0xaaa6c4, { p: [0, 0.45, 0] });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.61, 0.45, 0], extra: { veil: { kit: s, cloth: true } },
      anim(c) { const g = min(1, abs(c.v)); c.x.veil.scale.set(1 + sin(c.t * 2.1 + c.seed) * 0.03 + g * 0.05, 1 + sin(c.t * 2.7) * 0.035, 1 + sin(c.t * 1.7 + 2) * 0.05 - g * 0.05); c.x.veil.rotation.z = sin(c.t * 1.9) * 0.02 - g * 0.03; c.inner.position.y = sin(c.t * 1.6 + c.seed) * 0.018; } };
  },

  i(glow) { // Ossuary: round reliquary of ribs around glowing brood pods
    const h = new Kit(glow), tr = { L: 0.74, H: 0.18, w: 0.16, z: 0.27 };
    trackFrame(h, { ...tr, wheels: 3, c: 0x3c3330 });
    h.add(prism(ngon(0.42, 14), 0.1, { c: 0.03 }), 0x574741, { p: [0, 0.14, 0] });
    h.add(ring(0.42, 0.034, 22, 5), C.bone, { p: [0, 0.22, 0], ao: false });
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; h.add(ball(0.034, 5, 4), C.bone, { p: [cos(a) * 0.445, 0.17, sin(a) * 0.445], s: [1, 1.3, 1], ao: false }); }
    h.sides(s => h.add(sweep([[0.34, 0.2, s * 0.2], [0.5, 0.26, s * 0.21], [0.58, 0.42, s * 0.12]], 0.045, 0.01), C.bone, { ao: false })); // tusk-like prow bones
    chain(h, [-0.46, 0.16, -0.18], [-0.46, 0.16, 0.18], 5, C.rust);
    const pods = new Kit(glow);
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; pods.light(ball(0.093, 9, 7), { p: [cos(a) * 0.285, 0.31, sin(a) * 0.285], s: [1, 1.15, 1], c: mixHex(glow, 0x5a0a34, 0.35), g: 0.95 }); pods.light(ball(0.045, 7, 5), { p: [cos(a) * 0.29, 0.385, sin(a) * 0.29], c: mixHex(glow, 0xffffff, 0.45), g: 1.3 }); }
    const ribs = side => { const k = new Kit(glow); // hinged at the rim so the cage opens like two hands
      for (let i = 0; i < 6; i++) { const a = side * (0.12 + i / 5 * (PI - 0.24)), R = 0.43;
        const q = (r, y) => [cos(a) * r, y - 0.24, sin(a) * r - side * R];
        k.add(sweep([q(R, 0.22), q(R + 0.03, 0.35), q(0.36, 0.48), q(0.2, 0.52)], 0.034, 0.017, { steps: 7, seg: 5 }), C.bone, { ao: false }); }
      return k; };
    const t = new Kit(glow);
    t.add(prism(ngon(0.15, 8), 0.1, { c: 0.03 }), C.boneDark, { p: [0, 0.42, 0] }); t.add(ring(0.12, 0.025, 10, 4), C.bone, { p: [0, 0.52, 0] }); t.light(dome(0.085, 9, 3), { p: [0, 0.51, 0], g: 1.1 });
    for (const a of [2.3, PI, -2.3]) t.add(new THREE.ConeGeometry(0.03, 0.16, 5), C.bone, { p: [cos(a) * 0.15, 0.55, sin(a) * 0.15], r: [sin(a) * 0.6, 0, -cos(a) * 0.6] });
    t.add(latheX([[0.1, 0.06], [0.28, 0.045], [0.3, 0.064], [0.35, 0.064], [0.37, 0.045], [0.54, 0.05], [0.59, 0.074], [0.59, 0.044], [0.54, 0]], 8), C.bone, { p: [0, 0.47, 0] });
    return { hull: h, turret: t, tracks: tr, muzzle: [0.6, 0.46, 0], extra: { pods: { kit: pods }, ribL: { kit: ribs(1), p: [0, 0.24, 0.43] }, ribR: { kit: ribs(-1), p: [0, 0.24, -0.43] } },
      anim(c) { const o = max(c.tele, min(1, c.hatch * 1.6)), b = sin(c.t * 2.4 + c.seed); c.x.ribL.rotation.x = o * 0.75 + b * 0.02 + 0.02; c.x.ribR.rotation.x = -c.x.ribL.rotation.x; const s = 1 + b * 0.03 + o * 0.12 * (1 + sin(c.t * 26) * 0.25); c.x.pods.scale.set(1, s, 1); } };
  },

  j(glow) { // Mite: split-backed beetle bomb between two spiked wheels
    const h = new Kit(glow), shell = 0x7c2230;
    h.add(ball(0.13, 10, 6), C.soot, { p: [0, 0.15, 0], s: [1.35, 0.75, 0.9] });
    h.sides(s => h.group([0, 0.17, 0], [s * 0.14, s * -0.1, 0], () => h.add(sheet(8, 5, (u, v) => { const a = u * PI, b = v * PI; return [-cos(b) * 0.2, sin(b) * sin(a * 0.55 + 0.05) * 0.14, s * (0.018 + sin(b) * (1 - cos(a * 0.55 + 0.05)) * 0.15)]; }, () => [0, 0, 0]), shell, { tip: 0xd24a58, ao: false }))); // wing cases
    h.light(box(0.34, 0.035, 0.034, { c: 0 }), { p: [-0.005, 0.268, 0], g: 1.7 });
    h.light(ball(0.075, 8, 6), { p: [-0.02, 0.24, 0], s: [1.2, 0.8, 0.8], g: 1.2 });
    h.sides(s => { h.add(sweep([[0.17, 0.16, s * 0.04], [0.27, 0.17, s * 0.09], [0.32, 0.14, s * 0.02]], 0.02, 0.007, { steps: 5 }), C.ironPale, { ao: false }); h.light(ball(0.024, 5, 4), { p: [0.19, 0.2, s * 0.05], g: 1.5 }); });
    h.add(sweep([[-0.16, 0.2, 0], [-0.24, 0.27, 0], [-0.29, 0.24, 0.03]], 0.014, 0.01, { steps: 4 }), 0xc2a267); h.light(ball(0.03, 5, 4), { p: [-0.29, 0.25, 0.03], c: 0xffd27a, g: 1.8 });
    const w = new Kit(glow), R = 0.13;
    w.sides(s => { w.add(cyl(R * 0.74, R * 0.74, 0.05, 10), C.iron, { p: [0, 0, s * 0.205 - 0.025], r: [PI / 2, 0, 0], ao: false });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; w.add(new THREE.ConeGeometry(0.028, 0.075, 4), 0xd6dae0, { p: [cos(a) * R * 0.9, sin(a) * R * 0.9, s * 0.205], r: [0, 0, a - PI / 2], ao: false }); } });
    return { hull: h, turret: new Kit(glow), muzzle: [0.28, 0.3, 0], extra: { wheels: { kit: w, p: [0, R, 0] } },
      anim(c) { c.x.wheels.rotation.z -= c.v * c.dt / R; c.body.position.y = abs(sin(c.dist * 11)) * 0.02; c.body.rotation.x = sin(c.dist * 9) * 0.05; const s = 1 + c.tele * 0.18 * (0.6 + 0.4 * sin(c.t * 40)); c.body.scale.setScalar(s); } };
  },

  y(glow) { // The Drowned Bell: a sunken bell hauled along on a funeral barge
    const h = new Kit(glow), tr = { L: 1.62, H: 0.3, w: 0.26, z: 0.56 }, plank = 0x574537, bronze = 0x6d6a50;
    trackFrame(h, { ...tr, wheels: 6 });
    const boat = s => [[-1.0 * s, -0.12], [-0.72 * s, -0.42], [0.5 * s, -0.46], [1.12 * s, 0], [0.5 * s, 0.46], [-0.72 * s, 0.42], [-1.0 * s, 0.12]];
    h.add(prism(boat(0.94), 0.22, { c: 0.02, tx: 1.06, tz: 1.05 }), plank, { p: [0, 0.14, 0] });
    h.add(prism(boat(1), 0.07, { c: 0.028 }), bronze, { p: [0, 0.35, 0] }); h.add(prism(boat(0.86), 0.02, { c: 0.006 }), 0x7a624a, { p: [0, 0.415, 0], ao: false });
    for (let i = 0; i < 9; i++) h.add(box(0.012, 0.006, 0.74 - abs(i - 4) * 0.05, { c: 0 }), 0x2c231d, { p: [-0.72 + i * 0.17, 0.435, 0] });
    h.sides(s => {
      h.add(box(1.5, 0.05, 0.3, { c: 0.02 }), bronze, { p: [-0.03, 0.31, s * 0.56] });
      for (let i = 0; i < 4; i++) h.light(cyl(0.035, 0.028, 0.07, 6), { p: [-0.6 + i * 0.4, 0.36, s * 0.6], g: 1.1 }); // drowned candles
      h.add(sweep([[-0.86, 0.4, s * 0.12], [-1.02, 0.62, s * 0.2], [-0.93, 0.84, s * 0.32], [-0.82, 0.86, s * 0.42]], 0.05, 0.014), bronze); // stern horns
      for (let i = 0; i < 3; i++) h.add(sweep([[-0.5 + i * 0.42, 0.42, s * 0.42], [-0.46 + i * 0.42, 0.4, s * 0.72], [-0.52 + i * 0.42, 0.15, s * 0.74], [-0.47 + i * 0.42, 0.03, s * 0.76]], 0.034, 0.012, { flat: 0.5 }), 0x2f5a44, { ao: false }); // weed
      chain(h, [0.98, 0.45, s * 0.05], [0.5, 0.45, s * 0.38], 7, C.ironPale);
    });
    h.add(sweep([[0.9, 0.4, 0], [1.16, 0.55, 0], [1.13, 0.8, 0], [0.98, 0.82, 0]], 0.06, 0.02), bronze); h.light(ball(0.06, 8, 6), { p: [0.98, 0.74, 0], g: 1.4 });
    patch(h, [-0.62, 0.438, 0.2], 0.24, 0.2, 3); patch(h, [0.62, 0.438, -0.16], 0.26, 0.18, 9); patch(h, [0.1, 0.36, 0.57], 0.28, 0.2, 14);
    const t = new Kit(glow);
    t.add(prism(ngon(0.52, 14), 0.09, { c: 0.03 }), 0x3f4a45, { p: [0, 0.42, 0] });
    t.add(latheX([[0.4, 0.13], [0.66, 0.11], [0.68, 0.14], [0.76, 0.14], [0.78, 0.11], [0.94, 0.12], [1.0, 0.16], [1.02, 0.16], [1.02, 0.1], [0.92, 0]], 11), bronze, { p: [0, 0.56, 0] }); t.light(latheX([[0.96, 0.095], [0.961, 0]], 9), { p: [0, 0.56, 0], g: 0.8 });
    t.sides(s => { t.add(sweep([[0, 0.45, s * 0.6], [0, 0.9, s * 0.68], [0, 1.36, s * 0.46], [0, 1.5, 0]], 0.062, 0.05, { seg: 6, steps: 9 }), C.ironDark, { ao: false }); t.add(cyl(0.1, 0.07, 0.12, 8), bronze, { p: [0, 0.43, s * 0.6] }); }); // gantry
    const b = new Kit(glow); // hangs from the gantry, origin at the pivot (y 1.42)
    const V1 = 0x3d8573, V2 = 0x86d0b8;
    b.add(lathe([[0.55, -0.84], [0.6, -0.86], [0.59, -0.78], [0.49, -0.66], [0.42, -0.48], [0.375, -0.28], [0.33, -0.15], [0.2, -0.05], [0, -0.02]], 22), V1, { tip: V2, ao: false });
    b.light(ring(0.6, 0.026, 26, 4), { p: [0, -0.83, 0], g: 1.25 });
    b.add(ring(0.435, 0.022, 22, 4), 0xb79a55, { p: [0, -0.5, 0], ao: false }); b.add(ring(0.355, 0.02, 20, 4), 0xb79a55, { p: [0, -0.2, 0], ao: false });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.light(prism([[0.05, -0.026], [0.05, 0.026], [-0.03, 0.026], [-0.065, 0], [-0.03, -0.026]], 0.02, { c: 0 }), { p: [cos(a) * 0.4, -0.36, sin(a) * 0.4], r: [0, -a, -PI / 2 + 0.16], s: 1.35, g: 1.1 }); // lancet windows
      const c2 = a + 0.4; b.add(sweep([[cos(c2) * 0.2, -0.05, sin(c2) * 0.2], [cos(c2) * 0.4, -0.3, sin(c2) * 0.4], [cos(c2 + 0.1) * 0.5, -0.62, sin(c2 + 0.1) * 0.5]], 0.014, 0.01, { steps: 5, seg: 4 }), 0x2f6f60, { ao: false }); }
    b.add(new THREE.TorusGeometry(0.09, 0.032, 5, 10), 0xb79a55, { p: [0, 0.03, 0] , r: [0, PI / 2, 0], ao: false }); b.add(new THREE.TorusGeometry(0.09, 0.032, 5, 10), 0xb79a55, { p: [0, 0.03, 0], ao: false });
    b.light(ball(0.12, 9, 6), { p: [0, -0.86, 0], g: 1.2 });
    return { hull: h, turret: t, tracks: tr, muzzle: [1.03, 0.52, 0], extra: { bell: { kit: b, p: [0, 1.42, 0], parent: 'turret' } },
      anim(c) { // slow drift; a hard swing during the windup
        c.x.swing = lerp(c.x.swing ?? 0, c.tele, ease(c.dt, 5)); const s = c.x.swing, k = 0.04 + c.phase * 0.02;
        c.x.bell.rotation.z = sin(c.t * 1.5) * k * (1 - s) + sin(c.t * 9) * 0.34 * s; c.x.bell.rotation.x = cos(c.t * 1.1) * k * 0.6 * (1 - s); c.body.rotation.x = sin(c.t * 0.9) * 0.012; } };
  },

  z(glow) { // The Pyre Regent: a furnace throne that burns higher as it breaks
    const h = new Kit(glow), tr = { L: 1.64, H: 0.32, w: 0.32, z: 0.6 }, black = 0x4a4046, trim = 0xa6722f, red = 0x8a2a24;
    trackFrame(h, { ...tr, wheels: 5 });
    h.add(prism([[-0.8, -0.44], [0.6, -0.44], [0.86, -0.26], [0.86, 0.26], [0.6, 0.44], [-0.8, 0.44]], 0.32, { c: 0.045, tx: 0.94, tz: 0.92 }), black, { p: [0, 0.14, 0] });
    h.sides(s => {
      h.add(prism([[-0.84, -0.17], [0.7, -0.17], [0.86, -0.04], [0.86, 0.17], [-0.84, 0.17]], 0.06, { c: 0.025 }), red, { p: [0, 0.33, s * 0.6], ao: false });
      h.add(box(1.4, 0.02, 0.05, { c: 0.008 }), trim, { p: [-0.04, 0.388, s * 0.68], ao: false });
      for (let i = 0; i < 5; i++) h.light(box(0.11, 0.015, 0.045, { c: 0 }), { p: [-0.6 + i * 0.28, 0.391, s * 0.54], r: [0, s * 0.5, 0], g: 1.1 }); // fire showing through the fenders
      h.add(prism(ngon(0.13, 6), 0.2, { c: 0.02, tx: 1.35, tz: 1.35 }), trim, { p: [-0.7, 0.38, s * 0.54] }); h.light(cyl(0.13, 0.13, 0.02, 8), { p: [-0.7, 0.57, s * 0.54] }); // braziers
      h.add(new THREE.ConeGeometry(0.05, 0.3, 5), trim, { p: [0.92, 0.3, s * 0.2], r: [0, 0, -PI / 2 + 0.2] }); h.add(new THREE.ConeGeometry(0.04, 0.24, 5), trim, { p: [0.92, 0.26, s * 0.36], r: [0, 0, -PI / 2 + 0.1] });
    });
    for (let i = -2; i <= 2; i++) h.light(box(0.012, 0.18, 0.055, { c: 0 }), { p: [0.845, 0.19, i * 0.095], g: 1.3 }); // furnace grate
    h.group([-0.74, 0.42, 0], [0, 0, 0.16], () => { // throne back: pointed panels, tallest in the middle
      for (let i = -2; i <= 2; i++) { const H = 0.82 - abs(i) * 0.17; h.add(box(0.1, H, 0.15, { c: 0.02 }), i % 2 ? red : black, { p: [0, 0, i * 0.155], ao: false }); h.add(new THREE.ConeGeometry(0.1, 0.24, 4), trim, { p: [0, H + 0.11, i * 0.155], r: [0, PI / 4, 0] }); h.light(box(0.02, H * 0.5, 0.045, { c: 0 }), { p: [0.055, H * 0.25, i * 0.155], g: 1.2 }); }
    });
    h.sides(s => { patch(h, [0.32, 0.392, s * 0.56], 0.26, 0.2, 6 + s); chain(h, [0.8, 0.28, s * 0.78], [0.1, 0.28, s * 0.79], 10, C.rust); });
    const t = new Kit(glow);
    t.add(prism(ngon(0.47, 12), 0.1, { c: 0.03 }), trim, { p: [0, 0.45, 0] });
    t.add(lathe([[0.42, 0.54], [0.5, 0.64], [0.5, 0.8], [0.4, 0.92], [0.33, 0.95], [0.3, 0.9], [0.27, 0.84], [0, 0.84]], 16), black, { ao: false });
    t.light(cyl(0.29, 0.29, 0.02, 14), { p: [0, 0.86, 0], g: 1.3, c: 0xff8a30 });
    t.add(ring(0.4, 0.042, 20, 5), trim, { p: [0, 0.93, 0], ao: false });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8, H = 0.36; // the crown of chimneys
      t.group([cos(a) * 0.41, 0.9, sin(a) * 0.41], [sin(a) * 0.2, 0, -cos(a) * 0.2], () => { t.add(cyl(0.062, 0.05, H, 7), black, { ao: false, tip: 0x7a5a48 }); t.add(ring(0.062, 0.018, 8, 4), trim, { p: [0, H, 0], ao: false }); t.light(cyl(0.05, 0.05, 0.014, 7), { p: [0, H - 0.002, 0], g: 1.3 }); }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; t.light(prism([[0.08, -0.042], [0.08, 0.042], [-0.04, 0.042], [-0.1, 0], [-0.04, -0.042]], 0.02, { c: 0 }), { p: [cos(a) * 0.49, 0.71, sin(a) * 0.49], r: [0, -a, -PI / 2], g: 1.2 }); }
    t.sides(s => { t.add(latheX([[0.34, 0.12], [0.6, 0.105], [0.62, 0.13], [0.7, 0.13], [0.72, 0.1], [0.96, 0.1], [1.02, 0.145], [1.06, 0.145], [1.06, 0.09], [0.96, 0]], 10), 0x5a4c4c, { p: [0, 0.66, s * 0.14], ao: false }); t.add(latheX([[0.62, 0.135], [0.7, 0.135]], 10), trim, { p: [0, 0.66, s * 0.14] }); t.light(latheX([[1.0, 0.09], [1.001, 0]], 8), { p: [0, 0.66, s * 0.14], g: 1.1 }); });
    const f0 = new Kit(glow), f1 = new Kit(glow), f2 = new Kit(glow);
    flame(f0, 0, 0, 0, 0.5, 0.17); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; flame(f0, cos(a) * 0.15, 0, sin(a) * 0.15, 0.3 + hash(i) * 0.12, 0.1, 0xffb050); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8, r = 0.41 + 0.36 * sin(0.2); flame(f1, cos(a) * r, 0, sin(a) * r, i % 2 ? 0.3 : 0.2, 0.075, 0xffc060); }
    f2.sides(s => { flame(f2, -0.7, 0, s * 0.54, 0.45, 0.13); flame(f2, -0.64, 0, s * 0.6, 0.28, 0.08, 0xffb050); flame(f2, -0.76, 0, s * 0.49, 0.3, 0.08, 0xffb050); });
    return { hull: h, turret: t, tracks: tr, muzzle: [1.08, 0.6, 0], extra: { core: { kit: f0, p: [0, 0.85, 0], parent: 'turret', noShadow: true }, crown: { kit: f1, p: [0, 1.24, 0], parent: 'turret', noShadow: true }, pyres: { kit: f2, p: [0, 0.57, 0], noShadow: true } },
      anim(c) { // phase 0: core only, 1: the crown lights, 2: everything roars
        const f = c.x.level = lerp(c.x.level ?? c.phase, c.phase, ease(c.dt, 2.5)), T = c.t, fl = (a, b) => 1 + sin(T * a) * 0.12 + sin(T * b + 1) * 0.1, boost = 1 + c.tele * 0.35;
        c.x.core.scale.set(1 + f * 0.12, (0.75 + f * 0.4) * fl(17, 29) * boost, 1 + f * 0.12); c.x.core.rotation.y = T * 1.7;
        c.x.crown.visible = f > 0.05; c.x.crown.scale.set(1, clamp(f, 0.01, 1.35) * fl(21, 33) * boost, 1); const p = clamp(f - 0.6, 0.001, 1.4); c.x.pyres.visible = p > 0.02; c.x.pyres.scale.set(1, p * fl(19, 31), 1); } };
  },
};

// ---------------------------------------------------------------- blueprint cache
const blueprints = new Map();
function blueprint(k, slot = 0, cls = 0, faction = 'trench') {
  const boss = !!FOES[k]?.boss, key = k === 'p' ? 'p' + slot + cls : boss ? k : k + faction; let b = blueprints.get(key); if (b) return b;
  const lv = LIVERY[slot] || LIVERY[0], biome = BIOMES.find(b => b.key === faction) || BIOMES[0];
  const make = k === 'p' ? DESIGNS.p : (boss ? BOSSES[k] : ARMIES[faction]?.[k] || ARMIES[FOES[k]?.home]?.[k]) || DESIGNS[k] || DESIGNS[boss ? 'z' : 'a'];
  const d = k === 'p' ? make(lv.glow, lv.main, cls) : make(FOES[k].glow, biome);
  b = { ...d, hull: d.hull.build(), turret: d.turret.d.position.length ? d.turret.build() : null, extra: {} };
  for (const n in d.extra || {}) b.extra[n] = { ...d.extra[n], geo: d.extra[n].kit.build(), kit: null };
  blueprints.set(key, b); return b;
}
const classOf = cls => DESIGNS && cls >= 0 && cls < 4 ? cls | 0 : 0;
const known = k => k === 'p' || FOES[k] ? k : 'b';
function slotOf(livery) { // accepts a slot number or one of the LIVERY entries
  if (typeof livery === 'number') return ((livery % 4) + 4) % 4; if (!livery) return 0;
  const i = LIVERY.indexOf(livery); return i >= 0 ? i : max(0, LIVERY.findIndex(l => l.main === livery.main));
}

let seeds = 0;
export function makeTank(k, { livery, cls = 0, faction } = {}) {
  k = known(k); const bp = blueprint(k, slotOf(livery), classOf(cls), faction), foe = FOES[k], boss = !!foe?.boss;
  const root = new THREE.Group(), body = new THREE.Group(), turret = new THREE.Group(), inner = new THREE.Group(), muzzle = new THREE.Object3D();
  const mats = [borrow('iron')], meshes = []; let cloth = null;
  const mesh = (geo, parent, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.renderOrder = HULL; m.receiveShadow = shadow && mat !== cloth; parent.add(m); meshes.push(m); return m; };
  root.add(body); body.add(turret); turret.add(inner); inner.add(muzzle); muzzle.position.set(...bp.muzzle);
  mesh(bp.hull, body, mats[0]); if (bp.turret) mesh(bp.turret, inner, mats[0]);
  const x = {};
  for (const n in bp.extra) { const e = bp.extra[n]; if (e.cloth && !cloth) mats.push(cloth = borrow('cloth')); x[n] = mesh(e.geo, e.parent === 'turret' ? inner : body, e.cloth ? cloth : mats[0], !e.noShadow); if (e.p) x[n].position.set(...e.p); }
  let links = null, offL = 0, offR = 0;
  if (bp.tracks) {
    const m = borrow('iron'); mats.push(m); links = new THREE.InstancedMesh(linkGeometry(), m, linkCount(bp.tracks) * 2);
    links.frustumCulled = false; links.castShadow = false; links.receiveShadow = true; links.instanceMatrix.setUsage(THREE.DynamicDrawUsage); placeLinks(links, bp.tracks, 0, 0); body.add(links); meshes.push(links);
  }
  if (links) links.renderOrder = HULL;
  const line = borrowLine(), edges = !foe ? [] : meshes.filter(m => m.castShadow && !m.isInstancedMesh).map(m => lineFor(m, line)), army = ARMY[faction] || ARMY.trench;
  for (const m of mats) { const c = m.userData.uRimC.value; if (foe) { c.set(foe.glow).multiplyScalar(0.3); c.r += 0.3; c.g += 0.26; c.b += 0.2; m.userData.uRim.value = boss ? 1 : 1.5; paintArmy(m, army, boss); } else { c.setRGB(0.26, 0.2, 0.13); m.userData.uRim.value = 0.8; } }
  const ctx = { hatch: 0, x, body, inner, seed: (seeds++ * 1.7) % 9, t: 0, dt: 0, v: 0, dist: 0, accel: 0, tele: 0, phase: 0, plate: 3, armor: 0, on: 0, under: 0 };
  let flash = 0, cloak = 0, kick = 0, lastA = null, lastCd = 0, lastOut = 0, dead = false;
  const setCloak = v => {
    v = clamp(v || 0, 0, 1); if (v === cloak) return; cloak = v;
    const on = v > 0.004, gone = v > 0.985;
    for (const m of mats) m.userData.uCloak.value = on ? v : 0; if (cloth) cloth.opacity = 0.72 * (1 - v);
    line.uniforms.uW.value = LINE_W * max(0, 1 - v * 3); for (const m of edges) m.visible = v < 0.33; // what fades has no outline: the hidden stay hidden
    for (const m of meshes) { m.visible = !gone; if (m.isMesh && !m.isInstancedMesh) m.castShadow = v < 0.35; }
  };
  return {
    root, turret, muzzle, k, cls: classOf(cls), slot: slotOf(livery), body, inner, meshes, mat: mats[0], parts: x, // the second half is for js/gear.js
    update(tank, dt, t) {
      dt = min(dt || 0, 0.1); const a = tank.a || 0, vx = tank.vx || 0, vy = tank.vy || 0;
      ctx.t = t || 0; ctx.dt = dt; ctx.phase = tank.phase || 0; ctx.plate = tank.plate ?? 3; ctx.armor = tank.armor || 0; ctx.st = tank.st | 0; ctx.on = lerp(ctx.on, tank.act > 0 ? 1 : 0, ease(dt, 12)); ctx.under = clamp(tank.under || 0, 0, 1);
      const v = vx * cos(a) + vy * sin(a); ctx.accel = lerp(ctx.accel, dt ? (v - ctx.v) / dt : 0, ease(dt, 10)); ctx.v = v; ctx.dist += v * dt;
      let da = lastA == null ? 0 : a - lastA; lastA = a; da = atan2(sin(da), cos(da));
      if (links) { const turn = da * bp.tracks.z, go = v * dt; if (abs(go) + abs(turn) > 1e-5) { offL += go + turn; offR += go - turn; placeLinks(links, bp.tracks, offL, offR); } }
      ctx.tele = lerp(ctx.tele, tank.st ? 1 : 0, ease(dt, tank.st ? 14 : 7));
      if ((tank.cd || 0) > lastCd + 0.05 && (tank.shellsOut || 0) > lastOut) kick = 1; lastCd = tank.cd || 0; lastOut = tank.shellsOut || 0;
      kick *= Math.exp(-dt * 11); inner.position.x = -kick * (bp.recoil || 0.06) * (boss ? 1.8 : 1);
      ctx.hatch = max(0, ctx.hatch - dt * 1.5); if (bp.anim) bp.anim(ctx);
      flash = max(0, flash - dt * 5);
      const breathe = 1 + sin(ctx.t * 2.6 + ctx.seed) * 0.1, g = GLOW * (foe && !boss ? 1.3 : 1) * breathe * (1 + ctx.phase * 0.22) + ctx.tele * (1.7 + sin(ctx.t * 24) * 0.9);
      for (const m of mats) { m.userData.uGlow.value = g; m.emissive.setRGB(flash * 1.6, flash * 1.45, flash * 1.25); }
      setCloak(tank.cloak);
    },
    setCloak, flash() { flash = 1; }, hatch() { ctx.hatch = 1; }, kick() { kick = 1; },
    dispose() { if (dead) return; dead = true; setCloak(0); root.removeFromParent(); for (const m of mats) pools[m === cloth ? 'cloth' : 'iron'].push(m); returnLine(line); if (links) links.dispose(); },
  };
}

// ---------------------------------------------------------------- shells
const shellCache = new Map();
function trailMaterial() { // additive, fades along the vertex colour toward the tail
  return new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
}
let trailMat = null, coreMat = null;
// w: index in GUNS (7 and 8 fly no shell: fx.js draws their fire and bombs); 'a' = a piece of a broken Splitbell.
// Whose is it: a crew's shell is worked metal, pale, with bands and a long clean tail in the livery. A foe's is always the same black, barbed ball of coal with a short, sooty red tail.
const FOE_TAIL = 0xff2a12;
const SHELLS = {
  1: (k, white) => { // Nail: a long square coffin nail, head and all, with a burning point
    k.add(prism(ngon(0.085, 4, PI / 4), 0.04, { c: 0.01 }), 0xd8cfbe, { p: [-0.34, 0, 0], r: [0, 0, -PI / 2], ao: false }); k.add(latheX([[-0.32, 0.036], [0.16, 0.03], [0.17, 0]], 4), 0xc9beab, { ao: false }); k.light(latheX([[0.12, 0.034], [0.18, 0.04], [0.4, 0]], 4), { c: white, g: 1.7 }); k.light(ring(0.05, 0.016, 8, 3), { p: [-0.22, 0, 0], r: [0, 0, PI / 2], g: 1.5 }); return [1.0, 0.045, 14]; },
  2: (k, white) => { k.light(new THREE.IcosahedronGeometry(0.066, 0), { c: white, g: 1.5 }); k.add(new THREE.IcosahedronGeometry(0.05, 0), 0x6b5a48, { p: [-0.045, 0.02, 0.03], ao: false }); k.light(ring(0.08, 0.013, 7, 3), { r: [0.4, 0, PI / 2], g: 1.3 }); return [0.2, 0.05, 16]; }, // Scatter: hot scrap
  3: k => { // Skipper: a fat copper ball with a groove, tumbling end over end
    k.add(ball(0.155, 10, 8), 0xc87a3c, { ao: false }); k.light(ring(0.158, 0.026, 14, 4), { r: [PI / 2, 0, 0], g: 1.5 }); k.add(ring(0.156, 0.014, 14, 4), 0x5a3218, { r: [PI / 2, 0, PI / 2], ao: false }); k.light(ball(0.045, 6, 4), { p: [0, 0, 0.14], g: 1.6 }); k.light(ball(0.045, 6, 4), { p: [0, 0, -0.14], g: 1.6 }); return [0.26, 0.12, 0]; },
  4: k => { // Censer: a pierced iron pot of coals trailing its three chains
    k.light(ball(0.155, 10, 8), { c: 0xff7a30, g: 1.3 }); for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(0.17, 0.022, 4, 14), C.ironDark, { r: [0, i * PI / 3, 0], ao: false }); k.add(ring(0.172, 0.026, 14, 4), C.brass, { ao: false }); k.light(ring(0.13, 0.016, 12, 4), { p: [0, 0.12, 0], g: 1.5 }); k.add(cyl(0.05, 0.02, 0.07, 6), C.brass, { p: [0, 0.15, 0], ao: false });
    for (const z of [-0.09, 0, 0.09]) k.add(sweep([[-0.14, 0.05, z * 0.6], [-0.27, 0.07, z], [-0.4, 0.03, z * 1.5]], 0.014, 0.012, { seg: 4, steps: 4 }), C.brass, { ao: false }); return [0.3, 0.13, 0]; },
  5: (k, white) => { // Twin Psalm: a slim pewter organ pipe, slit and all
    k.add(latheX([[-0.2, 0], [-0.2, 0.05], [0.07, 0.05], [0.17, 0.018], [0.18, 0]], 8), 0xb4bcc4, { ao: false }); k.light(box(0.07, 0.012, 0.05, { c: 0 }), { p: [0.03, 0.045, 0], c: white, g: 1.5 }); k.light(ring(0.055, 0.017, 9, 4), { p: [-0.1, 0, 0], r: [0, 0, PI / 2], g: 1.6 }); k.light(ring(0.055, 0.017, 9, 4), { p: [-0.18, 0, 0], r: [0, 0, PI / 2], g: 1.6 }); return [0.62, 0.05, 3]; },
  6: (k, white) => { // Long Vigil: one thin bolt, all light
    k.light(latheX([[-0.5, 0], [-0.3, 0.022], [0.3, 0.036], [0.36, 0.05], [0.6, 0]], 6), { c: white, g: 1.8 }); for (const x of [-0.1, 0.14]) k.light(ring(0.06, 0.012, 8, 3), { p: [x, 0, 0], r: [0, 0, PI / 2], g: 1.6 }); return [1.5, 0.04, 9]; },
  9: k => { // Splitbell: a green bell flying mouth first, three hot cracks down its side
    k.add(latheX([[-0.17, 0], [-0.17, 0.07], [-0.08, 0.1], [0.06, 0.12], [0.15, 0.185], [0.17, 0.185], [0.13, 0.1], [0.12, 0]], 12), 0x6b9a7e, { ao: false }); k.add(ring(0.045, 0.016, 8, 4), 0x6b9a7e, { p: [-0.2, 0, 0], r: [PI / 2, 0, 0], ao: false });
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + PI / 2; k.light(sweep([[-0.15, sin(a) * 0.09, cos(a) * 0.09], [-0.04, sin(a + 0.14) * 0.118, cos(a + 0.14) * 0.118], [0.05, sin(a - 0.08) * 0.13, cos(a - 0.08) * 0.13], [0.16, sin(a) * 0.19, cos(a) * 0.19]], 0.017, 0.02, { seg: 4, steps: 5 }), { c: 0xffb060, g: 1.5 }); } k.light(ring(0.185, 0.016, 14, 4), { p: [0.165, 0, 0], r: [0, 0, PI / 2], g: 1.4 }); k.light(ball(0.055, 6, 5), { p: [0.15, 0, 0], g: 1.4 }); return [0.34, 0.13, 2.4]; },
  a: k => { k.add(prism([[-0.12, -0.05], [0.02, -0.075], [0.14, -0.12], [0.13, 0.1], [-0.02, 0.06], [-0.11, 0.07]], 0.05, { c: 0.012 }), 0x6b9a7e, { p: [0, -0.025, 0], ao: false }); k.light(sweep([[-0.12, 0.01, 0.07], [-0.02, 0.01, 0.065], [0.13, 0.01, 0.1]], 0.02, 0.02, { seg: 4, steps: 3 }), { c: 0xffb060, g: 1.6 }); k.light(sweep([[-0.12, 0.01, -0.05], [0.02, 0.01, -0.075], [0.14, 0.01, -0.12]], 0.018, 0.018, { seg: 4, steps: 3 }), { g: 1.5 }); return [0.3, 0.07, 15]; }, // a third of it
  10: k => { // Gaff: shaft, barbs, and an eye for the chain
    k.add(latheX([[-0.38, 0], [-0.38, 0.026], [0.2, 0.026], [0.2, 0]], 6), 0x8a5a30, { ao: false }); k.add(prism([[0.44, 0], [0.16, -0.16], [0.21, -0.04], [0.1, 0], [0.21, 0.04], [0.16, 0.16]], 0.05, { c: 0.012 }), 0xd0cabb, { p: [0, -0.025, 0], ao: false }); k.add(prism([[0.12, 0], [-0.02, -0.09], [0.02, 0], [-0.02, 0.09]], 0.04, { c: 0.01 }), 0xb9b4a6, { p: [0, -0.02, 0], ao: false });
    k.add(ring(0.05, 0.016, 9, 4), C.ironPale, { p: [-0.42, 0, 0], ao: false }); for (const x of [-0.14, -0.24]) k.light(ring(0.034, 0.017, 8, 4), { p: [x, 0, 0], r: [0, 0, PI / 2], g: 1.5 }); return [0.3, 0.03, 0]; },
  11: k => (k.group([0, 0.02, 0], [0, 0, -0.72], () => { // Swarm of Wicks: a small lit candle, leaning into its flight
    k.add(cyl(0.062, 0.054, 0.24, 8), 0xf0e4c0, { p: [0, -0.14, 0], ao: false, g: 0.3 }); k.add(ball(0.024, 4, 3), 0xf0e4c0, { p: [0.055, 0, 0.02], ao: false }); k.light(ring(0.064, 0.016, 9, 4), { p: [0, -0.1, 0], g: 1.5 }); k.add(cyl(0.085, 0.07, 0.022, 8), C.brass, { p: [0, -0.16, 0], ao: false }); k.light(ball(0.034, 6, 5), { p: [0, 0.14, 0], c: 0xfff0c0, g: 1.7, s: [1, 1.7, 1] }); }), [0.16, 0.03, 0]),
  12: k => { // Gutter Blade: a round saw lying flat, its rim hot
    const n = 12, pts = Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI, r = i % 2 ? 0.15 : 0.2; return [cos(a + (i % 2 ? 0 : 0.1)) * r, sin(a + (i % 2 ? 0 : 0.1)) * r]; }); k.add(prism(pts, 0.022, { c: 0 }), 0xc3c6cb, { p: [0, -0.011, 0], ao: false }); k.light(ring(0.135, 0.016, 16, 4), { p: [0, 0.012, 0], g: 1.7 }); k.add(cyl(0.05, 0.05, 0.05, 6), 0x4a3c30, { p: [0, -0.02, 0], ao: false }); return [0.34, 0.06, 0]; },
  13: (k, white) => { // Shackle: half a cannonball with the eye of its chain
    k.add(ball(0.12, 10, 8), 0x6d675f, { ao: false }); k.light(ring(0.122, 0.018, 12, 4), { r: [0, 0, PI / 2], g: 1.6 }); k.add(ring(0.055, 0.02, 9, 4), 0xa39a88, { p: [0, 0.12, 0], ao: false }); k.light(ball(0.04, 6, 4), { p: [0.1, 0, 0], c: white, g: 1.5 }); return [0.3, 0.08, 5]; },
  14: (k, white) => { // Slow Winch: a bolt as long as a fence post, square head, three vanes
    k.add(latheX([[-0.42, 0], [-0.42, 0.034], [0.2, 0.034], [0.2, 0]], 6), 0x7c5430, { ao: false }); k.add(latheX([[0.18, 0.03], [0.22, 0.085], [0.3, 0.07], [0.46, 0]], 4), 0xc9c2b2, { ao: false }); k.light(ring(0.06, 0.02, 8, 4), { p: [0.16, 0, 0], r: [0, 0, PI / 2], c: white, g: 1.6 }); k.light(ring(0.05, 0.014, 8, 3), { p: [-0.12, 0, 0], r: [0, 0, PI / 2], g: 1.5 });
    for (let i = 0; i < 3; i++) k.add(prism([[-0.42, 0.03], [-0.2, 0.03], [-0.44, 0.15]], 0.014, { c: 0 }), 0xe0d6c0, { r: [i * TAU / 3, 0, 0], ao: false }); return [0.6, 0.05, 6]; },
  15: (k, white) => { // Revenant: a bent, bone-pale crescent with a cold eye
    const p = [[0.16, -0.16], [0.2, 0], [0.16, 0.16], [0.02, 0.24], [0.08, 0.1], [0.09, 0], [0.08, -0.1], [0.02, -0.24]]; k.add(prism(p, 0.05, { c: 0.012 }), 0xe6ddc6, { p: [-0.08, -0.025, 0], ao: false }); k.light(sweep([[-0.05, 0.03, -0.19], [0.06, 0.03, -0.09], [0.07, 0.03, 0.09], [-0.05, 0.03, 0.19]], 0.018, 0.018, { seg: 4, steps: 6 }), { g: 1.7 }); k.light(ball(0.045, 6, 5), { p: [0.05, 0.03, 0], c: white, g: 1.7 }); return [0.36, 0.1, 0]; },
  16: (k, white) => { k.add(prism([[-0.16, -0.11], [0.08, -0.13], [0.17, 0.02], [0.05, 0.13], [-0.15, 0.09]], 0.018, { c: 0 }), 0xcfe6ea, { p: [0, -0.009, 0], ao: false, g: 0.35 }); k.light(sweep([[-0.16, 0.01, -0.11], [0.08, 0.01, -0.13], [0.17, 0.01, 0.02], [0.05, 0.01, 0.13]], 0.012, 0.012, { seg: 3, steps: 6 }), { c: white, g: 1.7 }); k.light(sweep([[-0.1, 0.012, 0.06], [0.1, 0.012, -0.07]], 0.01, 0.01, { seg: 3, steps: 2 }), { g: 1.5 }); return [0.24, 0.05, 11]; }, // Broken Window: a pane
  b: (k, white) => { k.add(prism([[-0.13, -0.03], [0.17, 0], [-0.1, 0.05]], 0.016, { c: 0 }), 0xcfe6ea, { p: [0, -0.008, 0], ao: false, g: 0.35 }); k.light(sweep([[-0.13, 0.01, -0.03], [0.17, 0.01, 0]], 0.013, 0.008, { seg: 3, steps: 2 }), { c: white, g: 1.7 }); return [0.2, 0.03, 15]; }, // and a sliver of it
  17: k => { // Clockwork Hound: runs on the floor, so it hangs below the height of shells
    k.add(box(0.3, 0.12, 0.13, { c: 0.02 }), 0x8a7a5c, { p: [0, -0.2, 0], ao: false }); k.add(latheX([[0, 0.055], [0.1, 0.06], [0.19, 0.03], [0.2, 0]], 6), 0xa39272, { p: [0.14, -0.13, 0], ao: false }); for (const z of [-0.035, 0.035]) { k.add(new THREE.ConeGeometry(0.022, 0.07, 4), 0x6a5c44, { p: [0.17, -0.06, z], ao: false }); k.light(ball(0.016, 5, 4), { p: [0.27, -0.11, z * 0.9], c: 0xffb060, g: 1.8 }); }
    for (const x of [-0.11, 0.11]) for (const z of [-0.06, 0.06]) k.add(cyl(0.018, 0.012, 0.18, 4), 0x4a4034, { p: [x, -0.42, z], r: [0, 0, z * x > 0 ? 0.35 : -0.35], ao: false }); k.add(cyl(0.01, 0.01, 0.1, 4), 0xc9a24a, { p: [-0.02, -0.14, 0], ao: false }); k.light(ring(0.045, 0.012, 9, 4), { p: [-0.02, -0.02, 0], r: [PI / 2, 0, 0], g: 1.5 }); k.add(sweep([[-0.14, -0.18, 0], [-0.24, -0.1, 0], [-0.27, -0.02, 0]], 0.012, 0.006, { seg: 4, steps: 4 }), 0x6a5c44, { ao: false }); return [0.02, 0.01, 0]; },
  18: k => { // Iron Hive: a bee the length of a thumb
    k.add(ball(0.042, 7, 5), 0x3a3026, { s: [1.5, 1, 1], ao: false }); k.light(ring(0.042, 0.012, 8, 3), { p: [-0.015, 0, 0], r: [0, 0, PI / 2], c: 0xffc04a, g: 1.6 }); k.light(new THREE.ConeGeometry(0.014, 0.06, 4), { p: [-0.085, 0, 0], r: [0, 0, PI / 2], g: 1.5 }); for (const z of [-1, 1]) k.add(prism([[-0.03, 0.01], [0.03, 0.01], [-0.01, 0.12]], 0.006, { c: 0 }), 0xd8e2e6, { p: [0.01, 0.035, 0], r: [z * PI / 2, 0, 0], ao: false, g: 0.4 }); return [0.14, 0.02, 0]; },
};
function shellParts(k, w = 0) {
  const key = k + w; if (shellCache.has(key)) return shellCache.get(key);
  const player = k[0] === 'p', foe = FOES[k], fast = !!foe && foe.shellSpeed >= 9, big = !!foe?.boss;
  const glow = player ? LIVERY[+k[1] || 0].glow : k === 'f' ? 0x9fd0ff : k === 'a' ? 0xffd98a : foe?.glow ?? 0xffa040, white = mixHex(glow, 0xffffff, 0.72), core = new Kit(glow);
  let L = 0.46, R = 0.115, spin = 5;
  if (SHELLS[w]) [L, R, spin] = SHELLS[w](core, white);
  else if (player) { // iron-jacketed slug with fins and a burning nose
    core.add(latheX([[-0.14, 0.04], [-0.13, 0.07], [0.02, 0.078], [0.03, 0.05]], 9), 0xd2c8b6, { ao: false }); core.light(latheX([[0.02, 0.074], [0.09, 0.06], [0.16, 0]], 9), { c: white, g: 1.5 });
    core.light(latheX([[-0.07, 0.074], [-0.06, 0.086], [-0.03, 0.086], [-0.02, 0.076]], 9), { g: 1.5 });
    for (let i = 0; i < 4; i++) core.add(prism([[-0.18, 0.05], [-0.07, 0.05], [-0.1, 0.12], [-0.2, 0.12]], 0.014, { c: 0 }), 0xa39a86, { r: [i * PI / 2 + PI / 4, 0, 0], ao: false }); L = 0.4; spin = 7;
  } else if (fast) { // a black dart, red-hot at both ends
    core.add(latheX([[-0.24, 0.03], [-0.06, 0.066], [0.1, 0.05], [0.12, 0]], 6), 0x1c1614, { ao: false }); core.light(latheX([[0.06, 0.056], [0.14, 0.044], [0.32, 0]], 6), { c: white, g: 1.7 }); for (let i = 0; i < 4; i++) core.add(prism([[-0.28, 0.03], [-0.1, 0.05], [-0.26, 0.13]], 0.016, { c: 0 }), 0x1c1614, { r: [i * PI / 2, 0, 0], ao: false }); core.light(ring(0.07, 0.016, 8, 4), { p: [-0.05, 0, 0], r: [0, 0, PI / 2], c: FOE_TAIL, g: 1.5 }); L = 0.8; R = 0.06; spin = 16; }
  else { const r = big ? 0.125 : 0.105; // a coal in a black cage of barbs
    core.light(ball(r, 10, 7), { c: mixHex(mixHex(glow, 0xffb060, 0.5), FOE_TAIL, 0.45), g: 1.5 }); for (const q of [[0, 0, PI / 2], [PI / 2, 0, 0], [0, 0, 0]]) core.add(ring(r * 1.1, 0.021, 12, 4), 0x1c1614, { r: q, ao: false });
    for (let i = 0; i < 6; i++) { const q = i < 4 ? [cos(i * PI / 2 + PI / 4), 0, sin(i * PI / 2 + PI / 4)] : [0, i === 4 ? 1 : -1, 0]; core.add(new THREE.ConeGeometry(0.034, 0.1, 4), 0x1c1614, { p: q.map(v => v * (r + 0.05)), r: i < 4 ? [q[2] * PI / 2, 0, -q[0] * PI / 2] : [i === 4 ? 0 : PI, 0, 0], ao: false }); } L = 0.4; }
  const tail = new THREE.ConeGeometry(R, L, 8, 4, true).rotateZ(PI / 2).translate(-L / 2, 0, 0), n = tail.attributes.position.count, col = new Float32Array(n * 3), c = lin(player ? glow : mixHex(glow, FOE_TAIL, 0.7));
  for (let i = 0; i < n; i++) { const f = clamp(1 + tail.attributes.position.getX(i) / L, 0, 1) ** 1.6 * 0.95; col[i * 3] = c.r * f; col[i * 3 + 1] = c.g * f; col[i * 3 + 2] = c.b * f; }
  tail.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const out = { core: core.build(), tail, spin }; shellCache.set(key, out); return out;
}
// k is a foe letter, 'p', or 'p0'..'p3' for a livery-tinted player shell. piece: a fragment of a broken Splitbell or a sliver of the Broken Window.
export function makeShell(k = 'p', w = 0, piece = false) {
  w = SHELLS[w] ? w : 0; const S = shellParts(k[0] === 'p' || FOES[k] ? k : 'b', piece && w === 9 ? 'a' : piece && w === 16 ? 'b' : w), root = new THREE.Group(), core = new THREE.Mesh(S.core, coreMat ||= ironMaterial()), tail = new THREE.Mesh(S.tail, trailMat ||= trailMaterial());
  let age = 0; root.add(core, tail);
  return { root, update(shell, dt) { age += dt || 0; if (shell && (shell.vx || shell.vy)) root.rotation.y = -atan2(shell.vy, shell.vx); const f = 1 + sin(age * 38) * 0.1; tail.scale.set(min(1, age * 9 + 0.15) * f, f, f); if (w === 3) core.rotation.z = -age * 11; else if (w === 4) { core.rotation.x = sin(age * 9) * 0.35; core.scale.setScalar(1 + sin(age * 11) * 0.06); } else if (w === 11) core.rotation.x = sin(age * 7) * 0.16; else if (w === 12) core.rotation.y = -age * 26; else if (w === 15) core.rotation.y = -age * 13; else if (w === 17) { core.position.y = abs(sin(age * 17)) * 0.05; core.rotation.z = sin(age * 17) * 0.13; } else if (w === 18) { core.position.y = 0.1 + sin(age * 31) * 0.03; core.rotation.x = sin(age * 47) * 0.4; } else core.rotation.x = age * S.spin; }, dispose() { root.removeFromParent(); } };
}
/** A bomb of the Grave Mortar or a Howitzer, nose along +X: one geometry, drawn instanced by fx.js. */
export function bombGeometry() {
  const k = new Kit(0xff7a30); k.add(latheX([[-0.12, 0.05], [-0.06, 0.15], [0.05, 0.17], [0.15, 0.11], [0.2, 0.04], [0.22, 0]], 10), 0x8a8478, { ao: false }); k.light(latheX([[-0.02, 0.166], [0, 0.184], [0.04, 0.184], [0.06, 0.168]], 10), { c: 0xffffff, g: 1.2 });
  for (let i = 0; i < 4; i++) k.add(prism([[-0.3, 0.04], [-0.08, 0.04], [-0.14, 0.17], [-0.34, 0.17]], 0.02, { c: 0 }), 0x8a8478, { r: [i * PI / 2 + PI / 4, 0, 0], ao: false }); k.light(ball(0.05, 6, 4), { p: [-0.2, 0, 0], g: 1.6 }); return k.build();
}

// ---------------------------------------------------------------- mines
let minePieces = null, potPiece = null;
/** The Dripper's charge: a flat black blob of tar with a short wick in it. Harmless to crews, so it carries none of a mine's red. */
function makePot() {
  if (!potPiece) { const k = new Kit(0xffa040); k.add(lathe([[0, 0.12], [0.07, 0.11], [0.12, 0.06], [0.17, 0.02], [0.2, 0]], 9), 0x0c0a09, { ao: false }); for (let i = 0; i < 5; i++) k.add(dome(0.05, 6, 2), 0x0c0a09, { p: [cos(i * 1.3) * 0.2, 0, sin(i * 1.3) * 0.2], s: [1.3, 0.5, 1], ao: false }); k.add(ring(0.085, 0.014, 10, 4), C.rust, { p: [0, 0.1, 0], ao: false }); k.add(cyl(0.013, 0.01, 0.09, 4), 0xb0986a, { p: [0, 0.1, 0], r: [0, 0, 0.4], ao: false }); k.light(ball(0.028, 5, 4), { p: [-0.045, 0.2, 0], g: 1.5 }); potPiece = k.build(); }
  const root = new THREE.Group(), m = new THREE.Mesh(potPiece, coreMat ||= ironMaterial()); m.castShadow = true; root.add(m);
  return { root, update(mine) { root.scale.setScalar(min(1, 0.4 + (mine?.t ?? 1) * 4)); }, dispose() { root.removeFromParent(); } };
}
export function makeMine(small = false) {
  if (small) return makePot();
  if (!minePieces) {
    const k = new Kit(0xffb347), glass = new Kit(0xffb347);
    k.add(prism(ngon(0.215, 8, PI / 8), 0.05, { c: 0.016 }), C.iron, { ao: false }); k.add(prism(ngon(0.15, 8, PI / 8), 0.03, { c: 0.01 }), C.brass, { p: [0, 0.05, 0], ao: false });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.add(box(0.026, 0.16, 0.026, { c: 0 }), C.ironDark, { p: [cos(a) * 0.115, 0.07, sin(a) * 0.115], r: [0, -a, 0], ao: false }); k.add(new THREE.ConeGeometry(0.028, 0.075, 4), C.ironPale, { p: [cos(a) * 0.205, 0.065, sin(a) * 0.205], r: [sin(a) * 0.9, 0, -cos(a) * 0.9], ao: false }); }
    k.add(new THREE.ConeGeometry(0.1, 0.055, 8, 1), C.iron, { p: [0, 0.25, 0], ao: false }); cross(k, [0, 0.26, 0], 0.62, C.brass);
    glass.light(lathe([[0.1, 0.08], [0.125, 0.13], [0.12, 0.19], [0.09, 0.225]], 10)); glass.light(ring(0.18, 0.013, 16, 4), { p: [0, 0.055, 0], g: 0.9 });
    const halo = new THREE.CircleGeometry(0.42, 24).rotateX(-PI / 2), n = halo.attributes.position.count, col = new Float32Array(n * 3); col[0] = col[1] = col[2] = 0.6; halo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    minePieces = { iron: k.build(), glass: glass.build(), halo, free: [] };
  }
  const root = new THREE.Group(), pair = minePieces.free.pop() || { m: ironMaterial(), h: trailMaterial() };
  const iron = new THREE.Mesh(minePieces.iron, coreMat ||= ironMaterial()), glass = new THREE.Mesh(minePieces.glass, pair.m), halo = new THREE.Mesh(minePieces.halo, pair.h);
  iron.castShadow = true; halo.position.y = 0.02; root.add(iron, glass, halo); let ph = 0, dead = false;
  return { root, update(mine, dt, t) {
      const hot = !!mine?.hot, armed = !!mine?.armed, late = clamp(((mine?.t || 0) - 6) / 3, 0, 1); ph += (dt || 0) * TAU * (hot ? 7 : armed ? 1 + late * 2 : 0.6);
      const p = 0.5 + 0.5 * sin(ph), g = hot ? 0.5 + p * 1.1 : armed ? 0.9 + p * 1.1 : 0.5 + p * 0.3; pair.m.userData.uGlow.value = g; pair.m.color.setRGB(1, 1, 1);
      pair.m.emissive.setRGB(hot ? 0.5 + 1.4 * p : 0, 0, 0); pair.h.color.setRGB(g * (hot ? 0.5 : 0.2), g * (hot ? 0.03 : 0.09), g * 0.015); halo.scale.setScalar(hot ? 1.1 + p * 0.5 : 1); glass.scale.set(1, hot ? 1 + p * 0.08 : 1, 1); root.scale.setScalar(min(1, 0.4 + (mine?.t ?? 1) * 4)); },
    dispose() { if (dead) return; dead = true; root.removeFromParent(); minePieces.free.push(pair); } };
}

// ---------------------------------------------------------------- wrecks
let charMat = null;
// A burnt-out hull: { hull, turret } pivots plus the figures deaths.js poses them by. Without a death scene it is returned already collapsed.
export function makeWreck(k, { cls = 0, faction, whole = false } = {}) {
  k = known(k); const bp = blueprint(k, 0, classOf(cls), faction), root = new THREE.Group(), boss = !!FOES[k]?.boss, n = k.charCodeAt(0);
  if (!charMat) { charMat = ironMaterial({ color: 0x40352c, roughness: 0.95, metalness: 0.05 }); charMat.userData.uGlow.value = 0.05; charMat.userData.uRim.value = 0.12; }
  const add = (g, to) => { const m = new THREE.Mesh(g, charMat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const hull = add(bp.hull, root), tilt = [(hash(n) - 0.5) * 0.16, (hash(n + 1) - 0.5) * 0.14], lean = [(hash(n + 4) - 0.5) * 0.4, -0.14], extra = [];
  let turret = null, mid = 0.3, top = 0.3, lie = 0.12;
  if (bp.turret) { // pivots on its own middle, so it can tumble
    if (!bp.turret.boundingBox) bp.turret.computeBoundingBox(); const q = bp.turret.boundingBox; mid = q.min.y + min(0.4, q.max.y - q.min.y) * 0.4; top = q.max.y; lie = min(0.14, (min(q.max.y, 0.5) - mid) * 0.74);
    turret = new THREE.Group(); turret.position.y = mid; root.add(turret); add(bp.turret, turret).position.y = -mid;
  } else { if (!bp.hull.boundingBox) bp.hull.computeBoundingBox(); top = bp.hull.boundingBox.max.y; }
  if (!whole && turret && bp.extra.gun) add(bp.extra.gun.geo, turret).position.y = -mid;
  if (whole) for (const e in bp.extra) { const x = bp.extra[e]; if (x.cloth || k === 'p' && x.noShadow) continue; const up = x.parent === 'turret' && turret, m = add(x.geo, up ? turret : root); if (x.p) m.position.set(...x.p); if (up) m.position.y -= mid; extra.push(m); }
  root.userData = { hull, turret, tilt, lean, mid, top, lie, extra };
  if (!whole) { hull.scale.y = 0.5; hull.rotation.set(tilt[0], 0, tilt[1]); if (turret) { turret.scale.y = 0.74; turret.position.y = mid * 0.5 - 0.09 * (boss ? 1.6 : 1); turret.rotation.set(lean[0], 0.8 + hash(n + 5) * 1.6, lean[1]); } }
  return root; // geometry and material are shared: just remove it from the scene
}

// ---------------------------------------------------------------- bestiary turntables (one renderer for all)
let stage = null; const shows = new Set();
function getStage() {
  if (stage) return stage;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  scene.add(new THREE.HemisphereLight(0xb3a27c, 0x2a1c10, 1.2)); const key = new THREE.DirectionalLight(0xffd9a8, 3); key.position.set(3, 4, 3); const back = new THREE.DirectionalLight(0xd08a4a, 2.4); back.position.set(-3, 3, -4); scene.add(key, back);
  return stage = { r, scene, cam, raf: 0, last: 0, w: 0, h: 0 };
}
function tick(now) {
  const S = stage; if (!shows.size) { S.raf = 0; return; } S.raf = requestAnimationFrame(tick); if (now - S.last < 45) return; const dt = min(0.1, (now - S.last) / 1000); S.last = now;
  for (const s of shows) {
    const cv = s.canvas, box = cv.getBoundingClientRect(); if (!cv.isConnected || !box.width || box.bottom < 0 || box.top > innerHeight) continue;
    const q = min(devicePixelRatio || 1, 2), w = min(512, Math.round(box.width * q)), h = min(512, Math.round(box.height * q)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    if (S.w !== w || S.h !== h) { S.r.setSize(S.w = w, S.h = h, false); }
    s.t += dt; s.tank.root.rotation.y = s.t * 0.6 - 0.7; s.fake.st = s.t % 6 > 4.9 ? 1 : 0; s.fake.vx = 0.5; s.tank.update(s.fake, dt, s.t); s.tank.turret.rotation.y = sin(s.t * 0.7) * 0.4;
    const f = s.boss ? 2.05 : s.small ? 0.62 : 1; S.cam.aspect = w / h; const d = max(1, 1.05 / S.cam.aspect) * 2.7 * f; S.cam.position.set(0, d * 0.62, d * 0.8); S.cam.lookAt(0, 0.27 * f, 0); S.cam.updateProjectionMatrix();
    S.scene.add(s.tank.root); S.r.render(S.scene, S.cam); S.scene.remove(s.tank.root); s.ctx.clearRect(0, 0, w, h); s.ctx.drawImage(S.r.domElement, 0, 0, w, h);
  }
}
export function makePreview(k, canvas, { livery = 0, cls = 0, faction } = {}) {
  let S; const ctx = canvas.getContext('2d'); try { S = getStage(); } catch { return { dispose() {} }; } // no WebGL: leave the canvas blank
  const s = { canvas, ctx, tank: makeTank(k, { livery, cls, faction }), fake: { armor: 1, a: 0, vx: 0, vy: 0, st: 0, phase: k === 'z' ? 1 : 0 }, t: hash(k.charCodeAt(0)) * 3, boss: !!FOES[k]?.boss, small: !!FOES[k]?.small };
  shows.add(s); if (!S.raf) S.raf = requestAnimationFrame(tick);
  return { dispose() { if (shows.delete(s)) s.tank.dispose(); } };
}
