// Passive arms as a flock: little rusty machines that circle the tank, one kind per key in PASSIVES (js/items.js). Rules: js/sim.js. js/gear.js owns one flock per tank.
//
// A kind: { dur: seconds of motion when it goes off, make(b, n), and where it keeps itself: h height, face 'fly'|'out'|'aim', far (own distance), foot (walks), act(d, u, w) }.
// Drone space: +X forward, origin at its middle, in cells as drawn. b.still(fn(kit)), b.part(place, fn(kit), pose(o, c)), b.lamp(place, r): the light in the colour of its grade, dim while it waits.
// c in poses: t, q charge 0..1, a 0..1 through its motion or -1, u how far out it is on that errand, d the drone.
// Cost: the whole flock of a tank is one mesh, posed on the CPU, whatever it holds. It wears the tank's own iron, so nothing new compiles.
// dronePos(tank id, key): where that drone is now, for effects that start there (js/shots.js).
import * as THREE from 'three';
import { PASSIVES, RARITY } from './items.js';
import { SPINDLE } from './const.js';
import { PI, TAU, sin, cos, abs, min, max, hypot, atan2, lerp, clamp, hash, C, prism, ngon, box, sweep, lathe, latheX, cyl, ball, dome } from './kit.js';
import { TRIM, STEEL, BLACK, LEATHER, PAPER, BONE, GOLD, OAK, BRONZE, RED, TAR, GKit, bx, rod, fire, spike } from './parts.js';

const CHAIN_R = 1.2, CHAIN_V = 8;   // the Censer Chain's circle, as in js/sim.js
const SAW_R = SPINDLE.r, SAW_V = SPINDLE.v; // its saw runs with the clock of the game, one quarter on per player: as sawAt in js/sim.js
const SOUTH = .29;                  // seen from the south at that height, the ring only lies round the hull if it is moved a little toward the eye
const COPPER = 0xc87a3c, SKIN = 0xb0703c, SAIL = 0xc9b083, IRON = 0x7d766a, CROW = 0x5a6070;
const smooth = u => u * u * (3 - 2 * u), trip = (a, i = .3, o = .66) => a < 0 ? 0 : a < i ? smooth(a / i) : a < o ? 1 : smooth(max(0, (1 - a) / (1 - o))), wrap = a => atan2(sin(a), cos(a)), bump = a => a < 0 ? 0 : sin(clamp(a, 0, 1) * PI);

// ---------------------------------------------------------------- shapes they share
const hoop = (k, r, t, c, p, rot = [0, 0, 0], seg = 9, q) => k.add(new THREE.TorusGeometry(r, t, 3, min(9, seg)), c, { p, r: rot, ...q }); // coarse: it is ten pixels wide
/** Turning blades on a mast. */
const rotor = (b, x, y, z, r, n = 4, c = SAIL, v = 26) => { b.still(k => { k.add(cyl(.012, .01, .05, 5), C.ironDark, { p: [x, y - .045, z] }); }); b.part([x, y, z], k => { k.add(cyl(.022, .014, .022, 7), C.brass); for (let i = 0; i < n; i++) k.group([0, .008, 0], [0, i * TAU / n, 0], q => q.add(prism([[.015, -.012], [r * .92, -.03], [r, .004], [r * .9, .022], [.015, .012]], .008, { c: .003 }), i & 1 ? c : 0xe0cda0, { r: [.22, 0, 0] })); }, (o, c) => { o.ry = c.t * (v + c.u * 14); }); };
/** A pair of wings: outline [x, z] for the right one, mirrored for the left. */
const wings = (b, x, y, z, pts, c, rate, amp, lift = .15, ribs) => { for (const s of [1, -1]) b.part([x, y, z * s], k => { k.add(prism(pts.map(([a, q]) => [a, q * s]), .009, { c: .003 }), c); for (const [p, q] of ribs || []) rod(k, [p[0], .009, p[1] * s], [q[0], .009, q[1] * s], .006, C.ironDark, 4); }, (o, c) => { o.rx = -s * (lift + sin(c.t * rate * (1 + c.u * .4)) * amp); }); };
const BAT = [[.06, 0], [.045, .1], [.0, .2], [-.03, .14], [-.075, .15], [-.07, .08], [-.11, .05], [-.07, 0]], FLY = [[.02, 0], [.035, .12], [.01, .19], [-.03, .16], [-.03, .05]];
/** A patched gasbag with hoops and a net. */
const bag = (k, x, y, z, r, l = 1.35) => { k.add(ball(r, 8, 6), SKIN, { p: [x, y, z], s: [l, .92, 1] }); for (const q of [-.55, 0, .55]) hoop(k, r * Math.sqrt(1 - q * q) * 1.015, .007, q ? LEATHER : C.brass, [x + q * r * l, y, z], [0, PI / 2, 0], 10); k.add(prism([[-.03, -.03], [.03, -.024], [.026, .03], [-.03, .026]], .008, { c: .002 }), PAPER, { p: [x + r * .5, y + r * .84, z - .02], r: [0, .4, -.3] }); };

