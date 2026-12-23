// The score: compact pattern data, played by audio.js. Every tune is original.
// One six-note cell runs through all of it (up a fifth, a step back, a reach past the fifth, back, and a drop to the
// second). The title states it plainly; each biome bends it to its own mode and rhythm; each boss drives its biome's hook.
//
// layers: name: [instrument, enters at intensity, gain, reverb send, octave shift, options]
//   options: src = play another layer's notes, to = leaves again at this intensity, pan, v = pattern digits are chord
//   voices (0 bass, 1-3 the voicing, 4-6 an octave up) instead of scale degrees, len = note length in steps, pw = add the fifth, lp = lowpass Hz (plucked)
// pat:    1-8 = degree above the chord's bass (1 3 5 are chord tones, 8 the octave), 0 = the step below, A-H = the same, accented
// kit:    X loud, x normal, o ghost; B great drum, L M toms, N snare, K anvil, J hammer, H O sheet metal shut and open, D T frame drum, S bone. '|' splits bars; lists rotate from section to section
// sec:    ch chord symbols ('%' holds, two in a bar split it), mel/bell 'note/steps', thin = breakdown
// level: trim in dB at intensity 0, 0.5 and 1, so that all scores are equally loud (music-test level)
// hush:   layers silent in the first half of a breakdown; still: silent for all of it
export const SONGS = {
  // A lonely theme over a cold organ of strings.
  title: {
    bpm: 66, steps: 16, gain: 0.814, form: 'ABDLBL', scale: 'd e f g a bb c', extra: 'eb c# b', echo: [6, 0.34, 'mel bell'],
    hush: 'bass arp low kit', still: '',
    layers: {
      pad: ['strings', 0, 0.85, 0.4], bass: ['bass', 0, 0.5, 0.05], mel: ['viol', 0, 0.8, 0.5], arp: ['pluck', 0, 0.67, 0.45, 1, { v: 1, len: 6 }],
      bell: ['bell', 0.15, 0.26, 0.6], kit: ['drums', 0.2, 0.55, 0.4], choir: ['choir', 0.32, 0.78, 0.5], low: ['chug', 0.5, 0.42, 0.2],
      lead: ['horn', 0.6, 0.6, 0.45, 0, { src: 'mel' }], top: ['choir', 0.78, 0.84, 0.6, 1, { src: 'mel' }],
    },
    pat: {
      bass: ['1...............|1.........5.....'],
      arp: ['0.....2...3.....|..1...2.....3...', '0...2...3...1...|0...2...5...3...'],
      low: ['1..1..1.1..1..5.|1..1..1.1..1..2.'],
    },
    kit: {
      kit: { B: ['X.........x.....|x...............', 'X.....x...x.....|x.........x..x..'], L: ['................|............x.x.'], O: ['................|........x.......'] },
      fill: { L: ['x...x...x.x.xxxx'] },
    },
    sec: {
      A: { ch: 'Dm|Em7b5|F|C/E|Bb|Gm|Asus4|A',
        mel: 'd4/6 a4/6 g4/4|bb4/6 a4/2 e4/8|f4/4 a4/4 c5/8|c5/2 bb4/2 g4/12|d4/6 bb4/6 a4/4|g4/6 f4/2 d5/8|d5/6 b4/2 a4/8|c#5/12 ./4',
        bell: 'd5/16|-|-|g5/16|-|-|a4/16|-' },
      B: { ch: 'Bb|F/A|Gm|Dm|Eb|Bb/D|C|%',
        mel: 'f4/4 d5/8 c5/4|c5/6 a4/10|bb4/4 d5/4 g5/8|f5/6 e5/2 d5/8|g5/6 f5/2 eb5/8|d5/8 bb4/4 f4/4|g4/4 c5/4 e5/4 d5/4|e5/12 ./4',
        bell: 'f5/16|-|g5/16|-|bb4/16|-|c5/16|-' },
      D: { thin: true, ch: 'Dm|%|Bbmaj7|%|Gm|%|Asus4|A',
        mel: '-|./8 a5/8|-|./4 f5/4 d5/8|-|./8 bb4/4 a4/4|d5/16|c#5/16',
        bell: 'd5/6 a5/6 g5/4|-|bb4/16|-|d5/6 bb5/6 a5/4|-|a4/16|e5/16' },
      L: { ch: 'Dm|Bb|F|C|Gm|Dm/F|Em7b5 A|Dm',
        mel: 'd5/6 a5/6 g5/4|bb5/6 a5/2 f5/8|c5/4 f5/4 a5/8|g5/6 f5/2 e5/8|bb5/6 a5/2 g5/8|a5/6 f5/2 d5/8|g5/6 e5/2 c#5/8|d5/16',
        bell: 'd5/16|f5/16|-|c5/16|d5/16|-|e5/8 a4/8|d5/16' },
    },
  },

  // Trench: a grinding march in six, low brass and an anvil.
  trench: {
    bpm: 112, steps: 12, gain: 0.616, form: 'ABACDLBL', scale: 'e f g a b c d', extra: 'f# d#',
    hush: 'low kit iron stab lead', still: 'snare top',
    layers: {
      pad: ['strings', 0, 0.55, 0.3], bass: ['bass', 0, 0.6, 0.05], low: ['chug', 0, 0.62, 0.14], kit: ['drums', 0, 0.8, 0.16],
      mel: ['viol', 0, 0.6, 0.4], iron: ['drums', 0.22, 0.85, 0.3], stab: ['stab', 0.3, 0.62, 0.25, 0, { pw: 1, len: 3 }], snare: ['drums', 0.42, 0.75, 0.2],
      lead: ['horn', 0.5, 0.66, 0.35, 0, { src: 'mel' }], choir: ['choir', 0.62, 0.72, 0.45], top: ['choir', 0.74, 0.88, 0.5, 1, { src: 'mel' }], hot: ['drums', 0.74, 0.7, 0.12],
    },
    pat: {
      bass: ['1.....1.....|1.....1...0.', '1.....1..1..|1.....5.....'],
      low: ['A.11.1A.11.2|A.11.1A.2.1.', 'A..1.1A..1.1|A..1.1A.32.1', 'A.1.1.A.1.1.|A.1.1.C.B.1.'],
      stab: ['A.....A.....|............', 'A...........|......A...B.', 'A........A..|............'],
    },
    kit: {
      kit: { B: ['X........x..|X.....x.....', 'X.....x..x..|X...x.x.....'], D: ['....x.....x.|....x...x...', '..x.x...x.x.|..x.x...x.xx'] },
      iron: { K: ['......X.....|......X.....', '......X.....|......X...x.'], L: ['............|..........xx'] },
      snare: { N: ['o.oo.oX.oo.o|o.oo.oX.o.xx', 'x..x.oX..x.o|x..x.oX.xxxx'], H: ['x...x.x...x.|x...x.x...x.'] },
      hot: { B: ['...x.....x.x|...x.x...x.x'], H: ['.xo.xo.xo.xo|.xo.xo.xo.xo'], M: ['............|.........xxx'] },
      fill: { L: ['x..x..x.xxxx'], N: ['......x.xxXX'] },
    },
    sec: {
      A: { ch: 'Em|F/A|C|Em|Em|F/A|Dm|B',
        mel: 'e4/6 b4/4 a4/2|c5/4 b4/2 f4/6|g4/6 a4/2 g4/4|e4/9 ./3|e4/6 b4/4 a4/2|c5/4 d5/2 c5/6|a4/4 f4/2 d4/6|d#4/6 f#4/6' },
      B: { ch: 'Am|Em/G|F|C/E|Am|Em/G|F|B',
        mel: 'a4/4 c5/2 e5/6|d5/4 b4/2 g4/6|a4/4 c5/2 f5/6|e5/4 d5/2 c5/6|c5/2 e5/2 a5/8|g5/4 e5/2 b4/6|c5/4 a4/2 f4/6|f#4/4 a4/2 b4/6' },
      C: { ch: 'C|G/B|Am|Em|F|C/E|Dm|Em',
        mel: 'g4/6 c5/6|d5/6 b4/6|c5/4 d5/2 e5/6|b4/12|a4/6 c5/6|g4/4 a4/2 c5/6|d5/6 f5/6|e5/12' },
      D: { thin: true, ch: 'Em|%|F|%|Em|%|Dm|B', mel: '-|./6 b4/6|c5/12|-|-|./6 e5/6|f5/6 d5/6|d#5/12' },
      L: { ch: 'Em|C|G|Dm|Am|Em/G|F|B',
        mel: 'e5/6 b5/4 a5/2|g5/4 e5/2 c5/6|b4/4 d5/2 g5/6|f5/4 d5/2 a4/6|c5/4 e5/2 a5/6|g5/6 b5/6|a5/4 f5/2 c5/6|b4/4 d#5/2 f#5/6' },
    },
  },

  // Rime: glass, a deep choir, and a pulse that never lets go.
  rime: {
    bpm: 104, steps: 16, gain: 0.667, form: 'ABACDLBL', scale: 'b c# d e f# g a', extra: 'a# c', echo: [6, 0.45, 'mel arp'],
    hush: 'kit lead arp tick', still: 'hot',
    layers: {
      pulse: ['chug', 0, 0.64, 0.12], deep: ['choir', 0, 0.62, 0.5, -1], bass: ['bass', 0, 0.55, 0.05], mel: ['glass', 0, 0.72, 0.6],
      kit: ['drums', 0.05, 0.75, 0.3], pad: ['strings', 0.2, 0.55, 0.4], tick: ['drums', 0.28, 0.7, 0.2], arp: ['glass', 0.4, 0.48, 0.45, 1, { v: 1, len: 3 }],
      lead: ['viol', 0.48, 0.72, 0.45, 0, { src: 'mel' }], choir: ['choir', 0.6, 0.78, 0.55], horn: ['horn', 0.72, 0.55, 0.4, -1, { src: 'mel' }], hot: ['drums', 0.74, 0.8, 0.2],
    },
    pat: {
      pulse: ['A.1.1.1.A.1.1.1.', 'A.1.1.A.1.1.A.1.', 'A.1.1.1.A.1.2.1.|A.1.1.1.A.0.1.1.'],
      bass: ['1...............|1.......1.......', '1.....1.........|1.......5.......'],
      arp: ['3..2..1..2..3...|5..3..2..3..1...', '1..2..3..5..3.2.|1..2..3..6..5.3.'],
    },
    kit: {
      kit: { B: ['X.......x.......|X.......x.....x.', 'X.....x...x.....|X.......x.x.....'], S: ['..x...x...x...x.|..x...x...x.x.x.'] },
      tick: { N: ['........x.......|........x......o', '....x.......x...|....x.......x..o'], H: ['x.o.x.o.x.o.x.o.'], O: ['................|............x...'] },
      hot: { L: ['..x..x....x..x..|..x..x..x.x.x.x.'], H: ['.x.x.x.x.x.x.x.x'], N: ['..............oo|..o...o...o.oooo'] },
      fill: { L: ['x...x...x.x.x.xx'], M: ['..x...x....x.x..'] },
    },
    sec: {
      A: { ch: 'Bm|Gmaj7|F#m|Bm|Bm|G|C#m7b5|F#sus4 F#',
        mel: 'f#5/8 e5/8|g5/12 f#5/4|c#5/16|./8 d5/4 e5/4|f#5/8 b5/8|a5/4 g5/12|e5/8 g5/8|f#5/16' },
      B: { ch: 'Em|Bm/D|G|F#m|Em|G|A|F#',
        mel: 'b5/8 g5/8|f#5/12 d5/4|g5/4 f#5/4 d5/8|c#5/16|e5/8 g5/8|b5/12 d6/4|c#6/8 a5/8|a#5/16' },
      C: { ch: 'G|D/F#|Em|Bm|C|G/B|A|F#',
        mel: 'd5/8 g5/8|a5/12 f#5/4|g5/8 e5/8|f#5/16|e5/8 g5/8|d5/4 g5/4 b5/8|a5/8 e5/8|f#5/16' },
      D: { thin: true, ch: 'Bm|%|Gmaj7|%|Em|%|F#sus4|F#', mel: '-|c#5/8 d5/8|-|f#5/8 d5/8|-|./8 g5/8|b5/16|a#5/16' },
      L: { ch: 'Bm|D/A|G|Em|Bm/F#|A|G|F#',
        mel: 'f#5/4 b5/4 a5/8|f#5/4 a5/4 d6/8|b5/12 a5/4|g5/8 e5/8|f#5/4 b5/4 d6/8|c#6/12 a5/4|b5/4 a5/4 g5/8|f#5/8 a#5/8' },
    },
  },

  // Tide: a sway in twelve that keeps landing on the wrong foot (5+4+3).
  tide: {
    bpm: 92, steps: 12, gain: 0.722, form: 'ABACDLBL', scale: 'c d eb f g ab bb', extra: 'db b', echo: [5, 0.42, 'bell arp'],
    hush: 'kit low lead arp', still: 'odd hot',
    layers: {
      pad: ['strings', 0, 0.55, 0.4], bass: ['bass', 0, 0.6, 0.06], scrape: ['bow', 0, 0.63, 0.55, 0, { v: 1, len: 12 }], mel: ['bell', 0, 0.56, 0.5],
      kit: ['drums', 0, 0.75, 0.3], arp: ['pluck', 0.18, 0.80, 0.4, 1, { v: 1, len: 4 }], low: ['chug', 0.3, 0.6, 0.16], odd: ['drums', 0.38, 0.8, 0.3],
      lead: ['viol', 0.45, 0.78, 0.4, 0, { src: 'mel' }], choir: ['choir', 0.6, 0.78, 0.5], horn: ['horn', 0.72, 0.6, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.8, 0.18],
    },
    pat: {
      bass: ['1....1...1..|1........5..', '1........1..|1....1......'],
      scrape: ['2...........|............', '3...........|............'],
      arp: ['1.2..3.2.1..|2.3..5.3.2..', '1..2.3..2.3.|5..3.2..1.2.'],
      low: ['A.1.1A.1.A.1|A.1.1A.1.B.1', 'A.11.A.1.C.B|A.11.A.1.A.0'],
    },
    kit: {
      kit: { B: ['X........x..|X....x......', 'X....x......|X....x...x..'], T: ['..x....x...x|..x....x..x.', '.x.x..x.x..x|..x....x..xx'] },
      odd: { K: ['.....x......|.....X...x..', '.....X......|.....X..x...'], N: ['.....x..o...|.....x..o.oo'], H: ['x.x..x.x.x..|x.x..x.x.x..'] },
      hot: { L: ['...x....x..x|...x...xx.xx'], H: ['ooxooxooxooo'], B: ['.........x..|..x......x.x'] },
      fill: { L: ['x....x...xxx'], M: ['..x....x.x..'] },
    },
    sec: {
      A: { ch: 'Cm|Gm/Bb|Ab|Cm|Cm|Db|Fm|G',
        mel: 'c4/2 g4/3 f4/3 ab4/4|g4/7 d4/5|eb4/5 c5/7|g4/9 ./3|c4/2 g4/3 f4/3 ab4/4|ab4/5 f4/7|c5/5 ab4/4 f4/3|g4/7 b4/5' },
      B: { ch: 'Fm|Cm/Eb|Db|Ab/C|Fm|Cm/G|Ab|G7',
        mel: 'ab4/5 c5/4 f5/3|eb5/7 c5/5|f5/5 db5/7|c5/4 eb5/3 ab4/5|ab4/5 c5/4 f5/3|g5/7 eb5/5|c5/5 ab4/7|b4/5 d5/4 f5/3' },
      C: { ch: 'Eb|Bb/D|Cm|Gm|Ab|Eb/G|Fm|G',
        mel: 'bb4/5 g4/7|f5/5 d5/7|eb5/2 d5/3 c5/7|bb4/7 g4/5|c5/5 eb5/7|g5/5 eb5/4 bb4/3|ab4/5 c5/7|d5/7 b4/5' },
      D: { thin: true, ch: 'Cm|%|Abmaj7|%|Dbmaj7|%|Gsus4|G', mel: '-|./5 g4/7|-|g5/5 eb5/7|-|./5 c5/7|c5/12|b4/12' },
      L: { ch: 'Cm|Ab|Eb|Bb|Fm|Cm/Eb|Db|G',
        mel: 'c5/2 g5/3 f5/3 ab5/4|ab5/5 eb5/7|g5/5 bb5/4 g5/3|f5/7 d5/5|f5/2 ab5/3 g5/3 f5/4|eb5/5 g5/7|f5/5 ab5/4 f5/3|d5/7 b4/5' },
    },
  },

  // Dune: a dry plucked figure over frame drums; the bright sixth is the sun.
  dune: {
    bpm: 98, steps: 16, gain: 0.713, level: [-1.2, 0, 0], form: 'ABACDLBL', scale: 'g a bb c d e f', extra: 'eb f#', echo: [3, 0.22, 'mel'],
    hush: 'bass low clap lead', still: 'hot kit',
    layers: {
      arp: ['dry', 0, 0.87, 0.16, 0, { len: 2 }], bass: ['bass', 0, 0.6, 0.05], kit: ['drums', 0, 0.85, 0.16], mel: ['pluck', 0, 0.85, 0.3],
      pad: ['strings', 0, 0.42, 0.35], clap: ['drums', 0.25, 0.8, 0.22], low: ['chug', 0.36, 0.62, 0.14], lead: ['viol', 0.46, 0.8, 0.35, 0, { src: 'mel' }],
      stab: ['stab', 0.56, 0.55, 0.25, 0, { pw: 1, len: 3 }], choir: ['choir', 0.64, 0.65, 0.45], horn: ['horn', 0.73, 0.6, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.8, 0.15],
    },
    pat: {
      arp: ['A.5.8A.5.8A.5.7.|A.5.8A.5.7E.4.2.', 'A..58.A..58.A.7.|A..58.A..57.E.4.', 'A.8.5.A.8.5.A.6.|A.8.5.A.8.7.5.4.'],
      bass: ['1.....1.....1...|1.....1.....5...', '1..1......1.....|1.....1...1.....'],
      low: ['A..1..A..1..A.1.|A..1..A..1..B.0.', 'A.1.1.A.1.1.A.1.|A.1.1.A.1.C.B.1.'],
      stab: ['A.....A.........|................', '................|A.....A.....A...'],
    },
    kit: {
      kit: { D: ['X.....x.....x...|X.....x...x.x...', 'X..x..x...x.x...|X.....x.x...x.x.'], T: ['..xo.x..xo.x..xo|..xo.x..xo.x.xxo', '.ox.x.ox.ox.x.xo|.ox.x.ox.xxox.xx'], B: ['X...........x...|X...............'] },
      clap: { S: ['x.xxx.xxx.xxx.xx'], N: ['....x.......x...|....x.......x..o'], K: ['................|..........x.....'] },
      hot: { L: ['x..x..x..x..x.x.|x..x..x..x..xxxx'], M: ['..x..x..x..x....|..x..x..x.xx....'], H: ['x.x.x.x.x.x.x.x.'] },
      fill: { M: ['x..x..x..xx.xx..'], L: ['..........x..xxx'] },
    },
    sec: {
      A: { ch: 'Gm|F|C/E|Gm|Gm|Bb|C|Dm',
        mel: 'g4/3 d5/3 c5/2 e5/3 d5/5|a4/6 ./2 bb4/2 a4/2 f4/4|e4/3 g4/3 c5/2 e5/8|d5/6 ./2 c5/2 bb4/2 g4/4|g4/3 d5/3 c5/2 e5/3 d5/5|f5/6 ./2 d5/2 c5/2 bb4/4|e5/3 d5/3 c5/2 g4/8|a4/6 c5/2 d5/8' },
      B: { ch: 'Eb|Bb/D|C|Gm|Eb|F|Dm|D',
        mel: 'g5/3 f5/3 eb5/2 bb4/8|d5/6 ./2 f5/2 d5/2 bb4/4|e5/3 c5/3 g4/2 c5/8|d5/8 bb4/8|g4/3 bb4/3 eb5/2 g5/8|f5/6 ./2 e5/2 c5/2 a4/4|d5/3 a4/3 d5/2 f5/8|f#5/12 ./4' },
      C: { ch: 'C|Gm/Bb|F/A|Gm|C|Gm/Bb|Am7b5|D',
        mel: 'e5/6 d5/2 c5/8|bb4/6 a4/2 g4/8|c5/3 a4/3 f4/2 a4/8|bb4/4 d5/4 g4/8|e5/3 e5/3 g5/2 e5/8|d5/6 bb4/2 g4/8|c5/3 eb5/3 g5/2 eb5/8|d5/8 a4/8' },
      D: { thin: true, ch: 'Gsus2|%|F|%|Eb|%|Dsus4|D', mel: '-|./6 d5/3 c5/3 a4/4|-|./6 c5/3 a4/3 f4/4|-|./6 bb4/3 g4/3 eb4/4|g4/16|f#4/16' },
      L: { ch: 'Gm|Bb|F|C|Eb|Gm/D|C|D',
        mel: 'g4/3 d5/3 g5/2 f5/3 d5/5|d5/3 f5/3 bb5/2 a5/2 f5/6|a5/3 f5/3 c5/2 f5/8|e5/3 g5/3 e5/2 c5/8|g5/3 bb5/3 g5/2 eb5/8|d5/3 g5/3 a5/2 bb5/8|g5/3 e5/3 c5/2 g5/8|a5/6 f#5/2 d5/8' },
    },
  },

  // Pyre: the foundry floor. Distorted bass, hammers, brass.
  pyre: {
    bpm: 118, steps: 16, gain: 0.454, form: 'ABACDLBL', scale: 'a b c d e f g', extra: 'bb eb g#',
    hush: 'kit grit hammer stab lead', still: 'hot',
    layers: {
      grit: ['grit', 0, 0.6, 0.06], kit: ['drums', 0, 0.85, 0.12], pad: ['strings', 0, 0.5, 0.3], mel: ['horn', 0, 0.55, 0.35], bass: ['bass', 0, 0.45, 0.04],
      hammer: ['drums', 0.2, 0.85, 0.25], low: ['chug', 0.34, 0.6, 0.12, 1], stab: ['stab', 0.42, 0.62, 0.22, 0, { pw: 1, len: 2 }], lead: ['stab', 0.52, 0.55, 0.3, 0, { src: 'mel', len: 5 }],
      choir: ['choir', 0.62, 0.78, 0.45], top: ['viol', 0.73, 0.87, 0.4, 1, { src: 'mel' }], hot: ['drums', 0.74, 0.8, 0.12],
    },
    pat: {
      grit: ['A..1..A.1..1A.1.|A..1..A.1..1B.0.', 'A.1.A..1..A.1.1.|A.1.A..1..B.C.B.', 'A.....A...1.A...|A.....A...1.B.1.'],
      bass: ['1.......1.......'],
      low: ['1.8.1.7.1.8.5.7.|1.8.1.7.5.4.3.2.', '1.1.8.1.1.7.1.5.|1.1.8.1.1.7.5.4.'],
      stab: ['A.....A.........|............A.B.', '......A.....A...|A...............'],
    },
    kit: {
      kit: { B: ['X.....x.X.....x.|X.....x.X...x...', 'X...x...X...x...|X...x...X..xx.x.'], H: ['..x...x...x...x.'] },
      hammer: { J: ['....X.......X...|....X.......X...', '....X.......X...|....X.......X..x'], O: ['..........x.....|......x.........'], K: ['.......x........|..x.......x.....'] },
      hot: { H: ['xoxoxoxoxoxoxoxo'], N: ['....x..o....x..o|....x..o..o.xooo'], L: ['..x..x....x..x..|..x..x....xxxxxx'] },
      fill: { J: ['x...x...x.x.xxxx'], L: ['..x...x..x.x.x.x'] },
    },
    sec: {
      A: { ch: 'Am|%|Bb|Am|Am|%|F|E',
        mel: 'a4/3 e5/3 d5/2 f5/4 e5/4|b4/6 c5/2 a4/8|bb4/3 d5/3 f5/2 d5/8|e5/4 c5/4 a4/8|a4/3 e5/3 d5/2 f5/4 e5/4|b4/6 c5/2 e5/8|f5/3 e5/3 c5/2 a4/8|g#4/6 b4/2 e5/8' },
      B: { ch: 'Dm|Am/C|Bb|F|Dm|Am/E|Bdim|E',
        mel: 'f5/3 d5/3 a4/2 d5/8|e5/3 c5/3 a4/2 c5/8|d5/3 bb4/3 f4/2 bb4/8|c5/4 a4/4 f4/8|f5/3 d5/3 f5/2 a5/8|e5/6 c5/2 a4/8|d5/3 f5/3 d5/2 b4/8|e5/4 d5/4 b4/8' },
      C: { ch: 'F|G|Am|C/G|F|G|Em|E',
        mel: 'c5/8 a4/8|b4/8 d5/8|c5/3 b4/3 a4/2 e5/8|g5/6 e5/2 c5/8|a5/8 f5/8|g5/3 d5/3 b4/2 d5/8|e5/3 g5/3 b5/2 g5/8|g#5/16' },
      D: { thin: true, ch: 'Am|%|Bb/A|%|F/A|%|E|%', mel: '-|./8 e5/8|f5/16|-|-|./8 c5/4 a4/4|b4/16|g#4/16' },
      L: { ch: 'Am|F|C|G|Dm|Am|Bb|E',
        mel: 'a4/3 e5/3 a5/2 g5/4 e5/4|f5/3 a5/3 f5/2 c5/8|e5/3 g5/3 c5/2 e5/8|d5/3 b4/3 d5/2 g5/8|f5/3 a5/3 f5/2 d5/8|e5/6 c5/2 a4/8|bb4/3 d5/3 f5/2 bb5/8|b5/3 g#5/3 e5/2 b4/8' },
    },
  },

  // The Chancel Gun: the trench march at a run.
  'boss-v': {
    bpm: 146, steps: 12, gain: 0.471, form: 'ABADLBL', scale: 'e f g a b c d', extra: 'f# d#', push: 1.05,
    hush: 'low kit iron stab lead', still: 'hot',
    layers: {
      low: ['chug', 0, 0.6, 0.1], bass: ['bass', 0, 0.55, 0.04], kit: ['drums', 0, 0.72, 0.12], mel: ['horn', 0, 0.62, 0.3], pad: ['strings', 0.05, 0.75, 0.28],
      iron: ['drums', 0.18, 0.85, 0.22], stab: ['stab', 0.3, 0.62, 0.22, 0, { pw: 1, len: 2 }], snare: ['drums', 0.42, 0.75, 0.15], choir: ['choir', 0.52, 0.81, 0.45],
      lead: ['stab', 0.72, 0.55, 0.3, 0, { src: 'mel', len: 4 }], top: ['choir', 0.74, 1.05, 0.45, 1, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.12],
    },
    pat: {
      bass: ['1.....1.....|1.....1..1..'],
      low: ['A.1A.1A.1A.1|A.1A.1B.1A.0', 'A11A11A11A11|A11A11C.2B.1', 'A.1.1.A.1.1.|A.1.1.A.B.C.'],
      stab: ['A..A........|......A.....', 'A.........A.|A.....A.....'],
    },
    kit: {
      kit: { B: ['X..x..X..x..|X..x..X.x...', 'X.....X..x..|X..x..X..x.x'], D: ['..x..x..x..x|..x..x..x.xx'] },
      iron: { K: ['...X.....X..|...X.....X..', '......X.....|......X...x.'] },
      snare: { N: ['o.oX.oo.oX.o|o.oX.oo.oXxx'], H: ['x.xx.xx.xx.x'] },
      hot: { B: ['.x..x..x..x.|.x..x..x.x.x'], L: ['............|......xxxxxx'], O: ['x.....x.....'] },
      fill: { L: ['x..x..xxxxxx'], K: ['x..x..x..x..'] },
    },
    sec: {
      A: { ch: 'Em|%|F|%|Em|C|Dm|B',
        mel: 'e4/3 b4/3 a4/2 c5/2 b4/2|b4/4 g4/2 e4/6|f4/3 c5/3 a4/2 c5/2 f5/2|e5/4 c5/2 a4/6|e5/3 b4/3 d5/2 c5/2 b4/2|g4/4 c5/2 e5/6|f5/3 d5/3 a4/6|b4/3 d#5/3 f#5/6' },
      B: { ch: 'Am|Em|F|C|Am|Em|F|B',
        mel: 'e5/6 c5/3 a4/3|b4/6 g4/6|f5/6 c5/3 a4/3|g4/6 e5/6|a5/6 e5/3 c5/3|g5/6 e5/6|f5/3 e5/3 c5/6|d#5/12' },
      D: { thin: true, ch: 'Em|%|Cmaj7|%|F|%|B|%', mel: '-|./6 b4/6|e5/12|-|c5/12|./6 a4/6|f#4/12|d#5/12' },
      L: { ch: 'Em|G|Am|F|C|G/B|F|B',
        mel: 'e5/3 b5/3 a5/2 g5/4|d5/3 g5/3 b5/6|a5/3 e5/3 c5/6|f5/3 a5/3 c5/6|g5/3 e5/3 c5/6|d5/3 g5/3 b5/6|a5/3 f5/3 c5/6|b4/3 d#5/3 f#5/6' },
    },
  },

  // Mother Avalanche: the ice pulse doubled.
  'boss-w': {
    bpm: 152, steps: 16, gain: 0.431, form: 'ABADLBL', scale: 'b c# d e f# g a', extra: 'a# c', push: 1.04, echo: [6, 0.35, 'arp'],
    hush: 'kit lead arp snare', still: 'hot',
    layers: {
      pulse: ['chug', 0, 0.64, 0.1], bass: ['bass', 0, 0.55, 0.04], kit: ['drums', 0, 0.85, 0.15], deep: ['choir', 0, 0.55, 0.45, -1], mel: ['glass', 0, 0.62, 0.45],
      lead: ['horn', 0.2, 0.66, 0.35, 0, { src: 'mel' }], snare: ['drums', 0.28, 0.8, 0.18], pad: ['strings', 0.3, 0.75, 0.3], arp: ['glass', 0.42, 0.54, 0.35, 1, { v: 1, len: 2 }],
      choir: ['choir', 0.54, 0.81, 0.5], top: ['viol', 0.73, 1.05, 0.4, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.12],
    },
    pat: {
      pulse: ['A111A111A111A111|A111A111A111B101', 'A.11A.11A.11A.11|A.11A.11C.11B.11'],
      bass: ['1.......1.......|1.......1.....1.'],
      arp: ['3.2.1.2.3.5.3.2.', '1.3.2.3.1.3.5.3.'],
    },
    kit: {
      kit: { B: ['X...x...X...x...|X...x...X...x.x.', 'X.....x.X.....x.|X.....x.X..x..x.'], S: ['..x...x...x...x.'] },
      snare: { N: ['....X.......X...|....X.......X.oo', '....X..o.o..X...|....X..o.o..X.xx'], H: ['x.x.x.x.x.x.x.x.'], O: ['................|x...............'] },
      hot: { B: ['..x.......x.....|..x.......x...xx'], N: ['..o...oo..o...oo|..o...oo..o.oxxx'], M: ['............x.x.|........x.x.x.x.'], O: ['....x.......x...'] },
      fill: { L: ['x..x..x.x.x.xxxx'], M: ['.x..x..x.x.x....'] },
    },
    sec: {
      A: { ch: 'Bm|%|G|F#|Bm|%|Em|F#',
        mel: 'f#5/4 e5/4 g5/6 f#5/2|c#5/8 d5/8|b4/4 d5/4 g5/8|f#5/8 a#4/8|f#5/4 e5/4 g5/6 f#5/2|b5/8 f#5/8|g5/4 f#5/4 e5/8|c#5/8 f#5/8' },
      B: { ch: 'Em|Bm|C|G|Em|Bm|C#m7b5|F#',
        mel: 'g5/6 b5/2 e5/8|f#5/6 d5/2 b4/8|e5/6 g5/2 c5/8|d5/4 b4/4 g4/8|g5/6 b5/2 e5/8|d5/4 f#5/4 b5/8|g5/8 e5/8|c#5/4 e5/4 f#5/8' },
      D: { thin: true, ch: 'Bm|%|Gmaj7|%|C|%|F#|%', mel: '-|f#5/16|-|d5/8 b4/8|e5/16|-|c#5/16|a#4/16' },
      L: { ch: 'Bm|A|G|D/F#|Em|Bm|G|F#',
        mel: 'f#5/4 b5/4 d6/8|c#6/6 b5/2 a5/8|b5/4 g5/4 d5/8|a5/6 f#5/2 d5/8|e5/4 g5/4 b5/8|f#5/4 b5/4 d6/8|b5/6 a5/2 g5/8|a#5/8 c#6/8' },
    },
  },

  // The Drowned Bell: the tide's wrong foot in seven.
  'boss-y': {
    bpm: 136, steps: 14, gain: 0.547, form: 'ABADLBL', scale: 'c d eb f g ab bb', extra: 'db b', push: 1.05, echo: [6, 0.3, 'bell mel'],
    hush: 'kit low lead odd', still: 'hot',
    layers: {
      low: ['chug', 0, 0.66, 0.12], bass: ['bass', 0, 0.55, 0.05], kit: ['drums', 0, 0.85, 0.16], mel: ['bell', 0, 0.55, 0.4], pad: ['strings', 0, 0.68, 0.3],
      lead: ['viol', 0.2, 0.75, 0.35, 0, { src: 'mel' }], odd: ['drums', 0.28, 0.85, 0.22], scrape: ['bow', 0.36, 0.63, 0.5, 0, { v: 1, len: 14 }], stab: ['stab', 0.44, 0.58, 0.25, 0, { pw: 1, len: 2 }],
      choir: ['choir', 0.54, 0.81, 0.48], top: ['horn', 0.73, 0.72, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.14],
    },
    pat: {
      low: ['A.1.1.A.1.A.1.|A.1.1.A.1.B.0.', 'A.11A.1.A.11B.|A.11A.1.A.C.B.'],
      bass: ['1.....1...1...|1.....1...5...'],
      scrape: ['3.............|..............'],
      stab: ['A.....A.......|..........A...', '......A...A...|A.............'],
    },
    kit: {
      kit: { B: ['X.....x...x...|X.....x...x.x.', 'X...x.....X...|X...x.....X..x'], T: ['..x.x...x...x.|..x.x...x.x.xx'] },
      odd: { K: ['......X.......|......X...x...', '......X.......|..x...X.......'], N: ['..o...x..o..x.|..o...x..o.xxx'], H: ['x.x.x.x.x.x.x.'] },
      hot: { L: ['...x....x..x.x|...x....x.xxxx'], H: ['oxoxoxoxoxoxox'], B: ['..x.......x...|..x...x.....xx'] },
      fill: { L: ['x...x...x.xxxx'], M: ['..x...x..x.x..'] },
    },
    sec: {
      A: { ch: 'Cm|%|Db|Cm|Cm|Ab|Fm|G',
        mel: 'c5/2 g5/4 f5/2 ab5/2 g5/4|g5/8 d5/2 eb5/4|db5/2 f5/4 eb5/2 ab5/6|g5/8 c5/6|c5/2 g5/4 f5/2 ab5/2 g5/4|eb5/4 c5/4 ab4/6|f5/4 ab5/4 c5/6|b4/4 d5/4 g5/6' },
      B: { ch: 'Fm|Cm|Ab|Eb|Fm|Cm|Db|G',
        mel: 'ab5/6 f5/2 c5/6|g5/6 eb5/2 c5/6|eb5/4 c5/4 ab4/6|bb4/4 eb5/4 g5/6|ab5/6 g5/2 f5/6|eb5/4 g5/4 c5/6|f5/6 db5/2 ab4/6|b4/8 d5/6' },
      D: { thin: true, ch: 'Cm|%|Abmaj7|%|Db|%|G|%', mel: '-|g5/14|-|eb5/8 c5/6|f5/14|-|d5/14|b4/14' },
      L: { ch: 'Cm|Eb|Bb|Fm|Ab|Cm/G|Db|G',
        mel: 'c5/2 g5/4 c6/8|bb5/4 g5/4 eb5/6|f5/4 d5/4 bb4/6|f5/2 ab5/4 c6/8|c6/4 ab5/4 eb5/6|g5/4 eb5/4 c5/6|ab5/4 f5/4 db5/6|d5/4 g5/4 b5/6' },
    },
  },

  // The Salt Colossus: the dune figure, stamping.
  'boss-u': {
    bpm: 140, steps: 16, gain: 0.466, form: 'ABADLBL', scale: 'g a bb c d e f', extra: 'eb f#', push: 1.05,
    hush: 'bass low kit clap lead', still: 'hot',
    layers: {
      arp: ['dry', 0, 0.92, 0.12, 0, { len: 2 }], low: ['chug', 0, 0.6, 0.1], bass: ['bass', 0, 0.55, 0.04], kit: ['drums', 0, 0.85, 0.14], mel: ['pluck', 0, 0.7, 0.25],
      lead: ['horn', 0.16, 0.66, 0.32, 0, { src: 'mel' }], pad: ['strings', 0.2, 0.68, 0.3], clap: ['drums', 0.28, 0.85, 0.18], stab: ['stab', 0.42, 0.62, 0.22, 0, { pw: 1, len: 2 }],
      choir: ['choir', 0.54, 0.78, 0.45], top: ['viol', 0.73, 1.09, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.12],
    },
    pat: {
      arp: ['A.5.8A.5.8A.5.7.|A.5.8A.5.7E.4.2.', 'A.8.5.A.8.5.A.6.|A.8.5.A.8.7.5.4.'],
      low: ['A.1A.1A.1A.1A.1.|A.1A.1A.1A.1B.0.', 'A..A..A..A..A.A.|A..A..A..A..C.B.'],
      bass: ['1.....1.....1...'],
      stab: ['A..A............|........A.A.....', '............A.B.|A...............'],
    },
    kit: {
      kit: { B: ['X.....x.....x...|X.....x...x.x...', 'X..x..x..x..x...|X..x..x..x..x.x.'], D: ['...x..x..x....x.|...x..x..x..x.x.'], T: ['.oxo.x.ox.ox.oxo'] },
      clap: { N: ['....X.......X...|....X.......X..o'], S: ['x.xxx.xxx.xxx.xx'], K: ['................|......x.........'] },
      hot: { L: ['x..x..x..x..x.x.|x..x..x..x..xxxx'], M: ['.x..x..x..x..x..'], H: ['x.x.x.x.x.x.x.x.'], O: ['x...............|........x.......'] },
      fill: { M: ['x..x..x..xx.xx..'], L: ['..x..x..x...xxxx'] },
    },
    sec: {
      A: { ch: 'Gm|%|Eb|F|Gm|%|C|D',
        mel: 'g4/3 d5/3 c5/2 e5/3 d5/5|bb4/6 a4/2 g4/8|g4/3 eb5/3 d5/2 bb4/8|a4/3 c5/3 f5/2 c5/8|g4/3 d5/3 c5/2 e5/3 d5/5|g5/6 f5/2 d5/8|e5/3 g5/3 e5/2 c5/8|d5/3 a4/3 f#4/2 a4/8' },
      B: { ch: 'Bb|F|Gm|Dm|Bb|F|Eb|D',
        mel: 'f5/6 d5/2 bb4/8|c5/3 a4/3 c5/2 f5/8|d5/3 bb4/3 g4/2 d5/8|f5/4 e5/4 d5/8|f5/3 bb5/3 f5/2 d5/8|a5/6 f5/2 c5/8|g5/3 eb5/3 bb4/2 eb5/8|f#5/16' },
      D: { thin: true, ch: 'Gm|%|Ebmaj7|%|C|%|D|%', mel: '-|./8 d5/8|g5/16|-|e5/16|./8 c5/8|a4/16|f#5/16' },
      L: { ch: 'Gm|Bb|C|Eb|Gm/D|F|Eb|D',
        mel: 'g5/3 d5/3 g5/2 a5/3 bb5/5|f5/3 d5/3 f5/2 bb5/8|g5/3 e5/3 g5/2 c6/8|bb5/3 g5/3 eb5/2 g5/8|d5/3 g5/3 bb5/2 d6/8|c6/3 a5/3 f5/2 a5/8|g5/3 bb5/3 g5/2 eb5/8|f#5/4 a5/4 d6/8' },
    },
  },

  // The Pyre Regent: everything at once.
  'boss-z': {
    bpm: 158, steps: 16, gain: 0.392, form: 'ABADLBL', scale: 'a b c d e f g', extra: 'bb eb g#', push: 1.04,
    hush: 'kit grit hammer stab', still: 'hot lead',
    layers: {
      grit: ['grit', 0, 0.6, 0.05], kit: ['drums', 0, 0.85, 0.1], mel: ['horn', 0, 0.64, 0.3], pad: ['strings', 0, 0.68, 0.28], bass: ['bass', 0, 0.4, 0.04],
      hammer: ['drums', 0.16, 0.85, 0.2], low: ['chug', 0.26, 0.62, 0.1, 1], stab: ['stab', 0.36, 0.6, 0.2, 0, { pw: 1, len: 2 }], choir: ['choir', 0.48, 0.86, 0.45],
      deep: ['choir', 0.6, 0.45, 0.4, -1], lead: ['stab', 0.72, 0.52, 0.28, 0, { src: 'mel', len: 4 }], top: ['viol', 0.74, 0.87, 0.35, 1, { src: 'mel' }], hot: ['drums', 0.74, 0.85, 0.1],
    },
    pat: {
      grit: ['A.11A.11A.11A.11|A.11A.11B.11A.0.', 'A..A..A.A..A..A.|A..A..A.C.B.A.0.'],
      bass: ['1.......1.......'],
      low: ['1817181715171817|1817181754325432', '1.8.1.7.1.8.5.7.|1.8.1.7.8.7.5.4.'],
      stab: ['A..A............|............A.A.', 'A.......A.......|......A.....B...'],
    },
    kit: {
      kit: { B: ['X...x...X...x...|X...x...X...x.x.', 'X..x..x.X..x..x.|X..x..x.X.x.x.x.'], H: ['..x...x...x...x.'] },
      hammer: { J: ['....X.......X...|....X.......X...', '....X.......X...|....X.......X.x.'], K: ['..........x.....|......x..x......'] },
      hot: { B: ['..x...x...x...x.|..x...x...x.xxxx'], N: ['....x..o....x..o|....x..o..ooxxxx'], H: ['xoxoxoxoxoxoxoxo'], O: ['x.......x.......'] },
      fill: { J: ['x...x...x.x.x.x.'], L: ['..xx..xx..xxxxxx'] },
    },
    sec: {
      A: { ch: 'Am|%|Bb|%|Am|F|Dm|E',
        mel: 'a4/3 e5/3 d5/2 f5/4 e5/4|c5/4 b4/4 a4/8|bb4/3 f5/3 d5/2 f5/8|d5/4 c5/4 bb4/8|a4/3 e5/3 d5/2 f5/4 e5/4|a5/6 f5/2 c5/8|d5/3 f5/3 a5/2 f5/8|g#5/4 e5/4 b4/8' },
      B: { ch: 'F|C|Dm|Am|F|C|Bdim|E',
        mel: 'a5/6 f5/2 c5/8|g5/6 e5/2 c5/8|f5/3 d5/3 a4/2 d5/8|e5/8 a4/8|c5/3 f5/3 a5/2 c6/8|g5/6 e5/2 g5/8|f5/3 d5/3 b4/2 f5/8|e5/8 g#5/8' },
      D: { thin: true, ch: 'Am|%|F/A|%|Bb/A|%|E|%', mel: '-|e5/16|f5/16|c5/16|-|d5/8 bb4/8|b4/16|g#4/16' },
      L: { ch: 'Am|C|G|Dm|F|Am/E|Bb|E',
        mel: 'a5/3 e5/3 a5/2 c6/8|g5/3 e5/3 g5/2 c6/8|b5/3 g5/3 d5/2 g5/8|f5/3 a5/3 d6/2 a5/8|c6/3 a5/3 f5/2 a5/8|e5/3 a5/3 b5/2 c6/8|bb5/3 f5/3 d5/2 f5/8|g#5/3 b5/3 e5/2 g#5/8' },
    },
  },

  // The title's cell with the light let in.
  win: {
    bpm: 76, steps: 16, gain: 0.584, form: 'ABDL', scale: 'd e f# g a b c#', extra: '', echo: [6, 0.3, 'arp bell'],
    hush: 'bass kit lead', still: '',
    layers: {
      pad: ['strings', 0, 1.1, 0.4], bass: ['bass', 0, 0.5, 0.05], mel: ['viol', 0, 0.8, 0.45], arp: ['pluck', 0, 0.99, 0.4, 1, { v: 1, len: 5 }], kit: ['drums', 0, 0.75, 0.35],
      choir: ['choir', 0.15, 0.78, 0.5], bell: ['bell', 0.2, 0.3, 0.6], lead: ['horn', 0.4, 0.66, 0.4, 0, { src: 'mel' }], top: ['choir', 0.7, 0.95, 0.5, 1, { src: 'mel' }], low: ['chug', 0.6, 0.4, 0.2],
    },
    pat: { bass: ['1...............|1.......5.......'], arp: ['0...1...2...3...|1...2...3...5...'], low: ['1...1.1.1...1.1.'] },
    kit: { kit: { B: ['X.........x.....|x...............'], L: ['................|............x.x.'] }, fill: { L: ['x...x...x.x.xxxx'] } },
    sec: {
      A: { ch: 'D|Em|G|A|G|D/F#|Em|A',
        mel: 'd4/6 a4/6 g4/4|b4/6 a4/2 e4/8|g4/4 b4/4 d5/8|c#5/6 b4/2 a4/8|b4/6 d5/2 g5/8|f#5/8 d5/8|e5/6 d5/2 b4/8|c#5/16', bell: 'd5/16|-|-|a4/16|-|d5/16|-|a4/16' },
      B: { ch: 'G|D/F#|Em|Bm|G|A|D|%',
        mel: 'd5/4 g5/4 b5/8|a5/6 f#5/2 d5/8|e5/4 g5/4 e5/8|d5/8 f#5/8|b5/6 a5/2 g5/8|a5/4 g5/4 e5/8|f#5/6 e5/2 d5/8|d5/16', bell: 'g4/16|-|-|b4/16|-|a4/16|d5/16|-' },
      D: { thin: true, ch: 'Bm|%|G|%|Em|%|A|%', mel: '-|./8 f#5/8|b4/16|-|-|./8 g5/4 e5/4|c#5/16|e5/16', bell: 'b4/16|-|d5/16|-|e5/16|-|a4/16|-' },
      L: { ch: 'D|G|Bm|A|G|D/F#|Em A|D',
        mel: 'd5/6 a5/6 g5/4|b5/6 a5/2 g5/8|f#5/4 d5/4 b4/8|e5/6 d5/2 c#5/8|d5/4 g5/4 b5/8|a5/6 f#5/2 d5/8|g5/8 e5/8|f#5/16', bell: 'd5/16|-|b4/16|-|g4/16|-|a4/16|d5/16' },
    },
  },

  // The title's cell turned to face the ground.
  lose: {
    bpm: 58, steps: 16, gain: 0.904, level: [-1, 0, 0], form: 'ABDL', scale: 'd e f g a bb c', extra: 'eb c#', echo: [6, 0.4, 'bell'],
    hush: 'bass kit', still: '',
    layers: {
      pad: ['strings', 0, 0.85, 0.42], bass: ['bass', 0, 0.55, 0.06], mel: ['viol', 0, 0.8, 0.5], bell: ['bell', 0, 0.36, 0.6, -1], kit: ['drums', 0.1, 0.6, 0.4],
      deep: ['choir', 0.2, 0.55, 0.5, -1], choir: ['choir', 0.45, 0.78, 0.5], scrape: ['bow', 0.6, 0.52, 0.5, 0, { v: 1, len: 16 }],
    },
    pat: { bass: ['1...............'], scrape: ['3...............|................'] },
    kit: { kit: { B: ['x..x............|................'] } },
    sec: {
      A: { ch: 'Dm|Bb|Gm|A|Dm|Eb|Gm|A',
        mel: 'd5/6 a4/6 g4/4|bb4/8 f4/8|g4/6 a4/2 bb4/8|a4/16|f4/6 d5/6 a4/4|bb4/6 g4/2 eb4/8|d4/8 g4/8|e4/8 c#4/8', bell: 'd5/16|-|g4/16|-|d5/16|-|-|a4/16' },
      B: { ch: 'Bb|F|Gm|Dm|Eb|Bb/D|Asus4 A|Dm',
        mel: 'f4/6 d5/6 bb4/4|c5/6 a4/2 f4/8|d5/6 bb4/2 g4/8|a4/16|g4/6 bb4/6 eb4/4|d4/8 f4/8|d4/8 c#4/8|d4/16', bell: 'bb4/16|-|-|d5/16|-|-|a4/16|d5/16' },
      D: { thin: true, ch: 'Dm|%|Bbmaj7|%|Eb|%|A|%', mel: '-|a4/16|-|f4/8 d4/8|g4/16|-|e4/16|c#4/16', bell: 'd5/16|-|bb4/16|-|eb5/16|-|a4/16|-' },
      L: { ch: 'Gm|Dm/F|Bb|F|Gm|Dm|Em7b5 A|Dm',
        mel: 'd5/6 g5/6 f5/4|f5/6 e5/2 d5/8|d5/6 bb4/2 f4/8|c5/8 a4/8|bb4/6 d5/2 g5/8|f5/8 a4/8|bb4/8 c#5/8|d5/16', bell: 'g4/16|-|bb4/16|-|g4/16|-|a4/16|d5/16' },
    },
  },
  // ================================================================ The Long Below: one long walk per biome, and the cart.
  // Each takes its battle score's figure, slows it down and leaves it unanswered. At 0 (a cleared room) a few held notes, the tune and a distant
  // noise that belongs to the place; the distant noise leaves as the fight comes in ('to'), and the same tune, bar and tempo carry on under drums.

  // Below the Chancel: the march in six, too slow to march to. A bell and a hammer several walls away.
  'below-trench': {
    bpm: 84, steps: 12, gain: 0.7, level: [2, -1.6, -2], form: 'ABACDBAC', scale: 'e f g a b c d', extra: 'f# d#',
    hush: 'low kit iron stab lead', still: 'snare top hot',
    layers: {
      pad: ['strings', 0, 0.6, 0.4], bass: ['bass', 0, 0.55, 0.05], mel: ['viol', 0, 0.62, 0.5], bell: ['bell', 0, 0.3, 0.7, -1], far: ['drums', 0, 0.34, 1, 0, { to: 0.42 }],
      kit: ['drums', 0.18, 0.8, 0.18], low: ['chug', 0.28, 0.62, 0.14], iron: ['drums', 0.38, 0.8, 0.3], stab: ['stab', 0.46, 0.55, 0.25, 0, { pw: 1, len: 3 }],
      lead: ['horn', 0.5, 0.62, 0.35, 0, { src: 'mel' }], choir: ['choir', 0.62, 0.7, 0.45], snare: ['drums', 0.68, 0.7, 0.2], top: ['choir', 0.8, 0.8, 0.5, 1, { src: 'mel' }], hot: ['drums', 0.8, 0.65, 0.12],
    },
    pat: {
      bass: ['1...........|1.....5.....', '1.....1.....|1...........'],
      low: ['A.11.1A.11.1|A.11.1A.2.1.', 'A..1.1A..1.1|A..1.1A.32.1', 'A11A11A11A11|A11A11A.C.B.'],
      stab: ['A...........|......A.....', 'A.....A.....|............'],
    },
    kit: {
      far: { K: ['......x.....|............', '............|...x.....o..'], D: ['............|x..o........', 'o...........|............'] },
      kit: { B: ['X.....x..x..|X.....x...x.', 'X..x..X.....|X..x..X..x..'], D: ['..x..x..x..x|..x..x..x.xx', '....x.x...x.|....x.x..x.x'] },
      iron: { K: ['...x.....X..|...x.....X..', '......X.....|......X...x.'] },
      snare: { N: ['o.oX.oo.oX.o|o.oX.oo.oXxx'], H: ['x.xx.xx.xx.x'] },
      hot: { B: ['.x..x..x..x.|.x..x..x.x.x'], L: ['............|......x.xxxx'] },
      fill: { L: ['x..x..x.xxxx'] },
    },
    sec: {
      A: { ch: 'Em|%|F/A|%|C|G/B|Am|B',
        mel: 'e4/12|b4/8 a4/4|c5/9 b4/3|f4/12|./6 g4/6|b4/8 d5/4|c5/6 a4/6|f#4/9 ./3', bell: 'e5/12|-|-|-|g5/12|-|-|b4/12' },
      B: { ch: 'Em|Dm/F|C/G|F|Am/E|F|Dm|B',
        mel: 'g4/8 b4/4|a4/6 f4/6|e4/12|-|a4/6 c5/6|f5/9 e5/3|d5/6 a4/6|b4/12', bell: '-|-|e5/12|-|-|-|d5/12|-' },
      C: { ch: 'Am|%|G/B|%|C|F|Dm|Em',
        mel: 'c5/6 e5/6|a5/8 e5/4|d5/12|./6 b4/6|e5/6 g5/6|f5/8 c5/4|d5/6 f5/6|e5/12', bell: 'a4/12|-|-|-|e5/12|-|-|e5/12' },
      D: { thin: true, ch: 'Em|%|F/E|%|C/E|%|B|%', mel: '-|./6 b4/6|-|c5/9 a4/3|-|./6 g4/6|-|d#5/12', bell: 'e5/12|-|f5/12|-|e5/12|-|d#5/12|-' },
    },
  },

  // Under the ice: the glass theme with the pulse taken out, until something moves.
  'below-rime': {
    bpm: 76, steps: 16, gain: 0.72, level: [2.8, 0.9, 0], form: 'ABACDC', scale: 'b c# d e f# g a', extra: 'a# c', echo: [6, 0.45, 'mel arp'],
    hush: 'kit lead tick pulse', still: 'hot',
    layers: {
      deep: ['choir', 0, 0.6, 0.55, -1], pad: ['strings', 0, 0.42, 0.45], bass: ['bass', 0, 0.55, 0.05], mel: ['glass', 0, 0.75, 0.65], far: ['drums', 0, 0.4, 1, 0, { to: 0.4 }],
      pulse: ['chug', 0.18, 0.62, 0.12], kit: ['drums', 0.24, 0.75, 0.28], arp: ['glass', 0.34, 0.45, 0.45, 1, { v: 1, len: 3 }], tick: ['drums', 0.4, 0.7, 0.2],
      lead: ['viol', 0.48, 0.7, 0.45, 0, { src: 'mel' }], choir: ['choir', 0.6, 0.75, 0.55], horn: ['horn', 0.72, 0.52, 0.4, -1, { src: 'mel' }], hot: ['drums', 0.76, 0.78, 0.2],
    },
    pat: {
      bass: ['1...............|................', '1...............|1.........5.....'],
      pulse: ['A.1.1.1.A.1.1.1.', 'A.11A.1.A.11A.1.', 'A.1.1.11A.1.2.1.|A.1.1.11A.0.1.1.'],
      arp: ['3..2..1..2..3...|5..3..2..3..1...', '1..2..3..5..3.2.|1..2..3..6..5.3.'],
    },
    kit: {
      far: { S: ['..........x.....|................', '....x..o........|............o...'], M: ['................|o...............'] },
      kit: { B: ['X.....x.x.......|X.....x.x....x..', 'X..x....X..x....|X..x....X.x...x.'], S: ['..x...x...x...x.|..x...x...x.x.x.'] },
      tick: { N: ['....x.......x...|....x.......x..o', '....x..o.o..x...|....x..o.o..x.oo'], H: ['x.o.x.o.x.o.x.o.'] },
      hot: { L: ['..x..x....x..x..|..x..x..x.x.x.x.'], H: ['.x.x.x.x.x.x.x.x'], B: ['..........x.....|..........x..x..'] },
      fill: { L: ['x...x...x.x.x.xx'], M: ['..x...x....x.x..'] },
    },
    sec: {
      A: { ch: 'Bm|%|Gmaj7|%|Em|%|F#sus4|F#',
        mel: 'f#5/12 e5/4|-|g5/8 f#5/8|d5/16|./4 e5/4 g5/8|b5/16|c#5/16|./8 a#4/8' },
      B: { ch: 'G|D/F#|Em|Bm|C|G/B|A|F#',
        mel: 'd5/8 b4/8|a5/16|g5/8 e5/8|f#5/16|-|d5/4 g5/4 b5/8|c#6/12 a5/4|a#5/16' },
      C: { ch: 'Bm|A|G|Em|Bm/D|G|C#m7b5|F#',
        mel: 'f#5/4 b5/12|a5/8 e5/8|g5/4 b5/12|g5/8 e5/8|d5/4 f#5/4 b5/8|d6/12 b5/4|g5/8 e5/8|f#5/16' },
      D: { thin: true, ch: 'Bm|%|C|%|Em|%|F#|%', mel: '-|./8 f#5/8|e5/16|-|./8 g5/8|b4/16|-|a#4/8 c#5/8' },
    },
  },

  // The flooded hold: the same limp of five and seven, and something dripping.
  'below-tide': {
    bpm: 70, steps: 12, gain: 0.75, level: [3.1, -0.7, -1.5], form: 'ABACDB', scale: 'c d eb f g ab bb', extra: 'db b', echo: [5, 0.42, 'mel arp'],
    hush: 'kit low lead arp', still: 'odd hot',
    layers: {
      pad: ['strings', 0, 0.5, 0.45], scrape: ['bow', 0, 0.6, 0.6, 0, { v: 1, len: 12 }], bass: ['bass', 0, 0.6, 0.06], mel: ['bell', 0, 0.55, 0.55], far: ['drums', 0, 0.36, 1, 0, { to: 0.4 }],
      arp: ['pluck', 0.12, 0.75, 0.4, 1, { v: 1, len: 4 }], kit: ['drums', 0.18, 0.78, 0.28], low: ['chug', 0.3, 0.62, 0.16], odd: ['drums', 0.4, 0.8, 0.28],
      lead: ['viol', 0.46, 0.76, 0.4, 0, { src: 'mel' }], choir: ['choir', 0.6, 0.75, 0.5], horn: ['horn', 0.72, 0.58, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.76, 0.8, 0.18],
    },
    pat: {
      bass: ['1...........|1....5......', '1....1......|1...........'],
      scrape: ['2...........|............', '3...........|............'],
      arp: ['1.2..3.2.1..|2.3..5.3.2..', '1..2.3..2.3.|5..3.2..1.2.'],
      low: ['A1.11A.11A.1|A1.11A.11B.1', 'A.11.A.11C.B|A.11.A.11A.0'],
    },
    kit: {
      far: { S: ['...x........|.......o....', '.........x..|.o..........'], K: ['............|............', '............|.....o......'] },
      kit: { B: ['X....x...x..|X....x..x...', 'X..x.X......|X..x.X...x..'], T: ['..x.x..x.x.x|..x.x..x.xx.', '.x.x..xx..x.|.x.x..xx..xx'] },
      odd: { K: ['.....X......|.....X..x...'], N: ['.....x..o...|.....x..o.oo', '..o..x...x..|..o..x...x.x'], H: ['x.x..x.x.x..'] },
      hot: { L: ['...x....x..x|...x...xx.xx'], H: ['ooxooxooxooo'], B: ['.......x..x.|..x....x..xx'] },
      fill: { L: ['x....x...xxx'], M: ['..x....x.x..'] },
    },
    sec: {
      A: { ch: 'Cm|%|Ab|%|Fm|Cm/Eb|Db|G',
        mel: 'c5/2 g5/10|f5/5 d5/7|eb5/5 c5/7|-|ab4/5 c5/7|g4/12|f4/5 ab4/7|b4/12' },
      B: { ch: 'Eb|Bb/D|Cm|Gm|Ab|Fm|Db|G',
        mel: 'bb4/5 g5/7|f5/12|eb5/5 g5/7|d5/12|c5/5 eb5/7|ab5/9 g5/3|f5/5 db5/7|d5/12' },
      C: { ch: 'Fm|%|Cm|%|Db|Ab/C|Gsus4|G',
        mel: 'c5/2 ab5/10|g5/5 f5/7|eb5/12|./5 c5/7|f5/5 ab5/7|eb5/5 c5/7|c5/12|b4/7 d5/5' },
      D: { thin: true, ch: 'Cm|%|Dbmaj7|%|Fm|%|G|%', mel: '-|./5 g4/7|-|f5/5 c5/7|-|./5 ab4/7|g4/12|b4/12' },
    },
  },

  // Under the salt: the plucked figure loses half its notes, and the sun in it goes in and out.
  'below-dune': {
    bpm: 74, steps: 16, gain: 0.76, level: [0.9, -1.4, -2], form: 'ABACDC', scale: 'g a bb c d e f', extra: 'eb f#', echo: [3, 0.25, 'mel'],
    hush: 'low clap lead', still: 'hot kit',
    layers: {
      arp: ['dry', 0, 0.75, 0.25, 0, { len: 3, lp: 2600 }], pad: ['strings', 0, 0.5, 0.4], bass: ['bass', 0, 0.55, 0.05], mel: ['pluck', 0, 0.9, 0.4], far: ['drums', 0, 0.4, 0.9, 0, { to: 0.42 }],
      kit: ['drums', 0.18, 0.85, 0.16], low: ['chug', 0.3, 0.62, 0.14], clap: ['drums', 0.36, 0.8, 0.22], lead: ['viol', 0.46, 0.76, 0.35, 0, { src: 'mel' }],
      stab: ['stab', 0.56, 0.55, 0.25, 0, { pw: 1, len: 3 }], choir: ['choir', 0.64, 0.65, 0.45], horn: ['horn', 0.73, 0.58, 0.35, 0, { src: 'mel' }], hot: ['drums', 0.76, 0.8, 0.15],
    },
    pat: {
      arp: ['A..5..8...5..7..|A..5..8.......4.', 'A.....5...8.....|A..5......7.5...', 'A..8..5.........|A..8..5...6...5.'],
      bass: ['1...............|1.........5.....', '1.........1.....|1...............'],
      low: ['A.11A.11A.11A.1.|A.11A.11A.11B.0.', 'A.1.1.A.1.1.A.11|A.1.1.A.1.C.B.1.'],
      stab: ['A.....A.........|................', '................|A.....A.....A...'],
    },
    kit: {
      far: { D: ['o...............|......x.........', '................|x.....o.........'], S: ['............o...|................', '................|..............x.'] },
      kit: { D: ['X..x..x...x.x...|X..x..x...x.xx..', 'X.....x.x.x...x.|X.....x.x.x..xx.'], T: ['.oxo.x.ox.ox.oxo', '..xo.x..xo.x..xo|..xo.x..xo.x.xxo'], B: ['X.........x.....|X.........x...x.'] },
      clap: { S: ['x.xxx.xxx.xxx.xx'], N: ['....x.......x...|....x.......x..o'] },
      hot: { L: ['x..x..x..x..x.x.|x..x..x..x..xxxx'], M: ['..x..x..x..x....|..x..x..x.xx....'], H: ['x.x.x.x.x.x.x.x.'] },
      fill: { M: ['x..x..x..xx.xx..'], L: ['..........x..xxx'] },
    },
    sec: {
      A: { ch: 'Gm|%|C/G|%|Bb|F/A|Gm|Dm',
        mel: 'g4/3 d5/13|./6 c5/3 bb4/7|e5/6 d5/2 c5/8|g4/16|d5/3 f5/13|e5/6 c5/2 a4/8|bb4/6 a4/2 g4/8|a4/16' },
      B: { ch: 'Eb|Bb/D|C|Gm|Eb|F|D|%',
        mel: 'g4/3 bb4/3 eb5/10|d5/16|e5/3 c5/3 g4/10|-|bb4/3 eb5/3 g5/10|f5/6 e5/2 c5/8|d5/16|./8 f#4/4 a4/4' },
      C: { ch: 'Gm|F|C/E|Gm/D|Bb|C|Am7b5|D',
        mel: 'd5/3 g5/3 f5/2 d5/8|c5/6 a4/10|e5/3 g5/3 e5/2 c5/8|bb4/6 d5/10|f5/3 bb5/3 a5/2 f5/8|g5/6 e5/10|eb5/3 c5/3 a4/10|f#4/8 a4/8' },
      D: { thin: true, ch: 'Gm|%|Eb|%|C|%|Dsus4|D', mel: '-|./6 d5/3 bb4/7|-|./6 g4/3 eb4/7|-|./6 e5/3 c5/7|g4/16|f#4/16' },
    },
  },

  // The lowest floor: the foundry idling. One hammer far off keeps the time that the others will fall in with.
  'below-pyre': {
    bpm: 84, steps: 16, gain: 0.52, level: [2.3, -1.3, -0.7], form: 'ABACDC', scale: 'a b c d e f g', extra: 'bb eb g#',
    hush: 'kit hammer stab lead low', still: 'hot',
    layers: {
      pad: ['strings', 0, 0.62, 0.4], bass: ['bass', 0, 0.6, 0.04], mel: ['horn', 0, 0.5, 0.5], deep: ['choir', 0, 0.42, 0.5, -1], far: ['drums', 0, 0.3, 1, 0, { to: 0.4 }],
      grit: ['grit', 0.16, 0.58, 0.06], kit: ['drums', 0.22, 0.85, 0.12], hammer: ['drums', 0.32, 0.82, 0.25], low: ['chug', 0.4, 0.58, 0.12, 1], stab: ['stab', 0.48, 0.6, 0.22, 0, { pw: 1, len: 2 }],
      lead: ['stab', 0.56, 0.52, 0.3, 0, { src: 'mel', len: 5 }], choir: ['choir', 0.64, 0.75, 0.45], top: ['viol', 0.74, 0.8, 0.4, 1, { src: 'mel' }], hot: ['drums', 0.78, 0.78, 0.12],
    },
    pat: {
      bass: ['1.......1.......', '1...............|1.........1.....'],
      grit: ['A.1.A..1..A.1.1.|A.1.A..1..B.C.B.', 'A.11..A.11..A.1.|A.11..A.11..B.0.', 'A.....A...1.A...|A.....A...1.B.1.'],
      low: ['1181117111811151|1181117111543211', '1.8.1.7.1.8.5.7.|1.8.1.7.5.4.3.2.'],
      stab: ['A.....A.........|............A.B.', '......A.....A...|A...............'],
    },
    kit: {
      far: { J: ['x...............|........o.......', 'x...............|................'], K: ['................|............o...', '......o.........|................'] },
      kit: { B: ['X..x..x.X..x..x.|X..x..x.X.x...x.', 'X...x...X...x...|X...x...X..xx.x.'], H: ['..x...x...x...x.'] },
      hammer: { J: ['....X.......X...|....X.......X...', '....X.......X...|....X.......X..x'], O: ['..........x.....|......x.........'] },
      hot: { H: ['xoxoxoxoxoxoxoxo'], N: ['....x..o....x..o|....x..o..o.xooo'], L: ['..x..x....x..x..|..x..x....xxxxxx'] },
      fill: { J: ['x...x...x.x.xxxx'], L: ['..x...x..x.x.x.x'] },
    },
    sec: {
      A: { ch: 'Am|%|Bb/A|%|F|G|Am|E',
        mel: 'a4/6 e5/10|d5/2 f5/6 e5/8|d5/16|-|c5/6 a4/10|b4/6 d5/10|c5/2 b4/6 a4/8|g#4/16' },
      B: { ch: 'Dm|Am/C|Bb|F|Dm|Am/E|Bdim|E',
        mel: 'f5/6 d5/10|e5/16|d5/3 bb4/3 f4/10|c5/8 a4/8|a4/6 d5/10|c5/6 e5/10|f5/3 d5/3 b4/10|e5/8 b4/8' },
      C: { ch: 'F|C/E|G/D|Am|F|G|Em|E',
        mel: 'a4/3 c5/3 f5/10|e5/16|d5/3 g5/3 d5/10|c5/6 e5/10|a5/6 f5/10|g5/6 d5/10|b4/3 e5/3 g5/10|g#5/16' },
      D: { thin: true, ch: 'Am|%|F/A|%|Bb/A|%|E|%', mel: '-|./8 e5/8|c5/16|-|./8 f5/8|d5/16|-|b4/8 g#4/8' },
    },
  },

  // The Undertaker's cart: the title's cell as a small, dry waltz that knows what everything costs.
  shop: {
    bpm: 88, steps: 12, gain: 0.8, level: [0.4, 0.8, 1.4], form: 'ABACDB', scale: 'd e f g a bb c', extra: 'c# eb b', echo: [4, 0.25, 'mel'],
    hush: 'step', still: '',
    layers: {
      step: ['dry', 0, 0.85, 0.2, 0, { len: 3, lp: 1500 }], chop: ['dry', 0, 0.5, 0.25, 0, { v: 1, len: 2, lp: 1700 }], mel: ['pluck', 0, 0.9, 0.35, 0, { lp: 2300 }], drone: ['bow', 0, 0.36, 0.55, 0, { v: 1, len: 12 }], pad: ['strings', 0, 0.5, 0.4],
      wheel: ['drums', 0, 0.55, 0.25], bell: ['glass', 0, 0.22, 0.6], lead: ['viol', 0.4, 0.62, 0.45, 0, { src: 'mel' }], bass: ['bass', 0.55, 0.45, 0.05], choir: ['choir', 0.7, 0.5, 0.5],
    },
    pat: {
      step: ['A...........|5...........', 'A...........|8.......5...'],
      chop: ['....2...3...|....2...3...', '....2.3.2...|....3...2...'],
      drone: ['1...........|............'], bass: ['1...........'],
    },
    kit: { wheel: { S: ['....x...o...|....x...x.o.', '....x...o...|..o.x...o...'], T: ['o...........|........o...', '............|o.......o.o.'], D: ['x...........|............'] } },
    sec: {
      A: { ch: 'Dm|%|Gm|Dm|Bb|Gm|Em7b5|A',
        mel: 'd4/4 a4/4 g4/4|bb4/6 a4/6|g4/4 bb4/4 d5/4|a4/12|d5/4 f5/4 d5/4|bb4/6 g4/6|e4/4 g4/4 bb4/4|a4/8 c#5/4', bell: '-|-|-|d6/4 a5/8|-|-|-|e5/12' },
      B: { ch: 'F|C/E|Dm|A/C#|Gm|Dm/F|Asus4 A|Dm',
        mel: 'a4/4 c5/4 f5/4|e5/6 c5/6|d5/4 f5/4 a5/4|e5/12|d5/4 bb4/4 g4/4|f4/6 a4/6|d5/6 c#5/6|d5/12', bell: '-|-|-|a5/4 c#6/8|-|-|-|d6/12' },
      C: { ch: 'Bb|F/A|Gm|C|Bb|Eb|A|%',
        mel: 'f5/4 d5/4 bb4/4|c5/6 a4/6|bb4/4 a4/4 g4/4|e4/8 g4/4|f4/4 bb4/4 d5/4|g5/8 eb5/4|c#5/12|e5/4 c#5/4 a4/4', bell: '-|-|-|g5/12|-|-|a5/12|-' },
      D: { thin: true, ch: 'Dm|%|Bbmaj7|%|Gm|%|A|%',
        mel: '-|./4 a4/4 g4/4|-|./4 bb4/4 a4/4|-|./4 d5/4 bb4/4|a4/12|c#5/12', bell: 'd5/12|-|f5/12|-|g5/12|-|e5/12|-' },
    },
  },
};
// Older names, and the plain fallback for a boss without a score of its own.
SONGS.ossuary = SONGS.trench; SONGS.cistern = SONGS.tide; SONGS.boss = SONGS['boss-v'];
