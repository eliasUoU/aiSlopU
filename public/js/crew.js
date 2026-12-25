// The people in the tanks: a pool of at most eight small figures who climb out of a killed hull and get as far as they get: always away from the crew's nearest hull.
// A man is .45 cells tall beside a hull of .9: half as large again as true scale, so that he can be seen. Lengths inside a figure are written for one 1.5 times that size and scaled by K; places on the floor are in cells.
// Purely for the eye: no rule, no shell and no network message knows about them. Instanced meshes (tunics, limbs, one for each kind of headgear) and no allocation while they move.
import * as THREE from 'three';
import { PI, TAU, sin, cos, abs, min, max, hypot, lerp, clamp, mixHex, box, prism, ball, dome, cyl, Kit, wornIron } from './kit.js';
import { GRID_W, GRID_H, LIVERY } from './const.js';

const MAX = 8, LIMBS = 5, K = .675, SIZE = 1.36 * K, FAT = 1.5, BODY = .1, HEDGE = '#HxWDC', ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/** Field dress per army: tunic, trousers, headgear and its shape (an index into CAPS). No badges, no marks of rank. */
export const WEAR = {
  trench: [0x6d7466, 0x5a6058, 0x464b43, 1], // field grey, steel helmet
  rime: [0x7d7048, 0x59502f, 0x24221e, 2],   // khaki tunic, padded black tank helmet
  tide: [0x86774a, 0x756840, 0x5d5332, 0],   // khaki drill, round helmet
  dune: [0xb9a578, 0x9c8a62, 0xd8cdb0, 3],   // sand cloth, headcloth
  pyre: [0x74785c, 0x5f644c, 0x54583f, 4],   // grey-green, domed helmet with a leather neck flap
};
export const wearOf = (faction, slot = -1) => slot >= 0 ? [mixHex(LIVERY[slot & 3].main, 0x6f6a4c, .72), 0x55503a, 0x4d4d38, 0] : WEAR[faction] || WEAR.trench; // the crew itself: olive drab with a touch of its own colour
/** Headgear, origin at the brim, in one colour: round helmet; steel helmet with its deep neck guard; padded tank helmet; headcloth; helmet with neck flap. js/deaths.js uses them too. */
export const CAPS = [
  (k, c, F) => { k.add(dome(.066, 9, 4), c, { ...F, s: [1.06, .95, 1] }); k.add(cyl(.078, .066, .012, 10), c, { ...F, p: [0, -.004, 0] }); },
  (k, c, F) => { k.add(dome(.066, 10, 4), c, { ...F, s: [1.1, .98, 1.02] }); k.add(prism([[.088, -.034], [.088, .034], [.03, .07], [-.05, .08], [-.092, .05], [-.092, -.05], [-.05, -.08], [.03, -.07]], .034, { c: .004, tx: .8, tz: .84 }), c, { ...F, p: [-.004, -.03, 0] }); },
  (k, c, F) => { k.add(dome(.064, 9, 4), c, { ...F, s: [1.05, 1.02, 1] }); for (const z of [-.036, 0, .036]) k.add(box(.12, .02, .016, { c: .006 }), c, { ...F, p: [-.004, .056 - abs(z) * .35, z] }); for (const s of [-1, 1]) k.add(box(.055, .062, .02, { c: .007 }), c, { ...F, p: [-.004, -.026, s * .06] }); },
  (k, c, F) => { k.add(dome(.068, 8, 3), c, { ...F, s: [1.06, .92, 1.04] }); k.add(prism([[-.09, -.062], [-.02, -.078], [-.02, .078], [-.09, .062]], .11, { c: .006, tx: .8, tz: .8 }), c, { ...F, p: [0, -.115, 0] }); k.add(cyl(.073, .073, .014, 9), 0x2c2620, { ...F, p: [0, .012, 0] }); },
  (k, c, F) => { k.add(dome(.066, 9, 4), c, { ...F, s: [1.08, 1.02, 1] }); k.add(cyl(.074, .068, .01, 10), c, { ...F, p: [0, -.003, 0] }); k.add(prism([[-.084, -.05], [-.05, -.07], [-.05, .07], [-.084, .05]], .07, { c: .005 }), 0x5a4632, { ...F, p: [0, -.075, 0] }); },
];
let blood = true;
/** Off: nobody bleeds, and nobody is run over or shot; they jump aside. */
export const setBlood = b => { blood = !!b; };
const SKIN = 0xb08a6c, HOT = new THREE.Color(1, .42, .12), CHAR = new THREE.Color(.05, .042, .036);

