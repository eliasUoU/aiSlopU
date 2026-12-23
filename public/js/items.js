// Everything a tank can carry, as data. Rules: js/rogue.js and js/sim.js. Looks: js/gear.js. Sounds: js/arms.js. Order = network id: only ever append.
// A test (dev/gear-test.mjs) fails if any entry lacks a rule, a visible part on the tank, or (guns, passives) its own sound.

export const RARITY = [
  { name: 'Common',    css: '#b9ad98', color: 0xb9ad98, weight: 60 },
  { name: 'Rare',      css: '#6fa3c8', color: 0x6fa3c8, weight: 27 },
  { name: 'Epic',      css: '#b277cf', color: 0xb277cf, weight: 10 },
  { name: 'Legendary', css: '#f0a23c', color: 0xf0a23c, weight: 3 },
];
// Everything stacks up to MOST copies. Each further copy lifts it one rarity step (and its colour, card frame and part on the tank): grade = min(3, rarity + copies - 1).
// at = what one, two and three copies do, each line the whole effect and not what is added; bads = the same for the price, which grows more slowly. text and bad are the first of each.
export const MOST = 3;

// Index = shell.w, tank.w. Hearse, Anvil, Courier and Digger all start with the Mourner unless their class says otherwise.
// Taking the gun you carry once more raises its grade: it loads 12% (then 23%) faster, `more` is what else it gains, and the third copy adds 1 damage to bosses and heavy foes.
export const GUNS = [
  { key: 'mourner',  name: 'Mourner',       rarity: 0, text: 'The plain gun you came down with.', more: ['+1 shell', '+2 shells'] },
  { key: 'nail',     name: 'Nail',          rarity: 0, text: 'Very fast and dead straight. Never bounces.', more: ['+1 shell', '+2 shells'] },
  { key: 'scatter',  name: 'Scatter',       rarity: 0, text: 'Three pellets in a fan, spent after a short flight.', more: ['+1 pellet', '+2 pellets'] },
  { key: 'skipper',  name: 'Skipper',       rarity: 1, text: 'Slower, but goes on bouncing.', more: ['+1 bounce', '+2 bounces'] },
  { key: 'censer',   name: 'Censer',        rarity: 1, text: 'A slow pot of coals that bursts where it stops.', more: ['12% wider burst', '24% wider burst'] },
  { key: 'psalm',    name: 'Twin Psalm',    rarity: 1, text: 'Two barrels, two shells side by side.', more: ['+1 volley', '+2 volleys'] },
  { key: 'vigil',    name: 'Long Vigil',    rarity: 2, text: 'A long rifle. Its bolt goes through every foe in line. Very slow to load.', more: ['+1 damage', '+2 damage'] },
  { key: 'ashhose',  name: 'Ash Hose',      rarity: 1, text: 'A short breath of fire while you hold the trigger.', more: ['reaches 0.5 cells further', 'reaches 1 cell further'] },
  { key: 'mortar',   name: 'Grave Mortar',  rarity: 2, text: 'Lobs a bomb over walls to where you aim. Only a direct hit harms a hull.', more: ['+1 bomb', '+2 bombs'] },
  { key: 'splitbell',name: 'Splitbell',     rarity: 2, text: 'On its first bounce the shell breaks into three.', more: ['the pieces bounce once', 'the pieces bounce twice'] },
  { key: 'gaff',     name: 'Gaff',          rarity: 1, text: 'A barbed harpoon. Drags light foes to you and stuns heavy ones.', more: ['+1 damage to what it cannot drag', '+2 damage to what it cannot drag'] },
  { key: 'wicks',    name: 'Swarm of Wicks',rarity: 3, text: 'Three slow candles that seek the nearest foe.', more: ['+1 candle', '+2 candles'] },
  { key: 'gutter',   name: 'Gutter Blade',  rarity: 1, text: 'A round blade that runs along the first wall it meets, round corners too, for 2 s. It never cuts you.', more: ['0.8 s longer on the wall', '1.6 s longer on the wall'] },
  { key: 'shackle',  name: 'Shackle',       rarity: 1, text: 'Two shells with a chain between them. The chain cuts one foe on the way; a wall snaps it.', more: ['the chain cuts two', 'the chain cuts three'] },
  { key: 'winch',    name: 'Slow Winch',    rarity: 2, text: 'Hold to wind it, let go to shoot. Fully wound, after 0.9 s, the bolt does 3 damage and goes through foes.', more: ['winds 25% faster', 'winds 50% faster'] },
  { key: 'revenant', name: 'Revenant',      rarity: 2, text: 'After 6 cells its shell turns and comes home, through foes both ways. Catch it and the gun is loaded.', more: ['turns 1 cell later', 'turns 2 cells later'] },
  { key: 'glass',    name: 'Broken Window', rarity: 1, text: 'Three panes of glass. A pane that strikes a wall breaks into two slivers that bounce once more. They spare you.', more: ['+1 pane', '+2 panes'] },
];

