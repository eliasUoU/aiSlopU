// GRAVETREAD landkit: what people put on the land, at true scale (1 cell = 6.4 m, a storey about half a cell): ruined and whole houses, bunkers, sandbags, field walls,
// heaps of rubble, trees and hedges, burnt-out vehicles. Everything is poured into two builders: G.g (all that is solid) and G.f (leaves, on cards).
import * as THREE from 'three';
import { L } from './land.js';
import { Geo, M, mulM, paint, put, rod, shade } from './props.js';

const { sin, cos, min, max, abs, floor, ceil, round, hypot, PI } = Math, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const vary = (G, c, a = .12, o) => shade(c, 1 - a + G.r() * a * 2, o);
const pick = (G, l) => l[floor(G.r() * l.length)];

/** Cuts all cells of the wanted sort into oblongs of one to `most` cells: each becomes one building. */
export function plots(test, W, H, r, most = 5) {
  const used = new Uint8Array(W * H), free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !used[y * W + x] && test(x, y), out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!free(x, y)) continue; let nx = 1, ny = 1; while (free(x + nx, y)) nx++; while (free(x, y + ny)) ny++; const lim = n => n <= most ? n : n <= most + 1 ? ceil(n / 2) : 2 + floor(r() * (most - 1)); let w = 1, d = 1;
    if (nx >= ny) { w = lim(nx); const full = j => { for (let i = 0; i < w; i++) if (!free(x + i, y + j)) return false; return true; }; while (d < 3 && full(d)) d++; } else { d = lim(ny); const full = i => { for (let j = 0; j < d; j++) if (!free(x + i, y + j)) return false; return true; }; while (w < 3 && full(w)) w++; }
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) used[(y + j) * W + x + i] = 1; out.push({ x, y, w, d }); }
  return out;
}

/* ---------- walls ---------- */
/** An upper edge that has been shot at: f(t), t in cells along a wall of length len. lo..hi: between these. */
export function broken(G, len, lo, hi, step = .34) { const n = max(2, round(len / step)), p = Array.from({ length: n + 1 }, (_, i) => mix(lo, hi, Math.pow(G.r(), i === 0 || i === n ? .45 : 1.1))), q = Array.from({ length: 97 }, () => G.r() - .5); return t => { const u = clamp(t / len, 0, 1) * n, i = min(n - 1, floor(u)), k = u - i, s = k < .35 ? 0 : k > .65 ? 1 : (k - .35) / .3; return clamp(mix(p[i], p[i + 1], s) + q[floor(abs(t) * 11) % 97] * .10, lo * .92, hi); }; }
/** A wall from a to b (x, z), its outer face on that line, looking to the left of the way. out, inn, top: paints. holes: { a, b, y0, y1 } along it. */
export function wall(G, a, b, h, { th = .07, out, inn = out, top, holes = [], step = .13, y0 = 0, frame = null, glass = null }) {
  const { g } = G, len = hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz, nz = tx, hf = typeof h === 'function' ? h : () => h, cuts = [0, len]; for (const o of holes) cuts.push(o.a, o.b);
  const n = ceil(len / step); for (let i = 1; i < n; i++) { const t = i * len / n; if (!cuts.some(c => abs(c - t) < step * .4)) cuts.push(t); } cuts.sort((p, q) => p - q); const P = (t, y, d) => [a[0] + tx * t - nx * d, y, a[1] + tz * t - nz * d], N = [nx, 0, nz], B = [-nx, 0, -nz];
  for (let i = 0; i < cuts.length - 1; i++) { const s = cuts[i], e = cuts[i + 1], m = (s + e) / 2; if (e - s < 1e-4) continue; const hs = hf(s), he = hf(e), hole = holes.find(o => m > o.a && m < o.b), low = min(hs, he), parts = !hole || hole.y0 >= low - .02 ? [[y0, y0, hs, he, 1]] : [...(hole.y0 > y0 + .01 ? [[y0, y0, hole.y0, hole.y0, 0]] : []), ...(low > hole.y1 + .03 ? [[hole.y1, hole.y1, hs, he, 1]] : [])];
    for (const [p, q, u, v, crown] of parts) { g.quad(P(s, p, 0), P(e, q, 0), P(e, v, 0), P(s, u, 0), N, out); g.quad(P(s, p, th), P(e, q, th), P(e, v, th), P(s, u, th), B, inn); g.quad(P(s, u, 0), P(e, v, 0), P(e, v, th), P(s, u, th), [0, 1, 0], crown ? top || out : out); if (p > y0) g.quad(P(s, p, 0), P(e, q, 0), P(e, q, th), P(s, p, th), [0, -1, 0], out); } }
  for (const [t, d] of [[0, -1], [len, 1]]) g.quad(P(t, y0, 0), P(t, y0, th), P(t, hf(t), th), P(t, hf(t), 0), [tx * d, 0, tz * d], out);
  for (const o of holes) { if (hf(o.a) > o.y0) g.quad(P(o.a, o.y0, 0), P(o.a, o.y0, th), P(o.a, min(o.y1, hf(o.a)), th), P(o.a, min(o.y1, hf(o.a)), 0), [tx, 0, tz], out); if (hf(o.b) > o.y0) g.quad(P(o.b, o.y0, 0), P(o.b, o.y0, th), P(o.b, min(o.y1, hf(o.b)), th), P(o.b, min(o.y1, hf(o.b)), 0), [-tx, 0, -tz], out);
    if (glass) g.quad(P(o.a, o.y0, th * .6), P(o.b, o.y0, th * .6), P(o.b, o.y1, th * .6), P(o.a, o.y1, th * .6), N, glass);
    if (frame && min(hf(o.a), hf(o.b)) > o.y1) { const w = o.b - o.a, yaw = Math.atan2(-tz, tx), at = (t, y) => { const p = P(t, y, th * .45); return M(p[0], y, p[2], 0, yaw, 0); }; if (o.y0 > .05) g.box(w, .014, .014, at((o.a + o.b) / 2, (o.y0 + o.y1) / 2), frame); g.box(.014, o.y1 - o.y0, .014, at((o.a + o.b) / 2, (o.y0 + o.y1) / 2), frame); const q = P((o.a + o.b) / 2, 0, -.012); g.box(w + .05, .022, .04, M(q[0], o.y0 - .008, q[2], 0, yaw, 0), paint(0x9a9282, L.CONC)); } }
}
/** Windows (and a door now and then) for a wall of length len, storeys at the given heights. */
export function openings(G, len, floors = [.14], { w = .13, h = .22, gap = .36, door = .4, miss = .15 } = {}) { const n = max(0, floor((len - .16) / gap)), o = []; for (let i = 0; i < n; i++) { const c = len / n * (i + .5); floors.forEach((y, k) => { if (G.r() < miss) return; if (!k && G.r() < door / n) o.push({ a: c - .075, b: c + .075, y0: 0, y1: y + h }); else o.push({ a: c - w / 2, b: c + w / 2, y0: y, y1: y + h }); }); } return o; }

