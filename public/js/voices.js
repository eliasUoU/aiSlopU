// GRAVETREAD voices: when a hull dies, most times one of its crew cries out in the army's own language. Clips: voice/<biome>-<n>.mp3, made by dev/voices-build.py
// (synthetic speech, credits in voice/CREDITS.md); the last three of an army are wordless: a scream, coughing, a groan. Everything here fails quietly: say() returns false and the caller plays its own cry.
const GAP = 1.2, QUIET = 0.5;                    // seconds after a line; chance that a death right after a spoken one stays wordless. Never two such in a row: two lines in three deaths
/** What a cry is about. The death scene leans on it (SCENES in deaths.js); no mood = 'any'. */
export const MOODS = ['fire', 'hatch', 'blind', 'mother', 'air', 'nodie', 'leg', 'scream', 'cough', 'groan', 'any'];
/** biome -> language, level (deep voices need more) and [line, English, what it is about]; the n-th line is the n-th file. The third word picks a death scene to match: fire hatch blind mother air nodie leg scream cough groan. The same table, with spellings for the synthesiser: dev/voices-lines.json */
export const VOICES = {
  trench: { lang: 'de', lines: [['Feuer! Raus, raus... raus hier!', 'Fire! Out, out... out of here!', 'fire'], ['Ich brenne! Macht das aus! Macht das aus!', 'I\'m burning! Put it out! Put it out!', 'fire'], ['Die Luke! Sie klemmt! Sie klemmt!', 'The hatch! It\'s stuck! It\'s stuck!', 'hatch'], ['Meine Augen! Ich seh nichts... nichts!', 'My eyes! I can\'t see... I can\'t see!', 'blind'], ['Mama... Mama, bitte... Mama...', 'Mama... Mama, please... Mama...', 'mother'], ['Luft... ich krieg... keine Luft!', 'Air... I can\'t... can\'t get any air!', 'air'], ['Nein, nein, nein! Ich will nicht sterben!', 'No, no, no! I don\'t want to die!', 'nodie'], ['Mein Bein! Ah, mein Bein!', 'My leg! Ah, my leg!', 'leg'], ['Aaaah!', '(a scream)', 'scream'], ['(Husten)', '(coughing)', 'cough'], ['(Stöhnen)', '(groaning)', 'groan']] },
  rime: { lang: 'ru', gain: 1.18, lines: [['Горим! Горим! Прыгай, прыгай!', 'We\'re burning! We\'re burning! Jump, jump!', 'fire'], ['Горю! Помогите... горю!', 'I\'m on fire! Help... I\'m on fire!', 'fire'], ['Люк! Люк заклинило! Не открывается!', 'The hatch! The hatch is jammed! It won\'t open!', 'hatch'], ['Глаза! Не вижу... ничего не вижу!', 'My eyes! I can\'t see... can\'t see anything!', 'blind'], ['Мама... мамочка... мама...', 'Mama... mummy... mama...', 'mother'], ['Не могу... дышать не могу!', 'I can\'t... I can\'t breathe!', 'air'], ['Нет, нет, нет! Не хочу умирать!', 'No, no, no! I don\'t want to die!', 'nodie'], ['Нога! А-а, моя нога!', 'My leg! Aah, my leg!', 'leg'], ['А-а-а-а!', '(a scream)', 'scream'], ['(кашель)', '(coughing)', 'cough'], ['(стон)', '(groaning)', 'groan']] },
  tide: { lang: 'ja', lines: [['火だ！出ろ、出ろ！早く！', 'Fire! Get out, get out! Quick!', 'fire'], ['熱い！熱い、熱い！助けて！', 'It burns! It burns, it burns! Help me!', 'fire'], ['開かない！ハッチが開かない！', 'It won\'t open! The hatch won\'t open!', 'hatch'], ['見えない！何も見えないよ！', 'I can\'t see! I can\'t see anything!', 'blind'], ['母さん…母さん…ごめん…', 'Mum... Mum... I\'m sorry...', 'mother'], ['息が…息が、できない…', 'My breath... I can\'t... can\'t breathe...', 'air'], ['嫌だ！死にたくない、死にたくない！', 'No! I don\'t want to die, I don\'t want to die!', 'nodie'], ['足が！ああ、俺の足が！', 'My leg! Aah, my leg!', 'leg'], ['ああああっ！', '(a scream)', 'scream'], ['（咳き込む）', '(coughing)', 'cough'], ['（うめき声）', '(groaning)', 'groan']] },
  dune: { lang: 'ar', lines: [['نار! اخرجوا! اخرجوا من هنا!', 'Fire! Get out! Get out of here!', 'fire'], ['أنا أحترق! ساعدوني... أنا أحترق!', 'I\'m burning! Help me... I\'m burning!', 'fire'], ['الباب! لا يُفتح! لا يُفتح!', 'The hatch! It won\'t open! It won\'t open!', 'hatch'], ['عيناي! لا أرى... لا أرى شيئًا!', 'My eyes! I can\'t see... can\'t see anything!', 'blind'], ['أمي... أمي، أرجوكِ... أمي...', 'Mama... mama, please... mama...', 'mother'], ['هواء... لا أستطيع... لا أستطيع التنفس!', 'Air... I can\'t... I can\'t breathe!', 'air'], ['لا، لا، لا! لا تتركوني أموت!', 'No, no, no! Don\'t let me die!', 'nodie'], ['رجلي! آه، رجلي!', 'My leg! Ah, my leg!', 'leg'], ['آآآه!', '(a scream)', 'scream'], ['(سعال)', '(coughing)', 'cough'], ['(أنين)', '(groaning)', 'groan']] },
  pyre: { lang: 'it', lines: [['Al fuoco! Fuori, fuori!', 'Fire! Get out, get out!', 'fire'], ['Brucio! Brucio! Aiutatemi!', 'I\'m burning! I\'m burning! Help me!', 'fire'], ['Il portello è bloccato! Aprite, aprite!', 'The hatch is jammed! Open it, open it!', 'hatch'], ['I miei occhi! Non vedo niente... niente!', 'My eyes! I see nothing... nothing!', 'blind'], ['Mamma... voglio la mamma... mamma...', 'Mama... I want my mama... mama...', 'mother'], ['Non riesco... non riesco a respirare!', 'I can\'t... I can\'t breathe!', 'air'], ['Non voglio morire! Non... non voglio morire!', 'I don\'t want to die! I don\'t... I don\'t want to die!', 'nodie'], ['La gamba! Ah, la mia gamba!', 'My leg! Ah, my leg!', 'leg'], ['Aaaah!', '(a scream)', 'scream'], ['(tosse)', '(coughing)', 'cough'], ['(gemito)', '(groaning)', 'groan']] },
};
/** How long each line takes, in seconds: whoever deals the lines out need not hear them. */
const SECS = {
  trench: [2.7, 2.5, 2.3, 2.2, 2.4, 1.9, 2.6, 2.1, 1.6, 1.2, 1.7], rime: [2.3, 2.2, 2.7, 3, 2.6, 1.9, 1.6, 2.3, 2.4, 0.9, 1.4], tide: [2.4, 2.4, 1.8, 1.8, 1.5, 1.6, 2.8, 2.3, 2.4, 0.8, 2],
  dune: [2.4, 2.9, 2.6, 2.8, 2, 3, 3, 1.6, 2.3, 1.1, 1.2], pyre: [2.2, 2.6, 2.5, 2.9, 2.5, 2.6, 2.9, 2.4, 2.4, 1.1, 1.2],
};
const MUTE = 'jm';                               // nobody in a demolition charge or an explosive vehicle
/**
 * One for a whole crew, on the machine that runs the rules: deals the lines out, so that everybody hears the same one. cue(biome, kind, t, force) for each
 * death, t in seconds; returns the number of the line from 1 on, or 0 for none. It goes out with the event as `say`, and say() is told of it.
 */
