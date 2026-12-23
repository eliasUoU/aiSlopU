// The people in the tanks: a pool of at most eight small figures who climb out of a killed hull and get as far as they get.
// Purely for the eye: no rule, no shell and no network message knows about them. Three instanced meshes (coats, limbs, headgear) and no allocation while they move.
import * as THREE from 'three';
import { PI, TAU, sin, cos, abs, min, max, hypot, lerp, clamp, mixHex, box, prism, ball, dome, cyl, Kit, wornIron } from './kit.js';
import { GRID_W, GRID_H, LIVERY } from './const.js';

const MAX = 8, LIMBS = 5, SIZE = 1.36, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/** coat and headgear per army: cloth, leather and lamp-black in the army's own mix. Nobody's real uniform. */
export const WEAR = { trench: [0xb4bc94, 0x4a4e42], rime: [0x9c7f5c, 0x54402e], tide: [0x86b4c6, 0xd8cca4], dune: [0xe0c07c, 0x8a4430], pyre: [0xc47a4c, 0x3a3432] };
export const wearOf = (faction, slot = -1) => slot >= 0 ? [mixHex(LIVERY[slot & 3].main, 0x8a8070, .42), 0x3a342c] : WEAR[faction] || WEAR.trench;
const SKIN = 0xb08a6c, HOT = new THREE.Color(1, .42, .12), CHAR = new THREE.Color(.05, .042, .036);

function geos() {
  const F = { ao: false }, W = 0xe4e0d8, t = new Kit(0), l = new Kit(0), h = new Kit(0); // white: the colour comes with the instance
  t.add(prism([[-.052, -.07], [.052, -.07], [.058, .07], [-.052, .07]], .18, { c: .016, tx: .9, tz: 1.2 }), W, F); // origin at the belt, up +Y, front +X
  t.add(box(.118, .022, .15, { c: .006 }), 0x3a322a, { ...F, p: [0, .004, 0] }); t.add(prism([[-.06, -.08], [.06, -.08], [.06, .08], [-.06, .08]], .1, { c: .008, tx: .86, tz: .86 }), 0xc4bfb4, { ...F, p: [0, -.095, 0] });
  t.add(box(.02, .15, .024, { c: .004 }), 0x4a4036, { ...F, p: [.056, .02, .03], r: [.35, 0, 0] });
  l.add(cyl(.034, .024, .8, 5), W, F); l.add(ball(.034, 5, 4), W, F); l.add(ball(.036, 5, 4), 0x6a5a4a, { ...F, p: [0, .88, 0], s: [1, 3.4, 1] }); // one unit long from the joint; stretched to the limb
  h.add(dome(.066, 8, 3), W, { ...F, s: [1.05, .95, 1] }); h.add(cyl(.082, .064, .014, 8), 0xa8a298, { ...F, p: [0, -.004, 0] });
  return [t, l, h].map(k => { const g = k.build(); g.deleteAttribute('glow'); return g; });
}
function cloth() { // `fade` per figure: he goes grain by grain into the dark
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: wornIron(), roughness: .95, metalness: 0 }); m.defines = { ...m.defines, GT_HULL: '' };
  m.onBeforeCompile = s => { s.vertexShader = 'attribute float fade; varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = fade;');
    s.fragmentShader = 'varying float vFade;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < vFade) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rim = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.5); totalEmissiveRadiance += (diffuseColor.rgb * .5 + vec3(.05, .042, .032)) * rim * 1.6 + diffuseColor.rgb * .26;'); };
  m.customProgramCacheKey = () => 'gravetread-crew'; return m;
}

/* roles: run, torch (on fire), choke (out of the smoke on hands and knees), drag (a wounded man pulls himself along), blind, back (gets away, turns round for his mate), mate (lies where he fell until he is fetched), hands (only his hands get out).
   fate of a runner: 0 gets away, 1 stumbles and gets up, 2 falls and stays. */
