// Shared constants. Every module reads these; nobody mutates them.
import { GUNS, ITEMS, MOST } from './items.js';
export const GRID_W = 24, GRID_H = 16;        // cells; 1 cell = 1 world unit
export const TICK = 1 / 60;                   // fixed simulation step
export const SNAP_HZ = 20;                    // host snapshots per second
export const MAX_PLAYERS = 4;
export const TANK_R = 0.42;                   // collision circle radius
export const SHELL_R = 0.09;
export const MINE_R = 0.22;
export const BLAST_R = 1.7;                   // mine blast radius
export const MINE_FUSE = 9;                   // seconds until a mine goes off by itself
export const MINE_ARM = 1.0;                  // owner-safe / proximity arming delay
/** The Brander: seconds of warning (shallow to deep), pace and turn (rad/s) of the charge, longest run, seconds it lies stranded before it bursts, its blast, and the gap between two charges at one player, how much sooner than a gun it may start. */
export const RAM = { wind: [0.88, 0.66], v: 5.6, turn: 0.42, run: 2.1, strand: 1.1, r: 1.45, gap: 1.2, early: 1.2, near: 1.3, far: 11 };
export const PLAYER = { speed: 2.7, turn: 7.5, shells: 5, mines: 2, cooldown: 0.16, shellSpeed: 5.2, bounces: 1 };
/**
 * How hard it is, picked by the host or whoever plays alone. foes = share of the map's own foes that turn up, crew = how many come on top for every
 * further player (times the map's own), push = speed of their shells, haste = their time between shots, hp = bosses, wits = added to how sharp they are.
 */
export const LEVELS = [
  { name: 'Easy', text: 'A quarter fewer enemies, slower to shoot. Two more lives.', foes: 0.75, crew: 0.3, push: 0.88, haste: 1.3, hp: 0.8, wits: -0.35, lives: 2 },
  { name: 'Normal', text: 'The way it is meant to be played.', foes: 1, crew: 0.5, push: 1, haste: 1, hp: 1, wits: 0, lives: 0 },
  { name: 'Hard', text: 'More enemies, quicker on the trigger.', foes: 1.2, crew: 0.8, push: 1.06, haste: 0.9, hp: 1.15, wits: 0.2, lives: 0 },
  { name: 'Nightmare', text: 'Far more enemies, fast and sharp. One life less.', foes: 1.45, crew: 1.2, push: 1.14, haste: 0.78, hp: 1.35, wits: 0.45, lives: -1 },
];
export const START_LIVES = 3, LANTERN_EVERY = 5; // extra shared life after missions 5, 10, 15...

// Tile codes used in level maps
export const T = { FLOOR: '.', WALL: '#', TALL: 'H', CRATE: 'x', PIT: 'o', WRECK: 'W', MUD: '~', ICE: 'i' };

// Player liveries (slot 0..3): heraldic colours, readable on a dark floor
export const LIVERY = [
  { name: 'Gilt',    main: 0xd9a441, glow: 0xffc36b, css: '#e2ae4c' },
  { name: 'Verdigris', main: 0x4fa893, glow: 0x7df0d2, css: '#62c4ac' },
  { name: 'Madder',  main: 0xb8463c, glow: 0xff8a70, css: '#dd6355' },
  { name: 'Woad',    main: 0x5a7fc0, glow: 0x9cc2ff, css: '#7fa3e0' },
];