// ---------------------------------------------------------------- the machines
export const DRONES = {
  rattle: { dur: .7, h: .78, face: 'out', // a gun with a rotor: turns to what it shoots down
    make(b, n) { b.still(k => { k.add(latheX([[-.13, 0], [-.12, .04], [-.06, .062], [.05, .06], [.075, .04], [.08, 0]], 8), 0x9c8f78); hoop(k, .062, .01, C.brass, [-.02, 0, 0], [0, PI / 2, 0], 10); k.add(cyl(.042, .042, .05, 8), C.brass, { p: [0, -.01, -.1], r: [PI / 2, 0, 0] }); k.add(prism([[0, 0], [-.09, .0], [-.11, .075], [-.05, .05]], .012, { c: .003 }), RED, { p: [-.09, .0, .006], r: [-PI / 2, 0, 0] });
        for (let i = 0; i < 1 + min(3, n); i++) { const z = (i - min(3, n) / 2) * .04; k.add(latheX([[.05, .015], [.19, .013], [.195, .02], [.215, .02], [.215, 0]], 6), STEEL, { p: [0, -.012, z] }); } if (n > 1) for (const s of [1, -1]) bx(k, .13, .06, .014, b.trim, -.01, -.03, s * .066, [0, 0, 0], { g: .15 }); });
      rotor(b, -.03, .115, 0, .15, 4); b.lamp([.05, .058, 0], .02);
      b.part([.22, -.012, 0], k => fire(k, 0, 0, 0, .15, .05), (o, c) => { o.show = c.a >= 0 && c.a < .55 && sin(c.t * 60) > -.3; o.rz = -PI / 2; }); },
    act(d, u, w) { d.toward(w, .12 * u); d.face(w, 1); } },

  flail: { dur: 2, h: .92, face: 'fly', // carries a burning weight on a chain; the weight swings out round the hull
    make(b, n) { b.still(k => { k.add(lathe([[.03, -.05], [.07, -.04], [.085, 0], [.07, .035], [.02, .05]], 9), IRON); hoop(k, .087, .012, C.brass, [0, 0, 0], [PI / 2, 0, 0], 12); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5; rod(k, [cos(a) * .07, -.01, sin(a) * .07], [cos(a) * .13, .015, sin(a) * .13], .011, C.ironDark, 4); k.add(ball(.022, 5, 4), n > 1 ? b.trim : BRONZE, { p: [cos(a) * .135, .018, sin(a) * .135] }); } });
      rotor(b, 0, .1, 0, .17, 3, RED, 22); b.lamp([0, .062, 0], .024); const r = .062 + n * .01, at = (o, c) => { const q = c.d.weight; o.x = q[0]; o.y = q[1]; o.z = q[2]; };
      b.part([0, 0, 0], k => { for (let i = 0; i < 7; i++) hoop(k, .024, .009, STEEL, [(i + .5) / 7, 0, 0], [i % 2 ? PI / 2 : 0, 0, 0], 4); }, (o, c) => { const [x, y, z] = c.d.weight, l = hypot(x, y, z) || 1; o.sx = l; o.ry = -atan2(z, x); o.rz = Math.asin(clamp(y / l, -1, 1)); });
      b.part([0, 0, 0], k => { k.add(ball(r, 7, 5), 0x3a2a24); k.light(ball(r * .88, 6, 4), { p: [0, .018, 0], c: 0xff6a1c, g: 1 }); hoop(k, r * 1.04, .011, C.ironDark, [0, 0, 0], [0, 0, 0], 10); hoop(k, r * 1.04, .011, C.ironDark, [0, 0, 0], [0, PI / 2, 0], 10); for (let i = 0; i < 5; i++) spike(k, [cos(i * TAU / 5) * (r + .02), 0, sin(i * TAU / 5) * (r + .02)], [0, -i * TAU / 5, -PI / 2], .05, .018); }, (o, c) => { at(o, c); o.glow = .5 + c.q * .45 + c.u * 1.1; o.ry = c.t * c.u * 3; }); },
    act(d, u, w) { d.over(w, .12, 1.02, u); } },

  crow: { dur: 1.9, h: .82, face: 'fly', bird: true, flock: n => n, // a tin crow in its real size; js/shots.js flies it to its foe and back in the same 1.9 s
    make(b, n) { b.still(k => k.group([0, -.03, 0], [0, 0, 0], q => { q.add(prism([[.09, 0], [.03, -.045], [-.07, -.03], [-.16, -.05], [-.16, .05], [-.07, .03], [.03, .045]], .07, { c: .02, tz: .6 }), CROW); q.add(ball(.042, 6, 4), 0x6c7384, { p: [.09, .08, 0] }); q.add(new THREE.ConeGeometry(.018, .075, 4), GOLD, { p: [.155, .075, 0], r: [0, 0, -PI / 2] }); for (const s of [1, -1]) q.light(ball(.013, 4, 3), { p: [.115, .1, s * .026], c: 0xff5a30, g: 1.4 }); hoop(q, .042, .011, b.trim, [.05, .06, 0], [0, 0, -.9], 8, { g: .3 }); }, .62));
      wings(b, .0, .012, .01, [[.045, 0], [.03, .1], [-.005, .19], [-.045, .17], [-.05, .08], [-.05, 0]].map(([x, z]) => [x * .9, z * .72]), 0x757c8c, 13, .55, .12); b.lamp([-.03, .03, 0], .012); },
    away: true },

  bellows: { dur: 1.1, h: .8, face: 'fly', // a church bellows on leather wings: the lungs are the body
    make(b, n) { const lung = c => c.a >= 0 ? (c.a < .3 ? 1.4 : c.a < .45 ? .45 : .45 + (c.a - .45) * 1.1) : .7 + c.q * .4 + sin(c.t * 2.6) * .1, R = .078 + n * .006;
      b.part([-.09, 0, 0], k => { for (let i = 0; i < 5; i++) k.add(latheX([[i * .036, R - (i % 2) * .02], [(i + 1) * .036, R - ((i + 1) % 2) * .02]], 9), i % 2 ? 0xb87a40 : 0x7a4c28); }, (o, c) => { o.sx = lung(c); });
      b.still(k => { k.add(latheX([[-.13, 0], [-.125, R + .012], [-.09, R + .012], [-.09, 0]], 9), OAK); hoop(k, R + .008, .009, b.trim, [-.128, 0, 0], [0, PI / 2, 0], 10, { g: .2 }); });
      b.part([-.09, 0, 0], k => { k.add(latheX([[0, 0], [0, R + .01], [.03, R + .01], [.04, .03], [.12, .018], [.125, .03], [.125, 0]], 9), C.brass); }, (o, c) => { o.x += .18 * lung(c); }); wings(b, -.05, .06, .04, BAT.map(([x, z]) => [x * 1.05, z * .95]), 0x8a4a30, 9, .5, .3, [[[0, 0], [0, .17]], [[-.03, .02], [-.07, .13]]]); b.lamp([-.108, R + .025, 0], .02); },
    act(d, u, w) { d.over(w, .1, 1.05, u); } },

  lamp: { dur: 0, h: .74, face: 'aim', // a floating lantern: brass cage, bright panes, a small gasbag behind it
    make(b, n) { b.still(k => { k.add(cyl(.085, .075, .03, 6), C.brass, { p: [.03, -.1, 0] }); k.light(cyl(.066, .066, .11, 6), { p: [.03, -.07, 0], c: 0xffe2a0, g: 1.25 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; rod(k, [.03 + cos(a) * .073, -.075, sin(a) * .073], [.03 + cos(a) * .073, .045, sin(a) * .073], .008, C.ironDark, 4); } k.light(lathe([[.078, 0], [.066, .03], [.03, .055], [0, .058]], 6), { p: [.03, .042, 0], c: 0xffe9b0, g: 1.3 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; rod(k, [.03 + cos(a) * .08, .045, sin(a) * .08], [.03 + cos(a) * .02, .104, sin(a) * .02], .008, C.ironDark, 4); } k.add(cyl(.028, .02, .016, 7), C.brass, { p: [.03, .098, 0] }); hoop(k, .03, .008, b.trim, [.03, .118, 0], [0, PI / 2, 0], 8, { g: .2 }); if (n > 1) hoop(k, .098, .01, b.trim, [.03, .048, 0], [PI / 2, 0, 0], 12, { g: .25 });
        k.group([.1, -.015, 0], [0, 0, 0], q => { q.add(latheX([[0, .03], [.05, .06], [.055, .06], [.04, .03]], 9), GOLD); q.light(cyl(.05, .05, .006, 9), { p: [.046, 0, 0], r: [0, 0, -PI / 2], c: 0xfff4c8, g: 1.7 }); }); bag(k, -.1, .02, 0, .062, 1.25); rod(k, [-.04, .02, 0], [-.02, .02, 0], .012, LEATHER, 4); });
      wings(b, -.12, .02, .05, FLY.map(([x, z]) => [x, z * .6]), SAIL, 7, .35, .2); b.lamp([.03, .175, 0], .018); } },

  dripper: { dur: .9, h: .84, face: 'fly', // a tar cauldron under a patched gasbag; swoops low to drop its load
    make(b, n) { b.still(k => { bag(k, -.02, .085, 0, .088 + n * .006); for (const [x, z] of [[-.05, .05], [-.05, -.05], [.06, 0]]) rod(k, [x, .03, z], [x * .9, -.07, z], .006, 0x8a6a40, 3); k.add(lathe([[0, -.15], [.05, -.142], [.078, -.1], [.074, -.055], [.084, -.045], [.066, -.045]], 9), 0x8a5642); hoop(k, .08, .01, b.trim, [0, -.05, 0], [PI / 2, 0, 0], 11, { g: .2 }); k.add(prism([[0, 0], [-.07, .05], [-.07, -.05]], .012, { c: .003 }), RED, { p: [-.13, .085, 0], r: [PI / 2, 0, 0] }); });
      b.part([0, -.075, 0], k => { k.add(cyl(.066, .066, .012, 9), TAR); for (let i = 0; i < 4; i++) k.light(ball(.018, 5, 3), { p: [cos(i * 2.2) * .04, .01, sin(i * 2.2) * .04], c: 0xff8a28, g: .9 }); }, (o, c) => { o.y += .024 * clamp(c.a >= 0 ? 1 - c.a : c.q, 0, 1); o.glow = .3 + c.q * .9; });
      b.part([0, -.15, 0], k => k.add(lathe([[0, -.05], [.026, -.025], [.022, 0], [0, .05]], 6), TAR), (o, c) => { const q = c.a >= 0 ? c.a : (c.t * .45) % 1; o.y -= q * q * .3; o.s = (c.a >= 0 ? 1.8 : .7) * min(1, q * 5) * (q < .95 ? 1 : 0); });
      rotor(b, -.16, .085, 0, .07, 3, BONE, 30); b.lamp([.105, .09, 0], .02); },
    act(d, u, w) { d.go(w.tx, w.ty, .5, u); } },

  mirror: { dur: .8, h: .72, face: 'out', // a polished oval on four glassy wings; throws itself between hull and shell
    make(b, n) { b.still(k => k.group([.02, -.02, 0], [0, 0, -.95], q => { q.add(prism(ngon(.15, 12), .024, { c: .008 }), b.trim, { s: [.78, 1, 1.08], g: .2 }); q.add(cyl(.124, .124, .006, 12), 0xeaf2f6, { p: [0, .024, 0], s: [.78, 1, 1.08], g: .5 }); q.add(prism(ngon(.13, 10), .02, { c: .006 }), OAK, { p: [0, -.02, 0], s: [.74, 1, 1.04] }); for (let i = 0; i < 6; i++) q.add(ball(.018, 5, 3), GOLD, { p: [cos(i * PI / 3) * .122, .022, sin(i * PI / 3) * .168] }); }));
      b.part([.02, -.02, 0], k => k.group([0, 0, 0], [0, 0, -.95], q => { for (let i = 0; i < 2 + n; i++) q.light(box(.014, .003, .17 - i * .03, { c: 0 }), { p: [.03 - i * .035, .032, .01], r: [0, .5, 0], c: 0xffffff, g: 1 }); }), (o, c) => { o.glow = .15 + c.q * .7 + bump(c.a) * 2.5; });
      const w = [[.02, 0], [.03, .15], [.0, .24], [-.03, .17], [-.025, 0]]; wings(b, -.05, .06, .03, w, 0xcfe0dc, 24, .3, .35); wings(b, -.09, .03, .03, w.map(([x, z]) => [x, z * .8]), 0xb4ccc8, 24, -.3, .1); b.lamp([-.04, .09, 0], .02); },
    act(d, u, w) { d.go(w.x + cos(w.dir) * .66, w.y + sin(w.dir) * .66, .5, u); d.face(w, 1); } },

  stitcher: { dur: 1.6, h: .74, face: 'fly', // an iron gnat with a needle; settles on the hull and rivets
    make(b, n) { b.still(k => { k.add(ball(.055, 8, 6), IRON, { p: [.03, 0, 0], s: [1.1, .95, 1] }); k.add(latheX([[-.17, 0], [-.15, .03], [-.09, .05], [-.03, .038], [-.02, 0]], 8), 0xb83a2a); for (const x of [-.13, -.09, -.05]) hoop(k, x === -.09 ? .052 : .044, .007, C.brass, [x, 0, 0], [0, PI / 2, 0], 9); if (n > 1) k.add(dome(.06, 8, 3), b.trim, { p: [.03, .012, 0], g: .2 }); for (const s of [1, -1]) k.light(ball(.017, 5, 4), { p: [.077, .02, s * .032], c: 0xffd080, g: 1.1 }); });
      b.part([.08, 0, 0], k => { rod(k, [0, 0, 0], [.055, -.02, 0], .018, C.brass, 6); k.add(new THREE.ConeGeometry(.014, .13, 5), STEEL, { p: [.09, -.075, 0], r: [PI, 0, .35] }); }, (o, c) => { o.y -= c.u > .9 ? abs(sin(c.t * 26)) * .05 : 0; });
      for (const s of [1, -1]) b.part([.02, -.03, s * .04], k => { for (const x of [-.05, 0, .05]) { rod(k, [x * .5, 0, 0], [x, .015, s * .07], .007, C.ironDark, 3); rod(k, [x, .015, s * .07], [x * 1.3, -.08, s * .1], .006, C.ironPale, 3); } }, (o, c) => { o.rx = s * (.25 * (1 - c.u) + sin(c.t * 3) * .05); });
      wings(b, .01, .05, .02, [[.025, 0], [.02, .13], [-.02, .21], [-.06, .17], [-.03, 0]], 0xd8cca4, 27, .4, .3); b.part([.16, -.13, 0], k => { for (let i = 0; i < 5; i++) k.light(box(.08, .008, .008, { c: 0 }), { r: [0, i * 1.26, .5], p: [cos(i * 1.26) * .04, .02, -sin(i * 1.26) * .04], c: 0xffe0a0, g: 1.6 }); }, (o, c) => { o.show = c.u > .9 && sin(c.t * 52) > 0; o.ry = c.t * 40; }); b.lamp([-.02, .066, 0], .02); },
    act(d, u, w) { const f = .24 - .4 * clamp((d.a - .25) / .5, 0, 1); d.go(w.x + cos(w.a) * f + sin(w.a) * .3, w.y + sin(w.a) * f - cos(w.a) * .3, .56, u); if (u > .5) d.turn(w.a + PI / 2); } },

  hive: { dur: 1.4, h: .74, face: 'fly', bird: true, flock: n => 1 + n, near: .17, // iron bees: they lunge, and what flies on from there is a shell
    make(b) { b.still(k => k.group([0, 0, 0], [0, 0, 0], q => { q.add(ball(.042, 7, 5), IRON, { p: [.052, 0, 0] }); [0xf0b42a, BLACK, 0xf0b42a, BLACK].forEach((c, i) => q.add(latheX([[-.034 * i + .02, [.046, .056, .054, .042][i]], [-.034 * i - .014, [.056, .054, .042, .02][i]]], 8), c, c === BLACK ? {} : { g: .12 })); spike(q, [-.135, 0, 0], [0, 0, PI / 2], .045, .01, STEEL); for (const s of [1, -1]) { q.light(ball(.013, 4, 3), { p: [.085, .012, s * .024], c: 0xffd060, g: 1.3 }); rod(q, [.075, .025, s * .015], [.12, .06, s * .035], .005, C.ironDark, 3); } }, .95));
      wings(b, .01, .042, .012, [[.03, 0], [.03, .08], [-.01, .13], [-.045, .09], [-.02, 0]], 0xe4ead8, 31, .5, .35); b.lamp([.02, .05, 0], .014); },
    act(d, u, w) { d.toward(w, .45 * u); d.swirl(.14 * u, 14); } },

  toller: { dur: 1.2, h: .84, face: 'fly', // a bell under a yoke with two bat wings; it swings when it tolls
    make(b, n) { b.still(k => { bx(k, .05, .035, .15, OAK, 0, .085, 0); for (const s of [1, -1]) { k.add(cyl(.024, .024, .018, 7), C.brass, { p: [0, .1, s * .075 - .009], r: [PI / 2, 0, 0] }); rod(k, [-.02, .1, s * .03], [-.1, .12, s * .012], .009, C.ironDark, 4); } k.add(prism([[0, 0], [-.08, .055], [-.055, 0], [-.08, -.055]], .01, { c: .003 }), RED, { p: [-.09, .116, 0] }); });
      const sw = (o, c) => { o.rz = c.a >= 0 ? sin(c.a * 19) * .75 * (1 - c.a) : sin(c.t * 1.8) * .1; }, r = .1 + n * .006; b.part([0, .08, 0], k => { k.add(lathe([[r * .84, -r * 1.75], [r * 1.05, -r * 1.75], [r * 1.02, -r * 1.55], [r * .72, -r * 1.05], [r * .6, -r * .45], [r * .36, -r * .1], [0, 0]], 11), 0xd09a48); hoop(k, r * .7, .009, b.trim, [0, -r * 1.0, 0], [PI / 2, 0, 0], 11, { g: .25 }); hoop(k, r * 1.04, .01, C.verdigris, [0, -r * 1.68, 0], [PI / 2, 0, 0], 12); k.add(cyl(r * .8, r * .8, .004, 9), C.bore, { p: [0, -r * 1.72, 0] }); }, sw);
      b.part([0, .08, 0], k => { k.add(ball(.028, 6, 4), IRON, { p: [0, -r * 1.85, 0] }); }, (o, c) => { sw(o, c); o.rz *= 1.5; }); wings(b, -.01, .105, .07, BAT, 0x57505c, 8, .5, .35, [[[0, 0], [0, .17]], [[-.03, .02], [-.07, .13]]]); b.lamp([0, .125, 0], .022); },
    act(d, u, w) { d.over(w, .3, 1.15, u * .8); } },

  magpie: { dur: 1.2, h: .84, face: 'fly', bird: true, // clockwork magpie: black and white, blue tin in the wings, a long tail and a winding key
    make(b, n) { b.still(k => { k.add(latheX([[-.08, 0], [-.07, .024], [-.01, .042], [.04, .034], [.05, 0]], 8), 0xf0ead8); k.add(prism([[.05, 0], [.03, -.03], [-.07, -.022], [-.07, .022], [.03, .03]], .012, { c: .004 }), 0x2c2e38, { p: [0, .032, 0] }); k.add(ball(.034, 7, 5), 0x343743, { p: [.07, .03, 0] }); k.add(new THREE.ConeGeometry(.014, .065, 4), GOLD, { p: [.125, .026, 0], r: [0, 0, -PI / 2] }); k.add(prism([[0, -.018], [-.15, -.03], [-.185, 0], [-.15, .03], [0, .018]], .01, { c: .003 }), 0x3a5a78, { p: [-.065, .005, 0] }); for (const s of [1, -1]) k.light(ball(.01, 4, 3), { p: [.09, .045, s * .022], c: 0xffe0a0, g: 1.4 }); if (n > 1) hoop(k, .034, .009, b.trim, [.045, .02, 0], [0, PI / 2, 0], 9, { g: .3 }); });
      wings(b, 0, .034, .015, [[.04, 0], [.045, .08], [.0, .1], [-.045, .08], [-.05, 0]], 0xf4eedc, 14, .55, .15); wings(b, 0, .036, .015, [[.045, .075], [.03, .15], [-.02, .19], [-.05, .15], [-.045, .075]], 0x35506e, 14, .55, .15);
      b.part([-.02, .06, 0], k => { k.add(cyl(.006, .006, .025, 4), C.brass); hoop(k, .017, .006, GOLD, [0, .035, .016], [0, 0, 0], 7); hoop(k, .017, .006, GOLD, [0, .035, -.016], [0, 0, 0], 7); }, (o, c) => { o.ry = c.t * 4; }); b.lamp([-.05, .05, 0], .014); },
    act(d, u, w) { d.go(w.tx, w.ty, .4, u); } },

  hound: { dur: 3, h: .16, foot: true, away: true, face: 'fly', // clockwork dog: trots beside the hull, never leaves the ground. The one that runs at a foe is a shell; this one is back a little later
    make(b, n) { const gait = (c, i) => sin(c.d.walk * 9 + (i === 0 || i === 3 ? 0 : PI)) * .75 * c.d.pace;
      b.still(k => { k.add(latheX([[-.12, 0], [-.115, .04], [-.02, .045], [.06, .062], [.11, .05], [.125, 0]], 8), COPPER, { p: [0, .04, 0] }); for (const x of [-.08, -.02, .05]) hoop(k, x > 0 ? .064 : .05, .008, C.ironDark, [x, .04, 0], [0, PI / 2, 0], 9); if (n > 1) bx(k, .13, .02, .1, b.trim, -.0, .085, 0, [0, 0, .05], { g: .15 }); });
      b.part([.11, .07, 0], k => { k.add(ball(.05, 7, 5), 0xdc9450, { s: [1.05, .95, .95] }); k.add(prism([[0, -.03], [.085, -.018], [.085, .018], [0, .03]], .036, { c: .008 }), BRONZE, { p: [.025, -.02, 0] }); k.add(prism([[0, -.024], [.07, -.014], [.07, .014], [0, .024]], .014, { c: .003 }), STEEL, { p: [.025, -.04, 0], r: [0, 0, -.2] }); for (const s of [1, -1]) { k.add(prism([[.02, 0], [-.04, 0], [-.03, .07]], .012, { c: .003 }), C.ironDark, { p: [-.0, .025, s * .032], r: [-PI / 2 + s * .2, 0, 0], s: [1, -1, 1] }); k.light(ball(.013, 4, 3), { p: [.045, .02, s * .026], c: 0xffb040, g: 1.5 }); } }, (o, c) => { o.rz = sin(c.d.walk * 9) * .08 * c.d.pace + (c.u > .8 ? sin(c.t * 38) * .3 : 0); o.ry = c.d.pace > .2 ? 0 : sin(c.t * .9) * .5; });
      [[.07, 1], [.07, -1], [-.09, 1], [-.09, -1]].forEach(([x, s], i) => b.part([x, .03, s * .045], k => { rod(k, [0, .01, 0], [-.02, -.09, 0], .017, C.brass, 5); rod(k, [-.02, -.09, 0], [.0, -.175, 0], .011, STEEL, 4); bx(k, .035, .014, .026, C.ironDark, .008, -.186, 0); }, (o, c) => { o.rz = gait(c, i); }));
      b.part([-.12, .06, 0], k => { k.add(sweep([[0, 0, 0], [-.05, .03, 0], [-.07, .09, 0]], .012, .005, { seg: 4, steps: 4 }), STEEL); }, (o, c) => { o.ry = sin(c.t * 9) * .5; }); b.part([-.03, .09, 0], k => { k.add(cyl(.008, .008, .035, 4), C.brass); for (const s of [1, -1]) hoop(k, .022, .008, GOLD, [0, .05, s * .022], [0, PI / 2, 0], 8); }, (o, c) => { o.ry = c.t * 3; }); b.lamp([.05, .115, 0], .018); } },

  spindle: { dur: .6, h: .42, face: 'fly', far: SAW_R, // a saw blade on a wire, always running
    make(b, n) { const r = .13 + n * .012; b.part([0, 0, 0], k => { const p = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; p.push([cos(a) * r * .8, sin(a) * r * .8], [cos(a + .3) * r * 1.12, sin(a + .3) * r * 1.12]); } k.add(prism(p, .014, { c: .004 }), 0xd6d0c0); k.add(cyl(r * .55, r * .5, .012, 10), 0xa8683a, { p: [0, .013, 0] }); for (let i = 0; i < 3; i++) k.add(cyl(.018, .018, .003, 6), C.bore, { p: [cos(i * TAU / 3) * r * .36, .025, sin(i * TAU / 3) * r * .36] }); }, (o, c) => { o.ry = c.t * (c.q < .99 ? 3 : 24); });
      b.still(k => { k.add(lathe([[.03, .02], [.045, .03], [.04, .06], [.0, .075]], 8), C.brass); hoop(k, .045, .009, b.trim, [0, .035, 0], [PI / 2, 0, 0], 9, { g: .3 }); }); wings(b, -.01, .06, .02, FLY.map(([x, z]) => [x * .8, z * .62]), SAIL, 25, .35, .3); b.lamp([0, .085, 0], .02);
      b.part([0, .05, 0], k => { for (let i = 0; i < 22; i++) k.add(box(.05, .006, .006, { c: 0 }), i & 1 ? 0xb0a48c : 0x6a6050, { p: [(i + .5) / 22, -.12 * 4 * ((i + .5) / 22) * (1 - (i + .5) / 22) * .4, 0] }); }, (o, c) => { const [x, y, z] = c.d.weight, l = hypot(x, z) || .01; o.sx = l; o.ry = -atan2(z, x); o.y += 0; }); } },

  warden: { dur: .7, h: .56, face: 'out', far: .82, guard: true, // a small shield between two rotors; stands where danger comes from
    make(b, n) { const h = .2 + n * .015; b.still(k => { k.group([.03, -.02, 0], [0, 0, -PI / 2 + .35], q => { q.add(prism([[h * .55, -.1], [h * .62, 0], [h * .55, .1], [0, .125], [-h * .5, .075], [-h * .78, 0], [-h * .5, -.075], [0, -.125]].map(([x, z]) => [-x, z * 1.15]), .026, { c: .01 }), 0xb8bcc0); q.add(prism([[h * .4, -.07], [h * .45, 0], [h * .4, .07], [0, .088], [-h * .52, 0], [0, -.088]].map(([x, z]) => [-x, z]), .012, { c: .004 }), b.trim, { p: [0, .026, 0], g: .18 }); q.add(prism(ngon(.034, 4), .024, { c: .006 }), GOLD, { p: [-.01, .034, 0] }); q.rivets([[.0, .13], [.0, -.13], [-h * .5, .09], [-h * .5, -.09], [h * .5, .04], [h * .5, -.04]].map(([x, z]) => [-x, .028, z * .92]), C.brass, .018); });
        rod(k, [-.03, .03, -.1], [-.03, .03, .1], .014, OAK, 5); k.add(ball(.034, 6, 5), COPPER, { p: [-.05, .02, 0] }); }); for (const s of [1, -1]) rotor(b, -.03, .085, s * .115, .075, 3, SAIL, 28 * s); b.lamp([-.05, .062, 0], .02); },
    act(d, u, w) { d.go(w.x + cos(w.dir) * (.8 + .12 * u), w.y + sin(w.dir) * (.8 + .12 * u), .5, u); d.face(w, 1); } },
};
const kindOf = key => DRONES[key] || DRONES.rattle;