function geos() {
  const F = { ao: false }, W = 0xe4e0d8, t = new Kit(0), l = new Kit(0); // white: the colour comes with the instance
  t.add(prism([[-.052, -.07], [.052, -.07], [.058, .07], [-.052, .07]], .18, { c: .016, tx: .9, tz: 1.2 }), W, F); // origin at the belt, up +Y, front +X
  t.add(box(.118, .022, .15, { c: .006 }), 0x3a322a, { ...F, p: [0, .004, 0] }); t.add(prism([[-.06, -.08], [.06, -.08], [.06, .08], [-.06, .08]], .1, { c: .008, tx: .86, tz: .86 }), 0xc4bfb4, { ...F, p: [0, -.095, 0] });
  t.add(box(.02, .15, .024, { c: .004 }), 0x4a4036, { ...F, p: [.056, .02, .03], r: [.35, 0, 0] });
  l.add(cyl(.034, .024, .8, 5), W, F); l.add(ball(.034, 5, 4), W, F); l.add(ball(.036, 5, 4), 0x6a5a4a, { ...F, p: [0, .88, 0], s: [1, 3.4, 1] }); // one unit long from the joint; stretched to the limb
  return [t, l, ...CAPS.map(f => { const k = new Kit(0); f(k, W, F); return k; })].map(k => { const g = k.build(); g.deleteAttribute('glow'); return g; });
}
function cloth() { // `fade` per figure: he goes grain by grain into the dark
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: wornIron(), roughness: .95, metalness: 0 }); m.defines = { ...m.defines, GT_HULL: '' };
  m.onBeforeCompile = s => { s.vertexShader = 'attribute float fade; varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = fade;');
    s.fragmentShader = 'varying float vFade;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < vFade) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rim = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.5); totalEmissiveRadiance += (diffuseColor.rgb * .5 + vec3(.05, .042, .032)) * rim * 2.4 + diffuseColor.rgb * .4;'); };
  m.customProgramCacheKey = () => 'gravetread-crew'; return m;
}

/* roles: run, torch (on fire), choke (out of the smoke on hands and knees), drag (a wounded man pulls himself along), blind, back (gets away, turns round for his mate), mate (lies where he fell until he is fetched), hands (only his hands get out).
   fate of a runner: 0 gets away, 1 stumbles and gets up, 2 falls and stays. */
