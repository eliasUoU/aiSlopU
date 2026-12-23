// Modelling kit shared by every hull, boss, wreck and prop: geometry helpers, worn-iron materials, treads.
// GRAVETREAD models: every war machine, shell, mine and wreck, built from code.
//
// Conventions: a model faces +X, origin on the ground at its centre, Y up. The renderer owns root.position / root.rotation.y (-a) and
// turret.rotation.y (-(ta - a)); update() only animates what is inside. Heights are absolute (the turret pivot sits at y = 0).
// Static parts are merged per hull / turret and cached. Vertex data carries colour and a `glow` weight, so one material draws iron and
// ember alike. Each live tank borrows its own materials from a pool, so flash / cloak / telegraph never leak between tanks.
import * as THREE from 'three';
import { FOES, LIVERY } from './const.js';

export const PI = Math.PI, TAU = PI * 2;
export const { sin, cos, abs, min, max, hypot, atan2 } = Math;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
export const hash = n => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const lin = hex => new THREE.Color(hex);
export const mixHex = (a, b, t) => lin(a).lerp(lin(b), t).getHex();

// ---------------------------------------------------------------- palette
export const C = {
  iron: 0x655c50, ironDark: 0x3a352f, ironPale: 0x9a8f7c, soot: 0x1a1714, brass: 0x9c7436, copper: 0xa8602f, bone: 0xc9b88c, boneDark: 0x867350,
  wood: 0x55391f, earth: 0x5c4a32, root: 0x8a6c44, stone: 0x958a70, tread: 0x3f3a33, verdigris: 0x54836e, bore: 0x09080a, rust: 0x7a4322, rustPale: 0xa8672f,
};

// ---------------------------------------------------------------- geometry kit
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function finish(pos, edge) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.computeVertexNormals(); // non-indexed: flat faces
  return g;
}

// Extrude a polygon of [x,z] points upward by h with a bevelled top rim (the bevel is painted as worn bright metal).
// tx/tz scale the top outline, dx slides it along X: that gives glacis plates, wedges and tapered housings.
export function prism(pts, h, { c = 0.02, tx = 1, tz = 1, dx = 0 } = {}) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [p, q] = pts[(i + 1) % pts.length]; area += a * q - p * b; }
  if (area < 0) pts = pts.slice().reverse();
  const n = pts.length, slope = (h - c) / h;
  const at = f => pts.map(([x, z]) => [x * lerp(1, tx, f) + dx * f, z * lerp(1, tz, f)]);
  const lo = at(0), mid = at(slope), full = at(1);
  const top = full.map((p, i) => {
    const a = full[(i + n - 1) % n], b = full[(i + 1) % n];
    let n1x = -(p[1] - a[1]), n1z = p[0] - a[0], n2x = -(b[1] - p[1]), n2z = b[0] - p[0];
    const l1 = hypot(n1x, n1z) || 1, l2 = hypot(n2x, n2z) || 1; n1x /= l1; n1z /= l1; n2x /= l2; n2z /= l2;
    const k = c / max(0.35, 1 + n1x * n2x + n1z * n2z);
    return [p[0] + (n1x + n2x) * k, p[1] + (n1z + n2z) * k];
  });
  const pos = [], edge = [];
  const quad = (A, ya, B, yb, i, e) => {
    const j = (i + 1) % n;
    pos.push(A[i][0], ya, A[i][1], B[i][0], yb, B[i][1], B[j][0], yb, B[j][1], A[i][0], ya, A[i][1], B[j][0], yb, B[j][1], A[j][0], ya, A[j][1]);
    for (let q = 0; q < 6; q++) edge.push(e);
  };
  for (let i = 0; i < n; i++) { quad(lo, 0, mid, h - c, i, 0); if (c > 0) quad(mid, h - c, top, h, i, 1); }
  const cap = c > 0 ? top : mid, tris = THREE.ShapeUtils.triangulateShape(cap.map(p => new THREE.Vector2(p[0], p[1])), []);
  for (const [a, b, d] of tris) {
    pos.push(cap[a][0], h, cap[a][1], cap[d][0], h, cap[d][1], cap[b][0], h, cap[b][1]);
    pos.push(lo[a][0], 0, lo[a][1], lo[b][0], 0, lo[b][1], lo[d][0], 0, lo[d][1]);
    edge.push(0, 0, 0, 0, 0, 0);
  }
  return finish(pos, edge);
}
export const rect = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
export const ngon = (r, n, rot = 0, sx = 1) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + rot; return [cos(a) * r * sx, sin(a) * r]; });
export const box = (w, h, d, o) => prism(rect(w, d), h, { c: min(0.018, h * 0.4), ...o });

