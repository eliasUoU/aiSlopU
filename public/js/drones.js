// Passive arms: one kind per key in PASSIVES (js/items.js). Most are bolted to the hull or the turret; three keep a place of their own because the rules need one there: the tracked charge drives beside the hull, the wire plane circles on its line, the swinging
// shield stands where danger comes from. Rules: js/sim.js. js/gear.js owns one set per tank.
//
// A kind: { dur: seconds of motion when it goes off, on: 'h' hull | 't' turret, at(S): place on it in tank space (SITES in js/parts.js), make(b, n) } or, off the hull, { foot | far | guard }. away: gone while it is at work, js/shots.js shows it then.
// b.still(fn(kit)), b.part(place, fn(kit), pose(o, c)). c in poses: t, q charge 0..1, a 0..1 through its motion or -1, u how far it is into it, d the piece: d.aim turn towards its target seen from its mount, d.to [x, y, z] vector to what hangs from it or what it reaches for.
// Cost: all of it is one mesh per tank, posed on the CPU. It wears the tank's own steel, so nothing new compiles.
// dronePos(tank id, key): where that piece is now, for effects that start there (js/shots.js).
import * as THREE from 'three';
import { PASSIVES } from './items.js';
import { SPINDLE } from './const.js';
import { PI, TAU, sin, cos, abs, min, max, hypot, atan2, lerp, clamp, hash, box, latheX, lathe, cyl, ball, prism } from './kit.js';
import { SITES, GKit, STEEL, DARK, BARE, RUB, OAK, OAKD, BRASS, COPPER, RED, YELLOW, WHITE, OLIVE, OLIVED, CANVAS, GREY, ROPE, LEATHER, bx, rod, hoop, can, chest, bottle, reel, rocket, fire, trackedCharge, planeBody, airscrew, solid } from './parts.js';

const CHAIN_R = 1.2, CHAIN_V = 8;           // the chain flail's circle, as in js/sim.js
const SAW_R = SPINDLE.r, SAW_V = SPINDLE.v; // the wire plane runs with the clock of the game, a quarter on per player: as sawAt in js/sim.js
const smooth = u => u * u * (3 - 2 * u), trip = (a, i = .3, o = .66) => a < 0 ? 0 : a < i ? smooth(a / i) : a < o ? 1 : smooth(max(0, (1 - a) / (1 - o))), wrap = a => atan2(sin(a), cos(a)), kick = a => a < 0 ? 0 : Math.exp(-a * 5);
/** Stretches a part that is one unit long in x along the vector v. */
const span = (o, v) => { const l = hypot(v[0], v[1], v[2]) || .001; o.sx = l; o.ry = -atan2(v[2], v[0]); o.rz = Math.asin(clamp(v[1] / l, -1, 1)); };
const chain = (b, p, n, r) => b.part(p, k => { for (let i = 0; i < n; i++) k.add(box(1.05 / n, r * (i % 2 ? .7 : 2), r * (i % 2 ? 2 : .7), { c: 0 }), i % 2 ? STEEL : DARK, { p: [(i + .5) / n, -r, 0] }); }, (o, c) => { if (c.d.loose) o.show = false; span(o, c.d.to); });

