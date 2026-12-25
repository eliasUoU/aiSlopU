// The score: compact pattern data, played by audio.js. Every tune is original, written for this game. Its melodies were compared by interval with the
// openings (from memory) of some sixty marches, anthems, soldiers' songs, hymns and film and game themes, and bent away wherever six or more notes ran alike.
// Under them runs a machine hall: hard floors at 132 to 158 to the minute (164 when a boss leans on it), a singing or a quarrelling bass, runs of sixteenths, builds and drops.
// Each army has a tune, a mode and a band of its own on top, as a band of that kind of army might have stood in a field in the 1930s; its boss and its
// walk in the Long Below play the same tune faster or slower. The hooks: trench e g b bb, rime e d c# g f#, tide g c bb, dune g c b d,
// pyre a b c g# a. The title's a d c# f e belongs to nobody.
//
// layers: name: [instrument, enters at intensity, gain, reverb send, octave shift, options]
//   options: src = play another layer's notes, to = leaves again at this intensity, v = pattern digits are chord voices (0 bass, 1-3 the voicing,
//   4-6 an octave up) instead of scale degrees, in = only in the sections with these letters, raw = drums that pass the sieve by, top = [Hz calm, Hz furious]
//   for the machine voices, ch = every mark strikes the whole chord, duo = a second player a third or more below,
//   len = note length in steps, pw = add the fifth, lp = lowpass Hz
//   held: strings choir viol horn mute (muted trumpets) bugle (far off) reed (harmonium, accordion) organ flute ney bass; struck: pluck dry koto oud trem
//   (steel tremolo) bell glass bow chug (low strings) stab (trombones) tuba, and the machine: acid (one
//   saw, singing filter) reese (three saws) syn (short and bright); drums
//   a held instrument without a pattern or tune holds the chords
// pat:    1-8 = degree above the chord's bass (1 3 5 are chord tones, 8 the octave), 0 = the step below, A-H = the same, accented
// kit:    X loud, x normal, o ghost; B great drum, A band drum with its plate, Y hollow drum, L M toms, N snare, W drag, K anvil, J hammer, G iron bells,
//         a kick, b hard kick, c clap, h i hats shut and half open, s press; H O sheet metal shut and open, D T frame drum, V wide frame drum with snares, E F goblet drum: middle and rim, Q small brass plates, S bone, P the hull. '|' splits bars; lists rotate from section to section
// sec:    ch chord symbols ('%' holds, two in a bar split it), mel/bell 'note/steps' (a second line, for the bugle), thin = breakdown
// level:  trim in dB at intensity 0, 0.5 and 1, so that all scores are equally loud (music-test level)
// hush:   layers silent in the first half of a breakdown; still: silent for all of it
// bend:   { note: cents } for the players without frets (oud, ney, viol): degrees that lie between our semitones
// sift:   [Hz, Hz] the machine drums, acid, reese and syn play through a filter that opens with the fight, shuts in a breakdown and opens again in the build;
//         such a score also breathes with its kicks and takes the floor away for a moment before a new section. roll: the drum that rolls through the build
// disc:   [how worn a record 0..1, clean from this intensity on]
export const SONGS = {
  // A harmonium in an empty hall, one fiddle, a bugle nobody answers. From a worn record.
  title: {
    bpm: 68, steps: 16, gain: 0.733, level: [-1.6, 0, -0.3], form: 'ABDLBL', scale: 'd e f g a bb c', extra: 'eb c# b', echo: [6, 0.3, 'mel'], disc: [0.34, 2], sift: [150, 420],
    hush: 'bass low kit pulse', still: '',
    layers: {
      reed: ['reed', 0, 0.95, 0.35, 0, { lp: 1600 }], pad: ['strings', 0, 0.5, 0.45], bass: ['bass', 0, 0.5, 0.05], mel: ['viol', 0, 0.85, 0.5], call: ['bugle', 0, 0.2, 1, 0, { src: 'bell' }],
      toll: ['tuba', 0.15, 0.4, 0.7, 0, { len: 16 }], heart: ['drums', 0.1, 0.62, 0.12], pulse: ['acid', 0.16, 0.5, 0.12, 0, { top: [220, 620] }], kit: ['drums', 0.2, 0.55, 0.4, 0, { raw: 1 }], choir: ['strings', 0.32, 0.7, 0.5], low: ['tuba', 0.5, 0.5, 0.2],
      lead: ['horn', 0.6, 0.42, 0.45, 0, { src: 'mel', duo: 1 }], top: ['strings', 0.78, 0.8, 0.6, 1, { src: 'mel' }],
    },
    pat: {
      bass: ['1...............|1.........5.....'], low: ['1.....1.5.......|1.....1.3...2...'], pulse: ['.1.1.1.1.1.1.1.1', '.1.1.1.8.1.1.1.8|.1.1.1.8.1.1.5.0'], toll: ['8...............|................'],
    },
    kit: {
      heart: { a: ['X.x.X.x.X.x.X.x.'] }, kit: { A: ['x...............|x.........o.....'], W: ['............o...|........o...x...'], N: ['......o.o.......|......o.........'] },
      fill: { N: ['x...x...x.x.xxxx'] },
    },
    sec: {
      A: { ch: 'Dm|A/C#|Bb|F|Gm|Dm/F|Em7b5|A',
        mel: 'a4/8 d5/4 c#5/4|f5/8 e5/8|d5/6 c5/2 bb4/4 f4/4|a4/12 ./4|bb4/8 d5/4 g5/4|f5/6 e5/2 d5/8|bb4/6 g4/2 e4/8|a4/8 c#5/8',
        bell: '-|-|-|./4 f5/2 a5/2 c6/8|-|-|-|./4 a5/2 e5/2 a5/8' },
      B: { ch: 'Bb|F/A|Gm|Dm|Bb|C|Dm|%',
        mel: 'f5/8 d5/4 bb4/4|c5/6 d5/2 a4/8|bb4/6 a4/2 g4/4 d5/4|f4/12 a4/4|d5/8 f5/4 bb5/4|g5/6 e5/2 c5/8|f5/4 e5/4 d5/8|d5/12 ./4',
        bell: '-|-|-|./8 a5/8|-|-|-|./4 a5/2 f5/2 d5/8' },
      D: { thin: true, ch: 'Dm|%|Bbmaj7|%|Gm|%|Asus4|A',
        mel: '-|./8 a4/8|d5/16|-|./8 bb4/4 d5/4|g4/16|d5/16|c#5/16',
        bell: './4 d5/2 a5/2 f5/8|-|-|./4 d5/2 bb5/2 f5/8|-|-|-|-' },
      L: { ch: 'Dm|A/C#|Bb|F/A|Gm|Dm/F|Em7b5 A|Dm',
        mel: 'd5/4 a5/8 f5/4|a5/4 g5/4 e5/8|f5/6 g5/2 bb5/8|a5/8 f5/4 c5/4|bb5/6 a5/2 g5/4 d5/4|f5/6 a5/2 d6/8|bb5/4 g5/4 c#5/8|d5/16',
        bell: '-|-|-|./8 c6/8|-|-|-|-' },
    },
  },

  // Trench: the Iron Chancel marches in E minor and trips over B flat every time. Tuba between the beats, muted trumpets in pairs, harmonium, trombones, anvil and field snare.
  trench: {
    bpm: 140, steps: 16, gain: 0.388, level: [-1.6, 0, 1.4], form: 'ABACDLBEACDL', scale: 'e f# g a b c d', extra: 'f bb d#', sift: [210, 15000], roll: 'N',
    hush: 'kit acid tuba perc hats clap chop lead', still: 'march hot',
    layers: {
      kit: ['drums', 0, 0.9, 0.03], acid: ['acid', 0, 0.8, 0.05], reed: ['reed', 0, 0.55, 0.3, 0, { lp: 2400 }], mel: ['mute', 0, 0.99, 0.3, 0, { duo: 1 }], tuba: ['tuba', 0.1, 0.6, 0.1],
      hats: ['drums', 0.26, 0.6, 0.04], perc: ['drums', 0.2, 0.94, 0.25], clap: ['drums', 0.34, 0.8, 0.14], chop: ['stab', 0.34, 0.5, 0.2, 0, { ch: 1, len: 1.4 }], arp: ['syn', 0.42, 0.62, 0.16, 1, { in: 'ACE' }],
      lead: ['horn', 0.5, 0.62, 0.3, 0, { src: 'mel', in: 'BLD' }], march: ['drums', 0.55, 0.6, 0.16], choir: ['strings', 0.64, 0.8, 0.4, 0, { in: 'BLE' }], hot: ['drums', 0.74, 0.7, 0.12],
    },
    pat: {
      acid: ['..1A..1A..1A.81A|..1A..1A..1A.B0A', 'A.11.1A.1.1A.1C.|A.11.1A.1.1A.2B.', '.1A1.1A1.1A1.1H1|.1A1.1A1.1C1.2B0'],
      tuba: ['..A...A...A...A.|..A...A...A...E.', '..A...E...A...E.'], chop: ['......A.....A...|......A...A...A.', '..A..A....A..A..|..A..A....A.A...'],
      arp: ['1.5.8.5.1.5.8.75|1.5.8.5.4.3.2.0.', '8..5..8.5..3..5.|8..5..8.7..5..2.'],
    },
    kit: {
      kit: { a: ['X...X...X...X...', 'X...X...X...X...|X...X...X...X..x'] },
      hats: { i: ['..x...x...x...x.'], h: ['x..ox..ox..ox..o', 'xo.oxo.oxo.oxoxo'] },
      perc: { K: ['................|......x.......x.', '...x......x.....|...x......x..x..', '..........x.....|..x.......x.....'] },
      clap: { c: ['....X.......X...', '....X.......X...|....X.......X.o.'], s: ['................|............X...', '....x.......x...'] },
      march: { N: ['o.oo..oxo.oo..ox|o.oo..oxo.xoxoxx', '..oo..oo..oo.xxx'] },
      hot: { L: ['..........x..x..|..x..x....x.x.x.', '...x..x....x..x.'], O: ['x...............|................'] },
      fill: { L: ['x.....x.x.x.xxxx', '........x..x..xx'], N: ['........xxxxXxXX', '........x.xxx.XX'] },
    },
    sec: {
      A: { ch: 'Em|%|Em|Bb|Em|%|C|B',
        mel: 'e4/3 e4/1 g4/2 b4/4 bb4/2 g4/4|e4/3 e4/1 g4/2 bb4/4 a4/2 g4/4|e4/3 e4/1 g4/2 b4/4 e5/2 d5/4|bb4/6 f4/2 d4/8|e4/3 e4/1 g4/2 b4/4 bb4/2 g4/4|e4/3 e4/1 g4/2 bb4/4 a4/2 f#4/4|c5/3 c5/1 b4/2 g4/4 e4/6|d#4/4 f#4/4 b4/8' },
      B: { ch: 'G|D/F#|C|Em|Am|Em/G|F|B',
        mel: 'd5/8 b4/4 g4/4|a4/6 b4/2 d5/8|e5/8 c5/4 g4/4|b4/12 ./4|c5/6 b4/2 a4/4 c5/4|b4/6 e5/2 g5/8|f5/6 e5/2 c5/4 a4/4|b4/8 d#5/4 f#5/4' },
      C: { ch: 'Em|Bb|Em|Bb|C|Am|F#m7b5|B',
        mel: 'e5/2 e5/2 ./4 b4/4 e5/4|f5/4 d5/4 bb4/8|e5/2 e5/2 ./4 g5/4 e5/4|f5/4 bb5/4 f5/8|g5/6 e5/2 c5/8|e5/6 b4/2 c5/8|a4/6 e5/2 c5/8|d#5/8 b4/8' },
      D: { thin: true, ch: 'Em|%|C|%|Am|%|B|%',
        mel: '-|./8 b4/4 bb4/4|g4/16|-|./8 a4/4 b4/4|c5/12 b4/4|f#4/16|d#4/8 b4/8' },
      L: { ch: 'Em|C|G|Bb|Am|Em/B|F#m7b5|B',
        mel: 'e5/6 g5/2 b5/4 bb5/4|g5/6 e5/2 c5/8|d5/6 g5/2 b5/8|bb5/6 f5/2 d5/8|c5/6 e5/2 a5/8|g5/6 f#5/2 e5/4 b4/4|c5/6 e5/2 a5/4 c5/4|b4/4 d#5/4 f#5/8' },
      E: { ch: 'Em|%|Bb|%|Em|%|C|B',
        mel: '-|-|-|-|-|-|e5/3 e5/1 g5/12|f#5/4 d#5/4 b4/8' },
    },
  },

  // Rime: low strings over a rolling floor, iron bells between the beats, steel strings in tremolo, and a button accordion that comes up out of the cold.
  rime: {
    bpm: 134, steps: 16, gain: 0.494, level: [-2.8, 0, 1.4], form: 'ABACDLBEACDL', scale: 'b c# d e f# g a', extra: 'a# c', echo: [6, 0.22, 'mel'], sift: [210, 14000], roll: 'N',
    hush: 'kit reese lead bayan bells clap', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.9, 0.04], reese: ['reese', 0, 0.53, 0.04], deep: ['strings', 0, 0.8, 0.45, -1], mel: ['trem', 0, 1.32, 0.35], bells: ['drums', 0.18, 1.01, 0.2],
      bayan: ['reed', 0.26, 1.28, 0.2, 0, { ch: 1, len: 1.7 }], hats: ['drums', 0.32, 0.5, 0.05], clap: ['drums', 0.34, 0.8, 0.2], pluck: ['dry', 0.42, 0.62, 0.2, 1, { in: 'ACE' }],
      lead: ['reed', 0.48, 0.9, 0.3, 0, { src: 'mel', duo: 1, in: 'BLD' }], choir: ['strings', 0.6, 0.85, 0.5, 0, { in: 'BLEC' }], hot: ['drums', 0.74, 0.75, 0.15],
    },
    pat: {
      reese: ['..AA..AA..AA..A.|..AA..AA..AA..C0', '..A..A..A.A..A..|..A..A..A.A.B.0.', '.1A1.1A1.1A1.1A1'],
      bayan: ['..A...A...A...A.', '..A...A...A..AA.|..A...A...A.A.A.'], pluck: ['8.5.8.3.8.5.8.3.|8.5.8.3.7.5.3.2.', '8855.8.3.8.5.33.'],
    },
    kit: {
      kit: { a: ['X...X...X...X...'], B: ['................|..............x.', '..........x.....|..........x..x..'] },
      bells: { G: ['..x...x...x...x.', '..x...x...x...x.|..x...x...x.o.xo'] },
      hats: { h: ['x.oxx.oxx.oxx.ox', 'xxoxxxoxxxoxxxox'], i: ['..x...x...x...x.'] },
      clap: { c: ['....X.......X...'], K: ['................|............x...', '...............x|......x.........'], N: ['.......o.o......|.......o.o....oo'] },
      hot: { L: ['..x..x....x..x..|..x..x....x.xxx.'], M: ['................|......x.......x.'], O: ['x...............|................'] },
      fill: { L: ['x...x...x.x.x.xx', '........x.xx.xxx'], M: ['..x...x....x.x..'] },
    },
    sec: {
      A: { ch: 'Em|%|Bm|%|Em|A|G|F#',
        mel: 'e5/2 e5/2 d5/2 c#5/4 g4/6|a4/2 b4/2 c#5/2 d5/4 b4/6|f#4/2 f#4/2 b4/2 d5/4 c#5/6|b4/12 ./4|e5/2 e5/2 d5/2 c#5/4 g4/6|a4/2 c#5/2 e5/2 g5/4 e5/6|d5/2 c#5/2 b4/2 g4/4 b4/6|a#4/8 c#5/8' },
      B: { ch: 'Bm|A|G|D|Em|Bm/D|C|F#',
        mel: 'f#5/8 d5/4 b4/4|e5/6 c#5/2 a4/8|d5/8 b4/4 g4/4|a4/12 d5/4|g5/6 f#5/2 e5/4 b4/4|d5/6 f#5/2 b5/8|g5/6 e5/2 c5/8|a#4/4 c#5/4 f#5/8' },
      C: { ch: 'G|Em|Bm|F#m|G|A|Em|F#',
        mel: 'b4/4 b4/2 a4/2 g4/4 d5/4|e5/12 ./4|d5/4 d5/2 c#5/2 b4/4 f#5/4|c#5/12 ./4|b4/4 b4/2 d5/2 g5/8|e5/4 e5/2 c#5/2 a4/8|g4/4 b4/4 e5/8|f#5/8 c#5/4 a#4/4' },
      D: { thin: true, ch: 'Bm|%|Em|%|G|%|F#|%',
        mel: '-|./8 f#4/8|g4/16|-|./4 d5/4 c#5/4 b4/4|g4/16|a#4/16|c#5/16' },
      L: { ch: 'Em|Bm|D|A|Em|Bm/F#|G|F#',
        mel: 'g5/6 f#5/2 e5/4 b5/4|b5/8 f#5/8|a5/6 f#5/2 d5/8|e5/6 c#5/2 a4/4 e5/4|e5/6 d5/2 c#5/4 g5/4|f#5/8 b5/8|d6/6 b5/2 g5/8|f#5/8 a#5/8' },
      E: { ch: 'Bm|%|G|%|Bm|%|Em|F#',
        mel: '-|-|-|-|-|-|g5/2 g5/2 e5/2 b4/10|a#4/4 c#5/4 f#5/8' },
    },
  },

  // Tide: the one with the broken beat. A breathy flute, silk strings running in sixteenths, drums as wide as doors, and the hull leaning on its frames.
  tide: {
    bpm: 132, steps: 16, gain: 0.362, level: [-1.7, 0, 1.3], form: 'ABACDLBEACDL', scale: 'c d eb f g ab bb', extra: 'db b', echo: [6, 0.24, 'mel koto'], sift: [230, 13000], roll: 'T',
    hush: 'kit drum reese lead line koto clap', still: 'odd hot',
    layers: {
      kit: ['drums', 0, 0.86, 0.05], reese: ['reese', 0, 0.8, 0.05], drum: ['drums', 0, 0.72, 0.28], pad: ['strings', 0, 0.5, 0.4], mel: ['flute', 0, 0.85, 0.45], hull: ['drums', 0, 0.8, 0.8, 0, { raw: 1 }],
      koto: ['koto', 0.1, 0.95, 0.3, 0, { v: 1, len: 3 }], hats: ['drums', 0.3, 0.45, 0.06], clap: ['drums', 0.36, 0.72, 0.25], line: ['dry', 0.42, 0.95, 0.22, 0, { src: 'mel' }],
      odd: ['drums', 0.46, 0.8, 0.25], lead: ['viol', 0.52, 1.02, 0.36, 0, { src: 'mel', in: 'BLD' }], choir: ['strings', 0.62, 0.7, 0.45, 0, { in: 'BLE' }], hot: ['drums', 0.74, 0.8, 0.18],
    },
    pat: {
      reese: ['A..A..A.....A.A.|A..A..A...A.B.0.', '..A..A...A..A...|..A..A...A..C.B.', 'A.....A..A..A...|A.....A..A.0A.B.'],
      koto: ['1.2.3.5.3.2.6.5.|1.2.3.5.4.3.2.3.', '5..3..2.5..6..3.|5..3..2.1..2..3.', '..3.5.3...2.3.5.|..3.5.6...5.3.2.'],
    },
    kit: {
      kit: { a: ['X.....X...X.....|X.....X...X..x..', 'X..X......X.....|X..X......X...x.'] },
      drum: { Y: ['................|..............x.', '.............x..|......x......x.x'], T: ['...x.....x.....o|...x.....x..x.ox', '......x..x...x..|......x..x.x.x.x'] },
      hull: { P: ['................|x...............', '................|................'], S: ['................|............o...'] },
      hats: { h: ['x.xox.xox.xox.xo'], i: ['......x.......x.', '..x.......x.....'] },
      clap: { c: ['....X.......X...'], S: ['..x....x..x....x', 'x..x..x.x..x..x.'], K: ['................|.........x......'] },
      odd: { T: ['x..x..x.x..x..x.|x..x..x.x.xxx.xx', '.x.xx.x..x.xx.x.'], M: ['..............x.|..........x..xx.'] },
      hot: { Y: ['....x.......x...|....x..x....x.x.'], O: ['x...............|................'], M: ['...x..x....x..x.|...x..x...xxx.xx'] },
      fill: { M: ['x...x..x.x.xxxxx', '........x..x.xxx'], Y: ['........x...x.x.'] },
    },
    sec: {
      A: { ch: 'Cm|%|Bb/C|%|Cm|%|Ab|G',
        mel: 'g4/3 c5/3 bb4/4 g4/2 f4/4|g4/3 eb5/3 c5/10|f5/3 d5/3 bb4/4 g4/2 f4/4|d5/3 bb4/3 c5/10|g4/3 c5/3 bb4/4 c5/2 eb5/4|g5/3 f5/3 eb5/4 c5/6|ab4/3 c5/3 eb5/4 d5/2 c5/4|b4/6 d5/2 g4/8' },
      B: { ch: 'Eb|Bb/D|Fm|Cm|Ab|Eb/G|Fm|Gsus4',
        mel: 'g5/8 f5/4 eb5/4|d5/10 ./6|c5/3 eb5/3 f5/10|g5/6 eb5/2 c5/8|eb5/3 c5/3 ab4/10|bb4/6 eb5/2 g5/8|ab5/3 f5/3 c5/2 ab4/8|g4/8 c5/8' },
      C: { ch: 'Cm|Db|Cm|Db|Fm|Cm|Ab|G',
        mel: 'c5/3 c5/1 g5/12|f5/3 db5/3 ab4/10|c5/3 c5/1 eb5/12|f5/3 ab5/3 f5/10|c6/8 ab5/4 f5/4|g5/12 ./4|eb5/3 c5/3 ab4/10|b4/8 d5/8' },
      D: { thin: true, ch: 'Cm|%|Abmaj7|%|Fm|%|Gsus4|%',
        mel: '-|./4 g5/12|-|./6 eb5/2 c5/8|-|./4 ab4/6 c5/6|c5/16|g4/16' },
      L: { ch: 'Cm|Bb|Ab|Eb|Fm|Cm/G|Db|G',
        mel: 'g5/3 c6/3 bb5/10|f5/3 bb5/3 d5/10|eb5/3 ab5/3 c6/10|bb5/6 g5/2 eb5/8|c5/3 f5/3 ab5/10|g5/6 eb5/2 c5/8|db5/3 f5/3 ab5/10|g5/8 b4/8' },
      E: { ch: 'Cm|%|Db|%|Cm|%|Ab|G',
        mel: '-|-|-|-|-|-|eb5/3 c5/3 ab4/10|b4/3 d5/3 g5/10' },
    },
  },

  // Dune: a lute over a low drone, a breathy reed pipe, goblet and frame drums that count 3 3 4 3 3 across a straight four; fiddles take up the tune.
  // The mode has a flat second, a raised third and a sixth that leans up when the tune climbs; the third section moves to the fourth degree and rests there.
  dune: {
    bpm: 138, steps: 16, gain: 0.380, level: [-1.9, 0, 1.2], form: 'ABACDLBEACDL', scale: 'g ab b c d eb f', extra: 'e bb f#', bend: { ab: 12, b: -14, e: -45 }, echo: [3, 0.16, 'mel'], sift: [230, 14000], roll: 'D',
    hush: 'kit acid clap lead lute', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.88, 0.04], acid: ['acid', 0, 0.72, 0.05], drone: ['bow', 0, 0.55, 0.35, 0, { len: 16 }], goblet: ['drums', 0, 0.72, 0.16], mel: ['ney', 0, 0.82, 0.38],
      oud: ['oud', 0, 0.95, 0.15, 0, { len: 2 }], hats: ['drums', 0.28, 0.5, 0.06], clap: ['drums', 0.32, 0.75, 0.18], lute: ['oud', 0.36, 1.05, 0.16, 0, { src: 'mel', in: 'ACLD' }],
      lead: ['viol', 0.5, 1.14, 0.3, 0, { src: 'mel', in: 'BL' }], stab: ['stab', 0.6, 0.42, 0.2, 0, { ch: 1, len: 1.4 }], hot: ['drums', 0.74, 0.8, 0.12],
    },
    pat: {
      drone: ['1...............|................', '5...............|................'], acid: ['..A..1A...A..1..|..A..1A...A.B.1.', '.1A1.1A1.1A1.1A1|.1A1.1A1.1B1.1A1', 'A..A..A.A.A..A..|A..A..A.A.C..B..'],
      oud: ['A..5..1.4.5..1..|A..5..8.7.5..4..', 'A..1..5.6.5..4..|A..1..5.4.3..2..', 'A.1...5...8..5..|A.1...4...3..1..'],
      stab: ['................|A..A..A.........', '......A.........|......A...A.....'],
    },
    kit: {
      kit: { a: ['X...X...X...X...'] },
      goblet: { E: ['x.....x...x.....|x.....x...x..o..', 'x..x......x.....|x..x..x...x.....'], F: ['...x.o..x....x.o|...x.o..x..o.x.x', '..o...x.x..o.x..|..o....ox..o.xox'] },
      hats: { i: ['..x...x...x...x.'], h: ['o..xo..xo..xo..x', 'o.xoo.xoo.xoo.xo'] },
      clap: { c: ['....X.......X...'], Q: ['x..xo.x.x..xo.x.', 'xo.x..xox..x.ox.'] },
      hot: { D: ['x..x..x.x.x..x..|x..x..x.x.xx.xx.'], V: ['......x...x.....|......x...x..x..'], T: ['.ox.ox.o.o.ox.ox'] },
      fill: { D: ['x..x..x.x.x..x..'], F: ['x.oxx.oxx.xxxxxx', '........x.xxx.xx'] },
    },
    sec: {
      A: { ch: 'G|%|Ab/G|G|G|%|Fm|G',
        mel: 'g4/2 c5/2 b4/2 d5/4 c5/2 b4/4|ab4/2 b4/2 c5/2 b4/2 ab4/2 g4/6|ab4/2 c5/2 eb5/2 d5/4 c5/2 ab4/4|b4/3 ab4/3 g4/10|g4/2 c5/2 b4/2 d5/4 eb5/2 d5/4|f5/2 eb5/2 d5/2 c5/2 b4/2 d5/6|c5/2 f5/2 eb5/2 c5/4 ab4/2 f4/4|ab4/3 b4/3 g4/10' },
      B: { ch: 'G|Cm|G|Fm|Ab|Cm|G|%',
        mel: 'd5/3 e5/3 f5/2 g5/8|g5/2 f5/2 eb5/4 c5/8|d5/3 e5/3 f5/2 d5/4 b4/4|c5/2 d5/2 c5/2 ab4/2 f4/8|ab4/3 c5/3 eb5/2 ab5/8|g5/2 f5/2 g5/2 eb5/2 c5/8|d5/3 c5/1 b4/2 c5/2 d5/8|eb5/2 d5/2 b4/2 ab4/2 g4/8' },
      C: { ch: 'Cm|%|Fm|Cm|Ab|Cm|Bdim|G',
        mel: 'c5/6 eb5/2 g5/8|f5/3 eb5/3 d5/2 c5/8|ab4/3 c5/3 f5/2 ab5/8|g5/2 ab5/2 g5/2 f5/2 eb5/8|c5/3 eb5/3 c5/2 ab4/8|g4/3 c5/3 d5/2 eb5/8|f5/2 eb5/2 d5/2 f5/2 b4/8|d5/3 c5/3 b4/2 d5/8',
        bell: '-|./8 g5/3 eb5/5|-|-|-|-|-|-' },
      D: { thin: true, ch: 'G|%|Ab/G|%|Cm/G|%|G|%',
        mel: './4 d5/2 c5/2 d5/8|-|./3 ab4/1 c5/2 eb5/10|./8 d5/2 c5/2 b4/4|c5/3 g5/13|./4 f5/2 eb5/2 f5/2 d5/6|b4/2 c5/2 b4/2 ab4/10|g4/16',
        bell: '-|./4 g5/3 f5/1 d5/8|-|-|-|-|-|./8 d5/8' },
      L: { ch: 'G|Cm|Ab|G|Fm|Cm|Ab/G|G',
        mel: 'g5/3 d5/3 f5/2 d5/8|eb5/3 g5/3 c6/2 g5/8|ab5/3 g5/3 eb5/2 c5/8|d5/2 eb5/2 d5/2 c5/2 b4/8|c5/3 f5/3 ab5/2 g5/2 f5/6|eb5/2 f5/2 g5/4 c5/8|c5/3 eb5/3 d5/2 c5/4 ab4/4|b4/3 c5/1 b4/2 ab4/2 g4/8' },
      E: { ch: 'G|%|Ab/G|%|G|%|Cm|G',
        mel: '-|-|-|-|-|-|g5/2 f5/2 eb5/2 d5/2 c5/8|b4/3 ab4/3 g4/10' },
    },
  },

  // Steelworks: accordion and small pipes in sixteenths, horns in pairs, anvil and press; strings and trombones as it builds.
  pyre: {
    bpm: 146, steps: 16, gain: 0.374, level: [-2.6, 0, 1.3], form: 'ABACDLBEACDL', scale: 'a b c d e f g', extra: 'bb g#', sift: [200, 13000], roll: 'N',
    hush: 'kit acid hammer stab clap', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.86, 0.04], acid: ['acid', 0, 0.74, 0.05], organ: ['reed', 0, 0.75, 0.35], mel: ['horn', 0, 0.73, 0.35, 0, { duo: 1 }], toll: ['tuba', 0, 0.45, 0.6, 0, { len: 16 }],
      hammer: ['drums', 0.2, 0.7, 0.24], hats: ['drums', 0.3, 0.46, 0.04], clap: ['drums', 0.36, 0.74, 0.18], pipes: ['syn', 0.4, 0.62, 0.24, 1, { v: 1, in: 'ACEL' }], stab: ['stab', 0.46, 0.5, 0.2, 0, { ch: 1, len: 1.5 }],
      top: ['reed', 0.54, 0.95, 0.3, 0, { src: 'mel', in: 'BLD' }], choir: ['strings', 0.6, 0.85, 0.45, 0, { in: 'BLE' }], hot: ['drums', 0.74, 0.75, 0.12],
    },
    pat: {
      toll: ['8...............|................', '................|8...............'], acid: ['.AA1.AA1.AA1.AA1|.AA1.AA1.AA1.CB0', '..11..11..11..81|..11..11..A.B.0.', 'A11A11A11A11A.A.|A11A11A11A11C.B.'],
      pipes: ['1.2.3.2.4.3.2.3.|1.2.3.2.5.4.3.2.', '1231231231231232', '3..2..1.3..2..4.'], stab: ['............A..A|......A.........', '..A..A..........|..A..A....A.A...'],
    },
    kit: {
      kit: { b: ['X...X...X...X...', 'X...X...X...X...|X...X...X...X.x.'] },
      hammer: { K: ['..........x.....|..x...........x.', '......x.........|......x...x.....'], J: ['................|............x...', '....x...........|....x.......x...'] },
      hats: { i: ['..x...x...x...x.'], h: ['x.xxx.xxx.xxx.xx', 'xoxxxoxxxoxxxoxx'] },
      clap: { s: ['....X.......X...', '....X.......X...|....X.......X..o'], N: ['..............oo|............oooo'] },
      hot: { L: ['..x..x....x..x..|..x..x....x.x.xx'], O: ['x...............|................'], W: ['......x.......x.|......x.......x.'] },
      fill: { J: ['x.......x...x.x.'], L: ['..x...x..x.x.x.x', '........xx.xx.xx'] },
    },
    sec: {
      A: { ch: 'Am|%|Dm|E|Am|F|Bb|E',
        mel: 'a4/2 b4/2 c5/4 g#4/2 a4/6|a4/2 e5/2 d5/4 b4/2 c5/2 a4/4|d5/2 e5/2 f5/4 d5/2 a4/6|b4/4 g#4/4 e5/8|a4/2 b4/2 c5/4 g#4/2 a4/6|c5/2 f5/2 a5/4 g5/2 f5/2 c5/4|d5/2 bb4/2 f5/4 d5/2 bb4/6|g#4/4 b4/4 e5/8' },
      B: { ch: 'F|C/E|Dm|Am|F|G|Em|E',
        mel: 'a4/8 c5/4 f5/4|e5/12 c5/4|d5/6 e5/2 f5/4 d5/4|e5/12 ./4|a5/8 g5/4 f5/4|g5/6 d5/2 b4/8|e5/6 g5/2 b5/8|g#5/12 ./4' },
      C: { ch: 'Dm|Am|Bb|F|Dm|Am/C|Bdim|E',
        mel: 'd5/8 f5/8|e5/8 a4/8|bb4/6 c5/2 d5/8|c5/12 a4/4|f5/8 d5/4 a5/4|e5/8 c5/8|d5/6 f5/2 b4/8|e5/8 g#4/8' },
      D: { thin: true, ch: 'Am|%|F|%|Dm|%|E|%',
        mel: '-|./8 e5/8|c5/16|-|./8 a4/8|f4/16|-|g#4/8 b4/8' },
      L: { ch: 'Am|F|Dm|E|Am|C/G|Bb|E',
        mel: 'a5/6 b5/2 c6/4 g#5/4|a5/8 f5/4 c5/4|f5/6 a5/2 d5/8|e5/6 g#5/2 b5/8|c6/6 b5/2 a5/4 e5/4|g5/8 e5/4 c5/4|d5/6 f5/2 bb5/8|b5/6 g#5/2 e5/8' },
      E: { ch: 'Am|%|F|%|Am|%|Bb|E',
        mel: '-|-|-|-|-|-|f5/2 d5/2 bb4/4 d5/8|e5/4 b4/4 g#4/8' },
    },
  },

  // The Chancel Gun: the trench march at a run, with a press coming down on every other beat.
  'boss-v': {
    bpm: 148, steps: 16, gain: 0.348, level: [-1.9, 0, 1], form: 'ABADLBELA', scale: 'e f# g a b c d', extra: 'f bb d#', push: 1.05, sift: [260, 15000], roll: 'N',
    hush: 'acid tuba kit iron clap chop lead', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.86, 0.04], acid: ['acid', 0, 0.82, 0.05], mel: ['horn', 0, 0.73, 0.28, 0, { duo: 1 }], reed: ['reed', 0, 0.42, 0.25, 0, { lp: 2600 }], tuba: ['tuba', 0.06, 0.55, 0.08],
      iron: ['drums', 0.18, 0.75, 0.2], hats: ['drums', 0.26, 0.55, 0.04], clap: ['drums', 0.32, 0.8, 0.14], chop: ['stab', 0.28, 0.5, 0.2, 0, { ch: 1, len: 1.4 }], arp: ['syn', 0.44, 0.6, 0.14, 1, { in: 'AE' }],
      bray: ['mute', 0.48, 0.62, 0.28, 0, { src: 'mel', in: 'BLD' }], choir: ['strings', 0.56, 0.8, 0.4, 0, { in: 'BLE' }], lead: ['stab', 0.72, 0.6, 0.26, 0, { src: 'mel', len: 3, in: 'AL' }], hot: ['drums', 0.74, 0.8, 0.1],
    },
    pat: {
      acid: ['A1A1.1A1A1A1.1B0|A1A1.1A1A1C1.2B0', '..1A..1A..1A.81A|..1A..1A..1A.C.B', '.111A11A.111A1H1'], tuba: ['..A...A...A...A.|..A...A...C...B.', '..A...E...A...E.'],
      chop: ['A..A..A.........|..........A.A...', '..A...A...A...A.|..A...A...A..AA.'], arp: ['158515851585158.|158515854.3.2.0.', '8..8..8.7..5..2.'],
    },
    kit: {
      kit: { b: ['X...X...X...X...', 'X...X...X...X...|X...X...X..X..X.'] },
      iron: { K: ['...x......x.....|...x......x..x..', '......x.......x.'] }, hats: { i: ['..x...x...x...x.'], h: ['x.oxx.oxx.oxx.ox', 'xxoxxxoxxxoxxxox'] },
      clap: { c: ['....X.......X...'], s: ['............X...', '....X.......X.x.'] },
      hot: { N: ['o.oxo.oxo.oxo.xx|o.oxo.oxoxoxxxxx'], L: ['................|........x.x.xx.x', '..x..x....x..x..'], O: ['x.......x.......'] },
      fill: { L: ['x..x..x.xxxxxxxx', '........x.x.xxxx'], K: ['x..x..x.....x...'] },
    },
    sec: {
      A: { ch: 'Em|Bb|Em|%|C|Am|F#m7b5|B',
        mel: 'e5/3 g5/3 b5/2 bb5/4 g5/4|f5/3 d5/3 bb4/2 f5/8|e5/3 g5/3 b5/2 bb5/4 b5/4|a5/4 g5/2 f#5/2 e5/8|c5/3 e5/3 g5/2 e5/4 c5/4|c5/4 b4/2 g4/2 a4/8|f#4/3 a4/3 c5/2 e5/4 c5/4|d#5/8 b4/8' },
      B: { ch: 'Am|Em/G|F|C|Am|Em/G|F|B',
        mel: 'a5/8 e5/4 c5/4|b4/8 g4/8|f5/6 e5/2 c5/8|e5/8 g5/8|a5/4 b5/4 c6/8|g5/8 b4/8|a4/4 c5/4 f5/8|d#5/8 f#5/8' },
      D: { thin: true, ch: 'Em|%|C|%|Bb|%|B|%',
        mel: '-|./8 b4/4 bb4/4|g4/16|-|f5/16|./8 d5/8|b4/16|d#5/16' },
      L: { ch: 'Em|G|Bb|Am|C|Em/B|F#m7b5|B',
        mel: 'b5/3 g5/3 e5/2 g5/4 b5/4|d5/3 g5/3 b5/10|bb5/3 f5/3 d5/10|c5/3 e5/3 a5/10|g5/3 e5/3 c5/2 g5/8|e5/3 g5/3 b5/10|a5/6 e5/2 c5/8|b4/4 d#5/4 f#5/8' },
      E: { ch: 'Em|%|Bb|%|Em|%|C|B',
        mel: '-|-|-|-|-|-|-|-' },
    },
  },

  // KV-5: the falling line of the ice, doubled, with bells on.
  'boss-w': {
    bpm: 152, steps: 16, gain: 0.392, level: [-2.7, 0, 1.5], form: 'ABADLBELA', scale: 'b c# d e f# g a', extra: 'a# c', push: 1.04, sift: [240, 14000], roll: 'N',
    hush: 'kit reese lead bayan clap', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.88, 0.04], reese: ['reese', 0, 0.64, 0.04], deep: ['strings', 0, 0.6, 0.45, -1], mel: ['trem', 0, 1.65, 0.28], bells: ['drums', 0.1, 0.94, 0.16], lead: ['horn', 0.24, 0.6, 0.3, 0, { src: 'mel', in: 'BLD' }],
      hats: ['drums', 0.28, 0.5, 0.04], clap: ['drums', 0.3, 0.8, 0.16], bayan: ['reed', 0.38, 1.2, 0.2, 0, { ch: 1, len: 1.6 }], pluck: ['dry', 0.46, 0.6, 0.18, 1, { in: 'AE' }],
      choir: ['strings', 0.54, 0.85, 0.45, 0, { in: 'BLE' }], top: ['reed', 0.73, 0.85, 0.28, 0, { src: 'mel', duo: 1, in: 'AL' }], hot: ['drums', 0.74, 0.8, 0.1],
    },
    pat: {
      reese: ['.AA1.AA1.AA1.AA1|.AA1.AA1.AA1.CB0', '..AA..AA..A.A.A.|..AA..AA..A.C.B.'], bayan: ['..A...A...A...A.', '..A..A....A..A..|..A..A....A.A.A.'],
      pluck: ['8.5.8.3.8.5.8.3.|8.5.8.3.7.5.3.2.', '8855883388557733'],
    },
    kit: {
      kit: { b: ['X...X...X...X...'], B: ['................|..........x...x.', '..............x.|..........x..x..'] }, bells: { G: ['..x...x...x...x.', 'o.x.o.x.o.x.o.x.'] },
      hats: { h: ['x.oxx.oxx.oxx.ox'], i: ['..x...x...x...x.'] }, clap: { c: ['....X.......X...'], N: ['.......o.o......|.......o.o....xx', '....X..o.o..X...|....X..o.o..X.xx'] },
      hot: { N: ['..o...oo..o...oo|..o...oo..o.oxxx'], M: ['..........x..x..|......x.x..x.x..'], O: ['x.......x.......'] },
      fill: { L: ['x..x..x.x.x.xxxx'], M: ['.x..x..x.x.x....'] },
    },
    sec: {
      A: { ch: 'Em|Bm|Em|F#|G|A|Em|F#',
        mel: 'e5/4 d5/4 c#5/6 g5/2|f#5/12 b4/4|e5/4 d5/4 c#5/6 g5/2|f#5/8 a#4/8|b4/4 d5/4 g5/8|e5/6 c#5/2 a4/8|g4/4 b4/4 e5/8|c#5/8 a#4/8' },
      B: { ch: 'Bm|A|G|D|Em|Bm/F#|C|F#',
        mel: 'f#5/6 b5/2 d5/8|e5/6 a5/2 c#5/8|d5/6 g5/2 b4/8|a4/4 d5/4 f#5/8|g5/6 e5/2 b4/8|d5/4 f#5/4 b5/8|c6/6 g5/2 e5/8|f#5/8 a#5/8' },
      D: { thin: true, ch: 'Bm|%|G|%|Em|%|F#|%',
        mel: '-|f#5/16|-|d5/8 g4/8|g4/16|-|a#4/16|c#5/16' },
      L: { ch: 'Em|Bm|G|D|A|Em|C|F#',
        mel: 'e5/4 g5/4 b5/8|f#5/6 b5/2 d6/8|b5/4 g5/4 d5/8|a5/6 f#5/2 d5/8|c#5/4 e5/4 a5/8|g5/6 e5/2 b4/8|e5/4 g5/4 c6/8|a#5/8 f#5/8' },
      E: { ch: 'Bm|%|G|%|Em|%|C|F#',
        mel: '-|-|-|-|-|-|-|-' },
    },
  },

  // The Drowned Bell: the tide in seven.
  'boss-y': {
    bpm: 146, steps: 14, gain: 0.347, level: [-2.4, 0, 1.3], form: 'ABADLBELA', scale: 'c d eb f g ab bb', extra: 'db b', push: 1.05, echo: [6, 0.22, 'mel'], sift: [250, 13000], roll: 'T',
    hush: 'kit reese line drum clap', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.86, 0.05], reese: ['reese', 0, 0.8, 0.05], drum: ['drums', 0, 0.7, 0.2], mel: ['flute', 0, 0.82, 0.38], line: ['dry', 0, 0.85, 0.2, 0, { src: 'mel' }], pad: ['strings', 0, 0.5, 0.3], toll: ['tuba', 0.1, 0.42, 0.5, 0, { len: 14 }],
      hats: ['drums', 0.26, 0.45, 0.05], clap: ['drums', 0.3, 0.75, 0.2], koto: ['koto', 0.4, 0.85, 0.22, 0, { v: 1, len: 3, in: 'AE' }], lead: ['viol', 0.36, 0.98, 0.32, 0, { src: 'mel', in: 'BLD' }],
      stab: ['stab', 0.46, 0.46, 0.22, 0, { ch: 1, len: 1.5 }], choir: ['strings', 0.56, 0.8, 0.42, 0, { in: 'BLE' }], hot: ['drums', 0.74, 0.8, 0.12],
    },
    pat: {
      reese: ['.AA1.AA1.A.AA.|.AA1.AA1.A.CB.', 'A..A..A.A..A..|A..A..A.A..C.B'], stab: ['......A.......|......A...A...', '..........A.A.|..............'], toll: ['8.............|..............'],
      koto: ['1.2.3.5.3.2.6.|5.3.2.3.5.6.5.', '1235..3235..2.'],
    },
    kit: {
      kit: { a: ['X...X...X.X...', 'X...X...X..X..|X...X...X.X.X.'] }, drum: { Y: ['......x.......|......x.....x.', '.............x|......x......x'], T: ['..x...x.....x.|..x...x.x..xxx'] },
      hats: { h: ['x.xxx.xxx.xxx.'], i: ['..x...x.....x.'] }, clap: { c: ['....X.......X.', '....X.....X...'], S: ['x..x..x..x..x.'], K: ['..............|......x.......'] },
      hot: { L: ['...x....x..x.x|...x....x.xxxx'], P: ['..............|x.............', '..............'], O: ['x.............'] },
      fill: { L: ['x...x...x.xxxx'], M: ['..x...x..x.x..'] },
    },
    sec: {
      A: { ch: 'Cm|%|Bb/C|Cm|Fm|Cm|Ab|G',
        mel: 'g4/2 c5/4 bb4/8|eb5/6 c5/8|f5/2 bb5/4 d5/8|eb5/6 c5/8|f5/2 ab5/4 c6/8|g5/6 eb5/8|c5/2 eb5/4 ab4/8|b4/6 d5/8' },
      B: { ch: 'Eb|Bb/D|Cm|Gm|Ab|Fm|Db|G',
        mel: 'g5/6 bb5/4 eb5/4|f5/6 d5/8|eb5/6 g5/4 c5/4|bb4/6 d5/8|c6/6 ab5/4 eb5/4|ab5/6 f5/8|db5/6 f5/4 ab5/4|g5/6 b4/8' },
      D: { thin: true, ch: 'Cm|%|Ab|%|Db|%|G|%',
        mel: '-|./6 g5/8|-|eb5/6 c5/8|f5/14|-|d5/14|b4/14' },
      L: { ch: 'Cm|Ab|Eb|Bb|Fm|Cm/G|Db|G',
        mel: 'g5/2 c6/4 bb5/8|ab5/6 eb5/8|g5/2 bb5/4 eb5/8|f5/6 bb4/8|ab5/2 c6/4 f5/8|eb5/6 g5/8|f5/2 ab5/4 db5/8|d5/6 g5/8' },
      E: { ch: 'Cm|%|Db|%|Cm|%|Ab|G',
        mel: '-|-|-|-|-|-|-|-' },
    },
  },

  // The Buried Qasr: the dune tune, stamping. Goblet and frame drums over a hard floor, a singing bass, and all the fiddles on the melody.
  'boss-u': {
    bpm: 150, steps: 16, gain: 0.365, level: [-2, 0, 1.2], form: 'ABADLBELA', scale: 'g ab b c d eb f', extra: 'e bb f#', bend: { ab: 12, b: -14, e: -45 }, push: 1.05, sift: [260, 14000], roll: 'D',
    hush: 'kit acid clap lead stab', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.88, 0.04], acid: ['acid', 0, 0.78, 0.05], drone: ['bow', 0, 0.4, 0.3, 0, { len: 16 }], goblet: ['drums', 0, 0.75, 0.14], oud: ['oud', 0, 0.8, 0.12, 0, { len: 2 }], mel: ['viol', 0, 1.19, 0.25],
      pipe: ['ney', 0.16, 0.42, 0.35, 1, { src: 'mel', in: 'ALD' }], hats: ['drums', 0.26, 0.5, 0.05], clap: ['drums', 0.28, 0.72, 0.16], lute: ['oud', 0.3, 0.8, 0.15, 0, { src: 'mel', in: 'AL' }], stab: ['stab', 0.42, 0.48, 0.2, 0, { ch: 1, len: 1.5 }],
      lead: ['horn', 0.54, 0.62, 0.28, 0, { src: 'mel', in: 'BL' }], hot: ['drums', 0.74, 0.8, 0.1],
    },
    pat: {
      drone: ['1...............|................'], acid: ['.1A1.1A1.1A1.1A1|.1A1.1A1.1C1.1B1', 'A..A..A.A.A..A..|A..A..A.A.C..B..', '..AA..AA..AA..H.|..AA..AA..B.A.0.'],
      oud: ['A..5..1.4.5..1..|A..5..8.7.5..4..', 'A.11..5.6.5..4..|A.11..5.4.3..2..'], stab: ['A..A..........A.|................', '................|A..A..A...A.....'],
    },
    kit: {
      kit: { b: ['X...X...X...X...', 'X...X...X...X...|X...X...X...X..X'] }, goblet: { E: ['x..x..x...x..x..'], F: ['.ox.ox.ox..oxox.|.ox.ox.oxx.oxoxx'], V: ['......x.........|......x......x..'] },
      hats: { i: ['..x...x...x...x.'], h: ['o..xo..xo..xo..x'] }, clap: { c: ['....X.......X...'], Q: ['x..xo.x.x..xo.x.', 'xo.x..xox..x.ox.'] },
      hot: { D: ['x..x....x.x..x..'], M: ['......x...x..x..|..x..x..x.xxxxx.'], O: ['x...............|..........x.....'] },
      fill: { M: ['x..x..x.x.x..x..'], L: ['..x..x..x...xxxx'], F: ['x.oxx.oxx.xxxxxx'] },
    },
    sec: {
      A: { ch: 'G|%|Ab|G|Cm|Ab|Fm|G',
        mel: 'g4/3 c5/3 b4/2 d5/8|g5/3 f5/3 eb5/2 d5/8|c5/3 eb5/3 ab5/2 eb5/8|d5/2 c5/2 b4/12|c5/3 g5/3 eb5/2 g5/8|ab5/3 g5/3 f5/2 eb5/8|f5/2 eb5/2 d5/2 c5/2 ab4/8|b4/3 ab4/3 g4/10' },
      B: { ch: 'G|%|Cm|%|Fm|Cm|Ab|G',
        mel: 'd5/3 e5/3 f5/10|g5/3 f5/3 d5/10|eb5/3 g5/3 c6/10|b5/3 c6/3 g5/10|ab5/6 f5/2 c5/8|g5/6 eb5/2 c5/8|ab4/3 c5/3 eb5/2 ab5/8|g5/2 f5/2 d5/4 b4/8' },
      D: { thin: true, ch: 'G|%|Ab/G|%|Cm|%|G|%',
        mel: '-|./8 d5/8|eb5/3 c5/13|-|g5/16|./6 f5/2 eb5/8|b4/3 c5/1 d5/12|./8 f5/2 d5/6' },
      L: { ch: 'G|Cm|Fm|G|Ab|Cm|Ab|G',
        mel: 'g5/3 c6/3 b5/2 d6/8|c6/3 g5/3 eb5/2 g5/8|f5/3 ab5/3 c6/2 ab5/8|g5/2 f5/2 d5/4 b4/8|c5/3 eb5/3 ab5/2 c6/8|b5/2 c6/2 g5/4 eb5/8|ab5/2 g5/2 f5/2 eb5/2 c5/8|b4/3 ab4/3 g4/10' },
      E: { ch: 'G|%|Ab|%|G|%|Cm|G',
        mel: '-|-|-|-|-|-|-|-' },
    },
  },

  // P.75: accordion, full brass, every hammer.
  'boss-z': {
    bpm: 158, steps: 16, gain: 0.367, level: [-2.3, 0, 1], form: 'ABADLBELA', scale: 'a b c d e f g', extra: 'bb g#', push: 1.04, sift: [240, 13000], roll: 'N',
    hush: 'kit acid hammer clap stab', still: 'hot lead',
    layers: {
      kit: ['drums', 0, 0.86, 0.04], acid: ['acid', 0, 0.78, 0.05], mel: ['horn', 0, 0.74, 0.28, 0, { duo: 1 }], organ: ['reed', 0, 0.7, 0.28], pipes: ['syn', 0.2, 0.6, 0.2, 1, { v: 1 }],
      hammer: ['drums', 0.16, 0.75, 0.18], hats: ['drums', 0.28, 0.46, 0.04], clap: ['drums', 0.3, 0.75, 0.16], stab: ['stab', 0.38, 0.5, 0.2, 0, { ch: 1, len: 1.5 }], choir: ['strings', 0.46, 0.85, 0.4, 0, { in: 'BLE' }],
      toll: ['tuba', 0.6, 0.5, 0.5, 0, { len: 12 }], lead: ['stab', 0.72, 0.6, 0.26, 0, { src: 'mel', len: 3, in: 'AB' }], top: ['reed', 0.74, 0.8, 0.28, 0, { src: 'mel', in: 'L' }], hot: ['drums', 0.74, 0.8, 0.1],
    },
    pat: {
      acid: ['.111.111.111.1H1|.111.111.111.CB0', 'A1.1A1.1A1.1A1.1|A1.1A1.1C1.1B1.0'], pipes: ['1232123412321234|1232123454324321', '1.3.2.4.3.5.4.3.', '4321432143214321'],
      toll: ['8...............|................'], stab: ['A..A............|............A.A.', 'A.......A.......|......A.....B...'],
    },
    kit: {
      kit: { b: ['X...X...X...X...', 'X...X...X...X...|X...X...X.X.X.X.'] }, hammer: { J: ['................|............x...', '....x.......x...'], K: ['..........x.....|......x..x......'] },
      hats: { i: ['..x...x...x...x.'], h: ['x.xxx.xxx.xxx.xx'] }, clap: { s: ['....X.......X...', '....X.......X...|....X.......X.x.'], c: ['....x.......x...'] },
      hot: { N: ['.......o.......o|.......o..ooxxxx'], L: ['..x..x....x..x..|..x..x....xxx.xx'], O: ['x.......x.......'] },
      fill: { J: ['x...x...x.x.x.x.'], L: ['..xx..xx..xxxxxx'] },
    },
    sec: {
      A: { ch: 'Am|%|Dm|E|Am|F|Bb|E',
        mel: 'a4/4 b4/2 c5/6 g#4/4|a4/8 e5/8|f5/4 e5/2 d5/6 a4/4|b4/8 e5/8|a5/4 b5/2 c6/6 g#5/4|a5/8 f5/8|d5/4 bb4/4 f4/8|g#4/8 b4/8' },
      B: { ch: 'F|C|Dm|Am|F|G|Bdim|E',
        mel: 'a5/6 f5/2 c5/8|e5/6 c5/2 g4/8|d5/4 f5/4 a5/8|e5/12 c5/4|c6/6 a5/2 f5/8|b5/6 g5/2 d5/8|f5/4 d5/4 b4/8|e5/8 g#5/8' },
      D: { thin: true, ch: 'Am|%|F|%|Bb/A|%|E|%',
        mel: '-|e5/16|c5/16|a4/16|-|d5/8 f5/8|e5/16|g#4/16' },
      L: { ch: 'Am|C|G|Dm|F|Am/E|Bb|E',
        mel: 'c6/6 b5/2 a5/4 e5/4|g5/6 e5/2 c5/8|d5/4 g5/4 b5/8|a5/6 f5/2 d5/8|a5/4 c6/4 f5/8|e5/4 a5/4 c6/8|bb5/6 f5/2 d5/8|b5/8 g#5/8' },
      E: { ch: 'Am|%|F|%|Am|%|Bb|E',
        mel: '-|-|-|-|-|-|-|-' },
    },
  },

  // Mission won.
  win: {
    bpm: 74, steps: 16, gain: 0.483, level: [-1.3, 0, 1.2], form: 'ABDL', scale: 'd e f# g a b c#', extra: '', echo: [6, 0.25, 'call'], sift: [260, 12000],
    hush: 'bass kit lead beat run', still: '',
    layers: {
      beat: ['drums', 0, 0.72, 0.06], run: ['acid', 0.1, 0.6, 0.08], organ: ['reed', 0, 0.65, 0.4], pad: ['strings', 0, 0.8, 0.4], bass: ['bass', 0, 0.4, 0.05], mel: ['horn', 0, 0.52, 0.4, 0, { duo: 1 }], call: ['bugle', 0, 0.18, 1, 0, { src: 'bell' }],
      kit: ['drums', 0, 0.75, 0.35], choir: ['strings', 0.15, 0.78, 0.5], toll: ['tuba', 0.2, 0.5, 0.6, 0, { len: 16 }], lead: ['viol', 0.4, 0.72, 0.4, 0, { src: 'mel' }],
      low: ['tuba', 0.6, 0.5, 0.2], top: ['strings', 0.7, 0.9, 0.5, 1, { src: 'mel' }],
    },
    pat: {
      bass: ['1...............|1.......5.......'], run: ['.A.A.A.8.A.A.A.8|.A.A.A.8.A.C.B.0'], toll: ['8...............|................', '8.......5.......'], low: ['1.......5.......|1.......3...2...'],
    },
    kit: {
      beat: { a: ['X.X.X.X.X.X.X.X.'], i: ['.x.x.x.x.x.x.x.x'], c: ['..x...x...x...x.'] }, kit: { A: ['X...............|x.........x.....'], W: ['............x...|........x...x...'] },
      fill: { N: ['x...x...x.x.xxxx'] },
    },
    sec: {
      A: { ch: 'D|A/C#|Bm|G|D/F#|G|Em|A',
        mel: 'f#5/8 d5/4 e5/4|c#5/6 d5/2 e5/4 a4/4|d5/6 c#5/2 b4/8|b4/4 d5/4 g5/8|f#5/8 a5/4 f#5/4|e5/6 d5/2 b4/8|g5/8 f#5/4 e5/4|c#5/8 a4/8',
        bell: '-|-|-|./8 d6/8|-|-|-|./4 e5/2 c#5/2 a5/8' },
      B: { ch: 'G|D|Em|Bm|G|D/F#|A|D',
        mel: 'b4/8 d5/8|a5/8 f#5/8|g5/6 f#5/2 e5/8|d5/8 f#5/8|b5/8 a5/4 g5/4|f#5/6 g5/2 a5/8|e5/8 c#5/8|d5/16',
        bell: '-|-|-|-|-|-|-|./4 a5/2 f#5/2 d5/8' },
      D: { thin: true, ch: 'Bm|%|G|%|Em|%|A|%',
        mel: '-|./8 d5/8|b4/16|-|./8 e5/4 g5/4|f#5/8 e5/8|c#5/16|e5/16',
        bell: './4 d5/2 b5/2 f#5/8|-|-|./4 b5/2 g5/2 d5/8|-|-|-|-' },
      L: { ch: 'D|Bm|G|A|D/F#|G|Em A|D',
        mel: 'f#5/8 a5/8|d5/6 e5/2 f#5/8|g5/8 b5/4 a5/4|e5/12 c#5/4|a5/8 f#5/4 d5/4|b5/6 a5/2 g5/8|g5/8 e5/8|d5/16' },
    },
  },

  // The title's hall with the lamp out.
  lose: {
    bpm: 66, steps: 16, gain: 0.728, level: [-1.1, 0, 0.3], form: 'ABDL', scale: 'd e f g a bb c', extra: 'eb c#', sift: [150, 700],
    hush: 'bass kit motor', still: '',
    layers: {
      heart: ['drums', 0, 0.62, 0.12], motor: ['reese', 0.1, 0.55, 0.08, 0, { top: [200, 480] }], reed: ['reed', 0, 0.8, 0.4, 0, { lp: 1900 }], pad: ['strings', 0, 0.55, 0.45], bass: ['bass', 0, 0.45, 0.06], mel: ['viol', 0, 0.85, 0.5], toll: ['tuba', 0, 0.42, 0.6, 0, { len: 16 }],
      call: ['bugle', 0, 0.2, 1, 0, { src: 'bell' }], kit: ['drums', 0.1, 0.6, 0.4], deep: ['strings', 0.2, 0.7, 0.5, -1], choir: ['strings', 0.45, 0.75, 0.5],
      low: ['horn', 0.6, 0.6, 0.45, -1, { src: 'mel' }],
    },
    pat: {
      bass: ['1...............'], motor: ['..1...1...1...1.'], toll: ['8...............|................'],
    },
    kit: {
      heart: { a: ['X.x.....X.x.....'] }, kit: { A: ['x...............|o...............'], W: ['............o...|................'] },
    },
    sec: {
      A: { ch: 'Dm|Gm/D|Dm|A/C#|Bb|Gm|Eb|A',
        mel: 'd5/8 a4/8|bb4/12 g4/4|f4/8 a4/4 d5/4|c#5/12 ./4|d5/8 bb4/4 f4/4|g4/8 bb4/8|bb4/6 g4/2 eb4/8|e4/16',
        bell: '-|-|-|-|-|-|-|./8 a5/8' },
      B: { ch: 'Gm|Dm|Bb|F|Gm|Dm/F|Asus4 A|Dm',
        mel: 'bb4/8 d5/4 g4/4|a4/12 f4/4|f4/8 bb4/8|a4/12 c5/4|bb4/8 g4/8|f4/8 d4/8|d4/8 c#4/8|d4/16' },
      D: { thin: true, ch: 'Dm|%|Bb|%|Eb|%|A|%',
        mel: '-|f4/8 a4/8|bb4/16|-|g4/16|-|e4/16|c#4/16',
        bell: '-|-|-|./4 f5/4 d5/8|-|-|-|-' },
      L: { ch: 'Dm|Bb|F|C|Gm|Dm/F|Em7b5 A|Dm',
        mel: 'd5/8 a5/8|f5/12 d5/4|c5/8 f5/8|e5/12 c5/4|bb4/8 d5/4 g5/4|f5/8 d5/8|bb4/8 c#5/8|d5/16' },
    },
  },

  // ================================================================ The Long Below: one long walk per biome, and the cart.
  // At 0 (a cleared room) a few held notes, the tune and a distant noise that belongs to the place; the noise leaves as the fight comes in ('to'),
  // and the same tune, bar and tempo carry on under drums. A walk starts as an old record and clears as the fight does (disc).

  // Below the Chancel: too slow to march to. A bell and a hammer several walls away.
  'below-trench': {
    bpm: 84, steps: 12, gain: 0.514, level: [0.6, 0, 0.8], form: 'ABACDBAC', scale: 'e f# g a b c d', extra: 'f bb d#', disc: [0.5, 0.34], sift: [170, 3400],
    hush: 'acid iron stab lead', still: 'snare hot',
    layers: {
      kit: ['drums', 0, 0.74, 0.08], reed: ['reed', 0, 0.7, 0.4, 0, { lp: 2000 }], pad: ['strings', 0, 0.45, 0.45], acid: ['acid', 0, 0.72, 0.08, 0, { top: [220, 1500] }], mel: ['mute', 0, 0.5, 0.6], toll: ['tuba', 0, 0.4, 0.7, 0, { len: 12 }],
      far: ['drums', 0, 0.34, 1, 0, { to: 0.42, raw: 1 }], tuba: ['tuba', 0.24, 0.6, 0.14], hats: ['drums', 0.3, 0.6, 0.1], iron: ['drums', 0.38, 0.7, 0.3, 0, { raw: 1 }], stab: ['stab', 0.46, 0.46, 0.25, 0, { ch: 1, len: 2 }],
      lead: ['horn', 0.5, 0.5, 0.35, 0, { src: 'mel', duo: 1 }], choir: ['strings', 0.62, 0.7, 0.45, 0, { in: 'BC' }], snare: ['drums', 0.66, 0.6, 0.2, 0, { raw: 1 }], hot: ['drums', 0.8, 0.6, 0.12, 0, { raw: 1 }],
    },
    pat: {
      acid: ['.1A.1A.1A.1A|.1A.1A.1A.2B', '..A..A..A.1A|..A..A..A.C.', '.1A.1A.8A.1A|.1A.1A.5A.0A'], tuba: ['..A..A..A..A', '..A..E..A..E'],
      stab: ['A...........|......A.....', '..A..A......|............'], toll: ['8...........|............', '............'],
    },
    kit: {
      kit: { a: ['X..X..X..X..'] }, far: { K: ['......x.....|............', '............|...x.....o..'] }, hats: { h: ['x.ox.ox.ox.o'], i: ['..x..x..x..x'] },
      iron: { K: ['........x...|..x.........', '......x.....|......x...x.'], c: ['...x.....x..'] }, snare: { N: ['o.o..oo.o..o|o.o..oo.o.xx'] },
      hot: { L: ['....x..x....|......x.xxxx'], M: ['.x....x...x.'] }, fill: { L: ['x..x..x.xxxx'] },
    },
    sec: {
      A: { ch: 'Em|%|C|%|Am|Bb|F#m7b5|B',
        mel: 'e4/6 g4/6|b4/9 bb4/3|g4/12|./6 e4/6|c5/9 b4/3|bb4/6 f4/6|a4/6 c5/6|b4/12' },
      B: { ch: 'G|D/F#|Em|%|C|Am|F|B',
        mel: 'd5/9 b4/3|a4/12|g4/6 b4/6|e5/12|e5/9 c5/3|a4/12|f4/6 a4/6|f#4/12' },
      C: { ch: 'Am|%|Em/G|%|C|Bb|F#m7b5|Em',
        mel: 'c5/6 e5/6|a5/9 e5/3|g5/12|./6 b4/6|e5/6 g5/6|f5/9 d5/3|c5/6 a4/6|b4/12' },
      D: { thin: true, ch: 'Em|%|C/E|%|Am/E|%|B|%',
        mel: '-|./6 b4/3 bb4/3|-|g4/9 e4/3|-|./6 c5/6|-|d#5/12' },
    },
  },

  // Under the ice: voices, and strings that shiver on their own.
  'below-rime': {
    bpm: 112, steps: 16, gain: 0.510, level: [-1.5, 0, 1.9], form: 'ABACDC', scale: 'b c# d e f# g a', extra: 'a# c', echo: [6, 0.28, 'mel'], disc: [0.42, 0.34], sift: [170, 3400],
    hush: 'reese lead hats', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.76, 0.08], deep: ['strings', 0, 0.8, 0.5, -1], pad: ['strings', 0, 0.4, 0.45], reese: ['reese', 0, 0.8, 0.06, 0, { top: [200, 900] }], mel: ['trem', 0, 0.9, 0.45], far: ['drums', 0, 0.45, 1, 0, { to: 0.4, raw: 1 }],
      bells: ['drums', 0.24, 0.66, 0.28, 0, { raw: 1 }], bayan: ['reed', 0.32, 0.6, 0.26, 0, { ch: 1, len: 2 }], hats: ['drums', 0.34, 0.6, 0.1], clap: ['drums', 0.42, 0.7, 0.24, 0, { raw: 1 }],
      lead: ['reed', 0.48, 0.72, 0.38, 0, { src: 'mel', duo: 1 }], choir: ['strings', 0.6, 0.78, 0.5, 0, { in: 'BC' }], hot: ['drums', 0.76, 0.75, 0.2, 0, { raw: 1 }],
    },
    pat: {
      reese: ['..A...A...A...A.|..A...A...A.A.0.', '..A..A..A...A...|..A..A..A...C.B.'], bayan: ['..A...A...A...A.', '......A...A.....|......A...A...A.'],
    },
    kit: {
      kit: { a: ['X...X...X...X...'] }, far: { G: ['..........o.....|................', '....o..o........|............o...'], M: ['................|o...............'] },
      bells: { G: ['..x.......x.....|..x.......x...o.', '..x...o...x.....'] }, hats: { h: ['x.oxx.oxx.oxx.ox'], i: ['..x...x...x...x.'] }, clap: { c: ['....X.......X...'], N: ['.......o.o......|.......o.o...ooo'] },
      hot: { L: ['..x..x....x..x..|..x..x..x.x.x.x.'], M: ['......x.......x.'] }, fill: { L: ['x...x...x.x.x.xx'], M: ['..x...x....x.x..'] },
    },
    sec: {
      A: { ch: 'Em|%|Bm|%|G|A|F#sus4|F#',
        mel: 'e5/8 d5/8|c#5/4 g4/12|f#4/16|-|./4 b4/4 d5/8|e5/12 c#5/4|b4/16|./8 a#4/8' },
      B: { ch: 'D|A/C#|Bm|F#m|G|Em|C|F#',
        mel: 'f#5/8 a5/8|e5/16|d5/8 b4/8|c#5/16|-|g4/4 b4/4 e5/8|g5/12 e5/4|a#4/16' },
      C: { ch: 'Bm|G|D/F#|A|Em|Bm/D|C|F#',
        mel: 'f#5/4 b5/12|g5/8 d5/8|a5/4 f#5/12|e5/8 c#5/8|g5/4 e5/12|d5/8 f#5/8|e5/8 c5/8|c#5/16' },
      D: { thin: true, ch: 'Bm|%|Em|%|G|%|F#|%',
        mel: '-|./8 f#4/8|g4/16|-|./8 d5/8|b4/16|-|a#4/8 c#5/8' },
    },
  },

  // The flooded hold: the flute, a string now and then, the hull.
  'below-tide': {
    bpm: 82, steps: 12, gain: 0.430, level: [-1.3, 0, 1.9], form: 'ABACDB', scale: 'c d eb f g ab bb', extra: 'db b', echo: [5, 0.3, 'mel koto'], disc: [0.35, 0.34], sift: [180, 3200],
    hush: 'reese lead koto', still: 'odd hot',
    layers: {
      kit: ['drums', 0, 0.74, 0.1], pad: ['strings', 0, 0.5, 0.45], scrape: ['bow', 0, 0.4, 0.6, 0, { v: 1, len: 12 }], reese: ['reese', 0, 0.76, 0.06, 0, { top: [200, 900] }], mel: ['flute', 0, 0.68, 0.55], far: ['drums', 0, 0.8, 1, 0, { to: 0.4, raw: 1 }],
      koto: ['koto', 0.04, 0.95, 0.38, 0, { v: 1, len: 4 }], drum: ['drums', 0.2, 0.7, 0.3, 0, { raw: 1 }], hats: ['drums', 0.32, 0.55, 0.1], odd: ['drums', 0.4, 0.75, 0.28, 0, { raw: 1 }],
      lead: ['viol', 0.46, 0.78, 0.4, 0, { src: 'mel' }], choir: ['strings', 0.6, 0.75, 0.46, 0, { in: 'BC' }], hot: ['drums', 0.76, 0.75, 0.18, 0, { raw: 1 }],
    },
    pat: {
      reese: ['A....A..A...|A....A..A.B.', '..A..A...A..|..A..A...C.0'], scrape: ['2...........|............', '3...........|............'], koto: ['1.23.5.32.6.|1.23.5.43.2.', '5..3..2..1..|1..2..3..5..'],
    },
    kit: {
      kit: { a: ['X..X..X..X..', 'X..X..X..X..|X..X..X..X.x'] }, far: { P: ['x...........|............', '............', '............|x...........'], S: ['...x........|.......o....', '.........x..|.o..........'] },
      drum: { Y: ['............|..........x.', '.......x....|.....x......'], T: ['..x..x..x.x.|..x..x..xxx.', '.x..x..x..x.|.x..x..xx.xx'] }, hats: { h: ['x.xx.xx.xx.x'] },
      odd: { c: ['...X.....X..'], S: ['x...x...x...'] }, hot: { L: ['....x..x...x|....x.xx.xxx'], O: ['x...........|............'] }, fill: { L: ['x....x...xxx'], M: ['..x....x.x..'] },
    },
    sec: {
      A: { ch: 'Cm|%|Bb/C|%|Fm/C|%|Gsus4|G',
        mel: 'g4/2 c5/10|-|bb4/5 f4/7|-|./5 ab4/7|c5/12|c5/5 g4/7|b4/12' },
      B: { ch: 'Eb|Bb/D|Cm|Gm|Ab|Fm|Db|G',
        mel: 'eb5/2 bb5/10|f5/12|g5/5 eb5/7|d5/12|c5/5 eb5/7|f5/9 ab4/3|db5/5 f5/7|d5/12' },
      C: { ch: 'Fm|%|Cm|%|Ab|Eb/G|Gsus4|G',
        mel: 'c5/2 f5/10|ab5/5 f5/7|g5/12|./5 eb5/7|c5/5 eb5/7|bb4/12|c5/12|b4/7 d5/5' },
      D: { thin: true, ch: 'Cm|%|Ab|%|Fm|%|G|%',
        mel: '-|./5 g4/7|-|eb5/5 c5/7|-|./5 f4/7|g4/12|b4/12' },
    },
  },

  // Under the salt: heat in the walls. Ten beats to the bar, 3 2 2 3, and the pipe far down the passage.
  'below-dune': {
    bpm: 112, steps: 20, gain: 0.442, level: [-0.1, 0, 1.8], form: 'ABACDC', scale: 'g ab b c d eb f', extra: 'e bb f#', bend: { ab: 12, b: -14, e: -45 }, echo: [4, 0.22, 'mel'], disc: [0.42, 0.34], sift: [180, 3400],
    hush: 'acid clap lead', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.76, 0.08], drone: ['bow', 0, 0.8, 0.45, 0, { len: 20 }], mel: ['ney', 0, 0.52, 0.48], acid: ['acid', 0, 0.7, 0.08, 0, { top: [220, 1500] }], oud: ['oud', 0, 0.8, 0.2, 0, { len: 3 }], far: ['drums', 0, 0.5, 0.8, 0, { to: 0.42, raw: 1 }],
      goblet: ['drums', 0.18, 0.72, 0.18, 0, { raw: 1 }], lute: ['oud', 0.26, 0.85, 0.2, 0, { src: 'mel', in: 'AC' }], hats: ['drums', 0.32, 0.55, 0.1], clap: ['drums', 0.38, 0.72, 0.2, 0, { raw: 1 }],
      lead: ['viol', 0.46, 0.95, 0.34, 0, { src: 'mel' }], stab: ['stab', 0.6, 0.42, 0.24, 0, { ch: 1, len: 1.5 }], hot: ['drums', 0.76, 0.78, 0.15, 0, { raw: 1 }],
    },
    pat: {
      drone: ['1...................|5...................', '1...................'], acid: ['..A..1A...A..1A...A.|..A..1A...A..1A.B.0.', '.1A.....1A..1A...1A.|.1A.....1A..1A.C.B..'],
      oud: ['A.....5...1...4.....|A.....5...4...2.....', 'A...1.5.......8...5.|A...1.4...3...1.....'], stab: ['A.....A.............|....................', '....................|A.........A...A.....'],
    },
    kit: {
      kit: { a: ['X...X...X...X...X...'] }, far: { D: ['o...................|..........x...o.....', '....................|x.........o.........'], F: ['..............o.....|....................'] },
      goblet: { E: ['x.........x...x.....|x.....x.......x.....'], F: ['...o..x...o.x....ox.|...o..x.o.x.....x.xo', '..o...x..ox.....x...|..o...x..ox...o.x.ox'] },
      hats: { i: ['..x...x...x...x...x.'], h: ['o..xo..xo..xo..xo..x'] }, clap: { c: ['....X.......X.......'], Q: ['x..x..x.x.x.x.x..x..', 'x.x...x.x.x...x.x.x.'] },
      hot: { T: ['.ox.oxo.oxo.oxo.ox.o'], M: ['......x...x...x..x..|..x..x.......x..xxx.'] }, fill: { D: ['x..x..x...x.x.x..x..'], F: ['x.x.x.x.x.x.xxx.xxxx'] },
    },
    sec: {
      A: { ch: 'G|%|Ab/G|G|Cm|%|Fm|G',
        mel: 'g4/3 c5/3 b4/4 d5/10|./6 eb5/2 d5/2 b4/10|c5/4 eb5/2 d5/4 ab4/10|g4/20|c5/3 d5/3 eb5/4 g5/10|./6 f5/2 eb5/2 c5/10|ab4/6 c5/4 f4/10|b4/3 ab4/3 g4/14',
        bell: '-|-|-|./6 d5/2 f5/2 d5/10|-|-|-|./10 d5/10' },
      B: { ch: 'G|%|Cm|%|Ab|Fm|G|%',
        mel: 'd5/3 e5/3 f5/4 g5/10|f5/4 e5/2 d5/14|eb5/6 g5/4 c5/10|-|ab4/3 c5/3 eb5/4 ab5/10|g5/4 f5/2 c5/14|b4/3 c5/3 d5/4 b4/10|ab4/4 g4/16',
        bell: '-|-|-|./6 g5/4 eb5/10|-|-|-|-' },
      C: { ch: 'Cm|%|Fm|Cm|Ab|Cm|Bdim|G',
        mel: 'g5/6 eb5/4 c5/10|d5/3 eb5/3 f5/4 g5/10|ab5/6 f5/4 c5/10|g5/3 f5/3 eb5/14|c5/6 ab4/4 eb5/10|d5/4 c5/2 g4/14|b4/3 d5/3 f5/4 d5/10|c5/3 b4/3 d5/14' },
      D: { thin: true, ch: 'G|%|Ab/G|%|Cm/G|%|G|%',
        mel: './4 b4/2 c5/4 d5/10|-|./3 c5/3 eb5/14|./10 d5/2 c5/2 b4/6|g5/20|./6 f5/2 eb5/2 d5/10|c5/3 b4/3 ab4/14|g4/20',
        bell: '-|./6 g5/3 f5/1 d5/10|-|-|-|-|-|-' },
    },
  },

  // The lowest floor: somebody practises the organ for a funeral.
  'below-pyre': {
    bpm: 110, steps: 16, gain: 0.513, level: [-1.3, 0, 1.3], form: 'ABACDC', scale: 'a b c d e f g', extra: 'bb g#', disc: [0.38, 0.34], sift: [170, 3200],
    hush: 'acid hammer stab lead', still: 'hot',
    layers: {
      kit: ['drums', 0, 0.74, 0.08], organ: ['reed', 0, 0.7, 0.45], acid: ['acid', 0, 0.72, 0.07, 0, { top: [210, 1400] }], mel: ['horn', 0, 0.52, 0.48], deep: ['strings', 0, 0.55, 0.5, -1], toll: ['tuba', 0, 0.45, 0.7, 0, { len: 16 }],
      far: ['drums', 0, 0.34, 1, 0, { to: 0.4, raw: 1 }], pipes: ['syn', 0.24, 0.5, 0.3, 1, { v: 1, in: 'AC', top: [500, 2200] }], hats: ['drums', 0.32, 0.55, 0.1], hammer: ['drums', 0.34, 0.75, 0.25, 0, { raw: 1 }],
      stab: ['stab', 0.48, 0.48, 0.22, 0, { ch: 1, len: 1.6 }], lead: ['stab', 0.56, 0.5, 0.3, 0, { src: 'mel', len: 5, in: 'BC' }], choir: ['strings', 0.62, 0.75, 0.42, 0, { in: 'BC' }], top: ['reed', 0.74, 0.9, 0.35, 0, { src: 'mel', in: 'AD' }], hot: ['drums', 0.78, 0.74, 0.12, 0, { raw: 1 }],
    },
    pat: {
      acid: ['..A1..A1..A1..A1|..A1..A1..A1.CB0', '.1A..1A..1A..8A.|.1A..1A..1A.B.0.'], pipes: ['1.2.3.2.4.3.2.3.', '3..2..1.3..2..4.'], stab: ['A.....A.........|............A.B.', '......A.....A...|A...............'],
      toll: ['8...............|................', '................'],
    },
    kit: {
      kit: { a: ['X...X...X...X...'] }, far: { K: ['x...............|........o.......', 'x...............|................'] }, hats: { h: ['x.xox.xox.xox.xo'], i: ['..x...x...x...x.'] },
      hammer: { s: ['....X.......X...'], K: ['..........x.....|..x...........x.', '......x.........|......x...x.....'] },
      hot: { J: ['................|............x...'], L: ['..x..x....x..x..|..x..x....x.xxxx'], N: ['..............oo|............oooo'] }, fill: { J: ['x...x...x.x.xxxx'], L: ['..x...x..x.x.x.x'] },
    },
    sec: {
      A: { ch: 'Am|%|Dm/A|%|F|C/E|Bb|E',
        mel: 'a4/4 b4/4 c5/8|g#4/4 a4/12|f5/6 d5/10|-|c5/6 a4/10|g4/6 e5/10|d5/2 bb4/6 f4/8|g#4/16' },
      B: { ch: 'F|G|Am|Em|Dm|Am/C|Bdim|E',
        mel: 'c5/6 f5/10|d5/16|e5/3 c5/3 a4/10|b4/8 g4/8|f4/6 a4/10|e5/16|d5/3 f5/3 b4/10|e5/8 g#4/8' },
      C: { ch: 'Am|F|G|C|Dm|Am/E|Bb|E',
        mel: 'e5/6 a5/10|f5/16|g5/3 d5/3 b4/10|e5/6 g5/10|a5/6 f5/10|e5/6 c5/10|d5/6 bb4/10|b4/16' },
      D: { thin: true, ch: 'Am|%|F|%|Dm/A|%|E|%',
        mel: '-|./8 e5/8|c5/16|-|./8 a4/8|d5/16|-|b4/8 g#4/8' },
    },
  },

  // The Undertaker's cart: a waltz on a gramophone that has been dropped more than once.
  shop: {
    bpm: 116, steps: 12, gain: 0.622, level: [-0.2, 0, 1.4], form: 'ABACDB', scale: 'd e f g a bb c', extra: 'c# eb b', disc: [1, 2],
    hush: 'horn', still: '',
    layers: {
      horn: ['tuba', 0, 0.62, 0.15], chop: ['dry', 0, 0.7, 0.2, 0, { ch: 1, len: 3, lp: 1700 }], squeeze: ['reed', 0, 0.5, 0.25, 0, { ch: 1, len: 3, lp: 1800 }], mel: ['viol', 0, 1, 0.35],
      pad: ['strings', 0, 0.4, 0.4], wheel: ['drums', 0, 0.9, 0.25], answer: ['mute', 0, 0.32, 0.35, 0, { src: 'bell' }], lead: ['mute', 0.4, 0.42, 0.35, 0, { src: 'mel', duo: 1 }],
      bass: ['bass', 0.55, 0.4, 0.05], choir: ['strings', 0.7, 0.45, 0.5],
    },
    pat: {
      horn: ['A...........|5...........', 'A...........|C.......5...'], chop: ['....A...A...'], squeeze: ['....A...A...', '....A.......|....A...A...'], bass: ['1...........'],
    },
    kit: {
      wheel: { D: ['x...........|o...........'], S: ['....o...o...|....o...o.o.'], G: ['............|............', '............|........o...'] },
    },
    sec: {
      A: { ch: 'Dm|A/C#|Dm|Gm|Bb|F/A|Em7b5|A',
        mel: 'f5/4 e5/4 d5/4|e5/8 a4/4|f5/6 g5/2 a5/4|bb4/12|d5/4 c5/4 bb4/4|c5/8 a4/4|g4/6 a4/2 bb4/4|a4/8 c#5/4',
        bell: '-|-|-|./4 d5/4 g5/4|-|-|-|./4 e5/4 a5/4' },
      B: { ch: 'F|C/E|Gm|Dm|Bb|Gm|A|Dm',
        mel: 'a5/8 f5/4|g5/6 f5/2 e5/4|d5/8 bb4/4|a4/12|bb4/4 d5/4 f5/4|g5/8 d5/4|c#5/4 e5/4 g5/4|f5/4 d5/4 ./4',
        bell: '-|-|-|./4 f5/4 d5/4|-|-|-|-' },
      C: { ch: 'F|Dm|Bb|C|F|Bb|Eb|A',
        mel: 'c5/4 f5/4 a5/4|a5/6 g5/2 f5/4|d5/4 f5/4 bb5/4|g5/12|a5/4 f5/4 c5/4|d5/6 c5/2 bb4/4|g4/4 bb4/4 eb5/4|c#5/8 e5/4',
        bell: '-|-|-|./4 e5/4 c5/4|-|-|-|-' },
      D: { thin: true, ch: 'Dm|%|Bbmaj7|%|Gm|%|A|%',
        mel: '-|./4 f5/4 e5/4|d5/12|-|./4 bb4/4 d5/4|g5/8 f5/4|e5/12|c#5/12' },
    },
  },
};
// Older names, and the plain fallback for a boss without a score of its own.
SONGS.ossuary = SONGS.trench; SONGS.cistern = SONGS.tide; SONGS.boss = SONGS['boss-v']; SONGS['boss-n'] = SONGS['boss-w']; SONGS['boss-r'] = SONGS['boss-y']; SONGS['boss-t'] = SONGS['boss-u'];
