// The Deep Raid (in code: below, delve): sectors, still called floors here, rooms, purse, lives and bargains. Pure rules, no DOM. Rooms as data: js/rooms.js. What happens inside a room: js/sim.js.
//
// Host:  run = newRun(seed, crew, classes)          g = roomGame(run, run.at, null, players)
//        every step: step(g, inputs); tick(run, g);  then  if (g.exit) g = pass(run, g, players);
//        fate(run, g) === 'lost' for a moment -> g = retry(run, g, players), null once run.over is 'lost'
// Guest: run = unpackDelve(text) for view(run, slot); the room itself comes with the snapshots (tiles, doors, things, bank, shaft).
import { GRID_W as W, GRID_H as H, BIOMES, FOES, MAX_SPARE, START_LIVES } from './const.js';
import { GUNS, PASSIVES, ITEMS, PAIRS, RARITY, textFor, badFor } from './items.js';
import { mulberry, newLoadout, cleanLoadout, dealOne, offerBelow, grade, statsFor, copiesOf, slotsOf, ARMS_MOST, IDX } from './rogue.js';
import { createGame, step, equip, freshGun, dropThing, canTake, priceFor, canSee, thingCode, readThing, DOOR_CELLS } from './sim.js';
import { lootOf } from './loot.js';
import { PIECES, ARENAS, SPECIAL } from './rooms.js';

export const FLOORS = 5, GRID = 7, SIDES = ['n', 'e', 's', 'w'];
export const OPPOSITE = { n: 's', e: 'w', s: 'n', w: 'e' };
const STEP = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const SIZE = [9, 10, 12, 13, 15];                 // rooms per floor, secret ones not counted
const BOSS_HP = [14, 18, 23, 28, 38];             // by floor, whichever boss lives there
const GRACE = 2.2;                                // seconds before foes may fire at a crew coming in
const SAFE = 7;                                   // cells between the crew's door and the nearest foe
const PRICE = [8, 13, 20, 30];                    // scrap, by grade
export const KINDS = ['start', 'fight', 'hard', 'cache', 'shop', 'shrine', 'vault', 'secret', 'boss'];
export const KIND_NAMES = { start: 'Assembly area', fight: 'Enemy position', hard: 'Reinforced position', cache: 'Supply cache', shop: 'Supply truck', shrine: 'Field depot', vault: 'Locked bunker', secret: 'Hidden store', boss: 'Stronghold' };
const PEACE = new Set(['start', 'cache', 'shop', 'shrine', 'vault', 'secret']);

/** Trades of the field depots (shrine). text = what you get, bad = what it costs; both are shown before anyone accepts. Index 0 is unused; at most 7 fit the wire. */
export const DEALS = [null,
  { key: 'blood',  give: ['r', 2], text: 'An item, epic or better.',        bad: 'The crew loses 1 reserve tank.',                         can: (run) => run.lives > 1,       pay: (run) => { run.lives--; } },
  { key: 'trade',  give: ['r', 2], text: 'An item, epic or better.',        bad: 'You lose 2 other items, picked at random.',      can: (run, l) => count(l) >= 2,    pay: (run, l, rng, but) => { lose(l, rng, but); lose(l, rng, but); } },
  { key: 'alarm',  give: ['r', 1], text: 'An item, rare or better.',        bad: 'Enemies reload 15% faster for the rest of this sector.', can: (run) => !run.curse,      pay: (run) => { run.curse = 1; } },
  { key: 'heir',   give: ['life', 1], text: '1 reserve tank for the crew.',         bad: 'You lose 1 item, picked at random.',             can: (run, l) => count(l) >= 1,    pay: (run, l, rng) => lose(l, rng) },
  { key: 'debt',   give: ['key', 1], text: '1 key.',                        bad: 'The next fight brings 2 more enemies.',             can: (run) => run.debt < 6,        pay: (run) => { run.debt += 2; } },
  { key: 'bare',   give: ['w', 2], text: 'A gun, epic or better.',          bad: 'The crew starts its next 3 fights without armour.', can: (run) => !run.bare,        pay: (run) => { run.bare = 3; } },
  { key: 'pawn',   give: ['scrap', 18], text: '18 spare parts.',                  bad: 'You lose 1 item, picked at random.',             can: (run, l) => count(l) >= 1,    pay: (run, l, rng) => lose(l, rng) },
];
const count = (l) => l.r.reduce((a, n) => a + n, 0);
function lose(l, rng, but = -1) {
  const own = []; l.r.forEach((n, i) => { for (let k = i === but ? 1 : 0; k < n; k++) own.push(i); });
  if (own.length) l.r[own[Math.floor(rng() * own.length)]]--;
  while (l.p.length > slotsOf(l.r)) { l.p.pop(); l.pg.pop(); }
}