export const DRONES = {
  rattle: { dur: .7, on: 't', at: S => [.075, S.tt, .0], // a belt-fed machine gun on a pintle; turns to what it shoots down
    make(b, n) { b.still(k => { k.add(cyl(.032, .026, .012, 10), STEEL); k.add(cyl(.011, .011, .055, 7), DARK); });
      const m = n > 1 ? 2 : 1; b.part([0, .055, 0], k => { for (let i = 0; i < m; i++) { const z = (i - (m - 1) / 2) * .05; bx(k, .15, .036, .03, DARK, -.01, 0, z); k.add(latheX([[.065, .0125], [.175, .0125], [.18, .008], [.25, .008], [.25, .011], [.27, .011], [.27, 0]], 8), STEEL, { p: [0, .02, z] }); rod(k, [-.09, .018, z - .012], [-.115, .018, z - .012], .005, OAKD, 5); rod(k, [-.09, .018, z + .012], [-.115, .018, z + .012], .005, OAKD, 5); }
        bx(k, .062, .05, .045, OLIVE, 0, -.02, m * .025 + .026); bx(k, .012, .012, .05, BRASS, .0, .03, m * .025 + .005); if (n > 1) k.p(box(.012, .1, .2, { c: .004 }), { p: [.09, -.03, 0], r: [0, 0, .12] }); if (n > 2) bx(k, .062, .05, .045, OLIVE, 0, -.02, -m * .025 - .026); }, (o, c) => { o.ry = -c.d.aim; o.rz = .03; if (c.a >= 0 && c.a < .55) o.x -= .01 * abs(sin(c.t * 60)); });
      b.part([0, .075, 0], k => { for (let i = 0; i < m; i++) fire(k, .27, 0, (i - (m - 1) / 2) * .05, .11, .022, [0, 0, -PI / 2]); }, (o, c) => { o.show = c.a >= 0 && c.a < .55 && sin(c.t * 60) > -.2; o.ry = -c.d.aim; }); } },

  flail: { dur: 2, on: 't', at: S => [-.125, S.tt, 0], // a driven hub on the roof: it swings an iron weight on a chain once round the hull
    make(b, n) { const r = .046 + n * .008; b.still(k => { k.add(cyl(.05, .042, .03, 12), DARK); k.add(cyl(.018, .018, .075, 8), STEEL); }); b.part([0, .07, 0], k => { k.add(cyl(.032, .032, .026, 10), STEEL); bx(k, .07, .016, .022, DARK, .025, .004, 0); }, (o, c) => { o.ry = -atan2(c.d.to[2], c.d.to[0]); });
      chain(b, [0, .083, 0], 18, .011);
      b.part([0, .083, 0], k => { k.add(ball(r, 10, 7), DARK); hoop(k, r * .5, .009, STEEL, [0, r * .95, 0], [0, 0, 0], 9); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, y = i % 2 ? .45 : -.35; k.add(new THREE.ConeGeometry(.012, .026, 5), BARE, { p: [cos(a) * r * .95, y * r, sin(a) * r * .95], r: [0, -a, -PI / 2] }); } }, (o, c) => { const q = c.d.to; o.x += q[0]; o.y += q[1]; o.z += q[2]; o.ry = -atan2(q[2], q[0]); }); } },

  crow: { dur: 1.9, on: 'h', away: true, at: S => [S.dx[0] + .1, S.dk, -.11], // a radio plane on its launch rail; js/shots.js flies it to its target and back in the same 1.9 s
    make(b, n) { b.still(k => { for (const z of [-.028, .028]) rod(k, [-.1, .02, z], [.12, .085, z], .006, STEEL, 5); for (const [x, y] of [[-.07, .028], [.02, .055], [.1, .078]]) for (const z of [-.028, .028]) rod(k, [x, 0, z], [x, y, z], .005, DARK, 4); bx(k, .045, .035, .05, OLIVED, -.09, 0, .0); if (n > 1) can(k, .02, .1, CANVAS, .03, .02, 0, 8); if (n > 2) can(k, .02, .1, CANVAS, -.03, .02, 0, 8); });
      b.part([.0, .115, 0], k => { planeBody(k, .92); }, (o, c) => { o.show = c.a < 0; o.rz = .29; }); b.part([.106, .147, 0], k => airscrew(k, .06), (o, c) => { o.show = c.a < 0; o.rx = c.q > .97 ? c.t * 30 : .5; }); } },

  bellows: { dur: 1.1, on: 't', at: S => [.03, S.tt - .055, 0], // two banks of blast charges in throwers, one on each cheek of the turret
    make(b, n) { for (const s of [1, -1]) b.part([.0, 0, 0], k => { const S = SITES[b.cls]; k.group([0, 0, s * (S.tw + .012)], [s * .75, 0, 0], () => { bx(k, .15, .03, .03, DARK, .0, -.005, 0); for (let i = 0; i < 3 + (n > 1); i++) { const x = (i - (n > 1 ? 1.5 : 1)) * .043; k.add(cyl(.0195, .0185, .075, 9), OLIVE, { p: [x, .012, 0] }); k.add(cyl(.0165, .0165, .012, 8), n > 2 ? RED : 0x7a6a3a, { p: [x, .083, 0] }); } }); }, (o, c) => { o.y -= .02 * kick(c.a); o.x -= .025 * kick(c.a); }); } },

  lamp: { dur: 0, on: 't', at: S => [.06, S.tt, -S.tw + .055], // a searchlight in a yoke
    make(b, n) { const r = .045 + n * .007; b.still(k => { k.add(cyl(.024, .02, .014, 9), DARK); for (const s of [1, -1]) rod(k, [0, .01, s * .015], [0, .02 + r, s * (r + .008)], .006, STEEL, 5); }); b.part([0, .024 + r, 0], k => { k.p(latheX([[-r * .9, 0], [-r * .85, r * .55], [-r * .3, r * .95], [r * .55, r], [r * .6, r * 1.08], [r * .72, r * 1.08], [r * .72, r * .9]], 14)); k.light(cyl(r * .9, r * .9, .004, 14), { p: [r * .62, 0, 0], r: [0, 0, -PI / 2], c: 0xfff0c8, g: 1.5 }); for (const z of [-.4, 0, .4]) k.add(box(.004, r * 1.7, .004, { c: 0 }), DARK, { p: [r * .72, -r * .85, z * r] }); rod(k, [-r * .8, 0, 0], [-r * 1.3, -r * .6, 0], .005, RUB, 4); }, (o, c) => { o.ry = sin(c.t * .8) * .08; o.rz = -.06; o.glow = .95 + .05 * sin(c.t * 31); }); } },

  dripper: { dur: .9, on: 'h', at: S => [S.tail - .012, S.ty + .03, -.12], // sticky bombs in a rack at the tail and the spring arm that throws them
    make(b, n) { const bomb = (k, x, y, z) => { k.add(ball(.026, 8, 6), 0x2e2f22, { p: [x, y, z] }); k.add(cyl(.008, .008, .03, 5), OAK, { p: [x, y + .02, z] }); }; b.still(k => { bx(k, .07, .012, .15, OAKD, -.035, 0, 0); for (const z of [-.07, .07]) bx(k, .07, .03, .01, OAKD, -.035, .01, z); bx(k, .01, .03, .15, OAKD, -.068, .01, 0); for (let i = 0; i < 1 + n; i++) bomb(k, -.035, .036, (i - n / 2) * .046); });
      b.part([-.0, .05, .1], k => { rod(k, [0, 0, 0], [-.1, .05, 0], .008, STEEL, 5); k.add(lathe([[0, 0], [.024, .008], [.03, .022]], 9), DARK, { p: [-.105, .045, 0] }); }, (o, c) => { o.rz = c.a >= 0 ? -1.5 * kick(c.a * .5) : 0; }); b.part([-.105, .125, .1], k => bomb(k, 0, 0, 0), (o, c) => { o.show = c.a < 0 && c.q > .8; }); } },

  mirror: { dur: .8, on: 'h', at: S => [S.tail - .02, S.ty, 0], // a slab of hard steel set at a slant behind the engine: rounds from behind glance off upwards
    make(b, n) { b.part([-.03, -.03, 0], k => { k.p(solid([[-.05, -.05, -.21], [.055, .15 + n * .008, -.19], [.055, .15 + n * .008, .19], [-.05, -.05, .21]], [[-.028, -.055, -.21], [.075, .145 + n * .008, -.19], [.075, .145 + n * .008, .19], [-.028, -.055, .21]], .004)); for (const z of [-.13, 0, .13]) k.group([.0, .05, z], [0, 0, -.48], () => bx(k, .006, .17 + n * .006, .02, STEEL, -.012, -.085, 0)); for (let i = 0; i < 1 + n; i++) k.group([-.0, .03, (i - n / 2) * .1 + .02], [0, 0, -.48], () => bx(k, .003, .004, .06, BARE, -.0155, (i % 2) * .05, 0, [.35, 0, 0])); }, (o, c) => { o.rz = -.12 * kick(c.a) * cos(c.a * 26); o.x += .03 * kick(c.a); }); b.still(k => { for (const z of [-.12, .12]) { rod(k, [.02, .04, z], [-.035, -.01, z], .01, DARK, 6); rod(k, [.02, .08, z], [.02, .1, z], .008, DARK, 5); } }); } },

  stitcher: { dur: 1.6, on: 'h', at: S => [-.13, S.ft, -S.fz], // welding bottles, hose and torch. At work the torch lies on the plate and sparks
    make(b, n) { b.still(k => { bottle(k, .2, .023, 0x3e5a6a, [-.1, .026, -.022]); bottle(k, .2, .023, 0x7a2f24, [-.1, .026, .026]); if (n > 1) bottle(k, .19, .02, GREY, [-.1, .062, .002]); for (const x of [-.055, .045]) bx(k, .012, .05, .102, DARK, x, .002, .002); hoop(k, .034, .006, RUB, [.125, .008, 0], [PI / 2, 0, 0], 12); hoop(k, .026, .006, RUB, [.128, .017, .003], [PI / 2, 0, 0], 11); });
      b.part([.1, .03, .0], k => { rod(k, [0, 0, 0], [.06, .012, .0], .006, BRASS, 5); rod(k, [.06, .012, 0], [.085, -.012, 0], .004, COPPER, 5); }, (o, c) => { o.y += .015 * c.u * (1 + sin(c.t * 9)); o.ry = c.u * sin(c.t * 5) * .5; }); b.part([.19, .02, .0], k => { k.light(ball(.014, 6, 4), { c: 0xdfeaff, g: 2.2 }); for (let i = 0; i < 6; i++) k.light(box(.045, .004, .004, { c: 0 }), { r: [0, i * 1.05, .5], p: [cos(i * 1.05) * .03, .012, -sin(i * 1.05) * .03], c: 0xffd890, g: 1.6 }); }, (o, c) => { o.show = c.u > .6 && sin(c.t * 52) > -.2; o.ry = c.t * 40; }); } },

  hive: { dur: 1.4, on: 't', at: S => [-.02, S.tt - .05, S.tw + .042], // light rockets in a rack on the turret side: they leave it one by one, js/shots.js flies them
    make(b, n) { const m = 1 + n, cols = 2, rows = Math.ceil(m / 2); b.still(k => { k.p(box(.17, .012, .088, { c: .003 }), { p: [0, -.012, 0] }); k.p(box(.17, .012, .088, { c: .003 }), { p: [0, rows * .042 + .002, 0] }); for (const z of [-.041, 0, .041]) k.p(box(.17, rows * .042 + .012, .007, { c: 0 }), { p: [0, -.006, z] }); rod(k, [0, .0, -.04], [0, -.01, -.085], .01, DARK, 6); });
      for (let i = 0; i < m; i++) b.part([-.1, .021 + (i / cols | 0) * .042, (i % 2 ? .021 : -.021)], k => rocket(k, .21, .016, 0x5b5d40, [0, 0, 0]), (o, c) => { if (c.a >= 0) { const q = c.a * 5 - i * .5; o.show = q < 0; } else if (c.q < .5) o.show = c.q * 2 * m > i; }); } },

  toller: { dur: 1.2, on: 't', at: S => [S.tr + .06, S.tt, -.075], // a wide short thrower for stun charges on the turret's back edge
    make(b, n) { const r = .038 + n * .004; b.still(k => { k.add(cyl(.045, .04, .016, 10), DARK); for (const s of [1, -1]) k.add(prism([[-.025, 0], [.025, 0], [.008, .055], [-.008, .055]], .008, { c: 0 }), STEEL, { p: [0, .012, s * (r + .008) + .004], r: [-PI / 2, 0, 0], s: [1, -1, 1] }); }); b.part([0, .055, 0], k => k.group([0, 0, 0], [0, 0, 1.15], () => { k.p(latheX([[-.045, 0], [-.04, r * .8], [-.02, r], [.075, r], [.075, r * 1.15], [.095, r * 1.15], [.095, r * .85], [.05, r * .85]], 13)); k.add(ball(r * .8, 9, 6), 0x6b6b50, { p: [.05, 0, 0] }); }), (o, c) => { o.y -= .025 * kick(c.a); o.rz = .08 * kick(c.a); }); } },

  magpie: { dur: 1.2, on: 'h', at: S => [S.dx[0] + .06, S.dk, S.dw - .06], // a jib with a winch: the hook runs out, takes hold and comes home
    make(b, n) { const L = .24 + n * .02, tip = [L * .86, .2]; b.still(k => { k.add(cyl(.036, .03, .018, 10), DARK); k.add(cyl(.014, .012, .13, 8), STEEL); }); const turn = (o, c) => { o.ry = -c.d.aim; };
      b.part([0, .0, 0], k => { rod(k, [0, .055, 0], [tip[0], tip[1], 0], .0105, YELLOW, 6); rod(k, [0, .128, 0], [tip[0], tip[1], 0], .004, DARK, 4); rod(k, [0, .128, 0], [-.05, .03, 0], .005, STEEL, 4); reel(k, .024, .05, ROPE, -.042, .04, 0); can(k, .014, .012, DARK, tip[0], tip[1], 0, 9); }, turn);
      b.part([0, 0, 0], k => k.add(cyl(.0035, .0035, 1, 4), DARK, { r: [0, 0, -PI / 2] }), (o, c) => { const a = -c.d.aim, x = tip[0] * cos(a), z = -tip[0] * sin(a); o.x += x; o.y += tip[1]; o.z += z; const u = c.u, q = c.d.to; span(o, u > .02 ? [(q[0] - x) * u, lerp(-.08, q[1] - tip[1], u), (q[2] - z) * u] : [.001, -.08, 0]); });
      b.part([0, 0, 0], k => { k.add(ball(.012, 6, 4), YELLOW); k.add(new THREE.TorusGeometry(.015, .005, 4, 9, 4.4), STEEL, { p: [0, -.022, 0], r: [0, 0, 2.2] }); }, (o, c) => { const a = -c.d.aim, x = tip[0] * cos(a), z = -tip[0] * sin(a), u = c.u, q = c.d.to; o.x += lerp(x, q[0], u); o.y += lerp(tip[1] - .085, q[1], u); o.z += lerp(z, q[2], u); }); } },

  hound: { dur: 3, foot: true, away: true, // a tracked demolition charge that keeps beside the hull. The one that runs at a target is a shell; this one is back a little later
    make(b, n) { b.still(k => { trackedCharge(k, -.0, OLIVE); if (n > 1) bx(k, .05, .03, .05, OLIVED, .03, .115, 0); if (n > 2) bx(k, .13, .012, .15, OAKD, -.02, .125, 0); }); b.part([-.09, .117, .03], k => k.add(cyl(.003, .0015, .16, 4), DARK), (o, c) => { o.rz = .15 + sin(c.t * 11) * .08 * c.d.pace; }); } },

  spindle: { dur: .6, far: SAW_R, // a small plane on a control line, always in the air: whatever is lower than a tank it cuts to pieces
    make(b, n) { b.still(k => { planeBody(k, 1); if (n > 1) k.add(cyl(.02, .016, .05, 7), OLIVED, { p: [.0, -.045, 0], r: [0, 0, 1.57] }); }); b.part([.122, 0, 0], k => { airscrew(k, .085); k.add(cyl(.083, .083, .002, 16), 0x9a9482, { r: [0, 0, PI / 2], s: [1, 1, 1], p: [.001, 0, 0] }); }, (o, c) => { o.rx = c.t * 47; });
      b.part([.03, .0, 0], k => k.add(cyl(.0045, .0045, 1, 3), 0x1b1b19, { r: [0, 0, -PI / 2] }), (o, c) => { if (c.d.loose) o.show = false; else span(o, c.d.to); }); } },

  warden: { dur: .7, guard: true, far: .69, // a plate on two arms that runs round the hull on the turret ring: it stands where danger comes from
    make(b, n) { const w = .17 + n * .012, h = .21 + n * .012; b.still(k => { k.p(solid([[.0, 0, -w], [.0, 0, w], [-.035, h, w * .86], [-.035, h, -w * .86]], [[.02, 0, -w], [.02, 0, w], [-.015, h, w * .86], [-.015, h, -w * .86]], .005)); for (const z of [-.1, .1]) { k.p(box(.014, h * .84, .024, { c: 0 }), { p: [-.018, .016, z], r: [0, 0, .165] }); if (!b.loose) rod(k, [-.03, .1, z], [-.36, .06, z * .8], .012, DARK, 6); } bx(k, .012, .02, w * 1.5, STEEL, -.03, .09, 0); bx(k, .004, .035, w * 2, YELLOW, .019, .0, 0); }); } },
};
const kindOf = key => DRONES[key] || DRONES.rattle;

