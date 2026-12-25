// What lies on the ground of the operation: guns, passive arms and items as the very parts they become on a tank (js/gear.js), scrap, plates, shells, keys and the ambulance bag,
// what they lie on (supply table, trestle, gun stand, ammunition crate), a small tin tag in the colour of the rarity, a stencilled board with the price, and a mark that fills while a hull waits on them.
// One material for all of it (the tanks' own, so nothing new compiles); geometry is made once per kind and kept.
import * as THREE from 'three';
import { GUNS, PASSIVES, ITEMS, RARITY } from './items.js';
import { looseArrays } from './gear.js';
import { PI, TAU, sin, cos, min, max, hash, C, prism, ngon, box, lathe, cyl, ball, ironMaterial, lineMat, lineFor } from './kit.js';
import { GKit, STEEL, DARK, BARE, OAK, OAKD, BRASS, OLIVE, OLIVED, KHAKI, CANVAS, WHITE, RED, PAPER, ROPE, LEATHER, bx as slab, tin, chest, round, roll, spareLinks, wheelAt, rod, hoop, strap } from './parts.js';

const LISTS = { w: GUNS, p: PASSIVES, r: ITEMS };
class PKit extends GKit { constructor() { super(0xffb060); } }
const bx = (k, w, h, d, c, x, y, z, r = [0, 0, 0], o) => slab(k, w, h, d, c, x, y, z, r, o);