// ---------- dice: whole numbers only, so every machine rolls the same ----------
function mix(...ns) {
  let h = 0x9e3779b9;
  for (const n of ns) { h = Math.imul(h ^ (n | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; }
  return h >>> 0;
}
const dice = (rng) => {
  const n = (k) => Math.floor(rng() * k), chance = (p) => rng() < p;
  return { rng, n, chance, pick: (l) => l[n(l.length)], shuffle: (l) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = n(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; } };
};

// ---------- the floor plan ----------
const at = (x, y) => y * GRID + x, inside = (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID;
function layout(d, n) {
  const cells = [at(3, 3)], filled = new Set(cells), around = (x, y) => SIDES.map((s) => [x + STEP[s][0], y + STEP[s][1]]).filter(([u, v]) => inside(u, v) && filled.has(at(u, v))).length;
  for (let tries = 0; cells.length < n; tries++) {
    if (tries > 600) return null;
    const c = d.chance(0.55) ? cells[cells.length - 1 - d.n(Math.min(3, cells.length))] : d.pick(cells), [dx, dy] = STEP[d.pick(SIDES)], x = (c % GRID) + dx, y = Math.floor(c / GRID) + dy;
    if (!inside(x, y) || filled.has(at(x, y))) continue;
    const k = around(x, y);
    if (k > 2 || (k === 2 && !d.chance(0.12))) continue; // a few loops, mostly branches
    cells.push(at(x, y)); filled.add(at(x, y));
  }
  return cells;
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * The whole floor from numbers alone: same seed, same floor on every machine. depth counts floors from 0 and goes on past 4 in deeper loops.
 * -> { seed, depth, biome, rooms: [{ id, gx, gy, kind, dist, doors {n,e,s,w: room id or -1}, cracked {n..: bool}, locked {..}, map, name, foes, loot }], start, boss }
 */
export function makeFloor(seed, depth, biomeKey, crew = 1) {
  const f = depth % FLOORS, loop = Math.floor(depth / FLOORS), bi = Math.max(0, BIOMES.findIndex((b) => b.key === biomeKey)), biome = BIOMES[bi].key;
  for (let attempt = 0; ; attempt++) {
    const d = dice(mulberry(mix(seed, depth, bi, attempt))), cells = layout(d, SIZE[f]);
    if (!cells) continue;
    const rooms = cells.map((c, id) => ({ id, gx: c % GRID, gy: Math.floor(c / GRID), kind: 'fight', dist: 99, doors: { n: -1, e: -1, s: -1, w: -1 }, cracked: { n: false, e: false, s: false, w: false }, locked: { n: false, e: false, s: false, w: false } }));
    const find = (x, y) => rooms.find((r) => r.gx === x && r.gy === y);
    for (const r of rooms) for (const s of SIDES) r.doors[s] = find(r.gx + STEP[s][0], r.gy + STEP[s][1])?.id ?? -1;
    const next = (r) => SIDES.map((s) => r.doors[s]).filter((i) => i >= 0);
    rooms[0].dist = 0; rooms[0].kind = 'start';
    for (const q = [rooms[0]]; q.length;) { const r = q.shift(); for (const i of next(r)) if (rooms[i].dist === 99) { rooms[i].dist = r.dist + 1; q.push(rooms[i]); } }
    const ends = d.shuffle(rooms.filter((r) => r.id && next(r).length === 1)).sort((a, b) => b.dist - a.dist || a.id - b.id);
    if (ends.length < (f ? 4 : 3) || ends[0].dist < 3 + (f > 1 ? 1 : 0) || rooms.some((r) => r.dist > ends[0].dist)) continue;
    ends[0].kind = 'boss';
    // what the floor holds besides fights
    const free = d.shuffle(ends.slice(1)), want = ['cache', 'shop'], hard = f === 4 ? 2 : f > 1 || d.chance(0.6 + 0.2 * f) ? 1 : 0;
    if (d.chance([0.3, 0.65, 0.5, 0.65, 0.8][f])) want.unshift('vault');
    if (d.chance([0.5, 0.6, 0.9, 0.8, 1][f]) && (f || want.length < 3)) want.push('shrine');
    for (const k of want) {
      const r = free.pop() ?? (k === 'vault' ? null : d.pick(rooms.filter((q) => q.kind === 'fight' && q.dist > 0)));
      if (r) r.kind = k;
    }
    for (let i = 0; i < hard; i++) { const l = rooms.filter((r) => r.kind === 'fight' && r.dist > 1); if (l.length > 1) d.pick(l).kind = 'hard'; }
    if (rooms.filter((r) => r.kind === 'fight').length < 3) continue;
    if (!hideRooms(d, rooms, find, d.chance(0.2 + 0.15 * f) ? 2 : 1)) continue;
    for (const r of rooms) for (const s of SIDES) if (r.doors[s] >= 0 && r.kind !== 'secret' && rooms[r.doors[s]].kind === 'vault') r.locked[s] = true;
    furnish(d, rooms, biome, f, loop);
    man(d, rooms, biome, f, loop);
    stock(d, rooms, f, crew);
    hang(dice(mulberry(mix(seed, depth, bi, attempt, 31))), rooms, ends[0].id); // dice of its own: floors of older saves stay what they were
    return { seed, depth, biome, chapter: bi, rooms, start: 0, boss: ends[0].id };
  }
}
/** Hidden rooms sit where two or more rooms meet, or behind a dead end; every wall they share with a room is cracked. */
function hideRooms(d, rooms, find, n) {
  for (; n > 0; n--) {
    const spots = [];
    for (let i = 0; i < GRID * GRID; i++) {
      const x = i % GRID, y = Math.floor(i / GRID);
      if (find(x, y)) continue;
      const by = SIDES.map((s) => [s, find(x + STEP[s][0], y + STEP[s][1])]).filter(([, r]) => r && !['boss', 'vault', 'secret'].includes(r.kind));
      if (by.length > 1 || (by.length === 1 && SIDES.filter((s) => by[0][1].doors[s] >= 0).length === 1)) spots.push({ x, y, by });
    }
    if (!spots.length) return rooms.some((r) => r.kind === 'secret');
    const most = spots.filter((q) => q.by.length > 1), { x, y, by } = d.pick(most.length ? most : spots), id = rooms.length;
    const r = { id, gx: x, gy: y, kind: 'secret', dist: 1 + Math.min(...by.map(([, q]) => q.dist)), doors: { n: -1, e: -1, s: -1, w: -1 }, cracked: { n: false, e: false, s: false, w: false }, locked: { n: false, e: false, s: false, w: false } };
    for (const [s, q] of by) { r.doors[s] = q.id; r.cracked[s] = true; q.doors[OPPOSITE[s]] = id; q.cracked[OPPOSITE[s]] = true; }
    rooms.push(r);
  }
  return true;
}

// ---------- the ground of a room ----------
const cellsOf = (piece) => piece.rows.concat(Array(16).fill('')).slice(0, 16).map((r) => [...r.padEnd(W, '.').slice(0, W)]);
const turned = (m, fx, fy) => { const o = m.map((r) => (fx ? [...r].reverse() : [...r])); return fy ? o.reverse() : o; };
const walkable = (c) => c === '.' || c === '~' || c === 'i' || c === '_';
/** Ground kept clear before the door of a side. */
const APRON = { n: [10, 1, 13, 3], e: [20, 6, 22, 9], s: [10, 12, 13, 14], w: [1, 6, 3, 9] };
const FRAME = { n: [[10, 0], [13, 0]], e: [[23, 6], [23, 9]], s: [[10, 15], [13, 15]], w: [[0, 6], [0, 9]] };
const MOUTH = { n: [11, 1], e: [22, 7], s: [11, 14], w: [1, 7] };

function flood(m, x0, y0) {
  const seen = new Uint8Array(W * H), q = [y0 * W + x0]; seen[q[0]] = 1;
  for (let a = 0; a < q.length; a++) { const x = q[a] % W, y = (q[a] - x) / W; for (const [u, v] of DIRS) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < W && Y < H && !seen[Y * W + X] && walkable(m[Y][X])) { seen[Y * W + X] = 1; q.push(Y * W + X); } } }
  return { seen, n: q.length };
}
/** Opens the cheapest way from (x0,y0) to (x1,y1) through whatever stands there. */
function carve(m, x0, y0, x1, y1) {
  const dist = new Array(W * H).fill(1e9), from = new Int16Array(W * H).fill(-1), rings = [[y0 * W + x0]]; dist[y0 * W + x0] = 0;
  for (let c = 0; c < rings.length; c++) for (const i of rings[c] ?? []) {
    if (dist[i] !== c) continue;
    const x = i % W, y = (i - x) / W;
    for (const [u, v] of DIRS) {
      const X = x + u, Y = y + v, j = Y * W + X;
      if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue;
      const n = c + (walkable(m[Y][X]) ? 1 : m[Y][X] === 'x' ? 6 : 12);
      if (n < dist[j]) { dist[j] = n; from[j] = i; (rings[n] ??= []).push(j); }
    }
  }
  for (let i = y1 * W + x1; i >= 0; i = from[i]) { const x = i % W, y = (i - x) / W; if (!walkable(m[y][x])) m[y][x] = '.'; }
}
function build(d, piece, others, r, biome, boss = false) {
  const m = turned(cellsOf(piece), d.chance(0.5), d.chance(0.5)), peace = PEACE.has(r.kind);
  if (!peace && !boss && d.chance(0.45)) { // a part of another piece: half the room in the foundry, which likes its symmetry, a quarter elsewhere
    const o = turned(cellsOf(d.pick(others)), d.chance(0.5), d.chance(0.5)), top = d.n(2) * 8, left = biome === 'pyre' ? 0 : d.n(2) * 12, wide = biome === 'pyre' ? 24 : 12;
    for (let y = top; y < top + 8; y++) for (let x = left; x < left + wide; x++) m[y][x] = o[y][x];
  }
  for (const s of SIDES) {
    const door = r.doors[s] >= 0;
    if (!door && !d.chance(0.3)) continue;       // some sides have a doorway bricked up long ago
    for (const [x, y] of FRAME[s]) m[y][x] = '#';
    for (const i of DOOR_CELLS[s]) m[Math.floor(i / W)][i % W] = door ? (r.cracked[s] ? 'C' : 'D') : '#';
    const [x0, y0, x1, y1] = APRON[s];
    if (door) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!walkable(m[y][x])) m[y][x] = '.';
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y][x] === '?') m[y][x] = d.chance(0.4) ? '.' : d.chance(0.6) ? 'x' : 'W';
  if (!peace && !boss) for (let k = d.n(5); k > 0; k--) {
    const x = 1 + d.n(W - 2), y = 1 + d.n(H - 2); let ok = !SIDES.some((s) => { const [a, b, c, e] = APRON[s]; return x >= a - 1 && x <= c + 1 && y >= b - 1 && y <= e + 1; });
    for (let v = -1; v <= 1 && ok; v++) for (let u = -1; u <= 1; u++) if (!walkable(m[y + v][x + u])) ok = false;
    if (ok) m[y][x] = d.chance(0.65) ? 'x' : d.chance(0.5) ? '#' : 'W';
  }
  const goals = SIDES.filter((s) => r.doors[s] >= 0).map((s) => MOUTH[s]);
  if (peace || boss) goals.push([12, 8]);
  const [x0, y0] = goals[0];
  for (const [x, y] of goals) if (!flood(m, x0, y0).seen[y * W + x]) carve(m, x0, y0, x, y);
  return { map: m.map((q) => q.join('')), open: flood(m, x0, y0).n };
}
function furnish(d, rooms, biome) {
  const deck = d.shuffle(PIECES[biome].map((_, i) => i));
  for (const r of rooms) {
    const boss = r.kind === 'boss', list = boss ? ARENAS[biome] : SPECIAL[r.kind] ?? PIECES[biome];
    let i = SPECIAL[r.kind] || boss ? d.n(list.length) : deck.pop(), out;
    for (let k = 0; k < 6; k++) { out = build(d, list[i], PIECES[biome], r, biome, boss); if (out.open >= 130) break; }
    r.name = list[i].name; r.map = out.map;
  }
}