// Enemy roster. `k` is the letter used in level maps and snapshots.
// glow = the colour the player learns to read at a glance.
export const FOES = {
  a: { name: 'Husk',       blurb: 'Rooted to its grave. Slow to notice you.',              speed: 0,    shells: 1, cooldown: 2.6, shellSpeed: 4.2, bounces: 1, glow: 0xb9a67c },
  b: { name: 'Pilgrim',    blurb: 'Wanders toward the last sound it heard.',               speed: 1.15, shells: 1, cooldown: 1.9, shellSpeed: 4.6, bounces: 1, glow: 0x8fae6b },
  c: { name: 'Lancer',     blurb: 'Keeps its distance. Its bolts are quick and fly straight.', speed: 1.5, shells: 1, cooldown: 2.2, shellSpeed: 10, bounces: 0, glow: 0x6fd0ff },
  d: { name: 'Sexton',     blurb: 'Never stops moving, and buries mines behind it.',       speed: 2.5,  shells: 1, cooldown: 2.4, shellSpeed: 4.8, bounces: 1, mines: 4, glow: 0xffd23f },
  e: { name: 'Cantor',     blurb: 'Fires a fan of three shells, then draws breath.',       speed: 1.2,  shells: 3, cooldown: 3.2, shellSpeed: 4.8, bounces: 1, glow: 0xff7a3d },
  f: { name: 'Bulwark',    blurb: 'Its front plate turns three shells, then breaks. It turns slowly: drive round it, or mine it.', speed: 1.0, shells: 2, cooldown: 1.7, shellSpeed: 5, bounces: 1, shield: 0.7, plate: 3, glow: 0x9fb4c9 },
  g: { name: 'Augur',      blurb: 'Rooted. Finds you around corners with banked shots.',   speed: 0,    shells: 2, cooldown: 2.4, shellSpeed: 9,  bounces: 2, glow: 0x57e08a },
  h: { name: 'Shade',      blurb: 'Fades from sight. Watch for its tracks.',               speed: 1.8,  shells: 2, cooldown: 1.8, shellSpeed: 5.4, bounces: 1, cloak: true, glow: 0xd6d2ff },
  i: { name: 'Ossuary',    blurb: 'Slow, and hatches Mites until it falls.',               speed: 0.7,  shells: 1, cooldown: 3.0, shellSpeed: 4.4, bounces: 1, hp: 2, brood: 3, glow: 0xe85fa8 },
  j: { name: 'Mite',       blurb: 'Runs at you and bursts.',                               speed: 3.1,  shells: 0, cooldown: 9,   shellSpeed: 0,  bounces: 0, small: true, glow: 0xff4d6d },
  k: { name: 'Howitzer',   blurb: 'Lobs shells over walls. Leave the marked ground.',      speed: 0.5,  shells: 1, cooldown: 3.6, shellSpeed: 4, bounces: 0, glow: 0xe9e3c8 },
  l: { name: 'Stoker',     blurb: 'Breathes fire at close quarters. Keep away from its front.', speed: 1.6, shells: 0, cooldown: 2.6, shellSpeed: 0, bounces: 0, glow: 0xff9a2a },
  v: { name: 'The Chancel Gun',   blurb: 'A siege gun with a chapel for a breech.',         speed: 0.6,  shells: 8,  cooldown: 3.0, shellSpeed: 6,   bounces: 1, hp: 16, boss: true, r: 0.85, glow: 0xd8c48a },
  w: { name: 'Mother Avalanche',  blurb: 'Charges the length of the ice and lets the walls stop her.', speed: 1.4, shells: 8, cooldown: 2.6, shellSpeed: 4.6, bounces: 1, hp: 20, boss: true, r: 0.85, glow: 0x9fd4ff },
  u: { name: 'The Buried Qasr', blurb: 'A desert fortress on tracks. Goes under the salt in one place and comes up in another.', speed: 1.2, shells: 10, cooldown: 2.4, shellSpeed: 5, bounces: 1, hp: 26, boss: true, r: 0.85, glow: 0x59d0b8 },
  y: { name: 'The Drowned Bell', blurb: 'Each toll sends out a ring of shells.',           speed: 0.8,  shells: 16, cooldown: 3.4, shellSpeed: 3.8, bounces: 1, hp: 22, boss: true, r: 0.85, glow: 0x4fd6c4 },
  z: { name: 'The Pyre Regent',  blurb: 'Hunts, volleys, mines and calls its court.',      speed: 1.7,  shells: 12, cooldown: 1.6, shellSpeed: 5.6, bounces: 2, mines: 4, hp: 40, boss: true, r: 0.85, glow: 0xff5a1f },
  // appended: the order of the keys is the wire format. home = the only army that has it.
  m: { name: 'Brander',    blurb: 'An empty barge packed with powder, its wheel tied straight ahead. When the lantern flares it charges. Step aside, or shoot it among its friends.', speed: 1.7, shells: 0, cooldown: 1.2, shellSpeed: 0, bounces: 0, home: 'tide', glow: 0xff8238 },
};

