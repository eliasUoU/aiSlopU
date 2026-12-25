// Gravetread simulation. Pure JS: no DOM, no three. See dev/CONTRACT.md.
import {
  GRID_W, GRID_H, TICK, TANK_R, SHELL_R, MINE_R, BLAST_R, MINE_FUSE, MINE_ARM, FOES, WEAPONS, RELICS, TOP_ARMOR, MAX_SPARE, MAX_COPIES, SKILLS, FLAME_S, FLAME_BACK, HOUND, BEE, WIND_S, SPINDLE, RAM, LEVELS, CLASSES, BIOMES } from './const.js';
import { PASSIVES } from './items.js';
import { statsOf, statsFor, cleanLoadout, fanOf, mulberry, relic, take, copiesOf, ARMS_MOST, IDX, NO_RELICS } from './rogue.js';
import { reveal } from './loot.js';
import * as A from './armour.js';
export { statsOf, fanOf };
import { think } from './ai.js';
import { muster } from './muster.js';

export const MAX_SHELLS = 40, MAX_MINES = 20, MAX_FOES = 20;
export const SNAP_LIMIT = 3400;
const FOE_GRACE = 1.2;       // seconds before a hatched foe may fire
const OPEN_GRACE = 3.3;      // the same for foes that were there when the mission began
// Co-op, per extra player: tougher bosses, slightly faster reloads, and more walking foes.
const CREW_HP = 0.65, CREW_HASTE = 0.15;
const CREW_PUSH = 0.08; // and quicker shells
const MERCY = 0.25;
const MITE_BLAST = 1.1;
const TRIGGER_R = 1.0;       // an armed mine notices enemies of its owner this close
const HOT_FUSE = 0.4;        // time between noticing and blowing
const HOT_TIME = 1.5;        // warning before the natural fuse ends
const CHAIN_DELAY = 0.08;
const SHELL_LIFE = 14;       // guards against endless shield ping-pong
const STAGGER = 0.55;        // a turned shell rocks the shield bearer back for this long
const PLATE_TURN = 0.6;      // rad/s while it faces someone in sight: slower than any hull can circle at arm's length
const ARMOR_MERCY = 0.9;     // time to get clear after the armour gave way
const PULL_V = 0.45;
const DEEP_FOES = [11, 26, 36, 41];    // from each of these missions on, one more walking foe
const FAST = 0.4;           // and their shells fly this much faster there
const HEAT = 0.32;          // foes at the bottom reload this much faster and shoot a little harder, to match a grown loadout
const HUSH = 0.5;            // Martyr: how fast foes and their shells run while time is slowed
const FIRE_KILL = 0.3;       // seconds in a flame that make one hit
const KINDLE_S = 0.35, BURN_S = 1.2, SPREAD_S = 0.75, NEAR_COAL = 0.25; // crates: flame until one catches, how long it burns, when it lights those it touches, reach of coals on the floor
const MUD = 0.6;             // speed left in deep mud, snow, sand or ash
const GRIP = 2.2, FOE_GRIP = 5; // how quickly a hull on ice comes round to where it is steered (1/s)
const BELL_R = 4, BELL_S = 1.6; // Widow Bell: reach and seconds of stun
const HOOK_V = 7, HOOK_S = 0.9; // Gaff: how fast and how long it drags
const LOB_NEAR = 1.6, LOB_FAR = 9; // cells the mortar can throw
const FLAIL_R = 1.2, FLAIL_V = 8; // the Censer Chain's circle and its rad/s
const MAX_EMBERS = 16, EMBER_S = 2;
const WICK = WEAPONS.findIndex((w) => w.key === 'wicks'), REVENANT = WEAPONS.findIndex((w) => w.key === 'revenant');
const HOUND_V = 5.2, HOUND_S = 7, HOUND_R = 0.9; // the Clockwork Hound: its pace, how long the spring lasts, its burst
const STINGS = 3, STING_S = 6; // bee stings that make one hit, and how long a hull remembers them
const WARD_ARC = 0.75, WARD_V = 3; // Warden: half the arc it covers, and its pace round the hull (rad/s) with one copy
const SOUND = Object.freeze([0, 0, 0, 0, 0]); // nothing broken
const HOLED_MERCY = 0.5;     // after a shell went in and the crew fights on
const NONE = Object.freeze([]), IDLE = Object.freeze({ mx: 0, my: 0 });
const E = 1e-7;
const PI = Math.PI, TAU = PI * 2;

// Hull turn and turret slew (rad/s) per foe kind.
export const HULL_TURN = { m: 2.8, k: 2, l: 4.5, v: 1.4, w: 2.2, u: 2.4, a: 3, b: 4, c: 5, d: 6.5, e: 4, f: 2.3, g: 3, h: 5.5, i: 2.5, j: 8, y: 1.8, z: 3.5, n: 1, q: 1, r: 1, s: 1, t: 4.5 };
const SLEW = { m: 9, k: 1.2, l: 3.2, v: 1.1, w: 2, u: 2.2, a: 1.3, b: 1.9, c: 2.6, d: 2.6, e: 2.1, f: 2.2, g: 2.4, h: 3.2, i: 1.7, j: 8, y: 1.6, z: 3.4, n: 2, q: 2.2, r: 1, s: 2, t: 3 };

// ---------- small helpers ----------
export function wrapAngle(a) {
  a %= TAU;
  return a > PI ? a - TAU : a < -PI ? a + TAU : a;
}
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v) => (Number.isFinite(v) ? v : 0);
const isP = (id) => id[0] === 'p';
const radiusOf = (k) => (k === 'p' ? TANK_R : FOES[k].r ?? (FOES[k].small ? 0.3 : TANK_R));
const maxHpOf = (k) => (k === 'p' ? 1 : FOES[k].hp ?? 1);
export const muzzleDist = (tank) => tank.r + 0.2;

function turnToward(a, target, max) {
  const d = wrapAngle(target - a);
  return wrapAngle(a + clamp(d, -max, max));
}

/** Does this cell stop shells (and sight)? Outside the grid is wall. */
export function blocksShell(g, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h) return true;
  const c = g.tiles[cy * g.w + cx];
  return c === '#' || c === 'H' || c === 'x' || c === 'W' || c === 'D' || c === 'C';
}
/** Does this cell stop tanks? */
export function blocksTank(g, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h) return true;
  const c = g.tiles[cy * g.w + cx];
  return c === '#' || c === 'H' || c === 'x' || c === 'W' || c === 'o' || c === 'D' || c === 'C';
}

// ---------- creation ----------
function makeTank(g, id, k, slot, name, x, y, a) {
  const hp = maxHpOf(k);
  return {
    id, k, slot, name, x, y, a, ta: a, vx: 0, vy: 0, r: radiusOf(k), hp, maxHp: hp, alive: true,
    cd: 0, cloak: 0, phase: 0, st: 0, ai: {}, shellsOut: 0, minesOut: 0,
    born: g.t, mercy: 0, mineCd: 0, reveal: 0, plate: FOES[k]?.plate ?? 0, stag: 0,
    stun: 0, slow: 0, slowT: 0, jam: 0, under: 0, heat: 0,
    cls: 0, w: 0, wg: 1, p: NONE, pg: NONE, relics: NO_RELICS, pairs: NONE, armor: 0, spare: 0, kills: 0,
    skill: 0, skillN: 0, act: 0, dir: 1, pas: NONE, wound: 0, ward: 0,
    brk: [0, 0, 0, 0, 0], lost: 0, holed: 0, // js/armour.js: seconds until each module works again, bits of the crew that is out, shells that went in
  };
}

/**
 * delve (The Long Below only) = { bank: { scrap, keys, lives, freeUsed } (the run itself: the sim writes to it), doors: { n,e,s,w: 'shut'|'open'|'locked'|'cracked' },
 * things, got (group -> slots served), shaft {x,y}|null, peace (no fight), visit }. mission may add deep (loops done), hp (factor on boss hp), grace (s).
 * loot = what hides in crates (js/loot.js) and spent = the cells among them that were broken before: those stay open. things = what lies on the floor of a campaign mission.
 * ff = false: nothing from another player harms a player, and shells of the crew fly through each other and through its hulls.
 * ff = 'full': sides no longer count. Every shell, flame and blast harms whoever it meets, foes among themselves and the crew too.
 * level = index into LEVELS. It has to stay the same while a mission is tried again, or skipFoes means other foes.
 */
export function createGame({ mission, players = [], skipFoes = [], seed = 1, delve = null, loot = null, spent = [], things = [], ff = true, level = 1 }) {
  const hard = LEVELS[level] ?? LEVELS[1];
  const g = {
    t: 0, mission, w: GRID_W, h: GRID_H, tiles: new Array(GRID_W * GRID_H).fill('.'), tileRev: 0,
    tanks: [], shells: [], mines: [], lobs: [], marks: [], powder: [], embers: [], kindling: {}, burning: [], events: [], over: null, overT: 0, rng: mulberry(seed),
    nextId: 1, nextHatch: 0, crew: Math.max(1, Math.min(4, players.length)), haste: 1, push: 1, shroud: 0, hush: 0, hushCd: 0,
    grace: mission.grace ?? OPEN_GRACE, ff, wits: hard.wits, army: BIOMES[mission.chapter]?.key ?? 'trench', loot: new Map(), spent: [], things: null, taken: [], got: {},
  };
  if (loot) { g.things = things; for (const l of loot) if (!spent.includes(l.i)) g.loot.set(l.i, l); }
  if (delve) Object.assign(g, { bank: delve.bank, doors: { ...delve.doors }, things: delve.things ?? [], got: delve.got ?? {}, shaft: delve.shaft ?? null, peace: !!delve.peace, visit: delve.visit ?? 1, exit: null, doorT: 0 });
  const spawns = {}, foes = [], cell = (x, y) => mission.map[y]?.[x] ?? '.';
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const c = cell(x, y), round = [cell(x + 1, y), cell(x - 1, y), cell(x, y + 1), cell(x, y - 1)];
      if ('#HxoW~DC'.includes(c) || c === 'i') { g.tiles[y * g.w + x] = c; continue; }
      for (const f of '~i') if (round.filter((q) => q === f).length > 2) g.tiles[y * g.w + x] = f; // whoever starts in a pool stands in it
      if (c === '.') continue;
      if (c >= '1' && c <= '4') spawns[+c - 1] ??= { x: x + 0.5, y: y + 0.5 };
      else if (FOES[c] || c === 'I') foes.push({ k: c === 'I' ? 'i' : c, x: x + 0.5, y: y + 0.5 }); // i is ice, so maps write the Ossuary as I
    }
  }
  for (const i of [...spent, ...(g.things ?? []).map((q) => Math.floor(q.y) * g.w + Math.floor(q.x))]) if (g.tiles[i] === 'x') g.tiles[i] = '.'; // nothing hides twice, and nothing lies inside a crate
  const facing = (x, y) => (Math.abs(x - g.w / 2) < 0.6 ? Math.atan2(g.h / 2 - y, 0) : x < g.w / 2 ? 0 : PI);
  for (const p of players) {
    const s = spawns[p.slot] ?? Object.values(spawns)[0] ?? { x: 1.5, y: 1.5 };
    const t = makeTank(g, 'p' + p.slot, 'p', p.slot, cleanName(p.name), s.x, s.y, facing(s.x, s.y));
    equip(g, t, p.load ?? {});
    const st = statsOf(t);
    t.armor = Math.min(st.maxArmor, st.armor + (relic(t, 'door') && (mission.fight ?? mission.id) % (4 - relic(t, 'door')) === 0 ? 1 : 0));
    Object.assign(t, { spare: st.spare, skillN: st.skills, bell: relic(t, 'widowbell') > 0, streak: 0, loaded: false, fuel: 0, puff: -9, spin: 0, calm: 0, stitched: 0, hits: 0, scrap: 0, shots: 0, rest: 0 });
    g.shroud = Math.max(g.shroud, st.notice);
    g.tanks.push(t);
  }
  const chill = Math.min(5, g.tanks.reduce((n, t) => n + relic(t, 'chill'), 0)), hurry = g.tanks.reduce((n, t) => Math.max(n, statsOf(t).hurry), 0);
  const depth = clamp(((mission.id ?? 1) - 4) / 46, 0, 1);
  g.depth = clamp(((mission.id ?? 1) - 1) / 49, 0, 1);
  g.push = (1 + FAST * depth) * (1 + CREW_PUSH * (1 + depth) * (g.crew - 1));
  g.haste = (1 - CREW_HASTE * (g.crew - 1)) * (1 - HEAT * depth) * (1 + 0.07 * chill) / (1 + hurry);
  if (mission.deep) { const q = Math.min(6, mission.deep); g.push *= 1 + 0.08 * q; g.haste *= 0.9 ** q; } // further down than the bottom
  if (mission.haste) g.haste *= mission.haste;
  g.push *= hard.push; g.haste *= hard.haste;
  thin(foes, hard.foes);
  reinforce(g, foes, Object.values(spawns), hard);
  const skip = new Set(skipFoes);
  foes.forEach((f, n) => {
    const id = 'e' + n;
    if (skip.has(id)) return;
    const t = makeTank(g, id, f.k, -1, FOES[f.k].name, f.x, f.y, facing(f.x, f.y));
    if (FOES[f.k].boss) t.hp = t.maxHp = Math.round(t.maxHp * (mission.hp ?? 1) * hard.hp * (1 + CREW_HP * (g.crew - 1)));
    settle(g, t);
    t.cd = g.grace + g.shroud + g.rng() * 0.8 - (f.k === 'm' ? RAM.early : 0);
    g.tanks.push(t);
  });
  for (const t of [...g.tanks]) if (FOES[t.k]?.boss) muster(g, t);
  separate(g); // players that had to share a spawn, big hulls next to small ones
  if (g.doors) { for (const side in g.doors) paintDoor(g, side); if (g.peace) g.over = 'win'; }
  return g;
}

/**
 * Gives a player's tank what a loadout holds, at the start of a fight or in the middle of one. The sim keeps the given object and writes to it what
 * lasts beyond the fight: s (Nameless Saint, Unlit Lantern spent), k (pairs already announced), and r when the Bone Contract takes an item.
 */
export function equip(g, t, load) {
  const l = cleanLoadout(load), was = new Map(t.p.map((i, n) => [i, t.wait[n]])), old = t.stat;
  Object.assign(t, { load, cls: l.cls, w: l.w, wg: l.wg, p: l.p, pg: l.pg, relics: l.r });
  const st = statsOf(t);
  t.pairs = st.pairs; t.pas = l.p.map(() => 0);
  t.wait = l.p.map((i, n) => Math.min(st.waits[n], was.get(i) ?? st.waits[n] / 2));
  t.armor = Math.min(t.armor, st.maxArmor);
  if (old && st.skills > old.skills) t.skillN += st.skills - old.skills;
  for (const i of st.pairs) if (!load.k?.includes(i)) { (load.k ??= []).push(i); g.events.push({ e: 'pair', id: t.id, slot: t.slot, i }); }
}

/** An easy fight leaves some of the map's foes out: always one of those there are most of, never a boss, never the last of all. */
function thin(foes, share) {
  for (let n = foes.length - Math.max(1, Math.round(foes.length * share)); n > 0; n--) {
    const many = {}; for (const f of foes) if (!FOES[f.k].boss) many[f.k] = (many[f.k] ?? 0) + 1;
    const k = Object.keys(many).sort((a, b) => many[b] - many[a])[0]; if (!k) return;
    foes.splice(foes.findLastIndex((f) => f.k === k), 1);
  }
}

/** Co-op, the harder levels and the deeper missions: walking foes of the map bring company, listed after the map's own so ids stay put across retries. */
function reinforce(g, foes, spawns, hard) {
  const own = foes.length, walkers = foes.filter((f) => { const d = FOES[f.k]; return d.speed && !d.boss && !d.brood && !d.small && !d.home; }); // a crew gets company, not a swarm of Branders
  const id = g.bank ? 0 : g.mission.id ?? 1, deep = foes.some((f) => FOES[f.k].boss) ? 0 : DEEP_FOES.filter((m) => id >= m).length;
  const want = Math.min(MAX_FOES - 1 - own, deep + (own > 1 ? Math.round(own * Math.max(0, hard.foes - 1)) : 0) + Math.ceil((g.crew - 1) * Math.max(1, own * hard.crew)));
  for (let n = 0; n < want && walkers.length; n++) {
    const f = walkers[(n * 2 + (n >= walkers.length / 2 ? 1 : 0)) % walkers.length];
    // Flood from the original over open floor to the first cell with elbow room, well away from the crew.
    const seen = new Set([Math.floor(f.y) * g.w + Math.floor(f.x)]);
    for (const i of seen) {
      const cx = i % g.w, cy = Math.floor(i / g.w), x = cx + 0.5, y = cy + 0.5;
      if (foes.every((o) => Math.hypot(o.x - x, o.y - y) >= 1.9) && spawns.every((o) => Math.hypot(o.x - x, o.y - y) >= 7)) { foes.push({ k: f.k, x, y }); break; }
      for (const [u, v] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) if (!blocksTank(g, u, v)) seen.add(v * g.w + u);
    }
  }
}

/** Adds a foe mid-mission (Ossuary brood, Regent's court). Returns the tank, or null when full or blocked. */
export function spawnFoe(g, k, x, y) {
  if (!FOES[k] || blocksTank(g, Math.floor(x), Math.floor(y))) return null;
  let n = 0;
  for (const t of g.tanks) if (t.alive && t.slot < 0) n++;
  if (n >= MAX_FOES) return null;
  const t = makeTank(g, 'm' + g.nextHatch++, k, -1, FOES[k].name, x, y, g.rng() * TAU - PI);
  t.cd = FOE_GRACE;
  settle(g, t);
  g.tanks.push(t);
  g.events.push({ e: 'hatch', x: t.x, y: t.y });
  return t;
}

