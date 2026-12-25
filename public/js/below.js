// The screens and HUD parts of The Long Below: floor title, map, card of a thing on the floor, end of a run. Built into ui.js, which lends its helpers.
import { BIOMES, LIVERY, GRID_W as W, GRID_H as H } from './const.js';
import { KIND_NAMES, SIDES, FLOORS } from './delve.js';
import { RARITY } from './items.js';
import { icon } from './icons.js';

const NS = 'http://www.w3.org/2000/svg', RW = 34, RH = 24, SX = 44, SY = 34;   // a room on the map, and the way from one to the next
const el = (tag, a, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids.filter(Boolean)); return e; };
const signOf = { start: 'kstart', fight: 'kfight', hard: 'khard', cache: 'kcache', shop: 'kshop', shrine: 'kshrine', vault: 'kvault', secret: 'ksecret', boss: 'kboss' };
export const nameOfKind = k => KIND_NAMES[k] ?? 'Not seen yet';

const CW = RW / W, CH = RH / H, INK = { '#': 'wall', H: 'wall', x: 'crate', W: 'wreck', o: 'pit', '~': 'mud', i: 'ice' };
/** The ground of a room in one path for each sort of thing that stands on it. */
function inside(q, x, y) {
  const d = {}; const t = q.ground.tiles;
  for (let v = 0; v < H; v++) for (let u = 0; u < W;) {
    const k = INK[t[v * W + u]]; let n = 1; while (u + n < W && INK[t[v * W + u + n]] === k) n++;
    if (k) d[k] = (d[k] ?? '') + `M${(x + u * CW).toFixed(1)} ${(y + v * CH).toFixed(1)}h${(n * CW).toFixed(1)}v${CH}h${(-n * CW).toFixed(1)}z`; u += n;
  }
  return [...Object.entries(d).map(([k, p]) => el('path', { d: p, class: 'g-' + k })), ...q.ground.things.map(([a, b, k]) => el('circle', { cx: x + a * CW, cy: y + b * CH, r: k === 'scrap' ? 0.9 : 1.6, class: 'left' }))];
}
/** The floor as drawn rooms and ways. mini: only what lies around the crew. */
function plan(v, mini) {
  const here = v.rooms.find(r => r.id === v.at) ?? { gx: 3, gy: 3 }, xs = v.rooms.map(r => r.gx), ys = v.rooms.map(r => r.gy), hold = (n, a, b) => Math.max(a, Math.min(b, n));
  const x0 = mini ? hold(here.gx - 1, 0, 4) : Math.min(...xs), y0 = mini ? hold(here.gy - 1, 0, 4) : Math.min(...ys), nx = mini ? 3 : Math.max(...xs) - x0 + 1, ny = mini ? 3 : Math.max(...ys) - y0 + 1;
  const s = el('svg', { viewBox: `${x0 * SX - 7} ${y0 * SY - 1} ${nx * SX - 2} ${ny * SY - 2}`, 'aria-hidden': 'true', class: 'plan-map of-' + v.biome }), ways = el('g', {}), rooms = el('g', {});
  const sign = (k, cx, cy, w) => { const i = icon(k); for (const [a, b] of [['x', cx - w / 2], ['y', cy - w / 2], ['width', w], ['height', w]]) i.setAttribute(a, b); return i; };
  for (const r of v.rooms) {
    const x = r.gx * SX, y = r.gy * SY, cx = x + RW / 2, cy = y + RH / 2;
    for (const d of SIDES) {
      const how = r.doors[d]; if (!how) continue;
      const [ux, uy] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[d], p = `M${cx + ux * RW / 2} ${cy + uy * RH / 2}l${ux * 5.2} ${uy * 5.2}`;
      ways.append(el('path', { d: p, class: 'way edge' }), el('path', { d: p, class: 'way ' + how }));
    }
    const g = el('g', { class: `room ${r.state} is-${r.kind}` }, el('rect', { x, y, width: RW, height: RH }));
    if (r.ground) {
      g.append(...inside(r, x, y), el('rect', { x, y, width: RW, height: RH, class: 'rim' }));
      if (r.kind !== 'fight' && r.kind !== 'start' && signOf[r.kind] && r.state !== 'here') g.append(el('circle', { cx, cy, r: 8, class: 'seal' }), sign(signOf[r.kind], cx, cy, 12));
    } else if (r.kind === 'unknown') { const t = el('text', { x: cx, y: cy + 5.5, 'text-anchor': 'middle' }); t.textContent = '?'; g.append(t); }
    else g.append(sign(signOf[r.kind] ?? '', cx, cy, 18));
    if (r.lift) { const w = 11; g.append(el('rect', { x: x - 4, y: y + RH - 9, width: w + 2, height: w + 2, class: 'liftbox' }), sign('klift', x - 3 + w / 2, y + RH - 8 + w / 2, w)); g.classList.add(r.lift > 1 ? 'lit' : 'chained'); }
    g.dataset.room = r.id;
    rooms.append(g);
  }
  const crew = el('g', { class: 'crewdots' }); s.append(ways, rooms, crew); s.crew = crew; s.home = [here.gx * SX, here.gy * SY];
  return s;
}
/** Moves the hulls on the map: a dot in the livery of each. */
function drive(s, crew) {
  if (!s) return; const own = s.crew.children;
  while (own.length > crew.length) s.crew.lastChild.remove(); while (own.length < crew.length) s.crew.append(el('circle', { r: 2.5 }));
  crew.forEach((t, i) => { const e = own[i], p = `translate(${(s.home[0] + t.x * CW).toFixed(1)} ${(s.home[1] + t.y * CH).toFixed(1)})`; if (e.at !== p) e.setAttribute('transform', e.at = p); const c = LIVERY[t.slot]?.css; if (e.of !== c) e.style.fill = e.of = c; });
}

