// What lies on the floor of The Long Below: guns, passive arms and items as the very parts they become on a tank (js/gear.js), scrap, armour, shells, keys and lives,
// what they lie on (altar, trestle, plinth, chest), a small enamel tag in the colour of the rarity, a painted board with the price, and a mark that fills while a hull waits on them.
// One material for all of it (the tanks' own, so nothing new compiles); geometry is made once per kind and kept.
import * as THREE from 'three';
import { GUNS, PASSIVES, ITEMS, RARITY } from './items.js';
import { looseArrays } from './gear.js';
import { PI, TAU, sin, cos, min, max, hash, C, prism, ngon, box, lathe, cyl, ball, Kit, ironMaterial, lineMat, lineFor } from './kit.js';
import { OUT, PREMUL } from './fx.js';

const WAX = 0xe6d9b4, STEEL = 0xb9b4a6, BONE = 0xd8caa0, OAK = 0x6b4527, PALE = 0x8a7a5c, CLOTH = 0x4a1c16, STONE = 0x6e685c, DARK = 0x15120f, GOLD = 0xd9a83a, SOOT = 0x2a2522;
const LISTS = { w: GUNS, p: PASSIVES, r: ITEMS }, GLOW = 0xffb060;
class PKit extends Kit { constructor() { super(GLOW, []); } add(g, c, o = {}) { return super.add(g, c, { ao: false, ...o }); } }
const bx = (k, w, h, d, c, x, y, z, r = [0, 0, 0], o) => k.add(box(w, h, d, { c: min(.014, h * .3) }), c, { p: [x, y, z], r, ...o });
const flame = (k, x, y, z, h) => k.add(lathe([[0, 0], [h * .3, h * .16], [h * .27, h * .4], [h * .1, h * .74], [0, h]], 6), 0xffd488, { p: [x, y, z], g: 1.25, tip: 0xff4a10 });
const candle = (k, x, y, z, h) => { k.add(cyl(.035, .03, h, 7), WAX, { p: [x, y, z] }); k.add(cyl(.06, .04, .015, 7), WAX, { p: [x, y, z] }); flame(k, x, y + h, z, .1); };
const shell = (k, x, y, z, s = 1, r = [0, 0, 0]) => k.group([x, y, z], r, q => { q.add(cyl(.06, .06, .2, 9), 0x9a7434); q.add(cyl(.066, .066, .025, 9), 0x6a4e28); q.add(lathe([[.056, .2], [.05, .28], [.026, .36], [0, .39]], 9), 0x8a4a2c); }, s);

