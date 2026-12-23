// The run between missions: loadouts, what they add up to, and which cards are dealt when. Pure JS, no DOM.
// A loadout is { cls, w, p, pg, r }: hull (CLASSES), gun (GUNS), passive arms carried (oldest first) and the copies of each, copies of every item
// (ITEMS order). The sim adds two short lists where needed: s = items spent for good this run, k = pairs already announced.
import { BLAST_R, CLASSES, WEAPONS, FOES, MAX_ARMOR, MAX_COPIES } from './const.js';
import { GUNS, PASSIVES, ITEMS, PAIRS, RARITY, CREWS } from './items.js';

export const CHOICE_S = 15;               // co-op: time to choose, then the default is taken
export const QUICK_PICKS = 3;             // items chosen by hand when a run starts deep down; the rest are dealt
export const MISSIONS_N = 50;
export const NO_RELICS = Object.freeze(ITEMS.map(() => 0));
const NONE = Object.freeze([]);
const index = (list) => Object.fromEntries(list.map((q, i) => [q.key, i]));
export const IDX = index(ITEMS);          // key -> place in ITEMS
const GUN = index(GUNS), PAS = index(PASSIVES);
const WAITS = { rattle: 7, flail: 6, crow: 5, bellows: 10, lamp: 0, dripper: 7, mirror: 10, stitcher: 12 };
const SOONER = 0.75;                      // each further copy of a passive takes this much of the wait
const LAMP_R = 6, LAMP_MORE = 1.5;        // the lamp has no wait: copies widen its light

export const newLoadout = (cls = 0) => ({ cls: CLASSES[cls] ? cls : 0, w: 0, p: [], pg: [], r: [...NO_RELICS] });
const slotsOf = (r) => (r[IDX.chainbox] ? 3 : 2);
/** Accepts anything (storage, network) and returns a legal loadout. */
export function cleanLoadout(v) {
  const small = (n, max) => (Number.isInteger(n) ? Math.max(0, Math.min(max, n)) : 0), list = (q) => (Array.isArray(q) ? q : NONE);
  const legal = (q, n) => [...new Set(list(q).slice(0, 64).filter((i) => Number.isInteger(i) && i >= 0 && i < n))];
  const r = ITEMS.map((q, i) => small(list(v?.r)[i], q.max)), copies = new Map(list(v?.p).slice(0, 8).map((i, n) => [i, Math.max(1, small(list(v?.pg)[n], MAX_COPIES))]));
  const p = legal(v?.p, PASSIVES.length).filter((i) => copies.has(i)).slice(0, slotsOf(r)), out = { cls: small(v?.cls, CLASSES.length - 1), w: small(v?.w, GUNS.length - 1), p, pg: p.map((i) => copies.get(i)), r };
  const s = legal(v?.s, ITEMS.length), k = legal(v?.k, PAIRS.length);
  if (s.length) out.s = s;
  if (k.length) out.k = k;
  return out;
}
const itemsOf = (t) => t.relics ?? t.r ?? NO_RELICS;
/** How many of an item (by key) a tank or loadout carries. */
export const relic = (t, key) => itemsOf(t)[IDX[key]] || 0;

/** Rarity step 0..3 of so many copies. */
const step = (rarity, copies) => Math.min(3, rarity + Math.max(1, copies) - 1);
const LISTS = { w: GUNS, p: PASSIVES, r: ITEMS };
const copiesOf = (kind, id, load) => (kind === 'r' ? load?.r?.[id] || 0 : kind === 'p' ? load?.pg?.[load.p.indexOf(id)] || 0 : 0);
/**
 * grade(item, copies), or grade(kind, id, load): what is carried now (one that is not carried counts as one copy).
 * With `taking` true it is the grade the card would have once taken.
 */
export function grade(kind, id, load, taking = false) {
  if (typeof kind === 'object') return step(kind.rarity, id ?? 1);
  return step(LISTS[kind]?.[id]?.rarity ?? 0, copiesOf(kind, id, load) + (taking ? 1 : 0));
}

const has = (t, key) => (key in IDX ? itemsOf(t)[IDX[key]] > 0 : key in GUN ? (t.w | 0) === GUN[key] : (t.p ?? NONE).slice(0, slotsOf(itemsOf(t))).includes(PAS[key]));
/** Indices of the PAIRS this loadout or tank has both halves of. */
export const pairsOf = (t) => PAIRS.map((_, i) => i).filter((i) => has(t, PAIRS[i].a) && has(t, PAIRS[i].b));

