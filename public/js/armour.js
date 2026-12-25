// Armour, guns that pierce it and what lies behind it. Pure functions, no DOM, no three.js: the sim decides with them, the screen foretells and draws with them.
// Plates are [mm, slope in degrees]. A tank is an oriented box (hull) with a turret on it that has its own bearing. x forward, y to its right, in cells.
const PI = Math.PI, { cos, sin, abs, hypot, min, max } = Math, RAD = PI / 180;
const wrap = (a) => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; };

/** Half the length and width of a hull with collision radius 0.42; others in proportion. EDGE = how much a shell's own width adds. */
export const HALF_L = 0.48, HALF_W = 0.29, EDGE = 0.04;
const RING = 0.2;                               // half the width of the turret seen from any side
export const OUT = { ricochet: 0, stop: 1, pierce: 2, plate: 3 }, FACES = ['front', 'side', 'rear'];
/** What can break, in the order of the bits of `mods`. The first five heal (tank.brk holds their seconds), the crew does not (tank.lost). */
export const MODULES = ['engine', 'track', 'gun', 'turret drive', 'fire', 'ammunition', 'driver', 'gunner', 'loader', 'commander'];
export const ENGINE = 0, TRACK = 1, GUN = 2, DRIVE = 3, FIRE = 4, AMMO = 5, DRIVER = 6, GUNNER = 7, LOADER = 8, COMMANDER = 9, CREW_BITS = 15 << DRIVER;
export const WEAK = 1 << 10;                    // struck a weak spot: visor, machine gun ball, cupola
/** Seconds until a crew has repaired it: engine, track, gun, turret drive, fire put out. */
export const REPAIR = [5, 2.6, 4, 6, 3], FOE_BURN = 2.4, FOE_REPAIR = [99, 6, 6, 8, FOE_BURN];