// ---------------------------------------------------------------- finished parts, kept
const cache = new Map(), GLOWS = RARITY.map(q => q.color);
class DKit extends GKit { rivets(l, c, s) { for (const p of l) this.add(ball(s * .5, 4, 2), c, { p }); } }
function parts(key, n, grade) {
  const id = key + n + grade; let e = cache.get(id); if (e) return e; e = []; const still = new DKit(0xffb060, [], false);
  const b = { trim: TRIM[grade], still: fn => fn(still), part(p, fn, pose) { const k = new DKit(0xffb060, [], false); fn(k); e.push({ p, pose, ...flat(k.d) }); },
    lamp(p, r) { b.still(k => k.add(cyl(r * 1.15, r * .9, r * .7, 6), C.brass, { p: [p[0], p[1] - r * .9, p[2]] })); b.part(p, k => k.light(ball(r * 1.25, 6, 5), { c: GLOWS[grade], g: 1.5 }), (o, c) => { o.glow = c.q >= .99 ? 1.1 + .3 * sin(c.t * 4) : .1 + .3 * c.q; o.s = c.q >= .99 ? 1.15 : .9; }); } };
  kindOf(key).make(b, n); e.unshift({ p: [0, 0, 0], pose: null, ...flat(still.d) }); cache.set(id, e); return e;
}
const flat = d => { const o = {}; for (const k in d) o[k] = new Float32Array(d[k]); return o; };
const WIDE = { position: 3, normal: 3, color: 3, glow: 1, uv: 2 }, BIG = [1.42, 1.54, 1.66], SMALL = { crow: 1.1, spindle: 1.2, hive: 1.3 };