// ---------- the garrison ----------
const COST = { a: 1, b: 1.5, c: 2, d: 2, e: 2.5, f: 2.5, g: 3, h: 3, i: 4, j: 0.7, k: 2.5, l: 3, m: 2 }, MOST = { a: 4, b: 4, c: 3, d: 2, e: 2, f: 2, g: 2, h: 3, i: 1, j: 5, k: 2, l: 2, m: 2 };
const KNOWN = ['ab', 'abcde', 'abcdefkh', 'bcdefghkjl', 'bcdefghijkl'];
const LIKES = { trench: 'kaf', rime: 'hbc', tide: 'dgjm', dune: 'ckh', pyre: 'lie' };
const ELITE = ['cd', 'eg', 'gi', 'gi', 'gi'];
const OTHER = { rime: 'n', tide: 'r', dune: 'tt' }; // who may hold a floor in place of its army's own boss: the seed decides, with no dice of its own
function man(d, rooms, biome, f, loop) {
  let last = '';
  for (const r of rooms) {
    r.foes = '';
    if (r.kind === 'boss') { r.foes = (OTHER[biome] && (rooms.length + r.gx * 3 + r.gy + r.dist) % 2 ? OTHER[biome] : BIOMES.find((b) => b.key === biome).boss) + (f > 2 ? 'ab' : f > 1 ? 'a' : ''); continue; }
    if (r.kind !== 'fight' && r.kind !== 'hard') continue;
    let left = [1.8, 4.6, 7.2, 9.4, 11.5][f] + Math.min(6, r.dist) * 0.5 + loop * 2 + d.rng() * 1.2;
    const known = KNOWN[f] + (f === 0 && r.dist > 1 ? 'cd' : ''), n = {}, add = (k) => { r.foes += k; n[k] = (n[k] ?? 0) + 1; left -= COST[k]; };
    if (r.kind === 'hard') { left = left * 1.25 + 1; add(d.pick([...ELITE[f]])); }
    let kinds = '';
    for (let t = 0; t < 9; t++) { // two or three kinds, and never the same company twice running
      const bag = d.shuffle([...known, ...[...LIKES[biome]].filter((k) => known.includes(k) || k === 'm')]).join(''); // the Brander is met on the tide's floor only
      kinds = [...new Set(bag)].slice(0, 2 + d.n(2)).sort().join('');
      if (kinds !== last) break;
    }
    last = kinds;
    if (kinds.includes('j')) for (let k = 0; k < 3; k++) add('j');
    while (r.foes.length < 10) {
      const fits = [...kinds].filter((k) => COST[k] <= left + 0.3 && (n[k] ?? 0) < MOST[k]);
      if (!fits.length) break;
      add(d.pick(fits));
    }
    if (!r.foes) add('a');
  }
}

// ---------- what there is to find ----------
/** loot = { scrap, drops: [[kind, n]...], sets: [{ arm: 'w'|'p'|'' (first piece), fine, more (pieces beyond one a head), price }], deals: [..] } */
function stock(d, rooms, f, crew) {
  const purse = (n) => Math.round(n * (1 + 0.6 * (Math.max(1, Math.min(4, crew)) - 1)));
  for (const r of rooms) {
    const l = r.loot = { scrap: 0, drops: [], sets: [], deals: [] }, arm = d.chance(0.5) ? 'w' : 'p';
    if (r.kind === 'fight') { l.scrap = purse(2 + d.n(3) + (f > 1 ? 1 : 0)); const u = d.rng(); if (u < 0.22) l.drops.push(['spare', 2]); else if (u < 0.4) l.drops.push(['armor', 1]); }
    if (r.kind === 'hard') { l.scrap = purse(5 + d.n(3)); l.drops.push(['armor', 1]); if (d.chance(0.45)) l.sets.push({ arm: d.chance(0.35) ? arm : '', fine: 1, more: 0 }); }
    if (r.kind === 'cache') l.sets.push({ arm, fine: 0, more: 1 });
    if (r.kind === 'vault') { l.scrap = purse(4); l.sets.push({ arm: d.chance(0.5) ? arm : '', fine: 1, more: 1 }); }
    if (r.kind === 'secret') { l.scrap = purse(4 + d.n(4)); if (d.chance(0.45)) l.sets.push({ arm: '', fine: 1, more: 0 }); else l.drops.push([d.chance(0.35) ? 'life' : 'key', 1], ['armor', 1]); }
    if (r.kind === 'boss') { l.scrap = purse(8); l.drops.push([d.chance(0.6) ? 'life' : 'key', 1], ['armor', 1]); l.sets.push({ arm: '', fine: 2, more: 1 }); }
    if (r.kind === 'shop') { l.sets.push({ arm, fine: 0, more: 1, price: true }); l.wares = d.shuffle([['armor', 1, 5], ['spare', 2, 3], ['key', 1, 7], ['life', 1, 22]]).slice(0, 2); }
    if (r.kind === 'shrine') l.deals = d.shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, 2);
  }
  if (rooms.some((r) => r.kind === 'vault')) d.pick(rooms.filter((r) => r.kind === 'fight' || r.kind === 'hard')).loot.drops.push(['key', 1]);
}

// ---------- coffin lifts: the short way between quiet rooms ----------
const LIFT_R = 0.8;                               // how near its middle a hull has to stand
const LIFTS = [3, 3, 4, 4, 5];                    // by floor
/** The 3x3 cells of open floor for a lift: off the ways through the doors, off the middle where finds lie, away from the edge. Null when the room has none. */
function liftSpot(d, r) {
  const m = r.map.map((q) => [...q]), s0 = SIDES.find((s) => r.doors[s] >= 0), { seen } = flood(m, ...MOUTH[s0]), spots = [];
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    let rough = 0, ok = seen[y * W + x] && !SIDES.some((s) => { const [a, b, c, e] = APRON[s]; return x >= a - 1 && x <= c + 1 && y >= b - 1 && y <= e + 1; });
    for (let v = -1; v <= 1 && ok; v++) for (let u = -1; u <= 1; u++) { const c = m[y + v][x + u]; if (c === 'i') rough += 2; else if (c === '~') rough++; else if (c !== '.') ok = false; }
    if (!ok) continue;
    const dx = Math.abs(2 * x - 23), dy = Math.abs(2 * y - 15), off = dx * dx + dy * dy; // in half cells from the middle
    if (off < 64) continue;
    spots.push([x, y, rough * 3 + Math.max(0, 11 - dx) + Math.max(0, dy - 7) * 2 + Math.max(0, dx - 16) + d.n(5)]);
  }
  if (!spots.length) return null;
  const [x, y] = spots.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0])[0];
  return { x: x + 0.5, y: y + 0.5 };
}
/** Hangs the lifts of a floor: at the landing, before the boss, at the shop, then wherever it is furthest to the next one, dead ends first. Never in a vault, a hidden room or with the boss. */
function hang(d, rooms, boss) {
  const want = LIFTS[[9, 10, 12, 13, 15].indexOf(rooms.filter((r) => r.kind !== 'secret').length)], has = [];
  const ways = (r) => SIDES.filter((s) => r.doors[s] >= 0 && !r.cracked[s] && !r.locked[s]).map((s) => rooms[r.doors[s]]);
  const fits = (r) => r && !r.lift && !['vault', 'secret', 'boss'].includes(r.kind);
  const put = (r) => { if (!fits(r)) return; const at = liftSpot(d, r); if (at) { r.lift = at; has.push(r); } };
  const apart = () => { const far = new Map(has.map((r) => [r, 0])); for (const [r, n] of far) for (const o of ways(r)) if (!far.has(o)) far.set(o, n + 1); return far; };
  put(rooms[0]); for (const r of ways(rooms[boss])) put(r);
  const shop = rooms.find((r) => r.kind === 'shop'); if (!ways(shop).some((r) => r.lift)) { put(shop); if (!shop.lift) for (const r of ways(shop)) if (!ways(shop).some((q) => q.lift)) put(r); }
  for (const tried = new Set(); has.length < want;) {
    const far = apart(), score = (r) => far.get(r) * 2 + (ways(r).length === 1 ? 1 : 0), l = rooms.filter((r) => fits(r) && !tried.has(r) && far.has(r)).sort((a, b) => score(b) - score(a) || a.id - b.id);
    if (!l.length) break;
    tried.add(l[0]); put(l[0]);
  }
}
/** 0 no lift in this room, 1 still chained, 2 lit: the crew has been here and it is quiet. */
export const liftOf = (run, id) => (!floorOf(run).rooms[id]?.lift ? 0 : run.rooms[id]?.cleared && run.rooms[id].seen ? 2 : 1);
/** Where the crew may go from the room it is in. */
export const liftsFrom = (run) => (liftOf(run, run.at) < 2 ? [] : floorOf(run).rooms.filter((r) => r.id !== run.at && liftOf(run, r.id) === 2).map((r) => r.id));
/** Does this tank stand in the cage? */
export const inCage = (lift, t) => !!(lift && t?.alive && !(t.under > 0.5) && (t.x - lift.x) ** 2 + (t.y - lift.y) ** 2 < LIFT_R * LIFT_R);
/** May the player of this slot take the crew there now? */
export const mayRide = (run, g, slot, to) => g.over === 'win' && !g.exit && liftsFrom(run).includes(to) && inCage(floorOf(run).rooms[run.at].lift, g.tanks.find((t) => t.k === 'p' && t.slot === slot));
/** The whole crew, by lift. Ask mayRide first. */
export function ride(run, g, to, players) { leaveRoom(run, g); return roomGame(run, to, 'lift', players); }

