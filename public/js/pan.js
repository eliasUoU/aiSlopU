// From room to room in The Long Below: the camera glides along a short way from one arena to the next and the crew drives along it.
// Only the new room is really there. The old one is a picture of its last moment, stood up again from its own depth (one draw), with a second look at the border behind it
// (same meshes, no memory) where the picture ends. The country of each side stops half way (uCut), so neither grows through the other.
import * as THREE from 'three';
import { GRID_W as W, GRID_H as H } from './const.js';
import { Geo, M, bag, mulM, rod } from './props.js';
import { DOOR_SIDES, FRAME } from './doors.js';

const { sin, cos, min, max, abs, floor, hypot, PI } = Math, col = h => new THREE.Color(h), ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** How far the arenas stand apart, in cells: a border on either side and the way between them. */
export const GAP = 7;
export const OUTWARD = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const LAYER = 2, SOLID = new THREE.Layers(); SOLID.set(LAYER);

/* ---------- the cut: vertices of a border that lie beyond the half way line sink out of sight. old copy: pushed back a hair, the picture lies on it. ---------- */
export const uCut = { value: new THREE.Vector4(0, 0, 0, 0) };          // normal (x, z) towards the new room, where along it the line is, on
const CUT = `if(uCut.w>0.){ vec2 gq=(modelMatrix*vec4(position,1.)).xz; float go=dot(modelMatrix[3].xz+vec2(12.,8.),uCut.xy)-uCut.z; if((dot(gq,uCut.xy)-uCut.z)*go<0.) transformed.y=min(transformed.y,-3.); }`;
const BACK = 'if(uCut.w>0.&&dot(modelMatrix[3].xz+vec2(12.,8.),uCut.xy)<uCut.z) gl_Position.z+=.004*gl_Position.w;';
/** Teaches one of three's own materials the cut. */
export function cuts(m, key) {
  const was = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (q, r) => { was.call(m, q, r); q.uniforms.uCut = uCut;
    q.vertexShader = 'uniform vec4 uCut;\n' + q.vertexShader.replace('#include <project_vertex>', `#ifndef USE_INSTANCING\n${CUT}\n#endif\n#include <project_vertex>\n#ifndef USE_INSTANCING\n${BACK}\n#endif`); };
  m.customProgramCacheKey = () => (key ?? k.call(m)) + '-cut'; return m;
}
/** For the flat sheets round an arena (sea, mist): they end half way too. */
export const SHEET = { vs: 'uniform vec4 uCut; varying float vCut;', at: `vCut=1.; if(uCut.w>0.) vCut=(dot((modelMatrix*vec4(position,1.)).xz,uCut.xy)-uCut.z)*sign(dot(modelMatrix[3].xz+vec2(12.,8.),uCut.xy)-uCut.z); ${BACK}`, fs: 'varying float vCut;', off: 'if(vCut<0.) discard;' };
/** The same for a shader of our own that draws plain depth. */
export const CUT_DEPTH = `uniform vec4 uCut; void main(){ vec3 transformed=position; ${CUT} gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`;

