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

// Index = shell.w, tank.w. Every tank starts with the first unless its class says otherwise.
// Taking the gun you carry once more raises its grade: it loads 12% (then 23%) faster, `more` is what else it gains, and the third copy adds 1 damage to bosses and heavy foes.
export const GUNS = [
  { key: 'mourner',  name: '75 mm Gun', rarity: 0, text: 'The gun your tank left the works with.', more: ['+1 shell', '+2 shells'] },
  { key: 'nail',     name: '57 mm Long Gun', rarity: 0, text: 'High-velocity solid shot. Very fast and dead straight. Never ricochets.', more: ['+1 shell', '+2 shells'] },
  { key: 'scatter',  name: 'Canister Gun', rarity: 0, text: 'Three slugs in a fan, spent after a short flight.', more: ['+1 slug', '+2 slugs'] },
  { key: 'skipper',  name: 'Round-Nose Shot', rarity: 1, text: 'Blunt shot from a low-pressure gun. Slower, but it goes on ricocheting.', more: ['+1 ricochet', '+2 ricochets'] },
  { key: 'censer',   name: '95 mm Howitzer', rarity: 1, text: 'A slow high-explosive shell that bursts where it strikes.', more: ['12% wider burst', '24% wider burst'] },
  { key: 'psalm',    name: 'Twin 37 mm', rarity: 1, text: 'Two barrels, two shells side by side.', more: ['+1 volley', '+2 volleys'] },
  { key: 'vigil',    name: '88 mm Long Gun', rarity: 2, text: 'A long heavy gun. Its shot goes through every enemy in line. Very slow to load.', more: ['+1 damage', '+2 damage'] },
  { key: 'ashhose',  name: 'Flamethrower', rarity: 1, text: 'A short jet of burning fuel while you hold the trigger.', more: ['reaches 0.5 cells further', 'reaches 1 cell further'] },
  { key: 'mortar',   name: 'Bomb Mortar', rarity: 2, text: 'Lobs a bomb over walls to where you aim. Only a direct hit harms a hull.', more: ['+1 bomb', '+2 bombs'] },
  { key: 'splitbell',name: 'Segment Shell', rarity: 2, text: 'On its first ricochet the shell breaks into three.', more: ['the pieces ricochet once', 'the pieces ricochet twice'] },
  { key: 'gaff',     name: 'Hook Gun', rarity: 1, text: 'Fires a hook on a steel cable. Drags light enemies to you and stuns heavy ones.', more: ['+1 damage to what it cannot drag', '+2 damage to what it cannot drag'] },
  { key: 'wicks',    name: 'Homing Rockets', rarity: 3, text: 'Three slow rockets that seek the nearest enemy.', more: ['+1 rocket', '+2 rockets'] },
  { key: 'gutter',   name: 'Rocket Wheel', rarity: 1, text: 'A rocket-driven steel wheel. It runs along the first wall it meets, round corners too, for 2 s. It never harms you.', more: ['0.8 s longer on the wall', '1.6 s longer on the wall'] },
  { key: 'shackle',  name: 'Chain Shot', rarity: 1, text: 'Two shot with a chain between them. The chain cuts one enemy on the way; a wall snaps it.', more: ['the chain cuts two', 'the chain cuts three'] },
  { key: 'winch',    name: 'High-Pressure Gun', rarity: 2, text: 'Hold to build pressure, let go to fire. At full pressure, after 0.9 s, the shot does 3 damage and goes through enemies.', more: ['builds pressure 25% faster', 'builds pressure 50% faster'] },
  { key: 'revenant', name: 'Cable Shot', rarity: 2, text: 'A steel shot on a cable. After 6 cells the drum hauls it back, through enemies both ways. Catch it and the gun is loaded.', more: ['turns 1 cell later', 'turns 2 cells later'] },
  { key: 'glass',    name: 'Splinter Shells', rarity: 1, text: 'Three thin-walled shells. One that strikes a wall breaks into two splinters that ricochet once more. They spare you.', more: ['+1 shell a shot', '+2 shells a shot'] },
];

