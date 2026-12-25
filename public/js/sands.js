// Shapes of the desert army still used by js/armies-a.js, js/bossmodels.js and js/banners.js.
import { box, prism } from './kit.js';

const { sin, cos, PI } = Math, TAU = PI * 2;
export const SANDS = { green: 0x2f7d52, deep: 0x14402c, bone: 0xe9dfc4, brass: 0xb98a3c, steel: 0xc9ccc4, glaze: 0x2fa39c, glaze2: 0x1f6f8a, madder: 0x8c3a28 };
export function sabrePts(L, w, bend, n = 7) {
  const a = [], b = []; for (let i = 0; i <= n; i++) { const t = i / n, x = L * t, z = bend * t ** 1.9, s = bend * 1.9 * t ** .9 / L, q = Math.hypot(1, s), W = i === n ? 0 : w / 2 * (.8 + .45 * sin(t * PI * .8)) * (t > .78 ? 1 - ((t - .78) / .22) ** 2 * .75 : 1);
    if (i === n) { a.push([x, z]); continue; } a.push([x + s / q * W, z - W / q]); b.unshift([x - s / q * W, z + W / q]); } return [...a, ...b];
}
/** A whole sabre lying flat in a model kit (kit.js): blade, brass guard, grip and pommel. */
export const sabre = (k, p, r, { L = .4, w = .05, bend = .12, t = .014, steel = SANDS.steel, hilt = true, s = 1 } = {}) => k.group(p, r, () => {
  k.add(prism(sabrePts(L, w, bend), t, { c: t * .4 }), steel, { ao: false });
  if (hilt) { k.add(box(.02, t * 2, w * 2.6, { c: .004 }), SANDS.brass, { p: [-.005, -t * .5, 0], ao: false }); k.add(box(.085, t * 1.6, w * .55, { c: .004 }), 0x2a1c14, { p: [-.055, -t * .3, 0], ao: false }); k.add(box(.028, t * 2, w * .9, { c: .006 }), SANDS.brass, { p: [-.105, -t * .5, 0], ao: false }); }
}, s);
/** n-rayed star, the one figure all their ornament grows from; q: how deep the notches go */
export const starPts = (R, n = 8, q = .62, a0 = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU + a0, r = i & 1 ? R * q : R; return [cos(a) * r, sin(a) * r]; });