// h = hull, t = turret: front, side, rear. pen = mm its gun pierces at a right angle. soft = no tank armour at all: whatever hits it finishes it. dug = only the turret stands out of the ground.
const V = (pen, h, t, more) => ({ pen, h, t, ...more }), S = (pen, mm = 10) => ({ pen, h: [[mm, 20], [mm, 0], [mm, 0]], t: [[mm, 20], [mm, 0], [mm, 0]], soft: true });
const round = (f, s, r = s) => [[f, 10], [s, 15], [r, 10]];
const J = S(0), M = S(0, 8);
/** The vehicles of each army by foe letter. Real thicknesses of the machines named in js/hulls.js, rounded. */
export const ARMY = {
  trench: {
    a: V(132, 0, round(80, 45, 45), { dug: true }),
    b: V(132, [[80, 10], [30, 0], [20, 10]], round(50, 30)),                 // Panzer IV
    c: V(185, [[80, 55], [45, 25], [40, 30]], round(110, 45)),               // Panther
    d: V(80, [[35, 15], [15, 0], [15, 10]], round(30, 15)),                  // Panzer II
    e: V(90, [[80, 10], [30, 0], [20, 10]], round(16, 16)),                  // flak on a Panzer IV
    f: V(165, [[100, 9], [80, 0], [80, 9]], round(110, 80)),                 // Tiger
    h: V(132, [[60, 15], [30, 0], [30, 10]], round(57, 30)),
    i: V(90, [[50, 20], [30, 0], [20, 10]], round(30, 20)),
    k: V(0, [[30, 20], [20, 15], [15, 10]], round(15, 15)), l: V(0, [[60, 12], [30, 0], [30, 10]], round(57, 30)),
  },
  rime: {
    a: V(138, 0, round(75, 60, 52), { dug: true }),
    b: V(138, [[45, 60], [45, 40], [45, 45]], round(90, 75, 52)),            // T-34/85
    c: V(150, [[45, 60], [45, 40], [45, 45]], round(60, 52, 45)),            // T-34/57
    d: V(90, [[45, 30], [15, 0], [25, 45]], round(50, 35)),                  // T-70
    e: V(90, [[45, 30], [15, 0], [15, 20]], round(35, 35)),
    f: V(160, [[120, 25], [90, 10], [60, 40]], round(110, 90)),              // IS-2
    h: V(138, [[45, 60], [45, 40], [45, 45]], round(52, 52, 45)),
    i: V(90, [[45, 60], [45, 40], [45, 45]], round(20, 20)),
    k: V(0, [[35, 30], [15, 0], [15, 0]], round(15, 15)), l: V(0, [[45, 60], [45, 40], [45, 45]], round(52, 52, 45)),
  },
  tide: {
    a: V(105, 0, round(50, 26, 26), { dug: true }),
    b: V(100, [[25, 15], [25, 10], [20, 15]], round(33, 26)),                // Type 97 Chi-Ha
    c: V(125, [[50, 15], [25, 10], [20, 15]], round(50, 25, 20)),            // Type 97, long gun
    d: V(80, [[12, 20], [12, 15], [10, 20]], round(12, 12)),                 // Type 95 Ha-Go
    e: V(80, [[25, 15], [25, 10], [20, 15]], round(16, 16)),
    f: V(150, [[75, 25], [35, 0], [50, 10]], round(75, 35, 50)),             // Type 5 Chi-Ri
    h: V(105, [[50, 15], [25, 10], [20, 15]], round(50, 25, 20)),
    i: V(90, [[50, 15], [25, 10], [20, 15]], round(25, 20)),
    k: V(0, [[25, 15], [25, 10], [20, 15]], round(12, 12)), l: V(0, [[25, 15], [25, 10], [20, 15]], round(33, 26)),
  },
  dune: { // about 1950: thicker plates, better shells on both sides (see AGE)
    a: V(185, 0, round(100, 75, 52), { dug: true }),
    b: V(185, [[97, 58], [80, 0], [45, 17]], round(170, 120, 60)),           // T-55
    c: V(170, [[40, 55], [20, 0], [15, 0]], round(40, 20)),                  // AMX-13/90
    d: V(140, [[40, 55], [20, 0], [15, 0]], round(40, 20)),                  // AMX-13
    e: V(110, [[45, 60], [45, 40], [45, 45]], round(20, 20)),
    f: V(210, [[118, 57], [60, 12], [38, 0]], round(150, 90)),               // Centurion
    h: V(185, [[45, 60], [45, 40], [45, 45]], round(90, 75, 52)),
    i: V(110, [[51, 56], [38, 0], [38, 0]], round(50, 38)),
    k: V(0, [[25, 30], [15, 0], [15, 0]], round(15, 15)), l: V(0, [[64, 47], [38, 0], [38, 0]], round(89, 51)),
  },
  pyre: {
    a: V(105, 0, round(60, 45, 45), { dug: true }),
    b: V(100, [[50, 15], [42, 9], [40, 20]], round(50, 40)),                 // M15/42
    c: V(140, [[60, 45], [45, 10], [40, 20]], round(60, 45, 45)),            // P26, long gun
    d: V(80, [[30, 10], [15, 0], [15, 0]], round(30, 15)),                   // L6/40
    e: V(80, [[42, 15], [25, 9], [25, 20]], round(20, 20)),
    f: V(130, [[80, 45], [45, 10], [40, 20]], round(80, 45, 45)),            // P26/40
    h: V(120, [[50, 15], [42, 9], [40, 20]], round(50, 40)),
    i: V(90, [[50, 15], [42, 9], [40, 20]], round(30, 25)),
    k: V(0, [[30, 10], [25, 9], [25, 10]], round(15, 15)), l: V(0, [[50, 15], [42, 9], [40, 20]], round(50, 40)),
  },
};
/** The same in every army. Bosses are thick in front and wear down by hp; a hit in the flank or rear reaches the engine. */
const ANY = { g: S(150), j: J, m: M, ...Object.fromEntries([...'vwyuz'].map((k) => [k, V(190, [[k === 'w' ? 80 : 90, 0], [60, 0], [40, 0]], round(90, 60, 45))])) };
/** The crews' tanks by class: M4 Sherman, Churchill, M24 Chaffee, Cromwell with its blade. pen lives in CLASSES (js/const.js). */
export const CREWS = [
  V(0, [[64, 47], [38, 0], [38, 10]], round(76, 51)), V(0, [[102, 0], [76, 0], [51, 0]], round(89, 76)),
  V(0, [[25, 60], [25, 12], [19, 0]], round(38, 25)), V(0, [[64, 20], [43, 0], [32, 0]], round(76, 57)),
];
/** What the crews' shells pierce more in the desert, a few years on: APDS instead of plain shot. */
const AGE = { dune: 1.65 };
export const ageOf = (army) => AGE[army] ?? 1;
/** The plates of a tank. army = key of BIOMES. */
export const plateOf = (t, army) => (t.k === 'p' ? CREWS[t.cls | 0] ?? CREWS[0] : ANY[t.k] ?? (ARMY[army] ?? ARMY.trench)[t.k] ?? ARMY.trench.b);