export function belowParts({ h, btn, plate, paper, rule, lanterns, tally, carried, span, call }) {
  const title = v => `Floor ${v.floor + 1 + v.deep * FLOORS}`, biome = v => BIOMES[v.chapter];
  const coin = (sign, n, word) => h('span', { class: 'coin', role: 'img', 'aria-label': `${n} ${word}` }, icon(sign), h('b', {}, String(n)));
  const burdens = v => [v.curse && 'Foes reload 15% faster on this floor.', v.debt > 0 && `The next fight brings ${v.debt} more foes.`, v.bare > 0 && (v.bare === 1 ? 'The next fight starts without armour.' : `The next ${v.bare} fights start without armour.`)].filter(Boolean);

  const screens = {
    /** A new floor: its name, its army. */
    floor(d) {
      const v = d.view, b = biome(v);
      return { el: h('div', { class: 'newland' }, h('p', {}, v.deep ? 'Further down' : 'The Long Below'), h('h2', {}, title(v)), rule(), h('p', { class: 'army' }, `${b.name}. ${b.army}`), h('p', { class: 'intro' }, b.sub + '.'),
        h('div', { class: 'purse' }, lanterns(v.lives), coin('scrap', v.scrap, 'scrap'), coin('key', v.keys, 'keys'))) };
    },
    map(d) {
      const box = h('div', { class: 'mapbox' }), side = h('div', { class: 'mapside' }), says = h('p', { class: 'ridesays', role: 'status' }), born = performance.now(); let key = '', rides = [], seat = -1;
      const place = () => { const b = box.getBoundingClientRect(); for (const [e, id] of rides) { const r = box.querySelector(`[data-room="${id}"] rect`)?.getBoundingClientRect(); if (!r) continue; const w = Math.max(46, r.width + 8), t = Math.max(44, r.height + 8); Object.assign(e.style, { left: (r.left + r.right - w) / 2 - b.left + 'px', top: (r.top + r.bottom - t) / 2 - b.top + 'px', width: w + 'px', height: t + 'px' }); } };
      const watch = window.ResizeObserver ? new ResizeObserver(place) : null; watch?.observe(box);
      const update = d => {
        const v = d.view, k = JSON.stringify([v, !!d.travel]); if (k === key) return drive(box.firstChild, d.dots ?? []); key = k;
        const kinds = [...new Set(v.rooms.map(r => r.kind))].sort((a, b) => Object.keys(signOf).indexOf(a) - Object.keys(signOf).indexOf(b)), ways = v.rooms.flatMap(r => Object.values(r.doors)), bad = burdens(v);
        const held = rides.some(q => q[0] === document.activeElement);
        rides = !d.travel ? [] : v.rooms.filter(r => r.lift > 1 && r.id !== v.at).map(r => { const name = r.kind === 'fight' || r.kind === 'start' ? r.name : nameOfKind(r.kind);
          return [h('button', { type: 'button', class: 'ride', 'aria-label': `Ride to: ${name}`, onfocus: () => { seat = r.id; says.textContent = `Ride to: ${name}`; }, onpointerenter: e => { if (e.pointerType === 'mouse') e.currentTarget.focus({ preventScroll: true }); }, onclick: () => { if (performance.now() - born > 200) call('ride', r.id); } }), r.id]; });
        box.classList.toggle('travel', !!d.travel); says.hidden = !d.travel;
        box.replaceChildren(plan(v, false), ...rides.map(q => q[0])); drive(box.firstChild, d.dots ?? []); place();
        if (held) (rides.find(q => q[1] === seat) ?? rides[0])?.[0].focus({ preventScroll: true });
        side.replaceChildren(d.travel ? says : '', h('div', { class: 'purse' }, lanterns(v.lives), coin('scrap', v.scrap, 'scrap'), coin('key', v.keys, 'keys')),
          h('ul', { class: 'legend' }, kinds.map(q => h('li', {}, q === 'unknown' ? h('b', {}, '?') : icon(signOf[q]), nameOfKind(q))), v.rooms.some(r => r.left > 0 && r.state !== 'here') && h('li', {}, h('i', { class: 'leftdot' }), 'Something left there'),
            v.rooms.some(r => r.lift > 1) && h('li', { class: 'litline' }, icon('klift'), 'Coffin lift'), v.rooms.some(r => r.lift === 1) && h('li', { class: 'chainline' }, icon('klift'), 'Lift, still chained'),
            ways.includes('locked') && h('li', {}, h('i', { class: 'lockline' }), 'Locked door')),
          h('ul', { class: 'burdens', hidden: !bad.length }, bad.map(t => h('li', {}, t))));
      };
      update(d);
      return { el: plate('map', d.travel ? 'Where does the lift go?' : `${title(d.view)}: ${biome(d.view).name}`, () => call('resume'), h('div', { class: 'mapcols' }, box, side), d.coop && h('p', { class: 'note' }, d.travel ? 'The whole crew rides along.' : 'The others drive on while you look.')), update, focus: rides.length ? '.ride' : '.back', mounted: place, dispose: () => watch?.disconnect() };
    },
    belowEnd(d) {
      const v = d.view, at = v.floor + 1 + v.deep * FLOORS;
      const acts = d.canRestart === false ? [h('p', { class: 'small' }, d.win ? 'The host decides whether to go deeper.' : 'The host can start another run.')]
        : [d.win ? btn('Go deeper', () => call('deeper'), 'ink', 'start') : btn('Go down again', () => call('restart'), 'ink', 'start')];
      return { el: paper('end below ' + (d.win ? 'won' : 'lost'), h('h2', {}, d.win ? 'The last bell is silent' : d.gaveUp ? 'You turned back' : 'No lanterns left'),
        h('p', { class: 'intro' }, d.win ? 'Five floors are behind you. The shaft goes on, and everything below is stronger.' : `You came as far as floor ${at}, ${biome(v).name}.`), rule(),
        h('div', { class: 'facts3' }, h('span', {}, h('b', {}, String(at)), 'floor'), h('span', {}, h('b', {}, String(d.kills)), d.kills === 1 ? 'kill' : 'kills'), h('span', {}, h('b', {}, String(d.items)), d.items === 1 ? 'item' : 'items'), h('span', {}, h('b', {}, d.time < 90 ? Math.round(d.time) + ' s' : span(d.time)), 'time')),
        h('p', { class: 'small' }, d.newBest ? 'Your best run so far.' : d.best ? `Best so far: floor ${d.best.depth}, ${d.best.kills} kills.` : ''),
        d.tally.length > 1 && tally(d.tally), carried(d.load, d.crew),
        h('div', { class: 'acts' }, acts, btn(d.win && d.canRestart !== false ? 'End the run here' : 'Back to title', () => call('quit'), 'line', 'back'))), focus: '.btn' };
    },
  };

  /** The entry in the main menu, once there is something to go on with or to beat. */
  function sub(d, closeSub) {
    const s = d.save, b = d.best;
    return { el: plate('below', 'The Long Below', closeSub, h('div', { class: 'scroll' }, h('p', { class: 'lead' }, 'Five floors of rooms, laid out anew for every run. Search them for guns and items, and find the way down.'),
      s && h('p', {}, `Your run waits on floor ${s.depth}, ${BIOMES[s.chapter].name}, with ${s.lives} ${s.lives === 1 ? 'life' : 'lives'} and ${s.items} ${s.items === 1 ? 'item' : 'items'}.`),
      b && h('p', { class: 'dim' }, `Best run: floor ${b.depth}, ${b.kills} kills.`),
      h('div', { class: 'stack' }, s && btn('Go on', () => call('below', true), 'wax', 'start'), btn(s ? 'New run' : 'Go down', () => call('below', false), s ? '' : 'wax', 'start')),
      s && h('p', { class: 'note' }, 'A new run replaces the one that waits.'))), focus: '.stack .btn' };
  }

  // ---------- HUD ----------
  const purse = h('div', { class: 'h-purse', hidden: true }), mapB = h('button', { type: 'button', class: 'h-map', tabIndex: -1, hidden: true, 'aria-label': 'Map', onclick: () => { mapB.blur(); call('map'); } });
  const bar = h('i'), how = h('span', { class: 'how' }), body = h('div', { class: 'tbody' }), card = h('div', { class: 'h-thing', hidden: true, role: 'status' }, body, h('div', { class: 'hold' }, how, h('span', { class: 'holdbar' }, bar)));
  const was = {}, changed = (k, v) => was[k] === v ? false : (was[k] = v, true);
  function thing(t, root) {
    const place = t ? t.low ? 'low' : 'high' : '';
    if (changed('place', place)) { root.dataset.thing = place; card.hidden = !t; card.classList.toggle('high', place === 'high'); }
    if (!t) return;
    if (changed('thing', t.id)) {
      card.className = `h-thing g${Math.max(0, t.rarity)} ${place}`; card.style.setProperty('--rc', t.css);
      const word = t.rarity >= 0 ? RARITY[t.rarity].name : '', kind = { w: 'gun', p: 'passive arm', r: 'item', lift: 'way between rooms' }[t.kind] ?? 'supplies';
      body.replaceChildren(h('span', { class: 'tsign' }, icon(t.sign)), h('div', {}, h('p', { class: 'trank' }, t.deal ? 'Bargain: ' : t.price ? 'For sale: ' : '', word && h('b', {}, word + ' '), kind), h('strong', {}, t.name),
        h('p', {}, t.text), t.itemBad && h('p', { class: 'tbad' }, h('b', {}, 'Drawback: '), t.itemBad), t.deal && h('p', { class: 'tbad' }, h('b', {}, 'The price: '), t.deal.bad),
        t.price > 0 && h('p', { class: 'tcost' + (t.poor ? ' poor' : '') }, icon('scrap'), `${t.price} scrap`), t.swaps && h('p', { class: 'tswap' }, t.kind === 'w' ? `Replaces your ${t.swaps}, which stays here.` : `Replaces ${t.swaps}, which stays here.`)));
    }
    if (changed('how', t.how)) how.textContent = t.how; if (changed('can', !!t.can)) card.classList.toggle('no', !t.can);
    if (changed('hold', Math.round(t.hold * 30))) bar.style.transform = `scaleX(${Math.min(1, t.hold).toFixed(3)})`;
  }
  function hud(b, root, find = null) {                // find: in the campaign, what lies on the floor there
    if (changed('on', !!b)) { purse.hidden = mapB.hidden = !b; root.classList.toggle('below', !!b); if (!b) { was.plan = was.purse = null; thing(null, root); } }
    if (!b) return thing(find, root);
    if (changed('purse', `${b.scrap},${b.keys}`)) purse.replaceChildren(coin('scrap', b.scrap, 'scrap'), coin('key', b.keys, b.keys === 1 ? 'key' : 'keys'));
    if (was.plan !== b.view) { was.plan = b.view; const k = JSON.stringify([b.view.at, b.view.floor, b.view.rooms]); if (changed('planKey', k)) mapB.replaceChildren(plan(b.view, true)); }
    drive(mapB.firstChild, b.dots ?? []);
    thing(b.thing, root);
  }
  return { screens, sub, hud, title, purse, mapB, card };
}
