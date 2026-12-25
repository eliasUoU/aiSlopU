// GRAVETREAD flags and vehicle markings. Nations are told by plain colours and plain marks: a Balkenkreuz on red, white and black; a gold star on red; a red disc on white;
// a white sabre on green; green, white and red; a white star. Never (dev/REALISM.md): party or unit signs, runes, eagles, hammer and sickle, sun rays, script, coats of arms.
import * as THREE from 'three';
import { rng } from './props.js';

const { sin, cos, min, max, abs, floor, hypot, PI } = Math, TAU = PI * 2;
const pathOf = (g, p, close = true) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); };
const poly = (g, p, c) => { g.fillStyle = c; pathOf(g, p); g.fill(); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

/* ================= the marks, as outlines in a square from -1 to 1, y up. Cloth and paint both use them ================= */
const star5 = (R = 1, x = 0, y = 0) => Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i / 10 * TAU, r = i & 1 ? R * .382 : R; return [x + cos(a) * r, y + sin(a) * r]; });
const plus = (w, L) => [[-w, L], [w, L], [w, w], [L, w], [L, -w], [w, -w], [w, -L], [-w, -L], [-w, -w], [-L, -w], [-L, w], [-w, w]];
const circle = (r, n = 20) => Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * r, sin(i / n * TAU) * r]);
/** A curved blade lying flat, edge down, with guard and grip at the left. */
const sabre = () => { const a = [], b = []; for (let i = 0; i <= 12; i++) { const t = i / 12, x = -.62 + t * 1.6, y = -.16 * sin(t * PI * .92) + .2 * t * t, w = .075 * (1 - t ** 5) + .004; a.push([x, y + w]); b.unshift([x, y - w * .9]); } return [[...a, ...b], [[-.68, .2], [-.6, .2], [-.6, -.2], [-.68, -.2]], [[-.98, .06], [-.68, .06], [-.68, -.055], [-.94, -.06], [-1, -.13], [-1.04, -.05]]]; };
/** Tactical numbers, painted through a stencil: bars [x0, y0, x1, y1] of a block figure. */
const BARS = { a: [-.4, .76, .4, 1], b: [.14, 0, .4, 1], c: [.14, -1, .4, 0], d: [-.4, -1, .4, -.76], e: [-.4, -1, -.14, 0], f: [-.4, 0, -.14, 1], g: [-.4, -.12, .4, .12] };
const FIGURE = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const number = (n, c) => [...String(n)].flatMap((q, i, l) => [...FIGURE[q]].map(k => { const [a, b, e, f] = BARS[k]; return [c, [[a, b], [e, b], [e, f], [a, f]].map(([x, y]) => [(x + (i - (l.length - 1) / 2) * 1.08) * .62, y * .72])]; }));
const WHITE = 0xcbc7b8, BLACK = 0x1c1c1a, RED = 0x9c2a22;
/** What each army paints on its vehicles: [colour, outline] in the order they are laid on. n = a number that changes from vehicle to vehicle. */
const MARK = {
  trench: () => [[BLACK, plus(.5, 1)], [WHITE, plus(.43, 1)], [BLACK, plus(.24, 1)]],
  rime: n => number([214, 132, 305, 241, 126][n % 5], WHITE),
  tide: () => [[WHITE, [[-1, .68], [1, .68], [1, -.68], [-1, -.68]]], [RED, circle(.42)]],
  dune: n => number([21, 34, 52, 47, 63][n % 5], WHITE), pyre: n => number([3, 5, 2, 4, 6][n % 5], WHITE), crew: () => [[WHITE, star5()]],
};
/** The outlines of an army's mark, for decals of plain geometry (js/hulls.js): [[colour, points], ...], y up, about 2 across. */
export const markShapes = (key, n = 0) => (MARK[key] || MARK.crew)(n);
const marks = {};
/** The same as a small transparent picture, 128 square. */
export function markOf(key, n = 0) {
  const id = key + n; if (marks[id]) return marks[id]; const g = canvas(128, 128); g.translate(64, 64); g.scale(58, -58);
  for (const [c, p] of markShapes(key, n)) poly(g, p, '#' + c.toString(16).padStart(6, '0')); return marks[id] = g.canvas;
}