// ---------- the run ----------
const blank = () => ({ seen: false, cleared: false, broken: 0, open: 0, things: null, tiles: null, got: {}, spent: 0 }); // spent: bits of hidden() whose crate is gone
/** Which army holds each floor of a loop: the Iron Chancel first, the Pyre Guard last. */
export function orderOf(seed, deep = 0) { return [0, ...dice(mulberry(mix(seed, deep, 5))).shuffle([1, 2, 3]), 4]; }
export function newRun(seed, crew = 1, classes = []) {
  const run = {
    seed: seed >>> 0, crew: Math.max(1, Math.min(4, crew | 0)), deep: 0, floor: 0, lives: START_LIVES, scrap: 0, keys: 0, freeUsed: 0, curse: 0, debt: 0, bare: 0, owed: 0,
    at: 0, from: '', visit: 0, fights: 0, dryArm: 0, dryFine: 0, won: false, over: null, time: 0, kills: 0, loads: {}, hull: {}, rooms: [],
  };
  for (let s = 0; s < run.crew; s++) run.loads[s] = newLoadout(classes[s] ?? 0);
  freshFloor(run);
  return run;
}
export const depthOf = (run) => run.deep * FLOORS + run.floor;
/** What the crates of a room hide (js/loot.js), broken ones included. A guest works it out for itself from the same seed. */
export function hidden(run, id) { const r = floorOf(run).rooms[id]; if (!r) return []; hides.has(r) || hides.set(r, lootOf(r.map, mix(run.seed, depthOf(run), id, 31), depthOf(run))); return hides.get(r); }
const hides = new WeakMap();
const plans = new Map(); // shared by key: a guest unpacks a new run object with every change
/** The floor this run is on (made once, then kept; nobody writes to it). */
export function floorOf(run) {
  const key = `${run.seed}/${depthOf(run)}/${run.crew}`; let floor = plans.get(key);
  if (!floor) {
    floor = makeFloor(run.seed, depthOf(run), BIOMES[orderOf(run.seed, run.deep)[run.floor]].key, run.crew);
    if (plans.size > 5) plans.delete(plans.keys().next().value);
    plans.set(key, floor);
  }
  return floor;
}
function freshFloor(run) {
  const fl = floorOf(run);
  run.rooms = fl.rooms.map(blank); run.at = fl.start; run.from = ''; run.freeUsed = 0; run.curse = 0;
  for (const h of Object.values(run.hull)) h.down = false;
}
/** Down the shaft. After the fifth floor a new loop begins, harder and in another order. */
export function nextFloor(run) {
  if (++run.floor >= FLOORS) { run.floor = 0; run.deep++; }
  freshFloor(run);
  return run;
}

const SPAWN = { n: [[11, 2], [12, 2], [11, 1], [12, 1]], s: [[11, 13], [12, 13], [11, 14], [12, 14]], w: [[2, 7], [2, 8], [1, 7], [1, 8]], e: [[21, 7], [21, 8], [22, 7], [22, 8]], '': [[11, 7], [12, 7], [11, 8], [12, 8]] };
const FROMS = ['', ...SIDES, 'lift'], ROUND_LIFT = [[0, 0], [1, 0], [0, 1], [-1, 0]];
const LOOK = { lift: -Math.PI / 2, n: Math.PI / 2, s: -Math.PI / 2, w: 0, e: Math.PI, '': -Math.PI / 2 };

/** Places for the garrison: out of sight of the crew's door and SAFE cells from it, as far as the room allows. */
function posts(m, foes, spawns, rng) {
  const g = { w: W, h: H, tiles: m.flat() }, { seen } = flood(m, ...spawns[0]), far = (x, y) => Math.min(...spawns.map(([a, b]) => (a - x) ** 2 + (b - y) ** 2));
  const wide = (x, y) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (!walkable(m[y + v]?.[x + u] ?? '#')) return false; return true; };
  const cells = [], out = [];
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i - x) / W; if (seen[i] && far(x, y) >= SAFE * SAFE) cells.push([x, y, spawns.some(([a, b]) => canSee(g, a + 0.5, b + 0.5, x + 0.5, y + 0.5)) ? 1 : 0]); }
  const deck = dice(rng).shuffle(cells).sort((a, b) => a[2] - b[2]); // hidden ones first; sort is stable
  for (const k of foes) {
    const big = FOES[k].boss, gap = big ? 9 : 4;
    const fits = ([x, y], q) => (!big || wide(x, y)) && out.every((o) => (o[0] - x) ** 2 + (o[1] - y) ** 2 >= q);
    let c = null;
    if (big) { const l = deck.filter((q) => fits(q, gap)), mid = ([x, y]) => (x - 12) ** 2 + (y - 8) ** 2; c = l.sort((a, b) => mid(a) - mid(b))[Math.floor(rng() * Math.min(12, l.length))]; }
    c ??= deck.find((q) => fits(q, gap)) ?? deck.find((q) => fits(q, 1));
    if (c) out.push([c[0], c[1], k]);
  }
  return out;
}

/**
 * The crew enters a room. fromDoor = the side of this room it comes in by, 'lift', '' or null = from above (landing, new floor).
 * players = [{ slot, name, cls? }]; loadouts live in run.loads[slot]. Returns a game ready to step.
 */