export function createCrew(scene) {
  const [gT, gL, ...gH] = geos(), mat = cloth(), mk = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.fade = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('fade', m.fade); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.fade.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const coats = mk(gT, MAX), limbs = mk(gL, MAX * LIMBS), hats = gH.map(g => mk(g, MAX)), worn = hats.map(() => 0);
  const men = Array.from({ length: MAX }, (_, id) => ({ id, on: false, coat: new THREE.Color(), hat: new THREE.Color(), skin: new THREE.Color(), legs: new THREE.Color(), cap: 0, mate: null }));
  const F = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Color();
  let nT = 0, nL = 0, limit = MAX, alive = 0, open = () => true, tile = () => '.', hulls = [], wrecks = [];

  const at = (x, y) => x > .2 && y > .2 && x < GRID_W - .2 && y < GRID_H - .2 && open(x, y), clear = (x, y) => at(x - BODY, y - BODY) && at(x + BODY, y - BODY) && at(x - BODY, y + BODY) && at(x + BODY, y + BODY);
  const hedge = (x, y) => x < .3 || y < .3 || x > GRID_W - .3 || y > GRID_H - .3 || HEDGE.includes(tile(x, y)); // high enough to hide a man
  /** Whom he runs from: the nearest living hull of the other side. Without one, the place he was told of. */
  function threat(m) { let q = null, bd = 1e9; for (const k of hulls) { if (k.alive === false || (k.k === 'p') === m.friend) continue; const d = hypot(k.x - m.x, k.y - m.y); if (d < bd) { bd = d; q = k; } } if (q) { m.ax = q.x; m.ay = q.y; } return m.ax === m.ax; }
  const inWay = (list, x, y, m) => { for (const k of list) { if (k.alive === false) continue; const r = (k.r || .42) + BODY; if (abs(k.x - x) < r && abs(k.y - y) < r && hypot(k.x - x, k.y - y) < r && hypot(k.x - m.x, k.y - m.y) > r) return true; } return false; }; // whoever is already against it may leave it
  const hidden = (x, y, m) => { const dx = m.ax - x, dy = m.ay - y, n = Math.ceil(hypot(dx, dy) / .35); for (let i = 1; i < n; i++) if (hedge(x + dx * i / n, y + dy * i / n)) return true; return false; };
  /** Which way: never nearer to the threat; then free ground, straight away, cover, and on as before. Returns the free length, 0 when he is cornered. */
  let bestDir = 0; function look(m, dir, keep) { const flee = threat(m), away = flee ? Math.atan2(m.y - m.ay, m.x - m.ax) : 0; let top = -1e9, len = 0; bestDir = flee ? away : dir;
    for (let i = 0; i < 24; i++) { const a = away + i * TAU / 24, ca = cos(a), sa = sin(a), c = flee ? cos(a - away) : 0; if (flee && c < .08) continue; let l = 0; while (l < 2.6) { const x = m.x + ca * (l + .2), y = m.y + sa * (l + .2); if (!clear(x, y) || inWay(hulls, x, y, m) || inWay(wrecks, x, y, m)) break; l += .2; } if (l < .2) continue;
      const v = min(l, 2) * 1.2 + c * 1.5 + cos(a - dir) * keep + (flee && l > .5 && hidden(m.x + ca * l, m.y + sa * l, m) ? .8 : 0); if (v > top) { top = v; bestDir = a; len = l; } } return len; }
  const turn = (m, want, rate, dt) => { let d = (want - m.dir) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; m.dir += clamp(d, -rate * dt, rate * dt); };
  const go = (m, sp, dir, dt) => { const x = m.x + cos(dir) * sp * dt, y = m.y + sin(dir) * sp * dt; if (clear(x, y)) { m.x = x; m.y = y; return true; } const off = m.ax === m.ax, sx = off && (x - m.x) * (m.x - m.ax) < 0, sy = off && (y - m.y) * (m.y - m.ay) < 0; if (!sx && clear(x, m.y)) { m.x = x; return true; } if (!sy && clear(m.x, y)) { m.y = y; return true; } m.think = 0; return false; }; // along the wall, but not back
  const rest = m => { m.pitch = 0; m.hip = .27; m.aL = .15; m.aR = .15; m.spread = .18; m.lL = m.lR = 0; m.roll = 0; };
  const to = (m, st) => { m.st = st; m.s = 0; };

  /** One man in a hull's hatch at (x, y), h above the floor. o: { role, wait, dir, fate, friend: one of the crew's own, away: {x, y} the guns to flee from when no hull of theirs stands, top(): the hatch's height as the hull settles, wear: [coat, hat], calm: neither burns nor bleeds, reach: how far from the hatch he lands, mate } -> the man, or null when the pool is out */
  function spawn(x, y, h, o) {
    if (alive >= limit) return null; let m = null; for (const q of men) if (!q.on) { m = q; break; } if (!m) return null;
    Object.assign(m, { on: true, role: o.role, t: 0, wait: o.wait || 0, st: 'wait', s: 0, x, y, h: h - .4 * K, top: h, topOf: o.top || null, friend: !!o.friend, ox: x, oy: y, dir: o.dir || 0, fate: o.fate || 0, r: Math.random(), ax: o.away ? o.away.x : NaN, ay: o.away ? o.away.y : NaN, reach: o.reach || .62, calm: !!o.calm, mate: o.mate || null, owner: o.owner || null,
      gait: Math.random() * 6, burn: 0, char: 0, fade: 0, tick: 0, blocked: 0, pull: 0, running: false, kneel: 0, lx: NaN, ly: 0, think: 0, fetched: false, want: 0, cower: false, peep: 0, kx: 0, ky: 0, hop: 0, squash: 1, flat: false, side: Math.random() < .5 ? 1 : -1 }); rest(m); m.coat.setHex(o.wear[0]); m.legs.setHex(o.wear[1]); m.hat.setHex(o.wear[2] ?? o.wear[1]); m.cap = o.wear[3] | 0; m.skin.setHex(SKIN); alive++; return m;
  }

  function live(m, dt, fx) {
    m.t += dt; if (m.t < m.wait) return; m.s += dt; if (m.topOf && (m.st === 'climb' || m.st === 'wait' || m.st === 'hands')) m.top = m.topOf(); const s = m.s, low = m.role === 'torch' ? 1 : m.role === 'run' || m.role === 'back' ? 0 : .55, shaky = sin(m.t * 13 + m.r * 9);
    switch (m.st) {
      case 'wait': to(m, m.role === 'hands' ? 'hands' : 'climb'); if (m.role === 'torch') m.burn = 1; m.h = m.top - .42 * K; break;
      case 'climb': { const T = lerp(.34, .62, low), f = ss(0, T, s); m.h = m.top + lerp(-.42, .1, f) * K; m.pitch = .25 + .35 * f; m.aL = lerp(2.7, .7, f) + shaky * .2; m.aR = lerp(2.4, .5, f) - shaky * .2; m.spread = .3; m.lL = .5 * f; m.lR = -.4 * f;
        if (s >= T) { look(m, m.dir, .5); const a = bestDir; let r = m.reach; while (r > .2 && !clear(m.ox + cos(a) * r, m.oy + sin(a) * r)) r -= .08; m.dir = a; m.tx = m.ox + cos(a) * r; m.ty = m.oy + sin(a) * r; to(m, 'over'); } break; }
      case 'over': { const T = lerp(.34, .46, low), f = min(1, s / T), soft = m.role === 'drag' || m.role === 'mate' || m.role === 'choke'; m.x = lerp(m.ox, m.tx, f); m.y = lerp(m.oy, m.ty, f); m.h = lerp(m.top + .1 * K, (soft ? .1 : .27) * K, f * f) + .1 * f * (1 - f) * 4 * (soft ? .4 : 1);
        m.pitch = soft ? lerp(.6, 1.45, f) : .6 - .45 * f; m.aL = lerp(.7, soft ? 2.2 : 1.1, f); m.aR = lerp(.5, 1.7, f); m.spread = .5; m.lL = .7 * (1 - f); m.lR = -.6 * (1 - f); if (f >= 1) { if (soft) fx.thud(m.x, m.y, .08); m.hip = soft ? .08 : .27; to(m, 'act'); m.want = m.dir; m.think = 0; } break; }
      case 'act': act(m, dt, fx, s); m.h = m.hip * K; break;
      case 'trip': { const f = ss(0, .26, s), u = ss(.75, 1.15, s); m.pitch = lerp(1.5 * f + .25 * (1 - f), .3, u); m.hip = lerp(lerp(.27, .07, f), .27, u); m.h = m.hip * K; m.aL = 2.2 * f * (1 - u); m.aR = 1.8 * f * (1 - u); m.spread = .5; m.lL = -.3 * f; m.lR = .4 * f * (1 - u); if (s < .4) go(m, 1.5 * (1 - s / .4), m.dir, dt); if (s > .24 && s - dt <= .24) fx.thud(m.x, m.y, .07); if (s > 1.15) { m.fate = 0; m.think = 0; to(m, 'act'); } break; }
      case 'fall': { // knees, then his face
        const k = ss(0, .32, s), f = ss(m.kneel || .5, (m.kneel || .5) + .4, s); m.hip = lerp(lerp(m.hip0, .15, k), .062, f); m.h = m.hip * K; m.pitch = lerp(lerp(m.pitch0, .35 + .06 * shaky * (1 - f), k), 1.52, f); m.lL = lerp(-1.25 * k, -.12, f); m.lR = lerp(-1.35 * k, .16, f);
        m.aL = lerp(lerp(m.aL, m.role === 'blind' ? 2.3 : .5, k), 2.4, f * f); m.aR = lerp(lerp(m.aR, m.role === 'blind' ? 2.3 : .7, k), .5, f); m.spread = lerp(.25, .55, f); m.roll = .2 * m.side * f; if (f >= 1) { fx.thud(m.x, m.y, .07); if (!m.calm && !m.burn) fx.pool(m.x, m.y, .1, m.r * 40, .42, false); to(m, 'lie'); } break; }
      case 'flat': m.h = m.hip * K; if (s > 5) to(m, 'gone'); break; // what the tracks leave
      case 'scale': { const f = ss(0, .9, s), g = sin(s * 16); turn(m, m.want, 12, dt); m.h = lerp(.27, 1.55, f) * K; m.pitch = .12; m.aL = 2.7 + .35 * g; m.aR = 2.7 - .35 * g; m.spread = .3; m.lL = .55 + .5 * g; m.lR = .55 - .5 * g; m.fade = ss(.6, 1.1, s); if (s > 1.1) off(m); break; } // over the edge, into the dark
      case 'lie': m.h = m.hip * K; if (s > 1.7 + m.r) to(m, 'gone'); break;
      case 'hands': { const up = ss(0, .3, s) * (1 - ss(1.7, 2.5, s)); m.h = m.top + (.1 * up - .44) * K; m.pitch = .1; m.aL = 2.75 + .5 * sin(s * 9 + 1) * (1 - ss(1.2, 2, s)); m.aR = 2.75 + .5 * sin(s * 8) * (1 - ss(1.2, 2, s)); m.spread = .32 + .2 * sin(s * 6); m.char = ss(.9, 2.3, s) * (m.calm ? 0 : .9); if (s > 2.6) off(m); break; }
      case 'gone': m.fade = s / .9; if (m.running) act(m, dt, fx, s); else if (m.cower) { m.hip = .16; m.pitch = 1; m.lL = 1.2; m.lR = .9; m.aL = m.aR = 2.6; } m.h = m.hip * K; if (s > .9) off(m); break;
    }
    if (!m.on) return; const down = m.st === 'lie' || m.st === 'fall' || m.st === 'trip' || m.st === 'flat', afoot = down || m.st === 'act' || m.st === 'scale' || m.st === 'gone' && m.fade < .7;
    if (m.kx || m.ky) { const f = Math.exp(-5 * dt); if (clear(m.x + m.kx * dt, m.y)) m.x += m.kx * dt; if (clear(m.x, m.y + m.ky * dt)) m.y += m.ky * dt; m.kx *= f; m.ky *= f; if (hypot(m.kx, m.ky) < .15) m.kx = m.ky = 0; }
    if (m.hop > 0) { m.hop = max(0, m.hop - dt); m.h += .12 * sin(PI * min(1, m.hop / .3)); }
    if (afoot && !m.flat) for (const k of hulls) under(m, k, down, fx);
    if (afoot && fx.glyph) fx.glyph(fx.G_DOT, m.x + .025, .021, m.y + .02, m.pitch > 1 ? .19 : .16, DARK, 0, .5, .8 * (1 - min(1, m.fade)));
    if (m.burn > 0) { m.char = min(.94, m.char + dt * .4); if (m.st === 'lie' || m.st === 'gone') m.burn = max(0, m.burn - dt * .55); m.tick -= dt;
      if (m.tick <= 0) { m.tick = .045; const u = m.pitch > 1 ? .04 : .2; fx.fire(m.x + cos(m.dir) * sin(m.pitch) * .07, m.h + u * Math.random() * K, m.y + sin(m.dir) * sin(m.pitch) * .07, .3 * m.burn); fx.fire(m.x, m.h + u * K, m.y, .2 * m.burn); fx.coal(m.x, 0, m.y, .22 * m.burn, .55); if (Math.random() < .2) fx.fume(m.x, m.h + .12, m.y, .05, .2); } }
  }
  /** A hull and a man on the same ground. On the move it goes over him, once; where there is no blood, and for the crew's own, he jumps aside. */
  function under(m, k, down, fx) {
    if (k.alive === false || k.under > .5) return; const r = k.r || .42, dx = m.x - k.x, dy = m.y - k.y; if (abs(dx) > r * 2.6 || abs(dy) > r * 2.6) return;
    const a = k.a || 0, ca = cos(a), sa = sin(a), lx = dx * ca + dy * sa, ly = dy * ca - dx * sa, v = speeds.get(k.id), vx = v ? v.vx : 0, vy = v ? v.vy : 0, sp = hypot(vx, vy), on = abs(lx) < r * 1.12 && abs(ly) < r * .98;
    if (r < .3) return; // a small thing runs between their feet
    if (blood && !m.calm) { if (on && sp > .45) return crush(m, k, Math.atan2(vy, vx), fx); }
    else if (sp > .45 && m.hop <= 0 && !down) { const f = (dx * vx + dy * vy) / sp, q = (dy * vx - dx * vy) / sp; if (f > -r && f < r * 2.4 && abs(q) < r * 1.25) { let g = q >= 0 ? 1 : -1; const nx = -vy / sp, ny = vx / sp; if (!clear(m.x + nx * g * .5, m.y + ny * g * .5)) g = -g; m.kx = nx * g * 3.4; m.ky = ny * g * 3.4; m.hop = .3; m.think = 0; } }
    if (!on) return; const d = hypot(dx, dy), out = r + .16, x = k.x + (d > .01 ? dx / d : 1) * out, y = k.y + (d > .01 ? dy / d : 0) * out; if (clear(x, y)) { m.x = x; m.y = y; } else if (!down && m.st !== 'gone') { m.running = false; m.cower = true; m.st = 'gone'; m.s = .4; }
  }
  function part(m) { if (m.mate) { m.mate.mate = null; m.mate = null; } }
  function crush(m, k, dir, fx) {
    part(m); m.flat = true; m.running = false; to(m, 'flat'); m.burn = 0; m.char = max(m.char, .66); m.fade = 0; m.kx = m.ky = m.hop = 0; m.dir = dir + (cos(m.dir - dir) < 0 ? PI : 0) + (m.r - .5) * .7; m.pitch = 1.54; m.roll = 0; m.hip = .05; m.squash = .4; m.aL = 2.5; m.aR = .7; m.spread = .8; m.lL = .22; m.lR = -.3; m.h = m.hip * K;
    fx.crush(m.x, m.y, dir, m.r * 40); if (api.onCrush) api.onCrush(k.id, m.x, m.y);
  }
  /* ---- shells, fire and saws. They pass over him and know nothing of it: only the picture does. ---- */
  const exposed = m => m.on && !m.flat && (m.st === 'act' || m.st === 'trip' || m.st === 'fall' || m.st === 'lie' || m.st === 'scale' || m.st === 'gone' && m.fade < .7), lying = m => m.pitch > 1 || m.st === 'lie' || m.st === 'fall';
  /** Something has passed over m, on its way in direction dir; side: which side of its line he is on (its sign). */
  function struck(m, dir, side) {
    if (m.friend) { if (m.st === 'trip') m.s = min(m.s, .6); else if (!lying(m) && m.st !== 'gone') duck(m); return; } // the crew's own: down flat, and up again when it is over
    if (blood && !m.calm) { part(m); if (FX) FX.shred(m.x, m.y, m.h, dir, m.coat, m.r * 40); off(m); if (api.onShred) api.onShred(m.x, m.y); return; }
    if (m.hop > 0 || lying(m)) return; let g = side >= 0 ? 1 : -1; if (!clear(m.x - sin(dir) * g * .5, m.y + cos(dir) * g * .5)) g = -g; m.kx = -sin(dir) * g * 3; m.ky = cos(dir) * g * 3; m.hop = .3; m.think = 0; if (m.r < .5 && m.st === 'act') duck(m);
  }
  function duck(m) { part(m); m.running = false; m.cower = false; to(m, 'trip'); }
  function stride(m, sp, dt, wide = 1) { m.gait += dt * sp * 14; const g = sin(m.gait); m.lL = g * .85 * wide; m.lR = -g * .85 * wide; m.hip = .27 + abs(cos(m.gait)) * .05; return g; }
  function drop(m, kneel) { m.running = false; m.kneel = kneel; m.hip0 = m.hip; m.pitch0 = m.pitch; to(m, 'fall'); }
  function steer(m, dt, keep) { if ((m.think -= dt) > 0) return; m.think = .14; const l = look(m, m.want, keep); m.blocked = l < .2 ? (m.blocked | 0) + 1 : 0; m.want = bestDir; }
  /** Nowhere left to run: over the wall if he stands at one, else down behind his arms. */
  function corner(m) { m.running = false; for (let i = 0; i < 9; i++) { const a = m.want + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * PI / 9; if (hedge(m.x + cos(a) * .32, m.y + sin(a) * .32)) { m.want = a; return to(m, 'scale'); } } m.cower = true; to(m, 'gone'); }
  /** He is out of sight, or far enough. */
  const safe = (m, s) => s > .8 && m.ax === m.ax && (hypot(m.x - m.ax, m.y - m.ay) > 7 || (m.peep -= 1) < 0 && ((m.peep = 6), hidden(m.x, m.y, m)));
  function act(m, dt, fx, s) {
    switch (m.role) {
      case 'run': { m.running = true; steer(m, dt, .5); turn(m, m.want, 16, dt); const v = 1.35 + .45 * m.r, ok = go(m, v * min(1, .3 + s * 3 + (m.st === 'gone' ? 9 : 0)), m.dir, dt), g = stride(m, v, dt); m.pitch = .32; m.aL = -g * .95; m.aR = g * .95; m.spread = .2; m.roll = g * .06; if (m.st === 'gone') break;
        if (m.fate === 1 && s > .35 + .4 * m.r) { m.running = false; to(m, 'trip'); } else if (m.fate === 2 && s > .8 + .6 * m.r) drop(m, .34); else if (m.blocked > 1) corner(m); else if (s > 2.6 + .8 * m.r || safe(m, s)) to(m, 'gone'); break; }
      case 'back': { const q = m.mate; if (!q || !q.on) { m.role = 'run'; m.fate = 0; m.s = m.st === 'gone' ? s : .3; m.think = 0; break; } // no mate there: he just gets away
        const a = Math.atan2(q.y - m.y, q.x - m.x), d = hypot(q.x - m.x, q.y - m.y); m.running = false;
        if (!q.fetched) { turn(m, q.st === 'wait' ? Math.atan2(m.oy - m.y, m.ox - m.x) : a, 8, dt); // he waits at the hull, down on one knee, a hand up to the hatch
          if (q.st !== 'act') { m.hip = .17; m.pitch = .3; m.lL = 1.1; m.lR = -.5; m.aL = .5; m.aR = 1.7 + .25 * sin(s * 9); if (s > 5) part(m); break; }
          if (d > .2 && q.s < 2) { go(m, 1.3, a, dt); const g = stride(m, 1.3, dt); m.pitch = .3; m.aL = -g * .8; m.aR = g * .8; } else { q.fetched = true; m.pull = 0; m.think = 0; m.want = m.dir + PI; } break; }
        m.pull += dt; steer(m, dt, .6); const v = .85 * (.6 + .4 * sin(m.pull * 7)) * ss(.15, .45, m.pull); go(m, v, m.want, dt); turn(m, a, 6, dt); const g = stride(m, .7, dt, .6); m.pitch = .62; m.aL = m.aR = 1.0; m.spread = .1; m.roll = g * .05; if (m.st === 'act' && (m.pull > 3 || m.pull > 1.2 && safe(m, 1))) { m.st = q.st = 'gone'; m.s = q.s = 0; m.running = q.running = true; } break; }
      case 'mate': { const q = m.mate; m.pitch = 1.42 + .03 * sin(m.t * 5); m.hip = .07; m.lL = .1; m.lR = -.15; m.spread = .45; if (m.fetched && q && q.on) { m.aL = m.aR = 2.9; m.spread = .1; const dx = m.x - q.x, dy = m.y - q.y, d = hypot(dx, dy) || 1; if (d > .24) { const x = q.x + dx / d * .24, y = q.y + dy / d * .24; if (clear(x, y)) { m.x = x; m.y = y; } } turn(m, Math.atan2(-dy, -dx), 5, dt); ooze(m, fx, .1); } else { m.aL = 1.9 + .3 * sin(m.t * 3); m.aR = .4; if (m.st === 'act' && s > 5) to(m, 'gone'); } break; }
      case 'torch': { m.running = false; steer(m, dt, .5); const w = sin(s * 5.5 + m.r * 6); turn(m, m.want + w * .5, 11, dt); go(m, 1.3 - .3 * s / 2, m.dir, dt); const g = stride(m, 1.2, dt, .8); m.pitch = .12 + .2 * w; m.roll = .22 * g; m.aL = 2.1 + .8 * sin(s * 15); m.aR = 1.9 + .8 * sin(s * 13 + 2); m.spread = .55; if (s > 1.25 + .5 * m.r) drop(m, .45); break; }
      case 'choke': { steer(m, dt, .5); turn(m, m.want, 5, dt); m.gait += dt * 9; const g = sin(m.gait), cough = max(0, sin(s * 7.5)) * (sin(s * 1.9) > -.2 ? 1 : 0); go(m, .48 * (1 - .8 * cough), m.dir, dt); m.hip = .155; m.pitch = 1.18 + .16 * cough; m.aL = 1.25 + .4 * g; m.aR = 1.25 - .4 * g; m.lL = -.05 + .3 * g - .5; m.lR = -.05 - .3 * g - .5; m.spread = .12; m.roll = .05 * g;
        if ((m.tick -= dt) <= 0) { m.tick = .3; fx.fume(m.x - cos(m.dir) * .08, .1, m.y - sin(m.dir) * .08, .07, .2); } if (s > 2.3 + m.r) { m.hip = .155; drop(m, m.r < .5 ? 1.1 : .2); } break; }
      case 'drag': { steer(m, dt, .6); turn(m, m.want, 3, dt); m.gait += dt * 4.6; const g = sin(m.gait), tired = 1 - ss(1.9, 3.2, s); go(m, .75 * max(0, g) * tired, m.dir, dt); m.hip = .075; m.pitch = 1.42 - .1 * max(0, g); m.aL = 2.1 + .8 * cos(m.gait); m.aR = 2.1 - .8 * cos(m.gait); m.lL = -.12; m.lR = .1 + .15 * max(0, g); m.spread = .3; m.roll = .1 * g; ooze(m, fx, .06); if (s > 3.3) { if (!m.calm) fx.pool(m.x, m.y, .12, m.r * 40, .45, false); m.aL = 2.5; m.pitch = 1.52; to(m, 'lie'); } break; }
      case 'blind': { steer(m, dt, .5); turn(m, m.want + .75 * sin(s * 1.7 + m.r * 6) * m.side, 6, dt); const v = .6 * (.55 + .45 * sin(s * 4.2)); go(m, v, m.dir, dt); const g = stride(m, .7, dt, .7); m.pitch = .3 + .06 * shakyOf(m); m.aL = 2.35; m.aR = sin(s * 1.3) > .3 ? 1.55 + .2 * sin(s * 5) : 2.35; m.spread = -.22; m.roll = .1 * g; if (s > 2.5 + .7 * m.r) drop(m, 1.2); break; }
    }
  }
  const shakyOf = m => sin(m.t * 11 + m.r * 5);
  function ooze(m, fx, every) { if (m.calm) return; if (m.lx !== m.lx) { m.lx = m.x; m.ly = m.y; } const d = hypot(m.x - m.lx, m.y - m.ly); if (d > every) { fx.smear(m.x - cos(m.dir) * .06, m.y - sin(m.dir) * .06, Math.atan2(m.y - m.ly, m.x - m.lx), .085, m.r * 50); m.lx = m.x; m.ly = m.y; } }
  function off(m) { if (!m.on) return; m.on = false; alive--; part(m); m.owner = m.topOf = null; m.running = false; }

  /* ---- drawing: every part is one matrix, written straight into the buffers ---- */
  let SQ = 1; const setCol = (mesh, i, col, k) => { c.copy(col).lerp(CHAR, k.char); if (k.fade) c.multiplyScalar(1 - .75 * min(1, k.fade)); if (k.burn > 0 && !hats.includes(mesh)) c.lerp(HOT, .28 * k.burn * (.6 + .4 * sin(k.t * 23 + i))); const a = mesh.instanceColor.array; a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; mesh.fade.array[i] = k.fade; };
  const write = (mesh, i, x, y, z, p, sx, sy, sz) => { x.y *= SQ; y.y *= SQ; z.y *= SQ; const e = mesh.instanceMatrix.array, o = i * 16; e[o] = x.x * sx; e[o + 1] = x.y * sx; e[o + 2] = x.z * sx; e[o + 3] = 0; e[o + 4] = y.x * sy; e[o + 5] = y.y * sy; e[o + 6] = y.z * sy; e[o + 7] = 0; e[o + 8] = z.x * sz; e[o + 9] = z.y * sz; e[o + 10] = z.z * sz; e[o + 11] = 0; e[o + 12] = p.x; e[o + 13] = p.y; e[o + 14] = p.z; e[o + 15] = 1; if (SQ !== 1) { x.y /= SQ; y.y /= SQ; z.y /= SQ; } };
  function limb(m, u, s, a, spread, len, thick, col) { // from a joint u up the body and s to its side; a swings from "down along the body" to the front
    P.set(m.x, m.h, m.y).addScaledVector(U, u * SIZE).addScaledVector(S, s * SIZE); D.copy(U).multiplyScalar(-cos(a)).addScaledVector(F, sin(a)).addScaledVector(S, spread * Math.sign(s)).normalize(); if (P.y < .014) P.y = .014; const tip = P.y + D.y * len * SIZE; if (tip < .008) { D.y = max(-1, (.008 - P.y) / (len * SIZE)); const f = Math.sqrt(max(1e-4, 1 - D.y * D.y)) / (hypot(D.x, D.z) || 1); D.x *= f; D.z *= f; }
    X.crossVectors(D, S).normalize(); Z.crossVectors(X, D); setCol(limbs, nL, col, m); write(limbs, nL++, X, D, Z, P, thick * FAT * SIZE, len * SIZE, thick * FAT * SIZE); }
  function draw(m) { SQ = m.squash;
    const cy = cos(m.dir), sy = sin(m.dir), cp = cos(m.pitch), sp = sin(m.pitch), cr = cos(m.roll), sr = sin(m.roll); U.set(cy * sp, cp, sy * sp); F.set(cy * cp, -sp, sy * cp); S.set(-sy, 0, cy); if (sr) { D.copy(U); U.multiplyScalar(cr).addScaledVector(S, sr); S.multiplyScalar(cr).addScaledVector(D, -sr); }
    limb(m, .155, .078, m.aL, m.spread, .2, .92, m.coat); limb(m, .155, -.078, m.aR, m.spread, .2, .92, m.coat);
    if (m.st !== 'hands') { limb(m, -.03, .036, m.lL, .08, .24, 1.12, m.legs); limb(m, -.03, -.036, m.lR, .08, .24, 1.12, m.legs);
      P.set(m.x, m.h, m.y); setCol(coats, nT, m.coat, m); write(coats, nT++, F, U, S, P, SIZE * FAT, SIZE, SIZE * FAT);
      P.addScaledVector(U, .19 * SIZE); setCol(limbs, nL, m.skin, m); write(limbs, nL++, F, U, S, P, 1.35 * SIZE, .075 * SIZE, 1.35 * SIZE); P.addScaledVector(U, .052 * SIZE); const cap = hats[m.cap], n = worn[m.cap]++; setCol(cap, n, m.hat, m); write(cap, n, F, U, S, P, SIZE * FAT, SIZE * 1.1, SIZE * FAT); }
  }
  const flush = (mesh, n) => { mesh.count = n; mesh.visible = n > 0; if (!n) return; for (const a of [mesh.instanceMatrix, mesh.instanceColor, mesh.fade]) a.needsUpdate = true; };
  const NONE = [], DARK = new THREE.Color(0), speeds = new Map(); let clock = 0, FX = null;
  function pace(dt) { clock++; for (const k of hulls) { let v = speeds.get(k.id); if (!v) speeds.set(k.id, v = { x: k.x, y: k.y, vx: 0, vy: 0, n: clock }); if (dt > 0 && v.n !== clock) { const far = v.n < clock - 1 || hypot(k.x - v.x, k.y - v.y) > .8; v.vx = far ? 0 : (k.x - v.x) / dt; v.vy = far ? 0 : (k.y - v.y) / dt; } v.x = k.x; v.y = k.y; v.n = clock; } } // measured here: a guest's picture carries no speeds
  const api = {
    men, spawn, onCrush: null, onShred: null, get alive() { return alive; }, get room() { return limit - alive; },
    /** isOpen(x, y): ground a man can stand on; tileAt(x, y): its letter, for cover and walls */
    setup(isOpen, low, tileAt) { if (isOpen) open = isOpen; if (tileAt) tile = tileAt; limit = low ? 4 : MAX; },
    /** hulks: what lies about, { x, y, r } */
    update(dt, tanks, fx, hulks) { if (!alive && !coats.visible && !limbs.visible) return; FX = fx; hulls = tanks || NONE; wrecks = hulks || NONE; pace(dt); nT = nL = 0; worn.fill(0); for (const m of men) { if (!m.on) continue; if (fx) live(m, dt, fx); if (m.on && m.t >= m.wait && m.st !== 'wait') draw(m); } flush(coats, nT); flush(limbs, nL); hats.forEach((h, i) => flush(h, worn[i])); },
    /** Something has flown from (x0, y0) to (x1, y1) since the last frame, r wide: everybody on that line is met, however fast it was. dir: for a saw, which way its teeth throw. */
    sweep(x0, y0, x1, y1, r, dir) { if (!alive) return; const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, a = dir ?? Math.atan2(dy, dx); for (const m of men) { if (!exposed(m)) continue; const mx = m.x - x0, my = m.y - y0, k = l > 1e-9 ? clamp((mx * dx + my * dy) / l, 0, 1) : 0; if (hypot(mx - dx * k, my - dy * k) < r + BODY) struck(m, a, my * cos(a) - mx * sin(a)); } },
    /** A breath of fire from (x, y): len holds how far it reaches in seven directions, .4 to either side of a. */
    scorch(x, y, a, len) { if (!alive) return; for (const m of men) { if (!exposed(m)) continue; const dx = m.x - x, dy = m.y - y, d = hypot(dx, dy); let q = (Math.atan2(dy, dx) - a) % TAU; if (q > PI) q -= TAU; if (q < -PI) q += TAU; if (abs(q) > .46 && d > .25 || d > len[Math.round(clamp((q / .4 + 1) * 3, 0, 6))]) continue; m.char = max(m.char, .7); struck(m, a + q, q); } },
    /** A shell bursts at (x, y): whoever stands within r is thrown down. */
    burst(x, y, r) { if (alive) for (const m of men) { if (!exposed(m)) continue; const dx = m.x - x, dy = m.y - y, d = hypot(dx, dy); if (d >= r) continue; const k = 1 - d / r, a = d > .01 ? Math.atan2(dy, dx) : m.dir; if (k > .6 && blood && !m.calm) { struck(m, a, 0); continue; } if (m.st !== 'act' && m.st !== 'scale') continue; m.kx = cos(a) * (1.2 + 2.6 * k); m.ky = sin(a) * (1.2 + 2.6 * k); m.hop = .3; m.dir = a; part(m); if (m.role === 'mate') continue; if (k > .5 && blood && !m.calm) drop(m, .06); else { m.running = false; to(m, 'trip'); } } },
    leave(owner) { for (const m of men) if (m.on && m.owner === owner) off(m); },
    clear() { for (const m of men) off(m); speeds.clear(); for (const m of [coats, limbs, ...hats]) { m.count = 0; m.visible = false; } },
  };
  return api;
}
