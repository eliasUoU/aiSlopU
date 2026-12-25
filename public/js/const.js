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
  { name: 'Veteran', text: 'Far more enemies, fast and sharp. One life less.', foes: 1.45, crew: 1.2, push: 1.14, haste: 0.78, hp: 1.35, wits: 0.45, lives: -1 },
];
export const START_LIVES = 3, LANTERN_EVERY = 5; // extra shared life after missions 5, 10, 15...

// Tile codes used in level maps
export const T = { FLOOR: '.', WALL: '#', TALL: 'H', CRATE: 'x', PIT: 'o', WRECK: 'W', MUD: '~', ICE: 'i' };

// Player liveries (slot 0..3): marking colours, readable on any ground
export const LIVERY = [
  { name: 'Yellow',  main: 0xd9a441, glow: 0xffc36b, css: '#e2ae4c' },
  { name: 'Green',  main: 0x4fa893, glow: 0x7df0d2, css: '#62c4ac' },
  { name: 'Red',     main: 0xb8463c, glow: 0xff8a70, css: '#dd6355' },
  { name: 'Blue',    main: 0x5a7fc0, glow: 0x9cc2ff, css: '#7fa3e0' },
];

// Enemy roster. `k` is the letter used in level maps and snapshots.
// glow = the colour the player learns to read at a glance.
export const FOES = {
  a: { name: 'Tank turret', blurb: 'A tank turret on a concrete base. It cannot move and is slow to notice you.',              speed: 0,    shells: 1, cooldown: 2.6, shellSpeed: 4.2, bounces: 1, glow: 0xb9a67c },
  b: { name: 'Medium tank', blurb: 'The standard tank. Drives towards the last sound it heard.',               speed: 1.15, shells: 1, cooldown: 1.9, shellSpeed: 4.6, bounces: 1, glow: 0x8fae6b },
  c: { name: 'Long-gun tank', blurb: 'Keeps its distance. Its shells are fast and fly straight.', speed: 1.5, shells: 1, cooldown: 2.2, shellSpeed: 10, bounces: 0, glow: 0x6fd0ff },
  d: { name: 'Minelayer', blurb: 'A light tank. Never stops, and lays mines behind it.',       speed: 2.5,  shells: 1, cooldown: 2.4, shellSpeed: 4.8, bounces: 1, mines: 4, glow: 0xffd23f },
  e: { name: 'Anti-aircraft tank', blurb: 'Fires three shells in a fan, then has to reload.',       speed: 1.2,  shells: 3, cooldown: 3.2, shellSpeed: 4.8, bounces: 1, glow: 0xff7a3d },
  f: { name: 'Heavy tank', blurb: 'Extra plate on the bow stops three shells, then breaks off. It turns slowly: go round it, or mine it.', speed: 1.0, shells: 2, cooldown: 1.7, shellSpeed: 5, bounces: 1, shield: 0.7, plate: 3, glow: 0x9fb4c9 },
  g: { name: 'Anti-tank gun', blurb: 'Dug in. Reaches you around corners with shells off the walls.',   speed: 0,    shells: 2, cooldown: 2.4, shellSpeed: 9,  bounces: 2, glow: 0x57e08a },
  h: { name: 'Camouflaged tank', blurb: 'Hard to see under its nets. Watch for its tracks.',               speed: 1.8,  shells: 2, cooldown: 1.8, shellSpeed: 5.4, bounces: 1, cloak: true, glow: 0xd6d2ff },
  i: { name: 'Charge carrier', blurb: 'Slow. Sends out tracked demolition charges until it is knocked out.',               speed: 0.7,  shells: 1, cooldown: 3.0, shellSpeed: 4.4, bounces: 1, hp: 2, brood: 3, glow: 0xe85fa8 },
  j: { name: 'Demolition charge', blurb: 'Remote-controlled explosives on tracks. Drives at you and goes off.',                               speed: 3.1,  shells: 0, cooldown: 9,   shellSpeed: 0,  bounces: 0, small: true, glow: 0xff4d6d },
  k: { name: 'Self-propelled howitzer', blurb: 'Fires over walls. Leave the marked ground.',      speed: 0.5,  shells: 1, cooldown: 3.6, shellSpeed: 4, bounces: 0, glow: 0xe9e3c8 },
  l: { name: 'Flamethrower tank', blurb: 'Dangerous at close range. Stay away from its front.', speed: 1.6, shells: 0, cooldown: 2.6, shellSpeed: 0, bounces: 0, glow: 0xff9a2a },
  v: { name: 'Maus',   blurb: '188 tonnes. Hardly moves, turns slowly, and owns whatever line its gun looks down. Strike while it reloads.', speed: 0.6,  shells: 8,  cooldown: 3.0, shellSpeed: 6,   bounces: 1, hp: 12, boss: true, r: 0.85, glow: 0xd8c48a },
  w: { name: 'KV-5',   blurb: 'A breakthrough tank with a ram. It cannot stop on ice: let the wall do it.', speed: 1.4, shells: 8, cooldown: 2.6, shellSpeed: 4.6, bounces: 1, hp: 20, boss: true, r: 0.85, glow: 0x9fd4ff },
  u: { name: 'IS-3',   blurb: 'Vanishes in its own smoke and drives out somewhere else, behind a barrage. Leave the marked ground.', speed: 1.2, shells: 10, cooldown: 2.4, shellSpeed: 5, bounces: 1, hp: 26, boss: true, r: 0.85, glow: 0xd9b878 },
  y: { name: 'O-I',    blurb: 'Four turrets. They swing out, then fire all round at once.',           speed: 0.8,  shells: 16, cooldown: 3.4, shellSpeed: 3.8, bounces: 1, hp: 22, boss: true, r: 0.85, glow: 0xc9b46a },
  z: { name: 'P.75 Command Tank',  blurb: 'Hunts, fires in volleys, launches rockets and calls up its escort.', speed: 1.7,  shells: 12, cooldown: 1.6, shellSpeed: 5.6, bounces: 2, mines: 4, hp: 40, boss: true, r: 0.85, glow: 0xff7a3f },
  // appended: the order of the keys is the wire format. home = the only army that has it.
  m: { name: 'Explosive vehicle', blurb: 'A light tank packed with explosives, its steering fixed. When the red lamp comes on it charges. Step aside, or shoot it among its own.', speed: 1.7, shells: 0, cooldown: 1.2, shellSpeed: 0, bounces: 0, home: 'tide', glow: 0xff8238 },
  // the bosses between: an armoured train and its gun cars, a coast battery and its pillboxes, two aces. part = belongs to one of them and never comes alone.
  n: { name: 'Armoured Train', blurb: 'Runs one line from end to end. Knock out its gun cars, and stay off the rails when the whistle blows.', speed: 0, shells: 8, cooldown: 3, shellSpeed: 4.8, bounces: 1, hp: 11, boss: true, r: 0.7, glow: 0xb9c4cc },
  q: { name: 'Gun Car', blurb: 'A tank turret on a flat wagon. Belongs to the armoured train.', speed: 0, shells: 6, cooldown: 3, shellSpeed: 4.8, bounces: 1, hp: 3, part: true, r: 0.7, glow: 0xb9c4cc },
  r: { name: 'Coast Battery', blurb: 'A 20 cm gun in concrete, covered by pillboxes. Take them one at a time.', speed: 0, shells: 8, cooldown: 3, shellSpeed: 5, bounces: 1, hp: 18, boss: true, r: 0.9, glow: 0xd8cfae },
  s: { name: 'Pillbox', blurb: 'Concrete with a turret on top. Covers the coast battery.', speed: 0, shells: 6, cooldown: 3, shellSpeed: 4.6, bounces: 1, hp: 4, part: true, r: 0.5, glow: 0xd8cfae },
  t: { name: 'Tank Ace', blurb: 'They hunt in pairs. While one holds your eye, the other comes round behind you.', speed: 2.2, shells: 6, cooldown: 1.6, shellSpeed: 6, bounces: 1, hp: 12, boss: true, r: 0.56, glow: 0xe0c890 },
};

