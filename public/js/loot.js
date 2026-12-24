// What is hidden in crates. Pure rules, no DOM. Which crates and what kind of thing is a function of the map and a seed alone, so host, guests, restarts
// and saved runs agree without a word on the wire; only what falls out travels, as a thing on the floor. Which gun or item it is, the host settles when the
// crate breaks (dice of its own, by what the crew carries).
import { mulberry, dealOne, offer } from './rogue.js';

const W = 24, H = 16;
const ONE_IN = { below: 9, campaign: 8 };         // crates for each one that holds something
export const MOST = 2;                            // in one room or mission; a room has two bits in packDelve
const ODDS = {                                    // in campaign missions there is nothing to buy or unlock, and plates and shells last only as long as the mission
  below: [['scrap', 57], ['spare', 17], ['armor', 13], ['key', 5], ['r', 4], ['p', 2], ['w', 2]],
  campaign: [['spare', 25], ['armor', 25], ['r', 28], ['p', 11], ['w', 11]],
};
const SALT = 167;                                 // picked so that the few crates of the campaign spread their finds over it
const LUCK = 0.12;                                // share of a plain find that turns into a rare one per floor

/** Crates a tank could reach once every crate is gone: in the largest stretch of open ground. */
function within(map) {
  const cell = (x, y) => map[y]?.[x] ?? '.', shut = (x, y) => x < 0 || y < 0 || x >= W || y >= H || '#HWoC'.includes(cell(x, y)), of = new Int16Array(W * H).fill(-1); let best = [];
  for (let s = 0; s < W * H; s++) {
    if (of[s] >= 0 || shut(s % W, Math.floor(s / W))) continue;
    const l = [s]; of[s] = s;
    for (const i of l) { const x = i % W, y = (i - x) / W; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const j = v * W + u; if (!shut(u, v) && of[j] < 0) { of[j] = s; l.push(j); } } }
    if (l.length > best.length) best = l;
  }
  return best.filter((i) => cell(i % W, Math.floor(i / W)) === 'x').sort((a, b) => a - b);
}
/** The crates of a map that hold something: [{ i: cell, kind, n: how much, seed }], at most MOST, always in the same order. floor = 0..4 and on, null for a campaign mission. */
export function lootOf(map, seed, floor = null) {
  const cells = within(map), rng = mulberry(seed), way = floor === null ? 'campaign' : 'below', out = [];
  for (let left = Math.min(MOST, Math.floor(cells.length / ONE_IN[way] + rng())); left > 0; left--) {
    const i = cells.splice(Math.floor(rng() * cells.length), 1)[0], odds = ODDS[way].map(([k, n]) => [k, n * ('rpw'.includes(k) && floor ? 1 + LUCK * floor : 1)]);
    let u = rng() * odds.reduce((a, [, n]) => a + n, 0), kind = odds[0][0]; for (const [k, n] of odds) { kind = k; if ((u -= n) < 0) break; }
    out.push({ i, kind, n: kind === 'scrap' ? 2 + Math.floor(rng() * 3) : kind === 'spare' ? 2 : 1, seed: Math.floor(rng() * 2 ** 32) });
  }
  return out;
}
const plans = new Map();
/** The same for a campaign mission: fixed for good, so that nobody gains by starting it again. */
export function lootIn(mission) { let l = plans.get(mission.id); if (!l) plans.set(mission.id, l = lootOf(mission.map, Math.imul(mission.id, 0x9e3779b1) ^ SALT)); return l; }
/** [kind, index or amount] of what falls out. load = whose needs count, depth = 1..50. */
export function reveal(l, load, crew, depth, below) {
  if (!'wpr'.includes(l.kind)) return [l.kind, l.n];
  const rng = mulberry(l.seed), i = below ? dealOne(l.kind, rng, load, crew, depth, 0, l.kind === 'w' ? [load.w] : []) : offer(l.kind, rng, load, crew, depth)[l.kind === 'w' ? 1 : 0] ?? -1;
  return i < 0 ? ['armor', 1] : [l.kind, i];
}