// Passive arms work by themselves. A tank carries at most three; each further copy (up to three) raises the grade and cuts the wait by a quarter.
export const PASSIVES = [
  { key: 'rattle',   name: 'Roof Machine Gun', rarity: 0, at: ['It shoots down one incoming shell or tracked charge every 7 s.', 'It shoots down one incoming shell or tracked charge every 5.3 s.', 'It shoots down one incoming shell or tracked charge every 3.9 s.'] },
  { key: 'flail',    name: 'Chain Flail', rarity: 1, at: ['A steel weight on a chain swings round the hull for 2 s in every 6 and breaks what it touches.', 'The weight swings for 2 s in every 4.5.', 'The weight swings for 2 s in every 3.4.'] },
  { key: 'crow',     name: 'Radio Plane', rarity: 1, at: ['Every 5 s it dives at the nearest enemy and jams its gun for 2 s.', 'Every 3.8 s it jams a gun for 2 s.', 'Every 2.8 s it jams a gun for 2 s.'] },
  { key: 'bellows',  name: 'Blast Charges', rarity: 1, at: ['Every 10 s a blast turns nearby shells away.', 'A blast every 7.5 s.', 'A blast every 5.6 s.'] },
  { key: 'lamp',     name: 'Searchlight', rarity: 0, at: ['Lights up hidden enemies within 6 cells and slows them by 15%.', 'Lights up hidden enemies within 7.5 cells and slows them by 20%.', 'Lights up hidden enemies within 9 cells and slows them by 25%.'] },
  { key: 'dripper',  name: 'Sticky Bombs', rarity: 0, at: ['Drops a small sticky bomb behind you every 7 s while you drive. It never harms the crew.', 'Drops a sticky bomb every 5.3 s.', 'Drops a sticky bomb every 3.9 s.'] },
  { key: 'mirror',   name: 'Rear Deflector', rarity: 2, at: ['A sloped plate at the rear turns one shell every 10 s.', 'Turns one shell from behind every 7.5 s.', 'Turns one shell from behind every 5.6 s.'] },
  { key: 'stitcher', name: 'Field Welder', rarity: 2, at: ['After 12 s without a hit the crew welds on 1 armour. Once per mission.', 'After 9 s without a hit the crew welds on 1 armour. Twice per mission.', 'After 6.8 s without a hit the crew welds on 1 armour. Three times per mission.'] },
  { key: 'hive',     name: 'Light Rocket Rack', rarity: 1, at: ['Every 4 s two small rockets go for the nearest enemy in sight. Three of them make one hit.', 'Two rockets every 3 s. Three of them make one hit.', 'Three rockets every 2.3 s. Three of them make one hit.'] },
  { key: 'toller',   name: 'Concussion Thrower', rarity: 1, at: ['Every 11 s its grenades stun enemies within 3 cells for 0.8 s.', 'Every 8.3 s it stuns enemies within 3.5 cells for 1.1 s.', 'Every 6.2 s it stuns enemies within 4 cells for 1.4 s.'] },
  { key: 'magpie',   name: 'Cargo Crane', rarity: 0, at: ['Fetches loose finds from up to 6 cells away and hands up a spare shell every 15 s.', 'Fetches from 7.5 cells and hands up a spare shell every 11.3 s.', 'Fetches from 9 cells and hands up a spare shell every 8.4 s.'] },
  { key: 'hound',    name: 'Tracked Charge', rarity: 2, at: ['Every 12 s a small tracked charge drives to the nearest enemy and bursts there.', 'A charge every 9 s, with a 17% wider burst.', 'A charge every 6.8 s, with a 33% wider burst.'] },
  { key: 'spindle',  name: 'Wire Plane', rarity: 2, at: ['A small motor plane on a steel wire circles 1.6 cells out and cuts shells and light enemies. It stops for 4 s after each cut.', 'The plane stops for only 3 s after each cut.', 'The plane stops for only 2.3 s after each cut.'] },
  { key: 'warden',   name: 'Swinging Shield', rarity: 2, at: ['A plate on an arm that swings to the side the next shell comes from. It stops one every 8 s, if it gets there in time.', 'It stops one shell every 6 s and swings a third faster.', 'It stops one shell every 4.5 s and swings two thirds faster.'] },
];