// ---------------------------------------------------------------- the plain finds. n = how much
const FINDS = {
  scrap(k, n) { // sprocket, road wheel, torn plate, bolts, a length of pipe
    k.group([0, .035, 0], [.1, .3, -.08], q => { q.add(cyl(.105, .105, .035, 16), 0x55524b); q.add(cyl(.05, .05, .05, 10), DARK); for (let i = 0; i < 11; i++) { const a = i * TAU / 11; q.add(box(.035, .03, .03, { c: 0 }), 0x6a675f, { p: [cos(a) * .115, .002, sin(a) * .115], r: [0, -a, 0] }); } });
    bx(k, .22, .014, .13, 0x6b4a35, .13, .015, .13, [.05, .5, .16]); k.add(new THREE.CylinderGeometry(.02, .02, .26, 8).rotateZ(PI / 2), BARE, { p: [-.12, .03, .14], r: [0, .6, 0] }); if (n > 2) { k.group([-.17, .05, -.09], [.5, 0, .2], q => wheelAt(q, .1, .05, 0, 0, 0)); bx(k, .16, .014, .1, 0x575b45, .16, .05, -.13, [.2, -.4, .1]); } if (n > 5) { spareLinks(k, 3, [.0, .1, .02], [.1, .8, .12], .1); k.add(new THREE.CylinderGeometry(.028, .028, .2, 9).rotateX(PI / 2), 0x7a5b34, { p: [.2, .07, .02], r: [.1, .4, 0] }); }
    for (let i = 0; i < 5; i++) k.add(prism(ngon(.017, 6), .02, { c: 0 }), BARE, { p: [cos(i * 2.4) * .2, 0, sin(i * 2.4) * .2], r: [hash(i) * .6, i, 0] }); },
  armor(k) { // two spare plates, bolts and all, and a few links
    const plate = (q, w, d, c) => { bx(q, w, .032, d, c, 0, 0, 0); for (const a of [1, -1]) for (const b of [1, -1]) q.add(cyl(.016, .016, .014, 6), BARE, { p: [a * w * .4, .03, b * d * .4] }); bx(q, w * .5, .004, .012, 0x8f8a78, .02, .031, d * .1, [0, .3, 0]); };
    k.group([0, 0, 0], [0, .1, 0], q => plate(q, .42, .34, 0x565a48)); k.group([.03, .045, -.01], [0, -.3, .06], q => plate(q, .36, .28, OLIVE)); spareLinks(k, 3, [-.02, .085, .02], [0, .6, .05], .12); },
  spare(k, n) { const m = max(2, min(4, n + 1)), w = m * .1 + .06; bx(k, w, .09, .2, OAK, 0, 0, 0); for (const e of [-.38, .38]) bx(k, .025, .096, .21, OAKD, w * e, -.002, 0); bx(k, w * .5, .03, .004, 0x2a2620, 0, .035, .1); for (let i = 0; i < m; i++) round(k, .36, .036, [OLIVE, DARK, RED, OLIVED][i % 4], [(i - (m - 1) / 2) * .1, .03, 0], [0, 0, PI / 2], 10); },
  key(k) { // two steel keys and a tin tag on a wire ring, on a leather map case
    bx(k, .34, .035, .26, LEATHER, 0, 0, 0); bx(k, .345, .012, .13, 0x6e4c30, 0, .034, -.06); bx(k, .03, .012, .05, BRASS, 0, .044, .015); hoop(k, .055, .008, BARE, [-.05, .062, .04], [PI / 2, 0, 0], 14);
    for (const [a, l] of [[.35, .2], [-.25, .17]]) k.group([-.01, .058, .04], [0, a, 0], q => { hoop(q, .03, .009, BARE, [.03, 0, 0], [PI / 2, 0, 0], 11); bx(q, l, .014, .018, BARE, .06 + l / 2, -.007, 0); bx(q, .016, .014, .045, BARE, .05 + l, -.007, .025); bx(q, .016, .014, .034, BARE, .015 + l, -.007, .02); }); k.group([-.12, .058, .07], [0, .7, 0], q => { q.add(cyl(.036, .036, .006, 14), YTAG); }); },
  life(k) { // the field ambulance's bag, a rolled stretcher behind it
    bx(k, .34, .2, .17, 0x7d7a58, 0, 0, .02); bx(k, .35, .04, .18, 0x6a6748, 0, .18, .02); k.add(cyl(.062, .062, .006, 18), WHITE, { p: [0, .11, .105], r: [PI / 2, 0, 0] }); bx(k, .024, .078, .006, 0xa02a20, 0, .071, .112); bx(k, .078, .024, .006, 0xa02a20, 0, .098, .112); k.add(cyl(.06, .06, .004, 18), WHITE, { p: [0, .219, .02] }); bx(k, .022, .003, .076, 0xa02a20, 0, .2235, .02); bx(k, .076, .003, .022, 0xa02a20, 0, .2235, .02); for (const s of [-.11, .11]) { bx(k, .026, .21, .004, LEATHER, s, .0, .107); bx(k, .02, .02, .006, BRASS, s, .12, .109); } roll(k, 0, .045, -.13, .42, .042, 0x8c8565, PI / 2); for (const s of [1, -1]) rod(k, [-.27, .05, -.13 + s * .02], [.27, .05, -.13 + s * .02], .009, OAK); },
};
const YTAG = 0xb59a4a;
// ---------------------------------------------------------------- what it lies on: [height of the thing, maker]
const legs = (k, w, h, d) => { for (const s of [-1, 1]) { rod(k, [s * w, 0, -d], [s * w * .9, h, d], .016, OAKD); rod(k, [s * w, 0, d], [s * w * .9, h, -d], .016, OAKD); } };
const BASES = {
  altar: [.5, k => { // a supply table: two crates, a door for a top, a tarpaulin, papers to sign
    chest(k, .34, .36, .44, -.2, 0, 0, .04); chest(k, .34, .36, .44, .2, 0, 0, -.05); bx(k, .86, .045, .6, 0x6c5a3e, 0, .36, 0); bx(k, .6, .014, .61, 0x5b5d42, .06, .403, 0); bx(k, .6, .15, .012, 0x55573d, .06, .26, .306); bx(k, .14, .006, .18, PAPER, -.33, .406, .1, [0, .2, 0]); rod(k, [-.3, .418, .04], [-.25, .418, .13], .006, RED);
    k.add(cyl(.05, .05, .02, 10), DARK, { p: [-.33, .405, -.2] }); k.light(cyl(.034, .034, .08, 9), { p: [-.33, .425, -.2], c: 0xffc070, g: 1.3 }); k.add(cyl(.045, .02, .03, 10), DARK, { p: [-.33, .505, -.2] }); hoop(k, .036, .005, BARE, [-.33, .55, -.2], [0, 0, 0], 11); }], // a paraffin lamp
  trestle: [.4, k => { legs(k, .32, .3, .2); for (let i = 0; i < 4; i++) bx(k, .84, .03, .125, i & 1 ? 0x7a6546 : 0x87714f, 0, .295, (i - 1.5) * .13, [0, (i - 1.5) * .012, 0]); bx(k, .52, .01, .53, 0x5b5d42, 0, .325, 0); bx(k, .52, .12, .01, 0x55573d, 0, .21, .268); }],
  plinth: [.5, k => { // a steel gun stand
    bx(k, .7, .05, .52, 0x55584c, 0, 0, 0); for (const s of [-1, 1]) { bx(k, .05, .34, .34, 0x63665a, s * .24, .05, 0); rod(k, [s * .24, .08, .2], [s * .24, .36, .06], .02, STEEL); rod(k, [s * .24, .08, -.2], [s * .24, .36, -.06], .02, STEEL); } bx(k, .62, .05, .38, 0x4c4f44, 0, .38, 0); for (const a of [1, -1]) for (const b of [1, -1]) k.add(cyl(.02, .02, .016, 6), BARE, { p: [a * .3, .05, b * .21] }); }],
  chest: [.36, k => { // a long ammunition crate, lid thrown back, wood wool inside
    const o = 0x6f6a48, e = 0x4b4a34; bx(k, .78, .26, .04, o, 0, 0, .22); bx(k, .78, .26, .04, o, 0, 0, -.22); for (const s of [-1, 1]) { bx(k, .04, .26, .44, o, s * .37, 0, 0); bx(k, .05, .275, .5, e, s * .24, 0, 0); rod(k, [s * .4, .15, -.08], [s * .4, .15, .08], .012, ROPE); } bx(k, .7, .2, .4, 0x201c14, 0, .01, 0); for (let i = 0; i < 9; i++) k.add(ball(.07, 6, 4), i % 2 ? 0x9a8a5e : 0x857650, { p: [(i % 5 - 2) * .14, .19, i > 4 ? .09 : -.09], s: [1.3, .5, 1] });
    k.group([0, .27, -.25], [-1.95, 0, 0], q => { bx(q, .8, .035, .46, o, 0, 0, .23); for (const s of [-1, 1]) bx(q, .05, .05, .47, e, s * .24, 0, .23); }); bx(k, .3, .035, .006, 0xc9c4ae, 0, .14, .242); bx(k, .2, .025, .006, 0xc9c4ae, 0, .09, .242); }],
  none: [.1, () => {}], // finds of value lie on a spread tarpaulin, see base()
};
const tag = (k, grade, [x, y, z]) => k.group([x, y, z], [-.6, 0, 0], q => { const c = RARITY[grade].color; bx(q, .13, .08, .008, 0x8f8d84, 0, -.04, -.006); bx(q, .11, .06, .008, c, 0, -.03, 0); hoop(q, .012, .004, BARE, [-.052, .045, 0], [0, 0, 0], 8); }, 1.2); // a painted tin tag