// ---------------------------------------------------------------- finished parts, kept
const cache = new Map(), flat = d => { const o = {}; for (const k in d) o[k] = new Float32Array(d[k]); return o; };
function parts(key, n, cls) {
  const id = key + n + cls; let e = cache.get(id); if (e) return e; e = []; const still = new GKit(0xffc890);
  kindOf(key).make({ cls, still: fn => fn(still), part(p, fn, pose) { const k = new GKit(0xffc890); fn(k); e.push({ p, pose, ...flat(k.d) }); } }, n); if (still.d.glow.length) e.unshift({ p: [0, 0, 0], pose: null, ...flat(still.d) }); cache.set(id, e); return e;
}
const WIDE = { position: 3, normal: 3, color: 3, glow: 1, uv: 2 }, BIG = { hound: [1.1, 1.2, 1.3], spindle: [1.15, 1.25, 1.35], warden: [1, 1.05, 1.1] };

// ---------------------------------------------------------------- where they are, for whoever asks
const sets = new Map(), HOME = { x: 0, y: 0, h: .5, a: 0, wx: 0, wy: 0, wh: .3 };
/** The first piece of a kind: { x, y, h, a: heading, wx, wy, wh: what hangs from it (the flail's weight) } in cells, or null. Changes as it moves; do not keep it. */
export const dronePos = (id, key) => { const f = sets.get(id), d = f && f.find(q => q.key === key); return d ? Object.assign(HOME, { x: d.x, y: d.y, h: d.h, a: d.head, wx: d.wx, wy: d.wy, wh: d.wh }) : null; };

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