// ---------------------------------------------------------------- where they are, for whoever asks
const flocks = new Map(), HOME = { x: 0, y: 0, h: .7, a: 0, wx: 0, wy: 0, wh: .3 };
/** The first drone of a kind: { x, y, h, a: heading, wx, wy, wh: what hangs from it (the Censer Chain's weight) } in cells, or null. Changes as it flies; do not keep it. */
export const dronePos = (id, key) => { const f = flocks.get(id), d = f && f.find(q => q.key === key); return d ? Object.assign(HOME, { x: d.x, y: d.y, h: d.h, a: d.head, wx: d.wx, wy: d.wy, wh: d.wh }) : null; };

const o = { show: true, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sx: 1, sy: 1, sz: 1, glow: 1 }, A = new THREE.Matrix4(), B = new THREE.Matrix4(), P = new THREE.Vector3(), Z = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Y = new THREE.Euler(0, 0, 0, 'YXZ');
const c = { t: 0, q: 1, a: -1, u: 0, d: null };
const reset = p => { o.show = true; o.x = p[0]; o.y = p[1]; o.z = p[2]; o.rx = o.ry = o.rz = 0; o.s = o.sx = o.sy = o.sz = o.glow = 1; };
function write(q, m, out, f) { // one part through one matrix into the shared buffers
  const e = m.elements, a = q.position, b = q.normal, x = out.position, y = out.normal; const l = 1 / (hypot(e[0], e[1], e[2]) || 1), l1 = 1 / (hypot(e[4], e[5], e[6]) || 1), l2 = 1 / (hypot(e[8], e[9], e[10]) || 1);
  for (let i = 0, j = f * 3; i < a.length; i += 3, j += 3) { const px = a[i], py = a[i + 1], pz = a[i + 2], nx = b[i] * l * l, ny = b[i + 1] * l1 * l1, nz = b[i + 2] * l2 * l2;
    x[j] = e[0] * px + e[4] * py + e[8] * pz + e[12]; x[j + 1] = e[1] * px + e[5] * py + e[9] * pz + e[13]; x[j + 2] = e[2] * px + e[6] * py + e[10] * pz + e[14];
    y[j] = e[0] * nx + e[4] * ny + e[8] * nz; y[j + 1] = e[1] * nx + e[5] * ny + e[9] * nz; y[j + 2] = e[2] * nx + e[6] * ny + e[10] * nz; }
}
const place = () => { const s = o.show ? max(.0001, o.s) : .0001; return B.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.rx, o.ry, o.rz)), Z.set(s * o.sx, s * o.sy, s * o.sz)); };