/** Broken masonry (or earth, snow, sand) lying in a heap: h(u, v) over an oblong, u and v 0..1. */
export function heap(G, x0, z0, x1, z1, h, c, step = .11, y0 = 0, rough = .06) {
  const { g, r } = G, nx = max(2, ceil((x1 - x0) / step)), nz = max(2, ceil((z1 - z0) / step)), Y = [], base = g.p.length / 3, at = (i, j) => Y[clamp(j, 0, nz) * (nx + 1) + clamp(i, 0, nx)];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const e = i === 0 || j === 0 || i === nx || j === nz; Y.push(y0 + max(0, h(i / nx, j / nz)) + (e ? 0 : (r() - .5) * rough)); }
  const sx = (x1 - x0) / nx, sz = (z1 - z0) / nz; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const dx = (at(i - 1, j) - at(i + 1, j)) / (2 * sx), dz = (at(i, j - 1) - at(i, j + 1)) / (2 * sz), l = hypot(dx, 1, dz); g.vert(x0 + i * sx, at(i, j), z0 + j * sz, dx / l, 1 / l, dz / l, c); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = base + j * (nx + 1) + i; g.i.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
}
/** Single blocks thrown about: bricks and lumps of wall. */
export const lumps = (G, x0, z0, x1, z1, y, n, c, s = .06) => { const { g, r } = G; for (let i = 0; i < n; i++) { const q = s * (.35 + r() * r() * 1.6); g.box(q * (1 + r()), q * .6, q, M(mix(x0, x1, r()), (typeof y === 'function' ? y() : y) + q * .2, mix(z0, z1, r()), (r() - .5) * .9, r() * 3, (r() - .5) * .9), vary(G, pick(G, c), .2)); } };
/** Charred or bare timbers lying as they fell. */
export function beams(G, x0, z0, x1, z1, y, n, c, len = .8) { const { g, r } = G; for (let i = 0; i < n; i++) { const l = len * (.45 + r() * .7), a = r() * PI, x = mix(x0, x1, r()), z = mix(z0, z1, r()), dx = cos(a) * l / 2, dz = sin(a) * l / 2, k = clamp(min((x1 - x0) * .5 / max(.05, abs(dx)), (z1 - z0) * .5 / max(.05, abs(dz))), .2, 1), cx = clamp(x, x0 + abs(dx * k), x1 - abs(dx * k)), cz = clamp(z, z0 + abs(dz * k), z1 - abs(dz * k)); g.box(l * k, .035, .04, M(cx, y + r() * .1, cz, r(), -a, (r() - .5) * .7), vary(G, c, .3), 0, i + 1); } }