// ---------- tank movement ----------
/** Pushes a tank circle out of solid tiles, deepest contact first so flat walls have no seams. */
export function settle(g, t) {
  const r = t.r;
  for (let pass = 0; pass < 6; pass++) {
    let best = r * r - 1e-9, bx = 0, by = 0, found = false;
    const x1 = Math.floor(t.x + r), y1 = Math.floor(t.y + r);
    for (let cy = Math.floor(t.y - r); cy <= y1; cy++) {
      for (let cx = Math.floor(t.x - r); cx <= x1; cx++) {
        if (!blocksTank(g, cx, cy)) continue;
        const dx = t.x - clamp(t.x, cx, cx + 1), dy = t.y - clamp(t.y, cy, cy + 1);
        const d2 = dx * dx + dy * dy;
        if (d2 === 0) { // centre is inside a solid cell: leave through the nearest open face
          const ox = t.x - cx, oy = t.y - cy;
          let d = 9, nx = t.x, ny = t.y;
          if (!blocksTank(g, cx - 1, cy) && ox < d) { d = ox; nx = cx - r; ny = t.y; }
          if (!blocksTank(g, cx + 1, cy) && 1 - ox < d) { d = 1 - ox; nx = cx + 1 + r; ny = t.y; }
          if (!blocksTank(g, cx, cy - 1) && oy < d) { d = oy; nx = t.x; ny = cy - r; }
          if (!blocksTank(g, cx, cy + 1) && 1 - oy < d) { d = 1 - oy; nx = t.x; ny = cy + 1 + r; }
          if (d === 9) { nx = clamp(t.x, r, g.w - r); ny = clamp(t.y, r, g.h - r); }
          t.x = nx; t.y = ny; found = null; cy = y1 + 1;
          break;
        }
        if (d2 < best) { best = d2; bx = dx; by = dy; found = true; }
      }
    }
    if (found === false) return;
    if (found) {
      const d = Math.sqrt(best), push = r - d;
      t.x += (bx / d) * push; t.y += (by / d) * push;
    }
  }
}

/**
 * Steers and drives one tank against the tiles. A tiny move vector (length < 0.05) turns the hull in place.
 * Shielded hulls never reverse, so their plate always leads; nor do Branders, whose bow is the danger.
 */
export function moveTank(g, tank, mx, my, speed, turn, dt) {
  mx = num(mx); my = num(my);
  const dash = speed > 1e-3 && dashOf(tank);
  if (dash) { // Ram and Slip: straight on, whatever the floor
    const v = dash * (tank.dir || 1), c = Math.cos(tank.a) * v, s = Math.sin(tank.a) * v, u = Math.min(dt, tank.act), px = tank.x, py = tank.y;
    drive(g, tank, c * u, s * u);
    tank.vx = (tank.x - px) / dt; tank.vy = (tank.y - py) / dt; tank.ix = c * 0.2; tank.iy = s * 0.2;
    return;
  }
  const x0 = tank.x, y0 = tank.y, floor = g.tiles[Math.floor(y0) * g.w + Math.floor(x0)], ice = floor === 'i' && speed > 1e-3;
  const mag = Math.min(1, Math.hypot(mx, my));
  let vx = 0, vy = 0;
  if (mag > 1e-3) {
    const want = Math.atan2(my, mx);
    let diff = wrapAngle(want - tank.a), dir = 1;
    if (Math.abs(diff) > PI / 2 + 0.02 && !(tank.plate > 0) && tank.k !== 'm') { dir = -1; diff = wrapAngle(diff + PI); }
    const step = clamp(diff, -turn * dt, turn * dt);
    tank.a = wrapAngle(tank.a + step);
    const align = Math.max(0, Math.cos(diff - step));
    if (mag >= 0.05 && speed > 0) {
      const v = speed * mag * align * dir * (floor === '~' ? 1 - (1 - MUD) * slip(tank) : 1);
      vx = Math.cos(tank.a) * v; vy = Math.sin(tank.a) * v;
    }
  }
  if (ice) { // the hull keeps most of the way it had
    const k = Math.min(1, dt * (tank.k === 'p' ? GRIP : FOE_GRIP) / slip(tank));
    vx = num(tank.ix) + (vx - num(tank.ix)) * k; vy = num(tank.iy) + (vy - num(tank.iy)) * k;
  }
  drive(g, tank, vx * dt, vy * dt);
  tank.vx = (tank.x - x0) / dt; tank.vy = (tank.y - y0) / dt;
  if (speed > 1e-3) { tank.ix = ice ? tank.vx : vx; tank.iy = ice ? tank.vy : vy; }
}
/** Share of the floor's effect that reaches this hull (Track Spurs). */
const slip = (t) => (t.k === 'p' ? statsOf(t).grip : 1);
function drive(g, tank, dx, dy) {
  const n = Math.ceil(Math.hypot(dx, dy) / 0.15);
  for (let i = 0; i < n; i++) { tank.x += dx / n; tank.y += dy / n; settle(g, tank); }
}

// ---------- class abilities ----------
const doing = (t, cls) => t.act > 0 && t.k === 'p' && t.cls === cls;
const dashOf = (t) => (t.act > 0 && t.k === 'p' ? SKILLS[t.cls]?.dash ?? 0 : 0);
/** Out of reach of shells, fire and blasts: under the ground, or a Courier on the way. */
const gone = (t) => t.under > 0.5 || doing(t, 2);
/** Share of its pace that a hull has left: tracks, engine, driver. */
const limp = (t) => { const b = t.brk ?? SOUND; return b[A.TRACK] > 0 ? 0 : (b[A.ENGINE] > 0 ? 0.45 : 1) * (t.lost >> A.DRIVER & 1 ? 0.8 : 1); };
export const turnOf = (t) => ((t.brk ?? SOUND)[A.TRACK] > 0 ? 0 : statsOf(t).turn);
/** The turret's share: its drive, the gunner. */
const crank = (t) => ((t.brk ?? SOUND)[A.DRIVE] > 0 ? 0.4 : 1) * (t.lost >> A.GUNNER & 1 ? 0.75 : 1);
/** rad/s of a player's turret. The Chained Reliquary weighs it down. */
export const traverseOf = (t) => { const q = statsOf(t).slew; return (CLASSES[t.cls] ?? CLASSES[0]).traverse * (q ? Math.min(0.9, 0.4 + q * 0.05) : 1) * crank(t); };
const gunOut = (t) => (t.brk ?? SOUND)[A.GUN] > 0;
/** mm that a player's gun pierces; wound = how far a Slow Winch is wound. */
export const penOf = (t, army, wound = 0) => { const d = statsOf(t), w = WEAPONS[t.w] ?? WEAPONS[0]; return (CLASSES[t.cls] ?? CLASSES[0]).pen * (w.pen ?? 1) * A.ageOf(army) * (1 + 0.12 * (d.heavy || 0)) * (d.wind ? 1 + 1.4 * wound : 1); };
/** What moveTank should be given for a player right now. */
export const speedOf = (t) => statsOf(t).speed * limp(t) * (1 - (t.slow || 0)) * (t.act > 0 ? SKILLS[t.cls]?.speed ?? 1 : 1);
/** Starts the tank's ability if a charge is ready. c = the step's input. Touches only the tank, so a guest may call it to predict. */
export function useSkill(t, c = IDLE) {
  const st = statsOf(t), sk = SKILLS[t.cls];
  if (!sk || !t.alive || (sk.dash && t.brk?.[A.TRACK] > 0) || t.act > 0 || t.under > 0 || t.stun > 0 || !(t.skillN > 0)) return false;
  t.skillN--;
  if (!(t.skill > 0)) t.skill = st.skillCool;
  t.act = sk.time; t.dir = 1;
  if (sk.dash && Math.hypot(num(c.mx), num(c.my)) > 0.1) {
    const want = Math.atan2(c.my, c.mx);
    t.dir = t.cls === 2 && Math.abs(wrapAngle(want - t.a)) > PI / 2 ? -1 : 1; // the plough has to lead, a Courier may go backwards
    t.a = wrapAngle(t.dir < 0 ? want + PI : want);
  }
  return true;
}
/** Runs an ability down and winds up the next. The other half of the prediction. */
export function tickSkill(t, dt) {
  const st = statsOf(t);
  t.act = t.act - dt > 1e-6 ? t.act - dt : 0;
  t.under = clamp(t.under + (doing(t, 3) && t.act > 0.15 ? dt : -dt) / 0.15, 0, 1);
  if (t.skillN >= st.skills) t.skill = 0;
  else if ((t.skill -= dt) <= 0) { t.skillN++; t.skill = t.skillN < st.skills ? st.skillCool : 0; }
}
/** The plough: crates and foes ahead of a ramming Anvil. */
function plough(g, t) {
  const x = t.x + Math.cos(t.a) * 0.25, y = t.y + Math.sin(t.a) * 0.25, r = t.r + 0.05;
  for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
    if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h || g.tiles[cy * g.w + cx] !== 'x') continue;
    if (Math.hypot(x - clamp(x, cx, cx + 1), y - clamp(y, cy, cy + 1)) < r) breakCrate(g, cy * g.w + cx, t.id);
  }
  for (const o of g.tanks) {
    if (!o.alive || o.k === 'p' || o.under > 0.5 || Math.hypot(o.x - x, o.y - y) > o.r + r + 0.12) continue;
    if (FOES[o.k].boss) { hurt(g, o, 2, t.id); t.act = 0; } else snuff(g, o, 99, t.id);
  }
}

const heft = (t) => (t.k === 'p' ? 1 : FOES[t.k].speed === 0 ? 0 : FOES[t.k].boss ? 0.05 : FOES[t.k].small ? 2 : 1);

/** Pushes overlapping tanks apart. Rooted foes do not budge; bosses barely do. */
function separate(g) {
  const ts = g.tanks;
  for (let pass = 0; pass < 2; pass++) {
    let any = false;
    for (let i = 0; i < ts.length; i++) {
      const a = ts[i];
      if (!a.alive || gone(a)) continue;
      for (let j = i + 1; j < ts.length; j++) {
        const b = ts[j];
        if (!b.alive || gone(b)) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        const rr = a.r + b.r;
        if (Math.abs(dx) >= rr || Math.abs(dy) >= rr) continue;
        let d = Math.hypot(dx, dy);
        if (d >= rr) continue;
        if (d < 1e-6) { const q = i * 2.4 + j; dx = Math.cos(q); dy = Math.sin(q); d = 1; dx *= 1e-6; dy *= 1e-6; d = 1e-6; }
        const wa = heft(a), wb = heft(b), sum = wa + wb;
        if (!sum) continue;
        const push = (rr - d) / d / sum;
        a.x -= dx * push * wa; a.y -= dy * push * wa;
        b.x += dx * push * wb; b.y += dy * push * wb;
        if (wa) settle(g, a);
        if (wb) settle(g, b);
        any = true;
      }
    }
    if (!any) break;
  }
}

// ---------- shell flight ----------
// A shell is swept as a small axis-aligned box over the grid. The leading edges cross grid lines one at a time and only
// newly entered cells are tested, so nothing tunnels and faces shared by two wall cells are never seen.
let hitT = 0, hitX = false;
const plate = { i: 0, nx: 0, ny: 0, in: false }; // the face of the tank that flyShell found first
function nextHit(g, x, y, vx, vy, T) {
  const R = SHELL_R;
  const sx = vx > 1e-9 ? 1 : vx < -1e-9 ? -1 : 0, sy = vy > 1e-9 ? 1 : vy < -1e-9 ? -1 : 0;
  let lx = sx > 0 ? Math.floor(x + R - E) : Math.floor(x - R + E);
  let ly = sy > 0 ? Math.floor(y + R - E) : Math.floor(y - R + E);
  let tx = sx > 0 ? (lx + 1 - x - R) / vx : sx < 0 ? (lx - x + R) / vx : Infinity;
  let ty = sy > 0 ? (ly + 1 - y - R) / vy : sy < 0 ? (ly - y + R) / vy : Infinity;
  if (tx < 0) tx = 0;
  if (ty < 0) ty = 0;
  const ddx = sx ? 1 / Math.abs(vx) : 0, ddy = sy ? 1 / Math.abs(vy) : 0;
  for (;;) {
    if (tx <= ty) {
      if (tx > T) return false;
      const yy = y + vy * tx;
      const a = sy < 0 ? ly : Math.floor(yy - R + E), b = sy > 0 ? ly : Math.floor(yy + R - E);
      for (let c = a; c <= b; c++) if (blocksShell(g, lx + sx, c)) { hitT = tx; hitX = true; return true; }
      lx += sx; tx += ddx;
    } else {
      if (ty > T) return false;
      const xx = x + vx * ty;
      const a = sx < 0 ? lx : Math.floor(xx - R + E), b = sx > 0 ? lx : Math.floor(xx + R - E);
      for (let c = a; c <= b; c++) if (blocksShell(g, c, ly + sy)) { hitT = ty; hitX = false; return true; }
      ly += sy; ty += ddy;
    }
  }
}

/** The crates a shell at a wall face is touching, or null if any of it is stone. */
function cratesAt(g, x, y, vx, vy, acrossX) {
  const cells = [], q = SHELL_R - 1e-4;
  for (const o of [-q, q]) {
    const cx = Math.floor(acrossX ? x + Math.sign(vx) * (SHELL_R + 0.01) : x + o), cy = Math.floor(acrossX ? y + o : y + Math.sign(vy) * (SHELL_R + 0.01));
    if (!blocksShell(g, cx, cy)) continue;
    const i = cy * g.w + cx;
    if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h || g.tiles[i] !== 'x') return null;
    if (!cells.includes(i)) cells.push(i);
  }
  return cells.length ? cells : null;
}
function breakCrate(g, i, by = '') {
  g.tiles[i] = '.'; g.tileRev++;
  g.events.push({ e: 'crate', x: (i % g.w) + 0.5, y: Math.floor(i / g.w) + 0.5, i });
  const l = g.loot.get(i);
  if (l) { // what was hidden in it
    g.loot.delete(i); g.spent.push(i);
    const crew = g.tanks.filter((t) => t.k === 'p'), t = crew[l.seed % crew.length], [kind, n] = reveal(l, t.load, crew.length, g.bank ? Math.min(50, (g.mission.depth | 0) * 10 + 5) : g.mission.id, !!g.bank);
    dropThing(g, kind, n, (i % g.w) + 0.5, Math.floor(i / g.w) + 0.5, { found: true });
  }
  splinters(g, i, by);
}
/** Splinter Box: the crate goes to pieces towards whoever stands near it. */
function splinters(g, i, by) {
  const o = by && isP(by) && g.tanks.find((t) => t.id === by), n = o ? statsOf(o).splinters : 0, x = (i % g.w) + 0.5, y = Math.floor(i / g.w) + 0.5;
  if (!n) return;
  const near = g.tanks.filter((t) => t.alive && t.k !== 'p' && t.under <= 0.5 && Math.hypot(t.x - x, t.y - y) < 5).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  for (let k = 0; k < n && near.length && g.shells.length < MAX_SHELLS; k++) {
    const f = near[k % near.length], s = newShell(g, o, x, y, Math.atan2(f.y - y, f.x - x) + (k >= near.length ? (k % 2 ? 0.16 : -0.16) : 0), 8, 0);
    Object.assign(s, { w: 1, left: true, life: 0.8 });
  }
}

/** Path a shell would take: [start, bounce..., end]. Casting from a tank's centre gives its real trajectory. */
export function castShell(g, x, y, a, bounces = 0, maxDist = 60, pierce = 0) {
  const path = [{ x, y }];
  if (blocksShell(g, Math.floor(x), Math.floor(y))) return path;
  let vx = Math.cos(a), vy = Math.sin(a), left = maxDist;
  while (left > 0) {
    if (!nextHit(g, x, y, vx, vy, left)) { path.push({ x: x + vx * left, y: y + vy * left }); break; }
    x += vx * hitT; y += vy * hitT; left -= hitT;
    const holes = pierce > 0 && cratesAt(g, x, y, vx, vy, hitX);
    if (holes) { pierce--; g = { ...g, tiles: [...g.tiles] }; for (const i of holes) g.tiles[i] = '.'; continue; }
    path.push({ x, y });
    if (bounces-- <= 0) break;
    if (hitX) vx = -vx; else vy = -vy;
  }
  return path;
}

/** Clear line between two points (walls and crates block, pits do not). */
export function canSee(g, x1, y1, x2, y2) {
  let cx = Math.floor(x1), cy = Math.floor(y1);
  const ex = Math.floor(x2), ey = Math.floor(y2), dx = x2 - x1, dy = y2 - y1;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const ddx = dx ? Math.abs(1 / dx) : Infinity, ddy = dy ? Math.abs(1 / dy) : Infinity;
  let tx = dx ? (dx > 0 ? cx + 1 - x1 : x1 - cx) * ddx : Infinity;
  let ty = dy ? (dy > 0 ? cy + 1 - y1 : y1 - cy) * ddy : Infinity;
  for (let i = Math.abs(ex - cx) + Math.abs(ey - cy); i >= 0; i--) {
    if (blocksShell(g, cx, cy)) return false;
    if (tx < ty) { cx += sx; tx += ddx; } else { cy += sy; ty += ddy; }
  }
  return true;
}

/**
 * Fires one shell (a player: one shot of its gun) from `tank` along `angle`. Used by the sim and by AI specials; ignores cooldown but starts it.
 * Returns the shell, or null when the tank is at its limit, stunned, jammed, still in its opening grace, or the field is full.
 */