// Surface through fn(u, v) -> [x,y,z]; centre(v) tells which side is outside.
export function sheet(nu, nv, fn, centre = () => [0, 0, 0]) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  let s = 0; const N = g.attributes.normal, P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const o = centre(Math.floor(i / (nu + 1)) / nv); s += N.getX(i) * (P.getX(i) - o[0]) + N.getY(i) * (P.getY(i) - o[1]) + N.getZ(i) * (P.getZ(i) - o[2]); }
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  // weld the seam normals of closed surfaces
  const M = g.attributes.normal;
  for (let j = 0; j <= nv; j++) {
    const a = j * (nu + 1), b = a + nu;
    if (hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b)) < 1e-5) {
      const m = V(M.getX(a) + M.getX(b), M.getY(a) + M.getY(b), M.getZ(a) + M.getZ(b)).normalize();
      M.setXYZ(a, m.x, m.y, m.z); M.setXYZ(b, m.x, m.y, m.z);
    }
  }
  return g;
}

// Tapered tube through points: roots, ribs, horns, chains, hoops.
export function sweep(points, r0, r1 = r0, { seg = 5, steps = 8, flat = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p)));
  const rows = [];
  for (let j = 0; j <= steps; j++) {
    const t = j / steps, o = curve.getPoint(t), d = curve.getTangent(t), side = V(0, 1, 0).cross(d);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    rows.push({ o, side, up: d.clone().cross(side).normalize(), r: lerp(r0, r1, t) });
  }
  const row = v => rows[Math.round(v * steps)];
  return sheet(seg, steps, (u, v) => { const { o, side, up, r } = row(v), a = u * TAU, x = cos(a) * r, y = sin(a) * r * flat;
    return [o.x + side.x * x + up.x * y, o.y + side.y * x + up.y * y, o.z + side.z * x + up.z * y]; }, v => row(v).o.toArray());
}
export const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(max(r, 0.0001), y)), seg);
export const latheX = (pts, seg = 10) => lathe(pts.map(([x, r]) => [r, x]), seg).rotateZ(-PI / 2); // pts: [x, radius]
export const cyl = (r0, r1, h, seg = 10) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0);
export const ball = (r, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h);
export const dome = (r, w = 12, h = 5) => new THREE.SphereGeometry(r, w, h, 0, TAU, 0, PI / 2);
export const ring = (r, t, seg = 18, m = 5) => new THREE.TorusGeometry(r, t, m, seg).rotateX(PI / 2);
export const arcWall = (r0, r1, h, half, seg = 14, c = 0.03) => {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = lerp(-half, half, i / seg); pts.push([cos(a) * r1, sin(a) * r1]); }
  for (let i = seg; i >= 0; i--) { const a = lerp(-half, half, i / seg); pts.push([cos(a) * r0, sin(a) * r0]); }
  return prism(pts, h, { c });
};

export const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _p = V(0, 0, 0), _n = V(0, 0, 0), _s = V(1, 1, 1);