// ---------- where a shell meets a hull
export const face = { i: 0, nx: 0, ny: 0, in: false };   // of the last boxHit that found something: 0 front, 1 side, 2 rear, and its outward normal in the world
/** Time in [0, T] at which a point flying from (x,y) with (vx,vy) enters the hull's box, or -1. Inside from the start counts as 0 (face.in). */
export function boxHit(t, x, y, vx, vy, T) {
  const q = t.r / 0.42, L = HALF_L * q + EDGE, W = HALF_W * q + EDGE, c = cos(t.a), s = sin(t.a), dx = x - t.x, dy = y - t.y;
  const u = dx * c + dy * s, v = dy * c - dx * s, du = vx * c + vy * s, dv = vy * c - vx * s;
  if (abs(u) < L && abs(v) < W) { // the hull has turned or driven onto it: the nearest face that it flies against
    const a = (L - abs(u)) * (u * du > 0 ? 9 : 1), b = (W - abs(v)) * (v * dv > 0 ? 9 : 1); side(a < b, u, v, c, s); face.in = true; return 0;
  }
  const tu0 = du ? (-Math.sign(du) * L - u) / du : abs(u) < L ? -Infinity : Infinity, tu1 = du ? (Math.sign(du) * L - u) / du : Infinity;
  const tv0 = dv ? (-Math.sign(dv) * W - v) / dv : abs(v) < W ? -Infinity : Infinity, tv1 = dv ? (Math.sign(dv) * W - v) / dv : Infinity;
  const at = max(tu0, tv0); if (!(at >= 0 && at <= T && at < min(tu1, tv1))) return -1;
  side(tu0 > tv0, -du, -dv, c, s); face.in = false; return at;
}
function side(ends, u, v, c, s) { const n = (ends ? u : v) < 0 ? -1 : 1; face.i = ends ? (n > 0 ? 0 : 2) : 1; face.nx = ends ? c * n : -s * n; face.ny = ends ? s * n : c * n; }

// ---------- what it does there
/** Two numbers in [0, 1) that belong to this shell and this tank: how high it strikes, and small luck. The same on every machine. */
export function rolls(a, b) {
  let h = Math.imul((a | 0) + 0x9e37, 0x85ebca6b) ^ b; for (const c of [13, 16]) { h ^= h >>> c; h = Math.imul(h, 0xc2b2ae35); }
  h ^= h >>> 15; return [((h >>> 0) % 4096) / 4096, ((h >>> 12) % 4096) / 4096];
}
export const idNo = (id) => { let n = 0; for (const c of String(id)) n = n * 31 + c.charCodeAt(0); return n | 0; };
/** Inside a hull of radius 0.42: [bit, x, y, radius]. The last five turn with the turret. */
export const INSIDE = [[DRIVER, 0.29, -0.13, 0.05], [AMMO, 0.12, 0.17, 0.06], [AMMO, 0.02, -0.18, 0.06], [FIRE, -0.2, 0.2, 0.05], [FIRE, -0.2, -0.2, 0.05], [ENGINE, -0.33, 0, 0.11]];
export const TOP = [[GUN, 0.14, 0, 0.04], [GUNNER, 0.07, -0.1, 0.05], [LOADER, -0.02, 0.11, 0.05], [COMMANDER, -0.13, -0.07, 0.05], [DRIVE, 0, 0, 0.03]], RACK = [AMMO, -0.17, 0.07, 0.05];
const LOW = 0.13, HIGH = 0.62, FLAT = cos(70 * RAD), THIN = 6; // struck below LOW: the tracks, above HIGH: the turret. A shell that pierces THIN times the plate does not glance off
/**
 * One shell against one tank. at = { x, y } where it strikes, from the middle of the tank; dx, dy = its way (length 1); f = { i, nx, ny } of the face; pen in mm; high, luck from rolls().
 * Returns { out, turret, face, mm (as the shell meets it), nx, ny, mods (bits), depth (cells it goes on inside), soft }.
 */