export function addShell(g, tank, angle) {
  const p = tank.k === 'p', d = statsOf(tank);
  if (!tank.alive || !d.shells || d.flame || d.lob || tank.stun > 0 || tank.jam > 0 || gunOut(tank) || tank.under > 0.5) return null;
  if (g.shells.length >= (p ? MAX_SHELLS : MAX_SHELLS - 4)) return null;
  if (!p && g.t - tank.born < (tank.born ? FOE_GRACE : g.grace + g.shroud)) return null;
  const wound = d.wind ? clamp(tank.wound || 0, 0, 1) : 0, dud = p && d.dud > 0 && g.rng() < d.dud;
  const spare = p ? spend(tank, d) : tank.shellsOut >= d.shells ? null : false;
  if (spare === null) return null;
  if (!p) tank.shellsOut++;
  if (d.stray) angle += (g.rng() * 2 - 1) * d.stray;
  if (p && d.chain && (g.nextId & 1)) g.nextId++;   // the shells on one chain are an even number and the next
  let first = null;
  const last = p && d.last && !d.burst && spare === false && tank.shellsOut >= d.shells ? d.last : 0;
  const vol = { n: 0, hit: false };        // the shot as a whole: it missed when none of it met a foe
  for (const { da, side } of p ? fanOf(d) : ONE) {
    if (g.shells.length >= MAX_SHELLS) break;
    const a = angle + da, ca = Math.cos(a), sa = Math.sin(a), v = d.shellSpeed * (p ? (d.wind ? 0.85 + 1.5 * wound : 1) : g.push), x = tank.x - sa * side, y = tank.y + ca * side;
    // If the barrel pokes into a wall the shell starts at the wall's near face and bounces from there.
    let reach = muzzleDist(tank);
    if (nextHit(g, x, y, ca, sa, reach)) reach = hitT;
    const s = newShell(g, tank, x + ca * reach, y + sa * reach, a, v, d.bounces);
    s.free = spare || !!first;   // pellets after the first, and spare shells, do not count against the limit
    s.pen = p ? penOf(tank, g.army, wound) : foePen(g, tank.k);
    if (p) {
      Object.assign(s, { w: tank.w, vol, life: d.life, burst: d.burst, pierce: d.pierce, casing: d.casing, dmg: d.dmg, heavy: d.heavy, through: d.through, hook: d.hook,
        split: d.split, seek: d.seek, cleft: d.seek > 0 && !!d.pair.vesper, home: d.home, toll: !!d.pair.tollhouse,
        lean: d.seek ? 0 : d.lean, slide: d.slide, ret: d.ret / d.shellSpeed, panes: d.panes, after: d.after });
      if (last) s.burst = last;
      if (dud) Object.assign(s, { life: 0.22, burst: 0, ret: 0, slide: 0 });
      if (d.wind) { s.dmg = wound >= 0.99 ? 3 : wound > 0.5 ? 2 : 1; s.through = wound >= 0.99; }
      vol.n++;
    }
    if (d.chain && first) first.link = s.link = { a: first, b: s, left: d.chain, past: [], guard: !!d.pair.chaingang };
    first ??= s;
  }
  for (let i = 0; p && i < d.rear && g.shells.length < MAX_SHELLS; i++) { // Shy Twin
    const a = angle + PI + (i - (d.rear - 1) / 2) * 0.24;
    if (!nextHit(g, tank.x, tank.y, Math.cos(a), Math.sin(a), muzzleDist(tank))) Object.assign(newShell(g, tank, tank.x + Math.cos(a) * muzzleDist(tank), tank.y + Math.sin(a) * muzzleDist(tank), a, 6, 0), { w: 2, life: 0.9, heavy: d.heavy });
  }
  if (p && tank.bell) { tank.bell = false; first.bell = true; }
  if (p && tank.loaded) { tank.loaded = false; first.burst = Math.max(first.burst * 1.4, d.tallyR); first.through = first.hook = false; first.split = 0; }
  if (p) { reload(g, tank, d); tank.wound = 0; } else tank.cd = Math.max(tank.cd, d.cooldown * g.haste);
  if (d.cloak) { tank.cloak = Math.min(tank.cloak, 0.2); tank.reveal = 0.35; }
  g.events.push({ e: 'fire', x: first.x, y: first.y, a: angle, k: tank.k, id: tank.id, w: first.w });
  return first;
}
const ONE = [{ da: 0, side: 0 }];
/** After a shot: how long until the next. The metronome and the die may load at once. */
function reload(g, t, st) {
  t.shots++;
  const lucky = (st.beat && t.shots % st.beat === 0) || (st.luck && g.rng() < st.luck);
  t.cd = Math.max(t.cd, lucky ? Math.min(0.06, st.cooldown) : st.cooldown);
}
/** Takes one shell from a player's limit or its spare rack: false = counted, true = spare, null = none left. */
function spend(t, st) {
  if (st.pair.doubletime && (t.shots + 1) % st.beat === 0) return true;
  if (t.shellsOut < st.shells) { t.shellsOut++; return false; }
  if (t.spare > 0) { t.spare--; return true; }
  return null;
}
const foePen = (g, k) => A.plateOf({ k }, g.army).pen || 100;
function newShell(g, tank, x, y, a, v, b) {
  const s = {
    pen: tank.k === 'p' ? penOf(tank, g.army) : foePen(g, tank.k),
    id: g.nextId++, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, owner: tank.id, b, k: tank.k, w: 0, dmg: 1,
    age: 0, left: false, turned: false, dead: false, free: true, px: x, py: y,
  };
  g.shells.push(s);
  return s;
}
/** One more shell like `s`, flying off at another angle. Its own later children are cut off here, so nothing splits twice. */
function cleave(g, s, da) {
  if (g.shells.length >= MAX_SHELLS) return;
  const c = Math.cos(da), n = Math.sin(da);
  g.shells.push({ ...s, id: g.nextId++, vx: s.vx * c - s.vy * n, vy: s.vx * n + s.vy * c, px: s.x, py: s.y, free: true, bell: false, split: 0, cleft: false, link: null });
  if (s.vol) s.vol.n++;
}
/** A candle that seeks the foe nearest to (x,y): the Crown of Wicks. */
function addCandle(g, p, x, y, da = 0) {
  const f = nearestFoe(g, x, y), st = statsOf(p), d = WEAPONS[WICK];
  if (!f || g.shells.length >= MAX_SHELLS - 4) return;
  const s = newShell(g, p, x, y, Math.atan2(f.y - y, f.x - x) + da, 5.2 * d.speed, 1);
  Object.assign(s, { w: WICK, left: true, life: d.life, seek: d.seek, cleft: !!st.pair.vesper, heavy: st.heavy });
}
function nearestFoe(g, x, y, reach = 99, but = null) {
  let best = null;
  for (const t of g.tanks) {
    if (!t.alive || t.k === 'p' || t.under > 0.5 || but?.includes(t)) continue;
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < reach) { reach = d; best = t; }
  }
  return best;
}

function endShell(g, s, fizzle) {
  if (s.dead) return;
  s.dead = true;
  const o = s.free && !s.vol ? null : g.tanks.find((t) => t.id === s.owner);
  if (!s.free && o?.shellsOut > 0) o.shellsOut--;
  if (s.bell) tollBell(g, s.x, s.y, ...bellOf(g, s.owner));
  if (s.burst) { if (blast(g, s.x, s.y, s.burst, s.owner, 1, { extra: s.heavy, banked: s.turned }) && s.vol) s.vol.hit = true; }
  else if (fizzle && !s.dog) g.events.push({ e: 'fizzle', x: s.x, y: s.y, ...(s.k === 'p' && s.w < WEAPONS.length && { w: s.w }) });
  if (s.vol && --s.vol.n <= 0 && !s.vol.hit && o) o.streak = 0;
}
function tollBell(g, x, y, r = BELL_R, secs = BELL_S) {
  g.events.push({ e: 'toll', x, y, k: 'p' });
  for (const t of g.tanks) if (t.alive && t.k !== 'p' && Math.hypot(t.x - x, t.y - y) < r) stun(g, t, secs);
}
/** Reach and hold of the Widow Bell in so many copies. */
const bellOf = (g, id) => { const o = g.tanks.find((t) => t.id === id), n = Math.max(1, o ? relic(o, 'widowbell') : 1); return [BELL_R + 1.5 * (n - 1), BELL_S + 0.5 * (n - 1)]; };
/** Turns a shell away along (ux,uy). With `mine` it changes sides as well. */
function turnShell(g, s, ux, uy, by, mine) {
  const v = Math.hypot(s.vx, s.vy);
  s.vx = ux * v; s.vy = uy * v; s.left = s.turned = true; s.off = by.id;
  if (!mine || s.owner === by.id) return;
  if (!s.free) { const o = g.tanks.find((t) => t.id === s.owner); if (o?.shellsOut > 0) o.shellsOut--; }
  Object.assign(s, { owner: by.id, k: 'p', w: 0, free: true, vol: null });
}
/** Bends a shell's flight toward (x,y). */
function bend(s, x, y, max) {
  const a0 = Math.atan2(s.vy, s.vx), a = turnToward(a0, Math.atan2(y - s.y, x - s.x), max), v = Math.hypot(s.vx, s.vy);
  s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v;
}

/** Time in [0,T] at which the moving point first is within `rad` of (cx,cy), or -1. */
function sweep(x, y, vx, vy, T, cx, cy, rad) {
  const dx = x - cx, dy = y - cy, c = dx * dx + dy * dy - rad * rad;
  if (c <= 0) return 0;
  const b = dx * vx + dy * vy;
  if (b >= 0) return -1;
  const a = vx * vx + vy * vy, disc = b * b - a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / a;
  return t <= T ? t : -1;
}

function flyShell(g, s, dt) {
  s.px = s.x; s.py = s.y; s.age += dt;
  if (s.age > (s.life || SHELL_LIFE)) return endShell(g, s, true);
  if (s.dog) return runHound(g, s, dt);
  if (s.ret && comeHome(g, s)) return;
  if (s.nx || s.ny) if (!follow(g, s)) return endShell(g, s, true);
  if (s.lean && s.age > 0.08 && !s.nx && !s.ny && !s.back) { const f = nearestFoe(g, s.x, s.y, 5); if (f) bend(s, f.x, f.y, s.lean * dt); }
  if (s.seek && s.age > 0.12) { const f = nearestFoe(g, s.x, s.y); if (f) bend(s, f.x, f.y, s.seek * dt); }
  if (s.home && s.turned) { const o = g.tanks.find((t) => t.id === s.owner); if (o?.alive && !gone(o)) bend(s, o.x, o.y, s.home * dt); }
  if (s.cleft && s.age > 0.5) { s.cleft = false; cleave(g, s, 0.8); }
  let left = dt;
  for (let guard = 0; guard < 12 && left > 0; guard++) {
    const wall = nextHit(g, s.x, s.y, s.vx, s.vy, left);
    const wallT = wall ? hitT : left, wallX = hitX;
    let first = wallT, tank = null, mine = null;
    for (const t of g.tanks) {
      if (!t.alive || gone(t) || s.past?.includes(t.id) || spared(g, t.id, s.owner)) continue;
      if (t.id === s.owner && (!s.left || s.seek || s.slide || s.ret || s.panes)) continue; // candles never harm whoever lit them
      if (sweep(s.x, s.y, s.vx, s.vy, wallT, t.x, t.y, t.r * 1.5) < 0) continue; // nowhere near
      const at = A.boxHit(t, s.x, s.y, s.vx, s.vy, wallT);
      if (at < 0 || at > first || (at === first && tank)) continue;
      if (t.id === s.off && A.face.in) continue; // leaving the plate it has just struck
      first = at; tank = t; Object.assign(plate, A.face);
    }
    for (const m of g.mines) {
      if (m.dead || (m.owner === s.owner && !s.left)) continue;
      const at = sweep(s.x, s.y, s.vx, s.vy, wallT, m.x, m.y, MINE_R + SHELL_R);
      if (at >= 0 && at < first) { first = at; tank = null; mine = m; }
    }
    s.x += s.vx * first; s.y += s.vy * first; left -= first;
    if (mine) {
      endShell(g, s, false);
      detonate(g, mine, s.owner);
      return;
    }
    if (tank) {
      if (tank.k === 'p' && turnedAway(g, tank, s)) { if (s.dead) return; continue; }
      if (s.burst) return endShell(g, s, false);
      const sh = tank.plate > 0 && !s.through && FOES[tank.k].shield;
      if (sh) {
        const { nx, ny } = plate, vn = s.vx * nx + s.vy * ny;
        if (vn < 0 && Math.abs(wrapAngle(Math.atan2(s.y - tank.y, s.x - tank.x) - tank.a)) < sh) {
          const from = Math.atan2(s.vy, s.vx); s.vx -= 2 * vn * nx; s.vy -= 2 * vn * ny; s.left = s.turned = true; s.off = tank.id;
          if (isP(s.owner)) { tank.plate = Math.max(0, tank.plate - 1 - (s.heavy || 0)); tank.stag = STAGGER; }
          g.events.push({ e: 'clang', x: s.x, y: s.y, a: Math.atan2(s.vy, s.vx), plate: tank.plate });
          tell(g, tank, s, { out: A.OUT.ricochet, turret: false, face: 0, mm: 999, mods: 0 }, from);
          continue;
        }
      }
      const own = tank.id === s.owner;
      const harms = own ? !FOES[tank.k]?.boss : against(g, s.owner, tank.id), foe = isP(tank.id) !== isP(s.owner);
      if (foe && s.vol) s.vol.hit = true;
      if (foe && s.hook) { catchFoe(g, tank, s); return endShell(g, s, false); }
      if (harms && !own && s.sting) { sting(g, tank, s); return endShell(g, s, true); }
      const did = harms && hits(g, tank, s, plate);
      if (did === 'glance') continue;
      if (did === 'stopped') return endShell(g, s, true);
      if (harms && !own && s.through) { (s.past ??= []).push(tank.id); continue; }
      endShell(g, s, !did);
      return;
    }
    if (wall) {
      const holes = s.pierce > 0 && cratesAt(g, s.x, s.y, s.vx, s.vy, wallX);
      if (holes) { s.pierce--; for (const i of holes) breakCrate(g, i, s.owner); continue; }
      if (s.slide) { alongWall(g, s, wallX); continue; }
      if (s.ret && !s.back) { turnBack(g, s); return; }
      if (s.b <= 0) return endShell(g, s, true);
      s.b--; s.turned = true;
      if (wallX) s.vx = -s.vx; else s.vy = -s.vy;
      g.events.push({ e: 'bounce', x: s.x, y: s.y, k: s.k, ...(s.k === 'p' && { w: s.w }) });
      if (s.toll) for (const t of g.tanks) if (t.alive && t.k !== 'p' && Math.hypot(t.x - s.x, t.y - s.y) < 2.5) slow(t, 0.4, 1.2);
      if (s.split) {
        const q = s.split; s.split = 0;
        if (s.panes) { s.b = 1; s.life = s.age + 0.9; cleave(g, s, q); const c = Math.cos(-q), n = Math.sin(-q), vx = s.vx; s.vx = vx * c - s.vy * n; s.vy = vx * n + s.vy * c; } // two slivers of one pane
        else { s.b += s.after || 0; cleave(g, s, q); cleave(g, s, -q); }
      }
    }
  }
  if (!s.left) {
    let o = null;
    for (const t of g.tanks) if (t.id === s.owner) { o = t; break; }
    if (!o || Math.hypot(s.x - o.x, s.y - o.y) > o.r * 1.5) s.left = true;
  }
}