// ---------- the run: hulls and the numbers behind items.js (rules in rogue.js, effects in sim.js) ----------
// Index = tank.cls. Picked at the start of a run.
export const CLASSES = [
  { name: 'Hearse',  blurb: 'Good at everything. A sound first choice.',                       speed: 2.7,  turn: 7.5, shells: 5, mines: 2, cooldown: 0.16, shellSpeed: 5.2, blast: 1,    armor: 0 },
  { name: 'Anvil',   blurb: 'Slow and thick. Its armour takes one hit in every mission.',      speed: 2.1,  turn: 5.5, shells: 3, mines: 2, cooldown: 0.24, shellSpeed: 5.2, blast: 1,    armor: 1 },
  { name: 'Courier', blurb: 'Fast, with a quick gun and little to feed it.',                   speed: 3.1,  turn: 9.5, shells: 3, mines: 1, cooldown: 0.09, shellSpeed: 6,   blast: 1,    armor: 0 },
  { name: 'Digger',  blurb: 'Large blasts. With no mines left to lay, the mine button sets yours off.', speed: 2.7, turn: 7, shells: 4, mines: 4, cooldown: 0.18, shellSpeed: 5.2, blast: 1.25, armor: 0, remote: true },
];
// What each class ability does while tank.act runs down from `time`. dash = the hull drives itself along its heading at that speed.
export const SKILLS = [{ time: 3, reach: 5 }, { time: 0.45, dash: 8.9 }, { time: 0.2, dash: 15 }, { time: 1.5, speed: 1.25 }];