// Passive arms work by themselves. A tank carries at most three; each further copy (up to three) raises the grade and cuts the wait by a quarter.
export const PASSIVES = [
  { key: 'rattle',   name: 'Rattle',        rarity: 0, at: ['A small gun on the roof shoots down one incoming shell or Mite every 7 s.', 'It shoots down one incoming shell or Mite every 5.3 s.', 'It shoots down one incoming shell or Mite every 3.9 s.'] },
  { key: 'flail',    name: 'Censer Chain',  rarity: 1, at: ['A burning weight circles the hull for 2 s in every 6 and breaks what it touches.', 'The weight circles for 2 s in every 4.5.', 'The weight circles for 2 s in every 3.4.'] },
  { key: 'crow',     name: 'Tin Crow',      rarity: 1, at: ['Every 5 s it flies at the nearest foe and jams its gun for 2 s.', 'Every 3.8 s it jams a gun for 2 s.', 'Every 2.8 s it jams a gun for 2 s.'] },
  { key: 'bellows',  name: 'Church Bellows',rarity: 1, at: ['Every 10 s a gust turns nearby shells away.', 'A gust every 7.5 s.', 'A gust every 5.6 s.'] },
  { key: 'lamp',     name: 'Watch Lamp',    rarity: 0, at: ['Shows hidden foes within 6 cells and slows them by 15%.', 'Shows hidden foes within 7.5 cells and slows them by 20%.', 'Shows hidden foes within 9 cells and slows them by 25%.'] },
  { key: 'dripper',  name: 'Dripper',       rarity: 0, at: ['Drops a small tar charge behind you every 7 s while you drive. It never harms the crew.', 'Drops a tar charge every 5.3 s.', 'Drops a tar charge every 3.9 s.'] },
  { key: 'mirror',   name: 'Back Mirror',   rarity: 2, at: ['A polished plate at the rear turns one shell every 10 s.', 'Turns one shell from behind every 7.5 s.', 'Turns one shell from behind every 5.6 s.'] },
  { key: 'stitcher', name: 'Stitcher',      rarity: 2, at: ['After 12 s without a hit it rivets on 1 armour. Once per mission.', 'After 9 s without a hit it rivets on 1 armour. Twice per mission.', 'After 6.8 s without a hit it rivets on 1 armour. Three times per mission.'] },
  { key: 'hive',     name: 'Iron Hive',     rarity: 1, at: ['Every 4 s two iron bees sting the nearest foe in sight. Three stings make one hit.', 'Two bees sting every 3 s. Three stings make one hit.', 'Three bees sting every 2.3 s. Three stings make one hit.'] },
  { key: 'toller',   name: 'Toller',        rarity: 1, at: ['A bell on the wing. Every 11 s its toll stuns foes within 3 cells for 0.8 s.', 'Every 8.3 s it stuns foes within 3.5 cells for 1.1 s.', 'Every 6.2 s it stuns foes within 4 cells for 1.4 s.'] },
  { key: 'magpie',   name: 'Tin Magpie',    rarity: 0, at: ['Fetches loose finds from up to 6 cells away and brings a spare shell every 15 s.', 'Fetches from 7.5 cells and brings a spare shell every 11.3 s.', 'Fetches from 9 cells and brings a spare shell every 8.4 s.'] },
  { key: 'hound',    name: 'Clockwork Hound', rarity: 2, at: ['Every 12 s it runs along the ground to the nearest foe and bursts there.', 'A hound every 9 s, with a 17% wider burst.', 'A hound every 6.8 s, with a 33% wider burst.'] },
  { key: 'spindle',  name: 'Spindle',       rarity: 2, at: ['A saw on a wire circles 1.6 cells out and cuts shells and light foes. It stops for 4 s after each cut.', 'The saw stops for only 3 s after each cut.', 'The saw stops for only 2.3 s after each cut.'] },
  { key: 'warden',   name: 'Warden',        rarity: 2, at: ['A small shield that flies to the side the next shell comes from. It stops one every 8 s, if it gets there in time.', 'It stops one shell every 6 s and flies a third faster.', 'It stops one shell every 4.5 s and flies two thirds faster.'] },
];