/* ================= the cloth. hang: a long banner on a bar (w < h), otherwise a flag on a pole (hoist at x = 0) ================= */
const put = (g, p, x, y, r, c) => poly(g, p.map(([a, b]) => [x + a * r, y - b * r]), c);
const FIELD = {
  trench(g, w, h, hang) { // red, a white band edged in black, the straight-armed cross on it
    const red = '#8e1f1b', white = '#d3cdbd', blk = '#1a1917', s = min(w, h); g.fillStyle = red; g.fillRect(0, 0, w, h);
    const y0 = hang ? h * .15 : h * .2, b = hang ? h * .34 : h * .6; g.fillStyle = blk; g.fillRect(0, y0 - s * .05, w, b + s * .1); g.fillStyle = white; g.fillRect(0, y0, w, b);
    const x = w * .5, y = y0 + b / 2, r = s * (hang ? .36 : .27); put(g, plus(.5, 1), x, y, r, blk); put(g, plus(.43, 1), x, y, r, white); put(g, plus(.27, 1), x, y, r, blk); },
  rime(g, w, h, hang) { g.fillStyle = '#98231c'; g.fillRect(0, 0, w, h); const s = min(w, h); put(g, star5(), hang ? w / 2 : w * .2, hang ? h * .24 : h * .3, s * (hang ? .27 : .19), '#c79a3c'); },
  tide(g, w, h, hang) { g.fillStyle = '#d6d0c0'; g.fillRect(0, 0, w, h); disc(g, w / 2, hang ? h * .3 : h / 2, min(w, h) * (hang ? .34 : .3), '#a3231f'); },
  dune(g, w, h, hang) { g.fillStyle = '#23603c'; g.fillRect(0, 0, w, h); const s = min(w, h); for (const p of sabre()) put(g, p, w / 2, hang ? h * .3 : h * .52, s * (hang ? .4 : .5), '#d8d4c6'); },
  pyre(g, w, h) { ['#2f6a40', '#d3cdbd', '#9a2a24'].forEach((c, i) => { g.fillStyle = c; g.fillRect(Math.floor(i * w / 3), 0, Math.ceil(w / 3) + 1, h); }); },
  crew(g, w, h, hang) { g.fillStyle = '#3f4630'; g.fillRect(0, 0, w, h); put(g, star5(), w / 2, hang ? h * .3 : h / 2, min(w, h) * .36, '#d3cdbd'); },
};