export function strike(p, t, at, dx, dy, f, pen, high = 0.4, luck = 1) {
  const q = t.r / 0.42, off = abs(at.x * dy - at.y * dx) / q, r = { out: OUT.stop, turret: !!p.dug || (high > HIGH && off < RING), face: f.i, mm: 0, nx: f.nx, ny: f.ny, mods: 0, depth: 0, soft: !!(p.soft || p.dug) };
  const c = cos(t.a), s = sin(t.a), v = (at.y * c - at.x * s) / q;
  let plate, slope;
  if (r.turret) { // round, but thickest where the gun is: the bearing of the shell counts, not the place
    const from = wrap(Math.atan2(-dy, -dx) - t.ta), n = Math.round(from / (PI / 2)); r.face = [0, 1, 2][abs(n)]; [plate, slope] = p.t[r.face];
    const a = t.ta + n * PI / 2; r.nx = cos(a); r.ny = sin(a);
    if (high > 0.93) { plate *= 0.55; slope = 0; r.mods |= WEAK; }
  } else {
    [plate, slope] = p.h[r.face];
    if (r.face === 0 && high > 0.28 && high < 0.42 && abs(v) > 0.06 && abs(v) < 0.2) { plate *= 0.6; slope = 0; r.mods |= WEAK; }
    if (high < LOW && !p.soft && (r.face === 1 || abs(v) > 0.18)) { plate += 12; slope = 0; r.mods |= 1 << TRACK; }
  }
  const k = max(0.02, -(dx * r.nx + dy * r.ny)) * cos(slope * RAD); r.mm = min(999, Math.round(plate / k));
  if (k < FLAT && pen < plate * THIN) { r.out = OUT.ricochet; return r; }
  if (pen < r.mm) { if (r.turret && r.face === 0 && off < 0.06 && luck < 0.4) r.mods |= 1 << GUN; return r; }
  r.out = OUT.pierce;
  // Inside: everything near its way, the splinters spread the further the more it had left.
  const over = min(1.5, pen / max(1, r.mm) - 1), spall = 0.055 + 0.055 * over, x0 = at.x / q, y0 = at.y / q, len = r.depth = 0.35 + min(0.95, over * 1.2);
  const near = (x, y, rad) => { const u = max(0, min(len, (x - x0) * dx + (y - y0) * dy)); return hypot(x0 + dx * u - x, y0 + dy * u - y) < rad + spall; };
  if (!r.turret) for (const [b, x, y, rad] of INSIDE) if (near(x * c - y * s, x * s + y * c, rad)) r.mods |= 1 << b;
  const tc = cos(t.ta), ts = sin(t.ta); for (const m of r.turret ? [...TOP, RACK] : TOP) if ((r.turret || (m[0] !== GUN && m[0] !== DRIVE)) && near(m[1] * tc - m[2] * ts, m[1] * ts + m[2] * tc, m[3])) r.mods |= 1 << m[0];
  return r;
}
export const crewLost = (mods) => { let n = 0; for (let b = DRIVER; b <= COMMANDER; b++) if (mods & (1 << b)) n++; return n; };

/**
 * Would a shot along `path` (castShell) pierce whom it meets? 2 yes, 1 only turret or hull or narrowly, 0 no, null: it meets nobody. tanks: everyone but the shooter.
 */
export function foresee(path, tanks, pen, army) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = hypot(b.x - a.x, b.y - a.y); if (!(l > 1e-6)) continue;
    const dx = (b.x - a.x) / l, dy = (b.y - a.y) / l; let best = l, hit = null, f = null;
    for (const t of tanks) if (t.alive && !(t.under > 0.5) && !(t.cloak > 0.7)) { const at = boxHit(t, a.x, a.y, dx, dy, best); if (at >= 0) { best = at; hit = t; f = { ...face }; } }
    if (!hit) continue;
    const p = plateOf(hit, army), at = { x: a.x + dx * best - hit.x, y: a.y + dy * best - hit.y }, q = [0.5, 0.8].map((h) => strike(p, hit, at, dx, dy, f, pen, h));
    if (hit.plate > 0 && abs(wrap(Math.atan2(at.y, at.x) - hit.a)) < 0.7) return 0;
    const n = q.filter((o) => o.out === OUT.pierce).length; return n === 2 ? (q.some((o) => pen < o.mm * 1.1) ? 1 : 2) : n;
  }
  return null;
}