// pool: 'all' campaign and exploration, 'deep' exploration only. bads = the price, always shown on the card. team = only with a crew of two or more.
export const ITEMS = [
  { key: 'grease',   name: 'Axle Tallow',       rarity: 0, pool: 'all', at: ['+6% speed.', '+12% speed.', '+18% speed.'] },
  { key: 'casket',   name: 'Spare Casket',      rarity: 1, pool: 'all', at: ['+1 shell in the air.', '+2 shells in the air.', '+3 shells in the air.'] },
  { key: 'satchel',  name: 'Sapper Satchel',    rarity: 0, pool: 'all', at: ['+1 mine.', '+2 mines.', '+3 mines.'] },
  { key: 'wide',     name: 'Wide Grave',        rarity: 0, pool: 'all', at: ['+12% blast size.', '+24% blast size.', '+36% blast size.'] },
  { key: 'draught',  name: 'Bellows Draught',   rarity: 0, pool: 'all', at: ['+8% shell speed.', '+16% shell speed.', '+24% shell speed.'] },
  { key: 'echo',     name: 'Second Echo',       rarity: 2, pool: 'all', at: ['Shells bounce once more.', 'Shells bounce twice more.', 'Shells bounce three times more.'] },
  { key: 'ram',      name: 'Breaching Cap',     rarity: 1, pool: 'all', at: ['Each shell smashes through one crate.', 'Each shell smashes through two crates.', 'Each shell smashes through three crates.'] },
  { key: 'pull',     name: 'Hungry Soil',       rarity: 1, pool: 'all', at: ['Mines drag walking foes in.', 'Mines drag walking foes in twice as hard.', 'Mines drag walking foes in three times as hard.'] },
  { key: 'spare',    name: 'Rack by the Door',  rarity: 0, pool: 'all', at: ['Start with 2 spare shells.', 'Start with 4 spare shells.', 'Start with 6 spare shells.'] },
  { key: 'penny',    name: 'Returned Penny',    rarity: 1, pool: 'all', at: ['A kill with a bounced shell gives a spare shell.', 'A kill with a bounced shell gives 2 spare shells.', 'A kill with a bounced shell gives 3 spare shells.'] },
  { key: 'door',     name: 'Coffin Lid',        rarity: 2, pool: 'all', at: ['Every third mission or room fight starts with 1 extra armour.', 'Every second mission or room fight starts with 1 extra armour.', 'Every mission and room fight starts with 1 extra armour.'] },
  { key: 'rivets',   name: 'Paid in Rivets',    rarity: 2, pool: 'all', at: ['Your third kill in a fight gives 1 armour.', 'Your second kill in a fight gives 1 armour.', 'Your first kill in a fight gives 1 armour.'] },
  { key: 'casing',   name: 'Hard Casing',       rarity: 1, pool: 'all', at: ['Your shells survive their first clash with a foe shell.', 'Your shells survive two clashes with foe shells.', 'Your shells survive three clashes with foe shells.'] },
  { key: 'chill',    name: 'Grave Chill',       rarity: 1, pool: 'all', at: ['All foes reload 7% slower.', 'All foes reload 14% slower.', 'All foes reload 21% slower.'] },
  { key: 'oath',     name: "Widow's Oath",      rarity: 2, pool: 'all', team: true, at: ['If you fall, every ally still driving gets 1 armour.', 'If you fall, every ally still driving gets 1 armour and 3 spare shells.', 'If you fall, every ally still driving gets 2 armour and 3 spare shells.'] },
  { key: 'share',    name: 'Common Powder',     rarity: 0, pool: 'all', team: true, at: ['Your kills give allies a spare shell.', 'Your kills give allies 2 spare shells.', 'Your kills give allies 3 spare shells.'] },
  { key: 'gears',    name: 'Clock Gears',       rarity: 0, pool: 'all', at: ['-7% reload time.', '-14% reload time.', '-21% reload time.'] },
  { key: 'spurs',    name: 'Track Spurs',       rarity: 0, pool: 'all', at: ['Mud and water slow you half as much, and you slide half as far on ice.', 'Mud, water and ice trouble you a quarter as much.', 'Mud, water and ice trouble you an eighth as much.'] },
  { key: 'psalter',  name: 'Worn Psalter',      rarity: 1, pool: 'all', at: ['Your ability returns 15% sooner.', 'Your ability returns 28% sooner.', 'Your ability returns 38% sooner.'] },
  { key: 'thorns',   name: 'Thorn Skirt',       rarity: 1, pool: 'all', at: ['Losing armour throws nails at foes around you.', 'Losing armour throws nails that do 2 damage.', 'Losing armour throws nails that do 3 damage, up to 9 cells.'] },
  { key: 'tally',    name: 'Tally Bones',       rarity: 2, pool: 'all', at: ['Every fifth kill in a row without a miss loads a bursting shell.', 'Every fourth kill in a row without a miss loads a bursting shell.', 'Every third kill in a row without a miss loads a bursting shell.'] },
  { key: 'widowbell',name: 'Widow Bell',        rarity: 2, pool: 'all', at: ['Your first shell of a fight stuns every foe within 4 cells of its mark.', 'Your first shell of a fight stuns every foe within 5.5 cells, for 0.5 s longer.', 'Your first shell of a fight stuns every foe within 7 cells, for 1 s longer.'] },
  { key: 'saint',    name: 'Nameless Saint',    rarity: 3, pool: 'all', at: ['Once per run, a killing hit leaves you alive with 1 armour.', 'Twice per run, a killing hit leaves you alive with 1 armour.', 'Three times per run, a killing hit leaves you alive with 1 armour.'] },
  { key: 'crown',    name: 'Crown of Wicks',    rarity: 3, pool: 'all', at: ['Every kill sends a candle at the nearest foe.', 'Every kill sends 2 candles at the nearest foe.', 'Every kill sends 3 candles at the nearest foe.'] },
  { key: 'engine',   name: 'Second Heart',      rarity: 3, pool: 'all', at: ['Two ability charges.', 'Three ability charges.', 'Four ability charges.'] },
  // --- with a price
  { key: 'plate',    name: 'Church Door',       rarity: 1, pool: 'all',  at: ['+1 armour in every fight.', '+2 armour in every fight.', '+3 armour in every fight. You can carry 3.'], bads: ['-16% speed.', '-20% speed.', '-23% speed.'] },
  { key: 'racer',    name: 'Stripped Hull',     rarity: 1, pool: 'all',  at: ['+25% speed.', '+35% speed.', '+45% speed.'], bads: ['You can carry no armour.'] },
  { key: 'glut',     name: 'Glutton Breech',    rarity: 2, pool: 'all',  at: ['+2 shells in the air.', '+4 shells in the air.', '+6 shells in the air.'], bads: ['+20% reload time.', '+26% reload time.', '+30% reload time.'] },
  { key: 'hair',     name: 'Hair Trigger',      rarity: 1, pool: 'all',  at: ['-25% reload time.', '-36% reload time.', '-44% reload time.'], bads: ['Shells stray a little.', 'Shells stray a little more.'] },
  { key: 'fever',    name: 'Fever Coal',        rarity: 2, pool: 'deep', at: ['+30% shell speed, +10% speed.', '+45% shell speed, +16% speed.', '+60% shell speed, +22% speed.'], bads: ['Your own bounced shells home on you slightly.'] },
  { key: 'blind',    name: 'Blind Oracle',      rarity: 2, pool: 'deep', at: ['Secret walls and the whole floor plan are shown.', 'Secret walls and the whole floor plan are shown, and foes notice you 0.6 s later.', 'Secret walls and the whole floor plan are shown, foes notice you 1.2 s later, and your aim line is back.'], bads: ['No aim line.', 'No aim line.', ''] },
  { key: 'pact',     name: 'Bone Contract',     rarity: 3, pool: 'deep', at: ['+2 shells, +1 bounce, -15% reload time.', '+3 shells, +2 bounces, -24% reload time.', '+4 shells, +3 bounces, -30% reload time.'], bads: ['Every hit you survive removes a random item.'] },
  { key: 'magnet',   name: 'Iron Hunger',       rarity: 1, pool: 'deep', at: ['Pickups come to you.', 'Pickups come to you from 9 cells away.', 'Pickups come to you from the whole room.'], bads: ['So do mines, slowly.'] },
  { key: 'tithe',    name: 'Tithe Box',         rarity: 1, pool: 'deep', at: ['Twice as much scrap.', 'Two and a half times as much scrap.', 'Three times as much scrap.'], bads: ['Prices are 25% higher.', 'Prices are 32% higher.', 'Prices are 36% higher.'] },
  { key: 'candle',   name: 'Last Candle',       rarity: 2, pool: 'deep', at: ['With no armour left you reload 35% faster.', 'With no armour left you reload 55% faster.', 'With no armour left you reload 75% faster.'], bads: ['You start fights with 1 armour less.'] },
  { key: 'lead',     name: 'Lead Hymnal',       rarity: 1, pool: 'deep', at: ['Shells do 1 extra damage to bosses and heavy foes.', 'Shells do 2 extra damage to bosses and heavy foes.', 'Shells do 3 extra damage to bosses and heavy foes.'], bads: ['-15% shell speed.', '-20% shell speed.', '-23% shell speed.'] },
  { key: 'chainbox', name: 'Chained Reliquary', rarity: 2, pool: 'deep', at: ['One more passive arm fits.', 'One more passive arm fits, and all of them wait 12% less.', 'One more passive arm fits, and all of them wait 22% less.'], bads: ['Your turret turns with a delay.', 'Your turret turns with a shorter delay.', 'Your turret turns with a slight delay.'] },
  // --- exploration finds
  { key: 'map',      name: 'Sexton\'s Plan',    rarity: 0, pool: 'deep', at: ['Shows neighbouring rooms.', 'Shows the whole floor plan.', 'Shows the whole floor plan and its hidden rooms.'] },
  { key: 'key',      name: 'Ring of Keys',      rarity: 1, pool: 'deep', at: ['The first locked door on every floor opens freely.', 'The first two locked doors on every floor open freely.', 'The first three locked doors on every floor open freely.'] },
  { key: 'canary',   name: 'Dead Canary',       rarity: 1, pool: 'deep', at: ['Falls silent near a hidden wall.', 'Falls silent within 11 cells of a hidden wall.', 'Falls silent in any room with a hidden wall.'] },
  { key: 'alms',     name: 'Alms Bowl',         rarity: 0, pool: 'deep', at: ['+1 scrap from every room.', '+2 scrap from every room.', '+3 scrap from every room.'] },
  { key: 'shroud',   name: 'Borrowed Shroud',   rarity: 2, pool: 'deep', at: ['Foes notice you 1 s later on entering a room.', 'Foes notice you 1.7 s later on entering a room.', 'Foes notice you 2.4 s later on entering a room.'] },
  { key: 'root',     name: 'Root of the Drowned', rarity: 2, pool: 'deep', at: ['Clearing a room without a hit has a chance to restore armour.', 'Clearing a room without a hit restores armour more often than not.', 'Clearing a room without a hit restores armour nearly every time.'] },
  { key: 'lantern',  name: 'Unlit Lantern',     rarity: 3, pool: 'deep', at: ['Fallen allies return at the next room; alone, it burns once to save you.', 'Fallen allies return at the next room; alone, it burns twice to save you.', 'Fallen allies return at the next room; alone, it burns three times to save you.'] },
  // --- stranger things
  { key: 'metronome',name: "Dead Man's Metronome", rarity: 1, pool: 'all', at: ['After every fourth shot the gun is loaded at once.', 'After every third shot the gun is loaded at once.', 'After every second shot the gun is loaded at once.'] },
  { key: 'splint',   name: 'Splinter Box',      rarity: 0, pool: 'all', at: ['A crate you break throws 2 nails at foes nearby.', 'A crate you break throws 4 nails at foes nearby.', 'A crate you break throws 6 nails at foes nearby.'] },
  { key: 'kneel',    name: 'Kneeling Stone',    rarity: 0, pool: 'all', at: ['After 1 s at rest you reload 25% faster.', 'After 1 s at rest you reload 40% faster.', 'After 1 s at rest you reload 55% faster.'] },
  { key: 'cinders',  name: 'Cinder Hem',        rarity: 1, pool: 'all', at: ['Your ability leaves burning ground behind you for 2 s.', 'Your ability leaves burning ground behind you for 2.5 s, and the fire bites a third faster.', 'Your ability leaves burning ground behind you for 3 s, and the fire bites two thirds faster.'] },
  { key: 'lastword', name: 'Last Word',         rarity: 1, pool: 'all', at: ['The last shell you can have in the air bursts where it strikes.', 'The last shell you can have in the air bursts 25% wider.', 'The last shell you can have in the air bursts 50% wider.'] },
  { key: 'twin',     name: 'Shy Twin',          rarity: 2, pool: 'all', at: ['Each shot also throws a pellet out behind you.', 'Each shot also throws 2 pellets out behind you.', 'Each shot also throws 3 pellets out behind you.'] },
  { key: 'moth',     name: 'Moth Jar',          rarity: 1, pool: 'all', at: ['Foe shells within 2.5 cells of you fly 18% slower.', 'Foe shells within 2.5 cells of you fly 28% slower.', 'Foe shells within 2.5 cells of you fly 36% slower.'] },
  { key: 'poacher',  name: "Poacher's Spade",   rarity: 0, pool: 'all', at: ['Foe mines within 1.4 cells of you become yours.', 'Foe mines within 2.2 cells of you become yours.', 'Foe mines within 3 cells of you become yours.'] },
  { key: 'hourglass',name: 'Cracked Hourglass', rarity: 3, pool: 'all', at: ['Every kill slows time for the other foes for 0.7 s.', 'Every kill slows time for the other foes for 1.1 s.', 'Every kill slows time for the other foes for 1.5 s.'] },
  { key: 'needle',   name: 'Compass Needle',    rarity: 2, pool: 'all', at: ['Your shells lean a little towards a foe within 5 cells.', 'Your shells lean towards a foe within 5 cells.', 'Your shells lean hard towards a foe within 5 cells.'] },
  { key: 'die',      name: 'Crooked Die',       rarity: 1, pool: 'all', at: ['One shot in four loads the gun at once.', 'One shot in three loads the gun at once.', 'Nearly every second shot loads the gun at once.'], bads: ['One shot in twelve is a dud.', 'One shot in eleven is a dud.', 'One shot in ten is a dud.'] },
  { key: 'nerves',   name: 'Raw Nerves',        rarity: 1, pool: 'all', at: ['A foe shell that passes within half a cell loads your gun at once.', 'A foe shell that passes within 0.8 cells loads your gun at once.', 'A foe shell that passes within 0.8 cells loads your gun at once and gives a spare shell.'], bads: ['1 mine less.'] },
  { key: 'drum',     name: 'War Drum',          rarity: 2, pool: 'all', at: ['The whole crew reloads 15% faster.', 'The whole crew reloads 26% faster.', 'The whole crew reloads 36% faster.'], bads: ['Foes reload 6% faster.', 'Foes reload 9% faster.', 'Foes reload 11% faster.'] },
  { key: 'leech',    name: 'Leech Jar',         rarity: 2, pool: 'all', at: ['Every fourth kill in a fight gives 1 armour.', 'Every third kill in a fight gives 1 armour.', 'Every second kill in a fight gives 1 armour.'], bads: ['1 shell less in the air.'] },
  { key: 'ledger',   name: 'Grave Ledger',      rarity: 1, pool: 'deep', at: ['You reload 1% faster for every 2 scrap you carry, up to 20%.', 'You reload 1% faster for every 2 scrap you carry, up to 32%.', 'You reload 1% faster for every 2 scrap you carry, up to 44%.'] },
  { key: 'dowser',   name: 'Dowsing Chain',     rarity: 0, pool: 'deep', at: ['Hidden walls fall when you drive up to them.', 'Hidden walls fall when you drive up to them, and each drops 4 scrap.', 'Hidden walls fall when you drive up to them, and each drops 8 scrap.'] },
  { key: 'pawn',     name: 'Pawn Ticket',       rarity: 1, pool: 'deep', at: ['Prices are 25% lower.', 'Prices are 40% lower.', 'Prices are 50% lower.'], bads: ['You find 15% less scrap.', 'You find 20% less scrap.', 'You find 23% less scrap.'] },
  { key: 'bread',    name: 'Funeral Bread',     rarity: 0, pool: 'deep', at: ['Clearing a room readies your ability and gives 1 spare shell.', 'Clearing a room readies your ability and gives 2 spare shells.', 'Clearing a room readies your ability and gives 3 spare shells.'] },
];
for (const q of ITEMS) { q.max = MOST; if (q.bads) q.bad = q.bads[0]; }
for (const q of [...ITEMS, ...PASSIVES]) q.text = q.at[0];
for (const q of GUNS) q.at = [q.text, `Loads 12% faster, ${q.more[0]}.`, `Loads 23% faster, ${q.more[1]}, +1 damage to bosses and heavy foes.`];