/* One sheet per army: [0] long banner, [1] pole flag torn at the fly, [2] a flag to throw over things. */
export const SHEET = { w: 840, h: 640, A: [4, 4, 312, 632], B: [324, 4, 512, 308], C: [324, 324, 512, 312] };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
function* cloth(key, w, h, part, seed) {
  const r = rng(seed), g = canvas(w, h), hang = part === 0, R = (a, b) => a + (b - a) * r(), s = min(w, h); g.lineCap = g.lineJoin = 'round';
  (FIELD[key] || FIELD.crew)(g, w, h, hang); yield; const px = max(1, s / 312); // the rest is wear: sun, rain, dirt from the foot upwards
  for (let i = 0; i < 9; i++) { const x = R(0, w), y = R(0, h), q = s * R(.2, .55), k = g.createRadialGradient(x, y, 0, x, y, q), sun = i < 5; k.addColorStop(0, sun ? 'rgba(205,196,172,.13)' : 'rgba(40,34,26,.24)'); k.addColorStop(1, sun ? 'rgba(205,196,172,0)' : 'rgba(40,34,26,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 7; i++) { const x = R(0, w), y = R(-.1, .4) * h, L = h * R(.2, .5); const k = g.createLinearGradient(0, y, 0, y + L); k.addColorStop(0, 'rgba(46,38,28,.16)'); k.addColorStop(1, 'rgba(46,38,28,0)'); g.fillStyle = k; g.fillRect(x, y, s * R(.01, .05), L); }
  { const k = g.createLinearGradient(0, h * .55, 0, h); k.addColorStop(0, 'rgba(70,58,42,0)'); k.addColorStop(1, 'rgba(70,58,42,.34)'); g.fillStyle = k; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < 5; i++) { const x = R(0, w), k = g.createLinearGradient(x - s * .05, 0, x + s * .05, 0), d = R(.05, .12); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(.5, `rgba(0,0,0,${d})`); k.addColorStop(.56, `rgba(255,250,235,${d * .7})`); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - s * .05, 0, s * .1, h); } // creases
  g.strokeStyle = 'rgba(20,16,12,.3)'; g.lineWidth = s * .01; g.strokeRect(s * .02, s * .02, w - s * .04, h - s * .04); yield; // hem
  // a few holes, some rents and a frayed edge
  const cuts = [], blob = (x, y, q, n = 9) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = q * R(.6, 1.15); p.push([x + cos(a) * k, y + sin(a) * k]); } cuts.push(p); };
  for (let i = 0; i < 4; i++) blob(R(.05, .95) * w, R(hang ? .5 : .08, .95) * h, s * R(.008, .02), 7);
  const rent = (x, y, dx, dy, k) => { const n = 7, a = [], b = []; for (let i = 0; i <= n; i++) { const t = i / n, q = k * (1 - t) * R(.5, 1.2), nx = -dy, ny = dx, l = hypot(nx, ny) || 1, j = R(-.35, .35) * k; a.push([x + dx * t + nx / l * (q + j), y + dy * t + ny / l * (q + j)]); b.unshift([x + dx * t - nx / l * (q - j), y + dy * t - ny / l * (q - j)]); } cuts.push([...a, ...b]); };
  if (hang) for (let i = 0; i < 2; i++) rent(R(.08, .92) * w, h * 1.01, R(-.08, .08) * w, -h * R(.04, .1), s * .02); else for (let i = 0; i < (part === 1 ? 3 : 1); i++) rent(w * 1.01, R(.05, .95) * h, -w * R(.06, .16), R(-.05, .05) * h, s * .025);
  g.strokeStyle = 'rgba(30,24,18,.4)'; for (const p of cuts) { g.lineWidth = s * .012; pathOf(g, p); g.stroke(); }
  const m = canvas(w, h); m.fillStyle = '#fff'; m.fillRect(0, 0, w, h); m.globalCompositeOperation = 'destination-out'; for (const p of cuts) { pathOf(m, p); m.fill(); }
  for (let t = 0; t < (hang ? w : h); t += s * .012) { const L = s * R(.004, .02); hang ? m.fillRect(t, h - L - s * .004, s * .008, h) : m.fillRect(w - L, t, w, s * .008); } g.globalCompositeOperation = 'destination-in'; g.drawImage(m.canvas, 0, 0); yield;
  // the weave: warp and weft, slubs, thin places
  for (let y0 = 0; y0 < h; y0 += 160) { const H = min(160, h - y0), im = g.getImageData(0, y0, w, H), d = im.data, st = max(2, 2 * px); for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!d[i + 3]) continue; const a = floor(x / st), b = floor((y + y0) / st), n = sin(a * 127.1 + floor(b / 9) * 31.7) * 43758.5, q = sin(b * 269.5 + floor(a / 9) * 18.3) * 28001.8, k = .84 + (a + b & 1) * .1 + (n - floor(n)) * .13 + (q - floor(q)) * .13; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; } g.putImageData(im, 0, y0); yield; }
  return g.canvas;
}
const sheets = {};
export function* bakeBanners(key) { // kept for the whole session: five small sheets at most
  if (sheets[key]) return sheets[key]; const g = canvas(SHEET.w, SHEET.h); let i = 0; for (const n of ['A', 'B', 'C']) { const [x, y, w, h] = SHEET[n]; g.drawImage(yield* cloth(key, w, h, i, 40 + i * 7 + key.length + key.charCodeAt(0)), x, y); i++; yield; } return sheets[key] = g.canvas;
}
export const flagPicture = (key, hang, w, h) => { const it = cloth(key, w, h, hang ? 0 : 1, 41 + key.charCodeAt(0)); let s; while (!(s = it.next()).done); return s.value; }; // for the sheet in dev/flags.html