/* ---------- houses ---------- */
/** Four walls without a roof, floors fallen in. o: { h, lo, out, inn, top, floors, rubble } */
export function ruin(G, x0, z0, x1, z1, o) {
  const { r } = G, h = o.h, lo = o.lo ?? .56, i = .025; x0 += i; z0 += i; x1 -= i; z1 -= i; const w = x1 - x0, d = z1 - z0, out = vary(G, o.out, .1), inn = vary(G, pick(G, o.inn), .1), top = o.top, fl = o.floors || (h > 1.1 ? [.12, .62] : [.12, .58]);
  const sides = [[[x1, z0], [x0, z0], w], [[x0, z1], [x1, z1], w], [[x0, z0], [x0, z1], d], [[x1, z1], [x1, z0], d]], tall = floor(r() * 4), frame = r() < .6 ? paint(0x6d655a, L.WOOD) : null;
  sides.forEach(([a, b, len], k) => { const g = o.gable && len < 1.3 && h > .9, f = k === tall || g ? broken(G, len, mix(lo, h, .55), h) : broken(G, len, lo, mix(lo, h, o.keep ?? .72)), q = g ? t => f(t) * (1 - .25 * abs(t / len - .5) * 2) + .12 * (1 - abs(t / len - .5) * 2) : f; wall(G, a, b, q, { out, inn, top, holes: openings(G, len, fl, o.win), frame, th: o.th || .07 }); });
  const L_ = max(w, d), n = floor(L_ / 1.3); for (let k = 1; k <= n; k++) { const t = k / (n + 1) + (r() - .5) * .1; if (w >= d) wall(G, [x0 + w * t, z1 - .05], [x0 + w * t, z0 + .05], broken(G, d, lo * .7, h * .85), { out: inn, inn: vary(G, pick(G, o.inn), .1), top }); else wall(G, [x0 + .05, z0 + d * t], [x1 - .05, z0 + d * t], broken(G, w, lo * .7, h * .85), { out: inn, inn: vary(G, pick(G, o.inn), .1), top }); }
  const ph = r() * 9, base = o.fill ?? .22; heap(G, x0 + .05, z0 + .05, x1 - .05, z1 - .05, (u, v) => base + .13 * sin(u * w * 3.1 + ph) * cos(v * d * 2.7 + ph) + .10 * sin(u * w * 5.3 + v * 4 + ph), o.rubble);
  beams(G, x0 + .08, z0 + .08, x1 - .08, z1 - .08, base + .1, round(w * d * 3.2), o.beam, .85); lumps(G, x0 + .1, z0 + .1, x1 - .1, z1 - .1, () => base + r() * .12, round(w * d * 9), [out, o.brick, inn]);
  if (o.chimney && r() < o.chimney) { const cx = mix(x0 + .25, x1 - .25, r()), cz = mix(z0 + .2, z1 - .2, r()), hh = h * (1 + r() * .25); G.g.box(.15, hh, .12, M(cx, hh / 2, cz), vary(G, o.brick, .1)); G.g.box(.07, .01, .05, M(cx, hh + .004, cz), DARK); }
}
export const DARK = paint(0x0b0a09, L.PLAIN, 0, 0);
/** A pitched roof over an oblong. hole(u, v): true where tiles are gone (u along the ridge, v from eave to ridge). Rafters show there. */
export function roof(G, x0, z0, x1, z1, eave, ridge, c, { hole = null, over = .05, timber, gable = null, hip = 0, step = .14, across = false } = {}) {
  const { g, r } = G, alongX = (x1 - x0 >= z1 - z0) !== across, a0 = (alongX ? x0 : z0) - over, a1 = (alongX ? x1 : z1) + over, b0 = (alongX ? z0 : x0) - over, b1 = (alongX ? z1 : x1) + over, mid = (b0 + b1) / 2, n = max(2, round((a1 - a0) / step)), m = max(2, round(hypot(mid - b0, ridge - eave) / step)), P = (a, b, y) => alongX ? [a, y, b] : [b, y, a], rise = ridge - eave, l = hypot(mid - b0, rise);
  const uvOf = (a, v) => [a / 1.1, v * l / 1.1], lift = Array.from({ length: (n + 1) * 2 }, () => (r() - .5) * .012), sag = a => -.035 * sin(clamp((a - a0) / (a1 - a0), 0, 1) * PI);
  for (const s of [-1, 1]) { const e = s < 0 ? b0 : b1, pt = (i, v) => { let a = mix(a0, a1, i / n); if (hip) { const k = hip * v; a = clamp(a, a0 + k, a1 - k); } return P(a, mix(e, mid, v), eave - over * .6 + (rise + over * .6) * v + sag(a) * v + lift[i * 2 + (s > 0 ? 1 : 0)]); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (hole && hole((i + .5) / n, (j + .5) / m, s)) continue; const v0 = j / m, v1 = (j + 1) / m, A = pt(i, v0), B = pt(i + 1, v0), C = pt(i + 1, v1), D = pt(i, v1), nn = P(0, s * rise, abs(mid - b0)), u0 = mix(a0, a1, i / n), u1 = mix(a0, a1, (i + 1) / n); g.quad(A, B, C, D, nn, c, [uvOf(u0, v0), uvOf(u1, v0), uvOf(u1, v1), uvOf(u0, v1)]); if (!j) { const q = p => [p[0], p[1] - .03, p[2]]; g.quad(A, B, q(B), q(A), P(0, s, 0), shade(c, .5)); } }
    if (hole) { const k = round((a1 - a0) / .15); for (let i = 0; i <= k; i++) { if (r() < .22) continue; const a = mix(a0 + .03, a1 - .03, i / k), cut = r() < .3 ? .4 + r() * .4 : 1, p = P(a, e, eave - .035), q = P(a, mix(e, mid, cut), mix(eave - .035, ridge - .035, cut)); rod(g, null, p, q, .011, vary(G, timber, .3), 4); } for (const v of [.33, .66, .98]) rod(g, null, P(a0, mix(e, mid, v), mix(eave, ridge, v) - .03), P(a1, mix(e, mid, v), mix(eave, ridge, v) - .03), .012, timber, 4); } }
  if (!hip) { const w = (a, d) => { const p = P(a, b0 + over, eave), q = P(a, b1 - over, eave), t = P(a, mid, ridge - .02); g.quad(p, q, t, t, P(d, 0, 0), gable || c); }; w(a0 + over + .004, -1); w(a1 - over - .004, 1); }
  { const n2 = round((a1 - a0) / .16); for (let i = 0; i < n2; i++) { const u = (i + .5) / n2; if (hole && hole(u, .96, 1)) continue; const a = mix(a0 + hip, a1 - hip, u), p = P(a, mid, ridge + .004 + sag(a)); g.box(alongX ? .165 : .05, .03, alongX ? .05 : .165, M(p[0], p[1], p[2]), shade(c, .8)); } }
}
/** Patches where a roof has been blown open. */
export function holes(G, k) { const l = Array.from({ length: k }, () => [G.r(), G.r(), .12 + G.r() * .2, G.r() < .5 ? -1 : 1]), j = Array.from({ length: 64 }, () => G.r()); return (u, v, s) => l.some(([a, b, q, t], i) => (t === s || b > .75) && hypot((u - a) * 1.6, (v - b) * .8) < q * (.7 + .6 * j[(floor(u * 23) * 7 + floor(v * 9) + i * 13) % 64])); }
/** A house still under its roof. o: { eave, ridge, out, tile, timber, brick, floors, blown } */
export function house(G, x0, z0, x1, z1, o) {
  const { g, r } = G, i = .03; x0 += i; z0 += i; x1 -= i; z1 -= i; const out = vary(G, o.out, .1), fl = o.floors || [.12], shut = r() < .6 ? paint(pick(G, [0x5c6b5a, 0x6d5b48, 0x55606a]), L.WOOD) : null, blown = o.blown ?? 0;
  for (const [a, b] of [[[x1, z0], [x0, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]], [[x1, z1], [x1, z0]]]) { const len = hypot(a[0] - b[0], a[1] - b[1]), op = openings(G, len, fl, o.win); wall(G, a, b, o.eave, { out, inn: out, top: o.brick, holes: op, glass: DARK, frame: paint(0x8d8778, L.WOOD), step: 1.2 }); if (shut && a[1] === b[1] && a[1] === z1) for (const q of op) if (q.y0 > 0 && r() < .8) for (const s of [-1, 1]) g.box(.05, q.y1 - q.y0, .014, M(a[0] + (s < 0 ? q.a - .03 : q.b + .03), (q.y0 + q.y1) / 2, z1 + .008, 0, s * (r() < .2 ? .8 : .1), 0), shut); }
  roof(G, x0, z0, x1, z1, o.eave, o.ridge, vary(G, o.tile, .12), { hole: blown ? holes(G, blown) : null, timber: o.timber, gable: out, hip: o.hip || 0, over: o.over ?? .05, across: o.across }); if (blown) heap(G, x0 + .08, z0 + .08, x1 - .08, z1 - .08, (u, v) => o.eave * .55 + .08 * sin(u * 9) * cos(v * 5), o.rubble || o.brick, .2);
  const n = o.stacks ?? 1 + floor(r() * 1.6), ax = (x1 - x0 >= z1 - z0) !== !!o.across; for (let k = 0; k < n; k++) { const t = n > 1 ? .12 + k * .76 / (n - 1) : pick(G, [.14, .5, .86]), cx = ax ? mix(x0, x1, t) : (x0 + x1) / 2, cz = ax ? (z0 + z1) / 2 : mix(z0, z1, t), h = .26, y = o.ridge - .1; g.box(.1, h, .13, M(cx, y + h / 2, cz), vary(G, o.brick, .1)); g.box(.12, .02, .15, M(cx, y + h, cz), paint(0x8a8275, L.CONC)); for (const e of [-.03, .03]) g.lathe([[.014, 0], [.012, .05], [.008, .05], [.008, .01]], 6, M(cx, y + h, cz + e), paint(0x8a4a32, L.PLAIN)); }
}

