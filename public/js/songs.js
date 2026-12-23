// The score: compact pattern data, played by audio.js. Every tune is original, written for this game. Its melodies were compared by interval with the
// openings (from memory) of some sixty marches, anthems, soldiers' songs, hymns and film and game themes, and bent away wherever six or more notes ran alike.
// Each army has a tune, a mode and a band of its own, as a band of that kind of army might have stood in a field in the 1930s; its boss and its
// walk in the Long Below play the same tune faster or slower. The hooks: trench e g b bb, rime e d c# g f#, tide g c bb, dune g c b d,
// pyre a b c g# a. The title's a d c# f e belongs to nobody.
//
// layers: name: [instrument, enters at intensity, gain, reverb send, octave shift, options]
//   options: src = play another layer's notes, to = leaves again at this intensity, v = pattern digits are chord voices (0 bass, 1-3 the voicing,
//   4-6 an octave up) instead of scale degrees, ch = every mark strikes the whole chord, duo = a second player a third or more below,
//   len = note length in steps, pw = add the fifth, lp = lowpass Hz
//   held: strings choir viol horn mute (muted trumpets) bugle (far off) reed (harmonium, accordion) organ flute ney bass; struck: pluck dry koto oud trem
//   (steel tremolo) bell glass bow chug (low strings) stab (trombones) tuba; drums
//   a held instrument without a pattern or tune holds the chords
// pat:    1-8 = degree above the chord's bass (1 3 5 are chord tones, 8 the octave), 0 = the step below, A-H = the same, accented
// kit:    X loud, x normal, o ghost; B great drum, A band drum with its plate, Y hollow drum, L M toms, N snare, W drag, K anvil, J hammer, G iron bells,
//         H O sheet metal shut and open, D T frame drum, V wide frame drum with snares, E F goblet drum: middle and rim, Q small brass plates, S bone, P the hull. '|' splits bars; lists rotate from section to section
// sec:    ch chord symbols ('%' holds, two in a bar split it), mel/bell 'note/steps' (a second line, for the bugle), thin = breakdown
// level:  trim in dB at intensity 0, 0.5 and 1, so that all scores are equally loud (music-test level)
// hush:   layers silent in the first half of a breakdown; still: silent for all of it
// bend:   { note: cents } for the players without frets (oud, ney, viol): degrees that lie between our semitones
// disc:   [how worn a record 0..1, clean from this intensity on]
export const SONGS = {
  // A harmonium in an empty hall, one fiddle, a bugle nobody answers. From a worn record.
  title: {
    bpm: 66, steps: 16, gain: 0.692, level: [-1.3, 0, -0.4], form: 'ABDLBL', scale: 'd e f g a bb c', extra: 'eb c# b', echo: [6, 0.3, 'mel'], disc: [0.62, 2],
    hush: 'bass low kit', still: '',
    layers: {
      reed: ['reed', 0, 0.95, 0.35, 0, { lp: 1600 }], pad: ['strings', 0, 0.5, 0.45], bass: ['bass', 0, 0.5, 0.05], mel: ['viol', 0, 0.85, 0.5], call: ['bugle', 0, 0.2, 1, 0, { src: 'bell' }],
      toll: ['bell', 0.15, 0.4, 0.7, 0, { len: 16 }], kit: ['drums', 0.2, 0.55, 0.4], choir: ['choir', 0.32, 0.7, 0.5], low: ['tuba', 0.5, 0.5, 0.2],
      lead: ['horn', 0.6, 0.42, 0.45, 0, { src: 'mel', duo: 1 }], top: ['choir', 0.78, 0.8, 0.6, 1, { src: 'mel' }],
    },
    pat: {
      bass: ['1...............|1.........5.....'], low: ['1.....1.5.......|1.....1.3...2...'], toll: ['8...............|................'],
    },
    kit: {
      kit: { A: ['x...............|x.........o.....'], W: ['............o...|........o...x...'], N: ['......o.o.......|......o.........'] },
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

  // Trench: the Iron Chancel marches in E minor and trips over B flat every time. Tuba and bass drum, muted trumpets in pairs, harmonium, trombones behind.
  trench: {
    bpm: 98, steps: 16, gain: 0.442, level: [-0.2, 0, 0.2], form: 'ABACDLBL', scale: 'e f# g a b c d', extra: 'f bb d#',
    hush: 'tuba kit iron chop lead', still: 'snare top hot',
    layers: {
      reed: ['reed', 0, 0.85, 0.3, 0, { lp: 2400 }], bass: ['bass', 0, 0.4, 0.05], tuba: ['tuba', 0, 0.72, 0.12], kit: ['drums', 0, 0.8, 0.16], mel: ['mute', 0, 0.72, 0.35, 0, { duo: 1 }],
      iron: ['drums', 0.2, 0.8, 0.3], chop: ['stab', 0.28, 0.5, 0.2, 0, { ch: 1, len: 2 }], snare: ['drums', 0.36, 0.75, 0.2], lead: ['horn', 0.48, 0.5, 0.32, 0, { src: 'mel', duo: 1 }],
      low: ['chug', 0.54, 0.5, 0.14], choir: ['choir', 0.64, 0.85, 0.45], top: ['horn', 0.74, 0.75, 0.3, -1, { src: 'mel' }], hot: ['drums', 0.74, 0.75, 0.14],
    },
    pat: {
      bass: ['1.......5.......|1.......5...0...'], tuba: ['A...5...A...5.0.|A...5...C...B.0.', 'A...5...A..15...|A...5...A.2.C.5.', 'A.....1.A...0...|A.....1.C.B.0...'],
      chop: ['..A...A...A...A.|..A...A...A.A.A.', '....A.......A...|....A.......A.A.', '..A...A...A...A.|............A...'], low: ['A.11A.11A.11A.11|A.11A.11A.11C.B.', 'A...A.1.A...A.11'],
    },
    kit: {
      kit: { A: ['X.......X.......|X.......X.....x.', 'X.......X.......|X.....x.X.......'], N: ['....o.......o.oo|....o.....o.o.oo'] },
      iron: { K: ['................|............X...', '................|....x.......X...'], S: ['....x.......x...'] },
      snare: { W: ['....X...........|....X.......x...', '....X.......X...'], N: ['x.....xxX.x.x.oo|x.....xxx.xoxoxx', 'x.oox.oo..oo..oo|x.oox.ooX.xxXxxx'], H: ['..x...x...x...x.'] },
      hot: { A: ['....x..x....x...|....x..x....x.x.'], O: ['x...............|x.......x.......'], M: ['................|..........x.xxxx'], N: ['.o.o.o.o.o.o.o.o'] },
      fill: { L: ['x.....x.x.x.xxxx'], N: ['........xxxxXxXX'] },
    },
    sec: {
      A: { ch: 'Em|C/E|Em|Bb|Em|Am|F#m7b5|B',
        mel: 'e4/6 g4/2 b4/4 bb4/4|g4/6 e4/2 c5/8|b4/6 a4/2 g4/4 e4/4|bb4/4 f4/4 d4/8|e4/6 g4/2 b4/4 bb4/4|c5/6 b4/2 a4/4 e5/4|c5/6 a4/2 f#4/8|d#4/6 f#4/2 b4/8' },
      B: { ch: 'G|D/F#|C|Em|Am|Em/G|F|B',
        mel: 'd5/8 b4/4 g4/4|a4/6 b4/2 d5/8|e5/8 c5/4 g4/4|b4/12 ./4|c5/6 b4/2 a4/4 c5/4|b4/6 e5/2 g5/8|f5/6 e5/2 c5/4 a4/4|b4/8 d#5/4 f#5/4' },
      C: { ch: 'Em|Bb|Em|Bb|C|Am|F#m7b5|B',
        mel: 'e5/2 e5/2 ./4 b4/4 e5/4|f5/4 d5/4 bb4/8|e5/2 e5/2 ./4 g5/4 e5/4|f5/4 bb5/4 f5/8|g5/6 e5/2 c5/8|e5/6 b4/2 c5/8|a4/6 e5/2 c5/8|d#5/8 b4/8' },
      D: { thin: true, ch: 'Em|%|C|%|Am|%|B|%',
        mel: '-|./8 b4/4 bb4/4|g4/16|-|./8 a4/4 b4/4|c5/12 b4/4|f#4/16|d#4/8 b4/8' },
      L: { ch: 'Em|C|G|Bb|Am|Em/B|F#m7b5|B',
        mel: 'e5/6 g5/2 b5/4 bb5/4|g5/6 e5/2 c5/8|d5/6 g5/2 b5/8|bb5/6 f5/2 d5/8|c5/6 e5/2 a5/8|g5/6 f#5/2 e5/4 b4/4|c5/6 e5/2 a5/4 c5/4|b4/4 d#5/4 f#5/8' },
    },
  },

  // Rime: men's voices without words, a slow tread with iron bells on it, steel strings in tremolo, and a button accordion that comes up out of the cold.
  rime: {
    bpm: 78, steps: 16, gain: 0.678, level: [-0.6, 0, -0.2], form: 'ABACDLBL', scale: 'b c# d e f# g a', extra: 'a# c', echo: [6, 0.25, 'mel'],
    hush: 'kit lead bayan tick', still: 'hot',
    layers: {
      deep: ['choir', 0, 0.95, 0.5, -1], bass: ['bass', 0, 0.6, 0.05], mel: ['trem', 0, 1, 0.4], kit: ['drums', 0, 0.85, 0.3], pad: ['strings', 0.12, 0.55, 0.4],
      bayan: ['reed', 0.24, 0.85, 0.25, 0, { ch: 1, len: 3 }], tick: ['drums', 0.28, 0.75, 0.25], pulse: ['chug', 0.36, 0.62, 0.12], lead: ['reed', 0.46, 0.72, 0.32, 0, { src: 'mel', duo: 1 }],
      choir: ['choir', 0.58, 0.8, 0.55], horn: ['horn', 0.72, 0.52, 0.35, -1, { src: 'mel' }], hot: ['drums', 0.74, 0.8, 0.2],
    },
    pat: {
      bass: ['1.......5.......|1.......5.......', '1.......1.......|1.......5...0...'], bayan: ['....A.......A...', '....A..A....A..A|....A..A....A.A.', '......A.......A.'],
      pulse: ['A...1.1.A...1.1.', 'A.1.1.1.A.1.1.1.|A.1.1.1.A.0.1.2.'],
    },
    kit: {
      kit: { B: ['X.......X.......|X.......X.....x.'], G: ['....x.......x...|....x.......x..o', '..o.x...o...x...|..o.x...o...x.x.'] },
      tick: { N: ['....x..o....x...|....x..o....x.oo'], K: ['................|............x...'], G: ['x.o.x.o.x.o.x.o.'] },
      hot: { L: ['..x...x...x...x.|..x...x...x.x.x.'], B: ['....x.......x...|....x.......x.x.'], N: ['..o...o...o...oo|..o...o...o.oxxx'], O: ['x...............|........x.......'] },
      fill: { L: ['x...x...x.x.x.xx'], M: ['..x...x....x.x..'] },
    },
    sec: {
      A: { ch: 'Em|Bm|Bm/D|F#m|Em|A|G|F#',
        mel: 'e5/6 d5/2 c#5/4 g4/4|f#4/12 b4/4|d5/6 e5/2 f#5/4 b4/4|c#5/12 ./4|e5/6 d5/2 c#5/4 g4/4|a4/8 e5/8|d5/6 c#5/2 b4/4 g4/4|a#4/12 ./4' },
      B: { ch: 'Bm|A|G|D|Em|Bm/D|C|F#',
        mel: 'f#5/8 d5/4 b4/4|e5/6 c#5/2 a4/8|d5/8 b4/4 g4/4|a4/12 d5/4|g5/6 f#5/2 e5/4 b4/4|d5/6 f#5/2 b5/8|g5/6 e5/2 c5/8|a#4/4 c#5/4 f#5/8' },
      C: { ch: 'G|Em|Bm|F#m|G|A|Em|F#',
        mel: 'b4/4 b4/2 a4/2 g4/4 d5/4|e5/12 ./4|d5/4 d5/2 c#5/2 b4/4 f#5/4|c#5/12 ./4|b4/4 b4/2 d5/2 g5/8|e5/4 e5/2 c#5/2 a4/8|g4/4 b4/4 e5/8|f#5/8 c#5/4 a#4/4' },
      D: { thin: true, ch: 'Bm|%|Em|%|G|%|F#|%',
        mel: '-|./8 f#4/8|g4/16|-|./4 d5/4 c#5/4 b4/4|g4/16|a#4/16|c#5/16' },
      L: { ch: 'Em|Bm|D|A|Em|Bm/F#|G|F#',
        mel: 'g5/6 f#5/2 e5/4 b5/4|b5/8 f#5/8|a5/6 f#5/2 d5/8|e5/6 c#5/2 a4/4 e5/4|e5/6 d5/2 c#5/4 g5/4|f#5/8 b5/8|d6/6 b5/2 g5/8|f#5/8 a#5/8' },
    },
  },

  // Tide: a breathy flute over an open drone, silk strings, drums as wide as doors with silence between them, and the hull leaning on its frames.
  tide: {
    bpm: 82, steps: 16, gain: 0.483, level: [-0.2, 0, 0.2], form: 'ABACDLBL', scale: 'c d eb f g ab bb', extra: 'db b', echo: [6, 0.3, 'mel koto'],
    hush: 'kit low lead koto', still: 'odd hot',
    layers: {
      pad: ['strings', 0, 0.55, 0.4], bass: ['bass', 0, 0.55, 0.06], scrape: ['bow', 0, 0.4, 0.55, 0, { v: 1, len: 16 }], mel: ['flute', 0, 0.7, 0.5], kit: ['drums', 0, 0.9, 0.35],
      hull: ['drums', 0, 0.9, 0.8], koto: ['koto', 0.1, 1.1, 0.35, 0, { v: 1, len: 6 }], low: ['chug', 0.34, 0.6, 0.16], odd: ['drums', 0.38, 1.15, 0.3],
      line: ['koto', 0.44, 0.85, 0.3, 0, { src: 'mel' }], lead: ['viol', 0.5, 0.8, 0.4, 0, { src: 'mel' }], choir: ['choir', 0.6, 0.75, 0.5], horn: ['horn', 0.72, 0.5, 0.35, -1, { src: 'mel' }],
      hot: ['drums', 0.74, 0.85, 0.2],
    },
    pat: {
      bass: ['1...............|1.........1.....'], scrape: ['2...............|................', '3...............|................'],
      koto: ['1.....2.3...5...|......4.3.......', '..3.5.......2...|1...2.3.......5.', '5...4.3...2.....|..1...2.3.5.....'],
      low: ['A.....1.A...1...|A.....1.A.1.1.1.', 'A..1..A.1..1..1.|A..1..A.1..1.B0.'],
    },
    kit: {
      kit: { Y: ['X.........x.....|X.....x.........', 'X.....x...x.....|X.........x.x...'], T: ['............o...|..........o.o.oo', '......o.......o.|......o...o.o.o.'] },
      hull: { P: ['................|x...............', '................|................'], S: ['................|............o...'] },
      odd: { S: ['....x.......x...|....x.......x.x.'], T: ['x..x..x.x..x..x.|x..x..x.x.xxx.xx'], K: ['................|......x.........'] },
      hot: { Y: ['...x..x....x..x.|...x..x...xxx.xx'], M: ['x..x..x.x..x..x.|x..x..x.xxx.xxxx'], O: ['x...............|................'] },
      fill: { M: ['x...x..x.x.xxxxx'], Y: ['........x...x.x.'] },
    },
    sec: {
      A: { ch: 'Cm|%|Bb/C|%|Fm/C|%|Cm|%',
        mel: 'g4/3 c5/3 bb4/10|./6 eb5/2 c5/8|f5/3 d5/3 bb4/10|./8 g4/4 bb4/4|c5/3 f5/3 eb5/10|./6 c5/2 ab4/8|g4/12 f4/4|c4/2 f4/2 g4/12' },
      B: { ch: 'Eb|Bb/D|Fm|Cm|Ab|Eb/G|Fm|Gsus4',
        mel: 'g5/8 f5/4 eb5/4|d5/10 ./6|c5/3 eb5/3 f5/10|g5/6 eb5/2 c5/8|eb5/3 c5/3 ab4/10|bb4/6 eb5/2 g5/8|ab5/3 f5/3 c5/2 ab4/8|g4/8 c5/8' },
      C: { ch: 'Cm|Db|Cm|Db|Fm|Cm|Ab|G',
        mel: 'c5/3 c5/1 g5/12|f5/3 db5/3 ab4/10|c5/3 c5/1 eb5/12|f5/3 ab5/3 f5/10|c6/8 ab5/4 f5/4|g5/12 ./4|eb5/3 c5/3 ab4/10|b4/8 d5/8' },
      D: { thin: true, ch: 'Cm|%|Abmaj7|%|Fm|%|Gsus4|%',
        mel: '-|./4 g5/12|-|./6 eb5/2 c5/8|-|./4 ab4/6 c5/6|c5/16|g4/16' },
      L: { ch: 'Cm|Bb|Ab|Eb|Fm|Cm/G|Db|G',
        mel: 'g5/3 c6/3 bb5/10|f5/3 bb5/3 d5/10|eb5/3 ab5/3 c6/10|bb5/6 g5/2 eb5/8|c5/3 f5/3 ab5/10|g5/6 eb5/2 c5/8|db5/3 f5/3 ab5/10|g5/8 b4/8' },
    },
  },

  // Dune: a lute over a low drone, a breathy reed pipe, goblet and frame drums that count 3 3 4 3 3; fiddles take up the tune, and at the height a few muted trumpets.
  // The mode has a flat second, a raised third and a sixth that leans up when the tune climbs; the third section moves to the fourth degree and rests there.
  dune: {
    bpm: 94, steps: 16, gain: 0.505, level: [-0.2, -0.1, 0.7], form: 'ABACDLBL', scale: 'g ab b c d eb f', extra: 'e bb f#', bend: { ab: 12, b: -14, e: -45 }, echo: [3, 0.18, 'mel'],
    hush: 'low clap lead', still: 'hot kit',
    layers: {
      drone: ['bow', 0, 0.7, 0.35, 0, { len: 16 }], oud: ['oud', 0, 0.85, 0.16, 0, { len: 2 }], mel: ['ney', 0, 0.6, 0.4], bass: ['bass', 0, 0.5, 0.05], kit: ['drums', 0, 0.85, 0.16],
      call: ['ney', 0, 0.17, 1, 0, { src: 'bell' }], lute: ['oud', 0.18, 0.9, 0.18, 0, { src: 'mel' }], clap: ['drums', 0.25, 0.8, 0.2], low: ['chug', 0.36, 0.56, 0.12],
      lead: ['viol', 0.46, 0.95, 0.32, 0, { src: 'mel' }], stab: ['stab', 0.58, 0.4, 0.22, 0, { ch: 1, len: 2 }], brass: ['mute', 0.7, 0.42, 0.3, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.8, 0.14],
    },
    pat: {
      drone: ['1...............|................', '5...............|................'], bass: ['1.....1...1.....|1.....1...5.....', '1.....1...1..1..|1.....1...1.....'],
      oud: ['A..5..1.4.5..1..|A..5..8.7.5..4..', 'A..1..5.6.5..4..|A..1..5.4.3..2..', 'A.1...5...8..5..|A.1...4...3..1..'],
      low: ['A..1..A...A..1..|A..1..A...A..0..', 'A..1.1A.1.A..1.1|A..1.1A.1.A..2.0'], stab: ['A.....A.........|................', '................|A.....A...A.....'],
    },
    kit: {
      kit: { E: ['X.....x...X.....|X.....x...X..o..', 'X..x......X.....|X..x..x...X.....'], F: ['...x.o..x....x.o|...x.o..x..o.x.x', '..o...x.x..o.x..|..o....ox..o.xox'] },
      clap: { Q: ['x..xo.x.x..xo.x.', 'xo.x..xox..x.ox.'], V: ['X.........x.....|X...............'] },
      hot: { D: ['x..x..x.x.x..x..|x..x..x.x.xx.xx.'], T: ['.ox.ox.o.o.ox.ox'], V: ['X.....x...X.....|X.....x...X..x..'] },
      fill: { D: ['x..x..x.x.x..x..'], F: ['x.oxx.oxx.xxxxxx'] },
    },
    sec: {
      A: { ch: 'G|%|Ab/G|G|Cm|G|Fm|G',
        mel: 'g4/3 c5/3 b4/2 d5/8|eb5/2 d5/2 c5/2 d5/2 b4/8|c5/3 eb5/3 d5/2 c5/4 ab4/4|b4/2 ab4/2 g4/12|c5/3 d5/3 eb5/2 g5/8|f5/2 eb5/2 d5/4 b4/2 c5/2 d5/4|ab4/3 c5/3 f5/2 eb5/2 d5/2 c5/4|b4/3 ab4/3 g4/10',
        bell: '-|-|-|./6 d5/2 f5/2 d5/6|-|-|-|./8 d5/8' },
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
    },
  },

  // Pyre: a requiem at a walk. Organ, horns in pairs, anvil and tolling bell; choir and trombones as it builds.
  pyre: {
    bpm: 80, steps: 16, gain: 0.514, level: [-1.1, 0, 0.4], form: 'ABACDLBL', scale: 'a b c d e f g', extra: 'bb g#',
    hush: 'kit tuba hammer stab lead', still: 'hot',
    layers: {
      organ: ['organ', 0, 0.85, 0.4], mel: ['horn', 0, 0.5, 0.4, 0, { duo: 1 }], bass: ['bass', 0, 0.45, 0.04], tuba: ['tuba', 0, 0.66, 0.15], kit: ['drums', 0, 0.85, 0.2],
      toll: ['bell', 0, 0.6, 0.6, 0, { len: 16 }], hammer: ['drums', 0.2, 0.85, 0.28], choir: ['choir', 0.32, 0.78, 0.5], low: ['chug', 0.38, 0.6, 0.12],
      stab: ['stab', 0.46, 0.52, 0.22, 0, { ch: 1, len: 3 }], deep: ['choir', 0.54, 0.8, 0.45, -1], lead: ['stab', 0.6, 0.55, 0.3, 0, { src: 'mel', len: 6 }],
      top: ['organ', 0.73, 1, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.8, 0.15],
    },
    pat: {
      toll: ['8...............|................', '................|8...............'], bass: ['1.......1.......'], tuba: ['A.......5...1...|A.......A...0...', 'A.....1.A.......|A.....1.A...B.0.'],
      low: ['A...1.1.A...1.1.|A...1.1.A.1.B.0.', 'A.11A.11A.11A.11|A.11A.11C.11B.0.'], stab: ['A...........A...|A...............', '....A.......A...|....A.......A.A.'],
    },
    kit: {
      kit: { B: ['X.......X.......|X.......X.....x.', 'X.......X.....x.|X.....x.X.......'], N: ['......oo......oo|......oo....oooo'] },
      hammer: { K: ['....X.......X...|....X.......X.o.', '....X.......X...|....X..x....X...'], J: ['x...............|x.......x.......'] },
      hot: { J: ['....x.......x...|....x.......x.x.'], W: ['..x...x...x...x.|..x...x...x.x.x.'], L: ['..x..x....x..x..|..x..x....xxxxxx'], O: ['x...............|x...............'] },
      fill: { J: ['x.......x...x.x.'], L: ['..x...x..x.x.x.x'] },
    },
    sec: {
      A: { ch: 'Am|%|Dm|E|Am|F|Bb|E',
        mel: 'a4/6 b4/2 c5/4 g#4/4|a4/12 e5/4|f5/6 e5/2 d5/4 a4/4|b4/12 ./4|c5/6 d5/2 e5/4 b4/4|c5/8 a4/4 f4/4|d5/6 bb4/2 f4/8|g#4/8 b4/8' },
      B: { ch: 'F|C/E|Dm|Am|F|G|Em|E',
        mel: 'a4/8 c5/4 f5/4|e5/12 c5/4|d5/6 e5/2 f5/4 d5/4|e5/12 ./4|a5/8 g5/4 f5/4|g5/6 d5/2 b4/8|e5/6 g5/2 b5/8|g#5/12 ./4' },
      C: { ch: 'Dm|Am|Bb|F|Dm|Am/C|Bdim|E',
        mel: 'd5/8 f5/8|e5/8 a4/8|bb4/6 c5/2 d5/8|c5/12 a4/4|f5/8 d5/4 a5/4|e5/8 c5/8|d5/6 f5/2 b4/8|e5/8 g#4/8' },
      D: { thin: true, ch: 'Am|%|F|%|Dm|%|E|%',
        mel: '-|./8 e5/8|c5/16|-|./8 a4/8|f4/16|-|g#4/8 b4/8' },
      L: { ch: 'Am|F|Dm|E|Am|C/G|Bb|E',
        mel: 'a5/6 b5/2 c6/4 g#5/4|a5/8 f5/4 c5/4|f5/6 a5/2 d5/8|e5/6 g#5/2 b5/8|c6/6 b5/2 a5/4 e5/4|g5/8 e5/4 c5/4|d5/6 f5/2 bb5/8|b5/6 g#5/2 e5/8' },
    },
  },

  // The Chancel Gun: the trench march at a run, twelve to the bar.
  'boss-v': {
    bpm: 146, steps: 12, gain: 0.413, level: [0.2, 0, -0.7], form: 'ABADLBL', scale: 'e f# g a b c d', extra: 'f bb d#', push: 1.05,
    hush: 'low tuba kit iron chop lead', still: 'hot',
    layers: {
      tuba: ['tuba', 0, 0.7, 0.1], bass: ['bass', 0, 0.4, 0.04], kit: ['drums', 0, 0.76, 0.12], mel: ['horn', 0, 0.5, 0.3, 0, { duo: 1 }], reed: ['reed', 0, 0.5, 0.25, 0, { lp: 2600 }],
      low: ['chug', 0.1, 0.55, 0.1], iron: ['drums', 0.18, 0.85, 0.22], chop: ['stab', 0.28, 0.5, 0.2, 0, { ch: 1, len: 2 }], snare: ['drums', 0.4, 0.75, 0.15],
      bray: ['mute', 0.48, 0.6, 0.3, 0, { src: 'mel' }], choir: ['choir', 0.56, 0.75, 0.45], lead: ['stab', 0.72, 0.55, 0.3, 0, { src: 'mel', len: 4 }],
      top: ['horn', 0.74, 0.75, 0.3, -1, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.12],
    },
    pat: {
      bass: ['1.....1.....|1.....1..1..'], low: ['A.1A.1A.1A.1|A.1A.1B.1A.0', 'A11A11A11A11|A11A11C.2B.1', 'A.1.1.A.1.1.|A.1.1.A.B.C.'],
      tuba: ['A.....5.....|A.....5..0..', 'A..1..A..5..|A..1..C..B..'], chop: ['...A.....A..|...A.....A.A', '...A..A..A..|A..A.....A..'],
    },
    kit: {
      kit: { A: ['X.....X.....|X.....X...x.', 'X.....X..x..|X..x..X..x.x'], N: ['..o..o..o..o|..o..o..o.oo'] },
      iron: { K: ['...X.....X..|...X.....X..', '......X.....|......X...x.'] },
      snare: { N: ['o.oX.oo.oX.o|o.oX.oo.oXxx'], W: ['............|...x........'], H: ['x.xx.xx.xx.x'] },
      hot: { B: ['.x..x..x..x.|.x..x..x.x.x'], L: ['............|......xxxxxx'], O: ['x.....x.....'] },
      fill: { L: ['x..x..xxxxxx'], K: ['x..x..x..x..'] },
    },
    sec: {
      A: { ch: 'Em|Bb|Em|%|C|Am|F#m7b5|B',
        mel: 'e5/3 g5/3 b5/2 bb5/4|f5/3 d5/3 bb4/6|e5/3 g5/3 b5/2 bb5/4|a5/4 g5/2 e5/6|c5/3 e5/3 g5/2 e5/4|c5/4 b4/2 a4/6|f#4/3 a4/3 c5/2 e5/4|d#5/6 b4/6' },
      B: { ch: 'Am|Em/G|F|C|Am|Em/G|F|B',
        mel: 'a5/6 e5/3 c5/3|b4/6 g4/6|f5/4 e5/2 c5/6|e5/6 g5/6|a5/3 b5/3 c6/6|g5/6 b4/6|a4/3 c5/3 f5/6|d#5/6 f#5/6' },
      D: { thin: true, ch: 'Em|%|C|%|Bb|%|B|%',
        mel: '-|./6 b4/3 bb4/3|g4/12|-|f5/12|./6 d5/6|b4/12|d#5/12' },
      L: { ch: 'Em|G|Bb|Am|C|Em/B|F#m7b5|B',
        mel: 'b5/3 g5/3 e5/2 g5/4|d5/3 g5/3 b5/6|bb5/3 f5/3 d5/6|c5/3 e5/3 a5/6|g5/3 e5/3 c5/2 g5/4|e5/3 g5/3 b5/6|a5/4 e5/2 c5/6|b4/3 d#5/3 f#5/6' },
    },
  },

  // Mother Avalanche: the falling line of the ice, doubled, with bells on.
  'boss-w': {
    bpm: 152, steps: 16, gain: 0.46, level: [-0.5, 0, 0.7], form: 'ABADLBL', scale: 'b c# d e f# g a', extra: 'a# c', push: 1.04,
    hush: 'kit lead bayan snare', still: 'hot',
    layers: {
      pulse: ['chug', 0, 0.62, 0.1], bass: ['bass', 0, 0.55, 0.04], kit: ['drums', 0, 0.85, 0.15], deep: ['choir', 0, 0.65, 0.45, -1], mel: ['trem', 0, 1, 0.3],
      lead: ['horn', 0.2, 0.52, 0.32, 0, { src: 'mel' }], snare: ['drums', 0.28, 0.8, 0.18], pad: ['strings', 0.3, 0.7, 0.3], bayan: ['reed', 0.4, 0.8, 0.22, 0, { ch: 1, len: 2 }],
      choir: ['choir', 0.54, 0.8, 0.5], top: ['reed', 0.73, 0.9, 0.3, 0, { src: 'mel', duo: 1 }], hot: ['drums', 0.74, 0.85, 0.12],
    },
    pat: {
      bass: ['1.......1.......|1.......1.....1.'], pulse: ['A111A111A111A111|A111A111A111B101', 'A.11A.11A.11A.11|A.11A.11C.11B.11'],
      bayan: ['..A...A...A...A.', '..A..A....A..A..|..A..A....A.A.A.'],
    },
    kit: {
      kit: { B: ['X...x...X...x...|X...x...X...x.x.', 'X.....x.X.....x.|X.....x.X..x..x.'], G: ['..x...x...x...x.', 'x.x.x.x.x.x.x.x.'] },
      snare: { N: ['....X.......X...|....X.......X.oo', '....X..o.o..X...|....X..o.o..X.xx'], H: ['x.x.x.x.x.x.x.x.'], O: ['................|x...............'] },
      hot: { B: ['..x.......x.....|..x.......x...xx'], N: ['..o...oo..o...oo|..o...oo..o.oxxx'], M: ['............x.x.|........x.x.x.x.'], O: ['....x.......x...'] },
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
    },
  },

  // The Drowned Bell: the tide in seven.
  'boss-y': {
    bpm: 136, steps: 14, gain: 0.393, level: [-1.4, 0, 0.1], form: 'ABADLBL', scale: 'c d eb f g ab bb', extra: 'db b', push: 1.05, echo: [6, 0.25, 'mel'],
    hush: 'kit low line odd', still: 'hot',
    layers: {
      low: ['chug', 0, 0.62, 0.12], bass: ['bass', 0, 0.55, 0.05], kit: ['drums', 0, 0.88, 0.18], mel: ['flute', 0, 0.65, 0.4], line: ['koto', 0, 0.85, 0.25, 0, { src: 'mel' }],
      pad: ['strings', 0, 0.6, 0.3], toll: ['bell', 0.1, 0.4, 0.5, 0, { len: 14 }], lead: ['viol', 0.22, 0.75, 0.35, 0, { src: 'mel' }], odd: ['drums', 0.28, 0.85, 0.22],
      scrape: ['bow', 0.36, 0.5, 0.5, 0, { v: 1, len: 14 }], stab: ['stab', 0.44, 0.48, 0.25, 0, { ch: 1, len: 2 }], choir: ['choir', 0.54, 0.8, 0.48],
      top: ['horn', 0.73, 0.72, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.14],
    },
    pat: {
      bass: ['1.....1...1...|1.....1...5...'], low: ['A.1.1.A.1.A.1.|A.1.1.A.1.B.0.', 'A.11A.1.A.11B.|A.11A.1.A.C.B.'], scrape: ['3.............|..............'],
      stab: ['A.....A.......|..........A...', '......A...A...|A.............'], toll: ['8.............|..............'],
    },
    kit: {
      kit: { Y: ['X.....x...x...|X.....x...x.x.', 'X...x.....X...|X...x.....X..x'], T: ['..x.x...x...x.|..x.x...x.x.xx'] },
      odd: { K: ['......X.......|......X...x...', '......X.......|..x...X.......'], N: ['..o...x..o..x.|..o...x..o.xxx'], S: ['x...x.....x...'] },
      hot: { L: ['...x....x..x.x|...x....x.xxxx'], H: ['oxoxoxoxoxoxox'], B: ['..x.......x...|..x...x.....xx'], P: ['..............|x.............', '..............'] },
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
    },
  },

  // The Salt Colossus: the dune tune, stamping. Wide frame drums, low brass, and all the fiddles on the melody.
  'boss-u': {
    bpm: 138, steps: 16, gain: 0.435, level: [-0.4, 0, 0.3], form: 'ABADLBL', scale: 'g ab b c d eb f', extra: 'e bb f#', bend: { ab: 12, b: -14, e: -45 }, push: 1.05,
    hush: 'low clap lead', still: 'hot',
    layers: {
      drone: ['bow', 0, 0.5, 0.3, 0, { len: 16 }], oud: ['oud', 0, 0.85, 0.12, 0, { len: 2 }], low: ['chug', 0, 0.58, 0.1], bass: ['bass', 0, 0.5, 0.04], kit: ['drums', 0, 0.85, 0.14], mel: ['viol', 0, 0.85, 0.25],
      lute: ['oud', 0, 0.8, 0.15, 0, { src: 'mel' }], pipe: ['ney', 0.16, 0.42, 0.35, 1, { src: 'mel' }], clap: ['drums', 0.28, 0.65, 0.16], tuba: ['tuba', 0.36, 0.5, 0.12], stab: ['stab', 0.44, 0.46, 0.2, 0, { ch: 1, len: 2 }],
      lead: ['horn', 0.54, 0.5, 0.3, 0, { src: 'mel' }], brass: ['mute', 0.66, 0.4, 0.28, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.12],
    },
    pat: {
      drone: ['1...............|................'], bass: ['1.....1...1.....'], tuba: ['1.....1...1.....|1.....1...5.....', '1..1..1...1..1..|1.....1...1.....'],
      oud: ['A..5..1.4.5..1..|A..5..8.7.5..4..', 'A.11..5.6.5..4..|A.11..5.4.3..2..'], low: ['A.1A.1A.1.A.1A.1|A.1A.1A.1.A.1B.0', 'A..A..A.1.A..A..|A..A..A.1.A..C.B'],
      stab: ['A..A..........A.|A...............', '................|A..A..A...A.....'],
    },
    kit: {
      kit: { V: ['X.....x...X.....|X.....x...X..x..', 'X..x..x...X.....|X.....x...X..x..'], E: ['x..x..X...x..x..'], F: ['.ox.ox.ox..oxox.|.ox.ox.oxx.oxoxx'] },
      clap: { Q: ['x..xo.x.x..xo.x.'], N: ['......x.....X...|......x.....X..o'], D: ['x..x....x.x..x..'] },
      hot: { B: ['X.........X.....|X..x..x...X.....'], M: ['x..x..x.x.x..x..|x..x..x.x.xxxxx.'], T: ['oxoxoxoxoxoxoxox'], O: ['x...............|..........x.....'] },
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
    },
  },

  // The Pyre Regent: full organ, full brass, every hammer.
  'boss-z': {
    bpm: 158, steps: 16, gain: 0.398, level: [-0.6, 0, 0.5], form: 'ABADLBL', scale: 'a b c d e f g', extra: 'bb g#', push: 1.04,
    hush: 'kit tuba hammer stab', still: 'hot lead',
    layers: {
      tuba: ['tuba', 0, 0.66, 0.08], kit: ['drums', 0, 0.85, 0.1], mel: ['horn', 0, 0.52, 0.3, 0, { duo: 1 }], organ: ['organ', 0, 0.8, 0.3], bass: ['bass', 0, 0.4, 0.04],
      hammer: ['drums', 0.16, 0.85, 0.2], low: ['chug', 0.24, 0.6, 0.1], stab: ['stab', 0.36, 0.5, 0.2, 0, { ch: 1, len: 2 }], choir: ['choir', 0.46, 0.84, 0.45],
      deep: ['choir', 0.58, 0.5, 0.4, -1], toll: ['bell', 0.64, 0.55, 0.5, 0, { len: 12 }], lead: ['stab', 0.72, 0.52, 0.28, 0, { src: 'mel', len: 4 }],
      top: ['organ', 0.74, 0.8, 0.3, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.1],
    },
    pat: {
      bass: ['1.......1.......'], low: ['1817181715171817|1817181754325432', '1.8.1.7.1.8.5.7.|1.8.1.7.8.7.5.4.'], tuba: ['A...1...A...1.0.|A...1...C...B.0.', 'A.....A.....A...|A.....A.C...B...'],
      toll: ['8...............|................'], stab: ['A..A............|............A.A.', 'A.......A.......|......A.....B...'],
    },
    kit: {
      kit: { B: ['X...x...X...x...|X...x...X...x.x.', 'X..x..x.X..x..x.|X..x..x.X.x.x.x.'], H: ['..x...x...x...x.'] },
      hammer: { J: ['....X.......X...|....X.......X...', '....X.......X...|....X.......X.x.'], K: ['..........x.....|......x..x......'] },
      hot: { B: ['..x...x...x...x.|..x...x...x.xxxx'], N: ['....x..o....x..o|....x..o..ooxxxx'], H: ['xoxoxoxoxoxoxoxo'], O: ['x.......x.......'] },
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
    },
  },

  // The bells are allowed to ring.
  win: {
    bpm: 74, steps: 16, gain: 0.542, level: [-1.3, 0, 1.2], form: 'ABDL', scale: 'd e f# g a b c#', extra: '', echo: [6, 0.25, 'call'],
    hush: 'bass kit lead', still: '',
    layers: {
      organ: ['organ', 0, 0.65, 0.4], pad: ['strings', 0, 0.8, 0.4], bass: ['bass', 0, 0.5, 0.05], mel: ['horn', 0, 0.52, 0.4, 0, { duo: 1 }], call: ['bugle', 0, 0.18, 1, 0, { src: 'bell' }],
      kit: ['drums', 0, 0.75, 0.35], choir: ['choir', 0.15, 0.78, 0.5], toll: ['bell', 0.2, 0.5, 0.6, 0, { len: 16 }], lead: ['viol', 0.4, 0.72, 0.4, 0, { src: 'mel' }],
      low: ['tuba', 0.6, 0.5, 0.2], top: ['choir', 0.7, 0.9, 0.5, 1, { src: 'mel' }],
    },
    pat: {
      bass: ['1...............|1.......5.......'], toll: ['8...............|................', '8.......5.......'], low: ['1.......5.......|1.......3...2...'],
    },
    kit: {
      kit: { A: ['X...............|x.........x.....'], W: ['............x...|........x...x...'] },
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
    bpm: 58, steps: 16, gain: 0.757, level: [-0.9, 0, 0.6], form: 'ABDL', scale: 'd e f g a bb c', extra: 'eb c#',
    hush: 'bass kit', still: '',
    layers: {
      reed: ['reed', 0, 0.8, 0.4, 0, { lp: 1900 }], pad: ['strings', 0, 0.55, 0.45], bass: ['bass', 0, 0.55, 0.06], mel: ['viol', 0, 0.85, 0.5], toll: ['bell', 0, 0.42, 0.6, 0, { len: 16 }],
      call: ['bugle', 0, 0.2, 1, 0, { src: 'bell' }], kit: ['drums', 0.1, 0.6, 0.4], deep: ['choir', 0.2, 0.7, 0.5, -1], choir: ['choir', 0.45, 0.75, 0.5],
      low: ['horn', 0.6, 0.6, 0.45, -1, { src: 'mel' }],
    },
    pat: {
      bass: ['1...............'], toll: ['8...............|................'],
    },
    kit: {
      kit: { A: ['x...............|o...............'], W: ['............o...|................'] },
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
    bpm: 84, steps: 12, gain: 0.523, level: [2.7, 0, -0.3], form: 'ABACDBAC', scale: 'e f# g a b c d', extra: 'f bb d#', disc: [0.55, 0.34],
    hush: 'low kit iron stab lead', still: 'snare top hot',
    layers: {
      reed: ['reed', 0, 0.75, 0.4, 0, { lp: 2000 }], pad: ['strings', 0, 0.5, 0.45], bass: ['bass', 0, 0.5, 0.05], mel: ['mute', 0, 0.48, 0.6], toll: ['bell', 0, 0.4, 0.7, 0, { len: 12 }],
      far: ['drums', 0, 0.34, 1, 0, { to: 0.42 }], kit: ['drums', 0.18, 0.8, 0.18], tuba: ['tuba', 0.24, 0.66, 0.14], low: ['chug', 0.32, 0.55, 0.14], iron: ['drums', 0.38, 0.8, 0.3],
      stab: ['stab', 0.46, 0.48, 0.25, 0, { ch: 1, len: 3 }], lead: ['horn', 0.5, 0.5, 0.35, 0, { src: 'mel', duo: 1 }], choir: ['choir', 0.62, 0.7, 0.45], snare: ['drums', 0.68, 0.7, 0.2],
      top: ['horn', 0.8, 0.75, 0.3, -1, { src: 'mel' }], hot: ['drums', 0.8, 0.65, 0.12],
    },
    pat: {
      bass: ['1...........|1.....5.....', '1.....1.....|1...........'], low: ['A.11.1A.11.1|A.11.1A.2.1.', 'A..1.1A..1.1|A..1.1A.32.1', 'A11A11A11A11|A11A11A.C.B.'],
      stab: ['A...........|......A.....', 'A.....A.....|............'], toll: ['8...........|............', '............'], tuba: ['A.....5.....|A.....5..0..', 'A.....1.....|A.....C..B..'],
    },
    kit: {
      far: { K: ['......x.....|............', '............|...x.....o..'], D: ['............|x..o........', 'o...........|............'] },
      kit: { B: ['X.....x..x..|X.....x...x.', 'X..x..X.....|X..x..X..x..'], D: ['..x..x..x..x|..x..x..x.xx', '....x.x...x.|....x.x..x.x'] },
      iron: { K: ['...x.....X..|...x.....X..', '......X.....|......X...x.'] },
      snare: { N: ['o.oX.oo.oX.o|o.oX.oo.oXxx'], H: ['x.xx.xx.xx.x'] },
      hot: { B: ['.x..x..x..x.|.x..x..x.x.x'], L: ['............|......x.xxxx'] }, fill: { L: ['x..x..x.xxxx'] },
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
    bpm: 76, steps: 16, gain: 0.749, level: [1, 0, 0.3], form: 'ABACDC', scale: 'b c# d e f# g a', extra: 'a# c', echo: [6, 0.3, 'mel'], disc: [0.45, 0.34],
    hush: 'kit lead tick pulse', still: 'hot',
    layers: {
      deep: ['choir', 0, 0.85, 0.55, -1], pad: ['strings', 0, 0.42, 0.45], bass: ['bass', 0, 0.55, 0.05], mel: ['trem', 0, 0.9, 0.5], far: ['drums', 0, 0.45, 1, 0, { to: 0.4 }],
      pulse: ['chug', 0.18, 0.6, 0.12], kit: ['drums', 0.24, 0.78, 0.28], bayan: ['reed', 0.32, 0.6, 0.3, 0, { ch: 1, len: 3 }], tick: ['drums', 0.4, 0.7, 0.2],
      lead: ['reed', 0.48, 0.72, 0.4, 0, { src: 'mel', duo: 1 }], choir: ['choir', 0.6, 0.78, 0.55], horn: ['horn', 0.72, 0.5, 0.4, -1, { src: 'mel' }], hot: ['drums', 0.76, 0.78, 0.2],
    },
    pat: {
      bass: ['1...............|................', '1...............|1.........5.....'], pulse: ['A.1.1.1.A.1.1.1.', 'A.11A.1.A.11A.1.', 'A.1.1.11A.1.2.1.|A.1.1.11A.0.1.1.'],
      bayan: ['....A.......A...', '......A...A.....|......A...A...A.'],
    },
    kit: {
      far: { G: ['..........o.....|................', '....o..o........|............o...'], M: ['................|o...............'] },
      kit: { B: ['X.....x.x.......|X.....x.x....x..', 'X..x....X..x....|X..x....X.x...x.'], G: ['....x.......x...|....x.......x.o.'] },
      tick: { N: ['....x.......x...|....x.......x..o', '....x..o.o..x...|....x..o.o..x.oo'], H: ['x.o.x.o.x.o.x.o.'] },
      hot: { L: ['..x..x....x..x..|..x..x..x.x.x.x.'], H: ['.x.x.x.x.x.x.x.x'], B: ['..........x.....|..........x..x..'] },
      fill: { L: ['x...x...x.x.x.xx'], M: ['..x...x....x.x..'] },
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
    bpm: 70, steps: 12, gain: 0.504, level: [1.8, 0, 0.8], form: 'ABACDB', scale: 'c d eb f g ab bb', extra: 'db b', echo: [5, 0.35, 'mel koto'], disc: [0.35, 0.34],
    hush: 'kit low lead koto', still: 'odd hot',
    layers: {
      pad: ['strings', 0, 0.5, 0.45], scrape: ['bow', 0, 0.42, 0.6, 0, { v: 1, len: 12 }], bass: ['bass', 0, 0.6, 0.06], mel: ['flute', 0, 0.65, 0.6], far: ['drums', 0, 0.8, 1, 0, { to: 0.4 }],
      koto: ['koto', 0.04, 1, 0.4, 0, { v: 1, len: 5 }], kit: ['drums', 0.18, 0.82, 0.3], low: ['chug', 0.3, 0.62, 0.16], odd: ['drums', 0.4, 0.8, 0.28],
      lead: ['viol', 0.46, 0.76, 0.4, 0, { src: 'mel' }], choir: ['choir', 0.6, 0.75, 0.5], horn: ['horn', 0.72, 0.62, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.76, 0.8, 0.18],
    },
    pat: {
      bass: ['1...........|1....5......', '1....1......|1...........'], scrape: ['2...........|............', '3...........|............'],
      low: ['A1.11A.11A.1|A1.11A.11B.1', 'A.11.A.11C.B|A.11.A.11A.0'], koto: ['1....2.3....|.....4......', '..3..5......|1....2..3...'],
    },
    kit: {
      far: { P: ['x...........|............', '............', '............|x...........'], S: ['...x........|.......o....', '.........x..|.o..........'] },
      kit: { Y: ['X....x...x..|X....x..x...', 'X..x.X......|X..x.X...x..'], T: ['..x.x..x.x.x|..x.x..x.xx.', '.x.x..xx..x.|.x.x..xx..xx'] },
      odd: { K: ['.....X......|.....X..x...'], N: ['.....x..o...|.....x..o.oo', '..o..x...x..|..o..x...x.x'], H: ['x.x..x.x.x..'] },
      hot: { L: ['...x....x..x|...x...xx.xx'], H: ['ooxooxooxooo'], B: ['.......x..x.|..x....x..xx'] },
      fill: { L: ['x....x...xxx'], M: ['..x....x.x..'] },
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
    bpm: 78, steps: 20, gain: 0.6, level: [0.4, 0, 0.5], form: 'ABACDC', scale: 'g ab b c d eb f', extra: 'e bb f#', bend: { ab: 12, b: -14, e: -45 }, echo: [4, 0.24, 'mel'], disc: [0.45, 0.34],
    hush: 'low clap lead', still: 'hot kit',
    layers: {
      drone: ['bow', 0, 0.85, 0.45, 0, { len: 20 }], mel: ['ney', 0, 0.5, 0.5], bass: ['bass', 0, 0.5, 0.05], call: ['ney', 0, 0.16, 1, 0, { src: 'bell' }], oud: ['oud', 0, 0.8, 0.22, 0, { len: 3 }],
      far: ['drums', 0, 0.5, 0.8, 0, { to: 0.42 }], kit: ['drums', 0.18, 0.88, 0.16], lute: ['oud', 0.24, 0.85, 0.2, 0, { src: 'mel' }], low: ['chug', 0.32, 0.58, 0.14], clap: ['drums', 0.36, 0.8, 0.2],
      lead: ['viol', 0.46, 0.95, 0.34, 0, { src: 'mel' }], stab: ['stab', 0.58, 0.4, 0.24, 0, { ch: 1, len: 2 }], brass: ['mute', 0.7, 0.42, 0.32, 0, { src: 'mel' }], hot: ['drums', 0.76, 0.8, 0.15],
    },
    pat: {
      drone: ['1...................|5...................', '1...................'], bass: ['1.........1...1.....|1.........1.........', '1.....1.......1.....|1.........1...5.....'],
      oud: ['A.....5...1...4.....|A.....5...4...2.....', 'A...1.5.......8...5.|A...1.4...3...1.....'], low: ['A..1..A.1.A.1.A..1..|A..1..A.1.A.1.A..2.0', 'A.1.1.A.1.A...A.1.1.'],
      stab: ['A.....A.............|....................', '....................|A.........A...A.....'],
    },
    kit: {
      far: { D: ['o...................|..........x...o.....', '....................|x.........o.........'], F: ['..............o.....|....................'] },
      kit: { E: ['X.........x...X.....|X.....x.......X.....'], F: ['...o..x...o.x....ox.|...o..x.o.x.....x.xo', '..o...x..ox.....x...|..o...x..ox...o.x.ox'], V: ['X...................|..............x.....'] },
      clap: { Q: ['x..x..x.x.x.x.x..x..', 'x.x...x.x.x...x.x.x.'], D: ['......x...........x.'] },
      hot: { V: ['X.....x...X...X.....'], T: ['.ox.oxo.oxo.oxo.ox.o'], M: ['x..x..x...x...x..x..|x..x..x...x...x.xxx.'] },
      fill: { D: ['x..x..x...x.x.x..x..'], F: ['x.x.x.x.x.x.xxx.xxxx'] },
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
    bpm: 74, steps: 16, gain: 0.578, level: [0.3, 0, 0.2], form: 'ABACDC', scale: 'a b c d e f g', extra: 'bb g#', disc: [0.4, 0.34],
    hush: 'kit hammer stab lead low', still: 'hot',
    layers: {
      organ: ['organ', 0, 0.7, 0.45], bass: ['bass', 0, 0.5, 0.04], mel: ['horn', 0, 0.5, 0.5], deep: ['choir', 0, 0.55, 0.5, -1], toll: ['bell', 0, 0.5, 0.7, 0, { len: 16 }],
      far: ['drums', 0, 0.34, 1, 0, { to: 0.4 }], tuba: ['tuba', 0.16, 0.62, 0.12], kit: ['drums', 0.22, 0.85, 0.14], hammer: ['drums', 0.32, 0.82, 0.25], low: ['chug', 0.4, 0.58, 0.12],
      stab: ['stab', 0.48, 0.5, 0.22, 0, { ch: 1, len: 2 }], lead: ['stab', 0.56, 0.52, 0.3, 0, { src: 'mel', len: 6 }], choir: ['choir', 0.62, 0.75, 0.45],
      top: ['organ', 0.74, 0.9, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.78, 0.78, 0.12],
    },
    pat: {
      bass: ['1.......1.......', '1...............|1.........1.....'], stab: ['A.....A.........|............A.B.', '......A.....A...|A...............'],
      toll: ['8...............|................', '................'], tuba: ['A.......1.......|A.......A...0...', 'A.....1.A.......|A.....1.C...B...'],
      low: ['A...1.1.A...1.1.|A...1.1.A.1.B.0.', 'A.11A.11A.11A.11'],
    },
    kit: {
      far: { K: ['x...............|........o.......', 'x...............|................'] },
      kit: { B: ['X.......X.......|X.......X.....x.', 'X.....x.X.......|X.....x.X...x...'], N: ['......oo......oo|......oo....oooo'] },
      hammer: { K: ['....X.......X...|....X.......X.o.', '....X.......X...|....X..x....X...'], J: ['x...............|x.......x.......'] },
      hot: { J: ['....x.......x...|....x.......x.x.'], W: ['..x...x...x...x.|..x...x...x.x.x.'], L: ['..x..x....x..x..|..x..x....xxxxxx'], O: ['x...............|x...............'] },
      fill: { J: ['x...x...x.x.xxxx'], L: ['..x...x..x.x.x.x'] },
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
      bass: ['bass', 0.55, 0.4, 0.05], choir: ['choir', 0.7, 0.45, 0.5],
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
SONGS.ossuary = SONGS.trench; SONGS.cistern = SONGS.tide; SONGS.boss = SONGS['boss-v'];