const FADE = [.5, .46, .4];
/* Cloth mesh: every banner of an arena in one buffer. f(u, v) -> [x, y, z]; loose(u, v) = how far the wind moves it. */
export class Cloth {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.i = []; }
  add(part, f, { nx = 6, ny = 8, loose = () => 0, tone = 1, v0 = 0, v1 = 1, flip = false } = {}) {
    const [X, Y, w, h] = SHEET[part], b = this.p.length / 3, e = .01, ph = b * .37 % 6.28; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, p = f(u, v), a = f(u + e, v), q = f(u, v + e), A = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], B = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; let n = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]]; const l = hypot(...n) || 1, s = n[1] + n[2] * .6 < 0 ? -1 : 1; this.p.push(...p); this.n.push(...n.map(x => x * s / l)); const k = tone; this.c.push(k, k, k); this.u.push((X + (flip ? 1 - u : u) * w) / SHEET.w, 1 - (Y + (v0 + (v1 - v0) * v) * h) / SHEET.h); this.s.push(loose(u, v), ph + u * 2.2 + v * 3.6); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = b + j * (nx + 1) + i; this.i.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  }
  /* What is left of a flag on a wreck: a rag cut out of one side of the cloth, so that no whole emblem shows, eaten away from its edges, bleached and sooty.
     f as in add(), but u, v run over the rag; the tint takes the army's colour back towards the rust below. */
  rag(key, f, seed) {
    const r = rng(seed), nx = 11, ny = 8, u0 = r() < .5 ? .02 : .5, v0 = r() * .3, b = this.p.length / 3, k = this.i.length, t = FADE, e = []; for (let i = 0; i < 24; i++) e.push(r()); const frame = SHEET.C; SHEET.C = [frame[0] + frame[2] * u0, frame[1] + frame[3] * v0, frame[2] * .48, frame[3] * .68];
    this.add('C', f, { nx, ny, loose: (u, v) => .12 * abs(v - .5) }); SHEET.C = frame; const idx = this.i.splice(k), eat = (a, q) => { const x = a % (nx + 1), y = floor(a / (nx + 1)), m = min(x / nx, 1 - x / nx, y / ny, 1 - y / ny); return m < .16 + (q - .5) * .1 && e[(x * 5 + y * 7) % 24] < .55; };
    for (let i = 0; i < idx.length; i += 3) { const [A, B, C] = [idx[i], idx[i + 1], idx[i + 2]]; if ((eat(A - b, .5) + eat(B - b, .5) + eat(C - b, .5)) < 2 && r() > .05) this.i.push(A, B, C); }
    for (let i = b; i < this.p.length / 3; i++) { const q = .75 + .5 * e[i * 7 % 24]; for (let j = 0; j < 3; j++) this.c[i * 3 + j] = t[j] * q; }
  }
  build() { const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('sway', F(this.s, 2)); g.setIndex(this.i); return g; }
}
export function clothMaterial(uT) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, side: THREE.DoubleSide, alphaTest: .5 });
  m.onBeforeCompile = q => { q.uniforms.uT = uT; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sway; uniform float uT;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw=sin(uT*1.7+sway.y)+.5*sin(uT*2.9+sway.y*1.7); transformed+=vec3(.035,.045,.06)*sw*sway.x;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=normalize(objectNormal+vec3(.3,0.,.35)*cos(uT*1.7+sway.y)*sway.x);'); };
  m.customProgramCacheKey = () => 'gt-cloth'; return m;
}

/* The drawings on the floors and the dark discs under the great ones are gone; render.js still asks for them and gets nothing. */
export function paintRites() {}
export const bakeSeal = () => canvas(2, 2).canvas;