/* ---------- field works ---------- */
/** Rows of filled sacks along a line, course on course. */
export function sacks(G, a, b, rows, c, y0 = 0, s = .165) { const { g, r } = G, len = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(len / s)), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (let k = 0; k < rows; k++) for (let i = 0; i < n + (k & 1 ? 1 : 0); i++) { if (k === rows - 1 && r() < .25) continue; const t = clamp((i + (k & 1 ? 0 : .5)) / n, .04, .96), w = k & 1 && (i === 0 || i === n) ? .6 : 1; g.box(s * 1.04 * w, .068, .10, M(mix(a[0], b[0], t) + (r() - .5) * .012, y0 + .03 + k * .056, mix(a[1], b[1], t) + (r() - .5) * .014, (r() - .5) * .12, yaw + (r() - .5) * .14, (r() - .5) * .08), vary(G, c, .16), .024); } }
/** An emplacement of sacks filled up with earth, timber across the top. */
export function redoubt(G, x0, z0, x1, z1, h, { bag, earth, wood }) {
  const { g, r } = G, rows = round((h - .04) / .056), i = .085; for (const [a, b] of [[[x0 + .02, z1 - i], [x1 - .02, z1 - i]], [[x0 + .02, z0 + i], [x1 - .02, z0 + i]], [[x0 + i, z0 + .06], [x0 + i, z1 - .06]], [[x1 - i, z0 + .06], [x1 - i, z1 - .06]]]) sacks(G, a, b, rows - (r() < .3 ? 1 : 0), bag);
  heap(G, x0 + .1, z0 + .1, x1 - .1, z1 - .1, (u, v) => h * .72 + .04 * sin(u * 7) * cos(v * 6), earth); const L_ = x1 - x0 >= z1 - z0; if (r() < .7) for (let k = 0; k < 7; k++) { const t = .2 + k * .1; L_ ? rod(g, null, [mix(x0, x1, t), h * .8, z0 + .14], [mix(x0, x1, t) + (r() - .5) * .05, h * .8, z1 - .14], .034, vary(G, wood, .2), 6) : rod(g, null, [x0 + .14, h * .8, mix(z0, z1, t)], [x1 - .14, h * .8, mix(z0, z1, t)], .034, vary(G, wood, .2), 6); }
}
/** Reinforced concrete: a box with a thick lid, slits, chips out of it, earth thrown against it on request. */
export function bunker(G, x0, z0, x1, z1, h, { conc, bank = null, slit = true, stain = 0 }) {
  const { g, r } = G, c = vary(G, conc, .08), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, lid = .17, sl = slit ? [h - lid - .16, h - lid - .07] : null; const face = (a, b) => { const len = hypot(a[0] - b[0], a[1] - b[1]), n = max(1, round(len / 1.1)); wall(G, a, b, h - lid + .01, { out: c, inn: c, top: c, th: .16, step: 1, holes: sl ? Array.from({ length: n }, (_, i) => ({ a: len * (i + .5) / n - .17, b: len * (i + .5) / n + .17, y0: sl[0], y1: sl[1] })) : [], glass: DARK }); };
  const i = .06; face([x1 - i, z0 + i], [x0 + i, z0 + i]); face([x0 + i, z1 - i], [x1 - i, z1 - i]); face([x0 + i, z0 + i], [x0 + i, z1 - i]); face([x1 - i, z1 - i], [x1 - i, z0 + i]); g.box(w - .03, lid, d - .03, M(cx, h - lid / 2, cz), c, .035); g.box(w * .62, .05, d * .6, M(cx + (r() - .5) * .1, h + .02, cz), shade(c, .94), .02);
  for (let k = 0; k < 3; k++) { const x = mix(x0 + .1, x1 - .1, r()); for (let j = 0; j < 3; j++) rod(g, null, [x + j * .03, h - .03, z1 - .04], [x + j * .03 + (r() - .5) * .05, h + .01 - r() * .06, z1 + .03], .004, paint(0x5a3622, L.RUST), 3); } g.lathe([[.03, 0], [.03, .1], [.045, .1], [.045, .13], [0, .14]], 8, M(mix(x0 + .2, x1 - .2, r()), h + .02, mix(z0 + .2, z1 - .2, r())), paint(0x4a4238, L.RUST));
  if (bank) heap(G, x0 + .02, z0 + .02, x1 - .02, z0 + d * .5, (u, v) => (h + .02) * (1 - v * .9) * (.7 + .3 * sin(u * PI)), bank, .14);
}
/** A bank of earth faced with field stone, a hedge grown on it: how fields are parted here. */
export function bank(G, x0, z0, x1, z1, h, { stone, earth, leaf, hedge = .45, face = .86 }) {
  const { r } = G, alongX = x1 - x0 >= z1 - z0, w = x1 - x0, d = z1 - z0, st = vary(G, stone, .1); const f = (a, b, len) => { const q = broken(G, len, h * .8, h); wall(G, a, b, q, { out: st, inn: st, top: st, th: .1, step: .2 }); }, i = .05;
  f([x1 - i, z0 + i], [x0 + i, z0 + i], w); f([x0 + i, z1 - i], [x1 - i, z1 - i], w); f([x0 + i, z0 + i], [x0 + i, z1 - i], d); f([x1 - i, z1 - i], [x1 - i, z0 + i], d); heap(G, x0 + .08, z0 + .08, x1 - .08, z1 - .08, (u, v) => h * (.9 + .25 * sin((alongX ? v : u) * PI)), earth, .16);
  if (hedge) hedgeRow(G, alongX ? [x0 + .15, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + .15], alongX ? [x1 - .15, (z0 + z1) / 2] : [(x0 + x1) / 2, z1 - .15], h, hedge, (alongX ? d : w) * .42, leaf);
}