/** One machine on its own, off the tank, wings half up: plain arrays like those of looseArrays in js/gear.js. */
export function looseDrone(key, grade = 0) {
  const kind = kindOf(key), l = parts(key, 1, grade), n = l.reduce((s, q) => s + q.glow.length, 0), out = {}; for (const k in WIDE) out[k] = new Float32Array(n * WIDE[k]);
  Object.assign(c, { t: .42, q: 1, a: -1, u: 0, d: { walk: 0, pace: 0, weight: key === 'spindle' ? [-.2, 0, 0] : [0, -.2, 0] } }); let f = 0;
  for (const q of l) { reset(q.p); if (q.pose) q.pose(o, c); if (kind.far === SAW_R && q.p[1] === .05) o.show = false; if (o.show) { write(q, place(), out, f); } for (let i = 0; i < q.glow.length; i++) out.glow[f + i] = q.glow[i] * o.glow; out.color.set(q.color, f * 3); out.uv.set(q.uv, f * 2); f += q.glow.length; }
  return out;
}

// ---------------------------------------------------------------- one member and its errands
class Drone {
  constructor(key, j, mate, n, grade, tank) { const k = kindOf(key); Object.assign(this, { key, kind: k, j, mate, n, grade, x: tank.x || 0, y: tank.y || 0, h: .4, head: tank.a || 0, bank: 0, pitch: 0, a: -1, q: 1, u: 0, vx: 0, vy: 0, gx: 0, gy: 0, gh: 0, want: 0, walk: 0, pace: 0, lift: 0, ang: 0, wx: 0, wy: 0, wh: .3, weight: [0, -.22, 0], tx: null, ty: 0, seed: hash(j * 3.7 + mate * 1.9 + n) * 9, size: key === 'crow' ? SMALL.crow : (SMALL[key] ? SMALL[key] * BIG[n - 1] / BIG[0] : BIG[n - 1]) * (mate && !k.flock ? .66 : 1), fresh: true }); }
  go(x, y, h, u) { this.gx = lerp(this.gx, x, u); this.gy = lerp(this.gy, y, u); this.gh = lerp(this.gh, h, u); }
  toward(w, l) { this.gx += cos(w.dir) * l; this.gy += sin(w.dir) * l; }
  over(w, r, h, u) { const a = atan2(this.gy - w.y, this.gx - w.x); this.go(w.x + cos(a) * r, w.y + sin(a) * r + .1, h, u); }
  swirl(r, v) { const a = c.t * v + this.mate * 2.4 + this.seed; this.gx += cos(a) * r; this.gy += sin(a) * r; this.gh += sin(a * 1.3) * r * .4; }
  face(w) { this.want = w.dir; }
  turn(a) { this.want = a; }
}
const FREE = () => false;