const LISTS = { w: GUNS, p: PASSIVES, r: ITEMS };
/**
 * What a gun ('w'), passive arm ('p') or item ('r') says to someone who carries `copies` of it: with none its plain text, else what it does now and what the
 * next copy makes of it. offer = it lies before them ("With this"), else it hangs on the hull ("One more"). brings = copies it brings: a gun laid down keeps its grade.
 */
export function textFor(kind, i, copies = 0, offer = false, brings = 1) {
  const q = LISTS[kind]?.[i], n = Math.max(0, Math.min(MOST, copies | 0)); if (!q) return '';
  if (!n) return brings < 2 ? q.text : (kind === 'w' ? q.text + ' ' : '') + q.at[Math.min(MOST, brings) - 1];
  const next = n < MOST ? `${offer ? 'With this' : 'One more'}: ${q.at[Math.min(MOST, n + brings) - 1]}` : '';
  if (kind === 'w') return [q.text, n > 1 && `Now: ${q.at[n - 1]}`, next].filter(Boolean).join(' ');
  return next ? `Now: ${q.at[n - 1]} ${next}` : q.at[n - 1];
}
/** The price of an item in so many copies, '' when it has none (any more). */
export const badFor = (i, copies = 1) => { const b = ITEMS[i]?.bads; return b ? b[Math.min(b.length, Math.max(1, copies | 0)) - 1] : ''; };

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
  { key: 'doubletime',a: 'metronome', b: 'gears',    name: 'Double Time',      text: 'The shot on the metronome\'s beat costs no shell.' },
  { key: 'kennel',    a: 'hound',     b: 'leech',    name: 'The Kennel',       text: 'Two hounds run at once.' },
  { key: 'nightgarden',a: 'hive',     b: 'moth',     name: 'Night Garden',     text: 'What the bees sting crawls for 2 s.' },
  { key: 'chaingang', a: 'shackle',   b: 'toller',   name: 'Chain Gang',       text: 'The chain sweeps foe shells out of the air.' },
  { key: 'homecoming',a: 'revenant',  b: 'needle',   name: 'Homecoming',       text: 'A shell you catch gives a spare shell.' },
];