// pool: 'all' campaign and exploration, 'deep' exploration only. bads = the price, always shown on the card. team = only with a crew of two or more.
export const ITEMS = [
  { key: 'grease',   name: 'Axle Grease', rarity: 0, pool: 'all', at: ['+6% speed.', '+12% speed.', '+18% speed.'] },
  { key: 'casket',   name: 'Ready Rack', rarity: 1, pool: 'all', at: ['+1 shell in the air.', '+2 shells in the air.', '+3 shells in the air.'] },
  { key: 'satchel',  name: 'Mine Rack', rarity: 0, pool: 'all', at: ['+1 mine.', '+2 mines.', '+3 mines.'] },
  { key: 'wide',     name: 'Larger Charges', rarity: 0, pool: 'all', at: ['+12% blast size.', '+24% blast size.', '+36% blast size.'] },
  { key: 'draught',  name: 'Stronger Propellant', rarity: 0, pool: 'all', at: ['+8% shell speed.', '+16% shell speed.', '+24% shell speed.'] },
  { key: 'echo',     name: 'Hardened Shot', rarity: 2, pool: 'all', at: ['Shells ricochet once more.', 'Shells ricochet twice more.', 'Shells ricochet three times more.'] },
  { key: 'ram',      name: 'Penetrating Cap', rarity: 1, pool: 'all', at: ['Each shell smashes through one crate.', 'Each shell smashes through two crates.', 'Each shell smashes through three crates.'] },
  { key: 'pull',     name: 'Snare Cables', rarity: 1, pool: 'all', at: ['Mines catch passing enemies on cables and drag them in.', 'Mines drag passing enemies in twice as hard.', 'Mines drag passing enemies in three times as hard.'] },
  { key: 'spare',    name: 'Spare Shells', rarity: 0, pool: 'all', at: ['Start with 2 spare shells.', 'Start with 4 spare shells.', 'Start with 6 spare shells.'] },
  { key: 'penny',    name: 'Firing Table', rarity: 1, pool: 'all', at: ['A kill with a ricochet gives a spare shell.', 'A kill with a ricochet gives 2 spare shells.', 'A kill with a ricochet gives 3 spare shells.'] },
  { key: 'door',     name: 'Spare Track Links', rarity: 2, pool: 'all', at: ['Every third mission or room fight starts with 1 extra armour.', 'Every second mission or room fight starts with 1 extra armour.', 'Every mission and room fight starts with 1 extra armour.'] },
  { key: 'rivets',   name: 'Salvaged Plate', rarity: 2, pool: 'all', at: ['Your third kill in a fight gives 1 armour.', 'Your second kill in a fight gives 1 armour.', 'Your first kill in a fight gives 1 armour.'] },
  { key: 'casing',   name: 'Hardened Casing', rarity: 1, pool: 'all', at: ['Your shells survive their first clash with an enemy shell.', 'Your shells survive two clashes with enemy shells.', 'Your shells survive three clashes with enemy shells.'] },
  { key: 'chill',    name: 'Radio Jammer', rarity: 1, pool: 'all', at: ['All enemies reload 7% slower.', 'All enemies reload 14% slower.', 'All enemies reload 21% slower.'] },
  { key: 'oath',     name: 'Distress Flares', rarity: 2, pool: 'all', team: true, at: ['If you are knocked out, every ally still driving gets 1 armour.', 'If you are knocked out, every ally still driving gets 1 armour and 3 spare shells.', 'If you are knocked out, every ally still driving gets 2 armour and 3 spare shells.'] },
  { key: 'share',    name: 'Shared Ammunition', rarity: 0, pool: 'all', team: true, at: ['Your kills give allies a spare shell.', 'Your kills give allies 2 spare shells.', 'Your kills give allies 3 spare shells.'] },
  { key: 'gears',    name: 'Loading Tray', rarity: 0, pool: 'all', at: ['-7% reload time.', '-14% reload time.', '-21% reload time.'] },
  { key: 'spurs',    name: 'Track Grousers', rarity: 0, pool: 'all', at: ['Mud and water slow you half as much, and you slide half as far on ice.', 'Mud, water and ice trouble you a quarter as much.', 'Mud, water and ice trouble you an eighth as much.'] },
  { key: 'psalter',  name: 'Field Manual', rarity: 1, pool: 'all', at: ['Your ability returns 15% sooner.', 'Your ability returns 28% sooner.', 'Your ability returns 38% sooner.'] },
  { key: 'thorns',   name: 'Side Charges', rarity: 1, pool: 'all', at: ['Losing armour sets off charges that throw fragments at enemies around you.', 'Losing armour throws fragments that do 2 damage.', 'Losing armour throws fragments that do 3 damage, up to 9 cells.'] },
  { key: 'tally',    name: 'Kill Rings', rarity: 2, pool: 'all', at: ['Every fifth kill in a row without a miss loads a high-explosive shell.', 'Every fourth kill in a row without a miss loads a high-explosive shell.', 'Every third kill in a row without a miss loads a high-explosive shell.'] },
  { key: 'widowbell',name: 'Concussion Shell', rarity: 2, pool: 'all', at: ['Your first shell of a fight stuns every enemy within 4 cells of its mark.', 'Your first shell of a fight stuns every enemy within 5.5 cells, for 0.5 s longer.', 'Your first shell of a fight stuns every enemy within 7 cells, for 1 s longer.'] },
  { key: 'saint',    name: 'Wet Stowage', rarity: 3, pool: 'all', at: ['Once per run, a killing hit leaves you alive with 1 armour.', 'Twice per run, a killing hit leaves you alive with 1 armour.', 'Three times per run, a killing hit leaves you alive with 1 armour.'] },
  { key: 'crown',    name: 'Rocket Rails', rarity: 3, pool: 'all', at: ['Every kill fires a rocket at the nearest enemy.', 'Every kill fires 2 rockets at the nearest enemy.', 'Every kill fires 3 rockets at the nearest enemy.'] },
  { key: 'engine',   name: 'Auxiliary Engine', rarity: 3, pool: 'all', at: ['Two ability charges.', 'Three ability charges.', 'Four ability charges.'] },
  // --- with a price
  { key: 'plate',    name: 'Add-on Armour', rarity: 1, pool: 'all',  at: ['+1 armour in every fight.', '+2 armour in every fight.', '+3 armour in every fight. You can carry 3.'], bads: ['-16% speed.', '-20% speed.', '-23% speed.'] },
  { key: 'racer',    name: 'Stripped Hull', rarity: 1, pool: 'all',  at: ['+25% speed.', '+35% speed.', '+45% speed.'], bads: ['You can carry no armour.'] },
  { key: 'glut',     name: 'Drum Loader', rarity: 2, pool: 'all',  at: ['+2 shells in the air.', '+4 shells in the air.', '+6 shells in the air.'], bads: ['+20% reload time.', '+26% reload time.', '+30% reload time.'] },
  { key: 'hair',     name: 'Light Trigger', rarity: 1, pool: 'all',  at: ['-25% reload time.', '-36% reload time.', '-44% reload time.'], bads: ['Shells stray a little.', 'Shells stray a little more.'] },
  { key: 'fever',    name: 'Overdriven Magneto', rarity: 2, pool: 'deep', at: ['+30% shell speed, +10% speed.', '+45% shell speed, +16% speed.', '+60% shell speed, +22% speed.'], bads: ['Its field draws your own ricochets to you slightly.'] },
  { key: 'blind',    name: 'Sound-Ranging Set', rarity: 2, pool: 'deep', at: ['Shows the whole map. Tells you when a room has a hidden wall.', 'Shows the whole map. Tells you of hidden walls, and enemies notice you 0.6 s later.', 'Shows the whole map. Tells you of hidden walls, enemies notice you 1.2 s later, and your aim line is back.'], bads: ['No aim line.', 'No aim line.', ''] },
  { key: 'pact',     name: 'Outside Racks', rarity: 3, pool: 'deep', at: ['+2 shells, +1 ricochet, -15% reload time.', '+3 shells, +2 ricochets, -24% reload time.', '+4 shells, +3 ricochets, -30% reload time.'], bads: ['Every hit you survive destroys a random item.'] },
  { key: 'magnet',   name: 'Electromagnet', rarity: 1, pool: 'deep', at: ['Pickups come to you.', 'Pickups come to you from 9 cells away.', 'Pickups come to you from the whole room.'], bads: ['So do mines, slowly.'] },
  { key: 'tithe',    name: 'Salvage Contract', rarity: 1, pool: 'deep', at: ['Twice as much scrap.', 'Two and a half times as much scrap.', 'Three times as much scrap.'], bads: ['Prices are 25% higher.', 'Prices are 32% higher.', 'Prices are 36% higher.'] },
  { key: 'candle',   name: 'Open Hatches', rarity: 2, pool: 'deep', at: ['With no armour left you reload 35% faster.', 'With no armour left you reload 55% faster.', 'With no armour left you reload 75% faster.'], bads: ['You start fights with 1 armour less.'] },
  { key: 'lead',     name: 'Tungsten Shot', rarity: 1, pool: 'deep', at: ['Shells do 1 extra damage to bosses and heavy enemies.', 'Shells do 2 extra damage to bosses and heavy enemies.', 'Shells do 3 extra damage to bosses and heavy enemies.'], bads: ['-15% shell speed.', '-20% shell speed.', '-23% shell speed.'] },
  { key: 'chainbox', name: 'Equipment Rack', rarity: 2, pool: 'deep', at: ['One more passive arm fits.', 'One more passive arm fits, and all of them wait 12% less.', 'One more passive arm fits, and all of them wait 22% less.'], bads: ['Your turret turns with a delay.', 'Your turret turns with a shorter delay.', 'Your turret turns with a slight delay.'] },
  // --- exploration finds
  { key: 'map',      name: 'Map Case', rarity: 0, pool: 'deep', at: ['Shows neighbouring rooms.', 'Shows the whole map.', 'Shows the whole map. Tells you when a room has a hidden wall.'] },
  { key: 'key',      name: 'Bolt Cutters', rarity: 1, pool: 'deep', at: ['The first locked door on every level opens freely.', 'The first two locked doors on every level open freely.', 'The first three locked doors on every level open freely.'] },
  { key: 'canary',   name: 'Mine Detector', rarity: 1, pool: 'deep', at: ['Signals near a hidden wall.', 'Signals within 11 cells of a hidden wall.', 'Signals in any room with a hidden wall.'] },
  { key: 'alms',     name: 'Scrap Bucket', rarity: 0, pool: 'deep', at: ['+1 scrap from every room.', '+2 scrap from every room.', '+3 scrap from every room.'] },
  { key: 'shroud',   name: 'Camouflage Net', rarity: 2, pool: 'deep', at: ['Enemies notice you 1 s later on entering a room.', 'Enemies notice you 1.7 s later on entering a room.', 'Enemies notice you 2.4 s later on entering a room.'] },
  { key: 'root',     name: 'Toolbox', rarity: 2, pool: 'deep', at: ['Clearing a room without a hit has a chance to restore armour.', 'Clearing a room without a hit restores armour more often than not.', 'Clearing a room without a hit restores armour nearly every time.'] },
  { key: 'lantern',  name: 'Fire Extinguisher', rarity: 3, pool: 'deep', at: ['Puts out one fatal fire: saves you from death once.', 'Saves you from death twice.', 'Saves you from death three times.'] },
  // --- stranger things
  { key: 'metronome',name: 'Clip Feed', rarity: 1, pool: 'all', at: ['After every fourth shot the gun is loaded at once.', 'After every third shot the gun is loaded at once.', 'After every second shot the gun is loaded at once.'] },
  { key: 'splint',   name: 'Splinter Charges', rarity: 0, pool: 'all', at: ['A crate you break throws 2 splinters at enemies nearby.', 'A crate you break throws 4 splinters at enemies nearby.', 'A crate you break throws 6 splinters at enemies nearby.'] },
  { key: 'kneel',    name: 'Steadying Jacks', rarity: 0, pool: 'all', at: ['After 1 s at rest you reload 25% faster.', 'After 1 s at rest you reload 40% faster.', 'After 1 s at rest you reload 55% faster.'] },
  { key: 'cinders',  name: 'Fuel Dump Valve', rarity: 1, pool: 'all', at: ['Your ability leaves burning ground behind you for 2 s.', 'Your ability leaves burning ground behind you for 2.5 s, and the fire bites a third faster.', 'Your ability leaves burning ground behind you for 3 s, and the fire bites two thirds faster.'] },
  { key: 'lastword', name: 'High-Explosive Reserve', rarity: 1, pool: 'all', at: ['The last shell you can have in the air bursts where it strikes.', 'The last shell you can have in the air bursts 25% wider.', 'The last shell you can have in the air bursts 50% wider.'] },
  { key: 'twin',     name: 'Rear Gun', rarity: 2, pool: 'all', at: ['Each shot also fires a slug out behind you.', 'Each shot also fires 2 slugs out behind you.', 'Each shot also fires 3 slugs out behind you.'] },
  { key: 'moth',     name: 'Wire Screens', rarity: 1, pool: 'all', at: ['Enemy shells within 2.5 cells of you fly 18% slower.', 'Enemy shells within 2.5 cells of you fly 28% slower.', 'Enemy shells within 2.5 cells of you fly 36% slower.'] },
  { key: 'poacher',  name: 'Mine-Lifting Kit', rarity: 0, pool: 'all', at: ['Enemy mines within 1.4 cells of you become yours.', 'Enemy mines within 2.2 cells of you become yours.', 'Enemy mines within 3 cells of you become yours.'] },
  { key: 'hourglass',name: 'Dazzle Flares', rarity: 3, pool: 'all', at: ['Every kill dazzles the other enemies and slows them for 0.7 s.', 'Every kill dazzles the other enemies and slows them for 1.1 s.', 'Every kill dazzles the other enemies and slows them for 1.5 s.'] },
  { key: 'needle',   name: 'Guiding Fins', rarity: 2, pool: 'all', at: ['Your shells lean a little towards an enemy within 5 cells.', 'Your shells lean towards an enemy within 5 cells.', 'Your shells lean hard towards an enemy within 5 cells.'] },
  { key: 'die',      name: 'Captured Ammunition', rarity: 1, pool: 'all', at: ['One shot in four loads the gun at once.', 'One shot in three loads the gun at once.', 'Nearly every second shot loads the gun at once.'], bads: ['One shot in twelve is a dud.', 'One shot in eleven is a dud.', 'One shot in ten is a dud.'] },
  { key: 'nerves',   name: 'Alert Loader', rarity: 1, pool: 'all', at: ['An enemy shell that passes within half a cell loads your gun at once.', 'An enemy shell that passes within 0.8 cells loads your gun at once.', 'An enemy shell that passes within 0.8 cells loads your gun at once and gives a spare shell.'], bads: ['1 mine less.'] },
  { key: 'drum',     name: 'Command Radio', rarity: 2, pool: 'all', at: ['The whole crew reloads 15% faster.', 'The whole crew reloads 26% faster.', 'The whole crew reloads 36% faster.'], bads: ['Enemies listen in and reload 6% faster.', 'Enemies listen in and reload 9% faster.', 'Enemies listen in and reload 11% faster.'] },
  { key: 'leech',    name: 'Cutting Torch', rarity: 2, pool: 'all', at: ['Every fourth kill in a fight gives 1 armour.', 'Every third kill in a fight gives 1 armour.', 'Every second kill in a fight gives 1 armour.'], bads: ['1 shell less in the air.'] },
  { key: 'ledger',   name: 'Spare Parts Bin', rarity: 1, pool: 'deep', at: ['You reload 1% faster for every 2 scrap you carry, up to 20%.', 'You reload 1% faster for every 2 scrap you carry, up to 32%.', 'You reload 1% faster for every 2 scrap you carry, up to 44%.'] },
  { key: 'dowser',   name: 'Breaching Charge', rarity: 0, pool: 'deep', at: ['Hidden walls fall when you drive up to them.', 'Hidden walls fall when you drive up to them, and each drops 4 scrap.', 'Hidden walls fall when you drive up to them, and each drops 8 scrap.'] },
  { key: 'pawn',     name: 'Requisition Slips', rarity: 1, pool: 'deep', at: ['Prices are 25% lower.', 'Prices are 40% lower.', 'Prices are 50% lower.'], bads: ['You find 15% less scrap.', 'You find 20% less scrap.', 'You find 23% less scrap.'] },
  { key: 'bread',    name: 'Field Rations', rarity: 0, pool: 'deep', at: ['Clearing a room readies your ability and gives 1 spare shell.', 'Clearing a room readies your ability and gives 2 spare shells.', 'Clearing a room readies your ability and gives 3 spare shells.'] },
];
for (const q of ITEMS) { q.max = MOST; if (q.bads) q.bad = q.bads[0]; }
for (const q of [...ITEMS, ...PASSIVES]) q.text = q.at[0];
for (const q of GUNS) q.at = [q.text, `Loads 12% faster, ${q.more[0]}.`, `Loads 23% faster, ${q.more[1]}, +1 damage to bosses and heavy enemies.`];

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
  { key: 'tollhouse', a: 'widowbell', b: 'echo',     name: 'Rolling Concussion', text: 'Every ricochet slows enemies near it.' },
  { key: 'funeral',   a: 'plate',     b: 'door',     name: 'Balanced Load', text: 'The add-on armour costs no speed.' },
  { key: 'wildfire',  a: 'ashhose',   b: 'wide',     name: 'Thickened Fuel', text: 'The flame reaches further and leaves burning ground.' },
  { key: 'murder',    a: 'crow',      b: 'tally',    name: 'Flight of Three', text: 'The radio plane flies with two more.' },
  { key: 'gale',      a: 'bellows',   b: 'draught',  name: 'Return Blast', text: 'The blast throws shells back at their owners.' },
  { key: 'vesper',    a: 'crown',     b: 'wicks',    name: 'Two-Stage Rockets', text: 'Your rockets split once.' },
  { key: 'harrow',    a: 'thorns',    b: 'spurs',    name: 'Crushing Tracks', text: 'Driving over tracked charges destroys them.' },
  { key: 'undertow',  a: 'pull',      b: 'gaff',     name: 'Long Cables', text: 'Your mines pull twice as far.' },
  { key: 'clockwork', a: 'gears',     b: 'engine',   name: 'Power Take-Off', text: 'Every kill brings your ability back 1 s sooner.' },
  { key: 'martyr',    a: 'racer',     b: 'candle',   name: 'Stripped for Action', text: 'Without armour, a near miss slows enemies briefly.' },
  { key: 'procession',a: 'lamp',      b: 'saint',    name: 'Guide Light', text: 'Your searchlight also helps allies: they reload 10% faster in its light.' },
  { key: 'usury',     a: 'tithe',     b: 'penny',    name: 'Range Salvage', text: 'Ricochet kills drop scrap.' },
  { key: 'quarry',    a: 'mortar',    b: 'lead',     name: 'Concrete Breaker', text: 'Mortar bombs break crates in a wider ring.' },
  { key: 'mirrorhall',a: 'mirror',    b: 'casing',   name: 'Clean Deflection', text: 'Turned shells become yours.' },
  { key: 'doubletime',a: 'metronome', b: 'gears',    name: 'Double Clip', text: 'The last shot of the clip costs no shell.' },
  { key: 'kennel',    a: 'hound',     b: 'leech',    name: 'Charges in Pairs', text: 'Two tracked charges run at once.' },
  { key: 'nightgarden',a: 'hive',     b: 'moth',     name: 'Net Rockets', text: 'What the light rockets hit crawls for 2 s.' },
  { key: 'chaingang', a: 'shackle',   b: 'toller',   name: 'Sweeping Chain', text: 'The chain sweeps enemy shells out of the air.' },
  { key: 'homecoming',a: 'revenant',  b: 'needle',   name: 'Sure Catch', text: 'A cable shot you catch gives a spare shell.' },
];