// ---------- odd ways to fly
/** Gutter Blade: from its first wall on it keeps that wall beside it. nx, ny point away from the wall. */
function alongWall(g, s, wallX) {
  const v = Math.hypot(s.vx, s.vy), nx = wallX ? -Math.sign(s.vx) : 0, ny = wallX ? 0 : -Math.sign(s.vy);
  if (s.nx || s.ny) { s.vx = s.nx * v; s.vy = s.ny * v; } // an inner corner: off along the next wall
  else {
    s.life = s.age + s.slide; s.turned = true; s.lean = 0;
    const q = (wallX ? s.vy : s.vx) < 0 ? -1 : 1; s.vx = wallX ? 0 : q * v; s.vy = wallX ? q * v : 0;
    g.events.push({ e: 'bounce', x: s.x, y: s.y, k: s.k, w: s.w });
  }
  s.nx = nx; s.ny = ny; s.hold = s.age + 0.2 / v;
}
/** Round an outer corner once the wall has ended. False when there is no wall left to follow. */
function follow(g, s) {
  const beside = () => blocksShell(g, Math.floor(s.x - s.nx * 0.3), Math.floor(s.y - s.ny * 0.3));
  if (s.age < s.hold || beside()) return true;
  const v = Math.hypot(s.vx, s.vy), dx = Math.sign(Math.round(s.vx / v)), dy = Math.sign(Math.round(s.vy / v));
  if (dx) s.x = dx > 0 ? Math.floor(s.x) + SHELL_R : Math.ceil(s.x) - SHELL_R; else s.y = dy > 0 ? Math.floor(s.y) + SHELL_R : Math.ceil(s.y) - SHELL_R;
  s.vx = -s.nx * v; s.vy = -s.ny * v; s.nx = dx; s.ny = dy; s.hold = s.age + 0.45 / v; s.px = s.x; s.py = s.y;
  return blocksShell(g, Math.floor(s.x - dx * 0.3), Math.floor(s.y + Math.sign(s.vy) * 0.45)) || blocksShell(g, Math.floor(s.x + Math.sign(s.vx) * 0.45), Math.floor(s.y - dy * 0.3));
}
/** Revenant: out, about, and home to whoever fired it. True when it was caught. */
function turnBack(g, s) {
  s.back = true; s.turned = true; s.past = null;
  const o = g.tanks.find((t) => t.id === s.owner), v = Math.hypot(s.vx, s.vy), d = o ? Math.hypot(o.x - s.x, o.y - s.y) || 1 : 1;
  if (o) { s.vx = (o.x - s.x) / d * v; s.vy = (o.y - s.y) / d * v; } else { s.vx = -s.vx; s.vy = -s.vy; }
  g.events.push({ e: 'bounce', x: s.x, y: s.y, k: s.k, w: s.w });
}
function comeHome(g, s) {
  if (!s.back) { if (s.age >= s.ret) turnBack(g, s); return false; }
  const o = g.tanks.find((t) => t.id === s.owner);
  if (!o?.alive || gone(o)) return false;
  const d = Math.hypot(o.x - s.x, o.y - s.y);
  if (d > o.r + 0.2) { bend(s, o.x, o.y, PI); return false; }
  endShell(g, s, false);
  if (o.w === REVENANT) { o.cd = 0; g.events.push({ e: 'bounce', x: s.x, y: s.y, k: s.k, w: s.w }); }
  if (statsOf(o).pair.homecoming) addSpare(o);
  return true;
}
/** Shackle: the chain between two shells cuts foes, and with the Chain Gang shells too. It holds until one of the two turns or ends. */
function tickChains(g) {
  for (const s of g.shells) {
    const l = s.link;
    if (!l || l.a !== s) continue;
    const { a, b } = l, snap = () => { a.link = b.link = null; };
    if (a.dead || b.dead || a.turned || b.turned) { snap(); continue; }
    const dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy || 1, off = (x, y) => { const u = clamp(((x - a.x) * dx + (y - a.y) * dy) / dd, 0, 1); return Math.hypot(a.x + dx * u - x, a.y + dy * u - y); };
    if (l.guard) for (const q of g.shells) if (!q.dead && against(g, q.owner, a.owner) && off(q.x, q.y) < 0.22) { endShell(g, q, true); if (a.vol) a.vol.hit = true; }
    for (const t of g.tanks) {
      if (!t.alive || !against(g, a.owner, t.id) || gone(t) || l.past.includes(t.id) || off(t.x, t.y) > t.r + 0.04) continue;
      l.past.push(t.id); if (a.vol && t.k !== 'p') a.vol.hit = true;
      hurt(g, t, a.dmg + (t.maxHp > 1 ? a.heavy || 0 : 0), a.owner);
      if (--l.left <= 0) { snap(); break; }
    }
  }
}
/** Iron Hive: STINGS stings within STING_S seconds make one hit. */
function sting(g, t, s) {
  if (t.mercy > 0) return;
  t.stings = g.t - (t.stungAt ?? -99) > STING_S ? 1 : (t.stings || 0) + 1; t.stungAt = g.t;
  if (s.sticky) slow(t, 0.4, 2);
  if (t.stings >= STINGS) { t.stings = 0; hurt(g, t, 1 + (t.maxHp > 1 ? s.heavy || 0 : 0), s.owner); }
}
/** Clockwork Hound: over the floor by the shortest way to the nearest foe, then it bursts. */
function runHound(g, s, dt) {
  const f = nearestFoe(g, s.x, s.y, 99, null), v = HOUND_V;
  if (!f) return endShell(g, s, false);
  if (Math.hypot(f.x - s.x, f.y - s.y) < f.r + 0.3) return endShell(g, s, false); // burst does the rest
  if (!(g.t < s.lookAt) || !s.to) { s.lookAt = g.t + 0.25; s.to = wayTo(g, s.x, s.y, f.x, f.y); if (!s.to) return endShell(g, s, false); }
  const dx = s.to[0] - s.x, dy = s.to[1] - s.y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, v * dt);
  s.vx = dx / d * v; s.vy = dy / d * v; s.x += dx / d * m; s.y += dy / d * m;
  if (m >= d - 1e-6) s.lookAt = 0;
}
/** The next point on the shortest way over open floor, or null. */
function wayTo(g, x, y, x2, y2) {
  const W = g.w, a = Math.floor(y) * W + Math.floor(x), b = Math.floor(y2) * W + Math.floor(x2);
  if (a === b) return [x2, y2];
  const from = new Int16Array(W * g.h).fill(-1), q = [b]; from[b] = b;
  for (let i = 0; i < q.length && from[a] < 0; i++) {
    const c = q[i], cx = c % W, cy = (c - cx) / W;
    for (const [u, v] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) { const j = v * W + u; if (u >= 0 && v >= 0 && u < W && v < g.h && from[j] < 0 && (j === a || !blocksTank(g, u, v))) { from[j] = c; q.push(j); } }
  }
  const n = from[a];
  return n < 0 ? null : n === b && Math.hypot(x2 - x, y2 - y) < 1 ? [x2, y2] : [(n % W) + 0.5, Math.floor(n / W) + 0.5];
}

/** A player's own cover: the plough while ramming breaks shells, the Back Mirror sends one back. */
function turnedAway(g, t, s) {
  const from = wrapAngle(Math.atan2(s.y - t.y, s.x - t.x) - t.a), clang = () => g.events.push({ e: 'clang', x: s.x, y: s.y, a: Math.atan2(s.vy, s.vx), plate: 3 });
  if (doing(t, 1) && Math.abs(from) < 1.1) { clang(); endShell(g, s, true); return true; }
  const w = armOf(t, 'warden');
  if (w >= 0 && t.wait[w] <= 0 && against(g, s.owner, t.id) && Math.abs(wrapAngle(from + t.a - t.ward)) < WARD_ARC) { clang(); used(g, t, w, s.x, s.y); endShell(g, s, true); return true; }
  const i = armOf(t, 'mirror');
  if (i < 0 || t.wait[i] > 0 || Math.abs(from) < PI - 0.85) return false;
  const nx = (s.x - t.x) / t.r, ny = (s.y - t.y) / t.r, l = Math.hypot(nx, ny) || 1, v = Math.hypot(s.vx, s.vy) || 1, vn = Math.min(0, (s.vx * nx + s.vy * ny) / l);
  let ux = (s.vx - 2 * vn * nx / l) / v, uy = (s.vy - 2 * vn * ny / l) / v;
  const q = Math.hypot(ux, uy) || 1; ux /= q; uy /= q;
  turnShell(g, s, ux, uy, t, !!statsOf(t).pair.mirrorhall);
  clang(); used(g, t, i, s.x, s.y);
  return true;
}
/** Gaff: light foes are reeled in and break at the end of the chain, heavy ones are wounded and stunned. */
function catchFoe(g, t, s) {
  const o = g.tanks.find((q) => q.id === s.owner), light = t.maxHp === 1 && FOES[t.k].speed > 0.6;
  if (!light || !o?.alive) { if (hits(g, t, s, plate) === true) stun(g, t, 1.2); return; }
  t.hook = { by: o.id, t: HOOK_S }; t.stun = Math.max(t.stun, HOOK_S + 0.1);
  g.events.push({ e: 'pull', x: t.x, y: t.y, x2: o.x, y2: o.y, id: t.id });
}
function tickHooks(g, dt) {
  for (const t of g.tanks) {
    if (!t.hook || !t.alive) continue;
    const { by } = t.hook, o = g.tanks.find((q) => q.id === by && q.alive), dx = o ? o.x - t.x : 0, dy = o ? o.y - t.y : 0, d = Math.hypot(dx, dy);
    if (o && (t.hook.t -= dt) > 0 && d > o.r + t.r + 0.25) { drive(g, t, dx / d * HOOK_V * dt, dy / d * HOOK_V * dt); continue; }
    t.hook = null; snuff(g, t, 1, by);
  }
}

function clashShells(g, dt) {
  const ss = g.shells, R2 = (SHELL_R * 2.2) ** 2;
  for (let i = 0; i < ss.length; i++) {
    const a = ss[i];
    if (a.dead || a.dog) continue;
    for (let j = i + 1; j < ss.length; j++) {
      const b = ss[j];
      if (b.dead || b.dog || Math.abs(a.x - b.x) > 0.8 || Math.abs(a.y - b.y) > 0.8) continue;
      if (a.owner === b.owner && ((!a.turned && !b.turned) || (a.vol && a.vol === b.vol))) continue; // a fan must not eat itself at the muzzle
      if (spared(g, a.owner, b.owner)) continue;
      const dx = a.px - b.px, dy = a.py - b.py;
      const rx = a.x - a.px - b.x + b.px, ry = a.y - a.py - b.y + b.py;
      const rr = rx * rx + ry * ry;
      const u = rr > 1e-12 ? clamp(-(dx * rx + dy * ry) / rr, 0, 1) : 0;
      const qx = dx + rx * u, qy = dy + ry * u;
      if (qx * qx + qy * qy > R2) continue;
      if (isP(a.owner) !== isP(b.owner)) for (const q of [a, b]) if (q.vol) q.vol.hit = true; // shooting a shell down is no miss
      if (isP(a.owner) !== isP(b.owner) && (a.casing > 0 || b.casing > 0)) { // a hard casing wins its first clash
        const [w, l] = a.casing > 0 ? [a, b] : [b, a];
        w.casing--; endShell(g, l, true);
        if (l === a) break;
        continue;
      }
      a.x = a.px + (a.x - a.px) * u; a.y = a.py + (a.y - a.py) * u;
      b.x = b.px + (b.x - b.px) * u; b.y = b.py + (b.y - b.py) * u;
      endShell(g, a, true); endShell(g, b, true);
      break;
    }
  }
}

// ---------- armour ----------
const CLEAR = [0, 1, 2, 3, 4];
/** Tells everybody how a shell met a plate (js/hitcam.js draws it). a = its way in, a2 and a3 = hull and turret at that moment, c = outcome, face, turret, kill; i = what it broke. */
function tell(g, t, s, r, a = Math.atan2(s.vy, s.vx)) {
  g.events.push({ e: 'strike', x: s.x, y: s.y, a, a2: t.a, a3: t.ta, id: t.id, k: t.k, by: s.owner, c: r.out + r.face * 4 + (r.turret ? 16 : 0) + (r.kill ? 32 : 0), i: r.mods, mm: r.mm, pen: Math.round(Math.min(999, s.pen)) });
}
/**
 * A shell strikes a hull that it may harm. True: it went in (or a loose plate took it), false: nothing can happen to that tank now,
 * 'glance': it flies on another way, 'stopped': the plate held.
 */
function hits(g, t, s, f) {
  if (!vulnerable(g, t)) return false;
  s.pen ??= s.k === 'p' ? CLASSES[0].pen * A.ageOf(g.army) : foePen(g, s.k);
  const v = Math.hypot(s.vx, s.vy) || 1, dx = s.vx / v, dy = s.vy / v, boss = !!FOES[t.k]?.boss, [high, luck] = A.rolls(s.id, A.idNo(t.id));
  const r = A.strike(A.plateOf(t, g.army), t, { x: s.x - t.x, y: s.y - t.y }, dx, dy, f, s.pen, high, luck);
  if (r.out === A.OUT.ricochet) {
    const a = Math.atan2(s.vy, s.vx), vn = s.vx * f.nx + s.vy * f.ny; s.vx -= 2 * vn * f.nx; s.vy -= 2 * vn * f.ny; s.left = s.turned = true; s.off = t.id; s.nx = s.ny = 0;
    g.events.push({ e: 'clang', x: s.x, y: s.y, a: Math.atan2(s.vy, s.vx), plate: 3 }); tell(g, t, s, r, a);
    return 'glance';
  }
  if (r.out === A.OUT.stop) { if (!boss) maim(g, t, r.mods, s.owner); tell(g, t, s, r); return 'stopped'; }
  if (t.k === 'p') {
    const lost = A.crewLost(t.lost | r.mods);
    r.kill = !!(r.mods & 1 << A.AMMO) || lost > 2;
    if (t.armor > 0) { r.out = A.OUT.plate; r.mods = 0; r.kill = false; }
  } else {
    r.kill = r.soft || s.dmg > 1 || t.holed > 0 || !!(r.mods & 1 << A.AMMO) || A.crewLost(t.lost | r.mods) > 1;
    if (t.maxHp > 1) { const dmg = (s.dmg || 1) + (s.heavy || 0); r.kill = t.hp <= dmg; tell(g, t, s, r); if (boss && r.mods & 1 << A.ENGINE) slow(t, 0.3, 1.5); return hurt(g, t, dmg, s.owner, s.turned); }
  }
  tell(g, t, s, r);
  if (r.kill || r.out === A.OUT.plate) return hurt(g, t, s.dmg || 1, s.owner, s.turned);
  t.holed++;
  if (t.k === 'p') { t.mercy = HOLED_MERCY; t.calm = 0; t.hits++; }
  maim(g, t, r.mods, s.owner);
  g.events.push({ e: 'hit', x: t.x, y: t.y, id: t.id, k: t.k, hp: t.hp });
  return true;
}
/** Breaks what `mods` names. An engine that is hit burns in a foe, a player's crew is quicker with the extinguisher. */
function maim(g, t, mods, by) {
  const p = t.k === 'p', secs = p ? A.REPAIR : A.FOE_REPAIR;
  t.lost |= mods & A.CREW_BITS; t.ail = true;
  for (const b of CLEAR) if (mods & 1 << b || (b === A.FIRE && !p && mods & 1)) { if (b !== A.FIRE || !(t.brk[b] > 0)) t.brk[b] = secs[b]; if (b === A.FIRE) t.litBy = by; }
}
/** The crew at work: everything that is broken comes back in its time. A fire ends a foe; in a crew's tank it costs one more of them at the most, and never the last two. */
function mend(g, t, dt) {
  t.ail = false; for (const v of t.brk) if (v > 0) t.ail = true;
  for (const b of CLEAR) {
    if (!(t.brk[b] > 0)) continue;
    if ((t.brk[b] -= dt) > 0) continue;
    t.brk[b] = 0;
    if (b !== A.FIRE) continue;
    if (t.k !== 'p') { t.mercy = 0; hurt(g, t, 99, t.litBy); return; }
    if (A.crewLost(t.lost) < 2) for (const c of [A.LOADER, A.DRIVER, A.GUNNER]) if (!(t.lost & 1 << c)) { t.lost |= 1 << c; break; }
  }
}

// ---------- damage ----------
let caught = 0; // > 0 while a blast deals its damage
/** The Brander's powder goes off where it dies: at once when shot or on impact, a moment later when another blast lit it. */
function ignite(g, t, by) { g.powder.push({ x: t.x, y: t.y, t: caught ? CHAIN_DELAY * 1.5 : 0, by: by || t.id }); }
/** Harm at arm's length (plough, saw, weight, end of a chain): it cuts the fuse, so a Brander falls without a blast. */
function snuff(g, t, dmg, by) { t.wet = true; const r = hurt(g, t, dmg, by); t.wet = false; return r; }
/** Sets a foe off by its own hand. */
export const burst = (g, t) => hurt(g, t, 99, t.id);
function tickPowder(g, dt) {
  if (!g.powder.length) return;
  for (let i = 0; i < g.powder.length; i++) { const q = g.powder[i]; if ((q.t -= dt) <= 0 && !q.gone) { q.gone = true; blast(g, q.x, q.y, RAM.r, q.by); } }
  g.powder = g.powder.filter((q) => !q.gone);
}
/** Friendly fire is off, and these two are different players. */
const spared = (g, a, b) => g.ff === false && a !== b && isP(a) && isP(b);
/** May what `by` fired harm `id`? The other side always; with full friendly fire anyone but the one who fired. */
const against = (g, by, id) => isP(by) !== isP(id) || (g.ff === 'full' && by !== id);
const vulnerable = (g, t) => t.alive && !(t.mercy > 0) && !gone(t) && !(t.k === 'p' && g.over === 'win');
function hurt(g, t, dmg, by, banked = false) {
  if (!vulnerable(g, t)) return false;
  if (t.k === 'p') { t.calm = 0; t.hits++; }
  if (t.armor > 0 || cheatDeath(g, t)) {
    if (t.armor > 0) t.armor--;
    survived(g, t);
    return true;
  }
  t.hp = Math.max(0, t.hp - dmg);
  if (t.hp > 0) {
    t.mercy = MERCY;
    g.events.push({ e: 'hit', x: t.x, y: t.y, id: t.id, k: t.k, hp: t.hp });
    if (FOES[t.k]?.boss) {
      const f = t.hp / t.maxHp, ph = f <= 1 / 3 ? 2 : f <= 2 / 3 ? 1 : 0;
      if (ph > t.phase) { t.phase = ph; g.events.push({ e: 'phase', id: t.id, phase: ph, x: t.x, y: t.y }); }
    }
  } else {
    t.alive = false; t.vx = t.vy = 0; t.cloak = 0; t.st = 0;
    g.events.push({ e: 'die', x: t.x, y: t.y, id: t.id, k: t.k, slot: t.slot, by });
    if (t.k === 'm' && !t.wet) ignite(g, t, by);
    if (t.k === 'l') lob(g, { x: t.x, y: t.y, x2: t.x, y2: t.y, t: 0.6, r: 1.5, owner: t.id, dmg: 2 }); // the fuel goes up a moment later
    if (t.k === 'p') { const n = relic(t, 'oath'); if (n) for (const o of g.tanks) if (o.k === 'p' && o.alive) { addArmor(o); if (n > 2) addArmor(o); if (n > 1) addSpare(o, 3); } }
    else if (by && isP(by)) reward(g, g.tanks.find((o) => o.id === by), banked, t);
    if (g.bank && t.id[0] === 'e' && !FOES[t.k].boss && g.rng() < 0.2) dropThing(g, 'scrap', t.maxHp > 1 ? 3 : 1, t.x, t.y);
  }
  return true;
}
const addArmor = (t) => { t.armor = Math.min(statsOf(t).maxArmor, t.armor + 1); };
const addSpare = (t, n = 1) => { t.spare = Math.min(MAX_SPARE, t.spare + n); };
/** Uses up an item for the rest of the run, or (lost) takes it away. */
function spendItem(g, t, i, lost = false) {
  if (lost) {
    t.relics = t.relics.map((n, k) => n - (k === i ? 1 : 0));
    if (t.load.r?.[i] > 0) t.load.r[i]--;
    const st = statsOf(t), n = st.slots;
    if (t.p.length > n) { t.p = t.p.slice(0, n); t.pg = t.pg.slice(0, n); t.pas = t.pas.slice(0, n); t.load.p = [...t.p]; t.load.pg = [...t.pg]; }
    t.pairs = statsOf(t).pairs; t.armor = Math.min(t.armor, st.maxArmor);
  } else (t.load.s ??= []).push(i);
  if (!lost) t.load.s = [...new Set(t.load.s)];
  g.events.push({ e: 'spent', id: t.id, slot: t.slot, i });
}
/** A blow that would kill: the Nameless Saint takes it once per run and leaves 1 armour, the Unlit Lantern once for whoever drives alone. */
function cheatDeath(g, t) {
  if (t.k !== 'p') return false;
  const ready = (key) => relic(t, key) && !t.load.s?.includes(IDX[key]);
  if (ready('saint')) { spendItem(g, t, IDX.saint, relic(t, 'saint') > 1); t.armor = 1 + Math.min(1, statsOf(t).maxArmor); return true; } // one of them goes with this hit
  if (ready('lantern')) { spendItem(g, t, IDX.lantern, relic(t, 'lantern') > 1); return true; }
  return false;
}
function survived(g, t) {
  t.mercy = ARMOR_MERCY;
  g.events.push({ e: 'hit', x: t.x, y: t.y, id: t.id, k: t.k, hp: t.hp });
  const sharp = relic(t, 'thorns');
  if (sharp) { // a nail for each of the nearest foes
    const near = g.tanks.filter((o) => o.alive && o.k !== 'p' && o.under <= 0.5 && Math.hypot(o.x - t.x, o.y - t.y) < (sharp > 2 ? 9 : 6)).slice(0, 6);
    for (const o of near) if (g.shells.length < MAX_SHELLS) Object.assign(newShell(g, t, t.x, t.y, Math.atan2(o.y - t.y, o.x - t.x), 8, 0), { w: 1, dmg: sharp });
  }
  if (relic(t, 'pact')) {
    const own = []; t.relics.forEach((n, i) => { if (n && i !== IDX.pact) own.push(i); });
    if (own.length) spendItem(g, t, own[Math.floor(g.rng() * own.length)], true);
  }
}
/** Everything that pays out for a kill. t = the fallen. */
function reward(g, p, banked, t) {
  if (!p) return;
  p.kills++;
  if (relic(p, 'share')) for (const o of g.tanks) if (o.k === 'p' && o !== p && o.alive) addSpare(o, relic(p, 'share'));
  if (!p.alive) return;
  const st = statsOf(p);
  if (p.kills === 1 && p.cls === 0) addSpare(p);
  if (relic(p, 'rivets') && p.kills === 4 - relic(p, 'rivets')) addArmor(p);
  if (st.leech && p.kills % st.leech === 0) addArmor(p);
  if (st.slowKill) g.hush = Math.max(g.hush, st.slowKill);
  if (banked && relic(p, 'penny')) addSpare(p, relic(p, 'penny'));
  if (banked && st.pair.usury) { 
    if (g.bank) dropThing(g, 'scrap', 2, t.x, t.y);
    else { p.scrap++; g.events.push({ e: 'pick', x: t.x, y: t.y, kind: 'scrap', i: 1, slot: p.slot }); }
  }
  if (st.pair.clockwork && p.skill > 0) p.skill = Math.max(1e-3, p.skill - 1);
  if (++p.streak % st.tally === 0 && relic(p, 'tally')) p.loaded = true;
  for (let i = 0; i < relic(p, 'crown'); i++) addCandle(g, p, t.x, t.y, i ? (i % 2 ? 0.8 : -0.8) : 0);
}