// Class abilities (Q or Shift, left bumper, touch button). crew = who drives; two sentences at most on the card.
export const CREWS = [
  { cls: 0, crew: 'Odile Varn, undertaker',       says: 'Mind your head. Everyone does, eventually.', skill: 'Procession', cool: 14, text: 'For 3 s you and allies within 5 cells reload twice as fast.', perk: 'The first kill of a fight gives you a spare shell.' },
  { cls: 1, crew: 'Bram Tollgate, bellfounder',   says: 'If it stops moving, I was right to hit it.', skill: 'Ram',        cool: 11, text: 'Charge 4 cells. Crushes foes and crates, and shells break on the plough.', perk: 'Armour takes one hit in every fight.' },
  { cls: 2, crew: 'Wren Askew, dispatch rider',   says: 'Letter for you. No return address.',         skill: 'Slip',       cool: 10,  text: 'Dash 3 cells. Nothing can hit you on the way.', perk: 'Reloads 30% faster while driving flat out.' },
  { cls: 3, crew: 'Old Marrow, gravedigger',      says: 'I have dug better holes for worse people.',  skill: 'Burrow',     cool: 12, text: 'Go under for 1.5 s, leave a mine, and come up where you steer.', perk: 'Larger blasts. With no mines left, the mine button sets yours off.' },
];