/* ---------- the way: one half of it, from the doorway of a side to the half way line, in the look of the biome. In the frame of that side: x across, z = 0 the edge of the grid. ---------- */
export function pourPath(G, side, { cw, ct, ci, cr, vary, flame }) {
  const { mas, slab, iron, det, soft, glow, r, key, c } = G, F = FRAME[side], at = (...a) => mulM(F, M(...a)), Z0 = -1.52, Z1 = -GAP / 2, L = Z0 - Z1, mid = (Z0 + Z1) / 2, both = f => { f(-1); f(1); }, dim = (q, k) => vary(q, .1).multiplyScalar(k);
  mas.box(2.7, 1.3, L, at(0, -.8, mid), cw);                             // the bank it lies on, going down into the dark
  const lamp = (x, y, z) => { iron.box(.15, .03, .15, at(x, y, z), cr); glow.box(.08, .12, .08, at(x, y + .075, z), col(flame).multiplyScalar(1.7)); iron.lathe([[.11, .14], [0, .23]], 4, at(x, y, z), cr, true); };
  const post = (x, z, h, cl, w = .1) => det.box(w, h + .5, w, at(x, h / 2 - .25, z, (r() - .5) * .08, r() * .4, (r() - .5) * .1), vary(cl, .15), .012, 2);
  const rope = (z0, z1, x, y, cl, w = .016) => { let p = null; for (let i = 0; i <= 5; i++) { const t = i / 5, q = [x, y - sin(t * PI) * .09, z0 + (z1 - z0) * t]; if (p) rod(iron, F, p, q, w, cl, 4); p = q; } };
  ({
    trench() { // duckboards over the mud, bags along both sides, stakes and wire
      for (let i = 0; i < 9; i++) det.box(1.72 + r() * .16, .07, .19, at((r() - .5) * .08, -.085, Z0 - .12 - i * L / 9, 0, (r() - .5) * .05, 0), dim(c.wood, 1.05), .012, i + 3); both(s => det.box(.1, .06, L, at(s * .62, -.13, mid), dim(c.wood, .7), .01, 5));
      both(s => { for (let i = 0; i < 4; i++) { bag(G, at(s * 1.16, .06, Z0 - .28 - i * .5, 0, PI / 2 + (r() - .5) * .2, 0)); if (i & 1 || r() < .5) bag(G, at(s * 1.18, .23, Z0 - .5 - i * .44, 0, PI / 2 + (r() - .5) * .3, 0)); } post(s * 1.42, Z0 - .5, .85, c.wood); post(s * 1.42, Z1 + .2, .85, c.wood); rope(Z0 - .5, Z1 + .2, s * 1.42, .78, c.rust, .011); rope(Z0 - .5, Z1 + .2, s * 1.42, .5, c.rust, .011); }); lamp(1.3, .42, Z1 + .55); },
    rime() { // flagstones swept clear between two banks of snow
      for (let i = 0; i < 3; i++) both(s => slab.box(.96, .12, L / 3 - .03, at(s * .49, -.12, Z0 - L / 6 - i * L / 3, 0, (r() - .5) * .02, 0), dim(ct, .62), .03)); both(s => { for (let i = 0; i < 4; i++) soft.box(.52 + r() * .2, .34 + r() * .22, L / 4 + .12, at(s * (1.26 + r() * .06), .02, Z0 - L / 8 - i * L / 4, 0, (r() - .5) * .2, 0), dim(c.dress, .8), .12); post(s * 1.2, Z0 - .9, .95, c.wood); }); for (let i = 0; i < 4; i++) soft.box(.3 + r() * .4, .035, .2 + r() * .3, at((r() - .5) * 1.5, -.055, Z0 - .2 - r() * L * .8, 0, r() * 3, 0), dim(c.dress, .7), .015); lamp(1.2, .78, Z0 - .9); },
    tide() { // a jetty: planks across, mooring posts, slack rope, black water on both sides
      for (let i = 0; i < 7; i++) det.box(2.14, .08, L / 7 - .03, at((r() - .5) * .06, -.09, Z0 - L / 14 - i * L / 7, 0, (r() - .5) * .02, 0), dim(col(0x7a705a), .95), .012, i + 2); both(s => { det.box(.12, .1, L, at(s * 1.08, -.02, mid), dim(col(0x6f6652), .8), .015, 4); for (const z of [Z0 - .35, Z1 + .3]) { det.lathe([[.1, -.9], [.09, .5], [.06, .55], [0, .56]], 8, at(s * 1.14, 0, z), dim(c.wood, .95)); } rope(Z0 - .35, Z1 + .3, s * 1.14, .44, col(0x9a8a60), .024); }); lamp(-1.14, .56, Z1 + .3); },
    dune() { // worn flags between low walls with a tiled band
      for (let i = 0; i < 4; i++) { const o = i & 1 ? .24 : -.2; slab.box(1.0 + o, .12, L / 4 - .025, at(-.5 + o / 2, -.12, Z0 - L / 8 - i * L / 4), dim(ct, .72), .025); slab.box(.98 - o, .12, L / 4 - .025, at(.51 + o / 2, -.12, Z0 - L / 8 - i * L / 4), dim(ct, .66), .025); }
      both(s => { mas.box(.3, .62, L, at(s * 1.2, .06, mid), vary(cw, .06), .04); slab.box(.38, .08, L, at(s * 1.2, .4, mid), dim(ct, .85), .02); for (let i = 0; i < 5; i++) det.box(.02, .1, .1, at(s * 1.045, .24, Z0 - .22 - i * L / 5, PI / 4, 0, 0), col(0x2fa39c).multiplyScalar(.7)); }); lamp(1.2, .45, Z1 + .5); },
    pyre() { // riveted plates over a glowing channel, iron rails
      for (let i = 0; i < 3; i++) { iron.box(1.86, .07, L / 3 - .05, at(0, -.09, Z0 - L / 6 - i * L / 3), dim(ci, 1.25), .015); both(s => { for (const z of [-.2, .2]) iron.box(.05, .03, .05, at(s * .84, -.05, Z0 - L / 6 - i * L / 3 + z), dim(ci, 2)); }); } det.box(2.3, .04, L, at(0, -.17, mid), col(0x120c0a));
      both(s => { glow.box(.13, .03, L, at(s * 1.04, -.11, mid), col(flame).multiplyScalar(.95)); mas.box(.26, .46, L, at(s * 1.24, -.02, mid), vary(cw, .06), .03); for (const z of [Z0 - .4, Z1 + .35]) iron.box(.1, .75, .1, at(s * 1.24, .35, z), dim(ci, 1.6), .015); iron.box(.06, .06, L, at(s * 1.24, .68, mid), dim(ci, 1.5), .01); }); lamp(-1.24, .73, Z1 + .35); },
  }[key])();
}

