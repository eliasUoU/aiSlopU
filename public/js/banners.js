// GRAVETREAD banners and sigils: the cloth of the five invented armies and the marks somebody drew on their floors.
// Everything here is made up: own layouts, own emblems, own strokes. No real flag, symbol, rune or star; keep it so (dev/CONTRACT.md, UPDATE 5).
import * as THREE from 'three';
import { rng } from './props.js';
import { drawWaves } from './shore.js';
import { sabrePts, starPts } from './sands.js';

const { sin, cos, min, max, abs, floor, hypot, PI } = Math, TAU = PI * 2;
const pathOf = (g, p, close = true) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); };
const poly = (g, p, c) => { g.fillStyle = c; pathOf(g, p); g.fill(); };
const ink = (g, p, w, c) => { g.strokeStyle = c; g.lineWidth = w; pathOf(g, p, false); g.stroke(); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ringAt = (g, x, y, r, w, c, a = 0, b = TAU) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };

/* ================= the five emblems, drawn in a circle of radius 1; c = mark, d = ground showing through ================= */
export const EMBLEM = {
  trench(g, c, d) { // a nail driven through a cogwheel
    const p = []; for (let i = 0; i < 9; i++) for (const [e, r] of [[-.3, .68], [-.2, .92], [.2, .92], [.3, .68]]) { const a = (i + e) / 9 * TAU; p.push([cos(a) * r, sin(a) * r]); }
    poly(g, p, c); disc(g, 0, 0, .44, d); g.save(); poly(g, [[-.15, -1.12], [.15, -1.12], [.13, .5], [0, 1.28], [-.13, .5]], d); poly(g, [[-.27, -1.3], [.27, -1.3], [.27, -1.12], [.08, -1.06], [.07, .5], [0, 1.18], [-.07, .5], [-.08, -1.06], [-.27, -1.12]], c); g.restore(); },
  rime(g, c, d) { // antlers round a lantern
    for (const s of [-1, 1]) { g.strokeStyle = c; g.lineWidth = .13; g.beginPath(); g.moveTo(s * .16, .62); g.bezierCurveTo(s * .95, .55, s * 1.15, -.25, s * .66, -.98); g.stroke(); for (const [x, y, u, v] of [[.78, .22, 1.2, .1], [.92, -.18, 1.28, -.42], [.86, -.55, 1.1, -.92], [.84, -.3, .52, -.5]]) ink(g, [[s * x, y], [s * u, v]], .1, c); }
    poly(g, [[-.2, -.36], [.2, -.36], [.3, .42], [-.3, .42]], c); poly(g, [[-.36, .42], [.36, .42], [.3, .6], [-.3, .6]], c); poly(g, [[-.3, -.36], [0, -.62], [.3, -.36]], c); ringAt(g, 0, -.72, .1, .06, c); poly(g, [[0, -.2], [.13, .12], [0, .3], [-.13, .12]], d); },
  tide(g, c, d) { // a knot over a wave line
    const P = t => [.86 * cos(3 * t + .5), -.36 + .56 * cos(2 * t + .9)], n = 132, s = []; for (let i = 0; i < n; i++) s.push([cos(5 * i / n * TAU + .4), i]); s.sort((a, b) => a[0] - b[0]);
    g.lineCap = 'butt'; for (const [, i] of s) { const q = [P((i - .7) / n * TAU), P((i + .5) / n * TAU), P((i + 1.7) / n * TAU)]; ink(g, q, .25, d); ink(g, q, .145, c); } g.lineCap = 'round';
    for (const [y, L] of [[.62, 1.05], [.9, .62]]) { const w = []; for (let i = 0; i <= 40; i++) { const x = -L + i / 20 * L; w.push([x, y + .085 * sin(x * 9)]); } ink(g, w, .1, c); } },
  dune(g, c, d) { // two sabres back to back, standing on their hilts; their points close into a gate over an eight-rayed star
    for (const e of [-1, 1]) { g.save(); g.translate(e * .5, .78); g.scale(e, 1); g.rotate(-PI / 2 + .3); poly(g, sabrePts(1.98, .23, -.98, 14), c); g.restore(); g.save(); g.translate(e * .5, .78); g.rotate(e * .16); poly(g, [[-.27, -.05], [.27, -.05], [.2, .06], [-.2, .06]], c); poly(g, [[-.065, .06], [.065, .06], [.05, .34], [-.05, .34]], c); disc(g, 0, .39, .095, c); g.restore(); }
    g.save(); g.translate(0, .02); poly(g, starPts(.42, 8, .6, PI / 8), c); poly(g, starPts(.2, 4, .5), d); g.restore(); for (const y of [.62, .8, .98]) poly(g, [[0, y - .07], [.06, y], [0, y + .07], [-.06, y]], c); },
  pyre(g, c, d) { // a crucible wearing a crown
    poly(g, [[-.78, -.12], [.62, -.12], [.98, -.26], [.8, .06], [.7, .1], [.46, .86], [-.46, .86], [-.7, .1], [-.86, .04]], c); poly(g, [[-.6, .16], [.56, .16], [.53, .26], [-.57, .26]], d); for (const s of [-1, 1]) poly(g, [[s * .28, .86], [s * .5, .86], [s * .6, 1.1], [s * .42, 1.1]], c);
    poly(g, [[-.62, -.3], [-.74, -.94], [-.4, -.62], [-.24, -1.12], [0, -.66], [.24, -1.12], [.4, -.62], [.74, -.94], [.62, -.3]], c); for (const x of [-.36, 0, .36]) disc(g, x, -.44, .06, d); for (const [x, y] of [[-.74, -1], [-.24, -1.18], [.24, -1.18], [.74, -1]]) disc(g, x, y, .075, c); disc(g, -.02, .52, .13, d); disc(g, -.02, .52, .06, c); },
};
const badge = (g, key, x, y, r, c, d) => { g.save(); g.translate(x, y); g.scale(r, r); g.lineCap = g.lineJoin = 'round'; EMBLEM[key](g, c, d); g.restore(); };