// Collects parts into one vertex-coloured geometry.
export class Kit {
  constructor(glow, paint = []) { this.glowHex = glow; this.n = 0; this.paint = paint; this.d = { position: [], normal: [], color: [], glow: [], uv: [] }; this.stack = [new THREE.Matrix4()]; }
  // o: { p, r, s, g: glow weight, tip: second colour reached at the top, ao: false }
  add(geo, colour, o = {}) {
    const { p = [0, 0, 0], r = [0, 0, 0], s = 1, g = 0, tip = null, ao = true } = o;
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), Array.isArray(s) ? _s.set(...s) : _s.set(s, s, s)).premultiply(this.stack[this.stack.length - 1]);
    const src = geo.index ? geo.toNonIndexed() : geo, P = src.attributes.position, N = src.attributes.normal, E = src.attributes.edge;
    const nm = new THREE.Matrix3().getNormalMatrix(_m), flip = _m.determinant() < 0, d = this.d;
    const base = lin(colour), end = tip == null ? null : lin(tip);
    if (!g) { const q = hash(++this.n * 3.7 + 1), own = this.paint.includes(colour), f = (own ? 1.04 : 0.98) + hash(this.n * 5.3) * 0.36, rust = own ? 0.04 : q > 0.72 ? 0.34 : 0.1; for (const c of end ? [base, end] : [base]) { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; c.lerp(_c.setRGB(l * 1.12, l * 0.94, l * 0.68), own ? 0.05 : 0.22).lerp(_c.setRGB(l * 1.5 + 0.02, l * 0.72 + 0.008, l * 0.34), rust).multiplyScalar(f); } }
    let lo = 1e9, hi = -1e9; if (end) for (let i = 0; i < P.count; i++) { const y = P.getY(i); lo = min(lo, y); hi = max(hi, y); }
    for (let t = 0; t < P.count; t += 3) for (let q = 0; q < 3; q++) {
      const i = t + (flip ? [0, 2, 1][q] : q);
      _p.fromBufferAttribute(P, i); const ly = _p.y; _p.applyMatrix4(_m); _n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      _c.copy(base); if (end) _c.lerp(end, clamp((ly - lo) / (hi - lo || 1), 0, 1));
      if (!g) {
        if (E && E.getX(i)) _c.setRGB(_c.r * 1.8 + 0.085, _c.g * 1.75 + 0.074, _c.b * 1.62 + 0.056);
        if (ao) _c.multiplyScalar(lerp(0.38, 1, clamp(_p.y / 0.28, 0, 1)) * (_n.y < -0.3 ? 0.6 : 1));
      }
      d.position.push(_p.x, _p.y, _p.z); d.normal.push(_n.x, _n.y, _n.z); d.color.push(_c.r, _c.g, _c.b); d.glow.push(g);
      const ax = abs(_n.x), ay = abs(_n.y), az = abs(_n.z), k = 1.7; // box-projected grime
      if (ay >= ax && ay >= az) d.uv.push(_p.x * k, _p.z * k); else if (ax > az) d.uv.push(_p.z * k, _p.y * k); else d.uv.push(_p.x * k, _p.y * k);
    }
    return this;
  }
  light(geo, o = {}) { return this.add(geo, o.c ?? this.glowHex, { g: 1, ...o }); }
  group(p, r, fn, s = 1) {
    const m = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? V(...s) : V(s, s, s));
    this.stack.push(m.premultiply(this.stack[this.stack.length - 1])); fn(this); this.stack.pop(); return this;
  }
  sides(fn) { fn(1); fn(-1); return this; }
  rivets(list, c = C.ironPale, r = 0.013) { for (const p of list) this.add(new THREE.ConeGeometry(r, r * 0.9, 5, 1, true), c, { p }); return this; }
  build() {
    const g = new THREE.BufferGeometry(), size = { position: 3, normal: 3, color: 3, glow: 1, uv: 2 };
    for (const k in size) g.setAttribute(k, new THREE.Float32BufferAttribute(this.d[k], size[k]));
    g.computeBoundingSphere(); return g;
  }
}