/* ---------- green ---------- */
const _v = new THREE.Vector3();
/** One card of leaves: middle, size, the way it is lit (normal), paint. */
export function card(G, x, y, z, s, n, c, flat = 0) {
  const { f, r } = G; const a = r() * 6.283, t = (r() - .5) * (flat ? .7 : 2.2), u = (r() - .5) * (flat ? .7 : 2.2), m = M(0, 0, 0, t, a, u).elements, b = f.p.length / 3; // lies in its own XZ plane, turned
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.vert(x + (m[0] * i + m[8] * k) * s, y + (m[1] * i + m[9] * k) * s, z + (m[2] * i + m[10] * k) * s, n[0], n[1], n[2], c, (i + 1) / 2, (k + 1) / 2); f.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
const unit = (x, y, z) => { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
/** A rounded mass of leaves. n cards on an egg of half axes rx, ry, rz. */
export function crown(G, x, y, z, rx, ry, rz, n, c, s = .2) { const { r } = G; for (let i = 0; i < n; i++) { const a = r() * 6.283, v = 1 - r() * 1.7, q = Math.sqrt(max(0, 1 - v * v)), k = .55 + .45 * Math.sqrt(r()), dx = cos(a) * q * k, dy = v * k, dz = sin(a) * q * k, N = unit(dx / rx, dy / ry * 1.1 + .55 / ry * .5, dz / rz); card(G, x + dx * rx, y + dy * ry, z + dz * rz, s * (.7 + r() * .6), N, vary(G, c, .18), 0); const l = G.f.c.length, sh = (.42 + .58 * ss(-.8, .7, dy)) * (.55 + .45 * k); for (let j = l - 12; j < l; j++) G.f.c[j] *= sh; } }
/** A broadleaf tree: trunk, a few limbs, a crown of several masses. bare: only the wood is left. */
export function tree(G, x, z, h, R, { leaf, bark, y = 0, bare = 0 }) {
  const { g, r } = G, n = 4 + floor(r() * 3), th = h * .4, bk = vary(G, bark, .15), dx = (r() - .5) * .1, dz = (r() - .5) * .1; rod(g, null, [x, y - .05, z], [x + dx, y + th, z + dz], h * .028 + .012, bk, 7, h * .02 + .008);
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .9, q = i ? R * (.35 + r() * .4) : 0, px = x + cos(a) * q, pz = z + sin(a) * q, py = y + h * (i ? .58 + r() * .16 : .82), s = R * (i ? .46 + r() * .2 : .55); rod(g, null, [x + dx, y + th * (.75 + r() * .25), z + dz], [px, py, pz], h * .012 + .004, bk, 5, .004); if (bare) { for (let k = 0; k < 5; k++) { const b = r() * 6.283, e = R * (.2 + r() * .3); rod(g, null, [mix(x, px, .4 + r() * .6), mix(y + th, py, .4 + r() * .6), mix(z, pz, .4 + r() * .6)], [px + cos(b) * e, py + r() * h * .22, pz + sin(b) * e], .007, bk, 4, .002); } } if (bare < 1 && r() >= bare) crown(G, px, py, pz, s, s * .78, s, round(26 + s * 60), leaf, min(.24, .13 + s * .16)); }
}
/** Brushwood along a line on top of something. w: half width. */
export function hedgeRow(G, a, b, y, h, w, leaf, gap = .06) { const { r } = G, len = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(len / .3)); for (let i = 0; i <= n; i++) { if (r() < gap) continue; const t = clamp((i + (r() - .5) * .6) / n, 0, 1), k = .7 + r() * .5; crown(G, mix(a[0], b[0], t) + (r() - .5) * w * .5, y + h * .36 * k, mix(a[1], b[1], t) + (r() - .5) * w * .5, w * (.8 + r() * .35), h * .6 * k, w * (.8 + r() * .35), 20, vary(G, leaf, .2), .15); } }
/** Tufts of grass or weeds: upright cards, seen best where nothing drives. */
export function tuft(G, x, z, s, c, y = 0) { const { f, r } = G, a = r() * 3.14, dx = cos(a) * s * .6, dz = sin(a) * s * .6, l = [(r() - .5) * .5 * s, (r() - .5) * .5 * s], q = vary(G, c, .3), b = f.p.length / 3; f.vert(x - dx, y - .01, z - dz, 0, 1, 0, shade(q, .6), 0, 0); f.vert(x + dx, y - .01, z + dz, 0, 1, 0, shade(q, .6), 1, 0); f.vert(x + dx + l[0], y + s, z + dz + l[1], 0, 1, 0, q, 1, 1); f.vert(x - dx + l[0], y + s, z - dz + l[1], 0, 1, 0, q, 0, 1); f.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
/** A fir: whorls of hanging boughs. */
export function fir(G, x, z, h, R, { needle, bark, y = 0 }) { const { g, f, r } = G, n = max(5, round(h / .13)); rod(g, null, [x, y - .05, z], [x, y + h * .96, z], h * .02 + .008, bark, 6, .004);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), yy = y + h * (.14 + t * .84), q = R * (1 - t * .93) * (.85 + r() * .25), k = max(4, round(7 - t * 3)), c = vary(G, needle, .16), o = r() * 6; for (let j = 0; j < k; j++) { const a = o + j / k * 6.283 + (r() - .5) * .3, ca = cos(a), sa = sin(a), w = q * .52, dy = -q * (.34 + r() * .16), b = f.p.length / 3, sh = .55 + .45 * t; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const e = (v - .5) * 2 * w; f.vert(x + ca * q * u - sa * e, yy + dy * u - abs(v - .5) * .02, z + sa * q * u + ca * e, ...unit(ca * .6, 1, sa * .6), shade(c, sh * (.7 + .4 * u)), u, v); } f.i.push(b, b + 1, b + 2, b, b + 2, b + 3); } } }
/** A palm: leaning stem, a head of fronds that hang under their own weight. */
export function palm(G, x, z, h, { frond, bark, y = 0, n = 13, R = .75, dead = 0 }) { const { g, f, r } = G, a0 = r() * 6.283, le = h * (.08 + r() * .14), bx = x + cos(a0) * le, bz = z + sin(a0) * le; let p = [x, y - .05, z]; for (let i = 1; i <= 5; i++) { const t = i / 5, q = [mix(x, bx, t * t), y + h * t, mix(z, bz, t * t)]; rod(g, null, p, q, .042 - t * .012, vary(G, bark, .12), 7, .040 - t * .012); p = q; }
  for (let i = 0; i < n; i++) { if (r() < dead) continue; const a = i * 2.4 + r() * .3, up = .55 - i / n * 1.1, l = R * (.8 + r() * .35), ca = cos(a), sa = sin(a), c = vary(G, i > n - 4 ? shade(frond, 1.1) : frond, .18), S = 4; let b = f.p.length / 3; for (let k = 0; k <= S; k++) { const t = k / S, d = l * t * (1 - .16 * t), yy = p[1] + l * (up * t - .85 * t * t), w = l * .21; for (const v of [0, 1]) { const e = (v - .5) * 2 * w; f.vert(p[0] + ca * d - sa * e, yy - .03 * l * t, p[2] + sa * d + ca * e, ...unit(ca * t * .8, 1, sa * t * .8), shade(c, .6 + .5 * t), t, v); } } for (let k = 0; k < S; k++) { const q = b + k * 2; f.i.push(q, q + 2, q + 3, q, q + 3, q + 1); } } }