/* ================= five layouts. hang: a long banner on a bar (w < h), otherwise a flag on a pole (hoist at x = 0) ================= */
const FIELD = {
  trench(g, w, h, hang) { // field grey, a tallow wedge driven down it, edged in oxblood, a crenellated foot; on poles the wedge becomes a battlement
    const bg = '#3d4236', wax = '#b09c68', ox = '#6a2219', blk = '#1d1b17', moss = '#38452c'; g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (hang) { poly(g, [[0, 0], [w, 0], [w * .5, h * .9]], ox); poly(g, [[w * .16, 0], [w * .84, 0], [w * .5, h * .74]], wax); }
    else { const edge = (x, t) => { const p = [[0, 0]]; for (let i = 0; i < 7; i++) { const q = x + (i & 1 ? 0 : t); p.push([q, i * h / 7], [q, (i + 1) * h / 7]); } return [...p, [0, h]]; }; poly(g, edge(w * .47, w * .07), ox); poly(g, edge(w * .43, w * .07), wax); } // the wall they hold, as a battlement
    const n = 5, u = hang ? w / (n * 2 - 1) : h / (n * 2 - 1); g.fillStyle = blk; if (hang) { g.fillRect(0, h * .955, w, h * .045); for (let i = 0; i < n; i++) g.fillRect(i * 2 * u, h * .92, u, h * .04); } else { g.fillRect(w * .965, 0, w * .035, h); for (let i = 0; i < n; i++) g.fillRect(w * .93, i * 2 * u, w * .04, u); }
    hang ? badge(g, 'trench', w * .5, h * .25, w * .235, moss, wax) : badge(g, 'trench', w * .235, h * .5, h * .25, moss, wax); },
  rime(g, w, h, hang) { // old madder, torn ice standing along its foot, a band of slate under the bar
    const red = '#74271f', pale = '#c3c4b6', sl = '#3c4a53', s = hang ? w : h * 1.15, b = hang ? h * .07 : h * .13, f = hang ? h * .8 : h * .76; g.fillStyle = red; g.fillRect(0, 0, w, h); g.fillStyle = sl; g.fillRect(0, 0, w, b); g.fillStyle = pale; g.fillRect(0, b, w, s * .025);
    const n = hang ? 13 : 21, u = w / n, base = f + s * .17; for (let i = 0; i < n; i++) { const x = (i + .5) * u, k = .06 + ((i * 7) % 5) * .038 + ((i * 3) % 4) * .022, t = base - s * k, l = ((i * 5) % 3 - 1) * u * .35; poly(g, [[x - u * .5, base + 2], [x + l, t], [x + u * .5, base + 2]], pale); if (i % 4 === 1) ink(g, [[x + l, t + s * .01], [x + l * 1.6, t - s * .07]], s * .011, pale); } g.fillStyle = pale; g.fillRect(0, base, w, h); g.fillStyle = '#74271f'; for (let i = 0; i < 4; i++) g.fillRect(w * (.06 + i * .25), base + s * (.03 + (i % 2) * .025), w * .15, s * .012); g.fillStyle = sl; g.fillRect(0, h - s * .06, w, s * .06);
    badge(g, 'rime', w * (hang ? .5 : .34), hang ? h * .42 : h * .4, s * (hang ? .29 : .2), pale, red); },
  tide(g, w, h, hang) { // two waters under a rust hoist: verdigris over indigo, a running wave between them, the lower one in rows of arcs
    const a = '#4d7168', b = '#20304a', rust = '#84472a', pale = '#c2bb97', y0 = h * (hang ? .6 : .66), s = min(w, h); g.fillStyle = a; g.fillRect(0, 0, w, h); const wave = (y, A) => { const p = []; for (let i = 0; i <= 60; i++) p.push([i / 60 * w, y + A * (abs(sin(i / 60 * PI * (hang ? 2.5 : 4))) * 2 - 1)]); return p; };
    poly(g, [...wave(y0, s * .05), [w, h], [0, h]], b); drawWaves(g, 0, y0 + s * .1, w, h, s * (hang ? .125 : .11), '#8f9c94', b); ink(g, wave(y0, s * .05), s * .035, pale);
    g.fillStyle = rust; if (hang) { g.fillRect(0, 0, w * .11, h); g.fillRect(w * .89, 0, w * .11, h); } else g.fillRect(0, 0, w * .13, h); g.fillStyle = pale; for (let i = 0; i < (hang ? 13 : 7); i++) { const y = (i + .5) * h / (hang ? 13 : 7); disc(g, hang ? w * .055 : w * .065, y, s * .02, pale); if (hang) disc(g, w * .945, y, s * .02, pale); }
    badge(g, 'tide', w * (hang ? .5 : .56), h * (hang ? .33 : .36), s * (hang ? .31 : .29), pale, a); },
  dune(g, w, h, hang) { // deep green, framed by a plait of bone and a row of lozenges, two swallow tails
    const green = '#1d5a3b', deep = '#123a27', bone = '#d3c7a4', brass = '#a07a38', s = min(w, h), u = s / 14; g.fillStyle = green; g.fillRect(0, 0, w, h); const cx = w * (hang ? .5 : .4), cy = h * (hang ? .36 : .5);
    g.save(); g.globalAlpha = .55; g.strokeStyle = deep; g.lineWidth = u * .16; const q = u * 1.9; for (let y = 0; y < h + q; y += q) for (let x = 0; x < w + q; x += q) { g.save(); g.translate(x, y); pathOf(g, starPts(q * .5, 8, .7)); g.stroke(); g.restore(); } g.restore(); // a net of stars woven into the ground
    const strip = (x, y, L, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = deep; g.fillRect(0, 0, L, u * 1.5); g.fillStyle = bone; g.fillRect(0, 0, L, u * .3); g.fillRect(0, u * 1.35, L, u * .22); const n = Math.round(L / (u * 1.05)); for (let i = 0; i < n; i++) { const X = (i + .5) * L / n; poly(g, [[X - u * .4, u * .84], [X, u * .44], [X + u * .4, u * .84], [X, u * 1.24]], i % 4 === 2 ? brass : bone); } g.restore(); };
    if (hang) { strip(0, 0, w, 0); strip(u * 1.5, 0, h, PI / 2); strip(w - u * 1.5, h, h, -PI / 2); for (const y of [.64, .8]) { g.fillStyle = bone; g.fillRect(u * 1.6, h * y, w - u * 3.2, u * .28); } const n = 5; for (let i = 0; i < n; i++) { const X = u * 2 + (i + .5) * (w - u * 4) / n, e = (w - u * 4) / n * .46; poly(g, [[X - e, h * .8], [X, h * .65], [X + e, h * .8]], i & 1 ? brass : bone); } }
    else { strip(0, 0, w, 0); strip(w, h, w, PI); g.fillStyle = bone; g.fillRect(0, 0, u * .9, h); g.fillStyle = brass; for (let i = 0; i < 9; i++) g.fillRect(u * .25, (i + .3) * h / 9, u * .4, h / 22); }
    disc(g, cx, cy, s * .34, deep); ringAt(g, cx, cy, s * .34, u * .22, bone); badge(g, 'dune', cx, cy + s * .005, s * .235, bone, deep); },
  pyre(g, w, h, hang) { // soot black, fire climbing from the foot in three heats, a barred brass head
    const blk = '#221d1b', brass = '#a98a4e', F = [['#5e2012', 1], ['#93401a', .7], ['#b8722c', .4]], s = min(w, h); g.fillStyle = blk; g.fillRect(0, 0, w, h);
    const n = hang ? 4 : 7; for (const [c, k] of F) { const top = h - (hang ? h * .4 : h * .5) * k; g.fillStyle = c; g.beginPath(); g.moveTo(0, h); g.lineTo(0, top + s * .16); for (let i = 0; i < n; i++) { const x0 = i * w / n, u = w / n, H = top - s * .1 * ((i * 3) % 4) * k * .7; g.bezierCurveTo(x0 + u * .1, top + s * .02, x0 + u * .75, H + s * .1, x0 + u * .5, H - s * .06 * k); g.bezierCurveTo(x0 + u * 1.05, H + s * .05, x0 + u * .85, top + s * .1, x0 + u, top + s * .16); } g.lineTo(w, h); g.fill(); }
    g.fillStyle = brass; if (hang) { g.fillRect(0, h * .035, w, h * .02); for (let i = 0; i < 6; i++) g.fillRect(w * (.06 + i * .16), h * .055, w * .08, h * .035); } else { g.fillRect(w * .035, 0, w * .018, h); for (let i = 0; i < 5; i++) g.fillRect(w * .053, h * (.06 + i * .19), w * .035, h * .1); }
    badge(g, 'pyre', w * .5, h * (hang ? .33 : .34), s * (hang ? .3 : .25), brass, blk); },
};
/* cut of the cloth */
const CUT = {
  trench: (w, h) => [[0, 0], [w, 0], [w, h], [w * .74, h * .97], [w * .5, h * .885], [w * .26, h * .97], [0, h]], rime: (w, h) => [[0, 0], [w, 0], [w, h], [0, h]], tide: (w, h) => [[0, 0], [w, 0], [w, h * .84], [w * .8, h * .94], [w * .5, h], [w * .2, h * .94], [0, h * .84]],
  dune: (w, h) => [[0, 0], [w, 0], [w, h], [w * .78, h * .985], [w * .5, h * .82], [w * .22, h * .985], [0, h]], pyre: (w, h) => [[0, 0], [w, 0], [w, h * .9], [w * .84, h], [w * .67, h * .9], [w * .5, h], [w * .33, h * .9], [w * .16, h], [0, h * .9]],
};

