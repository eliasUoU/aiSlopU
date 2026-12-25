// All menus and the HUD, as DOM over the canvas. Knows nothing about the simulation.
import { LIVERY, FOES, MAX_PLAYERS, CLASSES, BIOMES, MAX_COPIES, LEVELS, modelName } from './const.js';
import { GUNS, PASSIVES, ITEMS, PAIRS, RARITY, CREWS, textFor, badFor } from './items.js';
import { statsFor, grade, take } from './rogue.js';
import { icon } from './icons.js';
import { currentDevice, readPad, requestPause, PAD_ACTIONS, padName, cleanPadMap, bindPad } from './input.js';
import { belowParts } from './below.js';

// ---------- small helpers ----------
const SVGNS = 'http://www.w3.org/2000/svg';
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'tip') el.tip = v;
    else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false)); // strings become text nodes, never markup
  return el;
}
function svg(viewBox, inner, cls) { // inner: trusted literals from this file only
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', viewBox); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  s.innerHTML = inner; return s;
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('gravetread.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gravetread.' + k, JSON.stringify(v)); } catch { /* storage refused: lasts for this visit only */ } },
};
const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v) || a));
const span = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 16);

// ---------- drawn parts ----------
/** One tank of the crew's reserve, from the side: solid while it is there, an outline when it is gone. */
const lantern = lit => svg('0 0 24 14', `<path d="M1 9.5h21l1 1.5-2.5 2.500h-17L.8 11zM4 8.800l1-2.300h13l2 2.300M8 6l1-3h6l1.5 3" class="cage" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" fill="none"/><path d="M15.5 4.200h8" stroke="currentColor" stroke-width="1.3"/>`, 'lantern' + (lit ? ' lit' : ''));
const shellPip = () => svg('0 0 8 18', '<path d="M1 17V7Q1 2.5 4 .5 7 2.5 7 7v10z"/><path d="M1 13.5h6" stroke="#121513" stroke-width="1.2"/>', 'pip');
const armorPip = () => svg('0 0 18 20', '<path d="M2 4 5 1h8l3 3v12l-3 3H5l-3-3z"/><path d="M5.5 5.5h.1M12.5 5.5h.1M5.5 14.5h.1M12.5 14.5h.1" stroke="#121513" stroke-width="2.4" stroke-linecap="round"/>', 'pip round');
const minePip = () => svg('0 0 18 18', '<circle cx="9" cy="9" r="5.5"/><path d="M9 0v18M0 9h18M2.7 2.7l12.6 12.6M15.3 2.7 2.7 15.3" stroke="currentColor" stroke-width="1.7"/><circle cx="9" cy="9" r="2" fill="#121513"/>', 'pip round');

// Tactical signs as painted on turrets: a shape for each place in the crew, so that colour is never the only cue. Triangle, square, circle, diamond, with its number.
const SIGNS = ['<path d="M20 5 37 34H3z"/>', '<path d="M6 6h28v28H6z"/>', '<circle cx="20" cy="20" r="15.5"/>', '<path d="M20 3 37 20 20 37 3 20z"/>'];
function seal(slot, empty) {
  const n = slot % 4, el = svg('0 0 40 40', `<g class="${empty ? 'hollow' : 'ring'}">${SIGNS[n]}</g>${empty ? '' : `<text x="20" y="${n ? 26 : 30}" text-anchor="middle">${n + 1}</text>`}`, 'seal' + (empty ? ' empty' : ''));
  if (!empty) el.style.color = LIVERY[n].css;
  return el;
}
// Side view of a medium tank, one line. Also the stand-in when no 3D preview is available.
const hearse = cls => svg('0 0 240 110',
  `<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M30 74h172l14 10-12 18H44L22 84z"/><circle cx="58" cy="92" r="8"/><circle cx="80" cy="92" r="8"/><circle cx="104" cy="92" r="8"/><circle cx="126" cy="92" r="8"/><circle cx="150" cy="92" r="8"/><circle cx="172" cy="92" r="8"/><circle cx="198" cy="84" r="6"/><circle cx="38" cy="83" r="6"/>
  <path d="M30 74l4-20h122l34 6 12 14M74 54l4-24 12-6h38l14 10 4 20M142 34h12v13h-9M154 38h72v5h-72M226 36h8v9h-8M92 24v-5h20v5M84 24V4"/></g>`, 'hearse ' + (cls || ''));
/** What kind of vehicle it is, as on a situation map: a frame with an oval for armour, a chevron for a gun, a dot for howitzers. */
const TANK = '<ellipse cx="15" cy="10" rx="8.5" ry="4.5"/>', KIND = { a: '<path d="M8 17V9h14v8M15 9V4"/>', b: TANK, c: TANK + '<path d="M15 5.5V1"/>', d: TANK + '<path d="M3 18 27 2"/>', e: TANK + '<path d="M9 18a6 5 0 0 1 12 0"/>', f: '<ellipse cx="15" cy="10" rx="8.5" ry="4.5" fill="currentColor"/>', g: '<path d="M4 18 15 4l11 14"/>', h: TANK + '<path d="M5 5l3 3M22 12l3 3M22 5l3 3M5 12l3 3"/>',
  i: TANK + '<circle cx="15" cy="10" r="1.6" fill="currentColor"/>', j: '<path d="M15 4v12M9 10h12M11 6l8 8M19 6l-8 8"/>', k: TANK + '<circle cx="15" cy="10" r="2.6" fill="currentColor"/>', l: TANK + '<path d="M12 10h7M16.5 7.5 19 10l-2.5 2.5"/>', m: '<path d="M15 4v12M9 10h12M11 6l8 8M19 6l-8 8"/>' };
const plan = [   // the four hulls from above, as drawings; also the stand-in when no 3D preview is available
  '<path d="M14 14h60l10 8-10 8H14zM14 10h56M14 34h56"/><circle cx="42" cy="22" r="8"/><path d="M50 20h34v4H50"/>',
  '<path d="M8 8h64l8 6v16l-8 6H8zM8 4h64M8 40h64M80 12v20M85 14v16"/><circle cx="38" cy="22" r="11"/><path d="M49 18h28v8H49"/>',
  '<path d="M20 16h44l22 6-22 6H20zM12 12h34M12 32h34M12 19l8 3-8 3"/><circle cx="42" cy="22" r="6"/><path d="M48 21h40v2H48"/>',
  '<path d="M16 12h54v20H16zM16 8h54M16 36h54M70 14l14-4v24l-14-4"/><circle cx="42" cy="22" r="8"/><path d="M50 19h20v6H50M8 14v5M8 25v5M3 16.5h10M3 27.5h10"/>',
].map(d => () => svg('0 0 92 44', `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${d}</g>`, 'plan'));
const HUES = ['#9aa56b', '#8f9a94', '#b59a5e', '#7d95a3'];   // one tint per crew, for its card alone
const rule = () => svg('0 0 200 10', '<path d="M0 5h200" stroke="currentColor" stroke-width="1"/><path d="M92 3h16v4H92z" fill="currentColor"/>', 'rule');

// ---------- mission names, loaded when available ----------
let MISSIONS = null;
const missionsReady = import('./levels.js').then(m => { MISSIONS = m.MISSIONS; }).catch(() => {});
const missionId = m => m && typeof m === 'object' ? m.id : m;
const missionName = m => (m && typeof m === 'object' ? m.name : MISSIONS && MISSIONS[m - 1] && MISSIONS[m - 1].name) || '';

const ARMIES = { trench: 'Germany', rime: 'Soviet Union', tide: 'Japan', dune: 'Desert army', pyre: 'Italy' };   // the tabs of the manual

