// The wave pattern js/banners.js still draws. Goes with it.
const { PI } = Math;
export function drawWaves(g, x0, y0, x1, y1, R, line, fill) { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.lineWidth = R * .1; for (let k = 0; y0 + k * R * .5 < y1 + R; k++) for (let x = x0 + (k & 1 ? 0 : R); x < x1 + R; x += 2 * R) { const y = y0 + k * R * .5 + R * .5; g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = fill; g.fill(); g.strokeStyle = line; for (const q of [.93, .62, .31]) { g.beginPath(); g.arc(x, y, R * q, PI, 2 * PI); g.stroke(); } } g.restore(); }