/* One sheet per army: [0] long banner, [1] pole flag torn at the fly, [2] a flag to throw over things. */
export const SHEET = { w: 840, h: 640, A: [4, 4, 312, 632], B: [324, 4, 512, 308], C: [324, 324, 512, 312] };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
function* cloth(key, w, h, part, seed) {
  const r = rng(seed), g = canvas(w, h), hang = part === 0, R = (a, b) => a + (b - a) * r(), s = min(w, h); g.lineCap = g.lineJoin = 'round';
  FIELD[key](g, w, h, hang); yield; const px = max(1, s / 312); // the rest is wear
  for (let i = 0; i < 9; i++) { const x = R(0, w), y = R(0, h), q = s * R(.12, .4), k = g.createRadialGradient(x, y, 0, x, y, q), sun = i < 3; k.addColorStop(0, sun ? 'rgba(196,184,150,.17)' : 'rgba(10,8,6,.42)'); k.addColorStop(1, sun ? 'rgba(196,184,150,0)' : 'rgba(10,8,6,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 13; i++) { const x = R(0, w), y = R(-.1, .5) * h, L = h * R(.2, .6); const k = g.createLinearGradient(0, y, 0, y + L); k.addColorStop(0, 'rgba(14,10,7,.3)'); k.addColorStop(1, 'rgba(14,10,7,0)'); g.fillStyle = k; g.fillRect(x, y, s * R(.008, .04), L); } // rain has run through the soot
  g.strokeStyle = 'rgba(12,9,6,.55)'; g.lineWidth = s * .012; g.strokeRect(s * .022, s * .022, w - s * .044, h - s * .044); g.setLineDash([s * .02, s * .016]); g.strokeStyle = 'rgba(214,200,160,.26)'; g.lineWidth = s * .006; g.strokeRect(s * .034, s * .034, w - s * .068, h - s * .068); g.setLineDash([]); // hem
  for (let i = 0; i < 2; i++) { const z = s * R(.09, .16), x = R(.1, .8) * w, y = R(hang ? .6 : .2, .85) * h; g.save(); g.translate(x, y); g.rotate(R(-.4, .4)); g.fillStyle = i ? 'rgba(66,58,44,.9)' : 'rgba(92,80,58,.85)'; g.fillRect(-z / 2, -z / 2, z, z * .8); g.strokeStyle = 'rgba(16,12,8,.8)'; g.lineWidth = s * .007; g.setLineDash([s * .018, s * .014]); g.strokeRect(-z * .44, -z * .44, z * .88, z * .68); g.setLineDash([]); g.restore(); } // two patches
  yield;
  // holes, rents and the frayed edge are cut out; every cut has a scorched lip
  const cuts = [], blob = (x, y, q, n = 9) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = q * R(.6, 1.15); p.push([x + cos(a) * k, y + sin(a) * k]); } cuts.push(p); };
  for (let i = 0; i < (part ? 9 : 11); i++) blob(R(.05, .95) * w, R(.08, .95) * h, s * R(.008, .024), 7); if (part) blob(R(.6, .85) * w, R(.2, .8) * h, s * .075, 12); else blob(R(.2, .8) * w, h * R(.66, .8), s * .06, 12);
  const rent = (x, y, dx, dy, k) => { const n = 7, a = [], b = []; for (let i = 0; i <= n; i++) { const t = i / n, q = k * (1 - t) * R(.5, 1.2), nx = -dy, ny = dx, l = hypot(nx, ny) || 1, j = R(-.35, .35) * k; a.push([x + dx * t + nx / l * (q + j), y + dy * t + ny / l * (q + j)]); b.unshift([x + dx * t - nx / l * (q - j), y + dy * t - ny / l * (q - j)]); } cuts.push([...a, ...b]); };
  if (hang) { for (let i = 0; i < 3; i++) rent(R(.08, .92) * w, h * 1.01, R(-.08, .08) * w, -h * R(.06, .17), s * .02); rent(w * 1.01, R(.4, .7) * h, -w * R(.1, .2), h * .02, s * .018); } else { for (let i = 0; i < (part === 1 ? 5 : 2); i++) rent(w * 1.01, R(.05, .95) * h, -w * R(.12, .3), R(-.05, .05) * h, s * .03); if (part === 1 && key === 'dune') cuts.push([[w * 1.02, h * .1], [w * .72, h * .5], [w * 1.02, h * .9]]); else if (part === 1) cuts.push([[w * 1.02, h * .62], [w * .9, h * .68], [w * .93, h * .78], [w * .8, h * .84], [w * .84, h * 1.02], [w * 1.02, h * 1.02]]); }
  g.strokeStyle = 'rgba(12,8,5,.62)'; for (const p of cuts) { g.lineWidth = s * .034; g.globalAlpha = .5; pathOf(g, p); g.stroke(); g.globalAlpha = 1; g.lineWidth = s * .014; pathOf(g, p); g.stroke(); }
  const m = canvas(w, h); m.fillStyle = '#fff'; if (hang) { pathOf(m, CUT[key](w, h)); m.fill(); } else m.fillRect(0, 0, w, h); m.globalCompositeOperation = 'destination-out'; for (const p of cuts) { pathOf(m, p); m.fill(); }
  for (let t = 0; t < (hang ? w : h); t += s * .012) { const L = s * R(.004, .03); hang ? m.fillRect(t, h - L - s * .004, s * .008, h) : m.fillRect(w - L, t, w, s * .008); } g.globalCompositeOperation = 'destination-in'; g.drawImage(m.canvas, 0, 0); yield;
  // the weave: warp and weft, slubs, thin places
  for (let y0 = 0; y0 < h; y0 += 160) { const H = min(160, h - y0), im = g.getImageData(0, y0, w, H), d = im.data, st = max(2, 2 * px); for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!d[i + 3]) continue; const a = floor(x / st), b = floor((y + y0) / st), n = sin(a * 127.1 + floor(b / 9) * 31.7) * 43758.5, q = sin(b * 269.5 + floor(a / 9) * 18.3) * 28001.8, k = .84 + (a + b & 1) * .1 + (n - floor(n)) * .13 + (q - floor(q)) * .13; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; } g.putImageData(im, 0, y0); yield; }
  return g.canvas;
}
const sheets = {};
export function* bakeBanners(key) { // kept for the whole session: five small sheets at most
  if (sheets[key]) return sheets[key]; const g = canvas(SHEET.w, SHEET.h); let i = 0; for (const n of ['A', 'B', 'C']) { const [x, y, w, h] = SHEET[n]; g.drawImage(yield* cloth(key, w, h, i, 40 + i * 7 + key.length + key.charCodeAt(0)), x, y); i++; yield; } return sheets[key] = g.canvas;
}
export const flagPicture = (key, hang, w, h) => { const it = cloth(key, w, h, hang ? 0 : 1, 41 + key.charCodeAt(0)); let s; while (!(s = it.next()).done); return s.value; }; // for the sheet in dev/flags.html