/** One piece on its own, off the tank: plain arrays like those of looseArrays in js/gear.js. */
export function looseDrone(key) {
  const l = parts(key, 1, 0), n = l.reduce((s, q) => s + q.glow.length, 0), out = {}; for (const k in WIDE) out[k] = new Float32Array(n * WIDE[k]);
  Object.assign(c, { t: .42, q: 1, a: -1, u: 0, d: { walk: 0, pace: 0, aim: 0, loose: true, to: key === 'flail' ? [-.12, -.04, 0] : [.1, 0, 0] } }); let f = 0;
  for (const q of l) { reset(q.p); if (q.pose) q.pose(o, c); if (o.show) write(q, place(), out, f); for (let i = 0; i < q.glow.length; i++) out.glow[f + i] = q.glow[i] * (q.glow[i] < 0 ? 1 : o.glow); out.color.set(q.color, f * 3); out.uv.set(q.uv, f * 2); f += q.glow.length; }
  return out;
}

const FREE = () => false;
/** The passive arms of one tank. deck(p, pg, tank): which. fly(tank, acts, dt, t, air): once a frame; air = { stops(x, y): is there a wall, shells, t: the clock of the game }. aim(i, x, y): where passive i has just struck. */
export function createFlock(model) {
  let list = [], mesh = null, cells = [], id = null, dead = false; const S = SITES[model.cls] || SITES[0];
  const strip = () => { if (!mesh) return; mesh.removeFromParent(); mesh.geometry.dispose(); const i = model.meshes.indexOf(mesh); if (i >= 0) model.meshes.splice(i, 1); mesh = null; };
  const forget = () => { if (id !== null && sets.get(id) === list) sets.delete(id); };
  return {
    get list() { return list; },
    deck(p, pg, tank) {
      forget(); const old = list; list = []; cells = []; strip(); if (dead) return;
      p.forEach((i, j) => { const q = PASSIVES[i]; if (!q) return; const n = clamp(pg[j] || 1, 1, 3), was = old.find(o => o.key === q.key), d = { key: q.key, kind: kindOf(q.key), i, j, n, x: tank.x || 0, y: tank.y || 0, h: .4, head: tank.a || 0, aim: 0, a: -1, q: 1, u: 0, ang: 0, v: 0, walk: 0, pace: 0, wx: 0, wy: 0, wh: .3, to: [.1, 0, 0], tx: null, ty: 0, fresh: true, size: (BIG[q.key] || [])[n - 1] || 1 };
        if (was) Object.assign(d, { x: was.x, y: was.y, h: was.h, head: was.head, aim: was.aim, ang: was.ang, fresh: false }); list.push(d); });
      let n = 0; for (const d of list) for (const q of parts(d.key, d.n, model.cls || 0)) { cells.push({ d, q, f: n, lit: -1 }); n += q.glow.length; } if (!n) return;
      const g = new THREE.BufferGeometry(); for (const k in WIDE) { const a = new THREE.BufferAttribute(new Float32Array(n * WIDE[k]), WIDE[k]); if (k !== 'color' && k !== 'uv') a.setUsage(THREE.DynamicDrawUsage); else for (const e of cells) a.array.set(e.q[k], e.f * WIDE[k]); g.setAttribute(k, a); }
      mesh = new THREE.Mesh(g, model.mat); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = false; mesh.renderOrder = 2; mesh.name = 'flock'; model.root.add(mesh); model.meshes.push(mesh);
    },
    aim(i, x, y) { if (Number.isFinite(x) && Number.isFinite(y)) for (const d of list) if (d.i === i) { d.tx = x; d.ty = y; d.spin = undefined; } },
    fly(tank, acts, dt, t, air) {
      if (dead || !mesh) return; const stops = air?.stops || FREE, tid = tank.id; if (tid !== undefined && sets.get(tid) !== list) { forget(); sets.set(id = tid, list); }
      const x = tank.x || 0, y = tank.y || 0, K = model.root.scale.x || 1, A0 = tank.a || 0, ca = cos(A0), sa = sin(A0), tr = model.turret ? model.turret.rotation.y : A0 - (tank.ta || 0), back = model.inner?.position.x || 0, G = mesh.geometry.attributes; c.t = t;
      let threat = null; { let best = 6; for (const s of air?.shells || []) if (s.k !== 'p') { const dx = x - s.x, dy = y - s.y, l = hypot(dx, dy), v = hypot(s.vx, s.vy) || 1; if (l < best && dx * s.vx + dy * s.vy > 0 && abs(dx * s.vy - dy * s.vx) / v < 1.2) { best = l; threat = atan2(-dy, -dx); } } }
      let j = 0; for (const d of list) { const k = d.kind; d.q = clamp(tank.pas?.[d.j] ?? 1, 0, 1); d.a = acts[d.i] ?? -1; d.u = trip(d.a); if (d.a < 0) d.tx = null;
        if (hypot(d.x - x, d.y - y) > 4) d.fresh = true; let base = A0; // base: the way its own +X looks in the world
        if (k.on) { // bolted on
          const p = k.at(S), T = k.on === 't'; base = T ? A0 - tr : A0; const px = p[0] + (T ? back : 0), cb = cos(base), sb = sin(base); d.x = x + (px * cb - p[2] * sb) * K; d.y = y + (px * sb + p[2] * cb) * K; d.h = p[1] * K;
          const want = d.tx === null ? 0 : wrap(atan2(d.ty - d.y, d.tx - d.x) - base); d.aim += wrap(want - d.aim) * min(1, dt * (d.a >= 0 ? 22 : 5)); d.head = base + d.aim;
          if (T) A.makeRotationY(tr).multiply(B.makeTranslation(px, p[1], p[2])); else A.makeTranslation(p[0], p[1], p[2]);
          let gx, gy, gh; // where its line leads
          if (d.key === 'flail') { if (d.a >= 0) { if (d.spin === undefined) d.spin = d.tx === null ? tank.ta || 0 : atan2(d.ty - y, d.tx - x); d.spin += CHAIN_V * dt; } else d.spin = undefined; const m = d.a >= 0 ? min(1, d.a * 8) * min(1, (1 - d.a) * 6) : 0, hx = x + cos(base) * (S.tr - .055) * K, hy = y + sin(base) * (S.tr - .055) * K, g = d.spin ?? 0; gx = d.wx = lerp(hx, x + cos(g) * CHAIN_R, m); gy = d.wy = lerp(hy, y + sin(g) * CHAIN_R, m); gh = d.wh = lerp((S.tt - .06) * K, .34, m); }
          else { gx = d.tx ?? d.x + cos(base) * .3; gy = d.tx === null ? d.y + sin(base) * .3 : d.ty; gh = .25; }
          const dx = (gx - d.x) / K, dy = (gy - d.y) / K; d.to[0] = dx * cb + dy * sb; d.to[1] = (gh - d.h) / K - (d.key === 'flail' ? .083 : 0); d.to[2] = -dx * sb + dy * cb;
        } else { // keeps its own place
          const x0 = d.x, y0 = d.y; let gx, gy, gh = .3, rate = 40, face = d.head;
          if (k.foot) { const sp = hypot(tank.vx || 0, tank.vy || 0), cand = [[.05, .72], [.05, -.72], [-.8, .1], [.7, -.3]]; let at = cand[2]; for (const q of cand) { const a = x + ca * q[0] - sa * q[1], b = y + sa * q[0] + ca * q[1]; if (!stops(a, b) && !stops(a + .16, b) && !stops(a - .16, b) && !stops(a, b + .16) && !stops(a, b - .16)) { at = q; break; } } gx = x + ca * at[0] - sa * at[1]; gy = y + sa * at[0] + ca * at[1]; gh = .012; rate = 5 + sp; }
          else if (k.guard) { const a = Number.isFinite(tank.ward) ? tank.ward : threat ?? tank.ta ?? 0; /* tank.ward: js/sim.js */ d.ang += wrap(a - d.ang) * min(1, dt * 14); if (d.fresh) d.ang = a; const r = k.far - .05 * kick(d.a); gx = x + cos(d.ang) * r; gy = y + sin(d.ang) * r; gh = .13; }
          else { d.ang = (air?.t ?? t) * SAW_V + max(0, tank.slot || 0) * PI / 2; gx = x + cos(d.ang) * k.far; gy = y + sin(d.ang) * k.far; gh = .52 + sin(t * 3) * .03; }
          const first = d.fresh; if (first) { d.fresh = false; d.x = gx; d.y = gy; d.h = gh; } else { const e = 1 - Math.exp(-dt * rate); d.x += (gx - d.x) * e; d.y += (gy - d.y) * e; d.h += (gh - d.h) * e; }
          if (k.foot) { const l = hypot(d.x - x, d.y - y); if (l < .7) { const a = l > .01 ? atan2(d.y - y, d.x - x) : A0 + PI / 2; d.x = x + cos(a) * .7; d.y = y + sin(a) * .7; } }
          if (k.guard) { d.x = gx; d.y = gy; }
          const vx = dt > 0 && !first ? (d.x - x0) / dt : 0, vy = dt > 0 && !first ? (d.y - y0) / dt : 0, v = hypot(vx, vy); d.v += (v - d.v) * min(1, dt * 9); if (k.foot) { d.pace += (min(1, d.v * 1.6) - d.pace) * min(1, dt * 10); if (v > .15) face = atan2(vy, vx); d.head += wrap(face - d.head) * min(1, dt * 7); } else d.head = k.guard ? d.ang : d.ang + PI / 2 + .12;
          base = d.head; const s = d.size / K, lx = (d.x - x) / K, lz = (d.y - y) / K; A.compose(P.set(lx * ca + lz * sa, d.h / K, -lx * sa + lz * ca), Q.setFromEuler(Y.set(k.far === SAW_R ? .3 : 0, A0 - d.head, 0)), Z.set(s, s, s));
          if (k.far === SAW_R) { const dx = (x - d.x) / d.size, dy = (y - d.y) / d.size, cb = cos(base), sb = sin(base), q = -dx * sb + dy * cb; d.to[0] = dx * cb + dy * sb - .03; { const w = sin(.3), e = cos(.3), Yv = -.08, Zv = q; d.to[1] = Yv * e + Zv * w; d.to[2] = Zv * e - Yv * w; } } // seen from the banked machine
        }
        if (k.foot && k.away && d.a >= 0) A.scale(Z.set(.0001, .0001, .0001));
        c.q = d.q; c.a = d.a; c.u = d.u; c.d = d;
        for (; j < cells.length && cells[j].d === d; j++) { const { q, f } = cells[j]; reset(q.p); if (q.pose) q.pose(o, c); const m = q.pose ? place().premultiply(A) : A; write(q, m, { position: G.position.array, normal: G.normal.array }, f); const l = Math.round(o.glow * 24) / 24; if (l !== cells[j].lit) { cells[j].lit = l; const a = G.glow.array; for (let i = 0; i < q.glow.length; i++) a[f + i] = q.glow[i] < 0 ? q.glow[i] : q.glow[i] * l; G.glow.needsUpdate = true; } }
      }
      G.position.needsUpdate = G.normal.needsUpdate = true;
    },
    /** Soft contact shadows of what does not stand on the hull, through the pools of js/fx.js. */
    shine(fx) {
      for (const d of list) { if (d.kind.foot && d.a < 0) fx.glyph(fx.G_DOT, d.x, .03, d.y, .24 * d.size, NONE, 0, .6, .6); else if (d.kind.far === SAW_R) fx.glyph(fx.G_DOT, d.x + .12, .03, d.y + .1, .2, NONE, 0, .4, .35); else if (d.key === 'flail' && d.a >= 0) fx.glyph(fx.G_DOT, d.wx, .03, d.wy, .13, NONE, 0, .5, .5); }
    },
    stats: () => ({ draws: mesh ? 1 : 0, tris: mesh ? mesh.geometry.attributes.position.count / 3 : 0 }),
    dispose() { if (dead) return; strip(); forget(); dead = true; list = []; },
  };
}
const NONE = new THREE.Color(0);