// Class abilities (Q or Shift, left bumper, touch button). crew = who drives; two sentences at most on the card.
export const CREWS = [
  { cls: 0, crew: 'Sgt. Cole, US Army',            says: 'Keep moving and keep the gun fed.',   skill: 'Rapid fire', cool: 14, text: 'For 3 s you and allies within 5 cells reload twice as fast.', perk: 'The first kill of a fight gives you a spare shell.' },
  { cls: 1, crew: 'Sgt. Harding, British Army',    says: 'Slow is fine. We get there.',         skill: 'Ram',        cool: 11, text: 'Charge 4 cells. Crushes enemies and crates, and stops shells from the front.', perk: 'Armour takes one hit in every fight.' },
  { cls: 2, crew: 'Cpl. Reyes, US cavalry',        says: 'If they are aiming at us, we have already left.', skill: 'Dash', cool: 10, text: 'Dash 3 cells. Nothing can hit you on the way.', perk: 'Reloads 30% faster while driving flat out.' },
  { cls: 3, crew: 'Sgt. Blake, Royal Engineers',   says: 'Give me a minute and a spade.',       skill: 'Dig in',     cool: 12, text: 'Go below ground for 1.5 s, leave a mine, and come up where you steer.', perk: 'Larger blasts. With no mines left, the mine button sets yours off.' },
];
