// Everything a tank can carry, as data. Rules: js/rogue.js and js/sim.js. Looks: js/gear.js. Sounds: js/arms.js. Order = network id: only ever append.
// A test (dev/gear-test.mjs) fails if any entry lacks a rule, a visible part on the tank, or (guns, passives) its own sound.

export const RARITY = [
  { name: 'Common',    css: '#b9ad98', color: 0xb9ad98, weight: 60 },
  { name: 'Rare',      css: '#6fa3c8', color: 0x6fa3c8, weight: 27 },
  { name: 'Epic',      css: '#b277cf', color: 0xb277cf, weight: 10 },
  { name: 'Legendary', css: '#f0a23c', color: 0xf0a23c, weight: 3 },
];
// Each further copy of an item lifts it one rarity step (and its colour, card frame and part on the tank): grade = min(3, rarity + copies - 1).

// Index = shell.w, tank.w. Hearse, Anvil, Courier and Digger all start with the Mourner unless their class says otherwise.
export const GUNS = [
  { key: 'mourner',  name: 'Mourner',       rarity: 0, text: 'The plain gun you came down with.' },
  { key: 'nail',     name: 'Nail',          rarity: 0, text: 'Very fast and dead straight. Never bounces.' },
  { key: 'scatter',  name: 'Scatter',       rarity: 0, text: 'Three pellets in a fan, spent after a short flight.' },
  { key: 'skipper',  name: 'Skipper',       rarity: 1, text: 'Slower, but goes on bouncing.' },
  { key: 'censer',   name: 'Censer',        rarity: 1, text: 'A slow pot of coals that bursts where it stops.' },
  { key: 'psalm',    name: 'Twin Psalm',    rarity: 1, text: 'Two barrels, two shells side by side.' },
  { key: 'vigil',    name: 'Long Vigil',    rarity: 2, text: 'A long rifle. Its bolt goes through every foe in line. Very slow to load.' },
  { key: 'ashhose',  name: 'Ash Hose',      rarity: 1, text: 'A short breath of fire while you hold the trigger.' },
  { key: 'mortar',   name: 'Grave Mortar',  rarity: 2, text: 'Lobs a bomb over walls to where you aim. Only a direct hit harms a hull.' },
  { key: 'splitbell',name: 'Splitbell',     rarity: 2, text: 'On its first bounce the shell breaks into three.' },
  { key: 'gaff',     name: 'Gaff',          rarity: 1, text: 'A barbed harpoon. Drags light foes to you and stuns heavy ones.' },
  { key: 'wicks',    name: 'Swarm of Wicks',rarity: 3, text: 'Three slow candles that seek the nearest foe.' },
];

// Passive arms work by themselves. A tank carries at most two; each further copy (up to three) raises the grade and cuts the wait by a quarter; the lamp shines 1.5 cells further instead.
export const PASSIVES = [
  { key: 'rattle',   name: 'Rattle',        rarity: 0, text: 'A small gun on the roof shoots down one incoming shell or Mite every 7 s.' },
  { key: 'flail',    name: 'Censer Chain',  rarity: 1, text: 'A burning weight circles the hull for 2 s in every 6 and breaks what it touches.' },
  { key: 'crow',     name: 'Tin Crow',      rarity: 1, text: 'Every 5 s it flies at the nearest foe and jams its gun for 2 s.' },
  { key: 'bellows',  name: 'Church Bellows',rarity: 1, text: 'Every 10 s a gust turns nearby shells away.' },
  { key: 'lamp',     name: 'Watch Lamp',    rarity: 0, text: 'Shows hidden foes within 6 cells and slows them by 15%.' },
  { key: 'dripper',  name: 'Dripper',       rarity: 0, text: 'Drops a small tar charge behind you every 7 s while you drive. It never harms the crew.' },
  { key: 'mirror',   name: 'Back Mirror',   rarity: 2, text: 'A polished plate at the rear turns one shell every 10 s.' },
  { key: 'stitcher', name: 'Stitcher',      rarity: 2, text: 'After 12 s without a hit it rivets on 1 armour. Once per mission.' },
];