export function roomGame(run, roomId, fromDoor, players) {
  const fl = floorOf(run), r = fl.rooms[roomId] ?? fl.rooms[fl.start], st = run.rooms[r.id], door = SIDES.includes(fromDoor) || (fromDoor === 'lift' && r.lift && st.cleared) ? fromDoor : '';
  run.at = r.id; run.from = door; run.visit++;
  const fresh = !st.seen, peace = st.cleared || PEACE.has(r.kind), spawns = door === 'lift' ? ROUND_LIFT.map(([u, v]) => [Math.floor(r.lift.x) + u, Math.floor(r.lift.y) + v]) : SPAWN[door], seed = mix(run.seed, depthOf(run), r.id, run.visit, 9);
  st.seen = true; if (peace) st.cleared = true;
  const m = r.map.map((q) => [...q]), rng = mulberry(seed);
  if (st.tiles) st.tiles.forEach((c, i) => { const x = i % W, y = (i - x) / W; if (!'DC'.includes(m[y][x])) m[y][x] = c; });
  if (!peace) {
    let foes = r.foes;
    if (run.debt && r.kind !== 'boss') { for (let i = 0; i < run.debt; i++) foes += r.foes[i % r.foes.length]; }
    for (const [x, y, k] of posts(m, foes, spawns.slice(0, Math.max(1, players.length)), rng)) m[y][x] = k === 'i' ? 'I' : k;
    if (!st.fought) { st.fought = true; run.fights++; }
  }
  const under = spawns.map(([x, y]) => m[y][x]);
  spawns.forEach(([x, y], i) => { if (players.some((p) => p.slot === i)) m[y][x] = String(i + 1); });
  const doors = {};
  for (const s of SIDES) {
    if (r.doors[s] < 0) continue;
    const bit = 1 << SIDES.indexOf(s);
    doors[s] = r.cracked[s] ? (r.kind === 'secret' || st.broken & bit ? (peace ? 'open' : 'shut') : 'cracked') : r.locked[s] && !(st.open & bit) ? 'locked' : peace ? 'open' : 'shut';
  }
  const f = run.floor, boss = r.kind === 'boss', loads = {};
  for (const p of players) loads[p.slot] = run.loads[p.slot] ??= newLoadout(p.cls ?? 0);
  st.things ??= [];
  const loot = hidden(run, r.id), spent = loot.filter((_, n) => (st.spent >> n) & 1).map((l) => l.i);
  const mission = {
    id: boss ? (f + 1) * 10 : f * 10 + 1 + Math.min(8, r.dist), name: r.name, intro: '', chapter: fl.chapter, map: m.map((q) => q.join('')), fight: peace ? 1 : run.fights, delve: true, kind: r.kind,
    room: r.id, floor: f, depth: depthOf(run), deep: run.deep, grace: GRACE, haste: run.curse ? 0.85 : 1, hp: boss ? BOSS_HP[f] * (1 + 0.35 * run.deep) / [...r.foes].reduce((n, k) => n + (FOES[k].boss ? FOES[k].hp : 0), 0) : 1,
  };
  const g = createGame({ level: run.level, mission, players: players.map((p) => ({ slot: p.slot, name: p.name, load: loads[p.slot] })), seed, loot, spent, delve: { bank: run, doors, things: st.things.map((q) => ({ ...q, hold: 0, ...(!peace && { found: true }) })), got: { ...st.got }, shaft: st.shaft ?? null, peace, visit: run.visit } });
  if (door === 'lift') spawns.forEach(([x, y], i) => { g.tiles[y * W + x] = under[i]; }); // mud stays mud
  g.lift = r.lift ?? null;
  if (g.lift) clearCage(g);
  // hulls come in as they left the last room
  for (const t of g.tanks) {
    if (t.k !== 'p') continue;
    const h = run.hull[t.slot], c = statsFor(t.load), was = g.crew;
    if (h) {
      h.down = false;                              // whoever fell is back in the next room, for nothing: a life is lost only when the whole crew is
      const extra = t.armor - Math.min(c.maxArmor, c.armor);
      t.armor = peace ? Math.min(c.maxArmor, h.armor) : Math.min(c.maxArmor, Math.max(h.armor - (relicOf(t, 'candle') ? 1 : 0), c.armor) + Math.max(0, extra));
      t.spare = peace ? h.spare : Math.max(h.spare, c.spare); t.spare = Math.min(MAX_SPARE, t.spare);
      t.skillN = Math.min(c.skills, h.skillN); t.skill = t.skillN < c.skills ? h.skill || c.skillCool : 0;
    }
    if (!peace && run.bare) t.armor = 0;
    t.a = t.ta = LOOK[door];
  }
  g.start = g.tanks.filter((t) => t.k === 'p').map((t) => t.id);
  if (peace && fresh && r.kind !== 'start') { for (const p of players) run.scrap = Math.min(999, run.scrap + statsFor(loads[p.slot]).alms); lay(run, g, r, rng); }
  offers(run, g);
  return g;
}
/** What the walls, crates and doors of a room will be when the crew comes in by a side: for whoever wants to build its picture ahead. Changes nothing. */
export function peek(run, id, from) {
  const fl = floorOf(run), r = fl.rooms[id], st = run.rooms[id]; if (!r) return null; const tiles = r.map.flatMap((q) => [...q]);
  if (st.tiles) st.tiles.forEach((c, i) => { if (!'DC'.includes(tiles[i])) tiles[i] = c; });
  tiles.forEach((c, i) => { if (c === 'D' || c === 'C') { const x = i % W, y = (i - x) / W, s = y === 0 ? 'n' : y === H - 1 ? 's' : x === 0 ? 'w' : 'e'; tiles[i] = r.cracked[s] && r.kind !== 'secret' && s !== from && !(st.broken & 1 << SIDES.indexOf(s)) ? 'C' : 'D'; } });
  return { mission: { id: r.id, name: r.name, chapter: fl.chapter, kind: r.kind, room: r.id, depth: depthOf(run), map: r.map }, tiles };
}
const relicOf = (t, key) => t.relics[IDX[key]] || 0;