/* ---------- what is left of vehicles ---------- */
/** hull: { hull, turret, mid } geometries of the army's own machine (js/models.js makeWreck). Burnt out: rust, soot, the turret knocked askew or lying beside it. */
export function hulk(G, v, m, { soot = .5, off = false, s = 1.05 } = {}) { const { g, r } = G, c = paint(0x75706a, L.RUST, soot, .8), at = mulM(m, M(0, -.02, 0, (r() - .5) * .10, 0, (r() - .5) * .08, s)); put(g, v.hull, at, c); if (v.turret) put(g, v.turret, off ? mulM(m, M(-.5 + r() * .1, -.17, .30, .25, r() * 6, .3, s)) : mulM(at, M(0, .02, 0, .04, (r() - .5) * 2.4, .05)), c); }
/** A lorry burnt down to frame, cab and hoops. About one cell long. */
export function lorry(G, m, c, { tilt = null } = {}) { const { g, r } = G, b = (w, h, d, x, y, z, k = c, o) => g.box(w, h, d, mulM(m, M(x, y, z)), k, o ?? .012), tyre = paint(0x1c1a18, L.PLAIN, .3); b(1.0, .05, .16, 0, .16, 0); b(.6, .035, .36, -.2, .22, 0); for (const s of [-1, 1]) b(.6, .10, .015, -.2, .27, s * .18); b(.015, .10, .36, -.5, .27, 0);
  b(.2, .2, .33, .22, .30, 0); b(.18, .09, .28, .22, .33, .01, DARK, 0); b(.21, .015, .34, .22, .405, 0); b(.2, .13, .2, .41, .25, 0, c, .03); b(.05, .02, .34, .5, .15, 0); for (const x of [.40, -.18, -.36]) for (const s of [-1, 1]) g.lathe([[0, -.03], [.075, -.03], [.085, -.015], [.085, .015], [.075, .03], [0, .03]], 10, mulM(m, M(x, .085, s * .16, PI / 2, 0, 0)), tyre);
  if (tilt) for (let i = 0; i < 6; i++) { const a = -.5 + i * .118; const A = t => [cos(t) * .18, .32 + sin(t) * .17]; for (let k = 0; k < 6; k++) { const p = A(k / 6 * PI), q = A((k + 1) / 6 * PI), w = z => mulPt(m, z); if (i < 5) g.quad(w([a, p[1], p[0]]), w([a + .118, p[1], p[0]]), w([a + .118, q[1], q[0]]), w([a, q[1], q[0]]), [0, 1, (p[0] + q[0])], tilt); } } else for (let i = 0; i < 4; i++) { const x = -.46 + i * .17; for (let k = 0; k < 6; k++) { const t = k / 6 * PI, u = (k + 1) / 6 * PI; if (r() < .1) continue; rod(g, m, [x, .32 + sin(t) * .17, cos(t) * .18], [x, .32 + sin(u) * .17, cos(u) * .18], .007, c, 4); } } }