/**
 * Explosion. dmg 2 (mines, Mites) hurts every tank in reach, 1 (bursting shells, bombs) only the other side. Breaks crates,
 * lights mines. Bosses shrug off their own. wide = extra reach against crates. from = whose charge it was, when someone else set it off (owner).
 */
export function blast(g, x, y, r = BLAST_R, owner = '', dmg = 2, { extra = 0, wide = 0, banked = false, shot = false, from = owner } = {}) {
  g.events.push({ e: 'boom', x, y, r });
  const mild = dmg === 1; let hits = 0;
  caught++;
  for (const t of g.tanks) {
    if (!t.alive || Math.hypot(t.x - x, t.y - y) > r + (mild ? t.r - 0.2 : t.r > TANK_R ? t.r - TANK_R : 0)) continue;
    if (shot && Math.hypot(t.x - x, t.y - y) > t.r + 0.1 * r) continue;   // the mortar's bomb has to come down on the hull; crates and mines feel the whole blast
    if (t.id === owner && FOES[t.k]?.boss) continue;
    if (mild && owner && !against(g, owner, t.id)) continue;
    if (isP(from) && (spared(g, t.id, from) || spared(g, t.id, owner))) continue;
    if (hurt(g, t, dmg + (t.maxHp > 1 ? extra : 0), owner, banked)) hits++;
  }
  caught--;
  const q = r + wide;
  for (let cy = Math.max(0, Math.floor(y - q)); cy <= Math.min(g.h - 1, Math.floor(y + q)); cy++) {
    for (let cx = Math.max(0, Math.floor(x - q)); cx <= Math.min(g.w - 1, Math.floor(x + q)); cx++) {
      const i = cy * g.w + cx;
      if (g.tiles[i] !== 'x' || Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > q + 0.2) continue;
      breakCrate(g, i, owner);
    }
  }
  if (g.doors) for (const side in g.doors) if (g.doors[side] === 'cracked' && DOOR_CELLS[side].some((i) => Math.hypot((i % g.w) + 0.5 - x, Math.floor(i / g.w) + 0.5 - y) <= q + 0.2)) breakWall(g, side);
  for (const m of g.mines) {
    if (m.dead || Math.hypot(m.x - x, m.y - y) > r) continue;
    m.hot = true; m.fuse = Math.min(m.fuse, CHAIN_DELAY); m.by = m.by || owner;
  }
  return hits;
}

// ---------- helpers shared with ai.js ----------
/** Halts a foe: it neither drives nor shoots. Bosses shake it off in half the time and then resist for a while. */
export function stun(g, t, secs) {
  if (FOES[t.k]?.boss) { if (g.t < (t.proof ?? 0)) return; secs *= 0.5; t.proof = g.t + secs + 4; }
  t.stun = Math.max(t.stun, secs);
}
/** Takes `share` (0..0.8) of a tank's speed for a while. */
export function slow(t, share, secs) {
  if (share >= t.slow || t.slowT <= 0) t.slow = clamp(share, 0, 0.8);
  t.slowT = Math.max(t.slowT, secs);
}
/** Warns of something about to land at (x,y): event 'mark', and g.marks (t = seconds left) for whoever has to dodge it. */
export function mark(g, x, y, r, t) {
  g.marks.push({ x, y, r, t });
  g.events.push({ e: 'mark', x, y, r, t });
}
const silenced = (g, id) => { const o = g.tanks.find((t) => t.id === id); return !!o && (!o.alive || o.stun > 0 || o.jam > 0 || gunOut(o)); };
/**
 * An arcing bomb: flies over walls from (x,y) and blows at (x2,y2) after t seconds. dmg 1 spares the owner's side, 2 nobody.
 * A foe's bomb marks its target by itself. Returns null when the owner cannot shoot.
 */
export function lob(g, { x, y, x2, y2, t = 1, r = 1.2, owner = '', dmg = 1, ...more }) {
  if (g.lobs.length >= 24 || silenced(g, owner) || ![x, y, x2, y2, t].every(Number.isFinite)) return null;
  const o = g.tanks.find((q) => q.id === owner), k = o?.k ?? 'k';
  const b = { x, y, x2: clamp(x2, 0.1, g.w - 0.1), y2: clamp(y2, 0.1, g.h - 0.1), t, r, owner, dmg, ...more };
  g.lobs.push(b);
  g.events.push({ e: 'lob', x, y, x2: b.x2, y2: b.y2, t, k });
  if (k !== 'p' && !g.events.some((e) => e.e === 'mark' && Math.hypot(e.x - b.x2, e.y - b.y2) < 0.3)) mark(g, b.x2, b.y2, r, t);
  return b;
}
function tickLobs(g, dt) {
  for (const m of g.marks) m.t -= dt;
  if (g.marks.some((m) => m.t <= 0)) g.marks = g.marks.filter((m) => m.t > 0);
  if (!g.lobs.length) return;
  for (const b of g.lobs) {
    if ((b.t -= dt) > 0) continue;
    const hits = blast(g, b.x2, b.y2, b.r, b.owner, b.dmg, b), o = b.shot && g.tanks.find((t) => t.id === b.owner);
    if (b.bell) tollBell(g, b.x2, b.y2, ...bellOf(g, b.owner));
    if (!o) continue;
    if (b.counted && o.shellsOut > 0) o.shellsOut--;
    if (!hits) o.streak = 0;
  }
  g.lobs = g.lobs.filter((b) => b.t > 0);
}
/**
 * One tick of a fire cone (r long, arc to either side of a) from tank `id`. Call it every step or every tenth of a second while it burns:
 * what counts is the time spent in it. FIRE_KILL seconds make one hit. Walls stop it, plates do not, and it spares the owner's side.
 */
export function flame(g, { x, y, a, r = 2.4, arc = 0.4, owner = '', id = owner }) {
  if (silenced(g, id)) return 0;
  const f = (g.fires ??= {})[id] ??= { t: -9, ev: -9 }, gap = g.t - f.t, lit = gap > 0.15 ? TICK : gap;
  f.t = g.t;
  if (g.t - f.ev > 0.095) { f.ev = g.t; g.events.push({ e: 'flame', x, y, a, r, k: g.tanks.find((t) => t.id === id)?.k ?? 'l', id }); }
  let hits = 0;
  for (const t of g.tanks) {
    if (!t.alive || gone(t) || t.id === id || !against(g, owner, t.id) || spared(g, t.id, owner)) continue;
    const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy);
    if (d > r + t.r * 0.6 || (d > t.r && Math.abs(wrapAngle(Math.atan2(dy, dx) - a)) > arc + Math.asin(Math.min(1, t.r * 0.6 / d))) || !canSee(g, x, y, t.x, t.y)) continue;
    if (scorch(g, t, lit, owner)) hits++;
  }
  singe(g, x, y, a, r, arc, lit);
  return hits;
}
/** A flame on crates: whatever its tongues reach first gets hotter; KINDLE_S seconds in all and it burns. */
function singe(g, x, y, a, r, arc, secs) {
  const touched = new Set();
  for (let n = -2; n <= 2; n++) {
    const vx = Math.cos(a + arc * n / 2), vy = Math.sin(a + arc * n / 2);
    if (nextHit(g, x, y, vx, vy, r)) for (const i of cratesAt(g, x + vx * hitT, y + vy * hitT, vx, vy, hitX) ?? []) touched.add(i);
  }
  for (const i of touched) heatCrate(g, i, secs);
}
function heatCrate(g, i, secs) {
  if (g.tiles[i] !== 'x' || g.burning.some((b) => b.i === i)) return;
  if ((g.kindling[i] = (g.kindling[i] ?? 0) + secs) >= KINDLE_S - 1e-6) kindle(g, i);
}
/** Sets a crate on fire: it stands (and stops shells) until it falls to ash. Event 'kindle'. */
function kindle(g, i) {
  delete g.kindling[i];
  g.burning.push({ i, t: 0, spread: false });
  g.events.push({ e: 'kindle', x: (i % g.w) + 0.5, y: Math.floor(i / g.w) + 0.5, i });
}
function tickFires(g, dt) {
  if (!g.burning.length) return;
  for (const b of [...g.burning]) { // those lit in this step start with the next
    if (g.tiles[b.i] !== 'x') { b.t = BURN_S; continue; } // broken some other way
    b.t += dt;
    if (!b.spread && b.t >= SPREAD_S) {
      b.spread = true;
      const x = b.i % g.w;
      for (const i of [x > 0 ? b.i - 1 : -1, x < g.w - 1 ? b.i + 1 : -1, b.i - g.w, b.i + g.w]) if (g.tiles[i] === 'x' && !g.burning.some((o) => o.i === i)) kindle(g, i);
    }
    if (b.t >= BURN_S) breakCrate(g, b.i);
  }
  g.burning = g.burning.filter((b) => b.t < BURN_S);
}
function scorch(g, t, secs, owner) {
  if (t.mercy > 0 || gone(t)) return false;
  t.heat += secs; t.hotAt = g.t;
  if (t.heat < FIRE_KILL) return false;
  t.heat = 0;
  const o = g.tanks.find((q) => q.id === owner);
  return hurt(g, t, 1 + (t.maxHp > 1 && o?.k === 'p' ? statsOf(o).heavy : 0), owner);
}

/**
 * Buries a mine under `tank` if its limit and spacing allow. Returns the mine or null. free = beyond the limit and any spacing,
 * x,y = somewhere else, r and dmg as for blast, small = a tar charge.
 */
export function addMine(g, tank, { free = false, x = tank.x, y = tank.y, r, dmg = 2, small = false } = {}) {
  const st = statsOf(tank);
  if (!tank.alive || g.mines.length >= MAX_MINES || (!free && (tank.minesOut >= (st.mines ?? 0) || tank.mineCd > 0 || tank.under > 0.5))) return null;
  if (!free) for (const m of g.mines) if (!m.dead && Math.hypot(m.x - x, m.y - y) < MINE_R * 2) return null;
  const m = {
    id: g.nextId++, x, y, owner: tank.id, t: 0, armed: false, hot: false,
    fuse: MINE_FUSE, beep: 0, by: '', dead: false, r: r ?? st.blastR ?? BLAST_R, dmg, free, small, pull: st.pull ?? 0, pullR: st.pullR ?? 3,
  };
  g.mines.push(m);
  if (!free) { tank.minesOut++; tank.mineCd = tank.k === 'p' ? 0.3 : 0.8; }
  g.events.push({ e: 'mine', x: m.x, y: m.y, k: tank.k });
  return m;
}

/** Digger: sets off every mine of its own. */
function setOff(g, tank) {
  for (const m of g.mines) if (!m.dead && m.owner === tank.id && m.t > 0.25) { m.hot = true; m.fuse = Math.min(m.fuse, CHAIN_DELAY); }
}

/** Mines with Hungry Soil draw walking foes in; steering against it still works, only slower. */
function pullFoes(g, dt) {
  for (const m of g.mines) {
    if (!m.pull || m.dead || !m.armed) continue;
    for (const t of g.tanks) {
      if (!t.alive || t.k === 'p' || heft(t) < 1 || t.under > 0.5) continue;
      const dx = m.x - t.x, dy = m.y - t.y, d = Math.hypot(dx, dy);
      if (d > m.pullR || d < 0.3) continue;
      const v = PULL_V * m.pull * dt / d;
      t.x += dx * v; t.y += dy * v; settle(g, t);
    }
  }
}

function detonate(g, m, by) {
  if (m.dead) return;
  m.dead = true;
  if (!m.free) for (const t of g.tanks) if (t.id === m.owner) { if (t.minesOut > 0) t.minesOut--; break; }
  // Credit whoever laid it, unless a player set it off by shooting it.
  blast(g, m.x, m.y, m.r ?? BLAST_R, by && isP(by) ? by : m.owner, m.dmg, { from: m.owner });
}

function tickMines(g, dt) {
  for (let i = 0; i < g.mines.length; i++) {
    const m = g.mines[i];
    if (m.dead) continue;
    m.t += dt; m.fuse -= dt;
    if (!m.armed && m.t >= MINE_ARM) m.armed = true;
    if (m.armed && !m.hot) {
      for (const t of g.tanks) {
        if (!t.alive || gone(t) || isP(t.id) === isP(m.owner)) continue;
        if (Math.hypot(t.x - m.x, t.y - m.y) > TRIGGER_R + t.r - TANK_R) continue;
        m.hot = true; m.fuse = Math.min(m.fuse, HOT_FUSE);
        break;
      }
      if (m.fuse <= HOT_TIME) m.hot = true;
    }
    if (m.fuse <= 0) { detonate(g, m, m.by); continue; }
    if (m.hot) {
      m.beep -= dt;
      if (m.beep <= 0) { m.beep = clamp(m.fuse * 0.3, 0.1, 0.35); g.events.push({ e: 'beep', x: m.x, y: m.y }); }
    }
  }
}