/** Older saves may have finds where a lift hangs now: they go to its edge, on open ground. */
function clearCage(g) {
  for (const q of g.things) if ((q.x - g.lift.x) ** 2 + (q.y - g.lift.y) ** 2 < 2.2) {
    const free = []; for (let i = 0; i < W * H; i++) { const x = (i % W) + 0.5, y = Math.floor(i / W) + 0.5; if ('.~i'.includes(g.tiles[i]) && (x - g.lift.x) ** 2 + (y - g.lift.y) ** 2 >= 3.9 && !g.things.some((o) => o !== q && (o.x - x) ** 2 + (o.y - y) ** 2 < 1)) free.push([x, y, (x - q.x) ** 2 + (y - q.y) ** 2]); }
    if (free.length) [q.x, q.y] = free.sort((a, b) => a[2] - b[2])[0];
  }
}
/** Free ground near the middle for n things, apart from each other and from the crew. */
function places(g, n, rng, apart = 6) {
  const m = []; for (let y = 0; y < H; y++) m.push(g.tiles.slice(y * W, y * W + W));
  const p = g.tanks.find((t) => t.k === 'p' && t.alive) ?? g.tanks[0], x0 = Math.floor(p.x), y0 = Math.floor(p.y), { seen } = flood(m, x0, y0), out = [];
  const crew = g.tanks.filter((t) => t.k === 'p');
  const cells = []; for (let i = 0; i < W * H; i++) { const x = i % W, y = (i - x) / W; if (seen[i] && x > 0 && y > 0 && x < W - 1 && y < H - 1 && m[y][x] !== '_') cells.push([x + 0.5, y + 0.5, (x - 11.5) ** 2 + ((y - 7.5) * 1.6) ** 2 + rng() * 2]); }
  if (g.lift) for (let i = cells.length; i--;) if ((cells[i][0] - g.lift.x) ** 2 + (cells[i][1] - g.lift.y) ** 2 < 3.9) cells.splice(i, 1);
  for (const q of g.things) if (q.found) for (let i = cells.length; i--;) if ((cells[i][0] - q.x) ** 2 + (cells[i][1] - q.y) ** 2 < 2) cells.splice(i, 1);
  cells.sort((a, b) => a[2] - b[2]);
  for (const gap of [apart, 2, 0]) for (const c of cells) {
    if (out.length >= n) return out;
    if (out.some((o) => (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 <= Math.max(0.5, gap)) || (gap && crew.some((t) => (t.x - c[0]) ** 2 + (t.y - c[1]) ** 2 < 2.5))) continue;
    out.push(c);
  }
  return out;
}
/** Lays out what a room holds. Which arms and items these are is settled now, by what the crew already carries. */
function lay(run, g, r, rng) {
  const l = r.loot, crew = g.tanks.filter((t) => t.k === 'p'), depth = Math.min(50, run.floor * 10 + r.dist + run.deep * 10), d = dice(rng), goods = [];
  let grp = 0;
  const bad = (kind, i) => (kind === 'r' ? ITEMS[i].bad ?? '' : '');
  for (const s of l.sets) {
    const n = crew.length + s.more, shown = { w: [], p: [], r: [] }; grp++;
    for (let k = 0; k < n; k++) {
      const t = crew[k % crew.length]; let kind = k === 0 && s.arm ? s.arm : 'r', fine = s.fine;
      if (kind === 'r' && run.dryArm >= 4) kind = d.chance(0.5) ? 'w' : 'p';           // it has been a while since anyone saw a gun or an arm
      if (run.dryFine >= 7) fine = Math.max(fine, 2);                                 // or anything epic
      let i = dealOne(kind, rng, t.load, crew.length, depth + run.dryFine * 3, fine, shown[kind]);
      if (i < 0) { kind = 'scrap'; i = 8; } else shown[kind].push(i);
      run.dryArm = kind === 'w' || kind === 'p' ? 0 : run.dryArm + 1;
      const q = kind === 'scrap' ? 0 : grade(kind, i, t.load, true);
      run.dryFine = q >= 2 ? 0 : run.dryFine + 1;
      goods.push([kind, i, s.price ? { price: kind === 'scrap' ? 0 : PRICE[q], bad: bad(kind, i) } : { bad: bad(kind, i), grp, lim: crew.length }]);
    }
  }
  for (const [kind, n, price] of l.wares ?? []) goods.push([kind, n, { price }]);
  for (const k of l.deals) {
    const q = DEALS[k], t = d.pick(crew); let [kind, i] = q.give;
    if (kind === 'r' || kind === 'w') { i = dealOne(kind, rng, t.load, crew.length, depth, i, kind === 'w' ? [] : goods.filter((o) => o[0] === 'r').map((o) => o[1])); if (i < 0) continue; }
    goods.push([kind, i, { deal: k, bad: q.bad, grp: 1, lim: 1 }]);
  }
  for (const [kind, n] of l.drops) goods.push([kind, n, {}]);
  let left = l.scrap; while (left > 0) { const n = Math.min(left, 3 + d.n(3)); goods.push(['scrap', n, {}]); left -= n; }
  const spots = places(g, goods.length, rng);
  goods.forEach(([kind, i, more], k) => { const [x, y] = spots[k] ?? [12, 8]; dropThing(g, kind, i, x, y, more); });
}
/** Bargains nobody could honour right now are switched off. */
function offers(run, g) {
  for (const q of g.things) if (q.deal) q.off = !g.tanks.some((t) => t.k === 'p' && t.alive && DEALS[q.deal].can(run, t.load));
}

/** To be called after every step(). Pays out cleared rooms, settles bargains, opens the shaft. Returns true when the run changed (time to send packDelve). */
export function tick(run, g, dt = 1 / 60) {
  let news = false; const fl = floorOf(run), r = fl.rooms[run.at], st = run.rooms[run.at];
  run.time += dt;
  if (g.broken?.length) { for (const s of g.broken.splice(0)) { st.broken |= 1 << SIDES.indexOf(s); const o = run.rooms[r.doors[s]]; if (o) o.broken |= 1 << SIDES.indexOf(OPPOSITE[s]); } news = true; }
  if (g.unlocked?.length) { for (const s of g.unlocked.splice(0)) st.open |= 1 << SIDES.indexOf(s); news = true; }
  if (g.over === 'win' && !st.cleared) {
    st.cleared = true; news = true;
    const rng = mulberry(mix(run.seed, depthOf(run), r.id, 77)), crew = g.tanks.filter((t) => t.k === 'p');
    for (const t of crew) { run.scrap = Math.min(999, run.scrap + statsFor(t.load).alms); run.kills += t.kills; }
    if (r.kind !== 'boss') run.debt = 0;
    run.bare = Math.max(0, run.bare - 1);
    if (r.kind === 'boss') {
      const [c] = places(g, 1, rng); st.shaft = g.shaft = { x: c[0], y: c[1] };
      if (run.floor === FLOORS - 1) run.won = true;
      run.curse = 0;
    }
    run.owed = 1;
    lay(run, g, r, rng);
    if (g.shaft) for (const q of g.things) if ((q.x - g.shaft.x) ** 2 + (q.y - g.shaft.y) ** 2 < 2) { q.x = Math.min(W - 1.5, q.x + 1.5); }
  }
  if (g.spent.length) { const l = hidden(run, run.at); for (const i of g.spent.splice(0)) st.spent |= 1 << l.findIndex((q) => q.i === i); news = true; }
  if (g.taken.length) {
    news = true;
    for (const q of g.taken.splice(0)) if (q.deal) {
      const t = g.tanks.find((o) => o.k === 'p' && o.slot === q.slot), l = t.load;
      DEALS[q.deal].pay(run, l, mulberry(mix(run.seed, run.visit, q.deal)), q.kind === 'r' ? q.i : -1);
      recut(g, t);
    }
  }
  if (st.cleared) { st.things = g.things; st.got = g.got; st.tiles = g.tiles; } // so that a pack made now knows what lies here
  else if (news) st.things = finds(g);
  offers(run, g);
  return news;
}
/** Of a fight that is not won, only what came out of crates outlasts it: the scrap of the fallen would pay twice, as they rise again. */
const finds = (g) => g.things.filter((q) => q.found || q.kind === 'w' || q.kind === 'p').map((q) => ({ ...q, lock: undefined }));
/** The tank after its loadout lost something. */
function recut(g, t) {
  const l = cleanLoadout(t.load), keep = t.p.map((i, n) => [i, t.wait[n]]);
  Object.assign(t, { p: l.p, pg: l.pg, relics: l.r });
  const st = statsFor(l); t.pairs = st.pairs; t.pas = l.p.map(() => 0); t.wait = l.p.map((i, n) => keep.find((k) => k[0] === i)?.[1] ?? st.waits[n]);
  t.armor = Math.min(t.armor, st.maxArmor); t.skillN = Math.min(t.skillN, st.skills);
}

/**
 * After every won fight each of the crew chooses one of three, as between the missions of the campaign: run.owed = 1 until dealt() is called. Returns { kind, offers by slot }:
 * the third fight of ten brings guns, the sixth passive arms, the others items. The same cards again if asked again, so that a reload deals no better ones.
 */
export function cards(run, slots) {
  const n = run.fights % 10, kind = n === 3 ? 'w' : n === 6 ? 'p' : 'r', offers = {}, r = floorOf(run).rooms[run.at], depth = Math.min(50, run.floor * 10 + r.dist + run.deep * 10);
  for (const s of slots) if (run.loads[s]) { const o = offerBelow(kind, mulberry(mix(run.seed, run.fights, s, 55)), run.loads[s], slots.length, depth); if (o.length) offers[s] = o; }
  return { kind, offers };
}
/** The cards are in the loadouts: the tanks get what these now hold. */
export function dealt(run, g) {
  run.owed = 0;
  for (const t of g.tanks) if (t.k === 'p' && run.loads[t.slot]) { const w = t.w; equip(g, t, run.loads[t.slot]); if (t.w !== w) freshGun(g, t); }
}

/** Keeps a room as it is: ground, things, open walls, and the hulls as they drive out. */
export function leaveRoom(run, g) {
  const st = run.rooms[run.at];
  st.tiles = [...g.tiles]; st.things = g.things.map((q) => ({ ...q, hold: 0, lock: undefined })); st.got = g.got;
  noteHulls(run, g);
}
/** The hulls as they are now: on leaving, and before a run is saved in a quiet room. */
export function noteHulls(run, g) {
  for (const t of g.tanks) if (t.k === 'p') run.hull[t.slot] = { armor: t.armor, spare: t.spare, skill: t.skill, skillN: t.skillN, down: !t.alive };
}
/** Through g.exit: the next room, or down the shaft to the next floor. */
export function pass(run, g, players) {
  const door = g.exit?.door, to = floorOf(run).rooms[run.at].doors[door];
  leaveRoom(run, g);
  if (to >= 0) { run.rooms[run.at].broken |= 1 << SIDES.indexOf(door); run.rooms[to].broken |= 1 << SIDES.indexOf(OPPOSITE[door]); } // out of a hidden room through the thin wall: it stays open on both sides
  if (door === 'down') { nextFloor(run); return roomGame(run, run.at, '', players); }
  return roomGame(run, to ?? run.at, OPPOSITE[door] ?? run.from, players);
}
/** 'lost' when nobody drives any more, also when the last foe and the last hull went together. */
export const fate = (run, g) => (g.tanks.some((t) => t.k === 'p' && t.alive) ? null : 'lost');
/** A lost fight costs one life and begins again (a room already cleared stays cleared). Returns null when that was the last one: run.over = 'lost'. */
export function retry(run, g, players) {
  run.lives--;
  if (run.lives <= 0) { run.lives = 0; run.over = 'lost'; return null; }
  if (run.rooms[run.at].cleared) leaveRoom(run, g); else run.rooms[run.at].things = finds(g);
  for (const h of Object.values(run.hull)) h.down = false;
  return roomGame(run, run.at, run.from, players);
}

// ---------- for the screen ----------
/** What a thing on the floor is, for its card. q from g.things or a snapshot; t = the viewer's tank (prices and grades are theirs); got as in g.got. */
export function thingInfo(q, t, bank, got) {
  const deal = DEALS[q.deal] ?? null, list = { w: GUNS, p: PASSIVES, r: ITEMS }[q.kind], e = list?.[q.i];
  const plain = { armor: ['Armour plate', '+1 armour.'], spare: ['Spare shells', `+${q.i} spare shells.`], scrap: ['Spare parts', `${q.i} spare parts.`], key: ['Key', 'Opens one locked door.'], life: ['Reserve tank', '+1 tank for the crew.'] }[q.kind];
  const load = t && { w: t.w, wg: t.wg, p: t.p, pg: t.pg, r: t.relics }, n = q.n || 1, own = e ? copiesOf(q.kind, q.i, load) : 0, g = e ? grade(q.kind, q.i, load, n) : -1, cost = e && q.kind === 'r' ? badFor(q.i, own + 1) : '';
  return {
    name: e?.name ?? plain[0], text: e ? textFor(q.kind, q.i, own, true, n) : plain[1], rarity: g, css: g < 0 ? '#d8d2c2' : RARITY[g].css, itemBad: cost, deal: deal && { text: deal.text, bad: deal.bad }, bad: deal?.bad ?? cost,
    price: priceFor(q, t), can: !!(t && bank && canTake(q, t, bank, got)), served: !!(q.grp && t && got?.[q.grp]?.includes(t.slot)),
    swaps: !t ? '' : q.kind === 'w' ? (q.i === t.w ? '' : GUNS[t.w].name) : q.kind === 'p' && !t.p.includes(q.i) && t.p.length >= statsFor(load).slots ? PASSIVES[t.p[0]].name : '',
  };
}
/**
 * The map screen as player `slot` may see it: { floor, deep, biome, lives, scrap, keys, at, rooms: [{ id, gx, gy, kind ('unknown' if not known), name, state 'here'|'cleared'|'seen'|'near'|'shown',
 * doors: { n..: 'open'|'locked' }, left (things still there), known, lift (see liftOf) }] }. Hidden rooms and cracked walls are missing until the wall is down.
 */
export function view(run, slot = 0) {
  const fl = floorOf(run), st = statsFor(run.loads[slot] ?? newLoadout()), rooms = [];
  const isOpen = (r, s) => r.doors[s] >= 0 && (!r.cracked[s] || (run.rooms[r.id].broken >> SIDES.indexOf(s)) & 1);
  const near = new Set(); for (const r of fl.rooms) if (run.rooms[r.id].seen) for (const s of SIDES) if (isOpen(r, s)) near.add(r.doors[s]);
  for (const r of fl.rooms) {
    const q = run.rooms[r.id], beside = near.has(r.id);
    if (!q.seen && !beside && !st.showMap) continue;
    if (r.kind === 'secret' && !q.seen && !beside) continue;            // no item gives a hidden room away, only the hole in its wall does
    const known = q.seen || st.showMap || (beside && st.showNear), doors = {};
    for (const s of SIDES) {
      if (r.doors[s] < 0) continue;
      if (!isOpen(r, s)) continue;
      if (q.seen || st.showMap || run.rooms[r.doors[s]].seen) doors[s] = (r.locked[s] && !((q.open >> SIDES.indexOf(s)) & 1)) || (r.kind === 'vault' && !q.seen) ? 'locked' : 'open';
    }
    rooms.push({ id: r.id, gx: r.gx, gy: r.gy, kind: known ? r.kind : 'unknown', name: q.seen ? r.name : '', known, state: r.id === run.at ? 'here' : q.cleared ? 'cleared' : q.seen ? 'seen' : beside ? 'near' : 'shown', doors, left: q.things?.length ?? 0, lift: q.seen || st.showMap ? liftOf(run, r.id) : 0 });
  }
  return { floor: run.floor, deep: run.deep, biome: fl.biome, chapter: fl.chapter, lives: run.lives, scrap: run.scrap, keys: run.keys, at: run.at, curse: !!run.curse, debt: run.debt, bare: run.bare, won: run.won, over: run.over, rooms };
}

// ---------- the run as text: for guests and for a saved run ----------
const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', TK = ['w', 'p', 'r', 'armor', 'spare', 'scrap', 'key', 'life'], KEPT = 36, FITS = 500;
const sum = (t) => { let a = 7; for (let i = 0; i < t.length; i++) a = (a * 31 + t.charCodeAt(i)) % 4093; return a; };
/** The crates a room was built with, as cell numbers. */
const cratesOf = (r) => r.map.flatMap((q, y) => [...q].flatMap((c, x) => (c === 'x' ? [y * W + x] : [])));
/**
 * At most 500 characters for guests, who see the ground in the snapshots; of a crowded floor the plainest things are left out. whole = true, for a saved run, adds which crates are broken (at most 960).
 * Versions 1 and 2 (guest, saved) are from before the guns had grades: 12 guns, 2 arms, 44 items. They are still read.
 */
export function packDelve(run, whole = false) {
  let s = ''; const put = (v, n) => { v = Math.max(0, Math.min(64 ** n - 1, Math.floor(v) || 0)); let q = ''; for (; n > 0; n--) { q = B64[v % 64] + q; v = Math.floor(v / 64); } s += q; };
  put(whole ? 4 : 3, 1); put(run.seed, 6); put(run.crew, 1); put(run.deep, 1); put(run.floor, 1); put(run.lives, 1); put(run.scrap, 2); put(run.keys, 1);
  put((run.freeUsed & 1) + ((run.freeUsed >> 1) & 1) * 16 + (run.curse ? 2 : 0) + (run.won ? 4 : 0) + (run.over ? 8 : 0) + (run.owed ? 32 : 0), 1); put(run.debt, 1); put(run.bare, 1); put(run.at, 1); put(FROMS.indexOf(run.from), 1);
  put(run.visit % 4096, 2); put(run.fights, 2); put(run.dryArm, 1); put(run.dryFine, 1); put(run.time, 3); put(run.kills, 2);
  const slots = [0, 1, 2, 3].filter((i) => run.loads[i]); put(slots.reduce((a, i) => a + 2 ** i, 0), 1);
  for (const i of slots) {
    const l = cleanLoadout(run.loads[i]), h = run.hull[i], st = statsFor(l); // the hull was noted at the last door, the loadout may have changed since
    put(l.cls * 16 + l.wg, 1); put(l.w, 1); for (let k = 0; k < ARMS_MOST; k++) put(l.p[k] === undefined ? 0 : (l.p[k] + 1) * 4 + l.pg[k], 1);
    for (let k = 0; k < ITEMS.length; k += 3) put(l.r[k] + (l.r[k + 1] | 0) * 4 + (l.r[k + 2] | 0) * 16, 1);
    put((l.s?.includes(IDX.saint) ? 1 : 0) + (l.s?.includes(IDX.lantern) ? 2 : 0) + (h ? 4 : 0) + (h?.down ? 8 : 0), 1); put((l.k ?? []).reduce((a, k) => a + 2 ** k, 0), 4);
    put(Math.min(st.maxArmor, h?.armor ?? 0) * 8 + (h?.spare ?? 0), 1); put(Math.min(st.skills, h?.skillN ?? 0) * 8 + Math.min(7, Math.ceil((h?.skill ?? 0) / 3)), 1);
  }
  put(run.rooms.length, 1);
  for (const q of run.rooms) { put((q.seen ? 1 : 0) + (q.cleared ? 2 : 0) + (q.things ? 4 : 0) + (q.fought ? 8 : 0) + (q.spent & 3) * 16, 1); put(q.broken * 16 + q.open, 2); put(q.shaft ? 1 + Math.floor(q.shaft.y) * W + Math.floor(q.shaft.x) : 0, 2); }
  const things = run.rooms.flatMap((q, i) => (q.things ?? []).map((t) => [i, t])).sort((a, b) => (loot(b[1]) - loot(a[1])) || a[0] - b[0]).slice(0, whole ? KEPT : Math.max(0, Math.min(KEPT, Math.floor((FITS - 22 - s.length) / 7)))); // 7 characters each; 22 for the counts, the shares and the sum
  put(things.length, 1);
  for (const [i, t] of things) { put(i * 8 + TK.indexOf(t.kind), 2); put(thingCode(t), 1); put(Math.floor(t.y) * W + Math.floor(t.x), 2); put(t.price, 1); put((t.grp || 0) * 8 + (t.deal || 0), 1); }
  // who has had their share of a set that still lies there
  const had = run.rooms.flatMap((q, i) => Object.entries(q.got ?? {}).filter(([k, l]) => l.length && things.some(([j, t]) => j === i && t.grp === +k)).map(([k, l]) => [i, +k, l])).slice(0, 6);
  put(had.length, 1); for (const [i, k, l] of had) { put(i, 1); put(Math.min(3, k) * 16 + l.reduce((a, n) => a | (1 << n), 0), 1); }
  if (whole) floorOf(run).rooms.forEach((r, i) => { const l = cratesOf(r), t = run.rooms[i].tiles; for (let k = 0; k < l.length; k += 6) put(l.slice(k, k + 6).reduce((a, c, n) => a + (t && t[c] !== 'x' ? 2 ** n : 0), 0), 1); });
  return s + B64[Math.floor(sum(s) / 64)] + B64[sum(s) % 64];
}
const loot = (t) => ('wpr'.includes(t.kind) ? 1 : 0);
/** Back to a run, or null for anything that is not one. */
export function unpackDelve(text) {
  if (typeof text !== 'string' || text.length > 960 || text.length < 30) return null;
  const s = text.slice(0, -2); let at = 0, bad = B64[Math.floor(sum(s) / 64)] + B64[sum(s) % 64] !== text.slice(-2);
  const get = (n) => { let v = 0; for (; n > 0; n--) { const d = at < s.length ? B64.indexOf(s[at++]) : -1; if (d < 0) { bad = true; return 0; } v = v * 64 + d; } return v; };
  const ver = get(1), old = ver < 3; if (bad || ver < 1 || ver > 4 || (ver % 2 && text.length > 640)) return null;
  const seed = get(6); if (seed > 0xffffffff) return null;
  const crew = get(1), run = { ...newRun(0, 1), seed, crew, deep: get(1), floor: get(1), lives: get(1), scrap: get(2), keys: get(1), loads: {}, hull: {}, rooms: [] }, f = get(1);
  if (bad || crew < 1 || crew > 4 || run.floor >= FLOORS || run.lives > 9 || run.scrap > 999 || run.keys > 9) return null;
  Object.assign(run, { freeUsed: (f & 1) + ((f >> 4) & 1) * 2, curse: (f >> 1) & 1, won: !!(f & 4), over: f & 8 ? 'lost' : null, owed: (f >> 5) & 1, debt: get(1), bare: get(1), at: get(1), from: FROMS[get(1)] ?? '', visit: get(2), fights: get(2), dryArm: get(1), dryFine: get(1), time: get(3), kills: get(2) });
  if (run.debt > 9 || run.bare > 3) return null;
  const mask = get(1);
  for (let i = 0; i < 4; i++) {
    if (!(mask >> i & 1)) continue;
    const hull = get(1), l = { cls: hull >> 4, w: old ? hull & 15 : get(1), wg: old ? 1 : hull & 15, p: [], pg: [], r: [] };
    for (let k = 0; k < (old ? 3 : ARMS_MOST); k++) { const c = get(1); if (c >> 2) { l.p.push((c >> 2) - 1); l.pg.push(c & 3); } }
    for (let k = 0; k < (old ? 44 : ITEMS.length); k += 3) { const c = get(1); l.r.push(c & 3, (c >> 2) & 3, c >> 4); }
    if (old) l.r.length = 44;
    const a = get(1), k = get(old ? 3 : 4), b = get(1), c = get(1);
    l.s = [...(a & 1 ? [IDX.saint] : []), ...(a & 2 ? [IDX.lantern] : [])]; l.k = PAIRS.map((_, n) => n).filter((n) => Math.floor(k / 2 ** n) % 2);
    run.loads[i] = cleanLoadout(l); const st = statsFor(run.loads[i]);
    if (a & 4) run.hull[i] = { armor: Math.min(st.maxArmor, b >> 3), spare: Math.min(MAX_SPARE, b & 7), skillN: Math.min(st.skills, c >> 3), skill: (c & 7) * 3, down: !!(a & 8) };
  }
  if (bad) return null;
  const fl = floorOf(run), n = get(1);
  if (n !== fl.rooms.length || run.at >= n) return null;
  for (let i = 0; i < n; i++) {
    const a = get(1), b = get(2), c = get(2), q = { ...blank(), seen: !!(a & 1), cleared: !!(a & 2), things: a & 4 ? [] : null, broken: (b >> 4) & 15, open: b & 15, spent: (a >> 4) & 3 };
    if (a & 8) q.fought = true;
    if (c && c <= W * H) q.shaft = { x: ((c - 1) % W) + 0.5, y: Math.floor((c - 1) / W) + 0.5 };
    run.rooms.push(q);
  }
  for (let k = Math.min(KEPT, get(1)); k > 0; k--) {
    const a = get(2), code = get(1), c = get(2), price = get(1), e = get(1), q = run.rooms[a >> 3], kind = TK[a & 7], list = { w: GUNS, p: PASSIVES, r: ITEMS }[kind], { i, n: copies } = old ? { i: code } : readThing(kind, code);
    if (bad || !q?.things || q.things.length >= 24 || (list && !list[i]) || c >= W * H) return null;
    const deal = e & 7;
    q.things.push({ id: q.things.length, kind, i, ...(copies && { n: copies }), x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5, price, bad: DEALS[deal]?.bad ?? list?.[i].bad ?? '', hold: 0, ...(deal && { deal }), ...(e >> 3 && { grp: e >> 3, lim: deal ? 1 : crew }) });
  }
  for (let k = Math.min(6, get(1)); k > 0; k--) { const i = get(1), c = get(1), q = run.rooms[i]; if (!q) return null; q.got[c >> 4] = [0, 1, 2, 3].filter((n) => (c >> n) & 1); }
  if (ver % 2 === 0) fl.rooms.forEach((r, i) => {
    const l = cratesOf(r), gone = []; for (let k = 0; k < l.length; k += 6) { const c = get(1); l.slice(k, k + 6).forEach((cell, n) => { if ((c >> n) & 1) gone.push(cell); }); }
    if (gone.length) { const t = run.rooms[i].tiles = [...r.map.join('')]; for (const c of gone) t[c] = '.'; }
  });
  return bad || at !== s.length ? null : run;
}
export { step };

/** What the map draws inside a room the crew has seen: { tiles: a string of W * H, things: [[x, y, kind]] }. A cracked wall looks like any other, and a crate says nothing of what it holds. */
export function ground(run, id) {
  const q = run.rooms[id], m = floorOf(run).rooms[id].map.flatMap((l) => [...l]);
  return { tiles: m.map((c, i) => (c === 'C' ? '#' : c === 'D' ? '.' : q.tiles && !'DC'.includes(q.tiles[i]) ? q.tiles[i] : c)).join(''), things: (q.things ?? []).map((t) => [Math.round(t.x), Math.round(t.y), t.kind]) };
}