// Numbers of the GUNS, by key. speed and cool multiply the hull's own values, shells adds to its limit; life is seconds of flight.
const ARMS = {
  mourner:   { speed: 1,    bounces: 1, shells: 0,  cool: 1 },
  nail:      { speed: 1.5,  bounces: 0, shells: -2, cool: 3 },
  scatter:   { speed: 1.15, bounces: 1, shells: -2, cool: 2.4, life: 1.2, pellets: 3, spread: 0.13 },
  skipper:   { speed: 0.95, bounces: 3, shells: 1,  cool: 1 },
  censer:    { speed: 0.75, bounces: 0, shells: -2, cool: 2.5, burst: 1.05 },
  psalm:     { speed: 1,    bounces: 1, shells: -2, cool: 2.2, pellets: 2, side: 0.17 },     // side = half the gap between the barrels
  vigil:     { speed: 2.6,  bounces: 0, shells: -3, cool: 9.5, through: true, dmg: 2 },
  ashhose:   { speed: 1,    bounces: 0, shells: 1,  cool: 0.45, flame: 4.6, arc: 0.48 },      // shells = breaths of FLAME_S seconds
  mortar:    { speed: 1,    bounces: 0, shells: -3, cool: 10, lob: 1.1 },                    // lob = blast radius
  splitbell: { speed: 1,    bounces: 1, shells: -2, cool: 1.8, split: 0.32 },
  gaff:      { speed: 1.5,  bounces: 0, shells: -3, cool: 4, hook: true },
  wicks:     { speed: 0.6,  bounces: 1, shells: -3, cool: 8.5, life: 4, pellets: 3, spread: 0.5, seek: 2 }, // seek = rad/s
  gutter:    { speed: 1.25, bounces: 0, shells: -2, cool: 4.5, slide: 2 },                  // slide = seconds along the wall
  shackle:   { speed: 1.15, bounces: 0, shells: -2, cool: 4.6,   pellets: 2, fork: 0.1, chain: 1 }, // fork = angle of each shell off the barrel, chain = foes it cuts
  winch:     { speed: 1,    bounces: 0, shells: -2, cool: 1.2, wind: 1 },                   // wind = pace of winding, WIND_S seconds at 1
  revenant:  { speed: 1.5,  bounces: 0, shells: -2, cool: 4,  through: true, ret: 6 },      // ret = cells out before it turns
  glass:     { speed: 1.1,  bounces: 1, shells: -3, cool: 5.5, life: 1.5, pellets: 3, spread: 0.17, split: 0.3, panes: true },
};
/** What each further copy of a gun adds to the numbers above (GUNS says it in words). heavy = damage to bosses and foes with more than one life. */
const FURTHER = {
  mourner: { shells: 1 }, nail: { shells: 1 }, scatter: { pellets: 1 }, skipper: { bounces: 1 }, censer: { burst: 1.05 * 0.12 }, psalm: { shells: 1 }, vigil: { dmg: 1 }, ashhose: { flame: 0.5 }, mortar: { shells: 1 },
  splitbell: { after: 1 }, gaff: { dmg: 1 }, wicks: { pellets: 1 }, gutter: { slide: 0.8 }, shackle: { chain: 1 }, winch: { wind: 0.25 }, revenant: { ret: 1 }, glass: { pellets: 1 },
};
const GUN_COOL = [1, 0.88, 0.77];
// Index = shell.w, tank.w. The catalogue with its numbers.
export const WEAPONS = GUNS.map((g) => ({ ...g, blurb: g.text, ...ARMS[g.key] }));
/** GRADES[gun][copies - 1]: the same numbers with one, two and three copies. */
export const GRADES = WEAPONS.map((g) => GUN_COOL.map((q, n) => { const o = { ...g, cool: g.cool * q, heavy: n === 2 ? 1 : 0 }; for (const k in FURTHER[g.key]) o[k] = (o[k] ?? (k === 'dmg' ? 1 : 0)) + FURTHER[g.key][k] * n; return o; }));
/** Two things that fly as shells but are no gun: shell.w of the Clockwork Hound (it runs on the floor) and of an Iron Hive's bee. */
export const HOUND = GUNS.length, BEE = GUNS.length + 1;
export const WIND_S = 0.9;                       // the Slow Winch, from slack to fully wound
/** The Spindle: its saw stands at angle g.t * v + slot * PI / 2 (world), r cells from the hull, while tank.pas of it is 1. */
export const SPINDLE = { r: 1.6, v: 3.2 };
export const RELICS = ITEMS;
export const FLAME_S = 0.3, FLAME_BACK = 4.7;    // seconds in one breath of the Ash Hose, and how many of its cooldowns bring one back
export const MAX_COPIES = MOST;                  // of anything
export const MAX_ARMOR = 2, TOP_ARMOR = 3, MAX_SPARE = 6; // TOP_ARMOR: with three Church Doors

// Five descents of ten missions. Each belongs to an invented army; era-inspired engineering, invented insignia, no real nation, unit or emblem.
// key = arena theme, music mode and tank faction alike. paint/trim/mark = the army's colours. boss = the foe letter that ends the descent.
export const BIOMES = [
  { key: 'trench', name: 'The Trenches',   army: 'The Iron Chancel', sub: 'They dug in under the cathedral and never got the order to stop', paint: 0x5d6058, trim: 0x2e302e, mark: 0xb9a67c, boss: 'v' },
  { key: 'rime',   name: 'The White Mile', army: 'The Rime Host',    sub: 'The lake froze with an army standing on it',                      paint: 0x8d978f, trim: 0x4a5a46, mark: 0xa33a2c, boss: 'w' },
  { key: 'tide',   name: 'The Drowned Quay', army: 'The Tidebound',  sub: 'The sea came in. The garrison stayed at its guns',                paint: 0x4e6468, trim: 0x7a4a34, mark: 0xd8cfae, boss: 'y' },
  { key: 'dune',   name: 'The Burning Sabkha', army: 'The Simoom Sabres', sub: 'A sea of salt, a buried fort, and riders who guard its last well', paint: 0x2c6b47, trim: 0x33412f, mark: 0xe6dcc0, boss: 'u' },
  { key: 'pyre',   name: 'The Foundry',    army: 'The Pyre Guard',   sub: 'Where the hulls are cast, crews included',                        paint: 0x4a3a34, trim: 0x221c1a, mark: 0xff7a3d, boss: 'z' },
];