// ---------- the run: hulls and the numbers behind items.js (rules in rogue.js, effects in sim.js) ----------
// Index = tank.cls. Picked at the start of a run. pen = mm of armour the plain shell pierces at a right angle (plates: js/armour.js), traverse = rad/s of the turret.
export const CLASSES = [
  { name: 'M4 Sherman', blurb: 'A good all-rounder. A sound first choice.',                       speed: 2.7,  turn: 7.5, shells: 5, mines: 2, cooldown: 0.16, shellSpeed: 5.2, blast: 1,    armor: 0, pen: 149, traverse: 4.4 },
  { name: 'Churchill', blurb: 'Slow and heavily armoured. Its armour takes one hit in every mission.',      speed: 2.1,  turn: 5.5, shells: 3, mines: 2, cooldown: 0.24, shellSpeed: 5.2, blast: 1,    armor: 1, pen: 135, traverse: 3 },
  { name: 'M24 Chaffee', blurb: 'Light and fast, with a quick gun and little ammunition.',                   speed: 3.1,  turn: 9.5, shells: 3, mines: 1, cooldown: 0.09, shellSpeed: 6,   blast: 1,    armor: 0, pen: 118, traverse: 6.4 },
  { name: 'Cromwell', blurb: 'Fitted with a dozer blade. Large blasts. With no mines left to lay, the mine button sets yours off.', speed: 2.7, turn: 7, shells: 4, mines: 4, cooldown: 0.18, shellSpeed: 5.2, blast: 1.25, armor: 0, pen: 125, traverse: 4.8, remote: true },
];
// What each class ability does while tank.act runs down from `time`. dash = the hull drives itself along its heading at that speed.
export const SKILLS = [{ time: 3, reach: 5 }, { time: 0.45, dash: 8.9 }, { time: 0.2, dash: 15 }, { time: 1.5, speed: 1.25 }];