export function createCrew(scene) {
  const [gT, gL, gH] = geos(), mat = cloth(), mk = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.fade = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('fade', m.fade); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.fade.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const coats = mk(gT, MAX), limbs = mk(gL, MAX * LIMBS), hats = mk(gH, MAX);
  const men = Array.from({ length: MAX }, (_, id) => ({ id, on: false, coat: new THREE.Color(), hat: new THREE.Color(), skin: new THREE.Color(), mate: null }));
  const F = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Color();
  let nT = 0, nL = 0, nH = 0, limit = MAX, alive = 0, open = () => true;

  const at = (x, y) => x > .2 && y > .2 && x < GRID_W - .2 && y < GRID_H - .2 && open(x, y), clear = (x, y) => at(x - .16, y - .16) && at(x + .16, y - .16) && at(x - .16, y + .16) && at(x + .16, y + .16);
  /** Which way: free ground first, then away from the guns, then on as before. Returns the free length. */
  let bestDir = 0; function look(x, y, away, dir, keep) { let top = -1e9, len = 0; for (let i = 0; i < 16; i++) { const a = i * TAU / 16, ca = cos(a), sa = sin(a); let l = 0; while (l < 2.4 && clear(x + ca * (l + .25), y + sa * (l + .25))) l += .25;
      const v = min(l, 2) * 1.2 + (away === null ? 0 : cos(a - away) * 1.4) + cos(a - dir) * keep - (l < .3 ? 9 : 0); if (v > top) { top = v; bestDir = a; len = l; } } return len; }
  const turn = (m, want, rate, dt) => { let d = (want - m.dir) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; m.dir += clamp(d, -rate * dt, rate * dt); };
  const go = (m, sp, dir, dt) => { const x = m.x + cos(dir) * sp * dt, y = m.y + sin(dir) * sp * dt; if (clear(x, y)) { m.x = x; m.y = y; return true; } if (clear(x, m.y)) { m.x = x; return true; } if (clear(m.x, y)) { m.y = y; return true; } return false; };
  const rest = m => { m.pitch = 0; m.hip = .27; m.aL = .15; m.aR = .15; m.spread = .18; m.lL = m.lR = 0; m.roll = 0; };
  const to = (m, st) => { m.st = st; m.s = 0; };

  /** One man in a hull's hatch at (x, y), h above the floor. o: { role, wait, dir, fate, away: {x, y} the guns to flee from or null, wear: [coat, hat], calm: neither burns nor bleeds, reach: how far from the hatch he lands, mate } -> the man, or null when the pool is out */
  function spawn(x, y, h, o) {
    if (alive >= limit) return null; let m = null; for (const q of men) if (!q.on) { m = q; break; } if (!m) return null;
    Object.assign(m, { on: true, role: o.role, t: 0, wait: o.wait || 0, st: 'wait', s: 0, x, y, h: h - .4, top: h, ox: x, oy: y, dir: o.dir || 0, fate: o.fate || 0, r: Math.random(), away: o.away || null, reach: o.reach || .68, calm: !!o.calm, mate: o.mate || null, owner: o.owner || null,
      gait: Math.random() * 6, burn: 0, char: 0, fade: 0, tick: 0, blocked: 0, pull: 0, running: false, kneel: 0, lx: NaN, ly: 0, think: 0, fetched: false, want: 0, side: Math.random() < .5 ? 1 : -1 }); rest(m); m.coat.setHex(o.wear[0]); m.hat.setHex(o.wear[1]); m.skin.setHex(SKIN); alive++; return m;
  }
  const awayFrom = m => m.away ? Math.atan2(m.y - m.away.y, m.x - m.away.x) : null;

  function live(m, dt, fx, tanks) {
    m.t += dt; if (m.t < m.wait) return; m.s += dt; const s = m.s, low = m.role === 'torch' ? 1 : m.role === 'run' || m.role === 'back' ? 0 : .55, shaky = sin(m.t * 13 + m.r * 9);
    switch (m.st) {
      case 'wait': to(m, m.role === 'hands' ? 'hands' : 'climb'); if (m.role === 'torch') m.burn = 1; m.h = m.top - .42; break;
      case 'climb': { const T = lerp(.34, .62, low), f = ss(0, T, s); m.h = m.top + lerp(-.42, .1, f); m.pitch = .25 + .35 * f; m.aL = lerp(2.7, .7, f) + shaky * .2; m.aR = lerp(2.4, .5, f) - shaky * .2; m.spread = .3; m.lL = .5 * f; m.lR = -.4 * f;
        if (s >= T) { look(m.ox, m.oy, null, m.dir, 2.2); const a = bestDir; let r = m.reach; while (r > .3 && !clear(m.ox + cos(a) * r, m.oy + sin(a) * r)) r -= .08; m.dir = a; m.tx = m.ox + cos(a) * r; m.ty = m.oy + sin(a) * r; to(m, 'over'); } break; }
      case 'over': { const T = lerp(.34, .46, low), f = min(1, s / T), soft = m.role === 'drag' || m.role === 'mate' || m.role === 'choke'; m.x = lerp(m.ox, m.tx, f); m.y = lerp(m.oy, m.ty, f); m.h = lerp(m.top + .1, soft ? .1 : .27, f * f) + .16 * f * (1 - f) * 4 * (soft ? .4 : 1);
        m.pitch = soft ? lerp(.6, 1.45, f) : .6 - .45 * f; m.aL = lerp(.7, soft ? 2.2 : 1.1, f); m.aR = lerp(.5, 1.7, f); m.spread = .5; m.lL = .7 * (1 - f); m.lR = -.6 * (1 - f); if (f >= 1) { if (soft) fx.thud(m.x, m.y, .16); m.hip = soft ? .08 : .27; to(m, 'act'); m.want = m.dir; m.think = 0; } break; }
      case 'act': act(m, dt, fx, s); m.h = m.hip; break;
      case 'trip': { const f = ss(0, .26, s), u = ss(.75, 1.15, s); m.pitch = lerp(1.5 * f + .25 * (1 - f), .3, u); m.h = m.hip = lerp(lerp(.27, .07, f), .27, u); m.aL = 2.2 * f * (1 - u); m.aR = 1.8 * f * (1 - u); m.spread = .5; m.lL = -.3 * f; m.lR = .4 * f * (1 - u); if (s < .4) go(m, 1.5 * (1 - s / .4), m.dir, dt); if (s > .24 && s - dt <= .24) fx.thud(m.x, m.y, .14); if (s > 1.15) { m.fate = 0; m.t0 = -.7; to(m, 'act'); } break; }
      case 'fall': { // knees, then his face
        const k = ss(0, .32, s), f = ss(m.kneel || .5, (m.kneel || .5) + .4, s); m.h = m.hip = lerp(lerp(m.hip0, .15, k), .062, f); m.pitch = lerp(lerp(m.pitch0, .35 + .06 * shaky * (1 - f), k), 1.52, f); m.lL = lerp(-1.25 * k, -.12, f); m.lR = lerp(-1.35 * k, .16, f);
        m.aL = lerp(lerp(m.aL, m.role === 'blind' ? 2.3 : .5, k), 2.4, f * f); m.aR = lerp(lerp(m.aR, m.role === 'blind' ? 2.3 : .7, k), .5, f); m.spread = lerp(.25, .55, f); m.roll = .2 * m.side * f; if (f >= 1) { fx.thud(m.x, m.y, .13); if (!m.calm && !m.burn) fx.pool(m.x, m.y, .2, m.r * 40, .45, false); to(m, 'lie'); } break; }
      case 'lie': m.h = m.hip; if (s > 1.7 + m.r) to(m, 'gone'); break;
      case 'hands': { const up = ss(0, .3, s) * (1 - ss(1.7, 2.5, s)); m.h = m.top - .44 + .1 * up; m.pitch = .1; m.aL = 2.75 + .5 * sin(s * 9 + 1) * (1 - ss(1.2, 2, s)); m.aR = 2.75 + .5 * sin(s * 8) * (1 - ss(1.2, 2, s)); m.spread = .32 + .2 * sin(s * 6); m.char = ss(.9, 2.3, s) * (m.calm ? 0 : .9); if (s > 2.6) off(m); break; }
      case 'gone': m.fade = s / .9; if (m.running) act(m, dt, fx, s); m.h = m.hip; if (s > .9) off(m); break;
    }
    if (m.st === 'act' || m.st === 'gone' && m.running) for (const k of tanks) { if (k.alive === false) continue; const dx = m.x - k.x, dy = m.y - k.y, r = (k.r || .42) + .2, d = hypot(dx, dy); if (d >= r) continue; const a = d > .01 ? 1 / d : 0, x = k.x + dx * a * r, y = k.y + dy * a * r; if (clear(x, y)) { m.x = x; m.y = y; } else if (d < r - .12 && m.st === 'act') { m.running = false; m.s = .5; m.st = 'gone'; } }
    if (m.burn > 0) { m.char = min(.94, m.char + dt * .4); if (m.st === 'lie' || m.st === 'gone') m.burn = max(0, m.burn - dt * .55); m.tick -= dt;
      if (m.tick <= 0) { m.tick = .045; const u = m.pitch > 1 ? .04 : .2; fx.fire(m.x + cos(m.dir) * sin(m.pitch) * .14, m.h + u * Math.random(), m.y + sin(m.dir) * sin(m.pitch) * .14, .85 * m.burn); fx.fire(m.x, m.h + u, m.y, .7 * m.burn); fx.coal(m.x, 0, m.y, .3 * m.burn, .7); if (Math.random() < .2) fx.fume(m.x, m.h + .25, m.y, .1, .3); } }
  }
  function stride(m, sp, dt, wide = 1) { m.gait += dt * sp * 9; const g = sin(m.gait); m.lL = g * .85 * wide; m.lR = -g * .85 * wide; m.hip = .27 + abs(cos(m.gait)) * .025; return g; }
  function drop(m, kneel) { m.running = false; m.kneel = kneel; m.hip0 = m.hip; m.pitch0 = m.pitch; to(m, 'fall'); }
  function steer(m, dt, keep, use = true) { if ((m.think -= dt) > 0) return; m.think = .22; const l = look(m.x, m.y, use ? awayFrom(m) : null, m.want, keep); if (l < .3) m.blocked = (m.blocked | 0) + 1; else m.blocked = 0; m.want = bestDir; }
  function act(m, dt, fx, s) {
    switch (m.role) {
      case 'run': { m.running = true; steer(m, dt, .8); turn(m, m.want, 9, dt); const v = 1.75 + .35 * m.r, ok = go(m, v * min(1, .3 + s * 3 + (m.st === 'gone' ? 9 : 0)), m.dir, dt), g = stride(m, v, dt); m.pitch = .32; m.aL = -g * .95; m.aR = g * .95; m.spread = .2; m.roll = g * .06; if (m.st === 'gone') break;
        if (m.fate === 1 && s > .35 + .4 * m.r) { m.running = false; to(m, 'trip'); } else if (m.fate === 2 && s > .8 + .6 * m.r) drop(m, .34); else if (s > 1.9 + .6 * m.r || !ok && s > .6 && m.blocked > 1) to(m, 'gone'); break; }
      case 'back': { const q = m.mate, T = .75; if (s < T && !(m.pull > 0) || !q || !q.on) { m.running = true; steer(m, dt, .8); turn(m, m.want, 9, dt); go(m, 1.8, m.dir, dt); const g = stride(m, 1.8, dt); m.pitch = .3; m.aL = -g * .9; m.aR = g * .9; if (m.st !== 'gone' && s > 2.2) to(m, 'gone'); break; } // no mate there: he just gets away
        const a = Math.atan2(q.y - m.y, q.x - m.x), d = hypot(q.x - m.x, q.y - m.y); m.running = false;
        if (!q.fetched) { turn(m, a, 8, dt); if (s < T + .3) { m.pitch = .05; m.lL = m.lR = 0; m.hip = .27; m.aL = .2; m.aR = 1.5 * ss(T, T + .2, s); break; } // looks back, points
          if (d > .3 && s < 5) { if (q.st !== 'climb' && q.st !== 'over') { go(m, 1.6, a, dt); const g = stride(m, 1.6, dt); m.pitch = .3; m.aL = -g * .8; m.aR = g * .8; } } else if (q.st === 'act' || s >= 5) { q.fetched = true; m.pull = 0; m.think = 0; m.want = a + PI; } break; }
        m.pull += dt; steer(m, dt, 1); const v = .9 * (.6 + .4 * sin(m.pull * 7)) * ss(.2, .5, m.pull); go(m, v, m.want, dt); turn(m, a, 6, dt); const g = stride(m, .75, dt, .6); m.pitch = .62; m.aL = m.aR = 1.0; m.spread = .1; m.roll = g * .05; if (m.pull > 2.5 && m.st === 'act') { m.st = q.st = 'gone'; m.s = q.s = 0; m.running = q.running = true; } break; }
      case 'mate': { const q = m.mate; m.pitch = 1.42 + .03 * sin(m.t * 5); m.hip = .07; m.lL = .1; m.lR = -.15; m.spread = .45; if (m.fetched && q && q.on) { m.aL = m.aR = 2.9; m.spread = .1; const dx = m.x - q.x, dy = m.y - q.y, d = hypot(dx, dy) || 1; if (d > .42) { m.x = q.x + dx / d * .42; m.y = q.y + dy / d * .42; } turn(m, Math.atan2(-dy, -dx), 5, dt); ooze(m, fx, .2); } else { m.aL = 1.9 + .3 * sin(m.t * 3); m.aR = .4; if (m.st === 'act' && s > 5) to(m, 'gone'); } break; }
      case 'torch': { m.running = false; steer(m, dt, 1.6, false); const w = sin(s * 5.5 + m.r * 6); turn(m, m.want + w * .7, 7, dt); go(m, 1.05 - .3 * s / 2, m.dir, dt); const g = stride(m, 1.15, dt, .7); m.pitch = .12 + .2 * w; m.roll = .22 * g; m.aL = 2.1 + .8 * sin(s * 15); m.aR = 1.9 + .8 * sin(s * 13 + 2); m.spread = .55; if (s > 1.25 + .5 * m.r) drop(m, .45); break; }
      case 'choke': { steer(m, dt, 1.5); turn(m, m.want, 2, dt); m.gait += dt * 6.5; const g = sin(m.gait), cough = max(0, sin(s * 7.5)) * (sin(s * 1.9) > -.2 ? 1 : 0); go(m, .6 * (1 - .8 * cough), m.dir, dt); m.hip = .155; m.pitch = 1.18 + .16 * cough; m.aL = 1.25 + .4 * g; m.aR = 1.25 - .4 * g; m.lL = -.05 + .3 * g - .5; m.lR = -.05 - .3 * g - .5; m.spread = .12; m.roll = .05 * g;
        if ((m.tick -= dt) <= 0) { m.tick = .3; fx.fume(m.x - cos(m.dir) * .15, .2, m.y - sin(m.dir) * .15, .15, .3); } if (s > 2.3 + m.r) { m.hip = .155; drop(m, m.r < .5 ? 1.1 : .2); } break; }
      case 'drag': { steer(m, dt, 1.8); turn(m, m.want, 1.2, dt); m.gait += dt * 4.6; const g = sin(m.gait), tired = 1 - ss(1.9, 3.2, s); go(m, 1.1 * max(0, g) * tired, m.dir, dt); m.hip = .075; m.pitch = 1.42 - .1 * max(0, g); m.aL = 2.1 + .8 * cos(m.gait); m.aR = 2.1 - .8 * cos(m.gait); m.lL = -.12; m.lR = .1 + .15 * max(0, g); m.spread = .3; m.roll = .1 * g; ooze(m, fx, .11); if (s > 3.3) { if (!m.calm) fx.pool(m.x, m.y, .24, m.r * 40, .5, false); m.aL = 2.5; m.pitch = 1.52; to(m, 'lie'); } break; }
      case 'blind': { steer(m, dt, 2, false); turn(m, m.want + 1.2 * sin(s * 1.7 + m.r * 6) * m.side, 2.6, dt); const v = .62 * (.55 + .45 * sin(s * 4.2)), ok = go(m, v, m.dir, dt), g = stride(m, .75, dt, .6); m.pitch = .3 + .06 * shakyOf(m); m.aL = 2.35; m.aR = sin(s * 1.3) > .3 ? 1.55 + .2 * sin(s * 5) : 2.35; m.spread = -.22; m.roll = .1 * g; if (!ok) m.want += PI * .6 * m.side; if (s > 2.5 + .7 * m.r) drop(m, 1.2); break; }
    }
  }
  const shakyOf = m => sin(m.t * 11 + m.r * 5);
  function ooze(m, fx, every) { if (m.calm) return; if (m.lx !== m.lx) { m.lx = m.x; m.ly = m.y; } const d = hypot(m.x - m.lx, m.y - m.ly); if (d > every) { fx.smear(m.x - cos(m.dir) * .12, m.y - sin(m.dir) * .12, Math.atan2(m.y - m.ly, m.x - m.lx), .19, m.r * 50); m.lx = m.x; m.ly = m.y; } }
  function off(m) { if (!m.on) return; m.on = false; alive--; if (m.mate) { m.mate.mate = null; m.mate = null; } m.owner = m.away = null; m.running = false; }

  /* ---- drawing: every part is one matrix, written straight into the buffers ---- */
  const setCol = (mesh, i, col, k) => { c.copy(col).lerp(CHAR, k.char); if (k.fade) c.multiplyScalar(1 - .75 * min(1, k.fade)); if (k.burn > 0 && mesh !== hats) c.lerp(HOT, .28 * k.burn * (.6 + .4 * sin(k.t * 23 + i))); const a = mesh.instanceColor.array; a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; mesh.fade.array[i] = k.fade; };
  const write = (mesh, i, x, y, z, p, sx, sy, sz) => { const e = mesh.instanceMatrix.array, o = i * 16; e[o] = x.x * sx; e[o + 1] = x.y * sx; e[o + 2] = x.z * sx; e[o + 3] = 0; e[o + 4] = y.x * sy; e[o + 5] = y.y * sy; e[o + 6] = y.z * sy; e[o + 7] = 0; e[o + 8] = z.x * sz; e[o + 9] = z.y * sz; e[o + 10] = z.z * sz; e[o + 11] = 0; e[o + 12] = p.x; e[o + 13] = p.y; e[o + 14] = p.z; e[o + 15] = 1; };
  function limb(m, u, s, a, spread, len, thick, col) { // from a joint u up the body and s to its side; a swings from "down along the body" to the front
    P.set(m.x, m.h, m.y).addScaledVector(U, u * SIZE).addScaledVector(S, s * SIZE); D.copy(U).multiplyScalar(-cos(a)).addScaledVector(F, sin(a)).addScaledVector(S, spread * Math.sign(s)).normalize(); if (P.y < .03) P.y = .03; const tip = P.y + D.y * len * SIZE; if (tip < .02) { D.y = max(-1, (.02 - P.y) / (len * SIZE)); const f = Math.sqrt(max(1e-4, 1 - D.y * D.y)) / (hypot(D.x, D.z) || 1); D.x *= f; D.z *= f; }
    X.crossVectors(D, S).normalize(); Z.crossVectors(X, D); setCol(limbs, nL, col, m); write(limbs, nL++, X, D, Z, P, thick * SIZE, len * SIZE, thick * SIZE); }
  function draw(m) {
    const cy = cos(m.dir), sy = sin(m.dir), cp = cos(m.pitch), sp = sin(m.pitch), cr = cos(m.roll), sr = sin(m.roll); U.set(cy * sp, cp, sy * sp); F.set(cy * cp, -sp, sy * cp); S.set(-sy, 0, cy); if (sr) { D.copy(U); U.multiplyScalar(cr).addScaledVector(S, sr); S.multiplyScalar(cr).addScaledVector(D, -sr); }
    limb(m, .155, .078, m.aL, m.spread, .2, .92, m.coat); limb(m, .155, -.078, m.aR, m.spread, .2, .92, m.coat);
    if (m.st !== 'hands') { limb(m, -.03, .036, m.lL, .08, .24, 1.12, m.hat); limb(m, -.03, -.036, m.lR, .08, .24, 1.12, m.hat);
      P.set(m.x, m.h, m.y); setCol(coats, nT, m.coat, m); write(coats, nT++, F, U, S, P, SIZE, SIZE, SIZE);
      P.addScaledVector(U, .19 * SIZE); setCol(limbs, nL, m.skin, m); write(limbs, nL++, F, U, S, P, 1.35 * SIZE, .075 * SIZE, 1.35 * SIZE); P.addScaledVector(U, .052 * SIZE); setCol(hats, nH, m.hat, m); write(hats, nH++, F, U, S, P, SIZE, SIZE, SIZE); }
  }
  const flush = (mesh, n) => { mesh.count = n; mesh.visible = n > 0; if (!n) return; for (const a of [mesh.instanceMatrix, mesh.instanceColor, mesh.fade]) a.needsUpdate = true; };
  const NONE = [];
  return {
    men, spawn, get alive() { return alive; }, get room() { return limit - alive; },
    setup(isOpen, low) { if (isOpen) open = isOpen; limit = low ? 4 : MAX; },
    update(dt, tanks, fx) { if (!alive && !coats.visible && !limbs.visible) return; nT = nL = nH = 0; for (const m of men) { if (!m.on) continue; if (fx) live(m, dt, fx, tanks || NONE); if (m.on && m.t >= m.wait && m.st !== 'wait') draw(m); } flush(coats, nT); flush(limbs, nL); flush(hats, nH); },
    leave(owner) { for (const m of men) if (m.on && m.owner === owner) off(m); },
    clear() { for (const m of men) off(m); for (const m of [coats, limbs, hats]) { m.count = 0; m.visible = false; } },
  };
}