const mulPt = (m, p) => { _v.set(p[0], p[1], p[2]).applyMatrix4(m); return [_v.x, _v.y, _v.z]; };
/** Boxes, drums and cans as an army leaves them. */
export const box = (G, m, w, h, d, c, band = true) => { const { g } = G; g.box(w, h, d, mulM(m, M(0, h / 2, 0)), c, .006, 1 + floor(G.r() * 9)); if (band) for (const s of [-1, 1]) { g.box(.014, h + .008, d + .008, mulM(m, M(s * w * .32, h / 2, 0)), shade(c, .7)); } };
export const drum = (G, m, c) => G.g.lathe([[0, 0], [.046, 0], [.049, .045], [.046, .05], [.049, .095], [.046, .10], [.046, .14], [.04, .14], [.04, .134], [0, .134]], 10, m, c);
export const net = (G, x0, z0, x1, z1, y, c) => { const { g, r } = G, n = 5, Y = Array.from({ length: (n + 1) * (n + 1) }, (_, i) => y - (r() * .09) - .08 * (1 - abs((i % (n + 1)) / n - .5) * 2)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const P = (a, b) => [mix(x0, x1, a / n), Y[b * (n + 1) + a], mix(z0, z1, b / n)]; if (r() < .1) continue; g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [0, 1, 0], vary(G, c, .3)); } };
export { mulPt };