// Numbers of the GUNS, by key. speed and cool multiply the hull's own values, shells adds to its limit; life is seconds of flight; pen multiplies the hull's (1 when not given).
const ARMS = {
  mourner:   { speed: 1,    bounces: 1, shells: 0,  cool: 1 },
  nail:      { speed: 1.5,  pen: 1.35, bounces: 0, shells: -2, cool: 3 },
  scatter:   { speed: 1.15, pen: 0.8, bounces: 1, shells: -2, cool: 2.4, life: 1.2, pellets: 3, spread: 0.13 },
  skipper:   { speed: 0.95, pen: 0.95, bounces: 3, shells: 1,  cool: 1 },
  censer:    { speed: 0.75, pen: 1, bounces: 0, shells: -2, cool: 2.5, burst: 1.05 },
  psalm:     { speed: 1,    pen: 0.95, bounces: 1, shells: -2, cool: 2.2, pellets: 2, side: 0.17 },     // side = half the gap between the barrels
  vigil:     { speed: 2.6,  pen: 2.6, bounces: 0, shells: -3, cool: 9.5, through: true, dmg: 2 },
  ashhose:   { speed: 1,    bounces: 0, shells: 1,  cool: 0.45, flame: 4.6, arc: 0.48 },      // shells = breaths of FLAME_S seconds
  mortar:    { speed: 1,    bounces: 0, shells: -3, cool: 10, lob: 1.1 },                    // lob = blast radius
  splitbell: { speed: 1,    pen: 0.95, bounces: 1, shells: -2, cool: 1.8, split: 0.32 },
  gaff:      { speed: 1.5,  pen: 1.15, bounces: 0, shells: -3, cool: 4, hook: true },
  wicks:     { speed: 0.6,  pen: 1.15, bounces: 1, shells: -3, cool: 8.5, life: 4, pellets: 3, spread: 0.5, seek: 2 }, // seek = rad/s
  gutter:    { speed: 1.25, pen: 0.9, bounces: 0, shells: -2, cool: 4.5, slide: 2 },                  // slide = seconds along the wall
  shackle:   { speed: 1.15, bounces: 0, shells: -2, cool: 4.6,   pellets: 2, fork: 0.1, chain: 1 }, // fork = angle of each shell off the barrel, chain = foes it cuts
  winch:     { speed: 1,    pen: 0.8, bounces: 0, shells: -2, cool: 1.2, wind: 1 },                   // wind = pace of winding, WIND_S seconds at 1
  revenant:  { speed: 1.5,  pen: 1.15, bounces: 0, shells: -2, cool: 4,  through: true, ret: 6 },      // ret = cells out before it turns
  glass:     { speed: 1.1,  pen: 0.8, bounces: 1, shells: -3, cool: 5.5, life: 1.5, pellets: 3, spread: 0.17, split: 0.3, panes: true },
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

// Five fronts of ten missions, each against another army. Nations are told by vehicles, paint, flags and plain national marks; no party or unit emblems, no real people.
// key = arena theme, music mode and tank faction alike. paint/trim/mark = the army's colours. boss = the foe letter that ends the front.
export const BIOMES = [
  { key: 'trench', name: 'West Wall',    army: 'German Army, 1944',      sub: 'Trenches, bunkers and mud along the German border',      paint: 0x5d6058, trim: 0x2e302e, mark: 0xd8d4c8, boss: 'v' },
  { key: 'rime',   name: 'Frozen Lake',  army: 'Red Army',               sub: 'Open ice and birch woods in hard frost',                 paint: 0x8d978f, trim: 0x4a5a46, mark: 0xa33a2c, boss: 'w' },
  { key: 'tide',   name: 'Naval Base',   army: 'Imperial Japanese Army', sub: 'Flooded docks and piers on a Pacific island',            paint: 0x4e6468, trim: 0x7a4a34, mark: 0xb8323a, boss: 'y' },
  { key: 'dune',   name: 'Salt Desert',  army: 'Desert Army, 1950s',     sub: 'Dry salt flats, ruined villages and an old desert fort', paint: 0x2c6b47, trim: 0x33412f, mark: 0xe6e2d6, boss: 'u' },
  { key: 'pyre',   name: 'Steelworks',   army: 'Royal Italian Army',     sub: 'A foundry town in the north of Italy',                   paint: 0x4a3a34, trim: 0x221c1a, mark: 0xe6e2d6, boss: 'z' },
];

/** The real machine behind a foe letter, army by army. Letters that are missing (bosses) keep their name in FOES. */
const MODELS = {
  trench: { a: 'Panther turret', b: 'Panzer IV', c: 'Panther', d: 'Panzer II minelayer', e: 'Flakpanzer IV', f: 'Tiger', g: '7.5 cm Pak 40', h: 'Camouflaged Panzer IV', i: 'Goliath carrier', j: 'Goliath', k: 'Hummel', l: 'Panzer IV flamethrower' },
  rime:   { a: 'T-34/57 turret', b: 'T-34/85', c: 'T-34/57', d: 'T-70 minelayer', e: 'T-34 anti-aircraft tank', f: 'IS-2', g: 'ZiS-3 gun', h: 'Camouflaged T-34/85', i: 'T-34 charge carrier', k: 'T-34 howitzer carrier', l: 'OT-34 flamethrower' },
  tide:   { a: 'Chi-Ri turret', b: 'Type 97 Chi-Ha', c: 'Type 97 long gun', d: 'Type 95 minelayer', e: 'Type 97 anti-aircraft tank', f: 'Type 5 Chi-Ri', g: 'Type 90 gun', h: 'Camouflaged Chi-Ha', i: 'Chi-Ha charge carrier', k: 'Type 4 Ho-Ro', l: 'Chi-Ha flamethrower', m: 'Type 95 with explosives' },
  dune:   { a: 'AMX-13 turret', b: 'T-55', c: 'AMX-13/90', d: 'AMX-13 minelayer', e: 'T-55 anti-aircraft tank', f: 'Centurion', g: '17-pounder gun', h: 'Camouflaged T-55', i: 'T-55 charge carrier', k: 'T-55 howitzer carrier', l: 'TO-55 flamethrower' },
  pyre:   { a: 'M15/42 turret', b: 'M15/42', c: 'P26 long gun', d: 'L6/40 minelayer', e: 'M15/42 anti-aircraft tank', f: 'P26/40', g: '75/46 gun', h: 'Camouflaged M15/42', i: 'M15/42 charge carrier', k: 'Semovente 105/25', l: 'M15/42 flamethrower' },
};
/** What a player reads for a foe: modelName('b', 'rime') = 'T-34/85'. Without an army, or where it has none of its own, the plain kind. */
export const modelName = (letter, armyKey) => MODELS[FOES[letter]?.home ?? armyKey]?.[letter] ?? FOES[letter]?.name ?? '';