export function createPickups(scene) {
  const mat = ironMaterial({ roughness: .6 }), faint = ironMaterial(); mat.color.setScalar(1.3); faint.color.setScalar(.35); faint.userData.uGlow.value = .25;
  const models = new Map(), bases = new Map(), live = new Map(), going = []; let kind = '', boards = null, sign = '', stamp = 0, first = true;
  const root = new THREE.Group(); scene.add(root);
  /* What may be taken wears a thin bright outline in the colour of its rarity (pale for plain finds) and nothing else: no ring, beam or pool of light
     (taken out on request). Foes and mines wear none: a foe's outline is black, a mine is low and red. */
  const TINT = [0xffe2ae, 0x4fb4ff, 0xc060ff, 0xffa01e].map(c => new THREE.Color(c).multiplyScalar(1.5)).concat(new THREE.Color(0xf4e2b8).multiplyScalar(1.1)), lines = TINT.map((c, i) => lineMat(.018, c.clone().multiplyScalar(i < 4 ? .9 : 1.1))); // the colours of RARITY as light: cleaner, so that they hold on snow, sand and soot
  const geo = d => { const g = new THREE.BufferGeometry(); for (const [n, s] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1], ['uv', 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d[n], s)); g.computeBoundingSphere(); return g; };
  function model(q) {
    const id = q.kind + (LISTS[q.kind] ? q.i : q.kind === 'scrap' ? (q.i > 5 ? 6 : q.i > 2 ? 3 : 1) : q.kind === 'spare' ? min(3, q.i) : ''); let g = models.get(id); if (g) return g;
    let d; if (LISTS[q.kind]) d = looseArrays(q.kind, q.i); if (!d) { const k = new PKit(); (FINDS[q.kind] || FINDS.scrap)(k, q.i || 1); d = k.d; }
    if (LISTS[q.kind]) { // bring it to the middle, and to a size that reads from above
      const p = d.position, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < p.length; i++) { const a = i % 3; if (p[i] < lo[a]) lo[a] = p[i]; if (p[i] > hi[a]) hi[a] = p[i]; } const w = max(hi[0] - lo[0], hi[2] - lo[2]), h = hi[1] - lo[1], s = min(3.4, 1.8 / w, 1.4 / h);
      for (let i = 0; i < p.length; i += 3) { p[i] = (p[i] - (lo[0] + hi[0]) / 2) * s; p[i + 1] = (p[i + 1] - lo[1]) * s; p[i + 2] = (p[i + 2] - (lo[2] + hi[2]) / 2) * s; } }
    g = geo(d); models.set(id, g); return g;
  }
  function base(q, grade) {
    const type = q.deal ? 'altar' : q.price ? 'trestle' : !LISTS[q.kind] ? 'none' : kind === 'vault' || kind === 'boss' ? 'plinth' : q.grp ? 'chest' : 'none', id = type + (grade ?? ''); let b = bases.get(id); if (b) return b;
    const k = new PKit(); BASES[type][1](k); if (grade !== null) type === 'none' ? (bx(k, 1.0, .02, .86, 0x5f6146, 0, 0, 0, [0, .06, 0]), bx(k, .5, .008, .87, 0x54563d, .1, .02, 0, [0, .06, 0]), tag(k, grade, [0, .1, .46])) : tag(k, grade, { altar: [.27, .3, .3], trestle: [.33, .23, .27], plinth: [0, .4, .36], chest: [.2, .16, .27] }[type]);
    b = { h: BASES[type][0], type, geo: k.d.position.length ? geo(k.d) : null }; bases.set(id, b); return b;
  }
  const gradeOf = q => LISTS[q.kind] ? q.grade ?? LISTS[q.kind][q.i]?.rarity ?? 0 : null;
  // ---- price boards: numbers painted on one sheet, all boards of the room in one draw
  let sheet = null; const CW = 96, CH = 64, boardMat = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  function paint() { const c = document.createElement('canvas'); c.width = CW * 10; c.height = CH * 8; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let n = 0; n < 80; n++) { const x = n % 10 * CW, y = Math.floor(n / 10) * CH; g.fillStyle = '#4b4f35'; g.fillRect(x, y, CW, CH); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${hash(n * 9 + i) < .5 ? '16,16,8' : '130,126,86'},${.1 + hash(i + n) * .16})`; g.fillRect(x, y + hash(n * 3 + i) * CH, CW, 1 + hash(i) * 5); } g.strokeStyle = '#26281a'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, CW - 4, CH - 4);
      const s = String(n); g.fillStyle = '#fffbe6'; g.font = 'bold 44px "Courier New",monospace'; g.fillText(s, x + CW * (s.length > 1 ? .4 : .38), y + CH * .54); g.save(); g.translate(x + CW * .81, y + CH * .52); g.fillStyle = '#efe9cc'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(cos(i * PI / 3) * 11, sin(i * PI / 3) * 11); g.fill(); g.fillStyle = '#4b4f35'; g.beginPath(); g.arc(0, 0, 4.6, 0, 7); g.fill(); g.restore(); }
    sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4; boardMat.map = sheet; }
  const slots = 12, bg = new THREE.BufferGeometry(), bp = new Float32Array(slots * 12), bu = new Float32Array(slots * 8), bn = new Float32Array(slots * 12), bi = []; for (let i = 0; i < slots; i++) bi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(bn, 3)); bg.setAttribute('uv', new THREE.BufferAttribute(bu, 2)); bg.setIndex(bi); bg.setDrawRange(0, 0);
  function hang(things) { const l = things.filter(q => q.price > 0).slice(0, slots), s = l.map(q => [q.id, q.price, q.x, q.y].join()).join('|'); if (s === sign) return; sign = s; if (l.length && !sheet) paint();
    if (!boards) { boards = new THREE.Mesh(bg, boardMat); boards.frustumCulled = false; root.add(boards); }
    l.forEach((q, i) => { const w = .54, h = .75, y0 = .03, x = q.x - .08, z = q.y + .62, t = .33, n = min(79, q.price), u = n % 10 / 10, v = 1 - (Math.floor(n / 10) + 1) / 8; bp.set([x - w, y0, z + t, x + w, y0, z + t, x + w, y0 + h * .8, z, x - w, y0 + h * .8, z], i * 12); bu.set([u, v, u + .1, v, u + .1, v + .125, u, v + .125], i * 8); for (let k = 0; k < 4; k++) bn.set([0, .57, .82], i * 12 + k * 3); }); bg.setDrawRange(0, l.length * 6); for (const a of ['position', 'normal', 'uv']) bg.attributes[a].needsUpdate = true; boards.visible = l.length > 0; }
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const drop = e => { root.remove(e.g); };
  return {
    root,
    /** A new room: nothing pops in or bursts, what lies there simply lies there. */
    room(k) { for (const e of live.values()) drop(e); live.clear(); for (const e of going) drop(e); going.length = 0; kind = k || ''; first = true; sign = ''; if (boards) { bg.setDrawRange(0, 0); boards.visible = false; } },
    /** Everything the kit ever draws, once, so that its programs link behind the first card. */
    warm() { if (!sheet) paint(); const g = new THREE.Group(); g.add(new THREE.Mesh(bg, boardMat)); { const m = mesh(model({ kind: 'scrap', i: 1 }), mat); lineFor(m, lines[0]); g.add(m); } g.visible = false; return g; },
    sync(things, dt, t, fx, tanks = []) {
      stamp++; for (const q of things || []) { let e = live.get(q.id); if (e && (e.kind !== q.kind || e.i !== q.i && q.kind !== 'scrap')) { drop(e); live.delete(q.id); e = null; }
        if (!e) { const b = base(q, gradeOf(q)), g = new THREE.Group(), m = mesh(model(q), mat), s = b.geo ? mesh(b.geo, mat) : null; g.add(m); if (s) { s.scale.setScalar(b.type === 'none' ? 1 : 1.18); g.add(s); } const gr = gradeOf(q) ?? 4, line = lineFor(m, lines[gr]); m.renderOrder = 2; g.position.set(q.x, 0, q.y); root.add(g); e = { g, m, s, line, gr, near: 0, h: b.h * (b.type === 'none' ? 1 : 1.18), type: b.type, kind: q.kind, i: q.i, seen: 0, age: first ? 9 : 0, seed: hash(q.id * 3.1 + q.x) * 6, off: false }; live.set(q.id, e); }
        e.seen = stamp; e.age += dt; e.x = q.x; e.y = q.y; e.price = q.price; e.g.position.set(q.x, 0, q.y); if (!!q.off !== e.off) { e.off = !!q.off; e.m.material = e.off ? faint : mat; e.line.visible = !e.off; if (e.s) e.s.material = e.off ? faint : mat; }
        const pop = min(1, e.age / .25), loose = e.type === 'none' && !LISTS[q.kind], hold = q.hold || 0; let d = 9; for (const o of tanks) if (o.alive && o.slot >= 0) d = min(d, Math.hypot(o.x - q.x, o.y - q.y)); e.near += ((d < 1.9 ? 1 : 0) - e.near) * min(1, dt * 7); const quick = .5 + .5 * sin(t * 7); e.m.position.y = (loose ? .012 : e.type === 'none' ? .035 : e.h) + .1 * hold; e.m.rotation.y = e.seed * (q.kind === 'w' ? .2 : 1); e.m.scale.setScalar(max(.01, pop * (2 - pop)) * (loose ? q.price ? 1.6 : 1.72 : 1) * (1 + e.near * (.05 + .05 * quick)));
        fx.glyph(fx.G_DOT, q.x, .019, q.y, loose ? .7 : .95, NONE, 0, .5, .5);
        if (hold > .02) fx.glyph(fx.G_HOLD, q.x, .03, q.y, 1.0, CHALK, 1, min(1, hold), 1); }
      for (const [id, e] of live) if (e.seen !== stamp) { live.delete(id); going.push(e); e.t = .22; if (fx) { fx.smoke(e.x, .15, e.y, 5, .7, .3, .8, fx.C.dust, .35, .3); } }
      for (let i = going.length - 1; i >= 0; i--) { const e = going[i]; e.t -= dt; const k = max(.01, e.t / .22); e.g.scale.setScalar(k); e.m.position.y += dt * 2.4; if (e.t <= 0) { drop(e); going.splice(i, 1); } }
      hang(things || []); first = false;
    },
    stats: () => ({ models: models.size, bases: bases.size }),
    dispose() { scene.remove(root); for (const g of models.values()) g.dispose(); for (const b of bases.values()) b.geo?.dispose(); bg.dispose(); for (const m of lines) m.dispose(); boardMat.dispose(); sheet?.dispose(); mat.dispose(); faint.dispose(); },
  };
}
const NONE = new THREE.Color(0), CHALK = new THREE.Color(0xe8dcb8);