/** The flock of one tank. deck(p, pg, tank): who flies. fly(tank, acts, dt, t, air): once a frame; air = { stops(x, y): is there a wall, shells, t: the clock of the game }. aim(i, x, y): where passive i has just struck. */
export function createFlock(model) {
  let list = [], mesh = null, cells = [], spread = 1, id = null, cx = null, cy = 0, dead = false; const w = { x: 0, y: 0, a: 0, dir: 0, tx: 0, ty: 0 }, marks = new Map();
  const strip = () => { if (!mesh) return; mesh.removeFromParent(); mesh.geometry.dispose(); const i = model.meshes.indexOf(mesh); if (i >= 0) model.meshes.splice(i, 1); mesh = null; };
  const forget = () => { if (id !== null && flocks.get(id) === list) flocks.delete(id); };
  return {
    get list() { return list; },
    deck(p, pg, tank) {
      forget(); const old = list; list = []; cells = []; strip(); if (dead) return;
      p.forEach((i, j) => { const q = PASSIVES[i]; if (!q) return; const n = clamp(pg[j] || 1, 1, 3), g = min(3, q.rarity + n - 1), k = kindOf(q.key), m = k.flock ? k.flock(n) : n > 2 && p.length < 3 && !k.far && q.key !== 'flail' ? 2 : 1; // a third copy brings a small companion, unless the air is full already
        for (let b = 0; b < m; b++) { const d = new Drone(q.key, j, b, n, g, tank), was = old.find(o => o.key === q.key && o.mate === b); d.i = i; if (was) Object.assign(d, { x: was.x, y: was.y, h: was.h, head: was.head, fresh: false }); list.push(d); } });
      const ring = [...new Set(list.filter(d => !d.kind.far && !d.kind.foot).map(d => d.j))]; spread = max(1, ring.length); for (const d of list) d.place = ring.indexOf(d.j);
      let n = 0; for (const d of list) for (const q of parts(d.key, d.n, d.grade)) { cells.push({ d, q, f: n, lit: -1 }); n += q.glow.length; } if (!n) return;
      const g = new THREE.BufferGeometry(); for (const k in WIDE) { const a = new THREE.BufferAttribute(new Float32Array(n * WIDE[k]), WIDE[k]); if (k !== 'color' && k !== 'uv') a.setUsage(THREE.DynamicDrawUsage); else for (const e of cells) a.array.set(e.q[k], e.f * WIDE[k]); g.setAttribute(k, a); }
      mesh = new THREE.Mesh(g, model.mat); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = false; mesh.renderOrder = 2; mesh.name = 'flock'; model.root.add(mesh); model.meshes.push(mesh);
    },
    aim(i, x, y) { if (Number.isFinite(x) && Number.isFinite(y)) for (const d of list) if (d.i === i) { d.tx = x; d.ty = y; d.spin = undefined; } },
    fly(tank, acts, dt, t, air) {
      if (dead || !mesh) return; const stops = air?.stops || FREE, tid = tank.id; if (tid !== undefined && flocks.get(tid) !== list) { forget(); flocks.set(id = tid, list); }
      const x = tank.x || 0, y = tank.y || 0; if (cx === null || hypot(cx - x, cy - y) > 1.6) { cx = x; cy = y; for (const d of list) d.fresh = true; } { const e = 1 - Math.exp(-dt * 7.5); cx += (x - cx) * e; cy += (y - cy) * e; } // the whole ring trails the hull a little
      const S = model.root.scale.x || 1, A0 = tank.a || 0, ca = cos(A0), sa = sin(A0), G = mesh.geometry.attributes; c.t = t; w.x = x; w.y = y; w.a = A0;
      let threat = null; { let best = 6; for (const s of air?.shells || []) if (s.k !== 'p') { const dx = x - s.x, dy = y - s.y, l = hypot(dx, dy), v = hypot(s.vx, s.vy) || 1; if (l < best && dx * s.vx + dy * s.vy > 0 && abs(dx * s.vy - dy * s.vx) / v < 1.2) { best = l; threat = atan2(-dy, -dx); } } }
      let j = 0; for (const d of list) { const k = d.kind; d.q = clamp(tank.pas?.[d.j] ?? 1, 0, 1); d.a = acts[d.i] ?? -1; const u = d.u = trip(d.a); if (d.a < 0) d.tx = null;
        w.tx = d.tx ?? x + cos(A0); w.ty = d.tx === null ? y + sin(A0) : d.ty; w.dir = d.tx === null ? tank.ta || 0 : atan2(w.ty - y, w.tx - x);
        // --- where it would like to be
        const th = t * .85 + (d.place || 0) * TAU / spread - d.mate * (k.near ? 0 : .5), px0 = d.x, py0 = d.y; let rate = 9;
        if (k.foot) { const sp = hypot(tank.vx || 0, tank.vy || 0), cand = [[.05, .72], [.05, -.72], [-.75, .1], [.7, -.3]]; let at = cand[2]; for (const q of cand) { const a = x + ca * q[0] - sa * q[1], b = y + sa * q[0] + ca * q[1]; if (!stops(a, b) && !stops(a + .16, b) && !stops(a - .16, b) && !stops(a, b + .16) && !stops(a, b - .16)) { at = q; break; } } d.gx = x + ca * at[0] - sa * at[1] - d.mate * ca * .32; d.gy = y + sa * at[0] + ca * at[1] - d.mate * sa * .32; d.gh = .19 * d.size; rate = 5 + sp; }
        else if (k.guard) { const a = Number.isFinite(tank.ward) ? tank.ward : threat ?? tank.ta ?? 0; /* tank.ward: js/sim.js */ d.ang += wrap(a - d.ang) * min(1, dt * 14); d.gx = x + cos(d.ang) * k.far; d.gy = y + sin(d.ang) * k.far; d.gh = k.h + sin(t * 2.3) * .03; rate = 22; w.dir = d.tx === null ? d.ang : w.dir; }
        else if (k.far) { d.ang = (air?.t ?? t) * SAW_V + max(0, tank.slot || 0) * PI / 2; d.gx = x + cos(d.ang) * k.far; d.gy = y + sin(d.ang) * k.far; d.gh = k.h + sin(t * 3) * .02; rate = 40; }
        else { const r = .98 + .07 * sin(t * .7 + d.seed); d.gx = cx + cos(th) * r; d.gy = cy + sin(th) * r * .97 + SOUTH; d.gh = k.h + sin(t * 2.1 + d.seed) * .055; if (k.near) { const a = t * 2.6 + d.mate * TAU / (1 + d.n); d.gx += cos(a) * k.near; d.gy += sin(a) * k.near; d.gh += sin(a * 1.7) * .06; } } 
        d.want = null; if (d.a >= 0 && k.act) { if (d.mate && !k.flock) { w.tx += .12; w.ty += .12; } k.act(d, u, w); rate = u > 0 ? 24 : rate; }
        if (!k.foot) { d.lift += ((stops(d.x, d.y) ? 1 : 0) - d.lift) * min(1, dt * 9); d.gh += .5 * d.lift; } // over a wall it climbs
        const still = d.fresh; if (still) { d.fresh = false; d.x = d.gx; d.y = d.gy; d.h = d.gh; } else { const e = 1 - Math.exp(-dt * rate); d.x += (d.gx - d.x) * e; d.y += (d.gy - d.y) * e; d.h += (d.gh - d.h) * e; }
        if (k.foot) { const l = hypot(d.x - x, d.y - y); if (l < .66 && u < .1) { const a = l > .01 ? atan2(d.y - y, d.x - x) : A0 + PI / 2; d.x = x + cos(a) * .66; d.y = y + sin(a) * .66; } }
        // --- how it holds itself
        const px = still ? d.x : px0, py = still ? d.y : py0;
        const vx = dt > 0 ? (d.x - px) / dt : 0, vy = dt > 0 ? (d.y - py) / dt : 0, sp = hypot(vx, vy), e = min(1, dt * 9); d.vx += (vx - d.vx) * e; d.vy += (vy - d.vy) * e; const v = hypot(d.vx, d.vy);
        const face = d.want !== null ? d.want : k.guard ? d.ang : k.face === 'out' ? atan2(d.y - cy - SOUTH, d.x - cx) : k.face === 'aim' ? (tank.ta || 0) + sin(t * .8) * .35 : v > .12 ? atan2(d.vy, d.vx) : d.head, da = wrap(face - d.head); d.head += da * min(1, dt * (d.want !== null ? 20 : 9));
        const b = min(1, dt * 6), f = cos(d.head) * d.vx + sin(d.head) * d.vy, side = -sin(d.head) * d.vx + cos(d.head) * d.vy; d.bank += ((k.foot || k.guard ? 0 : clamp(da * 1.6 + side * .12, -.6, .6) + (k.face === 'fly' ? .16 : 0)) - d.bank) * b; d.pitch += ((k.foot ? 0 : clamp(-f * .07, -.35, .35)) - d.pitch) * b;
        if (k.foot) { d.walk += v * dt * 1.6; d.pace += (min(1, v * 1.6) - d.pace) * min(1, dt * 10); }
        // --- the weight on its chain, the wire of the saw
        const lh = d.head, cw = cos(lh), sw = sin(lh);
        if (d.key === 'flail') { if (d.a >= 0) { if (d.spin === undefined) d.spin = w.dir; d.spin += CHAIN_V * dt; } else if (u <= 0) d.spin = undefined; const R = d.a >= 0 ? CHAIN_R * min(1, d.a * 8) * min(1, (1 - d.a) * 6) : 0, sg = d.spin ?? 0; const hx = d.x - d.vx * .05 + sin(t * 2.2) * .03, hy = d.y - d.vy * .05 + cos(t * 1.8) * .03, m = min(1, R / .6); d.wx = lerp(hx, x + cos(sg) * R, m); d.wy = lerp(hy, y + sin(sg) * R, m); d.wh = lerp(d.h - .27, .32, m); const dx = (d.wx - d.x) / d.size, dy = (d.wy - d.y) / d.size; d.weight[0] = dx * cw + dy * sw; d.weight[1] = (d.wh - d.h) / d.size; d.weight[2] = -dx * sw + dy * cw; }
        else if (d.key === 'spindle') { const dx = (x - d.x) / d.size, dy = (y - d.y) / d.size; d.weight[0] = dx * cw + dy * sw; d.weight[1] = 0; d.weight[2] = -dx * sw + dy * cw; }
        // --- into the mesh, which hangs on the hull and turns with it
        const lx = (d.x - x) / S, lz = (d.y - y) / S, level = d.key === 'flail' || d.key === 'spindle', gone = k.away && d.a >= 0; const s = d.size * (gone ? .0001 : 1) / S; A.compose(P.set(lx * ca + lz * sa, d.h / S, -lx * sa + lz * ca), Q.setFromEuler(Y.set(level ? 0 : d.bank, A0 - d.head, level ? 0 : d.pitch)), Z.set(s, s, s));
        c.q = d.q; c.a = d.a; c.u = u; c.d = d;
        for (; j < cells.length && cells[j].d === d; j++) { const { q, f } = cells[j]; reset(q.p); if (q.pose) q.pose(o, c); const m = q.pose ? place().premultiply(A) : A; write(q, m, { position: G.position.array, normal: G.normal.array }, f); const l = Math.round(o.glow * 24) / 24; if (l !== cells[j].lit) { cells[j].lit = l; const a = G.glow.array; for (let i = 0; i < q.glow.length; i++) a[f + i] = q.glow[i] * l; G.glow.needsUpdate = true; } }
      }
      G.position.needsUpdate = G.normal.needsUpdate = true;
    },
    /** Shadows and lights, through the pools of js/fx.js. mine: this player's own; a friend's flock glows less. */
    shine(fx, mine, t) {
      for (const d of list) { if (d.kind.away && d.a >= 0) continue; const s = d.size * (d.key === 'crow' ? .15 : d.kind.bird ? .18 : .24), up = !d.kind.foot, y = up ? max(.05, d.h - .1) : .031; if (up) fx.glyph(fx.G_DOT, d.x + .05, .029, d.y + .04, s, NONE, 0, .5, .4);
        fx.glyph(fx.G_DOT, d.x, y, d.y, s * 1.2, NONE, 0, .5, .5); // a dark breath behind it keeps its edge on pale ground
        const k = (d.q >= .99 ? .75 + .15 * sin(t * 4 + d.seed) : .15 + .2 * d.q) * (mine ? 1 : .45) * (d.mate ? .7 : 1); fx.glyph(fx.G_POOL, d.x, y + .002, d.y, s * (mine ? 1.75 : 1.4), LIGHT[d.grade], k); if (d.key === 'flail') fx.glyph(fx.G_POOL, d.wx, max(.05, d.wh - .08), d.wy, .26 + .3 * d.u, HOT, .5 + .5 * d.u); }
    },
    stats: () => ({ draws: mesh ? 1 : 0, tris: mesh ? mesh.geometry.attributes.position.count / 3 : 0 }),
    dispose() { if (dead) return; strip(); forget(); dead = true; list = []; },
  };
}
const NONE = new THREE.Color(0), HOT = new THREE.Color(0xff7a28), LIGHT = [0xffe2ae, 0x4fb4ff, 0xc060ff, 0xffa01e].map(c => new THREE.Color(c).multiplyScalar(1.2)) /* as in js/pickups.js */;