// pool: 'all' campaign and exploration, 'deep' exploration only. bad = the price, always shown on the card. team = only with a crew of two or more.
export const ITEMS = [
  { key: 'grease',   name: 'Axle Tallow',       rarity: 0, max: 3, pool: 'all', text: '+6% speed.' },
  { key: 'casket',   name: 'Spare Casket',      rarity: 1, max: 2, pool: 'all', text: '+1 shell in the air.' },
  { key: 'satchel',  name: 'Sapper Satchel',    rarity: 0, max: 2, pool: 'all', text: '+1 mine.' },
  { key: 'wide',     name: 'Wide Grave',        rarity: 0, max: 3, pool: 'all', text: '+12% blast size.' },
  { key: 'draught',  name: 'Bellows Draught',   rarity: 0, max: 3, pool: 'all', text: '+8% shell speed.' },
  { key: 'echo',     name: 'Second Echo',       rarity: 2, max: 1, pool: 'all', text: 'Shells bounce once more.' },
  { key: 'ram',      name: 'Breaching Cap',     rarity: 1, max: 1, pool: 'all', text: 'Each shell smashes through one crate.' },
  { key: 'pull',     name: 'Hungry Soil',       rarity: 1, max: 2, pool: 'all', text: 'Mines drag walking foes in.' },
  { key: 'spare',    name: 'Rack by the Door',  rarity: 0, max: 2, pool: 'all', text: 'Start with 2 spare shells.' },
  { key: 'penny',    name: 'Returned Penny',    rarity: 1, max: 1, pool: 'all', text: 'A kill with a bounced shell gives a spare shell.' },
  { key: 'door',     name: 'Coffin Lid',        rarity: 2, max: 1, pool: 'all', text: 'Every third mission or room fight starts with 1 extra armour.' },
  { key: 'rivets',   name: 'Paid in Rivets',    rarity: 2, max: 1, pool: 'all', text: 'Your third kill in a fight gives 1 armour.' },
  { key: 'casing',   name: 'Hard Casing',       rarity: 1, max: 1, pool: 'all', text: 'Your shells survive their first clash with a foe shell.' },
  { key: 'chill',    name: 'Grave Chill',       rarity: 1, max: 2, pool: 'all', text: 'All foes reload 7% slower.' },
  { key: 'oath',     name: "Widow's Oath",      rarity: 2, max: 1, pool: 'all', team: true, text: 'If you fall, every ally still driving gets 1 armour.' },
  { key: 'share',    name: 'Common Powder',     rarity: 0, max: 1, pool: 'all', team: true, text: 'Your kills give allies a spare shell.' },
  { key: 'gears',    name: 'Clock Gears',       rarity: 0, max: 3, pool: 'all', text: '-7% reload time.' },
  { key: 'spurs',    name: 'Track Spurs',       rarity: 0, max: 2, pool: 'all', text: 'Mud and water slow you half as much, and you slide half as far on ice.' },
  { key: 'psalter',  name: 'Worn Psalter',      rarity: 1, max: 2, pool: 'all', text: 'Your ability returns 15% sooner.' },
  { key: 'thorns',   name: 'Thorn Skirt',       rarity: 1, max: 1, pool: 'all', text: 'Losing armour throws nails at foes around you.' },
  { key: 'tally',    name: 'Tally Bones',       rarity: 2, max: 1, pool: 'all', text: 'Every fifth kill in a row without a miss loads a bursting shell.' },
  { key: 'widowbell',name: 'Widow Bell',        rarity: 2, max: 1, pool: 'all', text: 'Your first shell of a fight stuns every foe within 4 cells of its mark.' },
  { key: 'saint',    name: 'Nameless Saint',    rarity: 3, max: 1, pool: 'all', text: 'Once per run, a killing hit leaves you alive with 1 armour.' },
  { key: 'crown',    name: 'Crown of Wicks',    rarity: 3, max: 1, pool: 'all', text: 'Every kill sends a candle at the nearest foe.' },
  { key: 'engine',   name: 'Second Heart',      rarity: 3, max: 1, pool: 'all', text: 'Two ability charges.' },
  // --- with a price
  { key: 'plate',    name: 'Church Door',       rarity: 1, max: 1, pool: 'all',  text: '+1 armour in every fight.', bad: '-16% speed.' },
  { key: 'racer',    name: 'Stripped Hull',     rarity: 1, max: 1, pool: 'all',  text: '+25% speed.', bad: 'You can carry no armour.' },
  { key: 'glut',     name: 'Glutton Breech',    rarity: 2, max: 1, pool: 'all',  text: '+2 shells in the air.', bad: '+20% reload time.' },
  { key: 'hair',     name: 'Hair Trigger',      rarity: 1, max: 1, pool: 'all',  text: '-25% reload time.', bad: 'Shells stray a little.' },
  { key: 'fever',    name: 'Fever Coal',        rarity: 2, max: 1, pool: 'deep', text: '+30% shell speed, +10% speed.', bad: 'Your own bounced shells home on you slightly.' },
  { key: 'blind',    name: 'Blind Oracle',      rarity: 2, max: 1, pool: 'deep', text: 'Secret walls and the whole floor plan are shown.', bad: 'No aim line.' },
  { key: 'pact',     name: 'Bone Contract',     rarity: 3, max: 1, pool: 'deep', text: '+2 shells, +1 bounce, -15% reload time.', bad: 'Every hit you survive removes a random item.' },
  { key: 'magnet',   name: 'Iron Hunger',       rarity: 1, max: 1, pool: 'deep', text: 'Pickups come to you.', bad: 'So do mines, slowly.' },
  { key: 'tithe',    name: 'Tithe Box',         rarity: 1, max: 1, pool: 'deep', text: 'Twice as much scrap.', bad: 'Prices are 25% higher.' },
  { key: 'candle',   name: 'Last Candle',       rarity: 2, max: 1, pool: 'deep', text: 'With no armour left you reload 35% faster.', bad: 'You start fights with 1 armour less.' },
  { key: 'lead',     name: 'Lead Hymnal',       rarity: 1, max: 1, pool: 'deep', text: 'Shells do 1 extra damage to bosses and heavy foes.', bad: '-15% shell speed.' },
  { key: 'chainbox', name: 'Chained Reliquary', rarity: 2, max: 1, pool: 'deep', text: 'One more passive arm fits.', bad: 'Your turret turns with a delay.' },
  // --- exploration finds
  { key: 'map',      name: 'Sexton\'s Plan',    rarity: 0, max: 1, pool: 'deep', text: 'Shows neighbouring rooms.' },
  { key: 'key',      name: 'Ring of Keys',      rarity: 1, max: 1, pool: 'deep', text: 'The first locked door on every floor opens freely.' },
  { key: 'canary',   name: 'Dead Canary',       rarity: 1, max: 1, pool: 'deep', text: 'Falls silent near a hidden wall.' },
  { key: 'alms',     name: 'Alms Bowl',         rarity: 0, max: 2, pool: 'deep', text: '+1 scrap from every room.' },
  { key: 'shroud',   name: 'Borrowed Shroud',   rarity: 2, max: 1, pool: 'deep', text: 'Foes notice you 1 s later on entering a room.' },
  { key: 'root',     name: 'Root of the Drowned', rarity: 2, max: 1, pool: 'deep', text: 'Clearing a room without a hit has a chance to restore armour.' },
  { key: 'lantern',  name: 'Unlit Lantern',     rarity: 3, max: 1, pool: 'deep', text: 'Fallen allies return at the next room; alone, it burns once to save you.' },
];