// ---------------------------------------------------------------- the plain finds. n = how much
const FINDS = {
  scrap(k, n) { const m = n > 5 ? 9 : n > 2 ? 6 : 4; for (let i = 0; i < m; i++) { const a = i * 2.4, r = i ? .08 + .16 * Math.sqrt(i / m) : 0, x = cos(a) * r, z = sin(a) * r, y = .02 + hash(i) * .05, t = [hash(i + 3) * .7, a, hash(i + 5) * .7], c = [0x8a7a62, 0x9a5a30, STEEL, C.brass][i % 4];
      if (i % 3 === 0) { k.group([x, y + .03, z], t, q => { for (let j = 0; j < 8; j++) q.add(box(.03, .035, .035, { c: .004 }), c, { p: [cos(j * TAU / 8) * .085, 0, sin(j * TAU / 8) * .085], r: [0, -j * TAU / 8, 0] }); q.add(cyl(.075, .075, .032, 12), c); q.add(cyl(.026, .026, .036, 7), DARK); }); }
      else if (i % 3 === 1) k.add(prism(ngon(.055, 6), .045, { c: .008 }), c, { p: [x, y, z], r: t }); else k.add(box(.19, .02, .1, { c: .004 }), c, { p: [x, y + .02, z], r: t }); } },
  armor(k) { k.group([0, .02, 0], [0, 0, 0], q => { q.add(prism([[-.2, -.24], [.2, -.24], [.25, 0], [.2, .24], [-.2, .24], [-.25, 0]], .06, { c: .016 }), 0x78828a); q.add(box(.05, .03, .46, { c: .006 }), STEEL, { p: [0, .055, 0] }); q.rivets([[-.15, -.18], [.15, -.18], [-.18, 0], [.18, 0], [-.15, .18], [.15, .18]].map(([a, b]) => [a, .06, b]), C.brass, .024); }); k.group([.06, .09, .05], [.12, .5, .06], q => { q.add(prism([[-.16, -.2], [.16, -.2], [.2, 0], [.16, .2], [-.16, .2], [-.2, 0]], .05, { c: .014 }), 0x929aa0); q.rivets([[-.12, -.15], [.12, -.15], [-.12, .15], [.12, .15]].map(([a, b]) => [a, .05, b]), C.brass, .022); }); },
  spare(k, n) { const m = max(2, min(4, n + 1)); for (let i = 0; i < m; i++) shell(k, (i - (m - 1) / 2) * .15, .02, 0, 1); bx(k, m * .15 + .04, .04, .17, OAK, 0, 0, 0); bx(k, m * .15 + .04, .03, .03, 0x7a5a34, 0, .12, .075); bx(k, m * .15 + .04, .03, .03, 0x7a5a34, 0, .12, -.075); },
  key(k) { k.group([0, .05, 0], [PI / 2 - .5, 0, 0], q => { const c = 0xd8b45a, d = 0xa87c34; q.add(new THREE.TorusGeometry(.105, .026, 6, 14), c, { p: [0, .38, 0], g: .1 }); for (let i = 0; i < 3; i++) q.add(new THREE.TorusGeometry(.04, .014, 5, 9), d, { p: [cos(i * TAU / 3 + PI / 2) * .105, .38 + sin(i * TAU / 3 + PI / 2) * .105, 0] }); q.add(cyl(.026, .024, .36, 8), c, { p: [0, -.07, 0], g: .1 }); q.add(cyl(.042, .042, .03, 8), d, { p: [0, .24, 0] }); q.add(box(.13, .035, .03, { c: .004 }), c, { p: [.07, -.05, 0] }); q.add(box(.1, .035, .03, { c: .004 }), c, { p: [.055, .02, 0] }); q.add(box(.03, .07, .03, { c: .004 }), c, { p: [.12, -.05, 0] }); }, 1.15); },
  life(k) { k.add(cyl(.12, .15, .05, 8), C.ironDark); k.light(cyl(.09, .09, .19, 8), { p: [0, .06, 0], c: 0xffb050, g: 1.6 }); flame(k, 0, .08, 0, .17); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; k.add(cyl(.013, .013, .2, 4), C.iron, { p: [cos(a) * .105, .05, sin(a) * .105] }); } k.add(lathe([[.15, 0], [.13, .03], [.05, .1], [.03, .13], [0, .13]], 8), C.iron, { p: [0, .25, 0] }); k.add(new THREE.TorusGeometry(.055, .013, 5, 10), C.brass, { p: [0, .42, 0] }); },
};
// ---------------------------------------------------------------- what it lies on: [height of the thing, maker]
const BASES = {
  altar: [.5, k => { bx(k, .84, .07, .6, SOOT, 0, 0, 0); bx(k, .66, .3, .42, 0x6b6058, 0, .06, 0); bx(k, .82, .07, .56, 0xa5977e, 0, .36, 0); bx(k, .3, .012, .58, CLOTH, 0, .425, 0); bx(k, .3, .22, .012, CLOTH, 0, .21, .286, [0, 0, 0]); bx(k, .3, .02, .014, 0xa08a5c, 0, .23, .293); for (const [x, z, h] of [[-.34, -.2, .13], [-.28, .19, .07], [.35, -.19, .09], [.3, .2, .12]]) candle(k, x, .43, z, h); // a bowl for what it costs
    k.add(lathe([[0, .01], [.06, 0], [.085, .035], [.075, .035], [.05, .018], [0, .018]], 9), BONE, { p: [-.2, .43, .02] }); }],
  trestle: [.4, k => { for (const s of [-1, 1]) { bx(k, .05, .3, .05, OAK, s * .3, 0, -.17, [.1, 0, 0]); bx(k, .05, .3, .05, OAK, s * .3, 0, .17, [-.1, 0, 0]); bx(k, .04, .04, .36, OAK, s * .3, .12, 0); } for (let i = 0; i < 3; i++) bx(k, .84, .035, .165, i & 1 ? 0x7a5a38 : 0x86653e, 0, .29, (i - 1) * .175, [0, (i - 1) * .02, 0]); bx(k, .5, .012, .5, 0x5a2a22, 0, .325, 0); bx(k, .5, .14, .012, 0x5a2a22, 0, .19, .262); }],
  plinth: [.5, k => { k.add(prism(ngon(.42, 8, PI / 8), .08, { c: .02 }), STONE); k.add(lathe([[.28, 0], [.24, .06], [.22, .24], [.3, .32], [0, .32]], 8), 0x857c6c, { p: [0, .08, 0] }); k.add(prism(ngon(.36, 8, PI / 8), .06, { c: .018 }), 0x9a907c, { p: [0, .38, 0] }); for (let i = 0; i < 4; i++) bx(k, .05, .05, .02, C.brass, cos(i * PI / 2 + PI / 4) * .23, .2, sin(i * PI / 2 + PI / 4) * .23, [0, -i * PI / 2 + PI / 4, 0]); }],
  chest: [.36, k => { const o = 0x5c3f26; bx(k, .76, .26, .05, o, 0, 0, .22); bx(k, .76, .26, .05, o, 0, 0, -.22); for (const s of [-1, 1]) { bx(k, .05, .26, .42, o, s * .355, 0, 0); bx(k, .05, .28, .52, C.iron, s * .22, 0, 0); } bx(k, .7, .2, .4, DARK, 0, .01, 0); k.add(ball(.16, 7, 5), 0x8a7a5c, { p: [-.15, .16, 0], s: [1.2, .5, 1] }); k.add(ball(.16, 7, 5), 0x7a6a4c, { p: [.16, .15, .02], s: [1.2, .5, 1] }); // straw, and the lid thrown back
    k.group([0, .27, -.25], [-1.95, 0, 0], q => { bx(q, .78, .05, .46, o, 0, 0, .23); for (const s of [-1, 1]) bx(q, .05, .065, .47, C.iron, s * .22, 0, .23); }); bx(k, .12, .12, .03, C.brass, 0, .13, .245); }],
  none: [.13, () => {}],
};
const SPIN = { scrap: .5, armor: .7, spare: .7, key: .9, life: .6 };
const tag = (k, grade, [x, y, z]) => k.group([x, y, z], [-.6, 0, 0], q => { const c = RARITY[grade].color; q.add(cyl(.006, .006, .07, 4), C.brass, { p: [0, .055, 0] }); q.add(prism(ngon(.075, 4), .02, { c: .004 }), C.brass, { p: [0, 0, -.012], r: [PI / 2, 0, 0] }); q.add(prism(ngon(.056, 4), .02, { c: .004 }), c, { p: [0, 0, -.002], r: [PI / 2, 0, 0], g: .45 }); }, 1.35);