// ---------------------------------------------------------------- material
let ironTex = null;
export function wornIron() { // rust blooms with dark rims, soot, flaked paint, drips, scratches
  if (ironTex) return ironTex;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d'); let n = 1; const R = () => hash(n++);
  x.fillStyle = '#ebe5da'; x.fillRect(0, 0, S, S);
  const wrap = (px, py, r, f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (px + ox > -r && px + ox < S + r && py + oy > -r && py + oy < S + r) f(px + ox, py + oy); };
  const soft = (r, tone, a) => wrap(R() * S, R() * S, r, (px, py) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${tone},${a})`); g.addColorStop(1, `rgba(${tone},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); });
  const flake = (r, tone) => { const px0 = R() * S, py0 = R() * S, q = Array.from({ length: 9 }, () => 0.45 + R() * 0.55); wrap(px0, py0, r, (px, py) => { x.fillStyle = tone; x.beginPath(); q.forEach((v, i) => { const a = i / 9 * TAU; x.lineTo(px + cos(a) * r * v, py + sin(a) * r * v); }); x.fill(); }); };
  for (let i = 0; i < 30; i++) soft(12 + R() * 34, R() < 0.6 ? '142,82,38' : '40,33,28', 0.12 + R() * 0.24);
  for (let i = 0; i < 26; i++) { const r = 4 + R() * 13, m = n; flake(r * 1.14, 'rgba(74,44,26,.5)'); n = m; flake(r, R() < 0.7 ? 'rgba(156,92,46,.62)' : 'rgba(104,94,82,.7)'); } // paint gone: rust, or bare plate
  for (let i = 0; i < 70; i++) flake(1 + R() * 3, R() < 0.6 ? 'rgba(70,40,24,.8)' : 'rgba(255,246,226,.6)');
  for (let i = 0; i < 1500; i++) { x.fillStyle = R() < 0.62 ? `rgba(22,16,12,${R() * 0.34})` : `rgba(255,246,224,${R() * 0.3})`; x.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2); }
  for (let i = 0; i < 26; i++) { const px = R() * S, py = R() * S, l = 14 + R() * 50, g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, 'rgba(92,46,20,.6)'); g.addColorStop(1, 'rgba(92,46,20,0)'); x.fillStyle = g; x.fillRect(px, py, 1.5 + R() * 3, l); }
  for (let i = 0; i < 44; i++) { const px = R() * S, py = R() * S, a = R() * TAU, l = 6 + R() * 26; x.strokeStyle = R() < 0.6 ? 'rgba(255,248,230,.5)' : 'rgba(20,14,10,.5)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + cos(a) * l, py + sin(a) * l); x.stroke(); }
  ironTex = new THREE.CanvasTexture(cv); ironTex.wrapS = ironTex.wrapT = THREE.RepeatWrapping; ironTex.colorSpace = THREE.SRGBColorSpace; ironTex.anisotropy = 4;
  return ironTex;
}