// ---------- a player's step ----------
/** How fast a player's gun cools, 1 = as statsOf says. */
function pace(g, t, st) {
  let q = (t.lost >> A.LOADER & 1 ? 0.7 : 1) * (t.armor > 0 ? 1 : st.bare) * (t.rest > 1 ? 1 + st.rest : 1) * (g.bank && st.ledger ? 1 + Math.min(st.ledger, g.bank.scrap / 200) : 1);
  if (t.cls === 2 && Math.hypot(t.vx, t.vy) > st.speed * 0.85) q *= 1.3;
  let twice = false, lit = false, beat = 0;
  for (const o of g.tanks) {
    if (o.k !== 'p' || !o.alive) continue;
    const d = Math.hypot(o.x - t.x, o.y - t.y);
    beat = Math.max(beat, statsOf(o).drum);
    if (doing(o, 0) && d <= SKILLS[0].reach) twice = true;
    if (o !== t && d <= statsOf(o).lampR && statsOf(o).pair.procession) lit = true;
  }
  return q * (twice ? 2 : 1) * (lit ? 1.1 : 1) * (1 + beat);
}
function stepPlayer(g, t, c, dt) {
  const st = statsOf(t), q = pace(g, t, st);
  if (t.cd > 0) t.cd = Math.max(0, t.cd - dt * (q - 1)); // step() has already taken dt
  if (t.stun > 0) { t.stun -= dt; c = IDLE; }
  if (c.skill && useSkill(t, c)) {
    g.events.push({ e: 'skill', x: t.x, y: t.y, a: t.a, k: t.cls, id: t.id, slot: t.slot });
    if (t.cls === 3) { addMine(g, t, { free: true }); g.events.push({ e: 'burrow', x: t.x, y: t.y, k: 'p', id: t.id }); }
  }
  if (doing(t, 1)) plough(g, t);
  moveTank(g, t, c.mx, c.my, speedOf(t), turnOf(t), dt);
  if (doing(t, 1)) plough(g, t);
  const deep = t.under > 0.5;
  tickSkill(t, dt);
  t.rest = Math.hypot(t.vx, t.vy) < 0.3 ? t.rest + dt : 0;
  if (st.trail && t.act > 0 && !(g.t < t.emberAt)) { t.emberAt = g.t + (t.cls === 0 || t.cls === 3 ? 0.18 : 0.05); ember(g, t, t.x, t.y, st.trail, st.hot); }
  if (deep && t.under <= 0.5) g.events.push({ e: 'surface', x: t.x, y: t.y, k: 'p', id: t.id });
  if (Number.isFinite(c.aim)) t.ta = turnToward(t.ta, c.aim, traverseOf(t) * dt);
  const free = !gone(t);
  if (st.flame) hose(g, t, st, free && !gunOut(t) && !!c.fire, dt, q);
  else if (st.wind) winding(g, t, st, free && !gunOut(t) && !!c.fire, dt * q);
  else if (c.fire && t.cd <= 0 && free && !gunOut(t)) { if (st.lob) throwBomb(g, t, st, c.aimDist); else addShell(g, t, t.ta); }
  if (c.mine && free) { if (st.remote && t.minesOut >= st.mines) setOff(g, t); else addMine(g, t); }
  if (free) { tickArms(g, t, st, dt); nervous(g, t, st); }
  if (st.poachR) for (const m of g.mines) { // Poacher's Spade
    if (m.dead || m.hot || isP(m.owner) || Math.hypot(m.x - t.x, m.y - t.y) > st.poachR) continue;
    const o = !m.free && g.tanks.find((f) => f.id === m.owner); if (o && o.minesOut > 0) o.minesOut--;
    Object.assign(m, { owner: t.id, free: true, armed: false, t: 0, fuse: MINE_FUSE, pull: st.pull, pullR: st.pullR });
    g.events.push({ e: 'mine', x: m.x, y: m.y, k: 'p' });
  }
  if (st.pickupR) for (const m of g.mines) { // Iron Hunger
    const dx = t.x - m.x, dy = t.y - m.y, d = Math.hypot(dx, dy), x = m.x + dx / d * 0.35 * dt, y = m.y + dy / d * 0.35 * dt;
    if (d > 0.3 && d < st.pickupR && !blocksTank(g, Math.floor(x), Math.floor(y))) { m.x = x; m.y = y; }
  }
}
/** Slow Winch: held it winds, let go it shoots. tank.wound = 0..1. */
function winding(g, t, st, on, dt) {
  if (on) { if (t.cd <= 0 && (t.shellsOut < st.shells || t.spare > 0)) t.wound = Math.min(1, t.wound + dt * st.wind / WIND_S); }
  else if (t.wound > 0) { if (gone(t) || !addShell(g, t, t.ta)) t.wound = 0; }
}
/** Raw Nerves: a shell that has just gone by. */
function nervous(g, t, st) {
  if (!st.nerve) return;
  for (const s of g.shells) {
    if (s.dead || s.scared === t.id || !against(g, s.owner, t.id)) continue;
    const dx = t.x - s.x, dy = t.y - s.y;
    if (dx * s.vx + dy * s.vy > 0 || Math.hypot(dx, dy) > t.r + SHELL_R + st.nerve) continue;
    s.scared = t.id; t.cd = 0; if (st.nerveSpare) addSpare(t, st.nerveSpare);
  }
}
function ember(g, t, x, y, secs = EMBER_S, hot = 1) {
  if (g.embers.length >= MAX_EMBERS) g.embers.shift();
  g.embers.push({ x, y, t: secs, owner: t.id, hot });
}
/** The muzzle, or the wall it is poking into. */
function muzzle(g, t) {
  const c = Math.cos(t.ta), s = Math.sin(t.ta), d = nextHit(g, t.x, t.y, c, s, muzzleDist(t)) ? hitT : muzzleDist(t);
  return [t.x + c * d, t.y + s * d];
}
/** Ash Hose: burns breaths (shells) while the trigger is held; they come back once it is let go. */
function hose(g, t, st, on, dt, q) {
  if (!on || t.fuel <= st.shells / 2) t.choked = false; // held until it is empty, it needs half its breaths back
  if (on && t.cd <= 0 && !t.choked) {
    const [x, y] = muzzle(g, t);
    if (t.bell) { t.bell = false; const e = castShell(g, x, y, t.ta, 0, st.flame).at(-1); tollBell(g, e.x, e.y, ...bellOf(g, t.id)); }
    flame(g, { x, y, a: t.ta, r: st.flame, arc: st.arc, owner: t.id });
    t.puff = g.t; t.fuel += dt / FLAME_S;
    if (st.pair.wildfire && !(g.t < t.emberAt)) {
      t.emberAt = g.t + 0.25;
      const e = castShell(g, x, y, t.ta + (g.rng() - 0.5) * st.arc, 0, st.flame * (0.5 + g.rng() * 0.5)).at(-1);
      ember(g, t, e.x, e.y);
    }
    if (t.fuel >= st.shells) { if (t.spare > 0) { t.spare--; t.fuel--; } else t.choked = true; }
  } else if (t.choked || g.t - t.puff > 0.35) t.fuel = Math.max(0, t.fuel - dt * q / (FLAME_BACK * st.cooldown));
  t.shellsOut = Math.min(st.shells, Math.ceil(Math.max(0, t.fuel - 1e-6)));
}
function tickEmbers(g, dt) {
  if (!g.embers.length) return;
  for (const e of g.embers) {
    e.t -= dt;
    for (const t of g.tanks) if (t.alive && against(g, e.owner, t.id) && Math.hypot(t.x - e.x, t.y - e.y) < t.r + 0.2) scorch(g, t, dt * (e.hot || 1), e.owner);
    for (let y = Math.floor(e.y - NEAR_COAL); y <= Math.floor(e.y + NEAR_COAL); y++) for (let x = Math.floor(e.x - NEAR_COAL); x <= Math.floor(e.x + NEAR_COAL); x++) if (x >= 0 && y >= 0 && x < g.w && y < g.h) heatCrate(g, y * g.w + x, dt);
  }
  g.embers = g.embers.filter((e) => e.t > 0);
}
/** Grave Mortar: how long a bomb takes to land `dist` cells away. */
export const lobTime = (st, dist) => (0.5 + 0.07 * dist) * 5.2 / st.shellSpeed;
/** Where the mortar would land for this aim: the same for the rules and for the aiming mark on screen. */
export function lobSpot(g, t, dist) {
  const d = clamp(Number.isFinite(dist) ? dist : 5, LOB_NEAR, LOB_FAR);
  return { x: clamp(t.x + Math.cos(t.ta) * d, 0.1, g.w - 0.1), y: clamp(t.y + Math.sin(t.ta) * d, 0.1, g.h - 0.1) };
}
function throwBomb(g, t, st, dist) {
  if (g.lobs.length >= 24) return;
  const spare = spend(t, st);
  if (spare === null) return;
  if (st.stray) t.ta = wrapAngle(t.ta + (g.rng() * 2 - 1) * st.stray);
  const [x, y] = muzzle(g, t), to = lobSpot(g, t, dist);
  lob(g, { x, y, x2: to.x, y2: to.y, t: lobTime(st, Math.hypot(to.x - t.x, to.y - t.y)), r: t.loaded ? st.lob * 1.4 : st.lob, owner: t.id, dmg: 1, extra: st.heavy, wide: st.crates, shot: true, counted: !spare, bell: t.bell });
  t.loaded = t.bell = false; reload(g, t, st);
  g.events.push({ e: 'fire', x, y, a: t.ta, k: 'p', id: t.id, w: t.w });
}

// ---------- passive arms ----------
const armOf = (t, key) => t.p.findIndex((i) => PASSIVES[i].key === key);
/** Starts the wait of arm n and tells the screen what it did at (x,y). */
function used(g, t, n, x, y) {
  t.wait[n] = statsOf(t).waits[n]; t.pas[n] = 0;
  g.events.push({ e: 'pas', x, y, a: Math.atan2(y - t.y, x - t.x), k: t.p[n], id: t.id });
}
/** Would this shell hurt t soon? */
function closing(g, s, t, reach, miss) {
  if (s.dead || (!against(g, s.owner, t.id) && !(s.owner === t.id && s.turned))) return false;
  const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy), v = Math.hypot(s.vx, s.vy) || 1;
  return d < reach && dx * s.vx + dy * s.vy > 0 && Math.abs(dx * s.vy - dy * s.vx) / v < miss;
}
/** How far round the hull the Warden's shield is asked to go: towards the shell that will arrive first. */
function guard(g, t, copies, dt) {
  let best = 1.6, to = null;
  for (const s of g.shells) {
    if (s.dead || s.dog || !against(g, s.owner, t.id)) continue;
    const dx = t.x - s.x, dy = t.y - s.y, v = Math.hypot(s.vx, s.vy) || 1, d = Math.hypot(dx, dy);
    if (dx * s.vx + dy * s.vy <= 0 || Math.abs(dx * s.vy - dy * s.vx) / v > 0.9 || d / v > best) continue;
    best = d / v; to = Math.atan2(-dy, -dx);
  }
  if (to !== null) t.ward = turnToward(t.ward, to, WARD_V * (1 + (copies - 1) / 3) * dt);
}
/** The Spindle's saw where it stands now. */
export const sawAt = (g, t) => { const a = g.t * SPINDLE.v + t.slot * PI / 2; return { x: t.x + Math.cos(a) * SPINDLE.r, y: t.y + Math.sin(a) * SPINDLE.r }; };
const ARM = { // each is called while its wait is over, and returns true or a point when it went off
  rattle(g, t) {
    let s = null, best = 9;
    for (const q of g.shells) if (closing(g, q, t, 3.2, 0.8)) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < best) { best = d; s = q; } }
    if (s) { endShell(g, s, true); return s; }
    const m = g.tanks.find((o) => o.alive && FOES[o.k]?.small && Math.hypot(o.x - t.x, o.y - t.y) < 3 && canSee(g, t.x, t.y, o.x, o.y));
    return m && hurt(g, m, 9, t.id) && m;
  },
  flail(g, t) { t.spin = 2; t.spinA = t.a; return { x: t.x + Math.cos(t.a) * FLAIL_R, y: t.y + Math.sin(t.a) * FLAIL_R }; },
  crow(g, t, n) {
    const hit = [];
    for (let i = statsOf(t).pair.murder ? 3 : 1; i > 0; i--) {
      const f = nearestFoe(g, t.x, t.y, 99, hit);
      if (!f) break;
      hit.push(f); f.jam = Math.max(f.jam, 2); used(g, t, n, f.x, f.y);
    }
    return false; // told already
  },
  bellows(g, t) {
    if (!g.shells.some((s) => closing(g, s, t, 2.4, 0.9))) return false;
    const gale = !!statsOf(t).pair.gale;
    for (const s of g.shells) {
      const dx = s.x - t.x, dy = s.y - t.y, d = Math.hypot(dx, dy) || 1;
      if (s.dead || d > 2.8 || (!against(g, s.owner, t.id) && !(s.owner === t.id && s.turned))) continue;
      const o = gale && g.tanks.find((q) => q.id === s.owner && q.alive && q !== t), ox = o ? o.x - s.x : dx, oy = o ? o.y - s.y : dy, l = Math.hypot(ox, oy) || 1;
      turnShell(g, s, ox / l, oy / l, t, gale);
    }
    return t;
  },
  dripper(g, t) {
    if (Math.hypot(t.vx, t.vy) < 0.6) return false;
    const a = Math.atan2(t.vy, t.vx), x = t.x - Math.cos(a) * 0.5, y = t.y - Math.sin(a) * 0.5;
    return !blocksTank(g, Math.floor(x), Math.floor(y)) && addMine(g, t, { free: true, small: true, x, y, r: 1, dmg: 1 });
  },
  stitcher(g, t) {
    if (t.armor >= statsOf(t).maxArmor) return false;
    t.stitched++; t.calm = 0; addArmor(t);
    return t;
  },
  hive(g, t, n) {
    const f = nearestFoe(g, t.x, t.y, 9), st = statsOf(t);
    if (!f || !canSee(g, t.x, t.y, f.x, f.y)) return false;
    const u = Math.hypot(f.x - t.x, f.y - t.y) / 9 * 0.8, a = Math.atan2(f.y + f.vy * u - t.y, f.x + f.vx * u - t.x), k = st.grades[n] > 2 ? 3 : 2;
    for (let i = 0; i < k && g.shells.length < MAX_SHELLS; i++) {
      const q = (i - (k - 1) / 2) * 0.3, x = t.x - Math.sin(a) * q, y = t.y + Math.cos(a) * q;
      if (!blocksShell(g, Math.floor(x), Math.floor(y))) Object.assign(newShell(g, t, x, y, a, 9, 0), { w: BEE, life: 1.1, sting: true, sticky: !!st.pair.nightgarden, heavy: st.heavy });
    }
    return f;
  },
  toller(g, t, n) {
    const k = statsOf(t).grades[n] - 1, r = 3 + 0.5 * k, near = g.tanks.filter((f) => f.alive && f.k !== 'p' && !gone(f) && Math.hypot(f.x - t.x, f.y - t.y) < r);
    for (const f of near) stun(g, f, 0.8 + 0.3 * k);
    return near.length > 0 && t;
  },
  magpie(g, t) { if (t.spare >= MAX_SPARE) return false; addSpare(t); return t; },
  hound(g, t, n) {
    const st = statsOf(t); let ran = false;
    for (let i = st.pair.kennel ? 2 : 1; i > 0; i--) {
      if (g.shells.length >= MAX_SHELLS || !nearestFoe(g, t.x, t.y)) break;
      const a = t.a + (i > 1 ? 0.9 : 0), s = newShell(g, t, t.x, t.y, a, HOUND_V, 0), f = nearestFoe(g, t.x, t.y);
      if (!wayTo(g, t.x, t.y, f.x, f.y)) { s.dead = true; break; }
      Object.assign(s, { w: HOUND, dog: true, left: true, life: HOUND_S - (i - 1) * 0.5, burst: HOUND_R + 0.15 * (st.grades[n] - 1), heavy: st.heavy }); ran = true;
      if (i > 1) s.lookAt = g.t + 0.4, s.to = [t.x + Math.cos(a) * 0.3, t.y + Math.sin(a) * 0.3];
    }
    return ran && t;
  },
  spindle(g, t) {
    const at = sawAt(g, t);
    if (!canSee(g, t.x, t.y, at.x, at.y)) return false;
    for (const s of g.shells) if (!s.dead && against(g, s.owner, t.id) && Math.hypot(s.x - at.x, s.y - at.y) < 0.36) { endShell(g, s, true); return at; }
    const f = g.tanks.find((q) => q.alive && q.k !== 'p' && q.maxHp === 1 && Math.hypot(q.x - at.x, q.y - at.y) < q.r + 0.16);
    return !!f && snuff(g, f, 1, t.id) && at;
  },
};
function tickArms(g, t, st, dt) {
  t.calm += dt;
  for (let n = 0; n < t.p.length; n++) {
    const key = PASSIVES[t.p[n]].key, wait = st.waits[n];
    if (key === 'warden') guard(g, t, st.grades[n], dt);
    if (key === 'stitcher') t.wait[n] = t.stitched >= st.grades[n] ? wait : Math.max(0, wait - t.calm);
    else if (t.wait[n] > 0) t.wait[n] = Math.max(0, t.wait[n] - dt);
    if (t.wait[n] <= 0 && ARM[key] && g.over !== 'win') { const at = ARM[key](g, t, n); if (at) used(g, t, n, at.x, at.y); }
    t.pas[n] = wait ? 1 - t.wait[n] / wait : 1;
  }
  if (t.spin > 0) swing(g, t, dt);
  if (st.lampR) for (const f of g.tanks) if (f.alive && f.k !== 'p' && Math.hypot(f.x - t.x, f.y - t.y) <= st.lampR) { f.cloak = 0; f.reveal = 0.2; slow(f, st.lampSlow, 0.1); }
  if (st.pair.harrow && Math.hypot(t.vx, t.vy) > 0.5) for (const f of g.tanks) if (f.alive && FOES[f.k]?.small && Math.hypot(f.x - t.x, f.y - t.y) < t.r + f.r + 0.12) hurt(g, f, 9, t.id);
  if (st.pair.martyr && !t.armor && g.hushCd <= 0) for (const s of g.shells) {
    const dx = t.x - s.x, dy = t.y - s.y;
    if (!against(g, s.owner, t.id) || s.dead || dx * s.vx + dy * s.vy > 0 || Math.hypot(dx, dy) > t.r + 0.5) continue;
    g.hush = 1; g.hushCd = 5; g.events.push({ e: 'toll', x: t.x, y: t.y, k: 'p' }); break;
  }
}
/** Censer Chain: the weight breaks shells, crates and foes on its circle. */
function swing(g, t, dt) {
  t.spin -= dt; t.spinA += FLAIL_V * dt;
  const x = t.x + Math.cos(t.spinA) * FLAIL_R, y = t.y + Math.sin(t.spinA) * FLAIL_R, cx = Math.floor(x), cy = Math.floor(y);
  for (const s of g.shells) if (!s.dead && against(g, s.owner, t.id) && Math.hypot(s.x - x, s.y - y) < 0.35) endShell(g, s, true);
  for (const f of g.tanks) if (f.alive && f.k !== 'p' && Math.hypot(f.x - x, f.y - y) < f.r + 0.2) snuff(g, f, 1, t.id);
  if (cx >= 0 && cy >= 0 && cx < g.w && cy < g.h && g.tiles[cy * g.w + cx] === 'x') breakCrate(g, cy * g.w + cx, t.id);
}

