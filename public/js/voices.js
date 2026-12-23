// GRAVETREAD voices: when a hull dies, most times one of its crew cries out in the army's own language. Clips: voice/<biome>-<n>.mp3, made by dev/voices-build.py
// (synthetic speech, credits in voice/CREDITS.md); the last three of an army are wordless: a scream, coughing, a groan. Everything here fails quietly: say() returns false and the caller plays its own cry.
const GAP = 1.2, QUIET = 0.5;                    // seconds after a line; chance that a death right after a spoken one stays wordless. Never two such in a row: two lines in three deaths
/** biome -> language, level (deep voices need more) and [line, English]; the n-th line is the n-th file. The same table with voices and pitches: dev/voices-lines.json */
export const VOICES = {
  trench: { lang: 'de', lines: [['Feuer! Feuer! Raus, raus!', 'Fire! Fire! Out, out!'], ['Die Luke! Die Luke klemmt!', 'The hatch! The hatch is stuck!'], ['Meine Augen! Ich seh nichts!', 'My eyes! I can\'t see!'], ['Mama... Mama, bitte...', 'Mama... Mama, please...'], ['Hilfe! Ich verbrenne!', 'Help! I\'m burning!'], ['Luft... ich krieg keine Luft...', 'Air... I can\'t get any air...'], ['Nein! Nein, nein, nein!', 'No! No, no, no!'], ['Wo bist du? Sag doch was!', 'Where are you? Say something!'], ['Aaaah!', '(a scream)'], ['(Husten)', '(coughing)'], ['(Wimmern)', '(whimpering)']] },
  rime: { lang: 'ru', gain: 1.18, lines: [['Горим! Горим, братцы!', 'We\'re burning! We\'re burning, lads!'], ['Люк! Люк заклинило!', 'The hatch! The hatch is jammed!'], ['Глаза! Ничего не вижу!', 'My eyes! I can\'t see anything!'], ['Мама... мамочка... больно...', 'Mama... mummy... it hurts...'], ['Помогите! Кто-нибудь!', 'Help! Somebody!'], ['Дышать... дышать нечем...', 'Can\'t... there\'s no air to breathe...'], ['Нет! Нет, нет, не надо!', 'No! No, no, please don\'t!'], ['Где ты? Отзовись!', 'Where are you? Answer me!'], ['А-а-а-а!', '(a scream)'], ['(кашель)', '(coughing)'], ['(стон)', '(groaning)']] },
  tide: { lang: 'ja', lines: [['助けて！誰か、助けて！', 'Help me! Somebody, help me!'], ['火が！熱い、熱い！', 'The fire! It\'s hot, it\'s hot!'], ['開かない！開かないよ！', 'It won\'t open! It won\'t open!'], ['お母さん…お母さん…', 'Mother... Mother...'], ['目が！何も見えない！', 'My eyes! I can\'t see anything!'], ['息が…息ができない…', 'Can\'t... I can\'t breathe...'], ['嫌だ！嫌だ、死にたくない！', 'No! No, I don\'t want to die!'], ['どこだ？返事してくれ！', 'Where are you? Answer me!'], ['ああああっ！', '(a scream)'], ['（咳き込む）', '(coughing)'], ['（うめき声）', '(groaning)']] },
  dune: { lang: 'it', lines: [['Fuoco! Fuori, fuori!', 'Fire! Out, out!'], ['Il portello! Non si apre!', 'The hatch! It won\'t open!'], ['Gli occhi! Non ci vedo!', 'My eyes! I can\'t see!'], ['Mamma... mamma, aiutami...', 'Mamma... mamma, help me...'], ['Brucio! Aiuto, brucio!', 'I\'m burning! Help, I\'m burning!'], ['Aria... non respiro...', 'Air... I can\'t breathe...'], ['No! No, no, ti prego!', 'No! No, no, I beg you!'], ['Dove sei? Rispondi!', 'Where are you? Answer me!'], ['Aaaah!', '(a scream)'], ['(tosse)', '(coughing)'], ['(gemito)', '(groaning)']] },
  pyre: { lang: 'la', lines: [['Ignis! Ignis! Exite!', 'Fire! Fire! Get out!'], ['Ardeo! Ardeo!', 'I\'m burning! I\'m burning!'], ['Oculi mei! Nihil video!', 'My eyes! I see nothing!'], ['Mater... mater mea...', 'Mother... my mother...'], ['Porta clausa est! Aperite!', 'The hatch is shut! Open up!'], ['Non possum... spirare...', 'I can\'t... breathe...'], ['Nolo mori! Nolo mori!', 'I don\'t want to die! I don\'t want to die!'], ['Ubi es? Responde mihi!', 'Where are you? Answer me!'], ['Aaaah!', '(a scream)'], ['(tussis)', '(coughing)'], ['(gemitus)', '(groaning)']] },
};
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
   *  no chance, no gap, and it cuts off a line still being spoken. */
  function say(key, kind, { pan = 0, muffle = 0, delay = 0, force = false } = {}) {
    if (kind === 'j' || kind === 'h') return false;                      // nobody in a mite; what sits in a Shade has no words
    try {
      const clips = banks[key]?.clips, c = ctx.currentTime, t = c + Math.max(0, delay);
      if (!on || !level || !clips?.some(Boolean) || (ctx.state === 'suspended' && !ctx.startRendering)) return false;
      if (!force) {
        if (t < freeAt + GAP) { owed = true; return false; }
        if (!owed && random() < QUIET) { owed = true; return false; }
      }
      const i = draw(key, clips), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const m = clamp(+muffle || 0, 0, 1), open = 9000 * Math.pow(0.18, m), k = typeof kind === 'string' && kind.length === 1 ? kind : ' ';
      s.buffer = clips[i]; s.playbackRate.value = ('fikvwyuz'.includes(k) ? 0.94 : 'cg'.includes(k) ? 1.05 : 1) * (0.985 + random() * 0.03);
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
  const lines = key => (Object.hasOwn(VOICES, key) ? VOICES[key].lines.map(([text, en]) => ({ text, en, lang: VOICES[key].lang })) : []);
  return {
    load, say, lines,
    /** The line being spoken right now, { text, en, lang }, or null: for subtitles. */
    current: () => (now && ctx.currentTime >= now.from && ctx.currentTime < now.until ? now.line : null),
    /** { from, until } in ctx time of the line being spoken or about to be, or null: audio.js lowers the rest meanwhile. */
    span: () => (now && ctx.currentTime < now.until ? { from: now.from, until: now.until } : null),
    setEnabled(v) { on = !!v; if (!on) cut(); },
    setLevel(v) { level = clamp(+v || 0, 0, 1); if (now) now.gain.value = level * (now.boost || 1); },
  };
}