// What the ground of the present army leaves on running gear and lower plates: one colour and amount for all hulls.
const mud = { uMud: { value: new THREE.Color(0x3a2a18) }, uMudK: { value: 0 } };
export const dirtOf = (hex, k) => { mud.uMud.value.set(hex); mud.uMudK.value = k; };
// Standard material + `glow` attribute (vertex colour * glow * uGlow becomes emission) + a faint moonlit rim so hulls lift off dark floors.
export function ironMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: wornIron(), roughness: 0.7, metalness: 0.24, emissive: 0x000000, ...opts });
  m.userData.uGlow = { value: GLOW }; m.userData.uRim = { value: 0.5 }; m.userData.uRimC = { value: new THREE.Color(0.18, 0.13, 0.08) }; m.userData.uCloak = { value: 0 };
  m.userData.uArmy = { value: [new THREE.Color(0), new THREE.Color(0), new THREE.Color(0)] }; m.userData.uArmyK = { value: 0 };
  m.onBeforeCompile = sh => {
    sh.uniforms.uGlow = m.userData.uGlow; sh.uniforms.uRim = m.userData.uRim; sh.uniforms.uRimC = m.userData.uRimC; sh.uniforms.uCloak = m.userData.uCloak; sh.uniforms.uArmy = m.userData.uArmy; sh.uniforms.uArmyK = m.userData.uArmyK; Object.assign(sh.uniforms, mud);
    sh.vertexShader = 'attribute float glow; varying float vGlow; varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow; vObj = position;');
    sh.fragmentShader = `uniform float uGlow; uniform float uRim; uniform float uCloak; uniform vec3 uRimC,uMud,uArmy[3]; uniform float uArmyK; uniform float uMudK; varying float vGlow; varying vec3 vObj;
     float gtH(vec3 p) { p = fract(p * vec3(.1031, .1130, .1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
     float gtN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
       return mix(mix(mix(gtH(i), gtH(i + e.yxx), f.x), mix(gtH(i + e.xyx), gtH(i + e.yyx), f.x), f.y), mix(mix(gtH(i + e.xxy), gtH(i + e.yxy), f.x), mix(gtH(i + e.xyy), gtH(i + e.yyy), f.x), f.y), f.z); }\n` + sh.fragmentShader
      // cloaking burns the hull away in patches: it stays opaque, so nothing inside it ever shows through
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float burn = 1.0; if (uCloak > 0.004) { burn = gtN(vObj * 9.0) * 0.8 + 0.14 - uCloak; if (burn < 0.0) discard; }')
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= 1.0 - 0.9 * min(vGlow, 1.0);
       // army paint: the hull's own darks, middles and lights are pulled toward three colours picked against that army's ground (ARMY below). Strong role paint keeps its hue.
       if (uArmyK > 0.) { float al = dot(vColor.rgb, vec3(.3, .55, .15)), hi = max(vColor.r, max(vColor.g, vColor.b)), sat = (hi - min(vColor.r, min(vColor.g, vColor.b))) / (hi + .01);
         vec3 ap = mix(mix(uArmy[0], uArmy[1], smoothstep(.02, .14, al)), uArmy[2], smoothstep(.40, .95, al));
         #ifdef USE_MAP
           ap *= sampledDiffuseColor.rgb;
         #endif
         diffuseColor.rgb = mix(diffuseColor.rgb, ap, uArmyK * (1. - .75 * smoothstep(.62, .86, sat) * smoothstep(.06, .16, al)) * (1. - min(vGlow, 1.))); }
       // the worn sheet tells what the skin is: pale flecks are bare plate, its browns are scale, the rest is old paint. Mud climbs from the tracks in ragged tongues.
       float worn = 0., scale_ = 0., muddy = 0.;
       #ifdef USE_MAP
         float ml = dot(sampledDiffuseColor.rgb, vec3(.3, .55, .15)); scale_ = smoothstep(.06, .30, sampledDiffuseColor.r - sampledDiffuseColor.b); worn = smoothstep(.80, .95, ml) * smoothstep(.16, .40, dot(vColor.rgb, vec3(.3, .55, .15)));
         muddy = uMudK * smoothstep(.10, -.10, vObj.y - .16 - (.62 - ml) * .16) * (1. - min(vGlow, 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, uMud * (.55 + .6 * ml), muddy * .62);
       #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - .30 * worn + .24 * scale_ + .3 * muddy, .3, 1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = clamp(metalnessFactor * 1.15 + .38 * worn - .3 * scale_ - .5 * muddy, 0., .8);').replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
       vec3 ember = max(vec3(0.0), mix(vec3(dot(vColor.rgb, vec3(0.3, 0.5, 0.2))), vColor.rgb, 1.3));
       totalEmissiveRadiance += ember * vGlow * uGlow + (vColor.rgb * 0.6 + uRimC) * rim * uRim * (1.0 - min(vGlow, 1.0)) + vec3(.62, .6, 1.) * (1.0 - smoothstep(0.0, 0.11, burn)) * 0.7;`);
  };
  m.defines = { ...m.defines, GT_HULL: '' }; // see the light pool in render.js
  m.customProgramCacheKey = () => 'gravetread-iron';
  return m;
}
/* What each army is painted in, dark, middle and light: chosen to part it from the floor it fights on in brightness first, in hue second.
   Bone on brown mud, tallow and moss on blue ice, red lead and cream on green water, deep green and bone on pale sand, cold steel on slag. k: how far a hull goes there, b: the same for a boss, up: brightness of the whole hull, rim: strength of its rim light. */
export const ARMY = {
  trench: { c: [0x1c1814, 0xd2cba8, 0xfff8dc], k: 0.78, b: 0.45, up: 1.28 }, rime: { c: [0x10140e, 0xb85a1c, 0xf4e6c8], k: 0.78, b: 0.45, up: 1.15 }, tide: { c: [0x24120a, 0xe2641e, 0xffe2ae], k: 0.84, b: 0.55, up: 1.25 },
  dune: { c: [0x060a07, 0x0c4428, 0xe2d6b6], k: 0.8, b: 0.5, rim: 0.5, up: 0.9 }, pyre: { c: [0x181412, 0xc6ced4, 0xf8fcff], k: 0.82, b: 0.45, up: 1.4 },
};
export const paintArmy = (m, a, boss) => { if (a?.rim) m.userData.uRim.value *= a.rim; m.color.setScalar(a && !boss ? a.up : 1); m.userData.uArmyK.value = a ? boss ? a.b : a.k : 0; if (a) a.c.forEach((h, i) => m.userData.uArmy.value[i].set(h)); };

/* The dark contact line round a tank. The same shapes once more, pushed outward on the screen and drawn before every hull without writing depth: hulls cover all of it but the outside edge,
   so no line ever shows inside a tank. */
export const lineMat = (w, c) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uW: { value: w }, uC: { value: new THREE.Color(c ?? 0x120f12) } },
  vertexShader: 'uniform float uW; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vec2 d = (normalMatrix * normal).xy; float l = length(d); gl_Position = projectionMatrix * p; gl_Position.xy += d / max(l, .25) * uW * vec2(projectionMatrix[0][0], projectionMatrix[1][1]); }',
  fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
export const LINE = 1, HULL = 2; // renderOrder: the scene, then the lines, then the tanks
const lines = [], lineGeos = new WeakMap(); export const LINE_W = 0.046;
export const borrowLine = () => lines.pop() || lineMat(LINE_W), returnLine = m => { m.uniforms.uW.value = LINE_W; lines.push(m); };
export function lineGeometry(geo) { // welds the corners, then leaves out every rivet and strap: only pieces longer than a tenth of a cell shape the outline
  let g = lineGeos.get(geo); if (g) return g; const P = geo.attributes.position.array, N = geo.attributes.normal.array, n = P.length / 3, at = new Map(), id = new Int32Array(n), sum = [], up = [], lo = [], hi = [], q = v => Math.round(v * 500) + 2000;
  const top = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = q(x) * 16777216 + q(y) * 4096 + q(z); let c = at.get(k); if (c === undefined) { at.set(k, c = up.length); up.push(c); sum.push([0, 0, 0]); lo.push([x, y, z]); hi.push([x, y, z]); } id[i] = c; for (let j = 0; j < 3; j++) sum[c][j] += N[i * 3 + j]; }
  for (let i = 0; i < n; i += 3) for (let j = 1; j < 3; j++) { const a = top(id[i]), b = top(id[i + j]); if (a === b) continue; up[b] = a; for (let k = 0; k < 3; k++) { lo[a][k] = min(lo[a][k], lo[b][k]); hi[a][k] = max(hi[a][k], hi[b][k]); } }
  const pos = [], nor = []; for (let i = 0; i < n; i += 3) { const a = top(id[i]); if (hypot(hi[a][0] - lo[a][0], hi[a][1] - lo[a][1], hi[a][2] - lo[a][2]) < 0.1) continue; for (let j = i; j < i + 3; j++) { const s = sum[id[j]], l = hypot(s[0], s[1], s[2]) || 1; pos.push(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]); nor.push(s[0] / l, s[1] / l, s[2] / l); } }
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (geo.boundingSphere) g.boundingSphere = geo.boundingSphere.clone(); lineGeos.set(geo, g); return g;
}
export function lineFor(mesh, mat) { const m = new THREE.Mesh(lineGeometry(mesh.geometry), mat); m.renderOrder = LINE; m.userData.outline = true; mesh.add(m); return m; }
export const pools = { iron: [], cloth: [] };
export const make = { iron: () => ironMaterial(), cloth: () => ironMaterial({ transparent: true, opacity: 0.72, roughness: 0.95, metalness: 0, depthWrite: false, map: null }) };
export const borrow = kind => { const m = pools[kind].pop() || make[kind](); m.emissive.setRGB(0, 0, 0); m.userData.uGlow.value = GLOW; m.userData.uCloak.value = 0; m.userData.uArmyK.value = 0; m.color.setScalar(1); return m; };

// ---------------------------------------------------------------- shared assemblies
export const GLOW = 1.15; // resting ember strength; telegraphs climb well above it
export const LINK = 0.088; // tread link pitch
// Rail frame + road wheels, merged in the hull. The links are the moving part (InstancedMesh, both sides in one draw).
export function trackFrame(k, { L, H, w, z, wheels = 4, c = C.ironDark, hub = C.ironPale }) {
  k.sides(s => {
    k.add(box(L - H * 0.7, H * 0.62, w * 0.62, { c: 0.01 }), c, { p: [0, H * 0.2, s * z] });
    for (let i = 0; i < wheels; i++) {
      const x = lerp(-(L - H) / 2, (L - H) / 2, wheels > 1 ? i / (wheels - 1) : 0.5), r = H * 0.4;
      k.add(cyl(r, r, w * 0.86, 9), C.soot, { p: [x, H / 2, s * (z - w * 0.43 * s * s)], r: [PI / 2 * 1, 0, 0], s: [1, 1, 1] });
      k.add(new THREE.ConeGeometry(r * 0.55, 0.03, 6), hub, { p: [x, H / 2, s * (z + w * 0.46)], r: [s * PI / 2, 0, 0] });
    }
  });
}
let linkGeo = null;
export function linkGeometry() {
  if (linkGeo) return linkGeo;
  const k = new Kit(0);
  k.add(box(LINK * 0.84, 0.026, 1, { c: 0.008 }), C.tread, { ao: false });
  k.add(box(LINK * 0.3, 0.02, 0.9, { c: 0.006 }), C.iron, { p: [0, 0.022, 0], ao: false });
  return linkGeo = k.build();
}
export const trackLen = ({ L, H }) => 2 * (L - H) + PI * H;
export const linkCount = tr => Math.round(trackLen(tr) / LINK);
export function placeLinks(mesh, tr, offL, offR) {
  const { L, H, w, z } = tr, n = mesh.count / 2, P = trackLen(tr), st = L - H, R = H / 2 - 0.026, half = PI * H / 2;
  const e = mesh.instanceMatrix.array;
  for (let side = 0; side < 2; side++) for (let i = 0; i < n; i++) {
    let s = ((i / n) * P + (side ? offR : offL)) % P; if (s < 0) s += P;
    let x, y, a; // a = rotation about Z; the belt runs backwards on the ground when driving forward
    if (s < st) { x = -st / 2 + s; y = H / 2 + R; a = 0; }
    else if (s < st + half) { const q = (s - st) / (H / 2); x = st / 2 + sin(q) * R; y = H / 2 + cos(q) * R; a = -q; }
    else if (s < 2 * st + half) { x = st / 2 - (s - st - half); y = H / 2 - R; a = PI; }
    else { const q = (s - 2 * st - half) / (H / 2); x = -st / 2 - sin(q) * R; y = H / 2 - cos(q) * R; a = PI - q; }
    const o = (side * n + i) * 16, ca = cos(a), sa = sin(a);
    e[o] = ca; e[o + 1] = sa; e[o + 4] = -sa; e[o + 5] = ca; e[o + 10] = w; e[o + 12] = x; e[o + 13] = y; e[o + 14] = side ? z : -z; e[o + 15] = 1;
  }
  mesh.instanceMatrix.needsUpdate = true;
}
export const flameGeo = (h, r, seg = 7) => lathe([[0, h], [r * 0.26, h * 0.76], [r * 0.7, h * 0.5], [r * 1.05, h * 0.26], [r, h * 0.1], [r * 0.6, 0]], seg);
export const flame = (k, x, y, z, h, r, hot = 0xffd98a, tip = 0xff3a08) => k.add(flameGeo(h, r), hot, { p: [x, y, z], g: 1.25, tip, r: [0, hash(x * 9 + z * 7) * 6, 0] });
// Small cross finial
export const cross = (k, p, s, c, r = [0, 0, 0]) => k.group(p, r, () => { k.add(box(0.03, 0.2, 0.03, { c: 0.006 }), c); k.add(box(0.03, 0.03, 0.12, { c: 0.006 }), c, { p: [0, 0.11, 0] }); }, s);
export const chain = (k, a, b, n, c) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.add(new THREE.TorusGeometry(0.022, 0.008, 4, 6), c, { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sin(t * PI) * 0.04, lerp(a[2], b[2], t)], r: [i % 2 ? PI / 2 : 0, 0.6, 0] }); } };

// Field repairs: a plate from some other wreck, cut to fit and bolted over the hole
export const patch = (k, p, w, d, seed = 1, r = [0, 0, 0]) => k.group(p, [r[0], (hash(seed) - 0.5) * 0.5 + r[1], r[2]], () => {
  k.add(prism([[-w / 2, -d / 2], [w * 0.3, -d / 2], [w / 2, -d * 0.3], [w / 2, d / 2], [-w / 2, d / 2]], 0.016, { c: 0.006 }), [C.rust, C.ironPale, C.rustPale, 0x4c4a40][Math.floor(hash(seed + 9) * 4)], { ao: false });
  k.rivets([[-0.38, -0.36], [0.3, -0.36], [0.38, 0.36], [-0.38, 0.36]].map(([a, b]) => [a * w, 0.018, b * d]), C.ironPale, 0.012); });
export const stack = (k, x, y, z, h = 0.14, tilt = 0.2) => k.group([x, y, z], [0, 0, tilt], () => { k.add(cyl(0.034, 0.03, h, 7), C.rust); k.add(cyl(0.042, 0.042, 0.03, 7), C.ironDark, { p: [0, h - 0.015, 0] }); k.add(cyl(0.028, 0.028, 0.004, 7), C.bore, { p: [0, h + 0.015, 0], ao: false }); });