// ---------- step ----------
export function step(g, inputs = {}, dt = TICK) {
  g.t += dt;
  if (g.hush > 0) g.hush -= dt;
  if (g.hushCd > 0) g.hushCd -= dt;
  const late = g.hush > 0 ? dt * HUSH : dt; // the foes' share of this step
  const n = g.tanks.length; // foes hatched this step wait for the next one
  for (let i = 0; i < n; i++) { const t = g.tanks[i]; t.sx = t.x; t.sy = t.y; }
  for (let i = 0; i < n; i++) {
    const t = g.tanks[i];
    if (!t.alive) continue;
    if (t.cd > 0) t.cd = Math.max(0, t.cd - (t.k === 'p' ? dt : late));
    if (t.mercy > 0) t.mercy -= dt;
    if (t.mineCd > 0) t.mineCd -= dt;
    if (t.slowT > 0) t.slowT -= dt; else t.slow = 0;
    if (t.heat > 0 && g.t - t.hotAt > 0.2) t.heat = Math.max(0, t.heat - dt * 0.5);
    if (t.ail) { mend(g, t, t.k === 'p' ? dt : late); if (!t.alive) continue; }
    if (t.k === 'p') { stepPlayer(g, t, inputs[t.slot] ?? IDLE, dt); continue; }
    const d = FOES[t.k];
    if (d.cloak) {
      if (t.reveal > 0) t.reveal -= dt;
      else if (g.t - t.born > FOE_GRACE) t.cloak = Math.min(1, t.cloak + dt);
    }
    if (g.t < g.shroud) continue;
    if (t.jam > 0) t.jam -= dt;
    if (t.stun > 0) { t.stun -= dt; continue; }
    if (t.stag > 0) { t.stag -= dt; continue; }
    const c = think(g, t, late);
    if (!c || !t.alive) continue;
    // A mind may ask for more than its hull's own pace: c.speed and c.turn multiply (a charge, for one).
    moveTank(g, t, c.mx, c.my, d.speed * limp(t) * (c.speed ?? 1) * (1 - t.slow), (t.brk[A.TRACK] > 0 ? 0 : c.turn ?? 1) * (t.plate > 0 && t.ai.facing ? PLATE_TURN : HULL_TURN[t.k]), late);
    if (Number.isFinite(c.aim)) {
      t.ta = turnToward(t.ta, c.aim, SLEW[t.k] * crank(t) * late);
      // The barrel has to arrive first: what the player sees is where the shell goes.
      if (c.fire && t.cd <= 0 && Math.abs(wrapAngle(c.aim - t.ta)) < 0.12) addShell(g, t, t.ta);
    } else if (c.fire && t.cd <= 0) addShell(g, t, t.ta);
    if (c.mine) addMine(g, t);
  }

  tickHooks(g, dt);
  pullFoes(g, dt);
  burstMites(g);
  strikeRams(g);
  separate(g);
  for (const t of g.tanks) {
    if (!t.alive || t.sx === undefined) continue;
    t.vx = (t.x - t.sx) / dt; t.vy = (t.y - t.sy) / dt;
  }

  for (let i = 0; i < g.shells.length; i++) if (!g.shells[i].dead) flyShell(g, g.shells[i], isP(g.shells[i].owner) ? dt : late * dazed(g, g.shells[i]));
  tickChains(g);
  clashShells(g, dt);
  tickMines(g, dt);
  tickLobs(g, dt);
  tickPowder(g, dt);
  tickEmbers(g, dt);
  tickFires(g, dt);
  sweepDead(g);
  judge(g, dt);
  if (g.things) tickThings(g, dt);
  if (g.doors) tickDoors(g, dt);
  return g;
}

/** Moth Jar: what is left of a foe shell's pace near whoever carries one. */
function dazed(g, s) {
  let q = 0;
  for (const t of g.tanks) if (t.k === 'p' && t.alive) { const m = statsOf(t).moth; if (m > q && Math.hypot(t.x - s.x, t.y - s.y) < 2.5) q = m; }
  return 1 - q;
}
function burstMites(g) {
  for (const t of g.tanks) {
    if (!t.alive || !FOES[t.k]?.small || t.stun > 0) continue;
    for (const p of g.tanks) {
      if (!p.alive || p.k !== 'p' || gone(p) || Math.hypot(p.x - t.x, p.y - t.y) > p.r + t.r + 0.06) continue;
      hurt(g, t, 99, t.id);
      blast(g, t.x, t.y, MITE_BLAST, t.id);
      break;
    }
  }
}

/** A charging Brander goes off on the first hull it touches, whoever's it is. */
function strikeRams(g) {
  for (const t of g.tanks) {
    if (t.k !== 'm' || !t.alive || t.st !== 2 || t.stun > 0) continue;
    for (const o of g.tanks) if (o !== t && o.alive && !gone(o) && Math.hypot(o.x - t.x, o.y - t.y) < o.r + t.r + 0.06) { burst(g, t); break; }
  }
}

function sweepDead(g) {
  if (g.shells.some((s) => s.dead)) g.shells = g.shells.filter((s) => !s.dead);
  if (g.mines.some((m) => m.dead)) g.mines = g.mines.filter((m) => !m.dead);
  // Hatched foes leave no record; placed foes stay (alive:false) so ids and skipFoes keep working.
  if (g.tanks.some((t) => !t.alive && t.id[0] === 'm')) g.tanks = g.tanks.filter((t) => t.alive || t.id[0] !== 'm');
}

function judge(g, dt) {
  if (g.over) { g.overT += dt; return; }
  let foes = 0, players = 0;
  for (const t of g.tanks) if (t.alive) t.k === 'p' ? players++ : foes++;
  if (!foes) g.over = 'win'; // a trade on the last foe counts as a win
  else if (!players) g.over = 'lose';
  if (g.over) g.events.push({ e: g.over });
  if (g.over === 'win' && g.doors) {
    for (const side in g.doors) if (g.doors[side] === 'shut') setDoor(g, side, 'open', 0);
    for (const t of g.tanks) if (t.k === 'p' && t.alive && !t.hits && statsOf(t).mend > g.rng()) addArmor(t); // Root of the Drowned
    if (!g.peace) for (const t of g.tanks) if (t.k === 'p' && t.alive && statsOf(t).bread) { const st = statsOf(t); addSpare(t, st.bread); t.skillN = st.skills; t.skill = 0; }
  }
}

// ---------- The Long Below: doors, things on the floor (rules of the run itself: delve.js) ----------
/** The two cells of the door in the middle of each side. */
export const DOOR_CELLS = { n: [11, 12], e: [7 * 24 + 23, 8 * 24 + 23], s: [15 * 24 + 11, 15 * 24 + 12], w: [7 * 24, 8 * 24] };
export const DOOR_AT = { n: { x: 12, y: 0.5 }, e: { x: 23.5, y: 8 }, s: { x: 12, y: 15.5 }, w: { x: 0.5, y: 8 } };
const SIDES = ['n', 'e', 's', 'w'], DOOR_STATES = ['none', 'shut', 'open', 'locked', 'cracked'], DOOR_TILE = { shut: 'D', locked: 'D', open: '_', cracked: 'C' };
export const MAX_THINGS = 24;
const HOLD_S = 0.6;          // how long to stand still on a thing that wants a decision; driving over it does nothing
const REACH = 0.4, PULL_THINGS = 4.5;
const LOOSE = new Set(['scrap', 'armor', 'spare', 'key', 'life']);
/** Taken at a touch; everything else (arms, items, wares, bargains) after HOLD_S on the spot. */
export const loose = (q) => LOOSE.has(q.kind) && !q.price && !q.deal && !q.grp;
export const priceFor = (q, t) => Math.ceil((q.price || 0) * (t ? statsOf(t).priceMul : 1));

function paintDoor(g, side) { const c = DOOR_TILE[g.doors[side]]; if (c) for (const i of DOOR_CELLS[side]) g.tiles[i] = c; }
/** Event 'door': i = 0 opens after the fight, 1 unlocked, 2 a cracked wall falls, 3 locked and no key. */
function setDoor(g, side, state, i) {
  g.doors[side] = state; paintDoor(g, side); g.tileRev++;
  g.events.push({ e: 'door', ...DOOR_AT[side], i });
}
function breakWall(g, side) { (g.broken ??= []).push(side); setDoor(g, side, g.over === 'win' ? 'open' : 'shut', 2); }

/** Lays a thing on the floor. more = price, bad, grp, lim, deal, lock (slot that has to step off first). */
export function dropThing(g, kind, i, x, y, more = {}) {
  if (g.things.length >= MAX_THINGS) {
    const old = kind === 'scrap' && g.things.find((q) => q.kind === 'scrap' && loose(q) && q.i + i < 60);
    if (old) old.i += i;
    return null;
  }
  let id = 0; while (g.things.some((q) => q.id === id)) id++;
  const q = { id, kind, i, x: clamp(x, 0.5, g.w - 0.5), y: clamp(y, 0.5, g.h - 0.5), price: 0, bad: '', hold: 0, ...more };
  g.things.push(q);
  return q;
}
/** Would this thing do anything for this tank, and can it pay? bank = g.bank or an unpacked snapshot's. */
export function canTake(q, t, bank, got) {
  if (q.off || !t?.alive || (q.price && priceFor(q, t) > bank.scrap) || (q.grp && got?.[q.grp]?.includes(t.slot))) return false;
  switch (q.kind) {
    case 'armor': return t.armor < statsOf(t).maxArmor;
    case 'spare': return t.spare < MAX_SPARE;
    case 'w': return copiesOf('w', q.i, t) < MAX_COPIES;
    case 'p': return (t.pg[t.p.indexOf(q.i)] ?? 0) < MAX_COPIES && !(PASSIVES[q.i]?.key === 'stitcher' && relic(t, 'racer'));
    case 'r': return (t.relics[q.i] ?? 9) < RELICS[q.i].max;
    default: return true;
  }
}
function tickThings(g, dt) {
  if (!g.things.length) return;
  for (const q of [...g.things]) {
    let on = false;
    for (const t of g.tanks) {
      if (t.k !== 'p' || !t.alive || t.under > 0.5) continue;
      let dx = t.x - q.x, dy = t.y - q.y, d = Math.hypot(dx, dy);
      if (q.lock === t.slot) { if (d > 1.1) q.lock = undefined; continue; }
      const st = statsOf(t), soft = loose(q), far = Math.max(st.pickupR, st.fetchR);
      if (d > (soft && far ? far : t.r + REACH) || !canTake(q, t, g.bank ?? PURSE, g.got)) continue;
      if (d > t.r + REACH) { const v = Math.min(d, PULL_THINGS * dt) / d; q.x += dx * v; q.y += dy * v; continue; } // Iron Hunger, Tin Magpie
      if (soft) { grab(g, q, t); break; }
      on = true;
      if (Math.hypot(t.vx, t.vy) < 1) q.hold += dt / HOLD_S;
      if (q.hold >= 1) grab(g, q, t);
      break;
    }
    if (!on) q.hold = Math.max(0, q.hold - 2 * dt);
  }
}
const PURSE = { scrap: 0, keys: 0, lives: 0 };  // the campaign has none: nothing there costs or pays
function grab(g, q, t) {
  const st = statsOf(t), gone = g.things.indexOf(q), b = g.bank ?? PURSE;
  if (gone < 0) return;
  g.things.splice(gone, 1);
  b.scrap -= priceFor(q, t);
  let i = q.i;
  if (q.kind === 'scrap') b.scrap = Math.min(999, b.scrap + (i = Math.round(i * st.scrapMul)));
  else if (q.kind === 'armor') addArmor(t);
  else if (q.kind === 'spare') { for (let n = 0; n < q.i; n++) addSpare(t); }
  else if (q.kind === 'key') b.keys = Math.min(9, b.keys + 1);
  else if (q.kind === 'life') b.lives = Math.min(9, b.lives + 1);
  else give(g, t, q.kind, q.i, q.x, q.y, q.n);
  g.events.push({ e: 'pick', x: q.x, y: q.y, kind: q.kind, i, slot: t.slot });
  g.taken.push({ ...q, slot: t.slot });
  if (!q.grp) return;
  const got = (g.got[q.grp] ??= []); got.push(t.slot);
  if (got.length >= (q.lim ?? 1)) g.things = g.things.filter((o) => o.grp !== q.grp);
}
/** Puts a gun, passive arm or item on a tank in the field. What it replaces stays on the floor at (x,y). */
export function give(g, t, kind, i, x = t.x, y = t.y, n = 1) {
  const l = t.load, w = t.w, wg = t.wg, old = t.p.map((k, n) => [k, t.pg[n]]);
  take(l, kind, i, 0, n || 1);
  equip(g, t, l);
  if (kind === 'w' && w !== t.w) freshGun(g, t);
  if (!g.things) return;
  if (kind === 'w' && w !== t.w) dropThing(g, 'w', w, x, y, { lock: t.slot, n: wg });
  if (kind === 'p') for (const [k, c] of old) if (!t.p.includes(k)) dropThing(g, 'p', k, x, y, { lock: t.slot, n: c });
}
/** Shells of the last gun no longer count against the new one. */
export function freshGun(g, t) {
  for (const s of g.shells) if (s.owner === t.id) s.free = true;
  for (const b of g.lobs) if (b.owner === t.id) b.counted = false;
  t.shellsOut = 0; t.fuel = 0; t.wound = 0; t.choked = false; t.cd = Math.max(t.cd, 0.2);
}
function tickDoors(g, dt) {
  let at = null;
  for (const t of g.tanks) {
    if (t.k !== 'p' || !t.alive) continue;
    const st = statsOf(t);
    if (st.canary) {
      const near = SIDES.some((s) => g.doors[s] === 'cracked' && Math.hypot(DOOR_AT[s].x - t.x, DOOR_AT[s].y - t.y) < st.canaryR);
      if (near && !t.silent) g.events.push({ e: 'canary', x: t.x, y: t.y, slot: t.slot });
      t.silent = near;
    }
    if (st.dowse) for (const s of SIDES) if (g.doors[s] === 'cracked' && Math.hypot(DOOR_AT[s].x - t.x, DOOR_AT[s].y - t.y) < 1.7) { breakWall(g, s); if (st.dowse > 1) dropThing(g, 'scrap', 4 * (st.dowse - 1), t.x, t.y); }
    if (g.over !== 'win') continue;
    const cell = Math.floor(t.y) * g.w + Math.floor(t.x);
    for (const s of SIDES) {
      if (g.doors[s] === 'open' && DOOR_CELLS[s].includes(cell)) at ??= { door: s, slot: t.slot };
      if (g.doors[s] !== 'locked' || Math.hypot(DOOR_AT[s].x - t.x, DOOR_AT[s].y - t.y) > 1.6) continue;
      if (g.bank.keys > 0) { g.bank.keys--; setDoor(g, s, 'open', 1); (g.unlocked ??= []).push(s); }
      else if (st.freeDoors > (g.bank.freeUsed | 0)) { g.bank.freeUsed = (g.bank.freeUsed | 0) + 1; setDoor(g, s, 'open', 1); (g.unlocked ??= []).push(s); }
      else if (!(g.t < g.rattled)) { g.rattled = g.t + 3; g.events.push({ e: 'door', ...DOOR_AT[s], i: 3 }); }
    }
    if (g.shaft && Math.hypot(g.shaft.x - t.x, g.shaft.y - t.y) < 0.7) at ??= { door: 'down', slot: t.slot };
  }
  g.doorT = at ? g.doorT + dt : 0;
  if (at && g.doorT >= (at.door === 'down' ? 1 : 0.5) && !g.exit) g.exit = at;
}

// ---------- snapshots ----------
// Wire form: [body, names, extra?]. `body` is base-64 digits in fixed-width fields; tiles travel whole, so a late joiner
// needs nothing else.
const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const UN64 = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) UN64[B64.charCodeAt(i)] = i;
const TILES = '.#HxoW~i';
const KINDS = 'p' + Object.keys(FOES).join('');
const IDP = 'pem';
const OVERS = [null, 'win', 'lose'];
const W1 = 63, W2 = 4095, W4 = 16777215;

let out = '';
function put(v, width) {
  v = clamp(Math.round(num(v)), 0, 64 ** width - 1);
  let s = '';
  for (let i = 0; i < width; i++) { s = B64[v % 64] + s; v = Math.floor(v / 64); }
  out += s;
}
const putK = (k) => put(Math.max(0, KINDS.indexOf(k)), 1);
const putXY = (x, y) => { put((x / GRID_W) * W2, 2); put((y / GRID_H) * W2, 2); };
const putA = (a) => put((((a % TAU) + TAU) % TAU / TAU) * 4096 % 4096, 2);
const putV = (v) => put(v * 100 + 2048, 2);
function putId(id) { // prefix + number; 0 = none
  const p = id ? IDP.indexOf(id[0]) : -1;
  put(p < 0 ? 0 : 1 + p * 1365 + (+id.slice(1) % 1365), 2);
}

let src = '', at = 0;
function get(width) {
  let v = 0;
  for (let i = 0; i < width; i++) {
    const d = UN64[src.charCodeAt(at++) & 127];
    if (!(d >= 0) || at > src.length) throw new Error('bad snapshot');
    v = v * 64 + d;
  }
  return v;
}
const getK = () => { const k = KINDS[get(1)]; if (!k) throw new Error('bad kind'); return k; };
const getX = () => (get(2) / W2) * GRID_W, getY = () => (get(2) / W2) * GRID_H;
const getA = () => wrapAngle((get(2) / 4096) * TAU);
const getV = () => (get(2) - 2048) / 100;
function getId() {
  const v = get(2) - 1;
  return v < 0 ? '' : IDP[Math.floor(v / 1365)] + (v % 1365);
}