// Secret pairs. Never listed in advance: the game shows a clear moment when one wakes and then keeps it in the record. a, b = item, gun or passive keys.
export const PAIRS = [
  { key: 'tollhouse', a: 'widowbell', b: 'echo',     name: 'Toll House',       text: 'Every bounce rings and slows foes near it.' },
  { key: 'funeral',   a: 'plate',     b: 'door',     name: 'Closed Casket',    text: 'The church door costs no speed.' },
  { key: 'wildfire',  a: 'ashhose',   b: 'wide',     name: 'Wildfire',         text: 'The hose reaches further and leaves embers.' },
  { key: 'murder',    a: 'crow',      b: 'tally',    name: 'A Murder',         text: 'The crow comes with two brothers.' },
  { key: 'gale',      a: 'bellows',   b: 'draught',  name: 'Gale Warning',     text: 'The gust throws shells back at their owners.' },
  { key: 'vesper',    a: 'crown',     b: 'wicks',    name: 'Vespers',          text: 'Your candles split once.' },
  { key: 'harrow',    a: 'thorns',    b: 'spurs',    name: 'Harrow',           text: 'Driving over Mites destroys them.' },
  { key: 'undertow',  a: 'pull',      b: 'gaff',     name: 'Undertow',         text: 'Your mines pull twice as far.' },
  { key: 'clockwork', a: 'gears',     b: 'engine',   name: 'Clockwork Heart',  text: 'Every kill winds your ability on by 1 s.' },
  { key: 'martyr',    a: 'racer',     b: 'candle',   name: 'Martyr',           text: 'Without armour, a near miss slows time for foes briefly.' },
  { key: 'procession',a: 'lamp',      b: 'saint',    name: 'Procession',       text: 'Your lamp also guards allies: they reload 10% faster in its light.' },
  { key: 'usury',     a: 'tithe',     b: 'penny',    name: 'Usury',            text: 'Bounce kills drop scrap.' },
  { key: 'quarry',    a: 'mortar',    b: 'lead',     name: 'Quarry',           text: 'Mortar bombs break crates in a wider ring.' },
  { key: 'mirrorhall',a: 'mirror',    b: 'casing',   name: 'Hall of Mirrors',  text: 'Turned shells become yours.' },
];

// Class abilities (Q or Shift, left bumper, touch button). crew = who drives; two sentences at most on the card.
export const CREWS = [
  { cls: 0, crew: 'Odile Varn, undertaker',       says: 'Mind your head. Everyone does, eventually.', skill: 'Procession', cool: 14, text: 'For 3 s you and allies within 5 cells reload twice as fast.', perk: 'The first kill of a fight gives you a spare shell.' },
  { cls: 1, crew: 'Bram Tollgate, bellfounder',   says: 'If it stops moving, I was right to hit it.', skill: 'Ram',        cool: 11, text: 'Charge 4 cells. Crushes foes and crates, and shells break on the plough.', perk: 'Armour takes one hit in every fight.' },
  { cls: 2, crew: 'Wren Askew, dispatch rider',   says: 'Letter for you. No return address.',         skill: 'Slip',       cool: 10,  text: 'Dash 3 cells. Nothing can hit you on the way.', perk: 'Reloads 30% faster while driving flat out.' },
  { cls: 3, crew: 'Old Marrow, gravedigger',      says: 'I have dug better holes for worse people.',  skill: 'Burrow',     cool: 12, text: 'Go under for 1.5 s, leave a mine, and come up where you steer.', perk: 'Larger blasts. With no mines left, the mine button sets yours off.' },
];