/** Everything a hull, its gun, its arms and its items add up to. The one place that knows; foes get their FOES entry. */
export function statsOf(t) {
  if (t.k !== undefined && t.k !== 'p') return FOES[t.k];
  const cls = t.cls | 0, w = t.w | 0, r = t.relics ?? NO_RELICS, p = t.p ?? NONE, pg = t.pg ?? NONE;
  if (t.statR === r && t.statP === p && t.statG === pg && t.statC === cls && t.statW === w) return t.stat;
  const c = CLASSES[cls] ?? CLASSES[0], g = WEAPONS[w] ?? WEAPONS[0], n = (key) => r[IDX[key]] || 0;
  const pairs = pairsOf({ w, p, relics: r }), pair = {};
  for (const i of pairs) pair[PAIRS[i].key] = true;
  const wide = c.blast * (1 + 0.12 * n('wide')), slots = slotsOf(r), arms = p.slice(0, slots), maxArmor = n('racer') ? 0 : MAX_ARMOR;
  const copies = (key) => (arms.includes(PAS[key]) ? pg[arms.indexOf(PAS[key])] || 1 : 0);
  const s = {
    // hull
    speed: c.speed * (1 + 0.06 * n('grease')) * (n('racer') ? 1.25 : 1) * (n('plate') && !pair.funeral ? 0.84 : 1) * (n('fever') ? 1.1 : 1), turn: c.turn,
    grip: 0.5 ** n('spurs'), slew: n('chainbox') ? 5 : 0,            // slew: rad/s of a turret that lags, 0 = at once
    armor: Math.min(maxArmor, Math.max(0, c.armor + n('plate') - n('candle'))), maxArmor, remote: !!c.remote,
    // gun
    shells: Math.max(2, c.shells + g.shells + n('casket') + 2 * n('glut') + 2 * n('pact')), mines: c.mines + n('satchel'),
    cooldown: Math.max(0.05, c.cooldown * g.cool * (1 - 0.07 * n('gears')) * (n('glut') ? 1.2 : 1) * (n('hair') ? 0.75 : 1) * (n('pact') ? 0.85 : 1)), bare: n('candle') ? 1.35 : 1,       // bare: reload pace without armour
    shellSpeed: c.shellSpeed * g.speed * (1 + 0.08 * n('draught')) * (n('fever') ? 1.3 : 1) * (n('lead') ? 0.85 : 1),
    bounces: g.bounces + n('echo') + n('pact'), pellets: g.pellets ?? 1, spread: g.spread ?? 0, side: g.side ?? 0, stray: n('hair') ? 0.06 : 0, life: 0,
    blastR: BLAST_R * wide, burst: g.burst ? g.burst * wide : 0, tallyR: n('tally') ? 1.05 * wide : 0,
    pierce: g.burst ? 0 : n('ram'), casing: n('casing'), pull: n('pull'), pullR: pair.undertow ? 6 : 3, spare: 2 * n('spare'),
    dmg: g.dmg ?? 1, heavy: n('lead'), through: !!g.through, hook: !!g.hook, split: g.split ?? 0, seek: g.seek ?? 0, home: n('fever') ? 0.6 : 0,
    flame: g.flame ? g.flame * (pair.wildfire ? 1.35 : 1) : 0, arc: g.arc ?? 0, lob: g.lob ? g.lob * wide : 0, crates: pair.quarry ? 1 : 0,
    // ability and arms
    skillCool: CREWS[cls in CREWS ? cls : 0].cool * (1 - 0.15 * n('psalter')), skills: 1 + n('engine'),
    slots, waits: arms.map((i, k) => WAITS[PASSIVES[i].key] * SOONER ** ((pg[k] || 1) - 1)), lampR: copies('lamp') ? LAMP_R + LAMP_MORE * (copies('lamp') - 1) : 0,
    pairs, pair,
    // exploration, for the mode to come. scrap and prices multiply, alms is added per room
    scrapMul: n('tithe') ? 2 : 1, priceMul: n('tithe') ? 1.25 : 1, alms: n('alms'), showMap: !!n('blind'), showSecrets: !!n('blind'), showNear: !!(n('map') || n('blind')), noAim: !!n('blind'),
    freeDoors: n('key'), canary: !!n('canary'), notice: n('shroud'), pickupR: n('magnet') ? 5 : 0, mend: n('root') ? 0.35 : 0, revive: !!n('lantern'),
  };
  s.life = s.flame ? s.flame / s.shellSpeed : g.life ?? 0; // so that shellSpeed * life is the reach of every short gun
  t.statR = r; t.statP = p; t.statG = pg; t.statC = cls; t.statW = w; t.stat = s;
  return s;
}
export const statsFor = (load) => statsOf({ cls: load.cls, w: load.w, p: load.p, pg: load.pg, relics: load.r });
/** The shells of one shot: angle off the barrel and sideways shift of each. */
export const fanOf = (st) => Array.from({ length: st.pellets }, (_, i) => (st.side ? { da: 0, side: (i % 2 ? 1 : -1) * st.side } : { da: i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * st.spread : 0, side: 0 }));

// ---------- the deal ----------
export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const isBoss = (m) => m > 0 && m % 10 === 0;
/** What the crew chooses after winning mission m: 'w' a gun (3, 13, ...), 'p' a passive arm (6, 16, ...), 'r' an item (every other mission). */
export function roundsAfter(m, last = MISSIONS_N) {
  if (m >= last || m < 1) return [];
  return [...(m % 10 === 3 ? ['w'] : []), ...(m % 10 === 6 ? ['p'] : []), ...(m % 2 === 0 ? ['r'] : [])];
}
export function relicsBefore(m) { let n = 0; for (let i = 1; i < m; i++) n += roundsAfter(i).filter((k) => k === 'r').length; return n; }