export function createCues(random = Math.random) {
  const bags = {}, last = {}; let freeAt = -1e9, owed = true;
  return { cue(key, kind, t, force = false) {
    const n = SECS[key]?.length; if (!n || MUTE.includes(kind)) return 0;
    if (!force && (t < freeAt + GAP || (!owed && random() < QUIET))) { owed = true; return 0; }
    let bag = bags[key]; if (!bag?.length) { bag = bags[key] = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[n - 1] === last[key]) bag.reverse(); }
    const i = last[key] = bag.pop(); owed = false; freeAt = t + 0.35 + SECS[key][i]; return i + 1;
  } };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createVoices(ctx, out, { base = 'voice/', random = Math.random } = {}) {
  const banks = {}, bags = {}, last = {}; let on = true, level = 1, freeAt = -1e9, owed = true, now = null;
  const roots = [];                              // next to the page, else next to this module's folder
  const root = f => { try { const u = f(); if (u && !roots.includes(u)) roots.push(u); } catch { /* no such place */ } };
  root(() => new URL(base, document.baseURI).href); root(() => new URL('../' + base, import.meta.url).href);
  if (!roots.length) roots.push(base);

  const decode = data => new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.then) p.then(ok, no); });
  async function clip(name) {
    for (const r of roots) try { const res = await fetch(r + name); if (res.ok) return await decode(await res.arrayBuffer()); } catch { /* try the next place */ }
    return null;
  }
  /** Fetches one army's clips. Resolves to the number that can play; never rejects. A biome that got nothing may be tried again. */
  function load(key) {
    if (!Object.hasOwn(VOICES, key)) return Promise.resolve(0);
    const b = banks[key] || (banks[key] = { clips: [], job: null });
    return b.job || (b.job = Promise.all(VOICES[key].lines.map((_, i) => clip(`${key}-${i + 1}.mp3`).then(c => { b.clips[i] = c; })))
      .then(() => { const n = b.clips.filter(Boolean).length; if (!n) b.job = null; return n; }, () => { b.job = null; return 0; }));
  }
  function draw(key, clips) {                    // a shuffled bag: every line once before any comes again
    let bag = (bags[key] || []).filter(i => clips[i]);
    if (!bag.length) {
      bag = VOICES[key].lines.map((_, i) => i).filter(i => clips[i]);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag.length > 1 && bag[bag.length - 1] === last[key]) bag.reverse();
    }
    const i = bag.pop(); bags[key] = bag; return last[key] = i;
  }
  function cut() {                               // one line at a time: whoever was speaking stops, without a click
    if (!now) return; const { source, gain, until } = now, t = ctx.currentTime; now = null; if (until <= t) return;
    try { gain.cancelScheduledValues(t); gain.setTargetAtTime(0, t, 0.015); source.stop(t + 0.09); } catch { /* already over */ }
  }
  /** Call once for every death with a crew. kind = the foe's letter (bigger hulls sound a little lower, light ones higher).
   *  pan -1..1, muffle 0..1 (0 = near, 1 = far or buried), delay = seconds from now. force = this one must be heard (a boss, the last foe):
   *  no chance, no gap, and it cuts off a line still being spoken. line = the very line, from 1 on, as dealt out by createCues for the whole crew. */
  function say(key, kind, { pan = 0, muffle = 0, delay = 0, force = false, line = 0 } = {}) {
    if (kind === 'j') return false;
    try {
      const clips = banks[key]?.clips, c = ctx.currentTime, t = c + Math.max(0, delay);
      if (!on || !level || !clips?.some(Boolean) || (ctx.state === 'suspended' && !ctx.startRendering)) return false;
      if (line && !clips[line - 1]) return false;
      if (!force && !line) {
        if (t < freeAt + GAP) { owed = true; return false; }
        if (!owed && random() < QUIET) { owed = true; return false; }
      }
      const i = line ? line - 1 : draw(key, clips), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const m = clamp(+muffle || 0, 0, 1), open = 9000 * Math.pow(0.18, m), k = typeof kind === 'string' && kind.length === 1 ? kind : ' ';
      s.buffer = clips[i]; s.playbackRate.value = ('fikvwyuznrt'.includes(k) ? 0.94 : 'cg'.includes(k) ? 1.05 : 1) * (line ? 0.985 + (line * 5 % 7) * 0.005 : 0.985 + random() * 0.03);
      f.type = 'lowpass'; f.Q.value = 0.5; g.gain.value = level * (VOICES[key].gain || 1) * (1 - 0.35 * m);
      f.frequency.setValueAtTime(open * 0.2, t); f.frequency.exponentialRampToValueAtTime(open, t + 0.09);           // the hatch bursts open on the first sound
      const chain = p ? [s, f, g, p, out] : [s, f, g, out]; if (p) p.pan.value = clamp(+pan || 0, -1, 1);
      for (let n = 0; n < chain.length - 1; n++) chain[n].connect(chain[n + 1]);
      s.onended = () => { for (const n of chain.slice(0, -1)) n.disconnect(); if (now?.source === s) now = null; };
      cut(); s.start(t); owed = false; freeAt = t + s.buffer.duration / s.playbackRate.value;
      now = { source: s, gain: g.gain, boost: VOICES[key].gain, line: lines(key)[i], from: t, until: freeAt };
      return true;
    } catch { return false; }
  }
  const lines = key => (Object.hasOwn(VOICES, key) ? VOICES[key].lines.map(([text, en, mood = 'any']) => ({ text, en, mood, lang: VOICES[key].lang })) : []);
  return {
    load, say, lines,
    /** The line being spoken right now, { text, en, lang }, or null: for subtitles. */
    current: () => (now && ctx.currentTime >= now.from && ctx.currentTime < now.until ? now.line : null),
    /** { from, until, mood } in ctx time of the line being spoken or about to be, or null: audio.js lowers the rest meanwhile. */
    span: () => (now && ctx.currentTime < now.until ? { from: now.from, until: now.until, mood: now.line.mood } : null),
    setEnabled(v) { on = !!v; if (!on) cut(); },
    setLevel(v) { level = clamp(+v || 0, 0, 1); if (now) now.gain.value = level * (now.boost || 1); },
  };
}