const FADE = { trench: [.36, .33, .27], rime: [.30, .50, .52], tide: [.42, .34, .28], dune: [.40, .46, .36], pyre: [.24, .40, .50] };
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
    const r = rng(seed), nx = 11, ny = 8, u0 = r() < .5 ? .02 : .5, v0 = r() * .3, b = this.p.length / 3, k = this.i.length, t = FADE[key], e = []; for (let i = 0; i < 24; i++) e.push(r()); const frame = SHEET.C; SHEET.C = [frame[0] + frame[2] * u0, frame[1] + frame[3] * v0, frame[2] * .48, frame[3] * .68];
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

/* ================= sigils ================= */
/* A family per army, drawn by unsteady hands. pen: line(points, width), arc(x, y, r, a0, a1, width), dot(x, y, r). No figure has a five-fold or a hooked four-fold form. */
const SIGIL = {
  trench(p, r) { // chalk: seven nails pointing at a slit eye
    p.arc(0, 0, 1, .3, 2.5, .03); p.arc(0, 0, 1, 2.75, 4.5, .03); p.arc(0, 0, 1, 4.8, 6.35, .03); p.arc(.02, 0, .9, 0, TAU, .014); p.arc(0, .02, .42, .2, 5.6, .022);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .2, c = cos(a), s = sin(a), k = i % 3 ? .5 : .6; p.line([[c * .84, s * .84], [c * k, s * k]], .028); p.line([[c * .84 - s * .07, s * .84 + c * .07], [c * .84 + s * .07, s * .84 - c * .07]], .03); if (i & 1) p.arc(c * .72, s * .72, .07, a + 1, a + 4, .014); }
    p.line([[-.3, 0], [-.12, -.13], [.12, -.13], [.3, 0], [.12, .13], [-.12, .13], [-.3, 0]], .024); p.line([[0, -.12], [0, .12]], .05); for (let i = 0; i < 3; i++) p.line([[-.1 + i * .1, .2], [-.1 + i * .1, .3 - i * .02]], .016); },
  rime(p, r) { // frost: three antlers growing out of one root
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - .4, R = (x, y) => [cos(a) * x - sin(a) * y, sin(a) * x + cos(a) * y]; for (const s of [-1, 1]) { p.line([[.12, 0], [.34, s * .06], [.6, s * .22], [.86, s * .3], [1, s * .2]].map(q => R(...q)), .03); for (const [x, y, u, v] of [[.5, .16, .6, .42], [.68, .25, .8, .5], [.42, .1, .62, .04], [.8, .28, .98, .42]]) p.line([R(x, s * y), R(u, s * v)], .02); } p.dot(...R(.8, 0), .03); p.dot(...R(.92, 0), .018); const b = a + PI / 3; p.arc(0, 0, .66, b - .22, b + .22, .016); p.arc(0, 0, .74, b - .13, b + .13, .012); }
    p.arc(0, 0, .13, 0, TAU, .024); p.dot(0, 0, .035); },
  tide(p, r) { // tar: a rope that never ends, and what hangs from it
    const q = []; for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU; q.push([.92 * cos(3 * t + .5), -.14 + .6 * cos(2 * t + .9)]); } p.line(q, .05); p.arc(0, -.12, 1, 3.4, 6.1, .026); for (let i = 0; i < 6; i++) { const x = -.75 + i * .3, y = .55 + (i * 7 % 4) * .1; p.line([[x, .5 - abs(x) * .15], [x + .01, y + .12]], .02); i % 2 ? p.arc(x + .01, y + .18, .055, 0, TAU, .02) : p.dot(x + .01, y + .16, .035); } p.arc(0, -.14, .16, 0, TAU, .022); p.dot(0, -.14, .04); },
  dune(p, r) { // scorch: rings inside one another, a sundial with two shadows
    p.arc(0, 0, 1, .5, 5.9, .035); p.arc(.01, .03, .84, 0, TAU, .02); p.arc(.02, .0, .6, .9, 6.6, .03); for (let i = 0; i < 11; i++) { const a = 2.2 + i * .19, l = i % 4 ? .07 : .15; p.line([[cos(a) * 1, sin(a) * 1], [cos(a) * (1 - l), sin(a) * (1 - l)]], .018); }
    p.arc(.0, .02, .3, .6, 5.4, .034); p.line([[0, .02], [.3, -.42]], .034); p.line([[0, .02], [-.24, .14]], .024); for (let i = 0; i < 3; i++) p.line([[-.36 - i * .1, -.2 + i * .04], [-.4 - i * .1, .3 - i * .05]], .024); p.dot(-.44, -.36, .035); p.dot(.1, .72, .03); },
  pyre(p, r) { // iron let into the floor: the mouth of the pot, nine studs, three heats
    p.arc(0, 0, 1, -.2, 2.9, .05); p.arc(0, 0, 1, 3.3, 5.8, .05); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .15; p.dot(cos(a) * .86, sin(a) * .86, .035); }
    const U = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 - 1; U.push([t * .5, .34 - .62 * Math.pow(abs(t), 3)]); } p.line(U, .055); p.line([[-.6, -.3], [-.42, -.28]], .05); p.line([[.42, -.28], [.6, -.3]], .05); p.arc(0, .02, .2, .4, 5.6, .035); p.dot(0, .02, .05);
    for (let i = 0; i < 4; i++) { const x = -.3 + i * .2, y = .5 + (i * 3 % 4) * .06; p.line([[x, .44], [x, y]], .032); p.dot(x, y + .07, .032); } for (const x of [-.24, 0, .24]) p.arc(x, -.46 - (x ? 0 : .1), .11, 2.6, 6.8, .034); for (const s of [-1, 1]) p.arc(s * .68, .12, .07, 0, TAU, .03); },
};
// dry: 0 a solid line, 1 broken all over like chalk on wet stone
export function drawSigil(g, key, R, seed, color, dry = .4, fat = 1) {
  const r = rng(seed); g.strokeStyle = g.fillStyle = color; g.lineCap = 'round';
  const line = (q, w) => { let run = 0; for (let i = 1; i < q.length; i++) { const [ax, ay] = q[i - 1], [bx, by] = q[i], n = max(1, floor(hypot(bx - ax, by - ay) * R / .07)); for (let k = 0; k < n; k++) { if (run-- > 0) continue; if (r() < dry * .22) { run = floor(r() * 3); continue; } const t = k / n, u = (k + 1.1) / n, j = () => (r() - .5) * .016; g.lineWidth = w * R * fat * (1 - dry * .45 * r()); g.globalAlpha = 1 - dry * .6 * r(); g.beginPath(); g.moveTo((ax + (bx - ax) * t + j()) * R, (ay + (by - ay) * t + j()) * R); g.lineTo((ax + (bx - ax) * u + j()) * R, (ay + (by - ay) * u + j()) * R); g.stroke(); } } g.globalAlpha = 1; };
  SIGIL[key]({ line, arc: (x, y, q, a, b, w) => { const n = max(6, floor(q * (b - a) * 9)), p = []; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; p.push([x + cos(t) * q, y + sin(t) * q]); } line(p, w); }, dot: (x, y, q) => { g.beginPath(); g.arc(x * R, y * R, q * R * fat, 0, 7); g.fill(); } }, r);
}
/* The floor's share of the rite: k = the litter kit, room(R) = a clear place for a circle of that radius. */
const HAND = { trench: ['196,186,154', .5, .75], rime: ['206,222,232', .62, .55], tide: ['7,8,7', .8, .12], dune: ['44,24,12', .72, .35], pyre: ['14,11,10', .88, .04] };
export function paintRites(k, key, room) {
  const [c, al, dry] = HAND[key], { at, R, r, blob } = k; const stub = (x, y) => { const q = { x, y, a: r() * 6 }, s = R(.045, .07); at(q, (g, e) => { g.fillStyle = e ? 'rgba(138,60,0,.9)' : 'rgba(126,112,78,.75)'; blob(g, .01, .01, s * 2.1, floor(x * 991 + y * 77), 9, .5); }); k.raised(q, g => { g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); }, 'rgb(156,142,102)', 40); at(q, (g, e) => { if (e) return; g.fillStyle = 'rgb(20,15,10)'; g.beginPath(); g.arc(.005, .005, s * .32, 0, 7); g.fill(); }); };
  const ash = (p, q) => { for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, d = q * R(.94, 1.06); at({ x: p.x + cos(a) * d, y: p.y + sin(a) * d, a }, (g, e) => { g.fillStyle = e ? 'rgba(134,0,0,.5)' : i % 3 ? 'rgba(104,98,88,.26)' : 'rgba(24,21,18,.4)'; blob(g, 0, 0, q * R(.05, .12), i * 13 + 5, 7, .5); }); } };
  const mark = (q, rich) => { const p = room(q); if (!p) return; p.a = R(-.5, .5); const s = floor(r() * 1e6);
    at(p, (g, e) => { if (e) return; const h = g.createRadialGradient(0, 0, q * .1, 0, 0, q * 1.25), d = key === 'dune' ? '52,28,12' : '10,8,7'; h.addColorStop(0, `rgba(${d},.34)`); h.addColorStop(.7, `rgba(${d},.24)`); h.addColorStop(1, `rgba(${d},0)`); g.fillStyle = h; blob(g, 0, 0, q * 1.3, s, 15, .22); }); if (rich) ash(p, q * 1.13);
    at(p, (g, e) => { if (e) { if (key === 'pyre' || key === 'tide') drawSigil(g, key, q, s, key === 'tide' ? 'rgb(138,190,0)' : 'rgb(112,90,0)', dry, 1); return; } if (key === 'pyre') { g.save(); g.translate(.012, .018); drawSigil(g, key, q, s, 'rgba(150,122,100,.7)', dry, 1.3); g.restore(); } drawSigil(g, key, q, s, `rgba(${c},${al})`, dry, key === 'dune' ? 1.25 : 1); });
    const n = rich ? 7 : 3; for (let i = 0; i < n; i++) { const a = p.a + i / n * TAU + R(-.1, .1); if (r() < .85) stub(p.x + cos(a) * q * 1.03, p.y + sin(a) * q * 1.03); if (rich && r() < .4) stub(p.x + cos(a + .12) * q * 1.12, p.y + sin(a + .12) * q * 1.12); }
    if (rich) k.stain({ x: p.x + R(-.2, .2), y: p.y + R(-.2, .2), a: r() * 6 }, .16, '52,12,8', .7, 30, 6); };
  mark(1.75, true); mark(.78, false); mark(.62, false); mark(.5, false);
}
/* What the great ones stand on: soot, bone and dried blood, turning slowly. A picture 256 across, dark by design. */
export function bakeSeal(key) {
  const N = 384, g = canvas(N, N), r = rng(91); g.translate(N / 2, N / 2); g.scale(N / 2, N / 2);
  for (let i = 0; i < 70; i++) { const a = r() * TAU, d = Math.sqrt(r()) * .66, q = .1 + r() * .2, k = g.createRadialGradient(cos(a) * d, sin(a) * d, 0, cos(a) * d, sin(a) * d, q); k.addColorStop(0, 'rgba(7,6,5,.42)'); k.addColorStop(1, 'rgba(7,6,5,0)'); g.fillStyle = k; g.fillRect(-1, -1, 2, 2); }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, L = .72 + r() * .24; g.strokeStyle = `rgba(9,7,6,${.25 + r() * .4})`; g.lineWidth = .012 + r() * .04; g.beginPath(); g.moveTo(cos(a) * .4, sin(a) * .4); g.lineTo(cos(a + .06) * L, sin(a + .06) * L); g.stroke(); } // dragged outward
  drawSigil(g, key, .84, 5, 'rgba(40,10,7,.92)', .25, 2.1); drawSigil(g, key, .84, 6, 'rgba(118,104,78,.8)', .7, .75);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .1; g.save(); g.translate(cos(a) * .86, sin(a) * .86); g.rotate(a + (i % 2 ? 1.3 : .2)); g.strokeStyle = g.fillStyle = 'rgba(134,120,90,.9)'; g.lineWidth = .02; g.beginPath(); g.moveTo(-.06, 0); g.lineTo(.06, 0); g.stroke(); for (const s of [-1, 1]) for (const t of [-1, 1]) { g.beginPath(); g.arc(s * .062, t * .013, .016, 0, 7); g.fill(); } g.restore(); }
  return g.canvas;
}