/** Would this do anything for this loadout? */
function useful(kind, i, load, crew, deep = false) {
  if (kind === 'w') return i !== load.w;
  if (kind === 'p') return copiesOf('p', i, load) < MAX_COPIES && !(PASSIVES[i].key === 'stitcher' && load.r[IDX.racer]);
  const q = ITEMS[i], g = WEAPONS[load.w] ?? WEAPONS[0], st = g.flame || g.lob, bounces = g.bounces + load.r[IDX.echo];
  if (load.r[i] >= q.max || (q.pool === 'deep' && !deep) || (q.team && crew < 2) || load.s?.includes(i)) return false;
  switch (q.key) {
    case 'ram': return !g.burst && !st;
    case 'echo': case 'casing': case 'hair': return !st;
    case 'penny': return bounces > 0;
    case 'draught': case 'tally': return !g.flame;
    case 'plate': case 'door': case 'rivets': case 'root': return !load.r[IDX.racer];
    default: return true;
  }
}
/** Draws n different cards: first a grade by its weight, then any card of that grade. Deeper down the better grades weigh more. */
function deal(kind, rng, load, crew, depth, n, { deep = false, fine: least = isBoss(depth) ? 2 : 0, not = NONE } = {}) {
  const d = Math.max(0, Math.min(1, depth / MISSIONS_N)), lift = [1 - 0.6 * d, 1, 1 + 2 * d, 1 + 3 * d];
  let pool = LISTS[kind].map((_, i) => i).filter((i) => useful(kind, i, load, crew, deep) && !not.includes(i)); const out = [], g = (i) => grade(kind, i, load, true);
  while (pool.length && out.length < n) {
    const fine = least ? pool.filter((i) => g(i) >= least) : pool, from = fine.length ? fine : pool.filter((i) => g(i) === Math.max(...pool.map(g)));
    const steps = [...new Set(from.map(g))].sort(); let u = rng() * steps.reduce((q, k) => q + RARITY[k].weight * lift[k], 0), at = steps[0];
    for (const k of steps) { at = k; if ((u -= RARITY[k].weight * lift[k]) < 0) break; }
    const same = from.filter((i) => g(i) === at), id = same[Math.floor(rng() * same.length)];
    out.push(id); pool = pool.filter((i) => i !== id);
  }
  return out;
}
/**
 * Up to three different cards that would do something for this loadout. depth = the mission just won; after a boss (10, 20, ...) all are epic or better.
 * For guns the one in hand comes first, so doing nothing keeps it.
 */
export const offer = (kind, rng, load, crew = 1, depth = 0) => (kind === 'w' ? [load.w, ...deal('w', rng, load, crew, depth, 2)] : deal(kind, rng, load, crew, depth, 3));
/** One card for The Long Below, exploration items included: fine = lowest grade wanted, not = indices already on show. -1 when nothing is left. */
export const dealOne = (kind, rng, load, crew, depth, fine = 0, not = []) => deal(kind, rng, load, crew, depth, 1, { deep: true, fine, not })[0] ?? -1;
export const offerRelics = (rng, load, crew, depth) => offer('r', rng, load, crew, depth);
export const offerWeapons = (rng, load, depth) => offer('w', rng, load, 1, depth);
/** Puts a card into a loadout. A passive with no room replaces the oldest, or the one in `slot`. */
export function take(load, kind, id, slot = 0) {
  if (kind === 'w') { if (GUNS[id]) load.w = id; return load; }
  if (kind === 'r') { if (ITEMS[id] && load.r[id] < ITEMS[id].max) load.r[id]++; return load; }
  if (kind !== 'p' || !PASSIVES[id]) return load;
  load.p ??= []; load.pg ??= [];
  const at = load.p.indexOf(id);
  if (at >= 0) load.pg[at] = Math.min(MAX_COPIES, load.pg[at] + 1);
  else {
    if (load.p.length >= slotsOf(load.r)) { const k = load.p[slot] !== undefined ? slot : 0; load.p.splice(k, 1); load.pg.splice(k, 1); }
    load.p.push(id); load.pg.push(1);
  }
  return load;
}
/** Deals n items unseen: for late joiners and for the picks a deep start does not ask about. */
export function dealRelics(rng, load, n, crew = 1) { for (let i = 1; i <= n; i++) take(load, 'r', offerRelics(rng, load, crew, i * 2)[0] ?? -1); return load; }
/** Deals everything missions 1..m-1 would have offered, unseen. byHand = kinds the player is asked about instead (the latest of each are left out). */
export function dealRun(rng, load, m, crew = 1, byHand = []) {
  const all = [], hand = [...byHand];
  for (let i = 1; i < m; i++) for (const kind of roundsAfter(i)) all.push([kind, i]);
  for (let i = all.length - 1; i >= 0; i--) { const at = hand.indexOf(all[i][0]); if (at >= 0) { hand.splice(at, 1); all.splice(i, 1); } }
  for (const [kind, i] of all) { const o = offer(kind, rng, load, crew, i); take(load, kind, o[kind === 'w' ? Math.floor(rng() * o.length) : 0] ?? -1); }
  return load;
}