/* ---------- the old room as a picture with depth ---------- */
const NX = [160, 288], NY = [90, 162], DW = 640, DH = 360;
/** cloned: the border group of the kit. pour(G, side): the ways, built for the old side's half. */
export function createPan(scene, renderer, mats, low, border, paths) {
  const own = [], ghost = new THREE.Group(), way = {}; ghost.visible = false; scene.add(ghost);
  for (const m of border.children) if (m.userData.twice) { const q = new THREE.Mesh(m.geometry, m.material); q.renderOrder = -2.5; q.frustumCulled = false; ghost.add(q); }
  for (const s of DOOR_SIDES) { const g = way[s] = new THREE.Group(); g.visible = false; for (const [geo, m] of paths[s]) { const q = new THREE.Mesh(geo, m); q.renderOrder = -2.5; q.frustumCulled = false; g.add(q); own.push(geo); } ghost.add(g); }
  const depth = new THREE.WebGLRenderTarget(DW, DH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); depth.depthTexture = new THREE.DepthTexture(DW, DH, THREE.UnsignedIntType);
  const depthMat = new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, vertexShader: 'void main(){ vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p; }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' });
  const nx = NX[low ? 0 : 1], ny = NY[low ? 0 : 1], g = new THREE.BufferGeometry(), p = new Float32Array((nx + 1) * (ny + 1) * 3), ix = new Uint32Array(nx * ny * 6); { let a = 0, b = 0; for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { p[a++] = x / nx; p[a++] = y / ny; p[a++] = 0; } for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * (nx + 1) + x; ix.set([i, i + 1, i + nx + 2, i, i + nx + 2, i + nx + 1], b); b += 6; } }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  let shot = null; const u = { tC: { value: null }, tD: { value: depth.depthTexture }, uInv: { value: new THREE.Matrix4() }, uOff: { value: new THREE.Vector3() }, uCut, uK: { value: new THREE.Vector3(1, 0, 1) }, uAsp: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform highp sampler2D tD; uniform mat4 uInv; uniform vec3 uOff; varying vec3 vU; varying vec3 vW;
      void main(){ vec2 q=position.xy; float d=texture2D(tD,clamp(q,.001,.999)).r; vec4 p=uInv*vec4(q*2.-1.,d*2.-1.,1.); p/=p.w; if(p.y<-1.2){ vec4 a=uInv*vec4(q*2.-1.,-1.,1.); a/=a.w; p.xyz=a.xyz+(p.xyz-a.xyz)*((a.y+1.2)/(a.y-p.y)); }
        vW=p.xyz+uOff; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); vU=vec3(q,1.)*gl_Position.w; }`,
    fragmentShader: `uniform sampler2D tC; uniform vec4 uCut; uniform vec3 uK; uniform float uAsp; varying vec3 vU; varying vec3 vW;
      void main(){ vec2 q=vU.xy/vU.z; if(uCut.w>0.){ vec2 sx=dFdx(q)*uK.z, sy=dFdy(q)*uK.z; if(abs(sx.x*sy.y-sx.y*sy.x)*uAsp<.22&&uCut.z-dot(vW.xz,uCut.xy)<3.7+uK.y) discard; } /* torn open where something hid the border: the real one stands behind */ vec2 e=min(q,1.-q); float a=uK.x*mix(1.,smoothstep(0.,.03,min(e.x,e.y)),uK.y); if(uCut.w>0.) a*=smoothstep(-.1,.7,uCut.z-dot(vW.xz,uCut.xy)); if(a<.004) discard; gl_FragColor=vec4(texture2D(tC,q).rgb,a); }` });
  const pic = new THREE.Mesh(g, mat); pic.frustumCulled = false; pic.visible = false; scene.add(pic); own.push(g, mat, depthMat, depth, depth.depthTexture);
  const copy = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tex: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D tex; varying vec2 vU; void main(){ gl_FragColor=texture2D(tex,vU); }' });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const flat = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(tri, copy); quad.frustumCulled = false; flat.add(quad); own.push(copy, tri);
  /** Draws with nothing of the shadows touched. */
  const quiet = f => { const sm = renderer.shadowMap, a = sm.autoUpdate, n = sm.needsUpdate, t = renderer.getRenderTarget(); sm.autoUpdate = sm.needsUpdate = false; try { f(); } finally { renderer.setRenderTarget(t); sm.autoUpdate = a; sm.needsUpdate = n; } };
  const room = (w, h, half) => { const s = half ? shot?.texture : shot, i = half ? shot : shot?.image; if (shot && i.width === w && i.height === h && !!shot.isRenderTarget === half) return; shot?.dispose(); shot = half ? new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }) : new THREE.FramebufferTexture(w, h); u.tC.value = half ? shot.texture : shot; if (!half) shot.minFilter = shot.magFilter = THREE.LinearFilter; };
  const upload = new THREE.Scene(), tiny = new THREE.WebGLRenderTarget(2, 2); upload.overrideMaterial = depthMat; own.push(tiny);
  return {
    ghost, pic, way,
    /** What takes part in the depth of the picture. */
    solid(root) { root.traverse(o => { if (o.isMesh && !o.userData.thin) o.layers.enable(LAYER); }); },
    /** The room has just been drawn (into main, or on the canvas itself when there is no post): keep it, and how deep everything stands. */
    keep(camera, main) {
      u.uInv.value.copy(camera.projectionMatrix).invert().premultiply(camera.matrixWorld);
      quiet(() => {
        if (main) { room(main.width, main.height, true); copy.uniforms.tex.value = main.texture; renderer.setRenderTarget(shot); renderer.render(flat, cam); }
        else { const c = renderer.domElement; room(c.width, c.height, false); renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(shot); }
        const was = camera.layers.mask; scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); }); camera.layers.mask = SOLID.mask; scene.overrideMaterial = depthMat; renderer.setRenderTarget(depth); try { renderer.render(scene, camera); } finally { scene.overrideMaterial = null; camera.layers.mask = was; }
      });
    },
    /** Sends the meshes of a room to the card before anyone looks at it. One step each. */
    *send(root) { const l = [...root.children]; for (const o of l) { if (!o.isMesh) continue; quiet(() => { upload.add(o); renderer.setRenderTarget(tiny); renderer.render(upload, cam); }); root.add(o); yield; } },
    /** from: the side the crew comes in by; null: the picture only fades over the new room. */
    start(from) {
      const o = from && OUTWARD[from]; pic.visible = true; u.uOff.value.set(0, 0, 0); uCut.value.w = 0; mat.transparent = !from; mat.depthTest = mat.depthWrite = !!from; pic.renderOrder = from ? -.5 : 9; u.uK.value.set(1, 0, renderer.domElement.height); u.uAsp.value = renderer.domElement.width / renderer.domElement.height; if (!from) return 0;
      const size = o[0] ? W : H, D = size + GAP, half = size / 2 + GAP / 2; u.uOff.value.set(o[0] * D, 0, o[1] * D); ghost.position.set(o[0] * D, 0, o[1] * D); ghost.visible = true; const out = DOOR_SIDES[(DOOR_SIDES.indexOf(from) + 2) % 4]; for (const s of DOOR_SIDES) way[s].visible = s === out;
      uCut.value.set(-o[0], -o[1], -(W / 2 * o[0] + H / 2 * o[1]) - half, 1); return D;
    },
    step(f) { u.uK.value.x = mat.transparent ? 1 - ss(0, 1, f) : 1; u.uK.value.y = min(1, f * 7); },
    stop() { pic.visible = ghost.visible = false; uCut.value.w = 0; },
    dispose() { scene.remove(ghost, pic); shot?.dispose(); for (const o of own) o.dispose(); uCut.value.w = 0; },
  };
}

/* ---------- the crew on its way ---------- */
const wrap = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; }, END_V = 2.6;     // about as fast as a hull drives when the player takes over again
export const glide = t => ss(0, 1, t);
/** Writes into q where a hull is drawn at t (0..1) of the way: out of the old door, along the lane, to where it really stands. at: { x, y, a, ta } as it was last seen, in the old room. */
export function along(q, at, t, from, secs, dt, aim) {
  const [ox, oy] = OUTWARD[from], size = ox ? W : H, D = size + GAP, cx = W / 2, cy = H / 2, lat = max(-.55, min(.55, ox ? q.y - cy : q.x - cx)), edge = -size / 2 - GAP, x1 = q.x, y1 = q.y;
  let sx = at.x + ox * D, sy = at.y + oy * D, a0 = -((sx - cx) * ox + (sy - cy) * oy), bx, by; const a1 = max(a0, edge - .6);                       // a: along the way, 0 in the middle of the new room
  if (a0 >= a1) { bx = sx; by = sy; } else { bx = cx - ox * a1 + (ox ? 0 : lat); by = cy - oy * a1 + (ox ? lat : 0); const d = hypot(sx - bx, sy - by); if (d > 5) { sx = bx + (sx - bx) * 5 / d; sy = by + (sy - by) * 5 / d; } }
  const l1 = hypot(bx - sx, by - sy), l2 = hypot(x1 - bx, y1 - by), L = l1 + l2 || 1e-6, v = min(1.4, END_V * secs / L), t2 = t * t, t3 = t2 * t, s = L * min(1, (t3 - 2 * t2 + t) * v + 3 * t2 - 2 * t3 + (t3 - t2) * v), first = s < l1, k = first ? s / (l1 || 1) : (s - l1) / (l2 || 1);
  q.x = first ? sx + (bx - sx) * k : bx + (x1 - bx) * k; q.y = first ? sy + (by - sy) * k : by + (y1 - by) * k;
  const dir = first && l1 > .2 ? Math.atan2(by - sy, bx - sx) : Math.atan2(-oy, -ox); at.dir = (at.dir ?? at.a) + wrap(dir - (at.dir ?? at.a)) * min(1, dt * 16);
  const e = ss(.72, 1, t); q.a = at.dir + wrap(q.a - at.dir) * e; q.ta = at.ta + wrap((aim ?? q.ta) - at.ta) * ss(.05, .9, t); return q;
}