export function createPickups(scene) {
  const mat = ironMaterial({ roughness: .6 }), faint = ironMaterial(); mat.color.setScalar(1.75); mat.userData.uRim.value = 1.15; faint.color.setScalar(.35); faint.userData.uGlow.value = .25;
  const models = new Map(), bases = new Map(), live = new Map(), going = []; let kind = '', boards = null, sign = '', stamp = 0, first = true;
  const root = new THREE.Group(); scene.add(root);
  /* What may be taken wears a thin bright outline in the colour of its rarity (bone for plain finds) and stands in a shaft of the same light. Foes and mines wear neither:
     a foe's outline is black, a mine is low, red and without a shaft. All shafts are one draw. */
  const TINT = [0xffe2ae, 0x4fb4ff, 0xc060ff, 0xffa01e].map(c => new THREE.Color(c).multiplyScalar(1.5)).concat(new THREE.Color(0xf4e2b8).multiplyScalar(1.1)), lines = TINT.map((c, i) => lineMat(.034, c.clone().multiplyScalar(i < 4 ? .9 : 1.1))), SHAFTS = 24; // the colours of RARITY as light: cleaner, so that they hold on snow, sand and soot
  const shaft = new THREE.InstancedMesh(beam(), new THREE.ShaderMaterial({ ...PREMUL, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying float vH, vF, vK; varying vec3 vC; void main(){ vK = length(position.xz) < .2 ? .62 : .2; vH = position.y / 2.4; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(p.xyz))); vC = instanceColor; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying float vH, vF, vK; varying vec3 vC; void main(){ float a = pow(1. - vH, 1.3) * smoothstep(0., .5, vF) * vK; gl_FragColor = vec4(vC * a, min(1., a * 1.15)); ${OUT} }` }), SHAFTS); shaft.frustumCulled = false; shaft.renderOrder = 1; shaft.setColorAt(0, TINT[0]); shaft.count = 0; root.add(shaft); const SM = new THREE.Matrix4(), SC = new THREE.Color(); let shafts = 0;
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
    const k = new PKit(); BASES[type][1](k); if (grade !== null) type === 'none' ? (k.add(prism(ngon(.64, 10), .05, { c: .02 }), 0x2a2622), k.add(prism(ngon(.56, 12), .014, { c: .004 }), 0x0c0a0e, { p: [0, .05, 0] }), k.add(new THREE.TorusGeometry(.55, .024, 4, 28).rotateX(PI / 2), RARITY[grade].color, { p: [0, .066, 0], g: 1.1 }), tag(k, grade, [0, .13, .58])) : tag(k, grade, { altar: [.27, .3, .3], trestle: [.33, .23, .27], plinth: [0, .4, .36], chest: [.2, .16, .27] }[type]);
    b = { h: BASES[type][0], type, geo: k.d.position.length ? geo(k.d) : null }; bases.set(id, b); return b;
  }
  const gradeOf = q => LISTS[q.kind] ? q.grade ?? LISTS[q.kind][q.i]?.rarity ?? 0 : null;
  // ---- price boards: numbers painted on one sheet, all boards of the room in one draw
  let sheet = null; const CW = 96, CH = 64, boardMat = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  function paint() { const c = document.createElement('canvas'); c.width = CW * 10; c.height = CH * 8; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let n = 0; n < 80; n++) { const x = n % 10 * CW, y = Math.floor(n / 10) * CH; g.fillStyle = '#5b4027'; g.fillRect(x, y, CW, CH); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${hash(n * 9 + i) < .5 ? '20,12,6' : '150,112,70'},${.1 + hash(i + n) * .16})`; g.fillRect(x, y + hash(n * 3 + i) * CH, CW, 1 + hash(i) * 5); } g.strokeStyle = '#1c120a'; g.lineWidth = 5; g.strokeRect(x + 2, y + 2, CW - 4, CH - 4);
      const s = String(n); g.fillStyle = '#efe2bd'; g.font = 'bold 46px Georgia,serif'; g.fillText(s, x + CW * (s.length > 1 ? .4 : .38), y + CH * .54); g.save(); g.translate(x + CW * .81, y + CH * .52); g.fillStyle = '#c9a24a'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(cos(i * PI / 3) * 11, sin(i * PI / 3) * 11); g.fill(); g.fillStyle = '#5b4027'; g.beginPath(); g.arc(0, 0, 4.6, 0, 7); g.fill(); g.restore(); }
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
    warm() { if (!sheet) paint(); const g = new THREE.Group(); g.add(new THREE.Mesh(bg, boardMat)); { const m = mesh(model({ kind: 'scrap', i: 1 }), mat); lineFor(m, lines[0]); g.add(m); } { const m = new THREE.InstancedMesh(shaft.geometry, shaft.material, 1); m.setColorAt(0, TINT[0]); g.add(m); } g.visible = false; return g; },
    sync(things, dt, t, fx, tanks = []) {
      stamp++; shafts = 0; for (const q of things || []) { let e = live.get(q.id); if (e && (e.kind !== q.kind || e.i !== q.i && q.kind !== 'scrap')) { drop(e); live.delete(q.id); e = null; }
        if (!e) { const b = base(q, gradeOf(q)), g = new THREE.Group(), m = mesh(model(q), mat), s = b.geo ? mesh(b.geo, mat) : null; g.add(m); if (s) { s.scale.setScalar(b.type === 'none' ? 1 : 1.18); g.add(s); } const gr = gradeOf(q) ?? 4, line = lineFor(m, lines[gr]); m.renderOrder = 2; g.position.set(q.x, 0, q.y); root.add(g); e = { g, m, s, line, gr, near: 0, h: b.h * (b.type === 'none' ? 1 : 1.18), type: b.type, kind: q.kind, i: q.i, seen: 0, age: first ? 9 : 0, seed: hash(q.id * 3.1 + q.x) * 6, off: false }; live.set(q.id, e); }
        e.seen = stamp; e.age += dt; e.x = q.x; e.y = q.y; e.price = q.price; e.g.position.set(q.x, 0, q.y); if (!!q.off !== e.off) { e.off = !!q.off; e.m.material = e.off ? faint : mat; e.line.visible = !e.off; if (e.s) e.s.material = e.off ? faint : mat; }
        const pop = min(1, e.age / .25), loose = e.type === 'none' && !LISTS[q.kind], hold = q.hold || 0; let d = 9; for (const o of tanks) if (o.alive && o.slot >= 0) d = min(d, Math.hypot(o.x - q.x, o.y - q.y)); e.near += ((d < 1.9 ? 1 : 0) - e.near) * min(1, dt * 7); const beat = .5 + .5 * sin(t * 2.2 + e.seed), quick = .5 + .5 * sin(t * 7), glow = e.off ? 0 : (.72 + .28 * beat) * (1 - e.near) + (1 + .55 * quick) * e.near, C = TINT[e.gr]; e.m.position.y = e.h * (loose ? .5 : 1) + .045 * sin(t * 1.7 + e.seed) + .16 * hold; e.m.rotation.y = e.seed * (q.kind === 'w' ? .2 : 1) + t * (SPIN[q.kind] || .55) * (e.off ? 0 : 1); e.m.scale.setScalar(max(.01, pop * (2 - pop)) * (loose ? q.price ? 1.6 : 1.72 : 1) * (1 + e.near * (.05 + .05 * quick)));
        fx.glyph(fx.G_DOT, q.x, .019, q.y, loose ? 1.05 : e.gr ? 1.35 : 1.6, NONE, 0, .5, .88); if (glow) { fx.glyph(fx.G_POOL, q.x, .021, q.y, loose ? .85 : e.gr ? 1.75 : 1.4, C, (loose ? 1.05 : .7) * glow); if (!loose) { if (e.type !== 'none') fx.glyph(fx.G_RING, q.x, .023, q.y, .92 + .03 * beat, C, .38 * glow); if (e.gr < 4 && Math.random() < dt * (2 + e.gr)) fx.embers(q.x + Math.random() - .5, e.h + .2, q.y + Math.random() - .5, 1, .25, C); } // dark ground close by, light beyond it, a spark now and then
          if (shafts < SHAFTS) { const w = loose ? .5 : 1, a = pop * glow * (e.gr ? 1 : .85); shaft.setMatrixAt(shafts, SM.makeScale(w, loose ? .45 : 1, w).setPosition(q.x, e.h * .4, q.y - (loose ? .16 : .3))); shaft.setColorAt(shafts++, SC.copy(C).multiplyScalar(a)); } }
        if (hold > .02) fx.glyph(fx.G_HOLD, q.x, .03, q.y, 1.0, CHALK, 1, min(1, hold), 1); }
      shaft.count = shafts; shaft.visible = shafts > 0; if (shafts) { shaft.instanceMatrix.needsUpdate = true; shaft.instanceColor.needsUpdate = true; }
      for (const [id, e] of live) if (e.seen !== stamp) { live.delete(id); going.push(e); e.t = .22; if (fx) { fx.embers(e.x, e.h + .1, e.y, e.type === 'none' ? 6 : 14, .9, fx.C.hot); if (e.type !== 'none') fx.smoke(e.x, .15, e.y, 5, .7, .3, .8, fx.C.dust, .35, .3); } }
      for (let i = going.length - 1; i >= 0; i--) { const e = going[i]; e.t -= dt; const k = max(.01, e.t / .22); e.g.scale.setScalar(k); e.m.position.y += dt * 2.4; if (e.t <= 0) { drop(e); going.splice(i, 1); } }
      hang(things || []); first = false;
    },
    stats: () => ({ models: models.size, bases: bases.size }),
    dispose() { scene.remove(root); for (const g of models.values()) g.dispose(); for (const b of bases.values()) b.geo?.dispose(); bg.dispose(); shaft.geometry.dispose(); shaft.material.dispose(); shaft.dispose(); for (const m of lines) m.dispose(); boardMat.dispose(); sheet?.dispose(); mat.dispose(); faint.dispose(); },
  };
}
/** A wide veil with a slim bright core in it. */
function beam() { const p = [], n = [], ix = [], ring = (r0, r1, h) => { const o = p.length / 3; for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU; p.push(cos(a) * r0, 0, sin(a) * r0, cos(a) * r1, h, sin(a) * r1); n.push(cos(a), 0, sin(a), cos(a), 0, sin(a)); if (i < 18) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } }; ring(.55, .62, 1.5); ring(.08, .15, 2.4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; }
const NONE = new THREE.Color(0), LIT = new THREE.Color(0xffc98a), CHALK = new THREE.Color(0xe8dcb8);