const F = { // field codecs shared by all events
  x: [(v) => put((v / GRID_W) * W2, 2), getX], y: [(v) => put((v / GRID_H) * W2, 2), getY], a: [putA, getA],
  k: [putK, getK], id: [putId, getId], by: [putId, getId], hp: [(v) => put(v, 2), () => get(2)],
  w: [(v) => put(v, 1), () => Math.min(WEAPONS.length - 1, get(1))], plate: [(v) => put(v, 1), () => Math.min(3, get(1))],
  slot: [(v) => put(v + 1, 1), () => get(1) - 1], phase: [(v) => put(v, 1), () => get(1)],
  r: [(v) => put(v * 100, 2), () => get(2) / 100], t: [(v) => put(v * 100, 2), () => get(2) / 100], kind: [(v) => put(Math.max(0, PICKS.indexOf(v)), 1), () => PICKS[get(1)] ?? PICKS[0]],
  n: [(v) => put(v, 1), () => get(1)], i: [(v) => put(v, 2), () => get(2)],
};
const PICKS = ['w', 'p', 'r', 'armor', 'spare', 'scrap', 'key', 'life'];
const EV = [ // order is the wire format; 'k:n' = field k written with codec n
  ['fire', 'x', 'y', 'a', 'k', 'id', 'w'], ['bounce', 'x', 'y', 'k', 'w'], ['fizzle', 'x', 'y', 'w'], ['mine', 'x', 'y', 'k'],
  ['beep', 'x', 'y'], ['boom', 'x', 'y', 'r'], ['crate', 'x', 'y', 'i'], ['hit', 'x', 'y', 'id', 'k', 'hp'],
  ['die', 'x', 'y', 'id', 'k', 'slot', 'by', 'say:n'], ['clang', 'x', 'y', 'a', 'plate'], ['toll', 'x', 'y', 'k'],
  ['phase', 'id', 'phase', 'x', 'y'], ['hatch', 'x', 'y'], ['win'], ['lose'],
  ['skill', 'x', 'y', 'a', 'k:n', 'id', 'slot'], ['pas', 'x', 'y', 'a', 'k:n', 'id'], ['pair', 'id', 'slot', 'i'], ['mark', 'x', 'y', 'r', 't'],
  ['flame', 'x', 'y', 'a', 'r', 'k', 'id'], ['lob', 'x', 'y', 'x2:x', 'y2:y', 't', 'k'], ['pull', 'x', 'y', 'x2:x', 'y2:y', 'id'],
  ['crack', 'x', 'y', 'k', 'id'], ['charge', 'x', 'y', 'k', 'id'], ['burrow', 'x', 'y', 'k', 'id'], ['surface', 'x', 'y', 'k', 'id'],
  ['pick', 'x', 'y', 'kind', 'i', 'slot'], ['spent', 'id', 'slot', 'i'], ['door', 'x', 'y', 'i'], ['canary', 'x', 'y', 'slot'], ['kindle', 'x', 'y', 'i'], ['lift', 'x', 'y', 'slot', 'i'],
  ['fuse', 'x', 'y', 't', 'k', 'id'], ['strike', 'x', 'y', 'a', 'a2:a', 'a3:a', 'id', 'k', 'by', 'c:n', 'i', 'mm:i', 'pen:i'],
].map(([e, ...fields]) => [e, ...fields.map((f) => { const [name, codec = name] = f.split(':'); return [name, ...F[codec]]; })]);
const EVI = new Map(EV.map((f, i) => [f[0], i]));
const COSMETIC = new Set(['beep', 'fizzle', 'bounce', 'fire', 'clang', 'hatch', 'mine', 'toll', 'pas', 'flame', 'pull', 'crack', 'kindle', 'strike']);

/** At most 16 code points, no control characters or broken surrogates. */
function cleanName(s) {
  return Array.from(String(s ?? '')).filter((c) => !/[\p{C}\u2028\u2029]/u.test(c)).slice(0, 16).join('');
}
const utf8 = (s) => {
  let n = 0;
  for (const c of s) { const p = c.codePointAt(0); n += p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; }
  return n;
};

const EXITS = [...SIDES, 'down'], COPY = 21;
/** A gun or arm on the floor with its copies in one number below 64, and back. */
export const thingCode = (q) => clamp(q.i, 0, 63) + (q.kind === 'w' || q.kind === 'p' ? COPY * (Math.min(MAX_COPIES, q.n || 1) - 1) : 0);
export const readThing = (kind, c) => (kind === 'w' || kind === 'p' ? { i: c % COPY, ...(c >= COPY && { n: Math.floor(c / COPY) + 1 }) } : { i: c });
/** The Long Below on the wire: purse, doors, shaft and everything lying about. */
function packDoors(g) {
  const b = g.bank;
  put(b.scrap, 2); put(b.keys, 1); put(b.lives, 1); put(num(g.mission.room), 1);
  put(DOOR_STATES.indexOf(g.doors.n ?? 'none') * 8 + DOOR_STATES.indexOf(g.doors.e ?? 'none'), 1); put(DOOR_STATES.indexOf(g.doors.s ?? 'none') * 8 + DOOR_STATES.indexOf(g.doors.w ?? 'none'), 1);
  put((g.peace ? 1 : 0) + (g.shaft ? 2 : 0) + (g.exit ? 1 + EXITS.indexOf(g.exit.door) : 0) * 4, 1);
  if (g.shaft) putXY(g.shaft.x, g.shaft.y);
  packThings(g);
}
function packThings(g) {
  const things = (g.things ?? NONE).slice(0, MAX_THINGS);
  put(things.length, 1);
  for (const q of things) {
    put(q.id, 1); put(PICKS.indexOf(q.kind) * 512 + thingCode(q) * 8 + (q.deal || 0), 2); putXY(q.x, q.y); put(q.price || 0, 1);
    put((q.grp || 0) * 16 + (q.off ? 8 : 0) + Math.min(7, Math.floor(q.hold * 8)), 1);
  }
}
function unpackDoors(s) {
  s.bank = { scrap: get(2), keys: get(1), lives: get(1) }; s.room = get(1);
  const a = get(1), b = get(1), f = get(1); s.doors = {};
  [a >> 3, a & 7, b >> 3, b & 7].forEach((v, i) => { if (v && DOOR_STATES[v]) s.doors[SIDES[i]] = DOOR_STATES[v]; });
  s.peace = !!(f & 1); s.exit = f >> 2 && EXITS[(f >> 2) - 1] ? { door: EXITS[(f >> 2) - 1] } : null; s.shaft = f & 2 ? { x: getX(), y: getY() } : null;
}
function unpackThings(s) {
  s.things = [];
  for (let n = Math.min(MAX_THINGS, get(1)); n > 0; n--) {
    const id = get(1), c = get(2), q = { id, kind: PICKS[c >> 9], ...readThing(PICKS[c >> 9], (c >> 3) & 63), deal: c & 7, x: getX(), y: getY(), price: get(1) }, h = get(1);
    if ((LISTS_N[q.kind] ?? 64) <= q.i) throw new Error('bad thing');
    Object.assign(q, { grp: h >> 4, off: !!(h & 8), hold: (h & 7) / 8 }); s.things.push(q);
  }
}
const LISTS_N = { w: WEAPONS.length, p: PASSIVES.length, r: RELICS.length };

export function packSnap(g, evs = [], seq = 0) {
  out = '';
  put(seq % (W4 + 1), 4); put(g.t * 100, 4); put(num(g.mission?.id), 2); put(g.tileRev, 2);
  put(OVERS.indexOf(g.over), 1); put(g.overT * 60, 2); put(g.doors ? 1 + g.visit % 63 : 0, 1);
  for (let i = 0; i < g.tiles.length; i += 2) {
    put(Math.max(0, TILES.indexOf(g.tiles[i])) * 8 + Math.max(0, TILES.indexOf(g.tiles[i + 1])), 1);
  }
  const tanks = g.tanks.filter((t) => t.alive || t.k === 'p').slice(0, W1); // the fallen are told by 'die' events
  put(tanks.length, 1);
  for (const t of tanks) {
    putId(t.id); putK(t.k); putXY(t.x, t.y); putA(t.a); putA(t.ta); putV(t.vx); putV(t.vy);
    put(t.hp, 2); put(t.maxHp, 2); put((t.alive ? 1 : 0) + clamp(t.st | 0, 0, 7) * 2 + t.phase * 16, 1);
    put(t.cloak * W1, 1); put(t.cd * 15, 1); put(t.shellsOut, 1); put(t.minesOut, 1);
    put(clamp(t.armor | 0, 0, 7) * 8 + (t.k === 'p' ? (t.silent ? 1 : 0) + Math.floor(clamp(t.wound || 0, 0, 1) * 3 + 0.01) * 2 : clamp(t.plate | 0, 0, 7)), 1);
    put(t.stun * 20, 1); put(Math.round(clamp(t.under, 0, 1) * 7) * 8 + Math.ceil(clamp(t.slow, 0, 0.8) * 8), 1);
    put(t.brk.reduce((n, v, b) => n + (v > 0 ? 1 << b : 0), 0), 1);
    if (t.k === 'p') { put(t.lost >> A.DRIVER, 1); for (const v of t.brk) if (v > 0) put(v * 9, 1); }
    if (t.k === 'p') { // the whole loadout: guests work out the same numbers with statsOf
      put((t.cls | 0) * 16 + (t.wg || 1), 1); put(t.w | 0, 1); put(t.spare, 1); put(((t.ward % TAU + TAU) % TAU) / TAU * 63, 1);
      for (let i = 0; i < ARMS_MOST; i++) { put(t.p[i] === undefined ? 0 : (t.p[i] + 1) * 4 + t.pg[i], 1); put(t.pas[i] * W1, 1); }
      put(t.skill * 2, 1); put(t.act * 20, 1); put(clamp(t.skillN, 0, 7) * 2 + (t.dir < 0 ? 1 : 0), 1);
      for (let i = 0; i < RELICS.length; i += 3) put((t.relics[i] | 0) + (t.relics[i + 1] | 0) * 4 + (t.relics[i + 2] | 0) * 16, 1);
    }
  }
  const shells = g.shells.slice(0, W1), mines = g.mines.slice(0, W1);
  put(shells.length, 1);
  for (const s of shells) {
    put(s.id % (W4 + 1), 4); putXY(s.x, s.y); putV(s.vx); putV(s.vy); putId(s.owner); put(clamp(s.b, 0, 7) + (s.turned ? 8 : 0) + (s.burst ? 16 : 0) + (s.link ? 32 : 0), 1); put(s.w | 0, 1); putK(s.k);
  }
  put(mines.length, 1);
  for (const m of mines) {
    put(m.id % (W4 + 1), 4); putXY(m.x, m.y); putId(m.owner); put(m.t * 60, 2); put((m.armed ? 1 : 0) + (m.hot ? 2 : 0) + (m.small ? 4 : 0), 1);
  }
  const embers = g.embers.slice(0, MAX_EMBERS);
  put(embers.length, 1);
  for (const e of embers) { putXY(e.x, e.y); put(e.t * 20, 1); }
  if (g.doors) packDoors(g); else packThings(g);
  const body = out;
  const names = tanks.filter((t) => t.k === 'p').map((t) => cleanName(t.name));
  const parts = evs.map((ev) => {
    const i = EVI.get(ev.e);
    if (i === undefined) return { ev, s: null, size: utf8(JSON.stringify(ev)) + 1 };
    out = ''; put(i, 1); put(ev.n, 4);
    for (const [name, write] of EV[i].slice(1)) write(ev[name]);
    return { ev, s: out, size: out.length };
  });
  // Fixed frame: brackets, quotes, commas, the two-digit event count.
  let room = SNAP_LIMIT - body.length - utf8(JSON.stringify(names)) - 12;
  let need = 0;
  for (const p of parts) need += p.size;
  for (const cosmetic of [true, false]) { // oldest cosmetic events go first, then the oldest of the rest
    for (const p of parts) {
      if (need <= room) break;
      if (p.drop || (cosmetic && !COSMETIC.has(p.ev.e))) continue;
      p.drop = true; need -= p.size;
    }
  }
  const kept = parts.filter((p) => !p.drop), wire = kept.filter((p) => p.s !== null);
  out = ''; put(wire.length, 2);
  const v = [body + out + wire.map((p) => p.s).join(''), names];
  const extra = kept.filter((p) => p.s === null).map((p) => p.ev);
  if (extra.length) v.push(extra);
  return v;
}

/** Returns null for anything malformed (it arrives from the network). */
export function unpackSnap(v, prev = null) {
  if (!Array.isArray(v) || typeof v[0] !== 'string') return null;
  src = v[0]; at = 0;
  try {
    const s = { seq: get(4), t: get(4) / 100, missionId: get(2), w: GRID_W, h: GRID_H, tileRev: get(2) };
    s.over = OVERS[get(1)] ?? null; s.overT = get(2) / 60; s.visit = get(1); let fresh = false;
    if (prev && prev.tiles && prev.visit === s.visit && prev.missionId === s.missionId && prev.tileRev === s.tileRev && prev.t <= s.t) {
      s.tiles = prev.tiles; at += (GRID_W * GRID_H) / 2;
    } else {
      s.tiles = []; fresh = true;
      for (let i = 0; i < (GRID_W * GRID_H) / 2; i++) {
        const c = get(1);
        s.tiles.push(TILES[c >> 3] ?? '.', TILES[c & 7] ?? '.');
      }
    }
    const names = Array.isArray(v[1]) ? v[1] : [];
    let ni = 0;
    s.tanks = [];
    for (let n = get(1); n > 0; n--) {
      const id = getId(), k = getK();
      const t = { id, k, slot: k === 'p' ? +id.slice(1) : -1, name: k === 'p' ? cleanName(names[ni++]) : FOES[k].name };
      t.x = getX(); t.y = getY(); t.a = getA(); t.ta = getA(); t.vx = getV(); t.vy = getV();
      t.r = radiusOf(k); t.hp = get(2); t.maxHp = get(2);
      const f = get(1);
      t.alive = !!(f & 1); t.st = (f >> 1) & 7; t.phase = f >> 4;
      t.cloak = get(1) / W1; t.cd = get(1) / 15; t.shellsOut = get(1); t.minesOut = get(1); t.ai = {};
      const guard = get(1); t.armor = Math.min(TOP_ARMOR, guard >> 3); t.plate = k === 'p' ? 0 : Math.min(3, guard & 7); t.silent = k === 'p' && !!(guard & 1); t.wound = k === 'p' ? ((guard >> 1) & 3) / 3 : 0;
      t.stun = get(1) / 20; const low = get(1); t.under = (low >> 3) / 7; t.slow = Math.min(0.8, (low & 7) / 8);
      const hurtBits = get(1); t.brk = [0, 0, 0, 0, 0]; t.lost = 0;
      if (k === 'p') t.lost = (get(1) & 15) << A.DRIVER; for (const b of CLEAR) if (hurtBits & 1 << b) t.brk[b] = k === 'p' ? get(1) / 9 : 1;
      t.cls = t.w = t.spare = t.skill = t.skillN = t.act = t.ward = 0; t.wg = 1; t.relics = NO_RELICS; t.p = t.pg = t.pairs = t.pas = NONE;
      if (k === 'p') {
        const hull = get(1), w = get(1), p = [], pg = [], pas = [], r = [];
        t.spare = Math.min(MAX_SPARE, get(1)); t.ward = wrapAngle(get(1) / 63 * TAU);
        for (let i = 0; i < ARMS_MOST; i++) { const c = get(1), u = get(1) / W1; if (c >> 2) { p.push((c >> 2) - 1); pg.push(c & 3); pas.push(u); } }
        t.skill = get(1) / 2; t.act = get(1) / 20; const n = get(1); t.skillN = Math.min(4, n >> 1); t.dir = n & 1 ? -1 : 1;
        for (let i = 0; i < RELICS.length; i += 3) { const c = get(1); r.push(c & 3, (c >> 2) & 3, c >> 4); }
        const l = cleanLoadout({ cls: hull >> 4, w, wg: hull & 15, p, pg, r });
        Object.assign(t, { cls: l.cls, w: l.w, wg: l.wg, p: l.p, pg: l.pg, relics: l.r, pas: pas.slice(0, l.p.length), pairs: statsFor(l).pairs });
      }
      s.tanks.push(t);
    }
    s.shells = [];
    for (let n = get(1); n > 0; n--) {
      const q = { id: get(4), x: getX(), y: getY(), vx: getV(), vy: getV(), owner: getId(), b: get(1), w: Math.min(BEE, get(1)), k: getK() };
      q.link = !!(q.b & 32); q.turned = !!(q.b & 8); q.big = !!(q.b & 16); q.b &= 7;
      s.shells.push(q);
    }
    s.mines = [];
    for (let n = get(1); n > 0; n--) {
      const m = { id: get(4), x: getX(), y: getY(), owner: getId(), t: get(2) / 60 }, f = get(1);
      m.armed = !!(f & 1); m.hot = !!(f & 2); m.small = !!(f & 4);
      s.mines.push(m);
    }
    s.embers = [];
    for (let n = Math.min(MAX_EMBERS, get(1)); n > 0; n--) s.embers.push({ x: getX(), y: getY(), t: get(1) / 20 });
    if (s.visit) { unpackDoors(s); if (fresh) for (const side in s.doors) paintDoor(s, side); }
    unpackThings(s);
    s.events = [];
    for (let n = get(2); n > 0; n--) {
      const def = EV[get(1)];
      if (!def) throw new Error('bad event');
      const ev = { n: get(4), e: def[0] };
      for (let i = 1; i < def.length; i++) ev[def[i][0]] = def[i][2]();
      s.events.push(ev);
    }
    if (Array.isArray(v[2])) {
      for (const ev of v[2]) if (ev && typeof ev.e === 'string' && Number.isFinite(ev.n)) s.events.push(ev);
      s.events.sort((a, b) => a.n - b.n);
    }
    return s;
  } catch {
    return null;
  }
}