export function createUI(root, handlers = {}) {
  const call = (n, ...a) => { const f = handlers[n]; if (f) return f(...a); };
  const snd = n => call('uiSound', n);

  const settings = Object.assign({ master: 0.8, music: 0.6, sfx: 0.8, quality: currentDevice() === 'touch' ? 'low' : 'high', textures: currentDevice() === 'touch' ? 0 : 2, shake: true, aimLine: true, hitcam: true, gore: true, allFire: false, level: 1 }, store.get('settings', {}));
  const met = new Set(store.get('met', []));
  const strings = v => new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
  const kept = store.get('record', {}), found = { w: strings(kept?.w), p: strings(kept?.p), r: strings(kept?.r), pairs: strings(kept?.pairs) };
  let playerName = cleanName(store.get('name', ''));

  const hudEl = h('div', { class: 'hud', hidden: true });
  const stage = h('div', { class: 'stage' });
  const bannerEl = h('div', { class: 'banner', hidden: true });
  const countEl = h('div', { class: 'count', hidden: true });
  const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  root.append(hudEl, bannerEl, countEl, stage, toasts);

  // ---------- shared controls ----------
  const btn = (label, fn, cls = '', sound = 'ok') => h('button', { type: 'button', class: 'btn ' + cls, onclick: () => { if (sound) snd(sound); fn && fn(); } }, label);

  function missionPicker(max, value, onChange) {
    const num = h('b'), name = h('span'), mid = h('button', { type: 'button', class: 'picked', onclick: () => { snd('move'); openSub('missions', { max, value: p.value, choose: v => draw(v) }); } }, num, name);
    const less = h('button', { type: 'button', class: 'step', 'aria-label': 'Earlier mission', onclick: () => set(p.value - 1) }, '‹');
    const more = h('button', { type: 'button', class: 'step', 'aria-label': 'Later mission', onclick: () => set(p.value + 1) }, '›');
    const p = { el: h('div', { class: 'picker' }, less, mid, more), value: 0,
      setMax(m) { m = Math.max(1, m || 1); if (m !== max) { const top = p.value === max; max = m; draw(top ? m : p.value); } } };
    function draw(v) {
      p.value = clampInt(v, 1, max); num.textContent = 'Mission ' + p.value; mid.setAttribute('aria-label', `Mission ${p.value}. Choose from all`); name.textContent = missionName(p.value);
      less.classList.toggle('spent', p.value <= 1); more.classList.toggle('spent', p.value >= max); // stays focusable
      onChange && onChange(p.value);
    }
    const set = v => { if (v < 1 || v > max) return; snd('move'); draw(v); };
    draw(value); missionsReady.then(() => draw(p.value));
    return p;
  }
  const lanterns = n => h('span', { class: 'lanterns', role: 'img', 'aria-label': n === 1 ? 'Last tank' : `${n} tanks left` },
    n > 5 ? [lantern(true), h('b', {}, '×' + n)] : n > 0 ? Array.from({ length: n }, () => lantern(true)) : lantern(false));
  const tally = kills => kills && kills.length ? h('ul', { class: 'tally' }, kills.map(k => h('li', {}, seal(k.slot || 0), h('span', { class: 'nm' }, k.name || LIVERY[k.slot || 0].name), h('span', { class: 'ct' }, `${k.n} ${k.n === 1 ? 'kill' : 'kills'}`)))) : null;
  const foeDot = k => svg('0 0 30 20', `<g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1h28v18H1z"/>${KIND[k] || '<ellipse cx="15" cy="10" rx="8.5" ry="4.5" fill="currentColor"/><path d="M15 5.5V1"/>'}</g>`, 'foedot');
  /** A switch with a line of explanation. el.redraw() after its value has changed by itself. */
  function toggle(label, hint, get, set) {
    const b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-label': label, onclick: () => { set(!get()); draw(); snd('ok'); } }, h('i'), h('span'));
    const draw = () => { b.setAttribute('aria-checked', get()); b.lastChild.textContent = get() ? 'On' : 'Off'; }; draw();
    return Object.assign(h('div', { class: 'set' }, h('span', {}, label, h('small', {}, hint)), b), { redraw: draw });
  }
  const ALL_FIRE = 'Enemy shots also hurt other enemies.';
  const FF = [[false, 'Off', 'Nothing an ally fires harms you, and their shells pass through. Your own ricochets and mines still hurt you.'],
    [true, 'On', 'Mines laid by allies hurt you too. Their shells just stop at your hull.'],
    ['full', 'Full', 'Every shot hurts whoever it hits: enemies can knock each other out, and so can allies.']];
  const LEVEL = LEVELS.map((l, i) => [i, l.name, l.text]), levelNow = v => LEVEL[v] || LEVEL[1];
  const ffNow = v => FF.find(q => q[0] === v) || FF[1];
  /** One of several, side by side, with a line on the one chosen. */
  function choices(label, list, get, set) {
    const bs = list.map(([v, name]) => h('button', { type: 'button', class: 'tab', onclick: () => { snd('move'); set(v); draw(); } }, name)), says = h('p', { class: 'ffsays', role: 'status' });
    const draw = () => { list.forEach(([v, , text], i) => { const on = v === get(); bs[i].setAttribute('aria-pressed', on); if (on && says.textContent !== text) says.textContent = text; }); }; draw();
    return Object.assign(h('div', { class: 'choices' }, h('span', { class: 'cap' }, label), h('div', { class: 'tabs modes', role: 'group', 'aria-label': label }, bs), says), { redraw: draw });
  }
  const plate = (cls, title, onBack, ...body) => h('section', { class: 'plate ' + cls, 'aria-label': title },
    h('header', {}, onBack && h('button', { type: 'button', class: 'back', 'data-back': '', onclick: () => { snd('back'); onBack(); } }, cls === 'lobby' ? 'Leave' : 'Back'), h('h2', {}, title)), ...body);
  const paper = (cls, ...body) => h('section', { class: 'paper ' + cls }, h('div', { class: 'paper-in' }, ...body));

  // ---------- the run's cards ----------
  const nn = (v, d = 1) => String(+v.toFixed(d)), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const bounceText = n => n === 0 ? 'does not bounce' : `bounces ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}`;
  const bare = cls => ({ cls, w: 0, p: [], pg: [], r: ITEMS.map(() => 0) });
  function hullFacts(i) {
    const s = statsFor(bare(i));
    return [`Speed ${nn(s.speed, 2)}`, many(s.shells, 'shell'), many(s.mines, 'mine'), `${nn(s.cooldown, 2)} s between shots`].filter(Boolean);
  }
  /** Four bars, each measured against the best hull there is. */
  const allStats = CLASSES.map((_, i) => statsFor(bare(i)));
  const BARS = [['Speed', s => s.speed, s => nn(s.speed, 1)], ['Gun', s => 1 / s.cooldown, s => nn(1 / s.cooldown, 1) + ' / s'], ['Shells', s => s.shells, s => s.shells], ['Mines', s => s.mines, s => s.mines]];
  const bars = i => h('span', { class: 'bars' }, BARS.map(([name, v, text]) => h('span', {}, h('i', {}, name), h('span', { class: 'track' }, h('span', { style: { width: Math.round(v(allStats[i]) / Math.max(...allStats.map(v)) * 100) + '%' } })), h('b', {}, String(text(allStats[i]))))));
  const abilityLines = i => [h('span', { class: 'skill' }, icon('skill' + i), h('span', {}, h('b', {}, CREWS[i].skill), h('small', {}, ` every ${CREWS[i].cool} s`), h('span', {}, CREWS[i].text))), h('span', { class: 'perk' }, CREWS[i].perk)];

  // guns, passive arms and items: what is what
  const KINDS = {
    gun: { kind: 'w', list: GUNS, one: 'Gun', title: 'Choose a gun', says: 'It replaces the one you carry. Your own gun once more raises its grade.', late: () => 'If time runs out you keep your gun and raise its grade.' },
    arm: { kind: 'p', list: PASSIVES, one: 'Passive arm', title: 'Choose a passive arm', says: 'It works by itself, on top of your gun.', late: full => full ? 'If time runs out you keep what you have.' : 'If time runs out you get the first one.' },
    item: { kind: 'r', list: ITEMS, one: 'Item', title: 'Choose an item', says: 'You keep it until the run ends.', late: () => 'If time runs out you get the first one.' },
  };
  const full = load => ({ cls: load.cls | 0, w: load.w | 0, wg: load.wg || 1, p: [...(load.p || [])], pg: [...(load.pg || [])], r: ITEMS.map((_, i) => (load.r && load.r[i]) | 0) });
  function withOne(load, kind, id) {
    const l = full(load);
    if (kind === 'w') take(l, 'w', id); else if (kind === 'r') l.r[id] = Math.min(ITEMS[id].max, l.r[id] + 1);
    else { const at = l.p.indexOf(id); if (at < 0) { l.p.push(id); l.pg.push(1); } else l.pg[at] = (l.pg[at] || 1) + 1; }
    return l;
  }
  const gradeNow = (kind, id, load) => grade(kind, id, full(load)), nextGrade = (kind, id, load) => grade(kind, id, withOne(load, kind, id));
  const copiesOf = (kind, id, load) => kind === 'r' ? (load.r && load.r[id]) | 0 : kind === 'p' ? ((load.p || []).indexOf(id) < 0 ? 0 : load.pg[load.p.indexOf(id)] || 1) : (load.w | 0) === id ? load.wg || 1 : 0;
  /** A card: its frame, the word on it and its colour all tell the rarity. */
  const frame = (g, on, key, kind, q, text, bad, ...more) => h('button', { type: 'button', class: 'pcard g' + g, style: { '--rc': RARITY[g].css }, ...on },
    h('span', { class: 'pkey', 'aria-hidden': 'true' }, key), h('span', { class: 'prank' }, h('b', {}, RARITY[g].name), ' ' + kind), h('span', { class: 'psign' }, icon(q.key)), h('strong', {}, q.name), h('span', { class: 'ptext' }, text), bad && h('span', { class: 'pbad' }, h('b', {}, 'Drawback: '), bad), ...more);
  const DIFFS = [['speed', 'Speed', 2], ['shells', 'Shells', 0], ['mines', 'Mines', 0], ['cooldown', 'Reload', 2, ' s'], ['shellSpeed', 'Shell speed', 1], ['bounces', 'Bounces', 0], ['blastR', 'Blast', 2, ' cells']];
  function factsOf(kind, id, load, g) {
    const out = [], n = copiesOf(kind, id, load), a = statsFor(full(load)), b = statsFor(withOne(load, kind, id));
    if (kind === 'w') out.push(...gunFacts(b));
    else for (const [key, name, d, unit] of DIFFS) if (Number.isFinite(a[key]) && Number.isFinite(b[key]) && nn(a[key], d) !== nn(b[key], d)) out.push(`${name} ${nn(a[key], d)} to ${nn(b[key], d)}${unit || ''}`);
    if (kind !== 'w') {
      out.push(n ? `You carry ${n} of ${MAX_COPIES}. This makes it ${RARITY[g].name.toLowerCase()}.` : `Up to ${MAX_COPIES}, each better than the last.`);
    }
    return h('span', { class: 'pfacts' }, out.map(f => h('span', {}, f)));
  }
  function gunFacts(s) {
    if (s.flame) return [`Reach ${nn(s.flame)} cells`, `${many(s.shells, 'burst')} before it has to refill`];
    if (s.lob) return [`Blast ${nn(s.lob)} cells`, many(s.shells, 'bomb') + ' at once', `${nn(s.cooldown, 2)} s between shots`];
    return [s.shells < 20 && many(s.shells, s.pellets > 1 ? 'volley' : 'shell') + ' at once', s.cooldown > 0 && `${nn(s.cooldown, 2)} s between shots`, s.shellSpeed > 0 && `Shell speed ${nn(s.shellSpeed)}, ${bounceText(s.bounces)}`].filter(Boolean);
  }
  /** What a loadout carries, best first: [kind, id, copies, grade]. */
  function goods(load) {
    const l = full(load), r = [];
    l.r.forEach((n, i) => { if (n > 0) r.push(['r', i, n, grade('r', i, l)]); });
    return [...l.p.map((id, at) => ['p', id, l.pg[at] || 1, grade('p', id, l)]), ...r.sort((a, b) => b[3] - a[3] || a[1] - b[1])];
  }
  const LISTS = { w: GUNS, p: PASSIVES, r: ITEMS };
  const sign = ([kind, id, n, g], cls = '') => h('span', { tip: { name: LISTS[kind][id].name, grade: g, text: textFor(kind, id, n), bad: kind === 'r' ? badFor(id, n) : '' },  class: `sign g${g} ${cls}`, style: { '--rc': RARITY[g].css } }, icon(LISTS[kind][id].key), n > 1 && h('b', {}, String(n)), h('span', { class: 'sr' }, LISTS[kind][id].name));
  const mateLine = p => h('li', {}, seal(p.slot), h('span', { class: 'nm' }, p.name || LIVERY[p.slot].name), h('span', { class: 'has' }, `${(CLASSES[p.load.cls] || CLASSES[0]).name}, ${(GUNS[p.load.w] || GUNS[0]).name}`), h('span', { class: 'signs' }, goods(p.load).map(g => sign(g))));
  const entry = (kind, id, n, g) => { const q = LISTS[kind][id]; return h('li', { class: 'entry' }, sign([kind, id, n, g]), h('span', {}, h('b', {}, q.name), h('small', {}, ' ' + RARITY[g].name), h('span', { class: 'what' }, textFor(kind, id, n), kind === 'r' && badFor(id, n) && h('em', {}, ' ' + badFor(id, n))))); };
  function carried(load, crew) {
    if (!load || !CLASSES[load.cls]) return null;
    const own = goods(load);
    return h('div', { class: 'carried' }, h('p', {}, h('b', {}, CLASSES[load.cls].name), ' with the ', h('b', {}, GUNS[load.w | 0].name)),
      own.length || load.wg > 1 ? h('ul', {}, load.wg > 1 && entry('w', load.w, load.wg, grade('w', load.w, full(load))), own.map(([k, id, n, g]) => entry(k, id, n, g))) : h('p', { class: 'dim' }, 'Nothing found yet.'),
      crew && crew.length > 0 && h('ul', { class: 'mates' }, crew.map(mateLine)));
  }

  const B = belowParts({ h, btn, plate, paper, rule, lanterns, tally, carried, span, call });

  // ---------- screens opened from other screens ----------
  const PAD_WORDS = { fire: ['Fire', ''], mine: ['Lay a mine', ''], skill: ['Ability', 'each tank has its own'], zoom: ['Zoom', 'closer, closest, whole arena'], map: ['Map', 'in the Deep Raid'], pause: ['Pause', ''] };
  let listen = null;                                   // while a pad button is being chosen: gets it, and the menus stay deaf to the pad
  const subs = {
    /** Which button of the pad does what. */
    controller() {
      const says = h('p', { class: 'picksays', role: 'status' }), rows = {}, save = () => { store.set('settings', settings); call('settings', { ...settings }); };
      let on = '';
      const draw = () => {
        const m = cleanPadMap(settings.pad);
        for (const a of PAD_ACTIONS) { const b = rows[a]; b.classList.toggle('waits', on === a); b.replaceChildren(...(on === a ? ['Press a button'] : m[a].map(i => h('kbd', {}, padName(i))))); b.setAttribute('aria-label', `${PAD_WORDS[a][0]}: ${on === a ? 'press a button' : m[a].map(padName).join(' or ')}`); }
        says.textContent = on ? `Press the button for: ${PAD_WORDS[on][0]}. Esc cancels.` : readPad() ? 'Choose an action, then press the button you want for it.' : 'No controller found. Plug one in and press a button on it.';
      };
      const stop = () => { on = ''; listen = null; draw(); };
      const ask = a => { if (on === a) return stop(); if (!readPad()) { snd('back'); return draw(); } on = a; snd('move'); listen = i => { settings.pad = bindPad(settings.pad, a, i); save(); snd('ok'); stop(); }; draw(); };
      for (const a of PAD_ACTIONS) rows[a] = h('button', { type: 'button', class: 'bind', onclick: () => ask(a) });
      const esc = e => { if (on && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stop(); } }, seen = setInterval(() => { if (!on) draw(); }, 1000);
      addEventListener('keydown', esc, true); draw();
      return { el: plate('controller', 'Controller', () => openSub('settings'), h('div', { class: 'scroll' }, says, h('div', { class: 'binds' }, PAD_ACTIONS.map(a => h('div', { class: 'set' }, h('span', {}, PAD_WORDS[a][0], PAD_WORDS[a][1] && h('small', {}, PAD_WORDS[a][1])), rows[a]))),
        toggle('Swap the sticks', 'Aim with the left one, drive with the right one.', () => !!settings.padSwap, v => { settings.padSwap = v; save(); }), btn('Back to the usual buttons', () => { delete settings.pad; settings.padSwap = false; save(); openSub('controller'); }, 'line', 'back'))),
        focus: '.bind', dispose() { listen = null; clearInterval(seen); removeEventListener('keydown', esc, true); } };
    },
    howto() {
      const body = h('div', { class: 'howto-keys' }), tabs = {};
      const k = (...a) => h('span', { class: 'keys' }, a.map(x => h('kbd', {}, x)));
      const SETS = {
        keys: ['Keyboard', [['Drive', k('W', 'A', 'S', 'D'), 'or the arrow keys'], ['Aim', k('Mouse'), 'the turret follows the pointer'], ['Fire', k('Left click'), 'hold to keep firing'], ['Lay a mine', k('Right click'), 'or Space, or E'], ['Ability', k('Q'), 'or Shift; each tank has its own'], ['Zoom', k('Mouse wheel'), 'closer in, your hull stays in the middle'], ['Map', k('M'), 'or Tab, in the Deep Raid'], ['Pause', k('Esc'), 'or P']]],
        pad: ['Gamepad', [['Drive', k(settings.padSwap ? 'Right stick' : 'Left stick'), 'or the D-pad'], ['Aim', k(settings.padSwap ? 'Left stick' : 'Right stick'), 'the turret holds where you leave it'], ...PAD_ACTIONS.map(a => { const [one, ...more] = cleanPadMap(settings.pad)[a].map(padName); return [PAD_WORDS[a][0], k(one), [...more.map(n => 'or ' + n), PAD_WORDS[a][1]].filter(Boolean).join(', ')]; })]],
        touch: ['Touch', [['Drive', k('Left thumb'), 'drag anywhere on the left half'], ['Aim', k('Right thumb'), 'drag on the right half; a short drag only turns the turret'], ['Fire', k('Push to the rim'), 'keeps firing while held there; a quick tap fires once'], ['Lay a mine', k('Mine'), 'above the right stick'], ['Ability', k('Round button'), 'beside it; the ring shows when it is ready'], ['Map', k('Small map'), 'tap it, in the Deep Raid'], ['Pause', k('Pause'), 'top right']]],
      };
      const pick = d => {
        for (const t in tabs) tabs[t].setAttribute('aria-pressed', t === d);
        body.replaceChildren(...SETS[d][1].map(([a, b, c]) => h('div', { class: 'keyrow' }, h('strong', {}, a), h('div', {}, b, c && h('span', { class: 'also' }, c)))));
      };
      const row = h('div', { class: 'tabs' }, Object.keys(SETS).map(d => tabs[d] = h('button', { type: 'button', class: 'tab', onclick: () => { snd('move'); pick(d); } }, SETS[d][0])));
      pick(currentDevice());
      return { el: plate('howto', 'How to play', closeSub, h('div', { class: 'scroll cols' },
        h('div', {}, row, body),
        h('ul', { class: 'laws' },
          h('li', {}, h('strong', {}, 'Angle decides.'), ' A shell that strikes a plate square goes through. At a flat angle it glances off. Turn your hull a little towards the gun.'),
          h('li', {}, h('strong', {}, 'Aim for the weak spots.'), ' The front is thickest. Sides, rear and running gear are thin. A hit there finds crew, engine or ammunition.'),
          h('li', {}, h('strong', {}, 'The turret needs time.'), ' The cross is where you aim. The second marker is where the barrel points now.'),
          h('li', {}, h('strong', {}, 'Walls turn shells.'), ' Yours bounce once. Use it to reach around corners. Your own returning shell can hit you.'),
          h('li', {}, h('strong', {}, 'Shells stop shells.'), ' Shoot an incoming one and both are gone.'),
          h('li', {}, h('strong', {}, 'Mines clear crates.'), ' They go off when shot, when approached, and by themselves after a while. A strapped crate has something in it.'),
          h('li', {}, h('strong', {}, 'You are resupplied on the way.'), ' Every second mission won gives you an item. Now and then you may change guns or fit a passive arm, which works by itself.'),
          h('li', {}, h('strong', {}, 'Some equipment works better together.'), ' Certain pairs give an extra effect. Those you find are kept in the record.'),
          h('li', {}, h('strong', {}, 'Tanks are shared.'), ' The whole crew draws on the same reserve, and loses one only when all of you are knocked out. A new one arrives every five missions.'),
          h('li', {}, h('strong', {}, 'The Deep Raid'), ' leads through five enemy sectors. After every fight you choose one of three finds. Drive through an open gate to leave an area. Stand still on a thing to take it. Any blast opens a cracked wall. Freight lifts run once their area is clear: stand still on one to ride to another.')))), focus: '.back' };
    },
    settings() {
      const changed = () => { store.set('settings', settings); call('settings', { ...settings }); };
      const slider = (key, label) => {
        const out = h('output', {}, Math.round(settings[key] * 100));
        const inp = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': label, oninput: () => { settings[key] = inp.value / 100; out.textContent = inp.value; inp.style.setProperty('--v', inp.value + '%'); changed(); }, onchange: () => snd('move') });
        inp.value = Math.round(settings[key] * 100); inp.style.setProperty('--v', inp.value + '%');
        return h('label', { class: 'set' }, h('span', {}, label), inp, out);
      };
      const flag = (key, label, hint) => toggle(label, hint, () => settings[key], v => { settings[key] = v; changed(); });
      let canFull = false; try { canFull = !!document.fullscreenEnabled; } catch { /* frame says no */ }
      return { el: plate('settings', 'Settings', closeSub, h('div', { class: 'scroll cols' },
        h('div', {}, slider('master', 'Volume'), slider('music', 'Music'), slider('sfx', 'Effects'), h('p', { class: 'dim' }, 'The voices of the tank crews are computer-made.'), h('h3', { class: 'alone' }, 'When you play alone'),
          choices('Difficulty', LEVEL, () => levelNow(settings.level)[0], v => { settings.level = v; changed(); }),
          flag('allFire', 'Full friendly fire', 'Enemy shots also hurt other enemies.')),
        h('div', {},
          toggle('Rich lighting', 'Turn off if the game stutters.', () => settings.quality === 'high', v => { settings.quality = v ? 'high' : 'low'; changed(); }),
          choices('Textures', [[0, 'Low', 'For weak graphics chips. Loads fastest.'], [1, 'Medium', 'Sharp with the whole map in view.'], [2, 'High', 'Sharp when you zoom in. Needs about half a gigabyte of graphics memory.']], () => settings.textures, v => { settings.textures = v; changed(); }),
          flag('shake', 'Screen shake', 'Blasts jolt the view.'),
          flag('gore', 'Blood', 'Off leaves only smoke and sparks.'),
          flag('aimLine', 'Aim line', 'Shows where your shell will travel.'),
          flag('hitcam', 'Hit view', 'Shows what a shell did inside the tank it struck.'),
          h('div', { class: 'set' }, h('span', {}, 'Controller', h('small', {}, 'Choose what every button does.')), h('button', { type: 'button', class: 'bind', onclick: () => openSub('controller') }, 'Change')),
          canFull && toggle('Fullscreen', 'Esc also leaves it.', () => !!document.fullscreenElement, v => {
            try { const p = v ? document.documentElement.requestFullscreen() : document.exitFullscreen(); p && p.then(refreshSub, () => { toast('The browser refused fullscreen.', 'bad'); refreshSub(); }); } catch { toast('The browser refused fullscreen.', 'bad'); }
          })))), focus: '.back' };
    },
    /** Every mission reached so far, a row for each front. */
    missions({ max = 1, value = 1, choose } = {}) {
      const total = MISSIONS ? MISSIONS.length : max;
      const rows = BIOMES.map((b, i) => {
        const ids = Array.from({ length: total }, (_, n) => n + 1).filter(id => MISSIONS ? MISSIONS[id - 1].chapter === i : Math.floor((id - 1) / 10) === i); if (!ids.length) return null;
        const open = ids[0] <= max;
        return h('div', { class: 'descent' + (open ? '' : ' shut') }, h('div', { class: 'dname' }, h('h3', {}, open ? b.name : 'Not reached yet'), h('span', {}, open ? b.army : '')),
          h('div', { class: 'cells' }, ids.map(id => h('button', { type: 'button', class: 'cell' + (id === value ? ' now' : '') + (id === ids.at(-1) ? ' boss' : ''), disabled: id > max, 'aria-label': `Mission ${id}` + (id <= max ? ', ' + missionName(id) : ', not reached'), onfocus: () => tell(id), onpointerenter: () => id <= max && tell(id), onclick: () => { snd('ok'); choose && choose(id); closeSub(); } }, String(id)))));
      });
      const name = h('p', { class: 'cellname', role: 'status' }), tell = id => { name.textContent = `${id}. ${missionName(id)}`; }; tell(value);
      return { el: plate('missions', 'Missions', closeSub, h('div', { class: 'scroll' }, rows), name), focus: '.cell.now' };
    },
    record() {
      const of = (kind, title, pool) => {
        const list = LISTS[kind].map((q, i) => [q, i]).filter(([q]) => !pool || q.pool === pool), own = list.filter(([q]) => found[kind].has(q.key));
        return [h('h3', {}, title, h('small', {}, ` ${own.length} of ${list.length}`)), own.length ? h('ul', { class: 'entries' }, own.map(([q, i]) => entry(kind, i, 1, q.rarity))) : h('p', { class: 'dim' }, 'None yet.')];
      };
      const pairs = PAIRS.filter(q => found.pairs.has(q.key)), left = PAIRS.length - pairs.length, nameOf = key => ([...GUNS, ...PASSIVES, ...ITEMS].find(q => q.key === key) || {}).name;
      return { el: plate('record', 'Record', closeSub, h('div', { class: 'scroll' },
        h('h3', {}, 'Combinations', h('small', {}, ` ${pairs.length} of ${PAIRS.length}`)),
        pairs.length > 0 && h('ul', { class: 'entries' }, pairs.map(q => h('li', { class: 'entry pairline' }, h('span', { class: 'twin' }, icon(q.a), icon(q.b)), h('span', {}, h('b', {}, q.name), h('small', {}, ` ${nameOf(q.a)} and ${nameOf(q.b)}`), h('span', { class: 'what' }, q.text))))),
        left > 0 && h('p', { class: 'dim' }, pairs.length ? `${left} still to be found.` : `None found yet. There are ${left}.`),
        ...of('w', 'Guns'), ...of('p', 'Passive arms'), ...of('r', 'Items', 'all'), ...of('r', 'Items of the Deep Raid', 'deep'))), focus: '.back' };
    },
    /** Recognition manual: army by army, what it drives and how it fights. */
    bestiary() {
      const view = h('div', { class: 'specimen' }), text = h('div', { class: 'spec-text', 'aria-live': 'polite' }), list = h('div', { class: 'foelist' });
      let live = null, turn = 0, cur = null, army = 0, items = [], keys = [];
      const all = Object.keys(FOES), seen = all.filter(k => met.has(k)).length, nameOf = k => modelName(k, BIOMES[army].key);
      const tabs = BIOMES.map((b, i) => h('button', { type: 'button', class: 'tab', onclick: () => { snd('move'); show(i); } }, ARMIES[b.key] || b.name));
      function show(i) {
        army = i; const at = cur; cur = null; keys = all.filter(k => FOES[k].boss ? BIOMES[i].boss === k : !FOES[k].home || FOES[k].home === BIOMES[i].key);
        tabs.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
        items = keys.map(k => h('button', { type: 'button', class: 'foe' + (met.has(k) ? '' : ' unmet'), onclick: () => { snd('move'); pick(k); }, onfocus: () => pick(k) }, foeDot(k), met.has(k) ? nameOf(k) : 'Not identified'));
        list.replaceChildren(h('p', { class: 'dim' }, `${seen} of ${all.length} types identified`), ...items); list.scrollTop = 0;
        pick(keys.includes(at) ? at : keys.find(k => met.has(k)) || 'a');
      }
      async function pick(k) {
        if (cur === k) return; cur = k;
        const f = FOES[k], known = met.has(k), my = ++turn;
        items.forEach((b, i) => b.setAttribute('aria-pressed', keys[i] === k));
        if (live) { try { live.dispose(); } catch { /* already gone */ } live = null; }
        view.className = 'specimen' + (known ? '' : ' unmet'); view.replaceChildren();
        const facts = known ? [
          f.speed === 0 ? 'Fixed' : f.speed < 1.3 ? 'Slow' : f.speed < 2 ? 'Medium speed' : 'Fast',
          f.shells ? (f.bounces ? `shells bounce ${f.bounces === 1 ? 'once' : 'twice'}` : 'shells do not bounce') : 'no gun',
          f.mines && 'lays mines', f.hp && `takes ${f.hp} hits`].filter(Boolean).join(', ') + '.' : '';
        text.replaceChildren(h('h3', {}, known ? nameOf(k) : 'Not identified'), known && nameOf(k) !== f.name ? h('p', { class: 'role' }, f.name) : '', h('p', {}, known ? f.blurb : 'This page is filled in once you have faced it.'), h('p', { class: 'facts' }, facts));
        try {
          const m = await import('./models.js'); if (my !== turn || !view.isConnected) return;
          const c = h('canvas', { width: 480, height: 320 }); view.append(c); live = m.makePreview(k, c, { faction: BIOMES[army].key });
        } catch { if (my === turn) view.replaceChildren(hearse()); }
      }
      setTimeout(() => cur || show(0), 0);
      return { el: plate('bestiary', 'Enemy vehicles', closeSub, h('div', { class: 'tabs', role: 'group', 'aria-label': 'Army' }, tabs), h('div', { class: 'best' }, list, h('div', { class: 'spec' }, view, text))),
        focus: '.back', dispose() { turn++; if (live) try { live.dispose(); } catch { /* already gone */ } } };
    },
    below: () => B.sub(data.title?.below ?? {}, closeSub),
    coop() {
      const name = h('input', { type: 'text', maxLength: 16, autocomplete: 'off', spellcheck: false, placeholder: 'Commander', id: 'gt-name', onchange: saveName });
      name.value = playerName;
      const code = h('input', { type: 'text', maxLength: 300, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'Code or link', id: 'gt-code', class: 'code-in', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); join(); } } });
      const note = h('p', { class: 'note', role: 'status' });
      function saveName() { const n = cleanName(name.value); if (n !== playerName) { playerName = n; store.set('name', n); call('setName', n); } }
      function join() { const c = parseCode(code.value); if (joinB.disabled) return; if (!c) { note.textContent = 'Type the room code first.'; code.focus(); return; } saveName(); snd('join'); call('join', c); }
      const hostB = btn('Host a room', () => { saveName(); call('host'); }, 'wax', 'join'), joinB = btn('Join', join, '', null);
      const update = () => {
        const d = data.title || {}, ok = !!d.coopAvailable;
        hostB.disabled = joinB.disabled = code.disabled = !ok;
        const why = ok ? '' : d.coopNote || (d.coopAvailable === undefined ? 'Checking the connection…' : 'Co-op cannot connect from this page. Solo play still works.');
        const [text, site] = why.split(/(?=https:)/);
        note.replaceChildren(text, site ? h('a', { href: site, target: '_blank', rel: 'noopener' }, site.slice(8)) : '');
      };
      update();
      return { el: plate('coop', 'Co-op', closeSub, h('div', { class: 'scroll' },
        h('p', { class: 'lead' }, `Up to ${MAX_PLAYERS} tanks fight together and share one reserve.`),
        h('label', { class: 'field', htmlFor: 'gt-name' }, 'Your name', name), note,
        h('div', { class: 'two' }, h('div', {}, h('h3', {}, 'Start a room'), h('p', {}, 'You get a link to send to friends.'), hostB),
          h('div', {}, h('h3', {}, 'Join a friend'), h('div', { class: 'joinrow' }, h('label', { class: 'field', htmlFor: 'gt-code' }, 'Room code', code), joinB))))), update, focus: '.back' };
    },
  };
  function parseCode(s) {
    s = String(s).trim();
    const m = s.match(/[?#&](?:room|join|code|r|c)=([\w-]+)/i);
    if (m) return m[1].toUpperCase();
    if (/[/#?]/.test(s)) s = (s.match(/([\w-]+)\/?$/) || [])[1] || '';
    return s.replace(/[^\w-]/g, '').toUpperCase();
  }

  // ---------- main screens ----------
  const data = {};
  /** Ends a run for good, so it asks twice. */
  function giveUp() { let sure = false; const b = btn('Give up this run', () => { if (sure) return call('giveUp'); sure = true; b.textContent = 'Press again to give up'; b.classList.add('wax'); }, '', 'back'); return b; }
  const screens = {
    ...B.screens,
    title(d) {
      const picker = { p: null, chosen: 0 };
      const row = (label, fn, sub) => h('button', { type: 'button', class: 'row', onclick: () => { snd('ok'); fn(); } }, h('span', {}, label), sub);
      const cont = h('div', { class: 'continue' }), menu = h('nav', { class: 'menu', 'aria-label': 'Main menu' });
      const contRow = row('Continue', () => { snd('start'); call('solo', picker.p.value); });
      const coopSub = h('small');
      const newRow = row('New game', () => { snd('start'); call('solo', 1); });
      const belowRow = row('Deep Raid', () => { const b = data.title?.below; if (b?.save || b?.best) openSub('below'); else { snd('start'); call('below', false); } }, h('small', {}, 'Break through five enemy sectors. New layout every run.')); belowRow.classList.add('two-line');
      menu.append(cont, newRow, belowRow, row('Co-op', () => openSub('coop'), coopSub), row('How to play', () => openSub('howto')), row('Enemy vehicles', () => openSub('bestiary')), row('Record', () => openSub('record')), row('Settings', () => openSub('settings')));
      const mark = h('h1', { class: 'wordmark' }, h('span', {}, 'Gravetread'));
      const update = d => {
        if (d.name && !playerName) playerName = cleanName(d.name);
        const max = d.maxMission || 1;
        if (max > 1) { if (!picker.p) { picker.p = missionPicker(max, max); cont.append(contRow, picker.p.el); } else picker.p.setMax(max); }
        cont.hidden = max <= 1;
        coopSub.textContent = d.coopAvailable === false ? 'unavailable here' : '';
        const s = sub && sub.api.update; if (s) s();
      };
      update(d);
      return { el: h('main', { class: 'title' }, h('div', { class: 'masthead' }, mark, h('p', { class: 'strap' }, 'Fifty missions on five fronts. One crew, one tank.')), menu), update, focus: d.maxMission > 1 ? '.continue .row' : '.menu > .row', mounted: fitMark };
    },

    lobby(d) {
      let copied = 0, cur = d, meReady = false;
      const code = h('strong', { class: 'code' });
      const link = h('input', { type: 'text', readOnly: true, class: 'link', 'aria-label': 'Invite link', onfocus: () => link.select(), onclick: () => link.select() });
      const copyB = btn('Copy invite link', copy, 'ink', null), says = h('p', { class: 'says', role: 'status' }, 'Send this to up to three friends.');
      const crew = h('ul', { class: 'crew' }), note = h('p', { class: 'note', role: 'status' });
      const picker = missionPicker(d.maxMission || 1, d.maxMission || 1);
      const start = btn('Start mission', () => call('startCoop', picker.value, !!cur.below), 'wax', 'start');
      const modes = [['Campaign', false], ['Deep Raid', true]].map(([t, b]) => h('button', { type: 'button', class: 'tab', onclick: () => { snd('move'); call('mode', b); } }, t)), modeRow = h('div', { class: 'tabs modes', role: 'group', 'aria-label': 'Mode' }, modes), modeSays = h('p', { class: 'modesays', role: 'status' });
      const friendly = choices('Friendly fire', FF, () => ffNow(cur.ff)[0], v => { cur = { ...cur, ff: v }; call('friendly', v); }), ffSays = h('p', { class: 'ffsays', role: 'status' });
      const level = choices('Difficulty', LEVEL, () => levelNow(cur.level)[0], v => { cur = { ...cur, level: v }; call('level', v); });
      const ready = btn('', () => { meReady = !meReady; drawReady(); call('ready', meReady); }, 'wax', 'ok');
      const drawReady = () => { ready.textContent = meReady ? 'Ready. Press to cancel' : 'I am ready'; ready.setAttribute('aria-pressed', meReady); };
      async function copy() {
        let ok = false;
        try { await navigator.clipboard.writeText(link.value); ok = true; } catch {
          try { link.focus(); link.select(); ok = document.execCommand('copy'); } catch { ok = false; }
        }
        clearTimeout(copied);
        if (ok) { snd('ok'); copyB.textContent = 'Copied'; copyB.focus({ preventScroll: true }); copied = setTimeout(() => { copyB.textContent = 'Copy invite link'; }, 1800); }
        else { link.focus(); link.select(); says.textContent = 'The browser blocked copying. The link is selected: copy it by hand.'; }
        call('copyInvite', ok);
      }
      const foot = h('div', { class: 'foot' });
      const hulls = CLASSES.map((c, i) => h('button', { type: 'button', class: 'hull', onclick: () => { snd('move'); call('pickClass', i); } }, plan[i](), h('span', {}, c.name)));
      const hullSays = h('p', { class: 'hullsays', role: 'status' }); let hull = -1;
      let mode = null, crewKey = '';
      const pings = {};
      const update = d => {
        cur = d;
        if (code.textContent !== d.code) code.textContent = d.code || '';
        if (link.value !== (d.link || '')) link.value = d.link || '';
        link.hidden = copyB.hidden = !d.link;
        if (!d.link) says.textContent = 'Friends enter this code under Co-op.';
        const ps = d.players || [], key = JSON.stringify(ps.map(p => [p.slot, p.name, !!p.ready, !!p.me, p.pick && p.pick[0]]));
        if (key !== crewKey) {
          crewKey = key; const bits = [];
          for (let s = 0; s < MAX_PLAYERS; s++) {
            const p = ps.find(p => p.slot === s);
            if (!p) { bits.push(h('li', { class: 'vacant' }, seal(s, true), h('span', { class: 'nm' }, 'Empty place'))); continue; }
            pings[s] = h('span', { class: 'ping' });
            bits.push(h('li', {}, seal(s), h('span', { class: 'nm' }, p.name || LIVERY[s].name, p.me && h('em', {}, ' you'), h('small', {}, (CLASSES[p.pick ? p.pick[0] : 0] || CLASSES[0]).name + ', ' + (CREWS[p.pick ? p.pick[0] : 0] || CREWS[0]).skill)), pings[s], h('span', { class: 'st' + (p.ready || s === 0 ? ' yes' : '') }, s === 0 ? 'Host' : p.ready ? 'Ready' : 'Not ready')));
          }
          crew.replaceChildren(...bits);
        }
        for (const p of ps) if (pings[p.slot]) { const t = p.ping > 0 && !p.me ? Math.round(p.ping) + ' ms' : ''; if (pings[p.slot].textContent !== t) pings[p.slot].textContent = t; }
        const me = ps.find(p => p.me); if (me && !d.isHost && !!me.ready !== meReady) { meReady = !!me.ready; }
        if (hull !== (d.cls | 0)) { hull = d.cls | 0; hulls.forEach((b, i) => b.setAttribute('aria-pressed', i === hull)); hullSays.replaceChildren(h('b', {}, CREWS[hull].crew + '. '), hullFacts(hull).join(', ') + '. ', h('b', {}, CREWS[hull].skill + ': '), CREWS[hull].text); }
        drawReady(); picker.setMax(d.maxMission || 1);
        const guests = ps.filter(p => p.slot !== 0), waiting = guests.filter(p => !p.ready).length;
        modes.forEach((b, i) => b.setAttribute('aria-pressed', !!i === !!d.below)); picker.el.hidden = !!d.below;
        const way = d.below ? 'Deep Raid: search five enemy sectors for equipment and break through.' : d.isHost ? '' : 'Campaign: fifty missions, one after the other.'; if (modeSays.textContent !== way) modeSays.textContent = way; modeSays.hidden = !way; const go = d.below ? 'Start raid' : 'Start mission'; if (start.textContent !== go) start.textContent = go;
        friendly.redraw(); level.redraw(); const fire = `Difficulty: ${levelNow(d.level)[1]}. Friendly fire: ${ffNow(d.ff)[1].toLowerCase()}. ${ffNow(d.ff)[2]}`; if (ffSays.textContent !== fire) ffSays.textContent = fire;
        const line = d.note || (d.isHost ? (!guests.length ? 'Nobody else is here yet. You can start alone.' : waiting ? `${waiting} not ready yet. You can start anyway.` : 'All ready.') : d.below ? 'The host starts the run.' : 'The host picks the mission and starts.');
        if (note.textContent !== line) note.textContent = line;
        if (mode !== !!d.isHost) { mode = !!d.isHost; friendly.hidden = level.hidden = !mode; ffSays.hidden = mode; foot.replaceChildren(...(mode ? [modeRow, picker.el, modeSays, start] : [modeSays, ready])); }
      };
      update(d);
      return { el: plate('lobby', 'Room', () => { call('leave'); }, h('div', { class: 'lob' },
        h('div', { class: 'slipside' }, paper('slip', h('p', {}, 'Room code'), code, link, copyB, says, h('claude-share', {})), level, friendly, ffSays),
        h('div', { class: 'berths' }, crew, h('div', { class: 'hulls', role: 'group', 'aria-label': 'Your tank' }, hulls), hullSays, note, foot))), update, focus: d.isHost ? '.slip .btn' : '.foot .btn', dispose: () => clearTimeout(copied) };
    },

    card(d) {
      const m = d.mission, foes = (d.foes || []).filter(f => FOES[f.k]), fresh = (d.newFoes || []).filter(k => FOES[k]);
      for (const f of foes) meet(f.k); fresh.forEach(meet); const nameIn = k => modelName(k, BIOMES[m && m.chapter]?.key);
      const ch = d.chapter && typeof d.chapter === 'object' ? d.chapter.name : '';
      if (d.biome && d.chapter && d.chapter.army) {   // a new front: its name first, the mission's card right after
        const b = d.chapter, wrap = h('div', { class: 'descend' }, h('div', { class: 'newland' }, h('p', {}, 'Next front'), h('h2', {}, b.name), rule(), h('p', { class: 'army' }, b.army), h('p', { class: 'intro' }, b.sub + '.')));
        const card = screens.card({ ...d, biome: 0 }).el, t = setTimeout(() => wrap.replaceChildren(card), d.biome * 1000);
        return { el: wrap, dispose: () => clearTimeout(t) };
      }
      return { el: paper('card', ch && h('p', { class: 'over' }, ch), h('h2', {}, missionName(m) || 'Mission ' + missionId(m)),
        h('p', { class: 'num' }, 'Mission ' + missionId(m)), m && m.intro && h('p', { class: 'intro' }, m.intro), rule(),
        h('ul', { class: 'foes' }, foes.map(f => h('li', {}, foeDot(f.k), nameIn(f.k), f.n > 1 && h('b', {}, '×' + f.n)))),
        fresh.slice(0, 2).map(k => h('p', { class: 'fresh' }, h('strong', {}, 'New: ' + nameIn(k) + '. '), FOES[k].blurb)),
        h('div', { class: 'lives' }, lanterns(d.lives | 0), h('span', {}, d.lives === 1 ? 'Last tank' : `${d.lives | 0} tanks left`))) };
    },
    /** Tanks before a run: four side by side. A touch shows one in full first, a second one takes it. */
    crewPick(d) {
      const live = []; let at = -1;
      const detail = h('div', { class: 'crewmore', 'aria-hidden': 'true' }), go = btn('', () => take(at), 'wax', null);
      const take = i => { snd('start'); call('pick', i); };
      const cards = CLASSES.map((c, i) => {
        const q = CREWS[i], [name, trade] = q.crew.split(', '); let tapped = false;
        return h('button', { type: 'button', class: 'crewcard' + (i === d.cls ? ' last' : ''), style: { '--hue': HUES[i] },
          onpointerdown: e => { tapped = e.pointerType === 'touch' && at !== i; }, onfocus: () => mark(i), onpointerenter: e => { if (e.pointerType === 'mouse') mark(i); },
          onclick: () => { if (tapped) { tapped = false; mark(i); snd('move'); } else take(i); } },
          h('span', { class: 'pkey', 'aria-hidden': 'true' }, String(i + 1)), h('span', { class: 'hullpic' }, plan[i]()), h('strong', {}, c.name),
          h('span', { class: 'who' }, h('b', {}, name), ', ' + trade), h('q', {}, q.says), bars(i), ...abilityLines(i));
      });
      function mark(i) {
        if (i === at) return; at = i;
        cards.forEach((c, n) => c.classList.toggle('at', n === i)); go.textContent = 'Take the ' + CLASSES[i].name;
        detail.replaceChildren(h('q', {}, CREWS[i].says), ...abilityLines(i));
      }
      mark(CLASSES[d.cls] ? d.cls : 0);
      const key = e => { const n = +e.key - 1; if (!sub && cards[n] && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); take(n); } };
      addEventListener('keydown', key);
      return { id: 'class0', el: h('section', { class: 'picks crews', 'aria-label': 'Choose your tank' },
        h('header', {}, h('h2', {}, 'Choose your tank'), h('button', { type: 'button', class: 'back', 'data-back': '', onclick: () => { snd('back'); call('unpick'); } }, 'Back'), go), h('div', { class: 'crewcards' }, cards), h('div', { class: 'rules' }, choices('Difficulty', LEVEL, () => levelNow(settings.level)[0], v => { settings.level = v; store.set('settings', settings); call('settings', { ...settings }); }), toggle('Full friendly fire', ALL_FIRE, () => settings.allFire, v => { settings.allFire = v; store.set('settings', settings); call('settings', { ...settings }); })), detail),
        focus: '.crewcard.last', dispose() { removeEventListener('keydown', key); live.forEach(p => { try { p.dispose(); } catch { /* already gone */ } }); },
        async mounted() {
          try {
            const m = await import('./models.js');
            cards.forEach((c, i) => { const box = c.querySelector('.hullpic'); if (!box.isConnected) return; const cv = h('canvas', { width: 280, height: 150 }); live.push(m.makePreview('p', cv, { livery: 0, cls: i })); box.replaceChildren(cv); });
          } catch { /* the engravings stay */ }
        } };
    },
    /** Guns, passive arms and items between missions. Same id: only the clock and the picks change. With every arm's place taken, a new one asks which goes. */
    pick(d) {
      if (d.kind === 'class') return screens.crewPick(d);
      const K = KINDS[d.kind], load = d.load || { cls: 0, w: 0, p: [], pg: [], r: [] }, ids = d.offers || [];
      const clock = h('span', { class: 'clock' }), says = h('p', { class: 'picksays', role: 'status' }), title = h('h2', {}, K.title), board = h('div', { class: 'pcards' });
      const mates = h('ul', { class: 'mates' }), keep = d.full && btn('Keep what I have', () => call('pick', 3), 'keep');
      const born = performance.now(), ready = () => cur.picked == null && performance.now() - born >= 350;    // a last shot fired must not take a card
      let cur = d, swapping = -1, matesKey = '';
      const cards = ids.map((id, n) => {
        const q = K.list[id], g = nextGrade(K.kind, id, load), have = K.kind === 'w' && load.w === id, swap = K.kind === 'p' && d.full && !load.p.includes(id);
        return frame(g, { onclick: () => { if (!ready()) return; if (swap) { snd('move'); swapFor(n); } else { snd('ok'); call('pick', n); } } }, String(n + 1), K.one, q, textFor(K.kind, id, copiesOf(K.kind, id, load), true), K.kind === 'r' && badFor(id, copiesOf('r', id, load) + 1),
          have && h('em', {}, load.wg >= MAX_COPIES ? 'Fitted now, at its highest grade' : 'Fitted now. This raises its grade'), q.team && h('em', {}, 'For the whole crew'), factsOf(K.kind, id, load, g));
      });
      const back = h('button', { type: 'button', class: 'back', 'data-back': '', hidden: true, onclick: () => { snd('back'); swapFor(-1); } }, 'Back');
      let shown = cards;
      function swapFor(n) {
        swapping = n; back.hidden = n < 0; title.textContent = n < 0 ? K.title : 'Which one do you remove?';
        shown = n < 0 ? cards : load.p.map((id, at) => frame(gradeNow('p', id, load), { onclick: () => { if (!ready()) return; snd('ok'); swapFor(-1); call('pick', n, at); } }, String(at + 1), 'On your hull', PASSIVES[id], textFor('p', id, copiesOf('p', id, load)), '', h('em', {}, `Replaced by ${PASSIVES[ids[n]].name}`)));
        board.replaceChildren(...shown); board.dataset.n = shown.length; says2(); (shown[0] || back).focus({ preventScroll: true });
      }
      board.append(...cards); board.dataset.n = cards.length;
      const key = e => { const n = +e.key - 1; if (!sub && shown[n] && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); shown[n].click(); } };
      addEventListener('keydown', key);
      function says2() {
        const done = cur.picked != null, w = cur.waiting || [];
        const line = !cards.length ? 'The others are choosing.' : done ? (w.length ? 'Waiting for ' + w.join(', ') + '.' : 'Moving out.')
          : swapping >= 0 ? 'You will not get it back.' : cur.left == null ? K.says : K.late(d.full);
        if (says.textContent !== line) says.textContent = line;
      }
      const update = d => {
        cur = d; const done = d.picked != null; if (done && swapping >= 0) swapFor(-1);
        cards.forEach((c, n) => { if (c.classList.contains('taken') !== (d.picked === n)) c.classList.toggle('taken', d.picked === n); if (c.classList.contains('passed') !== (done && d.picked !== n)) c.classList.toggle('passed', done && d.picked !== n); });
        if (keep) keep.disabled = done;
        const t = d.left == null ? '' : d.left + ' s'; if (clock.textContent !== t) clock.textContent = t;
        const mk = JSON.stringify((d.crew || []).map(p => [p.slot, p.name, p.load])); if (mk !== matesKey) { matesKey = mk; mates.replaceChildren(...(d.crew || []).map(mateLine)); mates.hidden = !(d.crew || []).length; }
        says2();
      };
      update(d);
      return { id: d.kind + (d.id || 0), el: h('section', { class: 'picks', 'aria-label': K.title }, h('header', {}, title, clock, back), board, h('div', { class: 'pfoot' }, keep, says, mates)),
        update, focus: '.pcard', dispose() { removeEventListener('keydown', key); }, mounted() { if (ids.length) snd(RARITY[Math.max(...ids.map(id => nextGrade(K.kind, id, load)))].name.toLowerCase()); } };
    },
    hud() { return {}; },
    pause(d) {
      return { el: plate('pause', 'Paused', null,
        d.coop && h('p', { class: 'note' }, `The others are still fighting. Your tank stands still. Difficulty: ${levelNow(d.level)[1].toLowerCase()}. Friendly fire is ${ffNow(d.ff)[1].toLowerCase()}.`), !d.coop && h('p', { class: 'note' }, `Difficulty: ${levelNow(d.level)[1].toLowerCase()}.`), !d.coop && d.ff === 'full' && h('p', { class: 'note' }, 'Full friendly fire is on: enemy shots hurt enemies too.'), carried(d.load, d.crew),
        h('div', { class: 'stack' }, h('button', { type: 'button', class: 'btn wax', 'data-back': '', onclick: () => { snd('back'); call('resume'); } }, 'Resume'),
          d.below ? btn('Map', () => call('map')) : !d.coop && btn('Restart mission', () => call('restart')), btn('How to play', () => openSub('howto')), btn('Settings', () => openSub('settings')), d.giveUp && giveUp(), btn(d.coop ? 'Leave the room' : d.below ? 'Save and quit' : 'Quit to title', () => call('quit'), '', 'back'))), focus: '.btn' };
    },
    result(d) {
      const n = d.lives | 0;
      return { el: paper('result ' + (d.win ? 'won' : 'lost'), h('h2', {}, d.win ? 'Area secured' : 'Tank knocked out'),
        h('p', { class: 'intro' }, d.win ? `Mission ${missionId(d.mission)} cleared.` : `Mission ${missionId(d.mission)} starts again. What you destroyed stays destroyed.`), rule(), tally(d.kills),
        h('div', { class: 'lives' }, lanterns(n), h('span', {}, n === 1 ? 'Last tank' : `${n} tanks left`))) };
    },
    gameover(d) {
      const can = d.canRestart !== false;
      return { el: paper('end lost', h('h2', {}, 'No tanks left'), h('p', { class: 'intro' }, `The advance ended at mission ${missionId(d.reached)}.`, d.best ? ` Furthest so far: ${missionId(d.best)}.` : ''), rule(), tally(d.kills),
        !can && h('p', { class: 'small' }, 'The host can start another attempt.'),
        h('div', { class: 'acts' }, can && btn('Try again', () => call('restart'), 'ink', 'start'), btn('Back to title', () => call('quit'), 'line', 'back'))), focus: '.btn' };
    },
    victory(d) {
      return { el: paper('end won', h('h2', {}, 'Campaign complete'), h('p', { class: 'intro' }, 'All fifty missions are done. The crews can go home.'), rule(), tally(d.kills),
        d.time != null && h('p', { class: 'num' }, 'Time in action: ' + span(d.time)), h('div', { class: 'acts' }, btn('Back to title', () => call('quit'), 'ink'))), focus: '.btn' };
    },
    connecting(d) {
      const p = h('p', { role: 'status' }, d.text || 'Connecting…');
      return { el: h('section', { class: 'plate wait' }, hearse('rolling'), p, h('button', { type: 'button', class: 'btn', 'data-back': '', onclick: () => { snd('back'); abandon('connecting'); } }, 'Cancel')), update: d => { p.textContent = d.text || 'Connecting…'; }, focus: '.btn' };
    },
    error(d) {
      return { el: h('section', { class: 'plate wait', role: 'alertdialog', 'aria-label': d.title || 'Something went wrong' }, h('h2', {}, d.title || 'Something went wrong'), h('p', {}, d.text || ''), h('button', { type: 'button', class: 'btn wax', 'data-back': '', onclick: () => { snd('back'); abandon('error'); } }, 'Back to title')), focus: '.btn' };
    },
  };
  // Leaves whatever was going on; if main.js has not moved us on by itself, fall back to the title.
  function abandon(from) { call('leave'); if (current && current.name === from) show('title', data.title || {}); }

  // ---------- showing and leaving ----------
  let current = null, sub = null;
  const HUD_UNDER = { hud: 1, pause: 1, result: 1, map: 1 };
  function mount(api, cls) {
    const wrap = h('div', { class: 'screen ' + cls }, api.el); stage.append(wrap); return wrap;
  }
  function focusFirst(api) {
    if (!api || !api.el) return;
    const t = api.focus && api.el.querySelector(api.focus); if (t) t.focus({ preventScroll: true });
  }
  function dropSub() { if (!sub) return; sub.api.dispose && sub.api.dispose(); sub.wrap.remove(); sub = null; if (current && current.wrap) current.wrap.hidden = false; }
  function openSub(name, arg) {
    dropSub(); const from = document.activeElement, api = subs[name](arg);
    sub = { name, api, from, wrap: mount(api, 'on-' + name) }; if (current && current.wrap) current.wrap.hidden = true;
    focusFirst(api);
  }
  function refreshSub() { if (sub && sub.name === 'settings') { const f = sub.from; openSub('settings'); sub.from = f; } }
  function closeSub() { const f = sub && sub.from; dropSub(); if (f && f.isConnected) f.focus({ preventScroll: true }); else focusFirst(current && current.api); }

  function show(name, d = {}) {
    if (!screens[name]) return;
    data[name] = d;
    if (current && current.name === name && current.api.update && (name !== 'pick' || current.api.id === d.kind + (d.id || 0))) { current.api.update(d); return; }
    dropSub();
    if (current) { current.api.dispose && current.api.dispose(); if (current.wrap) current.wrap.remove(); }
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    const api = screens[name](d);
    current = { name, api, wrap: api.el ? mount(api, 'on-' + name) : null };
    root.dataset.screen = name;
    hudEl.hidden = !HUD_UNDER[name];
    if (name !== 'hud') banner();
    padPrev = null;
    focusFirst(api); api.mounted && api.mounted();
    if (name === 'hud' && !turned && currentDevice() === 'touch' && innerHeight > innerWidth) { turned = true; toast('Turn the phone for a larger arena.'); }
  }
  let turned = false;

  // The wordmark is set to a width, not a size, so it holds whichever font arrives.
  function fitMark() {
    const el = stage.querySelector('.wordmark'); if (!el) return;
    const span = el.firstChild, box = el.parentNode.clientWidth; if (!box) return;
    el.style.fontSize = '100px'; const w = span.getBoundingClientRect().width; if (!w) return;
    const tall = innerHeight < 480 ? innerHeight * 0.34 : innerHeight * 0.27;
    el.style.fontSize = Math.min(100 * box / w, tall, 210).toFixed(1) + 'px';
  }
  addEventListener('resize', fitMark);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fitMark); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', fitMark); }

  // ---------- keyboard and gamepad through menus ----------
  const scope = () => sub ? sub.wrap : current && current.wrap;
  const focusables = () => { const s = scope(); return s ? [...s.querySelectorAll('button,input')].filter(e => !e.disabled && e.offsetParent) : []; };
  function nav(dx, dy) {
    const all = focusables(); if (!all.length) return;
    const at = document.activeElement;
    if (!all.includes(at)) { (scope().querySelector((sub ? sub.api : current.api).focus || 'button') || all[0]).focus(); snd('move'); return; }
    if (dx && at.type === 'range') { at.value = +at.value + dx * 5; at.dispatchEvent(new Event('input')); snd('move'); return; }
    const a = at.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2;
    let best = null, bd = Infinity;
    for (const e of all) {
      if (e === at) continue; const b = e.getBoundingClientRect();
      const along = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : (dy > 0 ? b.top - a.bottom : a.top - b.bottom);
      if (along < -6) continue;
      // distance across the direction of travel, zero where the two overlap
      const across = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
      if (dx && across > 0) continue;
      const centre = dx ? Math.abs((b.top + b.bottom) / 2 - ay) : Math.abs((b.left + b.right) / 2 - ax);
      const s = Math.max(0, along) + across * 3 + centre * 0.05; if (s < bd) { bd = s; best = e; }
    }
    if (!best && dy) { // nothing further that way: scroll the page of text before wrapping round
      const sc = scope().querySelector('.scroll,.paper'); if (sc) { const y0 = sc.scrollTop; sc.scrollBy(0, dy * 70); if (sc.scrollTop !== y0) return; }
      const i = all.indexOf(at); best = all[(i + (dy > 0 ? 1 : -1) + all.length) % all.length]; }
    if (best) { best.focus(); snd('move'); }
  }
  function goBack() { const s = scope(), b = s && s.querySelector('[data-back]'); if (b) { b.click(); return true; } return false; }
  addEventListener('keydown', e => {
    if (e.defaultPrevented || !current || current.name === 'hud' || e.ctrlKey || e.metaKey || e.altKey) return;
    const text = document.activeElement && document.activeElement.type === 'text';
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (dir && !(text && dir[0])) { e.preventDefault(); nav(...dir); }
    else if (e.key === 'Escape' && !e.repeat || current.name === 'pause' && !sub && e.code === 'KeyP' || current.name === 'map' && !e.repeat && (e.code === 'KeyM' || e.code === 'Tab')) { if (goBack()) e.preventDefault(); }
  });
  stage.addEventListener('pointerover', e => { // pointer and keys share one highlight in the main menu
    const b = e.pointerType === 'mouse' && e.target.closest && e.target.closest('.row'); if (b && b !== document.activeElement) { b.focus({ preventScroll: true }); snd('move'); }
  });
  let padPrev = null, padNext = 0;
  setInterval(() => {
    if (!current || current.name === 'hud' || document.hidden) return;
    const p = readPad(); if (!p) return;
    if (listen) { const held = p.buttons.map(q => q.pressed || q.value > 0.4); if (!listen.was) listen.was = held; const i = held.findIndex((q, n) => q && !listen.was[n]); listen.was = held; padPrev = null; if (i >= 0) listen(i); return; }
    const x = p.axes[0] || 0, y = p.axes[1] || 0, b = i => !!(p.buttons[i] && p.buttons[i].pressed);
    const dx = b(15) || x > 0.6 ? 1 : b(14) || x < -0.6 ? -1 : 0, dy = b(13) || y > 0.6 ? 1 : b(12) || y < -0.6 ? -1 : 0;
    const now = { a: b(0), b: b(1), s: b(9), m: b(8), d: dx || dy }, was = padPrev; padPrev = now;
    if (!was) return; // whatever was held when this screen opened does not count
    const t = performance.now();
    if (now.d && (!was.d || t > padNext)) { padNext = t + (was.d ? 130 : 380); dy ? nav(0, dy) : nav(dx, 0); }
    if (now.a && !was.a) { const f = document.activeElement; if (f && scope() && scope().contains(f)) f.click(); else nav(0, 1); }
    else if (now.b && !was.b) goBack();
    else if (now.s && !was.s && current.name === 'pause' && !sub || now.m && !was.m && current.name === 'map') goBack();
  }, 33);

  // ---------- HUD ----------
  const H = {
    mission: h('div', { class: 'h-mission' }), lives: h('div', { class: 'h-lives' }), foes: h('div', { class: 'h-foes' }),
    shells: h('div', { class: 'h-pips', role: 'img' }), mines: h('div', { class: 'h-pips', role: 'img' }), armor: h('div', { class: 'h-pips', role: 'img' }), mates: h('ul', { class: 'h-mates' }),
    skill: h('div', { class: 'h-skill', role: 'img' }), arms: h('div', { class: 'h-arms' }), items: h('div', { class: 'h-items' }),
    ping: h('div', { class: 'h-ping' }), boss: h('div', { class: 'h-boss', hidden: true }, h('span'), h('div', { class: 'bar' }, h('i'))), out: h('div', { class: 'h-out', hidden: true }, 'You are knocked out. Watching until this mission ends.'),
  };
  const pauseB = h('button', { type: 'button', class: 'h-pause', tabIndex: -1, 'aria-label': 'Pause', onclick: () => { pauseB.blur(); requestPause(); } }, svg('0 0 20 20', '<path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z"/>'));
  hudEl.append(h('div', { class: 'h-left' }, H.mission, H.lives, B.purse, h('div', { class: 'h-own' }, H.shells, H.mines, H.armor, h('div', { class: 'h-work' }, H.skill, H.arms), H.items)), h('div', { class: 'h-right' }, pauseB, B.mapB, H.foes, H.mates, H.ping), H.boss, B.card, H.out);
  // ---------- at the cursor: the wait for the next shot, and what the pointer rests on. The hud lets the pointer through, so signs are found by where they are.
  const ringEl = h('div', { class: 'c-gun', hidden: true, 'aria-hidden': 'true' }, h('i'), h('b')), tipEl = h('div', { class: 'c-tip', hidden: true, role: 'tooltip' }); let mouse = null, tipOf = null, lookAt = 0;
  root.append(ringEl, tipEl);
  addEventListener('pointermove', e => { mouse = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY }; }, true); document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  function tip(t) {
    const key = t ? [t.name, t.price, t.bad].join('|') : null;
    if (key !== tipOf) { tipOf = key; tipEl.hidden = !t; if (t) { tipEl.style.setProperty('--rc', t.grade >= 0 ? RARITY[t.grade].css : '#d5d8d0'); tipEl.replaceChildren(h('b', {}, t.name), t.grade >= 0 ? h('small', {}, RARITY[t.grade].name) : '', h('p', {}, t.text), t.bad ? h('p', { class: 'bad' }, t.bad) : '', t.price > 0 ? h('p', { class: 'cost' }, `Costs ${t.price} spare parts`) : ''); } }
    if (!t || !mouse) return;
    const w = tipEl.offsetWidth, k = tipEl.offsetHeight;
    tipEl.style.transform = `translate(${Math.round(mouse.x + 26 + w > innerWidth ? mouse.x - w - 22 : mouse.x + 26)}px, ${Math.round(Math.max(4, Math.min(innerHeight - k - 4, mouse.y + 14)))}px)`;
  }
  let signTip = null;
  function underMouse() {                          // ten looks a second are plenty
    const t = performance.now(); if (t - lookAt < 100) return signTip; lookAt = t; signTip = null;
    if (mouse) for (const el of root.querySelectorAll('.sign')) if (el.tip) { const b = el.getBoundingClientRect(); if (b.width && mouse.x >= b.left - 3 && mouse.x <= b.right + 3 && mouse.y >= b.top - 3 && mouse.y <= b.bottom + 3) { signTip = el.tip; break; } }
    return signTip;
  }
  let inPlay = false;
  function cursor(c) {
    inPlay = !!c; const g = c?.gun, dry = g && g.shells < 1, wait = g && g.left > 0.03 && g.full >= 0.12;
    if (ringEl.hidden !== !(dry || wait)) ringEl.hidden = !(dry || wait);
    if (dry || wait) {
      ringEl.style.transform = `translate(${c.x}px, ${c.y}px)`; ringEl.classList.toggle('dry', !!dry && !wait);
      ringEl.style.setProperty('--full', (wait ? Math.round(360 * (1 - g.left / g.full)) : 360) + 'deg');
      const say = wait && g.full >= 0.7 ? g.left.toFixed(1) : ''; if (ringEl.lastChild.textContent !== say) ringEl.lastChild.textContent = say;
    }
    if (c) tip(underMouse() || c.thing);
  }
  (function still() { requestAnimationFrame(still); if (!inPlay) tip(underMouse()); })();                                     // pause, cards and menus
  const was = {};
  const changed = (k, v) => was[k] === v ? false : (was[k] = v, true);
  function pips(el, key, make, n, max, word) {
    if (changed(key + 'm', max)) { el.replaceChildren(...Array.from({ length: max }, make)); was[key] = null; }
    if (changed(key, n)) { for (let i = 0; i < max; i++) el.children[i].classList.toggle('spent', i >= n); el.setAttribute('aria-label', `${n} of ${max} ${word} left`); }
  }
  function hud(d) {
    const id = missionId(d.mission), b0 = d.below;
    B.hud(b0, root, d.thing);
    if (b0) { if (changed('mission', b0.title + b0.room)) H.mission.replaceChildren(h('b', {}, b0.title), h('span', {}, b0.room)); }
    else if (changed('mission', id)) H.mission.replaceChildren(h('b', {}, 'Mission ' + id), h('span', {}, missionName(d.mission)));
    if (changed('lives', d.lives)) H.lives.replaceChildren(lanterns(d.lives | 0));
    if (changed('foes', b0?.quiet ? -1 : d.foesLeft)) H.foes.textContent = b0?.quiet ? '' : d.foesLeft === 1 ? '1 enemy left' : `${d.foesLeft | 0} enemies left`;
    const ps = d.players || []; let me = null, key = '';
    for (const p of ps) if (p.me) me = p; else key += `${p.slot},${p.alive ? 1 : 0},${p.name};`;
    if (me) { // shells and mines are what is still ready to use
      pips(H.shells, 'sh', shellPip, Math.max(0, me.shells | 0), me.maxShells | 0, 'shells'); pips(H.mines, 'mi', minePip, Math.max(0, me.mines | 0), me.maxMines | 0, 'mines'); pips(H.armor, 'ar', armorPip, me.armor | 0, me.armor | 0, 'armour');
      if (changed('own', `${me.slot}${!!me.alive}`)) { hudEl.style.setProperty('--me', LIVERY[me.slot % 4].css); hudEl.classList.toggle('dead', !me.alive); }
    }
    const s = d.skill;
    if (s) {
      if (changed('skc', s.cls)) H.skill.replaceChildren(icon('skill' + s.cls), h('b', {}));
      const deg = Math.round(s.full * 60) * 6;
      if (changed('skd', deg)) H.skill.style.setProperty('--full', deg + 'deg');
      if (changed('skn', `${s.n},${s.on}`)) { H.skill.classList.toggle('ready', s.n > 0); H.skill.classList.toggle('on', !!s.on); H.skill.lastChild.textContent = s.n > 1 ? s.n : ''; H.skill.setAttribute('aria-label', `${s.name}: ${s.n > 0 ? 'ready' : 'recharging'}`); }
    }
    if (d.load && changed('load', d.load)) {
      const g = goods(d.load), arms = g.filter(x => x[0] === 'p'), items = g.filter(x => x[0] === 'r'), most = innerHeight < 481 ? 6 : 24;
      H.arms.replaceChildren(...arms.map(x => sign(x, 'arm'))); was.pas = null;
      H.items.replaceChildren(...items.slice(0, items.length > most ? most - 1 : most).map(x => sign(x)), ...(items.length > most ? [h('span', { class: 'sign more' }, '+' + (items.length - most + 1))] : []));
    }
    if (d.pas && changed('pas', d.pas.map(v => Math.round(v * 20)).join())) [...H.arms.children].forEach((el, i) => { const v = d.pas[i] ?? 1; el.style.setProperty('--full', Math.round(v * 20) * 18 + 'deg'); el.classList.toggle('ready', v >= 0.99); });
    if (changed('mates', key)) H.mates.replaceChildren(...ps.filter(p => !p.me).map(p => h('li', { class: p.alive ? '' : 'fallen' }, seal(p.slot), h('span', { class: 'nm' }, p.name || LIVERY[p.slot].name), !p.alive && h('span', { class: 'sr' }, 'out'))));
    const pg = d.ping > 0 ? Math.round(d.ping / 5) * 5 : 0;
    if (changed('ping', pg)) { H.ping.textContent = pg ? pg + ' ms' : ''; H.ping.classList.toggle('slow', pg > 180); }
    const b = d.boss;
    if (changed('bossn', b ? b.name : '')) { H.boss.hidden = !b; if (b) H.boss.firstChild.textContent = b.name; }
    if (b && changed('bosshp', b.hp / b.max)) H.boss.querySelector('i').style.transform = `scaleX(${Math.max(0, Math.min(1, b.hp / b.max))})`;
    if (changed('out', d.spectating ? b0 ? 2 : 1 : 0)) { H.out.hidden = !d.spectating; H.out.textContent = b0 ? 'You are knocked out. Watching. You return in the next area.' : 'You are knocked out. Watching until this mission ends.'; }
  }

  // ---------- passing notices ----------
  function toast(text, kind = 'info') {
    const el = h('div', { class: 'toast ' + kind }, String(text)); toasts.append(el);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(() => el.classList.add('gone'), 3600); setTimeout(() => el.remove(), 4000);
  }
  let bannerT = 0;
  function banner(title, subline, ms = 2200, cls = '') {
    clearTimeout(bannerT); bannerEl.hidden = !title; bannerEl.className = 'banner ' + cls; if (!title) return;
    bannerEl.replaceChildren(cls === 'pair' && h('em', {}, 'Combination found'), h('strong', {}, title), subline && h('span', {}, subline));
    bannerT = setTimeout(() => { bannerEl.hidden = true; }, ms);
  }
  let countT = 0, countN = null;
  function countdown(n) { // whole seconds; 0 shows the go word briefly, null clears
    if (n === countN) return; countN = n; clearTimeout(countT);
    countEl.hidden = n == null; if (n == null) return;
    countEl.replaceChildren(h('b', {}, n > 0 ? String(Math.ceil(n)) : 'Go')); countEl.classList.toggle('go', !(n > 0));
    if (!(n > 0)) countT = setTimeout(() => { countEl.hidden = true; countN = null; }, 700);
  }
  function meet(k) { if (!FOES[k] || met.has(k)) return; met.add(k); store.set('met', [...met]); }

  const saveFound = () => store.set('record', Object.fromEntries(Object.entries(found).map(([k, v]) => [k, [...v]])));
  /** Everything ever carried goes into the record. */
  function record(load) {
    const l = full(load), size = () => found.w.size + found.p.size + found.r.size, was = size();
    if (GUNS[l.w]) found.w.add(GUNS[l.w].key); for (const i of l.p) if (PASSIVES[i]) found.p.add(PASSIVES[i].key); l.r.forEach((n, i) => { if (n > 0) found.r.add(ITEMS[i].key); });
    if (size() !== was) saveFound();
  }
  function recordPair(i) { if (PAIRS[i] && !found.pairs.has(PAIRS[i].key)) { found.pairs.add(PAIRS[i].key); saveFound(); } }

  const darkEl = h('div', { class: 'liftdark', 'aria-hidden': 'true' }); root.prepend(darkEl); let isDark = false;
  /** Riding a freight lift: the arena goes black, and comes back. */
  const dark = b => { b = !!b; if (b !== isDark) { isDark = b; darkEl.classList.toggle('on', b); } };

  return { show, hud, cursor, dark, get mouse() { return mouse; }, record, recordPair, toast, countdown, banner, meet, hasMet: k => met.has(k),
    get settings() { return { ...settings }; }, get name() { return playerName; }, get screen() { return current && current.name; } };
}
