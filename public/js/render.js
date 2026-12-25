// GRAVETREAD renderer: arena, camera, light, post. All art is original and generated here at runtime.
import * as THREE from 'three';
import * as Models from './models.js';
import { createFx, glowOf, NOISE, OUT, PREMUL } from './fx.js';
import { createRemains, setGore } from './deaths.js';
import { foeOf } from './levels.js';
import { GRID_W as W, GRID_H as H, FOES, LIVERY, BLAST_R, SPINDLE } from './const.js';
import { PASSIVES } from './items.js';
import { Geo, M, SIDES, wares, PROP, TOPS, bag, bone, deadHull, fieldGun, litterBase, litterTop, mulM, palette, pointedArch, profile, put, rng, rod, skull, wheel, wreckRun } from './props.js';
import { Cloth, SHEET, bakeBanners, bakeSeal, clothMaterial, paintRites } from './banners.js';
import { basin, drownedGate, petals, quay, watchHouse, wavesAt, yardWall } from './shore.js';
import { SANDS, brassLamp, farWall, fortTower, fortWall, kerb, town } from './sands.js';
import { createGear } from './gear.js';
import { createPickups } from './pickups.js';
import { DOOR_AT, DOOR_SIDES, FRAME, cellsOf, crack, createDoors, createLift, plug, pourDoor, sideOf } from './doors.js';
import { dirtOf, prism, sweep as tube } from './kit.js';
import { CUT_DEPTH, OUTWARD, SHEET as HALF, along, createPan, cuts, glide, pourPath, uCut } from './pan.js';
import { statsOf } from './rogue.js';

const { sin, cos, min, max, abs, floor, hypot, PI } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const col = h => new THREE.Color(h), s2 = r => (r() - .5) * 1.6;

/* The light of the arena, written over three's own for the one scene that carries a LightProbe (the probe's nine colours are put to our own use, see sky()).
   Same sums as a standard material, in a fraction of the steps: one moon with shadow, one fill without a highlight, a pool of point lights that cost nothing where
   they do not reach, and a sky worked out from its few colours instead of being read out of a blurred cube. Previews and cards keep three's own path. */
{ const C = THREE.ShaderChunk;
  if (!C.lights_fragment_begin.includes('/*gt*/')) {
    const own = s => `#ifdef USE_LIGHT_PROBES\n${s}\n#else\n`, put = (k, t) => { C[k] = own(t) + C[k] + '\n#endif'; };
    C.lights_pars_begin += `
#if defined( USE_LIGHT_PROBES ) && defined( STANDARD )
  vec3 gtIrr( vec3 n ){ vec3 e = mix( lightProbe[ 5 ], n.y > 0. ? lightProbe[ 4 ] : lightProbe[ 6 ], abs( n.y ) ); return e + lightProbe[ 7 ] * max( 0., .22 + .78 * dot( n, lightProbe[ 8 ] ) ); }
  vec3 gtSky( vec3 r, float ro ){ vec3 k = mix( lightProbe[ 1 ], lightProbe[ 0 ], smoothstep( -.7 * ro, .9, r.y ) ); k = mix( k, lightProbe[ 2 ], smoothstep( .5 * ro, -.6, r.y ) ); return k + lightProbe[ 3 ] * smoothstep( .86 - .5 * ro, .97, dot( r, lightProbe[ 8 ] ) ) * ( 1. - .7 * ro ); }
#endif`;
    put('lights_fragment_begin', `/*gt*/
  vec3 gN = normal, gV = normalize( vViewPosition ), gD = vec3( 0. ), gS = vec3( 0. ); float gRo = material.roughness, gA = gRo * gRo, gA2 = gA * gA, gQ = 1. / ( gA * 4. + 2. );
  #define GT_SPEC( L, k ) { vec3 h = normalize( L + gV ); float nh = max( dot( gN, h ), 0. ), lh = max( dot( L, h ), 0. ), d = nh * nh * ( gA2 - 1. ) + 1.0001; gS += k * ( gA2 * gQ / ( d * d * max( .1, lh * lh ) ) ); }
  { vec3 L = directionalLights[ 0 ].direction; float nl = dot( gN, L );
    if ( nl > 0. ) { float sh = 1.;
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if ( receiveShadow ) sh = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, 1., vDirectionalShadowCoord[ 0 ] );
        #ifdef GT_HULL
          sh = .34 + .66 * sh; // a hull in the shade of a wall must still stand out from the ground
        #endif
      #endif
      vec3 k = directionalLights[ 0 ].color * ( nl * sh ); gD += k; GT_SPEC( L, k ) }
    #if NUM_DIR_LIGHTS > 1
      gD += directionalLights[ 1 ].color * max( 0., dot( gN, directionalLights[ 1 ].direction ) );
    #endif
  }
  #if NUM_POINT_LIGHTS > 0
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) { vec3 l = pointLights[ i ].position + vViewPosition; float d2 = dot( l, l ), x = d2 / ( pointLights[ i ].distance * pointLights[ i ].distance );
      if ( x < 1. ) { l *= inversesqrt( d2 ); float nl = dot( gN, l ) * .92 + .08, w = 1. - x * x; if ( nl > 0. ) { vec3 k = pointLights[ i ].color * ( nl * w * w * 1.12 / ( d2 + .25 ) );
        #ifdef GT_HULL
          k /= 1. + .9 * max( k.r, max( k.g, k.b ) );
        #endif
        gD += k; GT_SPEC( l, k ) } } }
  #endif`);
    put('lights_fragment_maps', `
  { vec3 nW = inverseTransformDirection( gN, viewMatrix ), vW = inverseTransformDirection( gV, viewMatrix ), r = reflect( - vW, nW ); vec3 e = gtIrr( nW ); float nv = max( dot( gN, gV ), 0. );
    vec4 q = gRo * vec4( -1., -.0275, -.572, .022 ) + vec4( 1., .0425, 1.04, -.04 ); float a4 = min( q.x * q.x, exp2( -9.28 * nv ) ) * q.x + q.y; vec2 ab = vec2( -1.04, 1.04 ) * a4 + q.zw;
    gD += e * PI; reflectedLight.indirectSpecular += mix( gtSky( r, gRo ), gtIrr( r ), gRo * gRo ) * ( material.specularColor * ab.x + ab.y ); }`);
    put('lights_fragment_end', `
  reflectedLight.directDiffuse += gD * RECIPROCAL_PI * material.diffuseColor; reflectedLight.directSpecular += gS * RECIPROCAL_PI * material.specularColor;`);
    // 'high' reads 9 texels with a tent over them (was 16), 'low' 4 (was 17); neither asks where the moon does not reach
    C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/(SHADOWMAP_TYPE_PCF \)\s)[\s\S]*?1\.0 \/ 17\.0 \);/, `$1
    vec2 tx = 1. / shadowMapSize, uv = shadowCoord.xy, f = fract( uv * shadowMapSize + .5 ); uv -= f * tx;
    shadow = mix( mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( tx.x, 0. ), shadowCoord.z ), f.x ),
      mix( texture2DCompare( shadowMap, uv + vec2( 0., tx.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + tx, shadowCoord.z ), f.x ), f.y );`)
      .replace(/(SHADOWMAP_TYPE_PCF_SOFT \)\s)[\s\S]*?1\.0 \/ 9\.0 \);/, `$1
    vec2 tx = 1. / shadowMapSize, p = shadowCoord.xy * shadowMapSize, f = fract( p ), uv = ( floor( p ) + .5 ) * tx, a = .5 * ( 1. - f ) * ( 1. - f ), c = .5 * f * f, b = 1. - a - c;
    #define GT_ROW( y ) ( a.x * texture2DCompare( shadowMap, uv + vec2( - tx.x, y ), shadowCoord.z ) + b.x * texture2DCompare( shadowMap, uv + vec2( 0., y ), shadowCoord.z ) + c.x * texture2DCompare( shadowMap, uv + vec2( tx.x, y ), shadowCoord.z ) )
    shadow = a.y * GT_ROW( - tx.y ) + b.y * GT_ROW( 0. ) + c.y * GT_ROW( tx.y );`); } }

// One mood per descent. ground picks the floor recipe in bakeFloor, walls/border/crates go by `key`.
export const THEMES = {
  // drizzle over drowned earthworks: olive, tallow and wet brown
  trench: { mud: 0x3a2a18, ground: 0, floor: [.098, .082, .054], floorVar: [.120, .094, .056], moss: [.030, .038, .016], mossAmt: .5, wet: .56, crack: .7, rust: [.110, .058, .026], plates: .03, dirt: .10, planks: .03,
    wall: 0x7a7059, top: 0xa0957a, accent: 0xb5a987, iron: 0x3a332b, rustC: 0x5c422b, cloth: 0x4a2a20, moon: 0xe0d6b4, moonK: 2.8, sun: [2, 20, -8], fill: 0x7e8a88, fillK: .75, envTop: 0x7b8a88, envMid: 0x262a26, envLow: 0x2a2114, envK: .75,
    fog: 0x11120c, mist: 0x4a4b36, flame: 0xffb052, pit: 0, pitA: 0x070603, pitB: 0x4e4a30, pitY: -1.5, ember: 0, emberCol: 0x000000, proximity: 0x3c3a22, proxK: .05, brick: .5, out: .85,
    weather: { n: 230, v: [-1.6, -15, .8], len: .034, w: .0075, c: 0xaab0a0, k: .22, cover: .3 }, dust: 0xa8a888, dustHot: 0xffb060, dustK: .25, dustMode: 0, lift: [.044, .038, .022], tint: [1.05, .985, .89], sat: .98, grime: .9, pipes: .04, under: .25 },
  // a frozen lake at noon in winter: black ice, blue-white drifts
  rime: { mud: 0x8f9cab, ground: 1, floor: [.018, .030, .042], floorVar: [.046, .072, .092], moss: [.40, .48, .57], mossAmt: 1, wet: 2, crack: 1.5, rust: [.09, .06, .04], plates: 0, dirt: 0, planks: 0,
    wall: 0x7d868c, top: 0x8f9aa2, accent: 0xb9c4cc, iron: 0x3a4046, rustC: 0x58402f, cloth: 0x4a4f44, moon: 0xdce9ff, moonK: 2.7, sun: [-3, 15, -9], fill: 0x7ba0d0, fillK: .95, envTop: 0x9cb8d4, envMid: 0x33475c, envLow: 0x1a2a3a, envK: .8,
    fog: 0x1c2935, mist: 0x8296aa, flame: 0xffa850, pit: 1, pitA: 0x01060b, pitB: 0x1c4258, pitY: -.34, ember: 0, emberCol: 0x000000, proximity: 0x2c5a74, proxK: .03, brick: .5, out: .7,
    weather: { n: 260, v: [1.5, -1.5, .7], len: .02, w: .030, c: 0xe6eef6, k: .62, cover: .8, sway: .5 }, dust: 0xd0e0f0, dustHot: 0xffb060, dustK: .2, dustMode: 1, lift: [.018, .030, .048], tint: [.95, 1.0, 1.08], sat: .92, grime: .5, pipes: 0, under: .4 },
  // the sea in the yard: green-black water, soaked timber, rust
  tide: { mud: 0x2a3830, ground: 2, floor: [.062, .082, .076], floorVar: [.090, .092, .070], moss: [.020, .062, .036], mossAmt: .62, wet: .46, crack: .4, rust: [.128, .058, .024], plates: .05, dirt: 0, planks: 0,
    wall: 0x5a6a65, top: 0x82928a, accent: 0x9aa690, iron: 0x343f3e, rustC: 0x7a4526, cloth: 0x3d5a50, moon: 0xc2e6dc, moonK: 2.7, sun: [4, 18, -9], fill: 0x3f8c8c, fillK: .9, envTop: 0x5f9a96, envMid: 0x16302e, envLow: 0x0c2422, envK: .95,
    fog: 0x06110f, mist: 0x3e605a, flame: 0xffbe60, pit: 1, pitA: 0x01070d, pitB: 0x1d4c66, pitY: -.5, ember: 0, emberCol: 0x000000, proximity: 0x2a7a72, proxK: .06, brick: .42, out: .8,
    weather: { n: 150, v: [2.6, .25, .5], len: .05, w: .013, c: 0xbfe0d8, k: .20, cover: .2, sway: .4 }, dust: 0xa6d8c8, dustHot: 0xffc070, dustK: .5, dustMode: 1, lift: [.008, .030, .030], tint: [.92, 1.03, 1.0], sat: .95, grime: 1, pipes: .12, under: .15 },
  // salt flats under a low white sun: bone, ochre, faded glaze
  dune: { mud: 0xa8845a, ground: 3, floor: [.225, .182, .122], floorVar: [.270, .205, .125], moss: [.255, .172, .088], mossAmt: 1, wet: 2, crack: .7, rust: [.20, .11, .05], plates: 0, dirt: .06, planks: 0,
    wall: 0x9a7c52, top: 0xc0a274, accent: 0xd8c090, iron: 0x54402c, rustC: 0x7c4c28, cloth: 0x2f6b48, moon: 0xffe6b8, moonK: 3.1, sun: [-9, 14, -5], fill: 0xd09a6a, fillK: .7, envTop: 0xd6c49c, envMid: 0x8a6a40, envLow: 0x5a3c1e, envK: .6,
    fog: 0x4a371e, mist: 0xb08c58, flame: 0xffb050, pit: 3, pitA: 0x0c0703, pitB: 0x7c5830, pitY: -.62, ember: 0, emberCol: 0x000000, proximity: 0x4a3016, proxK: .02, brick: .85, out: .62,
    weather: { n: 170, v: [7, -.35, 1.2], len: .06, w: .010, c: 0xfff0d0, k: .34, cover: .5, sway: .3 }, haze: 1, dust: 0xffe8c0, dustHot: 0xffc070, dustK: .25, dustMode: 0, lift: [.020, .012, .002], tint: [1.05, 1.0, .90], sat: .95, grime: .55, pipes: 0, under: .62 },
  // the foundry never went out: black iron, slag, furnace light
  pyre: { mud: 0x1c1613, ground: 4, floor: [.050, .043, .040], floorVar: [.078, .052, .038], moss: [.022, .019, .018], mossAmt: 1, wet: .95, crack: .5, rust: [.104, .048, .022], plates: .34, dirt: .06, planks: 0,
    wall: 0x6a4232, top: 0x5c524c, accent: 0x8a7050, iron: 0x302a28, rustC: 0x5e3b25, cloth: 0x4e1a12, moon: 0xf0bc90, moonK: 2.2, sun: [2, 20, -8], fill: 0xc85a2c, fillK: .85, envTop: 0x5e463a, envMid: 0x2a1610, envLow: 0x9a3510, envK: .7,
    fog: 0x0c0605, mist: 0x4a1b0a, flame: 0xff7a2c, pit: 2, pitA: 0x120302, pitB: 0xff5410, pitY: -.45, ember: 1, emberCol: 0xff4a12, proximity: 0xff5a1c, proxK: .13, brick: .95, out: .8,
    weather: { n: 170, v: [.8, -.9, .4], len: .02, w: .024, c: 0x9a9088, k: .50, cover: .7, sway: .9 }, dust: 0x8a7a70, dustHot: 0xff7a30, dustK: .7, dustMode: 2, lift: [.024, .010, .005], tint: [1.06, .97, .88], sat: 1, grime: 1, pipes: .12, under: .1 },
};
for (const k in THEMES) THEMES[k].key = k;
/* The key light of each biome: where it stands as seen from the middle of the floor (x right, y up, z towards the player), and what is left of the open sky where it does
   not reach (haze: the glow round the moon, dome: the sky itself). Its strength follows from that in applyTheme(): a lit floor stays as bright as th.moonK made it with th.sun. */
const KEYS = { trench: { at: [-10, 10.5, -9], haze: .3, dome: .8 }, rime: { at: [-13, 9.5, -8], haze: .25, dome: .74 }, tide: { at: [-8, 10.5, -10], haze: .25, dome: .74 }, dune: { at: [-14, 9.5, -7], haze: .22, dome: .8 }, pyre: { at: [11, 11.5, -8], haze: .5, dome: 1, gain: 1.3 } };
THEMES.ossuary = THEMES.trench; THEMES.cistern = THEMES.tide; // older names

/* ================= noise + texture baking ================= */
const NS = 256; let noiseA = null, noiseB = null, noiseC = null;
function makeNoise(seed) { // tileable fbm in 0..1
  const out = new Float32Array(NS * NS), r = rng(seed); let amp = .5, tot = 0;
  for (let per = 4; per <= 128; per *= 2) {
    const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r();
    const k = per / NS; tot += amp;
    for (let y = 0; y < NS; y++) { const fy = y * k, y0 = floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * per, b = (y0 + 1) % per * per;
      for (let x = 0; x < NS; x++) { const fx = x * k, x0 = floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % per;
        out[y * NS + x] += amp * mix(mix(g[a + x0], g[a + x1], sx), mix(g[b + x0], g[b + x1], sx), sy); } }
    amp *= .55;
  }
  let lo = 9, hi = -9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
function smp(n, x, y) { // bilinear, x,y in texels
  const xf = floor(x), yf = floor(y), tx = x - xf, ty = y - yf, x0 = xf & 255, y0 = (yf & 255) << 8, x1 = xf + 1 & 255, y1 = (yf + 1 & 255) << 8;
  const a = n[y0 + x0], b = n[y1 + x0]; return (a + (n[y0 + x1] - a) * tx) * (1 - ty) + (b + (n[y1 + x1] - b) * tx) * ty;
}
// cell pattern, tileable: distance to the nearest edge between cells. Dried mud, salt polygons, pack ice and cooling slag all break this way.
function bakeCells() {
  const o = new Float32Array(NS * NS), r = rng(303), n = 8, c = NS / n, px = [], py = []; for (let i = 0; i < n * n; i++) { px.push((i % n + .12 + r() * .76) * c); py.push((floor(i / n) + .12 + r() * .76) * c); }
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { let a = 1e9, b = 1e9; const gx = floor(x / c), gy = floor(y / c); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = gx + i, cy = gy + j, k = (cy + n) % n * n + (cx + n) % n, dx = px[k] + (cx < 0 ? -NS : cx >= n ? NS : 0) - x, dy = py[k] + (cy < 0 ? -NS : cy >= n ? NS : 0) - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } o[y * NS + x] = (Math.sqrt(b) - Math.sqrt(a)) / c; }
  return o;
}
const SRGB = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) { const v = i / 4096; SRGB[i] = 255 * (v < .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055) + .5; }
const enc = v => SRGB[v <= 0 ? 0 : v >= 1 ? 4096 : v * 4096 | 0];
function dtex(data, w, h, srgb, wrap, aniso) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = srgb ? min(2, aniso) : 1; t.needsUpdate = true; return t;
}
function normalsFrom(ht, w, h, k, wrap) {
  const o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) { const yu = (y ? y - 1 : wrap ? h - 1 : 0) * w, yd = (y < h - 1 ? y + 1 : wrap ? 0 : y) * w;
    for (let x = 0; x < w; x++) { const xl = x ? x - 1 : wrap ? w - 1 : 0, xr = x < w - 1 ? x + 1 : wrap ? 0 : x, i = y * w + x;
      const dx = (ht[y * w + xl] - ht[y * w + xr]) * k, dy = (ht[yu + x] - ht[yd + x]) * k, l = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      o[i * 4] = 128 + dx * l; o[i * 4 + 1] = 128 + dy * l; o[i * 4 + 2] = 128 + l; o[i * 4 + 3] = 255; } }
  return o;
}
// tileable greyscale material sets shared by every theme (tinted through vertex colours)
function bakeMasonry(aniso) {
  const N = 512, r = rng(77), ht = new Float32Array(N * N), al = new Uint8Array(N * N * 4), ro = new Uint8Array(N * N * 4), CH = 64, rows = [];
  for (let c = 0; c < N / CH; c++) { const e = [floor(r() * 60)]; while (e[e.length - 1] < N + e[0] - 150) e.push(e[e.length - 1] + 88 + floor(r() * 70)); rows.push({ e, t: e.map(() => .72 + r() * .4), d: e.map(() => r() * .25) }); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n1 = smp(noiseA, x * .5, y * .5), n2 = noiseB[(y & 255) * NS + (x & 255)], wy = y + (n1 - .5) * 9, wx = x + (n2 - .5) * 7;
    const c = (floor(wy / CH) + 8) % 8, row = rows[c]; let xx = wx; if (xx < row.e[0]) xx += N; let k = row.e.length - 1; while (k > 0 && xx < row.e[k]) k--;
    const x1 = k < row.e.length - 1 ? row.e[k + 1] : row.e[0] + N, fy = wy - floor(wy / CH) * CH, d = min(xx - row.e[k], x1 - xx, fy, CH - fy);
    const j = sstep(1, 6, d), b = sstep(2, 15, d), chip = sstep(.5, .72, n2) * (1 - sstep(6, 26, d)); const i = y * N + x;
    ht[i] = j * .5 + b * .4 + row.d[k] + n1 * .6 + n2 * .3 - chip * .8;
    const v = row.t[k] * (.62 + n1 * .5 + n2 * .16) * mix(.24, 1, j) * (1 - chip * .4) * .96; al[i * 4] = al[i * 4 + 1] = al[i * 4 + 2] = enc(v); al[i * 4 + 3] = 255;
    ro[i * 4] = 0; ro[i * 4 + 1] = 255 * clamp(.62 + n1 * .4, 0, 1); ro[i * 4 + 2] = 0; ro[i * 4 + 3] = 255;
  }
  return { map: dtex(al, N, N, true, true, aniso), normalMap: dtex(normalsFrom(ht, N, N, 2.6, true), N, N, false, true, aniso), roughnessMap: dtex(ro, N, N, false, true, aniso) };
}
function bakeSlab(aniso) {
  const N = 512, ht = new Float32Array(N * N), al = new Uint8Array(N * N * 4), ro = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, n1 = smp(noiseA, x * .5, y * .5), n2 = noiseB[(y & 255) * NS + (x & 255)], n3 = smp(noiseB, x * .5 + 90, y * .5 + 40), pit = sstep(.68, .84, n2), cr = 1 - sstep(.0, .018, abs(n3 - .5)), lich = sstep(.6, .75, n3);
    ht[i] = n1 * .7 + n2 * .28 - pit * .4 - cr * .5; const v = (.66 + n1 * .42 + n2 * .14) * (1 - pit * .45) * (1 - cr * .65) * (1 - lich * .3); al[i * 4] = al[i * 4 + 1] = al[i * 4 + 2] = enc(v * .92); al[i * 4 + 3] = 255;
    ro[i * 4 + 1] = 255 * clamp(.5 + n1 * .5 - lich * .1, 0, 1); ro[i * 4 + 3] = 255;
  }
  return { map: dtex(al, N, N, true, true, aniso), normalMap: dtex(normalsFrom(ht, N, N, 2.2, true), N, N, false, true, aniso), roughnessMap: dtex(ro, N, N, false, true, aniso) };
}
// tileable wear shared by walls and ironwork: R drips running down, G blotches, B flakes
function bakeGrime(aniso) {
  const N = 256, o = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, a = smp(noiseB, x * 2, y * .25 + 30), b = smp(noiseA, x * 3 + 60, y * .5), n = noiseA[y * NS + x], m = noiseB[y * NS + (x + 77 & 255)], f = smp(noiseB, x * 2 + 9, y * 2);
    o[i] = 255 * sstep(.5, .74, a * .62 + b * .38); o[i + 1] = 255 * sstep(.42, .72, n * .72 + m * .28); o[i + 2] = 255 * sstep(.6, .68, m * .6 + f * .4); o[i + 3] = 255; }
  return dtex(o, N, N, false, true, aniso);
}
function bakeGrain(aniso) {
  const N = 256, ht = new Float32Array(N * N), al = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, a = smp(noiseA, x * .25, y * 2), b = smp(noiseB, x * .5, y * 4), c = noiseB[y * NS + x]; ht[i] = a * .7 + b * .4; const v = .62 + a * .4 + b * .22 - sstep(.62, .7, b) * .22 + c * .08; al[i * 4] = al[i * 4 + 1] = al[i * 4 + 2] = enc(v * .9); al[i * 4 + 3] = 255; }
  return { map: dtex(al, N, N, true, true, aniso), normalMap: dtex(normalsFrom(ht, N, N, 1.8, true), N, N, false, true, aniso) };
}

function bakeCloud(aniso) { // soft lumps for cloth, snow and sand
  const N = 256, al = new Uint8Array(N * N * 4), ht = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { const v = .74 + noiseA[i] * .3 + noiseB[i] * .12; ht[i] = noiseA[i] * .8 + noiseB[i] * .35; al[i * 4] = al[i * 4 + 1] = al[i * 4 + 2] = enc(v * .9); al[i * 4 + 3] = 255; }
  return { map: dtex(al, N, N, true, true, aniso), normalMap: dtex(normalsFrom(ht, N, N, 2, true), N, N, false, true, aniso) };
}
function blurGrid(src, w, h, r, times) {
  let a = src, b = new Float32Array(w * h);
  for (let t = 0; t < times; t++) { for (let pass = 0; pass < 2; pass++) { const sx = pass ? w : 1, n = pass ? h : w, m = pass ? w : h, st = pass ? 1 : w;
    for (let j = 0; j < m; j++) { let s = 0; const o = j * st; for (let k = -r; k <= r; k++) s += a[o + clamp(k, 0, n - 1) * sx]; for (let i = 0; i < n; i++) { b[o + i * sx] = s / (2 * r + 1); s += a[o + min(n - 1, i + r + 1) * sx] - a[o + max(0, i - r) * sx]; } } const q = a; a = b; b = q; } }
  return a;
}
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; LIN[i] = v < .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }
// Long banners on the far wall: they hang down its face and lie on into the arena (that part is painted). Clear of the corners, where the interface sits.
const HANG = { w: 1.9, split: .06 };
function hangings(tiles) { const out = [], free = (x, y) => !'#HWxo'.includes(tiles[y * W + x]); for (const [a, b] of [[2, 5], [6.5, 9], [15, 17.5], [19, 22]]) { let best = null; for (let x = a; x <= b; x += .5) { const c = [floor(x - .95), floor(x), floor(x + .94)], face = c.every(i => !'#H'.includes(tiles[i])), one = c.every(i => free(i, 0)), two = c.every(i => free(i, 1)), v = (face ? 1 : 0) + (one ? 2 : 0) + (two ? 2 : 0) - abs(x - (a + b) / 2) * .1; if (!best || v > best.v) best = { x, v, face, run: one ? two ? 2 : 1 : 0 }; } if (best.face) out.push(best); } return out; }
/* Everything lying about on the flags is painted flat into the floor: it costs nothing to draw and can never be mistaken for something solid.
   `dirt` holds colour + cover, `rel` holds R height (128 = level), G gloss. */
const blankLitter = (w, h) => { const e = new Uint8ClampedArray(w * h * 4).fill(0); for (let i = 0; i < e.length; i += 4) e[i] = 128; return [new Uint8ClampedArray(w * h * 4), e]; };
function* paintLitter(tiles, th, r, w, h, ppc, sheet, loose) {
  const mk = bg => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.scale(ppc, ppc); g.lineCap = g.lineJoin = 'round'; return g; };
  const D = mk(), E = mk('rgb(128,0,0)'), both = f => { f(D, 0); f(E, 1); }, R = (a, b) => a + (b - a) * r(), solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || '#HxW'.includes(tiles[y * W + x]), open = (x, y) => !solid(x, y) && !'o~i'.includes(tiles[y * W + x]);
  const settle = () => { D.getImageData(0, 0, 1, 1); E.getImageData(0, 0, 1, 1); }; // make the canvas work off its list now, so that no single slice pays for all of it
  const nooks = [], plain = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y)) { const s = SIDES.filter(([a, b]) => solid(x + a, y + b)); s.length ? nooks.push([x, y, s]) : plain.push([x, y]); }
  const take = l => l.splice(floor(r() * l.length), 1)[0], near = () => { const q = take(nooks); if (!q) return null; const [a, b] = q[2][floor(r() * q[2].length)]; return { x: q[0] + .5 + a * .22 + R(-.15, .15), y: q[1] + .5 + b * .22 + R(-.15, .15), a: Math.atan2(b, a) }; }, mid = () => { const q = take(plain); return q && { x: q[0] + r(), y: q[1] + r(), a: r() * 6.28 }; };
  const at = (p, f, a = p.a) => both((g, e) => { g.save(); g.translate(p.x, p.y); g.rotate(a); f(g, e); g.restore(); });
  const blob = (g, x, y, rad, seed, n = 12, wob = .5) => { const q = rng(seed); g.beginPath(); for (let i = 0; i <= n; i++) { const k = i % n, a = k / n * 6.283; if (!i) g._q = Array.from({ length: n }, () => rad * (1 - wob * q())); const a1 = (k + .5) / n * 6.283, v = g._q[k], v1 = (g._q[k] + g._q[(k + 1) % n]) / 2; i ? g.quadraticCurveTo(x + cos(a) * v, y + sin(a) * v, x + cos(a1) * v1, y + sin(a1) * v1) : g.moveTo(x + cos(a1) * v1, y + sin(a1) * v1); } g.fill(); };
  const stain = (p, rad, c, al, gloss, drops, seed = floor(r() * 1e6)) => at(p, (g, e) => { const q = rng(seed); // pooled centre, dried rim, thrown drops
    g.fillStyle = e ? `rgba(124,${gloss},0,.9)` : `rgba(${c},${al * .55})`; blob(g, 0, 0, rad, seed); g.fillStyle = e ? `rgba(122,${gloss},0,1)` : `rgba(${c},${al})`; blob(g, rad * .06, 0, rad * .74, seed + 1);
    for (let i = 0; i < drops; i++) { const a = (q() - .5) * 2.2, d = rad * (1 + q() * 1.9), z = rad * .13 * (1.3 - d / rad / 3) * (.4 + q()); g.save(); g.translate(cos(a) * d, sin(a) * d); g.rotate(a); g.scale(1.7, 1); g.beginPath(); g.arc(0, 0, max(.008, z), 0, 7); g.fill(); g.restore(); } });
  const raised = (p, path, c, hgt, a) => { at({ x: p.x + .025, y: p.y + .035, a: p.a }, (g, e) => { if (e) return; g.fillStyle = g.strokeStyle = 'rgba(0,0,0,.5)'; path(g); }, a); at(p, (g, e) => { g.fillStyle = g.strokeStyle = e ? `rgb(${128 + hgt},0,0)` : c; path(g); }, a); };
  const each = (n, get, f) => { for (let i = 0; i < n; i++) { const p = get(); if (p) f(p); } };
  const kit = { raised, at, R, r, blob, stain, each, near, mid }, pale = th.ground === 3 || th.ground === 1, wash = pale ? .5 : 1;
  yield; litterBase(kit, th.key); settle(); yield;
  // their cloth on the ground: the long banners run out from the far wall, and two flags lie where they fell
  const lay = (p, part, w, h, al, sv = 0, sh = 1) => at(p, (g, e) => { const [X, Y, sw, H] = SHEET[part]; if (e) { g.fillStyle = 'rgba(134,0,0,.85)'; g.fillRect(-w / 2, 0, w, h * .93); return; } g.globalAlpha = al; g.drawImage(sheet, X, Y + H * sv, sw, H * sh, -w / 2, 0, w, h); g.globalAlpha = 1; });
  for (const b of hangings(tiles)) if (b.run && !loose) { lay({ x: b.x + .04, y: .05, a: 0 }, 'A', HANG.w + .1, b.run, th.ground === 4 ? .66 : 1, HANG.split, 1 - HANG.split); D.save(); D.fillStyle = 'rgba(0,0,0,.16)'; D.fillRect(b.x - HANG.w / 2, 0, HANG.w, .3); D.restore(); }
  { let n = 0; for (let t = 0; t < 40 && n < 2; t++) { const p = mid(); if (!p) break; const x = floor(p.x), y = floor(p.y); let ok = y > 3; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) ok = ok && open(x + i, y + j); if (ok) { p.a = (r() < .5 ? .5 : -.5) + R(-.35, .35); lay({ x: p.x - 1, y: p.y - .5, a: p.a }, n ? 'C' : 'B', 1.9, 1.16, th.ground === 4 ? .58 : .84); n++; } } }
  settle(); yield;
  // soot and silt drifts, then the older stains
  each(26, mid, p => stain(p, R(.4, 1.3), '16,12,8', R(.12, .3) * wash, 0, 0)); each(16, near, p => stain(p, R(.3, .7), '14,10,7', R(.3, .5) * wash, 0, 0));
  each(9, near, p => stain(p, R(.2, .55), '92,42,16', R(.25, .5), 0, 5));
  each(pale ? 4 : 7, mid, p => stain(p, R(.14, .46), '11,9,7', .8, 235, 5)); // oil
  each(3 + floor(r() * 2), mid, p => { const a = R(.24, .42); stain(p, a, '74,16,10', .82, 60, 15); if (r() < .6) at(p, (g, e) => { if (e) return; const L = R(1.1, 2.4); for (let i = 0; i < 9; i++) { const y = (i - 4) * a * .16 + R(-.02, .02), l = L * R(.45, 1), gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, 'rgba(70,15,10,.6)'); gr.addColorStop(1, 'rgba(70,15,10,0)'); g.strokeStyle = gr; g.lineWidth = R(.02, .07); g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(l * .5, y + .1, l, y + R(-.12, .2)); g.stroke(); } }); });
  each(2, near, p => stain(p, R(.16, .28), '74,16,10', .8, 40, 10)); // old, dry and brown
  each(6, mid, p => { const L = R(1.5, 4.5), b = R(-1, 1), m = [.17, -.17, .13, -.2]; at(p, (g, e) => { for (const o of m) { g.strokeStyle = e ? 'rgba(104,0,0,.8)' : o % .02 ? 'rgba(0,0,0,.34)' : 'rgba(196,178,140,.16)'; g.lineWidth = .022; g.beginPath(); g.moveTo(-L / 2, o); g.quadraticCurveTo(0, o + b, L / 2, o); g.stroke(); } }); }); // drag marks
  if (th.ground === 0 || th.ground === 4)  each(4, near, p => { const z = .2, x = floor(p.x) + .5, y = floor(p.y) + .5, q = { x, y, a: 0 }; stain(q, .52, '80,38,16', .5, 0, 0); at(q, (g, e) => { g.fillStyle = e ? 'rgb(120,40,0)' : `rgb(${th.pit === 1 ? '66,58,40' : '58,44,32'})`; g.fillRect(-z - .06, -z - .06, z * 2 + .12, z * 2 + .12); for (let i = 0; i < 5; i++) { g.fillStyle = e ? 'rgb(70,0,0)' : 'rgb(8,6,5)'; g.fillRect(-z + i * z * .42, -z, z * .24, z * 2); } }); });
  settle(); yield; { const room = q => { let best = null, bs = -1; for (let t = 0; t < 60; t++) { const x = q + .2 + r() * (W - 2 * q - .4), y = q + .3 + r() * (H - 2 * q - .6); let bad = 0; for (const [a, b] of taken) if (hypot(a - x, b - y) < q + 1.6) bad += 3; for (const b of runs) if (y < 2 + q && abs(b.x - x) < 1 + q) bad += 2; for (let j = floor(y - q); j <= y + q; j++) for (let i = floor(x - q); i <= x + q; i++) if (!open(i, j)) bad += solid(i, j) ? 1 : .6; const s = 20 - bad + (q > 1 ? 1 - hypot(x - W / 2, y - H / 2) * .12 : 0); if (s > bs) { bs = s; best = [x, y]; } if (!bad && q < 1) break; } if (!best || bs < (q > 1 ? 15.5 : 18.5)) return null; taken.push(best); return { x: best[0], y: best[1], a: 0 }; }, taken = [], runs = loose ? [] : hangings(tiles).filter(b => b.run); paintRites(kit, th.key, room); settle(); yield; }
  litterTop(kit, th.key);
  each(3, mid, p => { const n = 3 + floor(r() * 5), sl = R(-.2, .2); at({ ...p, a: R(-.4, .4) }, (g, e) => { if (e) return; g.strokeStyle = 'rgba(205,194,164,.34)'; g.lineWidth = .026; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(i * .075, 0); g.lineTo(i * .075 + sl * .2, .24 + (i % 3) * .015); g.stroke(); } if (n > 4) { g.beginPath(); g.moveTo(-.05, .2); g.lineTo(n * .075, .05); g.stroke(); } }); }); // somebody kept count
  const d = D.getImageData(0, 0, w, h).data; yield; return [d, E.getImageData(0, 0, w, h).data];
}
// a generator: the bake is spread over frames while the mission card is up
// plain: one kind of ground from edge to edge, nothing lying on it. loose: no banners run out from the far wall (rooms).
function* bakeFloor(tiles, th, ppc, seed, aniso, sheet, { plain = false, loose = false } = {}) {
  const w = W * ppc, h = H * ppc, r = rng(seed), LW = W * 2, LH = H * 2, lat = new Int16Array(LW * LH).fill(-1), slabs = [];
  const sizes = [[4, 4], [4, 2], [2, 4], [2, 2], [3, 2], [2, 3], [2, 2], [2, 1], [1, 2], [1, 1]];
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { if (lat[y * LW + x] >= 0) continue; const o = r() < .12 ? 0 : 1 + floor(r() * 7);
    for (let s = o; s < sizes.length; s++) { const [sw, sh] = sizes[s]; let ok = x + sw <= LW && y + sh <= LH; for (let j = 0; ok && j < sh; j++) for (let i = 0; i < sw; i++) if (lat[(y + j) * LW + x + i] >= 0) { ok = false; break; }
      if (!ok) continue; const id = slabs.length, q = r(), small = sw * sh <= (th.ground === 4 ? 9 : 6); // what fills the bed: 0 stone, 1 riveted plate, 2 earth and rubble, 3 boards, 4 setts
      const kind = small && q < th.plates ? 1 : small && q < th.plates + th.dirt ? 2 : small && q < th.plates + th.dirt + th.planks ? 3 : q > .93 ? 4 : 0;
      slabs.push({ x0: x / 2, y0: y / 2, x1: (x + sw) / 2, y1: (y + sh) / 2, t: .72 + r() * .5, v: r() * r(), d: r() * .34, tx: (r() - .5) * .5, ty: (r() - .5) * .5, kind, al: sw > sh, ch: r() });
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) lat[(y + j) * LW + x + i] = id; break; } }
  // line art: cracks (red) and a worn ring of gutters cut round the middle (green)
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.scale(ppc, ppc); g.lineCap = 'round';
  const nCr = 44 * th.crack; for (let i = 0; i < nCr; i++) { let x = r() * W, y = r() * H, a = r() * 6.28; const br = (x, y, a, n, lw) => { for (let k = 0; k < n; k++) { const nx = x + cos(a) * .13, ny = y + sin(a) * .13; g.strokeStyle = '#f00'; g.lineWidth = lw * (1 - k / n * .7) * (.6 + r() * .8); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - .5) * 1.5; if (lw > .02 && r() < .16) br(x, y, a + (r() < .5 ? 1 : -1) * (.6 + r() * .5), n >> 1, lw * .7); } }; br(x, y, a, 4 + floor(r() * 9), .035 + r() * .04); }
  g.strokeStyle = '#0f0'; g.translate(W / 2, H / 2); const circ = (R, lw) => { g.lineWidth = lw; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); };
  circ(4.9, .12); circ(4.6, .03); circ(1.5, .1); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832 + .26; g.lineWidth = .09; g.beginPath(); g.moveTo(cos(a) * 1.5, sin(a) * 1.5); g.lineTo(cos(a) * 4.9, sin(a) * 4.9); g.stroke(); }
  const line = g.getImageData(0, 0, w, h).data; const [dirt, rel] = plain ? blankLitter(w, h) : yield* paintLitter(tiles, th, r, w, h, ppc, sheet, loose); yield;
  // blurred occupancy: contact shade near walls, glow near pits, soft outlines for slow ground and ice
  const G = 8, gw = W * G, gh = H * G, grid = f => { const o = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) o[y * gw + x] = f(tiles[floor(y / G) * W + floor(x / G)], x, y); return o; };
  const occ = grid((t, x, y) => t === '#' || t === 'H' ? 1 : t === 'W' ? .8 : t === 'x' ? .55 : !plain && (x < 1 || y < 1 || x > gw - 2 || y > gh - 2) ? 1 : 0);
  const ao = blurGrid(occ, gw, gh, 2, 2), film = blurGrid(occ, gw, gh, 5, 2), pr = blurGrid(grid(t => t === 'o' ? 1 : 0), gw, gh, 6, 3), some = c => tiles.includes(c) ? blurGrid(grid(t => t === c ? 1 : 0), gw, gh, 2, 2) : null, slow = some('~'), ice = some('i');
  const ht = new Float32Array(w * h), al = new Uint8Array(w * h * 4), orm = new Uint8Array(w * h * 4), inv = 1 / ppc, [f0, f1, f2] = th.floor, [v0, v1, v2] = th.floorVar, [m0, m1, m2] = th.moss, [r0, r1, r2] = th.rust, gk = th.ground;
  const gs = (a, x, y) => { x = clamp(x * G - .5, 0, gw - 1.01); y = clamp(y * G - .5, 0, gh - 1.01); const xi = x | 0, yi = y | 0, tx = x - xi, ty = y - yi, i = yi * gw + xi; return mix(mix(a[i], a[i + 1], tx), mix(a[i + gw], a[i + gw + 1], tx), ty); };
  // harbour: which cells are slipway stone; the rest is boards
  const stone = new Uint8Array(W * H); if (gk === 2) for (let k = 0; k < 5; k++) { const sw = 3 + floor(r() * 6), sh = 2 + floor(r() * 4), sx = floor(r() * (W - sw + 1)), sy = floor(r() * (H - sh + 1)); for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x++) stone[y * W + x] = 1; }
  yield;
  for (let y = 0; y < h; y++) { if ((y & 15) === 15) yield; for (let x = 0; x < w; x++) {
    const i = y * w + x, i4 = i * 4, u = x * inv, v = y * inv, n1 = smp(noiseA, u * 37, v * 37), n2 = smp(noiseB, u * 88, v * 88), lo = smp(noiseA, u * 7.3 + 50, v * 7.3 + 20), lo2 = smp(noiseB, u * 9.1 + 10, v * 9.1 + 90);
    const a = gs(ao, u, v), fl = gs(film, u, v), p = gs(pr, u, v), shade = (1 - .74 * sstep(.03, .72, a)) * (1 - .44 * sstep(.05, .6, fl)); let c0, c1, c2, hh, gls, e = 0, wet = 0;
    if (gk === 1) { // black lake ice, white fractures, thin blown snow
      const cell = smp(noiseC, u * 26 + n1 * 14, v * 26 + n2 * 9), crk = (1 - sstep(.012, .05 + lo2 * .03, cell)) * sstep(.52, .74, lo2 + (n1 - .5) * .2) * .9, fine = line[i4] / 255, bub = sstep(.74, .84, n2) * sstep(.5, .7, lo);
      const deep = sstep(.3, .75, lo * .6 + n1 * .4), q = .72 + n1 * .5; c0 = mix(f0, v0, deep) * q; c1 = mix(f1, v1, deep) * q; c2 = mix(f2, v2, deep) * q; const wh = clamp(crk * .8 + fine * .55 + bub * .3, 0, 1); c0 = mix(c0, .30, wh); c1 = mix(c1, .40, wh); c2 = mix(c2, .48, wh);
      const sn = sstep(.44, .62, lo * .55 + lo2 * .32 + fl * .62 + (n1 - .5) * .28 + (n2 - .5) * .12 - p * .5), st = .50 + n1 * .34 + n2 * .16; c0 = mix(c0, m0 * st, sn * .86); c1 = mix(c1, m1 * st, sn * .86); c2 = mix(c2, m2 * st, sn * .86);
      const s = shade * .5 + .5; c0 *= s; c1 *= s; c2 *= s; hh = .4 - (crk + fine) * .22 + sn * (.35 + n1 * .5 + n2 * .16); gls = mix(.30 + n1 * .22, .92, sn);
    } else {
      const uu = clamp(u + (n1 - .5) * .1, 0, W - .001), vv = clamp(v + (n2 - .5) * .1, 0, H - .001), s = slabs[lat[floor(vv * 2) * LW + floor(uu * 2)]], K = s.kind, boards = gk === 2 && !stone[floor(clamp(v + (n1 - .5) * .06, 0, H - .001)) * W + floor(clamp(u + (n2 - .5) * .06, 0, W - .001))];
      const ex = min(uu - s.x0, s.x1 - uu), ey = min(vv - s.y0, s.y1 - vv), chip = max(0, .17 * s.ch - ex - ey) * 1.6 + sstep(.66, .8, n1) * .05 * s.ch, d = min(ex, ey) - chip; // corners knocked off, edges bitten
      let j = sstep(.004, .055, d), b = sstep(.01, .17, d), sd = s.d, lum = s.t, rs = 0, gl = .52 + n1 * .38, vr = s.v * .9, bd = 0;
      if (boards) { // quay planking: long boards, nailed, gaps black with the water under them
        const row = floor(v * 3.5), fv = v * 3.5 - row, off = (row * 7.31 % 1) * 5, bx = (u + off) / 3.6, k = floor(bx), fu = (bx - k) * 3.6, hs = (row * 12.9898 + k * 78.233), hv = sin(hs) * 43758.5453, q = hv - floor(hv), gap = min(fv, 1 - fv) / 3.5, end = min(fu, 3.6 - fu), gr = smp(noiseB, u * 13, v * 150 + q * 90);
        bd = 1; j = sstep(.008, .034, gap + (n1 - .5) * .02) * sstep(.006, .03, end); const nail = (1 - sstep(.018, .03, hypot(min(end, 9) - .09, abs(gap - .06)))); lum = (.55 + q * .75) * (.62 + gr * .62) * (1 - nail * .6); sd = .1 + gr * .3 + q * .18; b = 1; vr = q; gl = .60 + gr * .25;
      } else if (K === 1) { // riveted iron let into the floor
        const rx = min(ex, abs((u * 4 % 1) - .5) / 4), ry = min(ey, abs((v * 4 % 1) - .5) / 4), rv = ex < .11 || ey < .11 ? 1 - sstep(.022, .034, hypot(ex < .11 ? ex - .065 : rx, ey < .11 ? ey - .065 : ry)) : 0; rs = 1; sd = .32 + rv * .45; lum *= .78 + rv * .35; b = 1; gl = .42 + n1 * .3;
      } else if (K === 2) { const st = sstep(.52, .66, smp(noiseA, u * 60 + 9, v * 60)); b *= .4; sd = -.1 + st * .5; lum *= .52 + st * .5; gl = .95; } else if (K === 3) { const q = (s.al ? v : u) * 5 % 1, e = min(q, 1 - q), gr = smp(noiseB, s.al ? u * 14 : u * 150, s.al ? v * 150 : v * 14); j *= sstep(.02, .09, e); sd = .15 + gr * .2; lum *= .5 + gr * .55; b = 1; gl = .8; }
      else if (K === 4) { const row = floor(v * 4), q = (u * 3 + (row & 1) * .5) % 1, p = v * 4 % 1; j *= sstep(.03, .13, min(q, 1 - q, p, 1 - p) + (n2 - .5) * .1); }
      if (gk === 2 && !bd && !K && s.ch > .45) { const q = max(0, wavesAt(u * 4, v * 4)) * sstep(.04, .1, d) * sstep(.25, .5, n1 + s.ch * .3); sd -= q * .5; lum *= 1 - q * .42; } // old paving cut with waves
      const cr = line[i4] / 255 * (K === 1 || bd ? 0 : 1), sg = line[i4 + 1] / 255 * sstep(.36, .56, lo2) * (K === 1 ? .2 : bd ? 0 : 1);
      hh = j * .6 + b * .38 + sd + (bd ? 0 : (uu - s.x0) * s.tx + (vv - s.y0) * s.ty) + n1 * .5 + n2 * .26 - cr * .75 - sg * .6;
      wet = sstep(th.wet, th.wet + .1, lo * .8 + a * .12 + p * .25 + (1 - j) * .1 - hh * .06 + .03);
      let ms = clamp(sstep(.40, .78, lo2 * .72 + fl * .55 + (1 - j) * .42 - .06 + (n2 - .5) * .5) * th.mossAmt, 0, 1);
      const blot = smp(noiseB, u * 4.2 + 30, v * 4.2 + 70), sh = lum * (.52 + n1 * .58 + n2 * .28) * mix(gk === 3 ? .42 : .2, 1, j) * (1 - cr * .7) * (1 - sg * .5) * shade * mix(1, .6, wet) * 1.2 * mix(gk === 3 ? .8 : .6, gk === 3 ? 1.16 : 1.34, blot);
      c0 = mix(f0, v0, vr); c1 = mix(f1, v1, vr); c2 = mix(f2, v2, vr); let ru = sstep(.56, .8, smp(noiseA, u * 13 + 40, v * 13 + 8) * .7 + n2 * .3 + p * (th.pit === 1 ? .45 : 0)) * .5;
      if (rs) { ru = .35 + .65 * sstep(.35, .62, n1 * .6 + lo2 * .4); c0 = c0 * .4 + .02; c1 = c1 * .4 + .018; c2 = c2 * .4 + .018; } else if (bd) { c0 = mix(.088, .132, vr); c1 = mix(.080, .100, vr); c2 = mix(.062, .064, vr); ru *= .4; } else if (K === 3) { c0 = .105; c1 = .066; c2 = .036; ru = 0; } else if (K === 2) { c0 = mix(c0, .07, .7); c1 = mix(c1, .05, .7); c2 = mix(c2, .03, .7); }
      if (gk === 3 && sg > 0) { const sG = sg * .6; c0 = mix(c0, .12, sG); c1 = mix(c1, .24, sG); c2 = mix(c2, .22, sG); } // the last of a glazed inlay
      c0 = mix(c0, r0, ru) * sh; c1 = mix(c1, r1, ru) * sh; c2 = mix(c2, r2, ru) * sh; const md = .42 + n2 * .9;
      if (gk === 0) { // mud creeping over the flags, dried and split in places
        const mu = sstep(.36, .50, lo * .52 + lo2 * .36 + fl * .30 + (1 - j) * .07 + (n1 - .5) * .22), ck = sstep(.60, .72, lo2) * (1 - sstep(.02, .1, smp(noiseC, u * 70 + n1 * 6, v * 70))), t = (.45 + n1 * .75 + n2 * .3) * shade * (1 - ck * .6) * mix(.72, 1.25, blot);
        const pud = sstep(.55, .63, smp(noiseA, u * 11 + 5, v * 11 + 60) * .7 + (1 - n1) * .3) * mu; c0 = mix(c0, mix(.128, .038, pud) * t, mu * .95); c1 = mix(c1, mix(.074, .029, pud) * t, mu * .95); c2 = mix(c2, mix(.035, .018, pud) * t, mu * .94); hh = mix(hh, .55 + n1 * .8 + n2 * .35 - ck * .5, mu); wet = max(wet * (1 - mu), pud); ms *= 1 - mu * .6; gl = mix(gl, .72, mu);
      } else if (gk === 3) { // salt polygons in the open, blown sand against the walls
        const cell = smp(noiseC, u * 40 + n1 * 10, v * 40 + n2 * 8), sa = sstep(.40, .50, lo * .62 + lo2 * .3 + (n1 - .5) * .22 - fl * .42), rim = 1 - sstep(.03, .16, cell), t = (.74 + n1 * .32 + n2 * .14) * shade; c0 = mix(c0, mix(.34, .47, rim) * t, sa * .88); c1 = mix(c1, mix(.295, .415, rim) * t, sa * .88); c2 = mix(c2, mix(.225, .325, rim) * t, sa * .88); hh = mix(hh, .7 + rim * .5 + n2 * .2, sa); gl = mix(gl, .8, sa);
        ms = sstep(.40, .62, lo2 * .6 + fl * .8 + (n1 - .5) * .4) * (1 - sa * .6);
      } else if (gk === 4 && !rs) { // clinker crust; where it is thin the heat still shows
        const cell = smp(noiseC, u * 44 + n1 * 16, v * 44 + n2 * 10), cl = sstep(.46, .60, lo * .6 + lo2 * .36 + p * .5 + (n1 - .5) * .16), jn = 1 - sstep(.02, .10, cell), t = (.4 + n1 * .9 + n2 * .3) * shade * (1 - jn * .7); c0 = mix(c0, .050 * t, cl * .94); c1 = mix(c1, .043 * t, cl * .94); c2 = mix(c2, .042 * t, cl * .94); hh = mix(hh, .4 + sstep(0, .3, cell) * .8 + n1 * .5, cl); gl = mix(gl, .5 + n2 * .3, cl); ms *= 1 - cl;
        e = cl * jn * sstep(.50, .74, lo2 * .7 + p * .75 + blot * .2) * (.35 + n2 * .8);
      }
      if (gk === 4) { e = max(e, sstep(.62, .86, lo2 + p * .4) * max(cr, rs ? 0 : (1 - sstep(.0, .035, d)) * .7) * (.3 + n2)); ms *= .9; }
      c0 = mix(c0, m0 * md, ms); c1 = mix(c1, m1 * md, ms); c2 = mix(c2, m2 * md, ms); if (ms > .2) hh += ms * n2 * .4; hh = mix(hh, .55, wet * .93); gls = mix(clamp(gl + ms * .3, 0, 1), gk ? .12 : .42, wet);
    }
    hh += (rel[i4] - 128) * .02; const gz = rel[i4 + 1] / 255, da = dirt[i4 + 3] / 255 * (.72 + n1 * .5); if (da > 0) { const k = min(1, da), q = (.62 + n2 * .75) * (1 - .4 * a); c0 = mix(c0, LIN[dirt[i4]] * q, k); c1 = mix(c1, LIN[dirt[i4 + 1]] * q, k); c2 = mix(c2, LIN[dirt[i4 + 2]] * q, k); }
    gls = clamp(gls - gz * .3, 0, 1); if (gz > .5) gls = mix(gls, .12, gz * .5);
    if (slow) { const q = gs(slow, u, v) + (n1 - .5) * .42 + (lo2 - .5) * .24 + .03, m = sstep(.40, .56, q), rim = sstep(.26, .44, q) * (1 - sstep(.46, .66, q)), t = shade * .4 + .6; if (m > 0 || rim > 0) { let s0, s1, s2, sh_, sg_ = .9, cov = .97; const wv = sin((u * .8 + v * 2.1) * 8.5 + lo * 13 + n1 * 3.4) * .5 + .5;
      if (gk === 0 || gk === 2) { // mud, never open water: churned into ridges, the hollows darker and a little wet; redder at the quay, or the green light there makes stone of it
        const rut = smp(noiseB, u * 26 + n1 * 9, v * 60), hol = sstep(.46, .62, smp(noiseA, u * 16, v * 16 + 30) * .7 + (1 - rut) * .32), k = (.62 + rut * .75 + n2 * .28) * (1 - hol * .42), g = gk === 2 ? 1 : 0;
        s0 = mix(.076, .092, g) * k; s1 = mix(.049, .044, g) * k; s2 = mix(.026, .015, g) * k; sh_ = rut * 1.9 + n1 * .7 - hol * .5; sg_ = mix(.62, .40, hol); e = 0; }
      else if (gk === 1) { const lump = .80 + n1 * .20 + lo * .12; const hol = 1 - .30 * sstep(.48, .75, smp(noiseB, u * 19, v * 27)); s0 = .47 * lump * hol; s1 = .56 * lump * hol; s2 = .67 * lump * (hol * .8 + .2); sh_ = 1.3 + n1 * 1.6 + smp(noiseA, u * 22, v * 22) * 1.8; sg_ = .95; }
      else if (gk === 3) { s0 = mix(.33, .50, wv); s1 = mix(.195, .325, wv); s2 = mix(.080, .155, wv); sh_ = .9 + wv * 1.1 + n1 * .4; }
      else { const lump = .62 + n1 * .5 + n2 * .16; s0 = .185 * lump; s1 = .172 * lump; s2 = .165 * lump; sh_ = 1 + n1 * 1.8 + n2 * .5; e *= 1 - m; }
      c0 = mix(c0, s0 * t, m * cov); c1 = mix(c1, s1 * t, m * cov); c2 = mix(c2, s2 * t, m * cov); hh = mix(hh, sh_, m); gls = mix(gls, sg_, m); wet *= 1 - m;
      const k = 1 - rim * (gk === 3 ? .25 : .5); c0 *= k; c1 *= k; c2 *= k; hh += rim * .7; } }
    if (ice) { const q = gs(ice, u, v) + (n1 - .5) * .26 + (lo - .5) * .2 + .03, m = sstep(.42, .5, q); if (m > 0) { const rim = 1 - sstep(.5, .66, q), cell = smp(noiseC, u * 17 + n2 * 5, v * 17), ck = (1 - sstep(.006, .03, cell)) * .8, scr = sstep(.70, .76, smp(noiseB, u * 9 + v * 50, v * 9 - u * 50)) * sstep(.45, .6, lo2) * .45, wh = clamp(ck + scr + rim * .9, 0, 1), t = (.82 + n1 * .28) * (shade * .4 + .6), bl = sstep(.3, .7, lo * .5 + n1 * .5);
      c0 = mix(c0, mix(mix(.045, .100, bl), .50, wh) * t, m); c1 = mix(c1, mix(mix(.150, .245, bl), .62, wh) * t, m); c2 = mix(c2, mix(mix(.215, .325, bl), .70, wh) * t, m); hh = mix(hh, .7 - ck * .3 + rim * .5, m); gls = mix(gls, .07 + wh * .4, m); e *= 1 - m; wet = max(wet, m * .5); } }
    al[i4] = enc(c0); al[i4 + 1] = enc(c1); al[i4 + 2] = enc(c2); al[i4 + 3] = 255; ht[i] = hh;
    orm[i4] = 255 * clamp(e, 0, 1); orm[i4 + 1] = 255 * clamp(gls, 0, 1); orm[i4 + 2] = 255 * clamp(p * 2.2, 0, 1); orm[i4 + 3] = 255;
  } }
  yield;
  return { map: dtex(al, w, h, true, false, aniso), normalMap: dtex(normalsFrom(ht, w, h, 2.2 * ppc / 80, false), w, h, false, false, aniso), roughnessMap: dtex(orm, w, h, false, false, aniso) };
}

/* The floor of one room, put together on the GPU from sheets that serve the whole descent: the bare floor, slow ground and (on the lake) ice, each from edge to edge, and a small map of
   where walls, pits, slow ground and ice are. Same sums as in bakeFloor. A turned or mirrored floor in every room keeps them apart. */
function createComposer(renderer, w, h, aniso, th, base, slow, ice) {
  const rt = new THREE.WebGLRenderTarget(w, h, { count: 3, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.textures[0].colorSpace = THREE.SRGBColorSpace;
  const G = 8, gw = W * G, gh = H * G, A = new Uint8Array(gw * gh * 4), B = new Uint8Array(gw * gh * 4), small = d => { const t = new THREE.DataTexture(d, gw, gh); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }, tA = small(A), tB = small(B);
  const nz = new Uint8Array(NS * NS * 4); for (let i = 0; i < NS * NS; i++) { nz[i * 4] = noiseA[i] * 255; nz[i * 4 + 1] = noiseB[i] * 255; nz[i * 4 + 2] = min(1, noiseC[i]) * 255; nz[i * 4 + 3] = 255; } const tN = new THREE.DataTexture(nz, NS, NS); tN.wrapS = tN.wrapT = THREE.RepeatWrapping; tN.magFilter = tN.minFilter = THREE.LinearFilter; tN.needsUpdate = true;
  const drift = [[.115, .070, .034, .75], [.215, .262, .312, .9], [.024, .058, .036, .5], [.215, .148, .078, .8], [.024, .020, .018, .7]][th.ground], u = n => ({ value: n });
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: ice ? { ICE: 1 } : {}, uniforms: { bM: u(base.map), bN: u(base.normalMap), bO: u(base.roughnessMap), sM: u(slow.map), sN: u(slow.normalMap), sO: u(slow.roughnessMap), iM: u(ice?.map), iN: u(ice?.normalMap), iO: u(ice?.roughnessMap), mA: u(tA), mB: u(tB), nz: u(tN), uF: u(new THREE.Vector2()), uD: u(new THREE.Vector4(...drift)), uG: u(th.ground), uE: u(th.ember) },
    vertexShader: 'out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; in vec2 vU; layout(location=0) out vec4 oM; layout(location=1) out vec4 oN; layout(location=2) out vec4 oR; uniform sampler2D bM,bN,bO,sM,sN,sO,iM,iN,iO,mA,mB,nz; uniform vec2 uF; uniform vec4 uD; uniform float uG,uE;
      void main(){ vec2 p=vU*vec2(24.,16.), b=mix(vU,1.-vU,uF); vec4 c=vec4(texture(bM,b).rgb,1.); vec3 n=texture(bN,b).xyz*2.-1.; n.xy*=1.-2.*uF; vec3 o=texture(bO,b).rgb;
        float n1=texture(nz,p*37./256.).r, n2=texture(nz,p*88./256.).g, lo=texture(nz,(p*7.3+vec2(50.,20.))/256.).r, lo2=texture(nz,(p*9.1+vec2(10.,90.))/256.).g; vec4 a=texture(mA,vU), q=texture(mB,vU);
        float shade=(1.-.74*smoothstep(.03,.72,a.r))*(1.-.44*smoothstep(.05,.6,a.g)); float dr=smoothstep(.40,.66,a.g*1.15+lo2*.34+(n1-.5)*.3+(n2-.5)*.12-a.b*.5)*uD.a; // blown and trodden in against the walls
        c.rgb=mix(c.rgb,uD.rgb*(.55+n1*.6+n2*.25),dr); o.g=mix(o.g,.88,dr*.8); n=mix(n,normalize(vec3((n1-.5)*.7,(n2-.5)*.7,1.)),dr*.7); o.r*=1.-dr; c.rgb*=shade*(uG==1.?.5:1.)+(uG==1.?.5:0.);
        if(uE>0.){ o.r=max(o.r,smoothstep(.25,.9,a.b)*smoothstep(.55,.8,n2+a.b*.3)*.7); }
        float w=q.r+(n1-.5)*.42+(lo2-.5)*.24+.03, m=smoothstep(.40,.56,w)*step(.02,q.r), rim=smoothstep(.26,.44,w)*(1.-smoothstep(.46,.66,w))*step(.02,q.r);
        if(m+rim>0.){ vec4 s=texture(sM,vU); s.rgb*=shade*.4+.6; c=mix(c,s,m); n=mix(n,texture(sN,vU).xyz*2.-1.,m); vec3 so=texture(sO,vU).rgb; if(uG==0.||uG==2.) so.g=max(so.g,.36); o=mix(o,so,m); c.rgb*=1.-rim*(uG==3.?.25:.5); }
        #ifdef ICE
        w=q.g+(n1-.5)*.26+(lo-.5)*.2+.03; m=smoothstep(.42,.5,w)*step(.02,q.g); if(m>0.){ vec4 s=texture(iM,vU); s.rgb=mix(s.rgb,vec3(.42,.52,.58),(1.-smoothstep(.5,.66,w))*.85)*(shade*.4+.6); c=mix(c,vec4(s.rgb,1.),m); n=mix(n,texture(iN,vU).xyz*2.-1.,m); o=mix(o,texture(iO,vU).rgb,m); }
        #endif
        oM=c; oN=vec4(normalize(n)*.5+.5,1.); oR=vec4(o.rg,clamp(a.b*2.2,0.,1.),1.); }` });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const mesh = new THREE.Mesh(g, mat), s = new THREE.Scene(), cam = new THREE.Camera(); mesh.frustumCulled = false; s.add(mesh); let ready = '';
  return { maps: { map: rt.textures[0], normalMap: rt.textures[1], roughnessMap: rt.textures[2] },
    /** The sums for a floor, a slice at a time, so that run() has only the drawing left. */
    *ahead(tiles) {
      const key = tiles.join(''); if (key === ready) return; ready = '';
      const grid = f => { const o = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) o[y * gw + x] = f(tiles[(y >> 3) * W + (x >> 3)]); return o; }, has = c => tiles.includes(c), none = new Float32Array(gw * gh);
      yield; const occ = grid(t => t === '#' || t === 'H' ? 1 : t === 'C' ? .8 : t === 'W' ? .8 : t === 'x' ? .55 : 0), ao = blurGrid(occ, gw, gh, 2, 2), film = blurGrid(occ, gw, gh, 5, 2); yield; const pr = has('o') ? blurGrid(grid(t => t === 'o' ? 1 : 0), gw, gh, 6, 3) : none, sl = has('~') ? blurGrid(grid(t => t === '~' ? 1 : 0), gw, gh, 2, 2) : none, ic = has('i') ? blurGrid(grid(t => t === 'i' ? 1 : 0), gw, gh, 2, 2) : none;
      for (let i = 0, j = 0; i < gw * gh; i++, j += 4) { A[j] = ao[i] * 255; A[j + 1] = film[i] * 255; A[j + 2] = pr[i] * 255; A[j + 3] = 255; B[j] = sl[i] * 255; B[j + 1] = ic[i] * 255; B[j + 3] = 255; } ready = key;
    },
    run(tiles, seed) {
      for (const _ of this.ahead(tiles)); tA.needsUpdate = tB.needsUpdate = true;
      mat.uniforms.uF.value.set(seed & 1, seed >> 1 & 1); const old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh; renderer.shadowMap.needsUpdate = need;
    },
    dispose() { rt.dispose(); tA.dispose(); tB.dispose(); tN.dispose(); g.dispose(); mat.dispose(); for (const t of [base, slow, ice]) if (t) for (const k in t) t[k].dispose(); } };
}

/* ================= renderer ================= */
export const ZOOM = 2;
export function createRenderer(canvas, opts = {}) {
  let quality = opts.quality || 'high';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 16 / 9, 8, 140), aniso = min(quality === 'low' ? 1 : 4, renderer.capabilities.getMaxAnisotropy());
  noiseA ||= makeNoise(11); noiseB ||= makeNoise(29); noiseC ||= bakeCells();
  const tex = { mason: bakeMasonry(aniso), slab: bakeSlab(aniso), grain: bakeGrain(aniso), grime: bakeGrime(aniso), cloud: bakeCloud(aniso) };
  const moon = new THREE.DirectionalLight(0xffffff, 3); moon.castShadow = true; moon.position.set(2, 20, -8); moon.target.position.set(W / 2, 0, H / 2);
  moon.shadow.normalBias = .035; moon.shadow.intensity = .95; const cast = { x: 0, z: 0 }; // cast: which way shadows fall, for the soft patches under hulls
  /** The moon's own camera: as wide as the floor needs from this angle, as deep as whatever may throw a shadow on it. It never moves during a fight, so no edge ever crawls. */
  function aimMoon(at) {
    const c = moon.shadow.camera, d = new THREE.Vector3(...at).normalize(), t = moon.target.position, m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert(), v = new THREE.Vector3(), b = [9e9, -9e9, 9e9, -9e9, 9e9, -9e9], D = 34;
    for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) { v.set(x ? W / 2 + 1.1 : -W / 2 - 1.1, y ? 1.3 : -.2, z ? H / 2 + 1 : -H / 2 - 1.5).applyMatrix4(m); b[0] = min(b[0], v.x); b[1] = max(b[1], v.x); b[2] = min(b[2], v.y); b[3] = max(b[3], v.y);
      v.set(x ? W / 2 + 7 : -W / 2 - 7, y ? 4.5 : -1, z ? H / 2 + 3 : -H / 2 - 7).applyMatrix4(m); b[4] = min(b[4], v.z); b[5] = max(b[5], v.z); }
    moon.position.copy(t).addScaledVector(d, D); [c.left, c.right, c.bottom, c.top] = b; c.near = max(.5, D - b[5]); c.far = D - b[4]; c.updateProjectionMatrix(); moon.shadow.bias = -.026 / (c.far - c.near); cast.x = -d.x / d.y; cast.z = -d.z / d.y;
  }
  const fill = new THREE.DirectionalLight(0xffffff, .6); fill.position.set(14, 6.5, 32); fill.target.position.set(W / 2, 0, H / 2); scene.add(moon, moon.target, fill, fill.target);
  const mats = {
    mason: new THREE.MeshStandardMaterial({ ...tex.mason, vertexColors: true, metalness: 0 }), slab: new THREE.MeshStandardMaterial({ ...tex.slab, vertexColors: true, metalness: 0 }),
    detail: new THREE.MeshStandardMaterial({ ...tex.grain, vertexColors: true, roughness: .72, metalness: .08 }), iron: new THREE.MeshStandardMaterial({ map: tex.slab.map, vertexColors: true, roughness: .45, metalness: .5 }),
    soft: new THREE.MeshStandardMaterial({ ...tex.cloud, vertexColors: true, roughness: .93, metalness: 0, side: THREE.DoubleSide }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), // sacks, snow, sand, canvas; and anything red hot
  };
  // Walls and ironwork share one weathering pass: drips below every ledge, soot in blotches, flaked stone. One extra texture read.
  const wear = { uGrime: { value: tex.grime }, uRust: { value: col(0) }, uWear: { value: 1 }, uDamp: { value: 0 } };
  const weather = (m, metal) => { m.onBeforeCompile = q => { Object.assign(q.uniforms, wear);
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp,vGn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=position; vGn=normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp,vGn; uniform sampler2D uGrime; uniform vec3 uRust; uniform float uWear,uDamp;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gn=abs(vGn); float flat_=step(.62,gn.y); vec3 gr=texture2D(uGrime,mix(vec2((gn.x>gn.z?vGp.z:vGp.x)*.36,vGp.y*.22+.31),vGp.xz*.21,flat_)).rgb;
        float drip=gr.r*(1.-flat_), foul=gr.g; float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2));
        ${metal ? 'diffuseColor.rgb=mix(diffuseColor.rgb,uRust*(.35+lum*4.),clamp(foul*.75+drip*.5,0.,.85)); diffuseColor.rgb*=1.-gr.b*.35;'
        : 'diffuseColor.rgb=mix(diffuseColor.rgb,uRust*(.25+lum*1.1),drip*.42*uWear); diffuseColor.rgb*=1.-clamp(foul*(.52+.16*flat_)*uWear+drip*.2,0.,.72); diffuseColor.rgb*=1.-gr.b*.3;'}`)
      // rust and soot are dead dull, rubbed iron shines, water running down a wall leaves it slick
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${metal ? 'float rusty=clamp(foul*.9+drip*.7+gr.b*.4,0.,1.); roughnessFactor=mix(.46,.94,rusty);' : 'roughnessFactor=clamp(roughnessFactor*(1.-.45*drip*uDamp)+foul*.1,.2,1.);'}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${metal ? 'metalnessFactor=mix(.52,.04,rusty);' : ''}`); }; m.customProgramCacheKey = () => 'gt-wear' + metal; };
  // The still masses are laid down once as depth alone, a hair further back: the costly shading then runs for what is seen, not for what lies behind it.
  const depthOnly = new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, uniforms: { uCut }, vertexShader: CUT_DEPTH, fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' });
  for (const k of ['mason', 'slab', 'soft']) mats[k].normalScale.set(1.5, 1.5); // light from one side has to find the joints and the dents
  weather(mats.mason, 0); weather(mats.slab, 0); weather(mats.iron, 1); for (const k in mats) cuts(mats[k]);
  /* still.only: nothing but the still things throw shadows, drawn once and then left alone; hulls make do with the soft patch under them ('low', and 'high' when frames are slow).
     Walls, border and crates stand still, and they are nearly all there is to draw from the moon's side. Their shadows are kept in a map of their own and laid under those of
     the hulls each frame; they are drawn again only when something among them has moved. The still ones are on layer 1 as well, and `still` names their roots. */
  const smap = renderer.shadowMap, still = { roots: [], map: null, stale: true, eye: new THREE.Camera(), only: false }; still.eye.layers.set(1);
  { const draw = smap.render, wipe = renderer.clear;
    smap.render = (lights, s, cam) => {
      if (s !== scene || !lights.length || !smap.autoUpdate && !smap.needsUpdate) return draw.call(smap, lights, s, cam); if (still.only) return draw.call(smap, lights, s, still.eye); const sh = moon.shadow, live = sh.map, p = renderer.properties;
      if (still.stale || !still.map) { const need = smap.needsUpdate; smap.needsUpdate = true; sh.map = still.map; draw.call(smap, lights, s, still.eye); still.map = sh.map; sh.map = live; smap.needsUpdate = need; still.stale = false; }
      const seen = still.roots.map(r => r.visible), n = sh.mapSize.x, gl = renderer.getContext(); still.roots.forEach(r => { r.visible = false; });
      renderer.clear = () => { const from = p.get(still.map).__webglFramebuffer, to = p.get(sh.map).__webglFramebuffer, S = renderer.state; S.bindFramebuffer(gl.READ_FRAMEBUFFER, from); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); S.bindFramebuffer(gl.FRAMEBUFFER, to); };
      try { draw.call(smap, lights, s, cam); } finally { renderer.clear = wipe; still.roots.forEach((r, i) => { r.visible = seen[i]; }); }
    }; }
  const freeShadows = () => { if (moon.shadow.map) moon.shadow.map.dispose(); if (still.map) still.map.dispose(); moon.shadow.map = still.map = null; still.stale = true; };
  const stand = (...roots) => { still.roots = roots; for (const r of roots) r.traverse(o => o.layers.enable(1)); still.stale = true; };
  let fx = createFx(scene, quality), th = THEMES.trench, themeKey = 'trench', arena = null, mission = null, tiles = null, kit = null, inRooms = false, time = 0, scale = 1, shakeOn = true, goreOn = true;
  const tanks = new Map(), shells = new Map(), mines = new Map(), wrecks = createRemains(scene), state = { me: false, slot: -1, k: null }, mood = { v: 0, to: 0, warm: 0 };
  const uni = { uT: { value: 0 }, uDecal: { value: null }, uEmber: { value: col(0) }, uProx: { value: col(0) }, uProxK: { value: 0 }, uCaustic: { value: 0 } };

  /* A dome of a few colours gives metal and wet stone something to reflect. Its light on a surface facing up, sideways and down is summed once here; the shader blends between the three. */
  const probe = new THREE.LightProbe(), MOON_AT = new THREE.Vector3(-.45, .8, -.4).normalize(); scene.add(probe);
  function sky(t) {
    const c = probe.sh.coefficients, set = (i, q, k = 1) => c[i].set(q.r * k, q.g * k, q.b * k), a = col(t.envTop), b = col(t.envMid), d = col(t.envLow), m = col(t.moon), k = t.envK, q = col(0), E = [col(0), col(0), col(0)], N = 48; let up = 0, side = 0;
    set(0, a, k); set(1, b, k); set(2, d, k); set(3, m, 3 * k);
    for (let i = 0; i < N; i++) for (let j = 0; j < N * 2; j++) { const y = 1 - (i + .5) / N * 2, h = Math.sqrt(1 - y * y), x = h * cos((j + .5) / N * PI), w = 2 / N / N; q.copy(b).lerp(a, sstep(0, .9, y)); if (y < 0) q.lerp(d, sstep(0, .6, -y)); const g = max(0, 1 - abs(y - .12) / .25); q.r += d.r * g * g; q.g += d.g * g * g; q.b += d.b * g * g; // the low glow at the horizon
      const e = [max(0, y), max(0, x), max(0, -y)]; up += e[0] * w; side += e[1] * w; for (let n = 0; n < 3; n++) { E[n].r += q.r * e[n] * w; E[n].g += q.g * e[n] * w; E[n].b += q.b * e[n] * w; } }
    set(4, E[0], k / up); set(5, E[1], k / side); set(6, E[2], k / up); set(7, m, 3 * k * .16); c[8].copy(MOON_AT);
  }

  function floorMaterial(maps) {
    const m = new THREE.MeshStandardMaterial({ ...maps, metalness: 0, normalScale: new THREE.Vector2(1.5, 1.5) });
    m.defines = { ...m.defines, ...(quality === 'low' ? { GT_LOW: 1 } : {}) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vA; uniform float uT,uProxK,uCaustic; uniform sampler2D uDecal; uniform vec3 uEmber,uProx; ${NOISE}`)
        .replace('#include <map_fragment>', '#include <map_fragment>\nvec4 dc=texture2D(uDecal,vA/vec2(24.,16.)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.2,dc.r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010,.009,.009),dc.g*.86); float spill=smoothstep(.12,.34,dc.b); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.072,.007,.005),vec3(.026,.004,.003),smoothstep(.3,.75,dc.b)),spill*.94);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.95,max(dc.r*.5,dc.g)),.42,smoothstep(.45,.8,dc.b)*(1.-dc.g));')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float em=texelRoughness.r; float hs=1.;
          #ifdef GT_LOW
            em*=.9;
          #else
            if(em>.004) em*=.55+.75*vn(vA*1.3+vec2(uT*.35,-uT*.2)); if(dc.a>.004) hs=.35+1.5*smoothstep(.5,.75,vn(vA*9.+uT*.25));
          #endif
          totalEmissiveRadiance+=uEmber*em*2.6*(1.-dc.g); totalEmissiveRadiance+=vec3(.42,.38,.72)*dc.a*(1.-dc.g)*.55; totalEmissiveRadiance+=vec3(1.,.26,.05)*dc.a*dc.g*hs*.85;
          float ca=1.; if(uCaustic>0.&&texelRoughness.b>.004){ vec2 q=vA*1.7; q+=vec2(sin(q.y*1.7+uT*.9),cos(q.x*1.5-uT*.8))*.5; float a=abs(sin(q.x*1.9+uT*.5)+sin(q.y*2.1-uT*.6)); ca=.35+pow(max(1.-a*.55,0.),3.)*3.; }
          totalEmissiveRadiance+=uProx*uProxK*texelRoughness.b*ca*(diffuseColor.rgb*4.+.03)*(.85+.15*sin(uT*2.1+vA.x));`);
    };
    return m;
  }
  const liquid = new THREE.ShaderMaterial({ uniforms: { uT: uni.uT, uA: { value: col(0) }, uB: { value: col(0) }, uM: { value: 0 }, uMoon: { value: col(0) }, uCut },
    vertexShader: `attribute float edge; varying float vE; varying vec3 vW; ${HALF.vs} void main(){ vW=position; vE=edge; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); ${HALF.at} }`,
    fragmentShader: `uniform float uT,uM; uniform vec3 uA,uB,uMoon; varying float vE; varying vec3 vW; ${HALF.fs} ${NOISE}
      void main(){ ${HALF.off} vec2 p=vW.xz; vec3 c; float e=smoothstep(.0,1.,vE);
        if(uM<.5){ float f=fbm(p*1.1+vec2(uT*.08,uT*.03)+fbm(p*2.-uT*.06)*1.3); c=mix(uA,uB,smoothstep(.42,.85,f)*.62)*(.35+.65*e); }
        else if(uM>2.5){ float f=fbm(p*3.+vec2(0.,uT*.15)); c=mix(uA,uB,smoothstep(.25,1.,e)*(.55+.6*f)); }
        else if(uM<1.5){ vec2 q=p*2.2; float t=uT*.55; vec2 g=vec2(fbm(q+vec2(t,0.))-fbm(q+vec2(t+.25,0.)),fbm(q+vec2(3.,t))-fbm(q+vec2(3.,t+.25)))*4.;
          vec3 n=normalize(vec3(g.x,1.,g.y)), v=normalize(cameraPosition-vW), r=reflect(-v,n); float fr=pow(1.-max(dot(n,v),0.),3.);
          float sp=pow(max(dot(r,normalize(vec3(-.42,.72,-.55))),0.),60.); float cau=pow(max(1.-abs(sin(q.x*1.3+t*1.7+g.x*2.)+sin(q.y*1.5-t*1.3))*.6,0.),4.);
          c=mix(uA*1.6,uB,.16+fr*.9+cau*.4+e*.16)+uMoon*sp*(vE>.29&&vE<.31?.10:.45); }
        else { vec2 q=p*1.35+vec2(uT*.05,-uT*.035); float w=fbm(q*1.2+fbm(q*.8+uT*.06)*2.); float f=fbm(q*2.3+w*1.6); float cr=1.-smoothstep(.0,.13,abs(f-.5)); float hot=smoothstep(.5,.72,w);
          c=mix(uA,uB*.9,cr*.9+hot*.55)+vec3(1.,.62,.18)*(cr*cr*hot*2.4+pow(cr,4.)*.5); c*=.75+.25*sin(uT*1.1+p.x*.6)*sin(uT*.7+p.y); c*=mix(1.,1.35,e); }
        gl_FragColor=vec4(c,1.); ${OUT} }` });
  const mist = new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, uniforms: { uT: uni.uT, uC: { value: col(0) }, uCut }, vertexShader: `varying vec3 vW; ${HALF.vs} void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); ${HALF.at} }`,
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec3 vW; ${HALF.fs} ${NOISE} void main(){ ${HALF.off} vec2 p=vW.xz; vec2 d=max(max(vec2(-1.)-p,p-vec2(25.,17.)),0.); float r=length(d); if(r<=0.||r>14.) discard; float f=fbm(p*.32+vec2(uT*.05+vW.y*3.,uT*.02))*.7+fbm(p*.8-uT*.03+vW.y)*.4;
      float a=smoothstep(.25,.85,f)*smoothstep(0.,1.4,r)*(1.-smoothstep(3.,14.,r))*.55; gl_FragColor=vec4(uC*a,a); ${OUT} }` });

  /* ---- arena ---- */
  function crateGeo(v, r) { // always warm timber, braced and roped, so "this breaks" reads the same everywhere; the load on top belongs to the biome
    const key = th.key, tone = { trench: [0x86592f, 0x684222, 0x99703f], rime: [0x7a5a3a, 0x5e452e, 0x8c6c48], tide: [0xa0602e, 0x7c4822, 0xb06e38], dune: [0x7c4a28, 0x62381e, 0x8c5a32], pyre: [0x7a4a28, 0x5c381f, 0x8c5a32] }[key];
    const g = new Geo(1), wood = tone.map(col), iron = col(th.rustC).multiplyScalar(1.25), bn = col(0xc9b684), dark = col(0x1a120c), rope = col(0xa08a5c), S = .93; let k = 1;
    g.box(S - .16, .62, S - .16, M(0, .35, 0), dark, 0, 1);
    if (v === 0) {
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const y = .1 + i * .185; g.box(S - .04, .165, .08, M(0, y, s * (S / 2 - .05), (r() - .5) * .05, (r() - .5) * .02, (r() - .5) * .03), wood[k++ % 3], .018, k); g.box(.08, .165, S - .1, M(s * (S / 2 - .05), y, 0, (r() - .5) * .02, 0, (r() - .5) * .04), wood[k++ % 3], .018, k); }
      for (let i = 0; i < 5; i++) g.box(.17, .07, S - .02, M(-.37 + i * .185, .79, 0, 0, (r() - .5) * .05, (r() - .5) * .05), wood[k++ % 3], .018, k);
      for (const s of [-1, 1]) { g.box(.09, .86, .09, M(s * .42, .43, .42), wood[1], .02, 3); g.box(.09, .86, .09, M(s * .42, .43, -.42), wood[1], .02, 4); g.box(.06, .025, S + .02, M(s * .24, .84, 0), iron, 0, 2); g.box(.06, .8, .02, M(s * .24, .42, S / 2 + .005), iron, 0, 2); }
      g.box(.13, .035, 1.08, M(.02, .85, 0, 0, .74, 0), wood[2], .01, 5); g.box(.3, .02, .26, M(-.22, .846, .2, 0, .1, 0), iron, .008, 5); g.box(.16, .022, .2, M(.27, .848, -.24, 0, -.2, 0), iron, .008, 6); // a brace and two tin patches
    } else {
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.lathe([[0, -S / 2], [.09, -S / 2], [.1, 0], [.085, S / 2], [0, S / 2]], 7, M(s * (.34 - (i & 1) * .05), .1 + i * .15, 0, PI / 2, (r() - .5) * .08, 0), wood[k++ % 3]);
      for (let i = 0; i < 4; i++) g.lathe([[0, -S / 2], [.1, -S / 2], [.11, 0], [.1, S / 2], [0, S / 2]], 7, M((r() - .5) * .04, .78 - (i & 1) * .03, -.33 + i * .22, 0, (r() - .5) * .1, PI / 2), wood[k++ % 3]);
      for (const s of [-1, 1]) g.box(.05, .84, S + .02, M(s * .22, .47, 0), rope, .01, 6);
      if (key === 'trench') { for (let i = 0; i < 3; i++) bone(g, M(-.3 + i * .16, .9, .28 - r() * .3, PI / 2, .6 + r() * 2, 0, 1.4), .42, bn); skull(g, M(.26, .86, .2, 0, .4, 0), 1.15, bn, dark); skull(g, M(-.02, .34, .44, 0, 0, 0), 1.05, bn, dark); }
    }
    if (key === 'rime') { const sn = col(0xb4c4d2); g.box(.42, .06, .34, M(-.2, .88, -.22, 0, .2, .02), sn, .03, 9); }
    if (key === 'tide') { for (let i = 0; i < 2; i++) { g.box(.03, .03, 1, M(-.24 + i * .48, .885, 0, 0, .2, 0), rope); g.box(1, .03, .03, M(0, .89, -.24 + i * .48, 0, .2, 0), rope); } for (let i = 0; i < 3; i++) g.lathe([[0, -.06], [.06, -.03], [.06, .03], [0, .06]], 6, M(-.3 + i * .27, .9, .3 - r() * .5), col(0xa86a38)); }
    if (key === 'dune') { for (const s of [-1, 1]) g.box(.05, .05, 1, M(s * .3, .89, 0), rope, .01); g.box(.4, .04, .3, M(.1, .88, .2, 0, .3, 0), col(SANDS.green), .015); }
    if (key === 'pyre') { for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(.17, .2, .17, M(s * .4, .1, t * .4), iron, .02, 1); for (let i = 0; i < 3; i++) g.box(.42, .08, .13, M(-.08, .9, -.2 + i * .17, 0, r() * .2, 0), col(0x7c746c), .025, 2); }
    return g.build();
  }

  const tl = () => tiles, blockOf = (key, { mas, slab, iron, ct, ci }) => ({ trench: [mas, ct], rime: [slab, col(0x7c868c)], tide: [slab, ct], dune: [mas, ct], pyre: [iron, ci.clone().multiplyScalar(1.5)] })[key];
  const key0 = k => Object.keys(THEMES).indexOf(k) * 77, OPEN = Array(W * H).fill('.');
  const kindsOf = ms => ms.doorKinds || (ms.kind === 'boss' ? { n: 'boss', e: 'boss', s: 'boss', w: 'boss' } : {});
  const seedOf = ms => { let h = 2166136261; const s = String(ms.roomKey ?? ms.id) + themeKey; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const inLane = (x, y, z) => y > -.35 && y < 2.6 && (abs(x - W / 2) < 1.75 && (z < -1.7 && z > -4.2 || z > H + 1.7 && z < H + 4.2) || abs(z - H / 2) < 1.75 && (x < -1.7 && x > -4.2 || x > W + 1.7 && x < W + 4.2)); // where the ways between the rooms run (js/pan.js)
  const inGap = (x, y, z) => inLane(x, y, z) || y > -.35 && (abs(x - W / 2) < 1.02 && (z < .3 && z > -1.7 || z > H - .3 && z < H + 1.7) || abs(z - H / 2) < 1.02 && (x < .3 && x > -1.7 || x > W - .3 && x < W + 1.7));
  // whatever the border has standing in the four gaps goes: a doorway or a piece of wall comes with the room
  function openGaps(all, ...lists) { for (const g of all) { const o = [], p = g.p; for (let i = 0, n; i < g.i.length; i += n) { const q = g.i; n = q[i] === q[i + 3] ? 6 : 3; let x = 0, y = 0, z = 0; for (let k = 0; k < n; k++) { const a = q[i + k] * 3; x += p[a] / n; y += p[a + 1] / n; z += p[a + 2] / n; } if (!inGap(x, y, z)) for (let k = 0; k < n; k++) o.push(q[i + k]); } g.i = o; } for (const l of lists) for (let i = l.length - 1; i >= 0; i--) if (inGap(l[i].x, l[i].y, l[i].z)) l.splice(i, 1); }
  const cloths = cuts(clothMaterial(uni.uT));
  // The great ones, the Ossuary and the Augur stand on a slow dark seal: one draw for all of them
  const seals = {}, SEALS = 16, sealMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), seal = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), sealMat, SEALS); seal.frustumCulled = false; seal.renderOrder = .5; seal.count = 0; scene.add(seal);
  function sealFor(key) { const t = seals[key] ||= new THREE.CanvasTexture(bakeSeal(key)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; sealMat.map = t; seal.count = 0; }
  const shadeKey = () => mission.id + themeKey + quality;
  /* A generator like bakeFloor: walls, border and meshes are raised a slice at a time behind the card.
     The Long Below splits the work: part 'border' once per floor (tiles all open, four gaps for doors), part 'room' for what differs from room to room. */
  function* build(maps, sheet, part, tiles = tl(), kit = null) {
    const inRoom = part === 'room', root = new THREE.Group(), r = rng(inRoom ? seedOf(mission) : part ? 9001 + key0(themeKey) : 9001 + (mission.id || 1) * 131), T = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? '' : tiles[y * W + x], own = [], key = th.key;
    const mas = new Geo(th.brick), slab = new Geo(.5), det = new Geo(1), iron = new Geo(.6), soft = new Geo(.6), glow = new Geo(1), flames = [], pools = [], spots = [], fc = col(th.flame), pitC = col(th.proximity);
    const G = { mas, slab, det, iron, soft, glow, r, key, c: palette(key) }, c = G.c;
    const cw = col(th.wall), ct = col(th.top), ci = col(th.iron), cr = col(th.rustC), bn = c.bone, wax = col(0xdcc68e), dark = col(0x07070a), cloth = col(th.cloth), vary = (c, a = .12) => c.clone().multiplyScalar(1 - a + r() * a * 2), hot = k => col(th.flame).multiplyScalar(k);
    mas.tint = iron.tint = (x, y) => mix(.32, 1, sstep(-.05, .7, y));
    const candle = (x, y, z, h, s = 1) => { det.lathe([[.05 * s, 0], [.045 * s, h * .8], [.036 * s, h], [0, h - .01]], 7, M(x, y, z), wax); det.lathe([[.115 * s, 0], [.07 * s, .022], [.04 * s, .05]], 7, M(x, y, z, 0, x * 9, 0), wax); flames.push({ x, y: y + h, z, s: .11 * s, color: fc }); };
    const cluster = (x, y, z, n, sp, k = 1) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), q = i ? sp * (.5 + r() * .5) : 0; candle(x + cos(a) * q, y, z + sin(a) * q, .09 + r() * .17, .8 + r() * .5); } pools.push({ x, y: y + .015, z, s: 1.0 * k, color: fc, k: .16 * k }); };
    const brazier = (x, y, z, k = 1) => { iron.lathe([[.12, 0], [.05, .06], [.04, .28], [.15, .36], [.2, .5], [.16, .5], [.1, .42]], 8, M(x, y, z, 0, 0, 0, k), ci); flames.push({ x, y: y + .42 * k, z, s: .34 * k, color: fc }, { x: x + .07 * k, y: y + .42 * k, z: z + .04, s: .22 * k, color: fc }); pools.push({ x, y: y + .02, z, s: 1.9 * k, color: fc, k: .4 }); spots.push({ x, y: y + 1.0, z, color: th.flame, k: 13, d: 8, w: 2 }); };
    const drum = (x, y, z) => { PROP.barrel(G, M(x, y, z)); flames.push({ x, y: y + .42, z, s: .3, color: fc }, { x: x + .06, y: y + .42, z: z + .03, s: .2, color: fc }); pools.push({ x, y: y + .02, z, s: 1.7, color: fc, k: .35 }); spots.push({ x, y: y + 1.1, z, color: th.flame, k: 12, d: 7.5, w: 2 }); };
    const lamp = (x, y, z, h = .5) => { rod(iron, null, [x, y, z], [x, y + h, z], .022, ci, 5); iron.box(.13, .03, .13, M(x, y + h, z), cr); glow.box(.075, .11, .075, M(x, y + h + .07, z), hot(1.7)); iron.lathe([[.1, .13], [0, .2]], 4, M(x, y + h, z), cr, true); pools.push({ x, y: y + .015, z, s: 1.2, color: fc, k: .22 }); };
    const prop = (x, y, z, s = 1, a = r() * 6.28) => { const l = TOPS[key]; PROP[l[floor(r() * l.length)]](G, M(x, y, z, 0, a, 0, s)); };
    const facePlate = (x, z, h0, h1) => { const w = .4 + r() * .3, m = M(x, (h0 + h1) / 2, z, 0, 0, (r() - .5) * .06), hh = h1 - h0; iron.box(w, hh, .035, m, vary(cr, .25), .008); for (const i of [-1, 1]) for (const k of [-1, 0, 1]) iron.box(.035, .035, .02, mulM(m, M(i * (w / 2 - .05), k * (hh / 2 - .05), .02)), vary(ci).multiplyScalar(1.7), .008); };
    const pipe = (x0, x1, y, z) => { const L = x1 - x0, m = M(x0, y, z, 0, 0, -PI / 2); iron.lathe([[.055, 0], [.055, L]], 7, m, vary(cr, .2)); for (let k = 0; k <= L + .01; k += .5) iron.lathe([[.055, k - .03], [.082, k - .03], [.082, k + .03], [.055, k + .03]], 7, m, vary(ci).multiplyScalar(1.4)); };
    const spike = (x, y, z, h, s = 1) => iron.lathe([[.03 * s, 0], [.022 * s, h * .6], [.055 * s, h * .68], [.028 * s, h * .76], [0, h]], 5, M(x, y, z), ci);

    // floor
    if (part !== 'border') { const fp = [], fu = [], fi = [], fn = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = T(x, y); if (t === 'o' || t === '#' || t === 'H') continue; const i = fp.length / 3; fp.push(x, 0, y, x + 1, 0, y, x + 1, 0, y + 1, x, 0, y + 1); for (let k = 0; k < 4; k++) fn.push(0, 1, 0); fu.push(x / W, y / H, (x + 1) / W, y / H, (x + 1) / W, (y + 1) / H, x / W, (y + 1) / H); fi.push(i, i + 2, i + 1, i, i + 3, i + 2); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); fg.setIndex(fi);
    const fm = kit ? kit.floor : floorMaterial(maps), fmesh = new THREE.Mesh(fg, fm); fmesh.receiveShadow = true; fmesh.renderOrder = -1.5; root.add(fmesh); own.push(fg); if (!kit) own.push(fm); }

    /* walls: every style fills its cell from kerb to top, so what you see is what a shell hits. '#' stands about 1 high, 'H' about 1.5 */
    const isW = (x, y) => x < 0 || x >= W || y < 0 || (y < H && (T(x, y) === '#' || T(x, y) === 'H')), isH = (x, y) => T(x, y) === 'H', isO = (x, y) => T(x, y) === 'o';
    const patchy = (x, y, s, q) => { const f = sin((floor(x / s) * 127.1 + floor(y / s) * 311.7 + (inRoom ? seedOf(mission) % 97 : mission.id) * 7.7)) * 43758.5; return f - floor(f) < q; }, front = (x, y) => !isW(x, y + 1), alongZ = (x, y) => !(isW(x - 1, y) || isW(x + 1, y)) && (isW(x, y - 1) || isW(x, y + 1));
    const niche = (x, y, geo, tc, half = .17) => { const k = half / .17; pointedArch(geo, M(x + .5, 0, y + .945), half, .36 * k, .26 * k, .055, .08, tc); for (const s of [-1, 1]) geo.box(.055, .24 * k, .07, M(x + .5 + s * (half + .027), .25 * k, y + .945), tc, .01); for (const [a, b, h0, h1] of [[1, 0, .36, .6], [1, 1, .14, .37]]) det.quad([x + .5 - half * a, h0 * k, y + .934], [x + .5 + half * a, h0 * k, y + .934], [x + .5 + half * b, h1 * k, y + .934], [x + .5 - half * b, h1 * k, y + .934], [0, 0, 1], dark); };
    const slit = (x, y, w, h0, h1, z = .93, cl = dark, g = det) => g.quad([x + .5 - w, h0, y + z], [x + .5 + w, h0, y + z], [x + .5 + w, h1, y + z], [x + .5 - w, h1, y + z], [0, 0, 1], cl);
    // bars, planks and logs laid against each open side of a cell: f(cx, cz, yaw, atEnd)
    const faces = (x, y, solid, inset, f) => { for (const [nx, nz] of SIDES) if (!solid(x + nx, y + nz)) f(x + .5 + nx * (.5 - inset), y + .5 + nz * (.5 - inset), nx ? PI / 2 : 0, nx, nz); };
    const snowCap = (x, y, solid, y0, h, w = .16) => { const s = vary(c.dress, .05); soft.sweep(solid, x, y, [[.03, y0], [-.015, y0 + .06], [.02, y0 + h * .6], [w, y0 + h]], s); soft.top(solid, x, y, w, y0 + h, s); };
    const icicles = (x, y, h) => { for (let i = 0; i < 4; i++) if (r() < .6) soft.lathe([[.026, 0], [.018, -.08], [0, -.16 - r() * .2]], 5, M(x + .1 + i * .25 + r() * .1, h, y + .985), col(0xa8c4d8)); };
    // the harbour: a wall under tiles unless a flag lies on it, it is walled up or the yard has patched it with a ship
    const isTiled = (x, y) => T(x, y) === '#' && !covered.has(y * W + x) && !patchy(x, y, 4, .24);
    const WALL = {
      trench(x, y) {
        if (patchy(x, y, 3, .34)) { const cc = vary(cw, .08), tc = vary(ct, .11); mas.sweep(isW, x, y, [[0, 0], [0, .12], [.035, .16], [.07, .17], [.07, .8]], cc); slab.sweep(isW, x, y, [[.07, .8], [.015, .81], [0, .84], [0, .93], [.07, 1]], tc); slab.top(isW, x, y, .07, 1, tc); if (front(x, y)) { niche(x, y, slab, tc); if (r() < .3) skull(det, M(x + .5, .16, y + .93), 1.1, bn, dark); } return 1; }
        mas.sweep(isW, x, y, [[.02, 0], [.05, .1], [.07, .7]], vary(cw, .1).multiplyScalar(.85)); soft.sweep(isW, x, y, [[.07, .68], [.1, .74]], c.dress); soft.top(isW, x, y, .1, .74, vary(c.dress, .1));
        if (front(x, y)) { if (r() < .55) for (let i = 0; i < 3; i++) det.box(1, .15, .04, M(x + .5, .12 + i * .19, y + .955, (r() - .5) * .08, 0, (r() - .5) * .04), vary(c.wood, .2), .01, i + 1); else for (const s of [0, 1]) bag(G, M(x + .26 + s * .48, .11, y + .86, 0, (r() - .5) * .1, 0), undefined, .48); for (const s of [.08, .92]) det.box(.07, .86, .06, M(x + s, .42, y + .965, 0, 0, (r() - .5) * .06), vary(c.wood), .01, 4); }
        const z = alongZ(x, y); for (let row = 0; row < 2; row++) for (let i = 0; i < 2; i++) { const a = .25 + i * .5 + (row ? .1 : -.06), b = .24 + row * .52, j = () => (r() - .5) * .04; bag(G, M(x + (z ? b : a) + j(), .82 + r() * .03, y + (z ? a : b) + j(), (r() - .5) * .16, (z ? PI / 2 : 0) + (r() - .5) * .24, (r() - .5) * .12), undefined, .52, .42, .22); } if (r() < .34) bag(G, M(x + .5, 1, y + .5, 0, (z ? PI / 2 : 0) + (r() - .5) * .8, .05), undefined, .5, .34, .2); return .95; },
      rime(x, y) {
        if (patchy(x, y, 4, .3)) { const cc = vary(col(0x747c80), .07); slab.sweep(isW, x, y, [[0, 0], [0, .1], [.03, .13], [.03, .86], [.06, .92]], cc); slab.top(isW, x, y, .06, .92, cc); if (front(x, y)) { slab.box(.12, .8, .06, M(x + .02, .42, y + .97), vary(ct), .015); if (r() < .4) { slit(x, y, .26, .5, .64, .974); iron.box(.62, .05, .08, M(x + .5, .68, y + .97), cr); } } soft.box(.86, .09, .74, M(x + .5, .95, y + .42, 0, (r() - .5) * .14, 0), vary(c.dress, .05), .045); return .97; }
        det.sweep(isW, x, y, [[.09, 0], [.09, .82]], dark); faces(x, y, isW, .1, (cx, cz, a, nx, nz) => { for (let i = 0; i < 3; i++) { const L = .52 + (i & 1) * .03, ax = nx ? 0 : 1, az = nx ? 1 : 0, w = vary(c.wood, .2).multiplyScalar(1.15); rod(det, null, [cx - ax * L, .14 + i * .27, cz - az * L], [cx + ax * L, .14 + i * .27, cz + az * L], .135, w, 7); for (const s of [-1, 1]) det.lathe([[.1, 0], [0, .004]], 7, M(cx + ax * s * (L + .001), .14 + i * .27, cz + az * s * (L + .001), az * s * PI / 2, 0, -ax * s * PI / 2), col(0xa08a68)); } });
        snowCap(x, y, isW, .76, .24); if (front(x, y)) icicles(x, y, .8); return 1; },
      tide(x, y) {
        if (isTiled(x, y)) { yardWall(G, isW, isTiled, x, y, front(x, y)); return 0; }
        if (patchy(x, y, 4, .42)) { const pc = vary(patchy(x, y, 4, .2) ? c.paint : c.rust, .1); iron.sweep(isW, x, y, [[0, 0], [0, .14], [.03, .16], [.03, .84], [0, .86], [0, .95], [.05, .98]], pc); iron.top(isW, x, y, .05, .98, vary(c.metal, .12).multiplyScalar(1.5)); faces(x, y, isW, .02, (cx, cz, a) => { for (const s of [-.33, 0, .33]) iron.box(.05, .7, .03, mulM(M(cx, .5, cz, 0, a, 0), M(s, 0, 0)), vary(pc)); for (const h of [.27, .75]) for (let i = 0; i < 5; i++) iron.box(.03, .03, .05, mulM(M(cx, h, cz, 0, a, 0), M(-.42 + i * .21, 0, 0)), c.metal); }); if (r() < .4) iron.lathe([[.1, 0], [.12, .04], [.1, .08], [.06, .08]], 9, M(x + .5, .98, y + .5), c.rust); return .99; }
        const cc = vary(cw, .08), wetc = col(0x2f4430); mas.sweep(isW, x, y, [[0, 0], [0, .3], [.02, .34], [.02, .82]], [wetc, wetc.clone().lerp(cc, .5), cc]); slab.sweep(isW, x, y, [[.02, .82], [-.0, .84], [0, .95], [.04, 1]], vary(ct, .1)); const wood = patchy(x, y, 2, .4);
        if (wood) { const z = alongZ(x, y); slab.top(isW, x, y, .04, .96, dark); for (let i = 0; i < 4; i++) det.box(1, .06, .215, z ? M(x + .13 + i * .247, .99, y + .5, 0, PI / 2 + (r() - .5) * .03, 0) : M(x + .5, .99, y + .13 + i * .247, 0, (r() - .5) * .03, 0), vary(col(0x7a705a), .2), .01, i + 1); } else slab.top(isW, x, y, .04, 1, vary(ct, .1));
        if (front(x, y)) { const q = r(); if (q < .28) { iron.lathe([[.1, -.03], [.14, -.03], [.14, .03], [.1, .03], [.1, -.03]], 10, M(x + .5, .5, y + .97, PI / 2, 0, 0), c.rust); } else if (q < .5) for (let i = 0; i < 5; i++) soft.box(.06, .3 + r() * .35, .03, M(x + .15 + r() * .7, .62 - r() * .1, y + .99, 0, 0, (r() - .5) * .2), vary(c.dress, .3), .01); }
        if (!wood && r() < .2) { iron.lathe([[.13, 0], [.1, .05], [.09, .22], [.15, .26], [.15, .32], [0, .35]], 9, M(x + .5, 1, y + .5), c.metal); det.lathe([[.1, .08], [.135, .1], [.135, .17], [.1, .19]], 9, M(x + .5, 1, y + .5), col(0x9a8a60)); return 0; } return 1.02; },
      dune(x, y) { return fortWall(G, isW, x, y, front(x, y), patchy(x, y, 4, .42), covered.has(y * W + x) || patchy(x, y, 3, .16)); },
      pyre(x, y) {
        const cc = vary(cw, .1), ic = vary(ci, .12).multiplyScalar(1.35); mas.sweep(isW, x, y, [[0, 0], [0, .1], [.04, .13], [.04, .8]], cc); iron.sweep(isW, x, y, [[.04, .78], [-.0, .8], [0, .95], [.03, .98]], ic); iron.top(isW, x, y, .03, .98, vary(ci, .16).multiplyScalar(2.3));
        for (const s of [-1, 1]) for (const t of [-1, 1]) iron.box(.07, .025, .07, M(x + .5 + s * .38, .99, y + .5 + t * .38), ic, .01); iron.box(.98, .02, .03, M(x + .5, .985, y + .5), dark);
        if (front(x, y)) { iron.box(.09, .8, .05, M(x + .04, .42, y + .975), ic, .01); if (r() < .24) { slit(x, y, .22, .2, .46, .965, hot(1.1), glow); for (let i = -2; i <= 2; i++) iron.box(.03, .3, .03, M(x + .5 + i * .1, .33, y + .975), ci); iron.box(.56, .06, .06, M(x + .5, .5, y + .97), ic); pools.push({ x: x + .5, y: .015, z: y + 1.2, s: .95, color: fc, k: .42 }); if (r() < .4) spots.push({ x: x + .5, y: .7, z: y + 1.5, color: th.flame, k: 8, d: 6, w: 1.2 }); } }
        return 1; },
    };
    const TALL = {
      trench(x, y) { const cc = vary(cw, .06).multiplyScalar(1.1), tc = vary(ct, .06).multiplyScalar(1.1); mas.sweep(isH, x, y, [[0, 0], [0, .16], [.05, .22], [.08, .23], [.08, 1.1]], cc); slab.top(isH, x, y, .08, 1.1, cc); for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const h = .12 + r() * (r() < .5 ? .5 : .28); mas.box(.44, h, .44, M(x + .27 + i * .46, 1.1 + h / 2, y + .27 + k * .46, 0, (r() - .5) * .1, 0), vary(cc, .08), .05); } if (!isH(x, y + 1)) { niche(x, y, slab, tc, .23); for (let k = -1; k < 2; k++) iron.box(.018, .6, .02, M(x + .5 + k * .11, .45, y + .94), cr); } for (const s of [0, 1]) if (!isH(x + s * 2 - 1, y) && !isH(x, y + 1)) slab.box(.16, 1.22, .16, M(x + .09 + s * .82, .6, y + .91), tc, .03); if (r() < .5) rod(det, null, [x + .1, 1.0, y + .98], [x + .9, 1.45, y + .3], .05, c.wood, 5); },
      rime(x, y) { const cc = vary(col(0x7c848a), .05); slab.sweep(isH, x, y, [[0, 0], [0, .12], [.05, .2], [.05, .8], [.0, .84], [0, 1.2]], cc); slab.top(isH, x, y, .0, 1.2, cc); if (!isH(x, y + 1)) { slit(x, y, .36, .5, .7, .952); iron.box(.8, .05, .1, M(x + .5, .73, y + .96), cr, .01); if (!isH(x + 1, y) && r() < .5) rod(iron, null, [x + .5, .6, y + .7], [x + .5, .56, y + 1.0], .05, ci, 7); icicles(x, y, 1.18); } snowCap(x, y, isH, 1.18, .3, .3); },
      tide(x, y) { watchHouse(G, isH, x, y, !isH(x, y + 1)); },
      dune(x, y) { fortTower(G, isH, x, y, !isH(x, y + 1)); },
      pyre(x, y) { const cc = vary(cw, .08), ic = vary(ci, .1).multiplyScalar(1.4); mas.sweep(isH, x, y, [[0, 0], [0, .14], [.05, .18], [.05, 1.24]], cc); for (const h of [.72, 1.2]) iron.sweep(isH, x, y, [[.05, h], [.01, h + .01], [.01, h + .12], [.05, h + .13]], ic); iron.sweep(isH, x, y, [[.05, 1.3], [.0, 1.32], [0, 1.4], [.2, 1.5]], ic); iron.top(isH, x, y, .2, 1.5, ic); if (!isH(x, y + 1)) { slit(x, y, .26, .16, .5, .955, hot(1.5), glow); pointedArch(iron, M(x + .5, 0, y + .96), .27, .44, .16, .07, .09, ic); for (let i = -1; i <= 1; i++) iron.box(.035, .4, .03, M(x + .5 + i * .14, .33, y + .975), ci); pools.push({ x: x + .5, y: .015, z: y + 1.25, s: 1.15, color: fc, k: .55 }); spots.push({ x: x + .5, y: .8, z: y + 1.5, color: th.flame, k: 10, d: 7, w: 2 }); } if (!isH(x - 1, y)) iron.lathe([[.2, 0], [.18, .3], [.24, .32], [.24, .42], [.16, .42], [.14, .2], [0, .2]], 10, M(x + .5, 1.48, y + .5), c.rust); },
    };
    const RIM = { trench: [c.dress, c.dress, c.wood], rime: [c.dress, c.dress, c.dress], tide: [ct, c.wood, c.wood], dune: [ct, ct, c.dress], pyre: [ci, c.metal, ci] }[key];
    // flags thrown over their own walls: long runs with an open face
    const flags = new Cloth(), covered = new Set(), DRAPE = { trench: 1.13, rime: 1.05, tide: 1.06, dune: .86, pyre: 1.03 }[key]; { const c = []; for (let y = 1; y < H - 1; y++) for (let x = 0; x < W - 2; x++) { let ok = true; for (let i = 0; i < 3; i++) ok = ok && T(x + i, y) === '#' && !isW(x + i, y + 1); if (ok) c.push([x, y]); } const got = []; for (let n = 0; n < 2 && c.length; n++) { for (let t = 0; t < 30; t++) { const q = c[floor(r() * c.length)]; if (got.some(g => hypot(g[0] - q[0], g[1] - q[1]) < 6)) continue; got.push(q); for (let i = 0; i < 3; i++) covered.add(q[1] * W + q[0] + i); const x0 = q[0] + .3 + r() * .2, sk = (r() - .5) * .22, ph = r() * 6; flags.add(n ? 'B' : 'C', (u, v) => { const s = v * 1.62, x = x0 + u * 2.25 + sk * v, k = s - .72; return k < 0 ? [x, DRAPE + .012 * sin(u * 13 + ph), q[1] + 1.03 + k] : [x, DRAPE - .015 - k, q[1] + 1.045 + .03 * min(1, k * 3) + .018 * sin(u * 15 + ph) * min(1, k * 2)]; }, { nx: 14, ny: 12, loose: (u, v) => v > .55 ? (v - .55) * .5 : 0 }); break; } } }
    yield; let last = -9, sunk = 0;
    // rooms: the cart and the counter of the shop stand on its tall cells, the pillars of a shrine carry candles; a walled-up door is a wall that can be taken out of the meshes again
    const furnished = inRoom && mission.kind === 'shop' ? new Set() : null, builders = [mas, slab, soft, det, iron, glow], walled = new Map();
    for (let y = 0; y < H; y++) { yield; for (let x = 0; x < W; x++) { const t = T(x, y);
      if (t === '#') {
        const top = WALL[key](x, y), n = x + y * W; if (!top) continue; const q = r();
        if (covered.has(n)) ; else if (q < .06 && n - last > 4) { last = n; if (key === 'trench') { cluster(x + .5, top + .08, y + .5, 4, .17); } else if (key === 'dune') brassLamp(G, x + .5, top, y + .5, { s: 1.3 }); else lamp(x + .5, top, y + .5, .3); spots.push({ x: x + .5, y: 2.1, z: y + 1.5, color: th.flame, k: 10, d: 8, w: 1.4 }); }
        else if (q < .36) prop(x + .5, top + (key === 'trench' && top < 1 ? .1 : 0), y + .5, .95);
        if (front(x, y) && (key === 'tide' || key === 'pyre')) { if (r() < .12) facePlate(x + .5, y + .975, .3, .8); if (r() < th.pipes && isW(x + 1, y) && front(x + 1, y)) { pipe(x + .2, x + 1.2, .66, y + .96); iron.lathe([[.05, .1], [.05, .62]], 7, M(x + .2, 0, y + .96), vary(cr, .2)); } }
      } else if (t === 'H') { if (furnished && y > 2 && y < H - 3) { if (!furnished.has(y * W + x)) { const two = T(x + 1, y) === 'H'; if (two) furnished.add(y * W + x + 1); wares(G, M(x + (two ? 1 : .5), 0, y + .5), furnished.kind = (furnished.kind || 0) + 1, { candle, lamp, prop, vary, dark, cloth, two }); } } else TALL[key](x, y); if (inRoom && mission.kind === 'shrine') { cluster(x + .5, { trench: 1.5, rime: 1.45, tide: 1.8, dune: 1.5, pyre: 1.5 }[key], y + .5, 5, .22, 1.2); if (y === 7 || y === 8 || y === 5) spots.push({ x: x + .5, y: 2.3, z: y + 1.3, color: th.flame, k: 9, d: 8, w: 1.5 }); } }
      else if (t === 'o') {
        const kc = vary(RIM[0], .08).multiplyScalar(key === 'rime' ? 1 : 1.05), sg = key === 'pyre' ? iron : key === 'rime' || key === 'trench' ? soft : slab; sg.sweep(isO, x, y, key === 'rime' ? [[0, 0], [.02, .05], [.1, .07], [.17, .03], [.2, -.06]] : [[0, 0], [0, .055], [.03, .075], [.13, .075], [.15, .04]], kc);
        const wc = key === 'trench' ? c.dress : key === 'rime' ? col(0x4a7488) : key === 'dune' ? c.dress : cw.clone().multiplyScalar(.8); const m0 = mas.tint; mas.tint = (a, b) => th.pit === 0 ? mix(.1, 1, sstep(-1.45, 0, b)) : th.pit === 3 ? mix(.25, 1, sstep(-.62, 0, b)) : 1; const wg = key === 'trench' || key === 'rime' || key === 'dune' ? soft : mas, m1 = wg.tint; wg.tint = mas.tint; wg.sweep(isO, x, y, key === 'rime' ? [[.2, -.06], [.12, -.34], [.12, -.6]] : key === 'dune' ? [[.15, .04], [.24, -.3], [.4, -.7]] : [[.15, .04], [.15, -1.7]], wc); wg.tint = m1; mas.tint = m0;
        if (key === 'trench') { faces(x, y, isO, .1, (cx, cz, a) => { for (const s of [-.3, .05, .36]) if (r() < .7) det.box(.09, .8 + r() * .2, .05, mulM(M(cx, -.36, cz, 0, a, 0), M(s, 0, 0, 0, 0, (r() - .5) * .16)), vary(c.wood, .2), .01, 2); }); if (r() < .5) { skull(det, M(x + .3 + r() * .4, -1.45, y + .35 + r() * .4, 0, r() * 3, 0), 1.6, bn, dark); bone(det, M(x + .5, -1.42, y + .5, PI / 2, r() * 6, 0, 1.6), .45, bn); } }
        if (key === 'rime') { for (let i = 0; i < 2; i++) if (r() < .6) soft.box(.2 + r() * .2, .07, .16 + r() * .16, M(x + .25 + r() * .5, -.31, y + .25 + r() * .5, (r() - .5) * .3, r() * 3, .1), col(0x8fb4c8), .02); }
        if (key === 'tide') { basin(G, x, y, th.pitY); if (isO(x + 1, y) && isO(x, y + 1) && isO(x + 1, y + 1) && !(x + y * 3 & 1) && sunk < 2 && r() < .6) { sunk++; drownedGate(G, x, y, th.pitY); } } if (key === 'tide') faces(x, y, isO, .06, (cx, cz, a) => { det.box(1, .07, .13, M(cx, .06, cz, 0, a, 0), vary(c.wood, .2), .015, 2); if (r() < .3) det.lathe([[.08, -.6], [.075, .2], [0, .21]], 7, M(cx, 0, cz), vary(c.wood)); });
        if (key === 'dune' && r() < .4) bone(det, M(x + .4, -.5, y + .3, .9, r() * 6, 0, 1.6), .45, bn);
        if (th.pit === 2) spots.push({ x: x + .5, y: .9, z: y + .5, color: 0xff7a34, k: 7, d: 6.5, w: 3 });
      } } } yield;
    if (inRoom) { const k = { cw, ct, ci, cr, dark, vary, block: blockOf(key, { mas, slab, iron, ct, ci }) }; for (const s of DOOR_SIDES) { const [i, j] = cellsOf(s), t = tiles[i], cracked = t === 'C', state = cracked ? 'cracked' : t === 'D' || t === '_' ? 'door' : 'none'; pourDoor(G, s, state, { ...k, boss: kindsOf(mission)[s] === 'boss' }); if (state === 'door') pourPath(G, s, { ...k, flame: th.flame });
      if (cracked) { const from = builders.map(g => g.i.length); for (const q of [i, j]) WALL[key](q % W, floor(q / W)); plug(G, s, k.block, k); crack(G, s, { trench: 1.04, rime: 1.03, tide: 1.06, dune: .98, pyre: 1.01 }[key], k); walled.set(s, builders.map((g, n) => [n, from[n], g.i.length]).filter(q => q[2] > q[1])); } } }
    // wrecks: neighbouring W cells become one machine, up to three cells long
    { const used = new Uint8Array(W * H), free = (x, y) => T(x, y) === 'W' && !used[y * W + x]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!free(x, y)) continue; let nx = 1, ny = 1; while (nx < 3 && free(x + nx, y)) nx++; while (ny < 3 && free(x, y + ny)) ny++; const z = ny > nx, n = z ? ny : nx; for (let k = 0; k < n; k++) used[z ? (y + k) * W + x : y * W + x + k] = 1; wreckRun(G, x + (z ? .5 : n / 2), y + (z ? n / 2 : .5), n, z);
      if (n > 1 && r() < .45) { const cx = x + (z ? .5 : n * .5 + (r() - .5) * (n - 1.2)), cz = y + (z ? n * .5 + (r() - .5) * (n - 1.2) : .5), a = (r() < .5 ? -1 : 1) * (.35 + r() * .5), ph = r() * 6, c = cos(a), s = sin(a); flags.rag(key, (u, v) => { const p = (u - .5) * .78, q = (v - .5) * .62, X = p * c - q * s, Z = p * s + q * c, d = max(abs(z ? X : Z) - .12, 0); return [cx + X, .56 - d * 1.15 + .035 * sin(X * 13 + ph) + .03 * sin(Z * 15 + X * 6), cz + Z]; }, floor(r() * 1e6)); } } }

    // pit surfaces
    const lp = [], le = [], li = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isO(x, y)) { const N = 4, b = lp.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / N; let d = 1; if (!isO(x - 1, y)) d = min(d, u * 2); if (!isO(x + 1, y)) d = min(d, (1 - u) * 2); if (!isO(x, y - 1)) d = min(d, v * 2); if (!isO(x, y + 1)) d = min(d, (1 - v) * 2); lp.push(x + u, th.pitY, y + v); le.push(1 - d); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = b + j * (N + 1) + i; li.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } }
    if (key === 'tide' && !inRoom) { const sea = (x0, z0, x1, z1) => { const b = lp.length / 3; lp.push(x0, -.75, z0, x1, -.75, z0, x1, -.75, z1, x0, -.75, z1); le.push(.3, .3, .3, .3); li.push(b, b + 2, b + 1, b, b + 3, b + 2); }; sea(-18, -20, 42, -1); sea(-18, -1, -1, 17); sea(25, -1, 42, 17); sea(-18, 16.8, 42, 34); }
    if (li.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(le, 1)); g.setIndex(li); const m = new THREE.Mesh(g, liquid); m.renderOrder = -2; m.userData.twice = true; root.add(m); own.push(g); }

    const all = [mas, slab, soft, det, iron, glow]; yield; if (!inRoom) yield* border(G, { part, cr, cw, ct, ci, dark, cloth, vary, cluster, candle, brazier, drum, lamp, spike, prop, spots, pools, flames, fc, hot, flags });
    if (part === 'border') openGaps(all, flames, pools, spots);
    if (flags.i.length) { yield; const g = flags.build(), t = kit ? null : new THREE.CanvasTexture(sheet); if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; cloths.map = t; } const m = new THREE.Mesh(g, cloths); m.userData.twice = true; m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = -2; root.add(m); own.push(g); if (t) own.push(t); }

    const solid = new Map(), pre = (b, m) => { const e = new THREE.Mesh(b, m); e.renderOrder = -3; e.userData.thin = true; e.frustumCulled = false; root.add(e); }; for (const [g, m, sh] of [[mas, mats.mason, 1], [slab, mats.slab, 1], [soft, mats.soft, 1], [det, mats.detail, 0], [iron, mats.iron, 1], [glow, mats.glow, 0]]) { if (!g.i.length) continue; yield; const b = g.build(), me = new THREE.Mesh(b, m); me.userData.twice = true; me.castShadow = !!sh; me.receiveShadow = g !== glow; me.renderOrder = -2; me.frustumCulled = false; root.add(me); own.push(b); if (b.index.count > 900) pre(b, depthOnly); solid.set(all.indexOf(g), b); }
    // mist layers around the platform
    if (!inRoom) { const p = [], ix = []; for (const y of quality === 'low' ? [.1] : [-.35, .1, .6]) for (const [a, b, c, d] of [[-16, -22, 40, -1], [-16, 17, 40, 32], [-16, -1, -1, 17], [25, -1, 40, 17]]) { const i = p.length / 3; p.push(a, y, b, c, y, b, c, y, d, a, y, d); ix.push(i, i + 2, i + 1, i, i + 3, i + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mist); m.userData.thin = true; m.frustumCulled = false; m.renderOrder = 0; root.add(m); own.push(g); }
    // crates
    const crates = new Map(), lists = [[], []]; for (let i = 0; i < W * H; i++) if (tiles[i] === 'x') lists[r() < .55 ? 0 : 1].push(i);
    lists.forEach((l, v) => { if (!l.length) return; const g = kit ? kit.crate[v] : crateGeo(v, r), im = new THREE.InstancedMesh(g, mats.detail, l.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = -2; l.forEach((i, k) => { const s = 1 + r() * .05; im.setMatrixAt(k, M(i % W + .5, 0, floor(i / W) + .5, 0, (v ? floor(r() * 2) * 2 : floor(r() * 4)) * PI / 2 + (r() - .5) * .08, 0, s)); im.setColorAt(k, vary(col(0xffffff), .14)); crates.set(i, [im, k]); }); root.add(im); own.push(im); if (!kit) own.push(g); });

    // the few that hold something: a chain over the lid with a small lock, which rattles
    const hints = new Map(), held = [...loot].filter(i => crates.has(i)); if (held.length) { const im = new THREE.InstancedMesh(hintGeo ??= chainGeo(), mats.detail, held.length); im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = -2; held.forEach((i, k) => { im.setMatrixAt(k, hintAt(i, 0)); im.setColorAt(k, col(0xffffff)); hints.set(i, { im, k, t: 0 }); }); root.add(im); own.push(im); }

    if (part) return { root, own, crates, hints, walled, solid, flames, pools, spots };
    // static lights: pick spots that are strong and far apart
    const pick = pickSpots(spots); lightUp(key); root.add(weatherMesh(own)); if (key === 'tide') { const p = petals(uni.uT, quality === 'low'); own.push(p.geometry); root.add(p); }
    fx.setTheme(th, flames, pools, pick); scene.add(root); stand(root);
    return { root, own, crates, hints, maps, key: shadeKey(), dispose(keepMaps) { scene.remove(root); for (const o of own) o.dispose(); if (!keepMaps) for (const k in maps) maps[k].dispose(); } };
  }
  let hintGeo = null, loot = new Set();
  function chainGeo() { // crossed over the lid, where the camera always sees it, with the lock in the middle, and down the boards that face us
    const g = new Geo(1), dark = col(0x3a352f), worn = col(0xa39c8c), brass = col(0xc49a44), link = (x, y, z, rx, ry, flat) => g.box(flat ? .1 : .042, .03, .115, M(x, y, z, rx, ry, 0), flat ? dark : worn, .01, 3);
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const t = (i - 6) * .1; if (abs(t) > .13) link(t * .72, .985, t * s * .72, 0, s * PI / 4, i & 1); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) link(s * (.43 - i * .02), .9 - i * .1, .535, PI / 2, 0, i & 1);
    g.box(.24, .05, .2, M(0, .985, .03), brass, .016, 5); g.box(.035, .012, .075, M(0, 1.013, .05), col(0x100c08), 0, 2); for (const s of [-1, 1]) g.box(.03, .035, .12, M(s * .075, .985, -.12), worn, .008, 2); g.box(.18, .035, .035, M(0, .985, -.175), worn, .008, 2);
    return g.build();
  }
  const hintAt = (i, w) => M(i % W + .5 + w * .035, abs(w) * .02, floor(i / W) + .5, 0, w * .05, w * .04);
  /** Now and then the lock catches the light, and after a hit the chain swings out. */
  function hintsLive(dt) { for (const [i, h] of arena.hints) { if (h.t > 0) { h.t = max(0, h.t - dt); h.im.setMatrixAt(h.k, hintAt(i, sin(h.t * 52) * h.t / .4)); h.im.instanceMatrix.needsUpdate = true; } if (Math.random() < dt * .4) fx.embers(i % W + .5, 1.04, floor(i / W) + .54, 1, .04, fx.C.hot); } }
  function unhint(e, i) { const h = e.hints.get(i); if (!h) return; e.hints.delete(i); h.im.setMatrixAt(h.k, ZERO); h.im.instanceMatrix.needsUpdate = true; }
  function pickSpots(spots) { const pick = []; for (let n = 0; n < 3 && spots.length; n++) { let best = null, bs = -1; for (const s of spots) { let d = 9; for (const q of pick) d = min(d, hypot(q.x - s.x, q.z - s.z)); const inside = s.x > 0 && s.x < W && s.z > 0 && s.z < H ? 1.35 : 1, v = d * (1 + s.w * .22) * inside; if (v > bs) { bs = v; best = s; } } pick.push(best); } return pick; }
  function lightUp(key) {
    uni.uDecal.value = fx.decals.texture; uni.uEmber.value.set(th.emberCol); uni.uProx.value.set(th.proximity); uni.uProxK.value = th.proxK * 10; uni.uCaustic.value = th.pit === 1 ? 1 : 0;
    liquid.uniforms.uA.value.set(th.pitA); liquid.uniforms.uB.value.set(th.pitB); liquid.uniforms.uM.value = th.pit; liquid.uniforms.uMoon.value.set(th.moon); mist.uniforms.uC.value.set(th.mist);
  }

  /* drizzle, snow, spray, blown salt, ash: one draw of thin quads smeared along their own path */
  const WB = [34, 8, 26];
  const rain = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uT: uni.uT, uV: { value: new THREE.Vector3() }, uC: { value: col(0) }, uP: { value: new THREE.Vector4() }, uS: { value: 0 } },
      vertexShader: `attribute vec4 iS; uniform float uT,uS; uniform vec3 uV; uniform vec4 uP; varying vec2 vP; varying float vA; void main(){ vP=position.xy; vec3 B=vec3(${WB.map(v => v.toFixed(1))}); float k=.7+.6*iS.w; vec3 q=fract(iS.xyz+uV*k*uT/B); vA=smoothstep(0.,.08,q.y)*smoothstep(1.,.85,q.y)*smoothstep(0.,.05,q.x)*smoothstep(1.,.95,q.x)*(.5+.5*iS.w);
        vec3 p=q*B+vec3(-5.,.1,-6.); p.x+=uS*sin(uT*1.3+iS.w*40.); p.z+=uS*.6*sin(uT*.9+iS.x*50.); vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p-uV*k*uP.x,1.); vec2 d=a.xy-b.xy; float l=length(d); d/=max(l,1e-4); float w=uP.y*(.6+.8*iS.w); vec4 c=mix(b,a,position.y*.5+.5); c.xy+=d*position.y*w+vec2(-d.y,d.x)*position.x*w; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform vec3 uC; uniform vec4 uP; varying vec2 vP; varying float vA; void main(){ float a=(1.-vP.x*vP.x)*(1.-vP.y*vP.y)*vA*uP.z; gl_FragColor=vec4(uC*a,a*uP.w); ${OUT} }` });
  function weatherMesh(own) {
    const t = th.weather, n = floor(t.n * (quality === 'low' ? .5 : 1)), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 4), r = rng(5); for (let i = 0; i < n * 4; i++) seed[i] = r();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iS', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
    const u = rain.uniforms; u.uV.value.set(...t.v); u.uC.value.set(t.c); u.uP.value.set(t.len, t.w, t.k, t.cover); u.uS.value = t.sway || 0;
    const e = new THREE.Mesh(g, rain); e.userData.thin = true; e.frustumCulled = false; e.renderOrder = 7; own.push(g); return e;
  }

  /* everything outside the 24 x 16 cells: the parapet you play inside of, then the country it stands in */
  function* border(G, k) {
    const { mas, slab, det, iron, soft, glow, r, key, c } = G, { part, cr, cw, ct, ci, dark, cloth, vary, cluster, candle, brazier, drum, lamp, spike, prop, spots, pools, flames, fc, hot, flags } = k;
    const all = [mas, slab, iron, soft, det], keep = all.map(g => g.tint), away = (x, z) => { const d = hypot(max(0, -1 - x, x - W - 1), max(0, -1 - z, z - H - 1)); return mix(1, 1 / (1 + d * d * .05), th.out) * (z > H + 1 ? 1 - .5 * sstep(H + 1, H + 5, z) : 1); };
    mas.tint = slab.tint = (x, y, z) => mix(.2, 1, sstep(-2.2, .3, y)) * away(x, z); iron.tint = det.tint = soft.tint = (x, y, z) => away(x, z);
    const inside = (x, z) => x > -1.2 && x < W + 1.2 && z > -1.2 && z < H + 1, side = f => { for (const s of [-1, 1]) f(s, s < 0 ? -.5 : W + .5); };
    // parapet: blocks along each side. back tall, sides mid, front a low kerb so nothing hides behind it
    const block = blockOf(key, { mas, slab, iron, ct, ci }), tiles = part ? OPEN : tl();
    const run = (x0, x1, z0, z1, h, alongX) => { const L = alongX ? x1 - x0 : z1 - z0, n = Math.round(L / 2), d = L / n; for (let i = 0; i < n; i++) { const cx = alongX ? x0 + d * (i + .5) : (x0 + x1) / 2, cz = alongX ? (z0 + z1) / 2 : z0 + d * (i + .5), w = alongX ? d : x1 - x0, q = alongX ? z1 - z0 : d; block[0].box(w - .015, .2, q - .015, M(cx, h - .1, cz), vary(block[1], .1), .045); } mas.box(x1 - x0 - .1, h + 2.3, z1 - z0 - .1, M((x0 + x1) / 2, (h - .2 - 2.1) / 2 - .1, (z0 + z1) / 2), cw); };
    if (part) { for (const [a, b] of [[-1, W / 2 - 1], [W / 2 + 1, W + 1]]) { run(a, b, -1, 0, 1.12, true); run(a, b, H, H + .8, .26, true); } for (const [a, b] of [[0, H / 2 - 1], [H / 2 + 1, H]]) { run(-1, 0, a, b, .96, false); run(W, W + 1, a, b, .96, false); } }
    else { run(-1, W + 1, -1, 0, 1.12, true); run(-1, 0, 0, H, .96, false); run(W, W + 1, 0, H, .96, false); run(-1, W + 1, H, H + .8, .26, true); }
    for (let x = 0; x < W; x += 2) if (!(part && (x === 10 || x === 12)) && tiles[x] !== '#' && tiles[x] !== 'H') slab.box(1.96, .12, .06, M(x + 1, .06, .02), ct, .02); // footing line
    // the country: a coarse height field round the platform
    if (key !== 'tide') { const S = 1.5, hf = { trench: (x, z, n) => -.75 + n * .9 - sstep(.62, .8, smp(noiseB, x * 9 + 40, z * 9)) * .5, rime: (x, z, n) => -.55 + sstep(.55, .9, n) * .9, dune: (x, z, n) => { const d = max(0, -1.5 - x, x - W - 1.5, -1.5 - z, z - H - 1.5); return -.35 + (sin(x * .45 + z * .8 + n * 3) * .5 + .5) * min(2.4, .35 + d * .28); }, pyre: (x, z, n) => -1.0 + n * .5 }[key];
      const cA = { trench: 0x3a2c1c, rime: 0x24394a, dune: 0xb48a50, pyre: 0x1c1614 }[key], cB = { trench: 0x5e4c32, rime: 0xb4c4d4, dune: 0xdcbc84, pyre: 0x3a2c26 }[key], near = (x, z) => x > -2.6 && x < W + 2.6 && z > -2.6 && z < H + 2.2, hgt = (x, z) => { const y = hf(x, z, smp(noiseA, x * 8 + 128, z * 8 + 64)); return near(x, z) ? min(y, -.4) : y; }, a = col(cA), b = col(cB), NX = 35, NZ = 29, X0 = -14, Z0 = -16, base = soft.p.length / 3;
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * S, z = Z0 + j * S, gx = hgt(x - .6, z) - hgt(x + .6, z), gz = hgt(x, z - .6) - hgt(x, z + .6), l = hypot(gx, 1.2, gz); soft.vert(x, hgt(x, z), z, gx / l, 1.2 / l, gz / l, a.clone().lerp(b, sstep(.3, .75, smp(noiseA, x * 8 + 128, z * 8 + 64) * .7 + smp(noiseB, x * 21, z * 21) * .3))); }
      for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const x = X0 + i * S, z = Z0 + j * S; if (inside(x, z) && inside(x + S, z) && inside(x, z + S) && inside(x + S, z + S)) continue; const q = base + j * NX + i; soft.i.push(q, q + NX, q + 1, q + 1, q + NX, q + NX + 1); } }
    yield;
    const post = (x, y, z, h, cl = c.wood, w = .09) => det.box(w, h, w, M(x, y + h / 2, z, (r() - .5) * .14, r(), (r() - .5) * .14), vary(cl, .2), .015, 2);
    const strand = (a, b, sag, cl = c.rust, w = .012, n = 6) => { let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [mix(a[0], b[0], t), mix(a[1], b[1], t) - sin(t * PI) * sag, mix(a[2], b[2], t)]; rod(iron, null, p, q, w, cl, 3); p = q; } };
    const ship = (m, L, h, cl, deck) => { const plan = (k, e) => [[-L / 2 + e, -.75 * k], [-L * .4, -1.1 * k], [L * .2, -1.15 * k], [L * .38, -.7 * k], [L / 2 - e, 0], [L * .38, .7 * k], [L * .2, 1.15 * k], [-L * .4, 1.1 * k], [-L / 2 + e, .75 * k]]; put(iron, prism(plan(.8, .1), h, { c: .05, tx: 1.02, tz: 1.3 }), m, cl); put(det, prism(plan(.9, .35), .06, { c: .01 }), mulM(m, M(0, h - .01, 0)), deck); for (let i = 0; i < 8; i++) iron.box(.05, h * .9, .05, mulM(m, M(-L * .38 + i * L * .075, h * .5, 1.14, .1, 0, 0)), c.metal); };
    const far = [[-3.4, 2.5], [-4.6, part ? 4.6 : 7], [-3.2, 12.2], [W + 3.4, 3.4], [W + 4.4, part ? 11.2 : 8.4], [W + 3.2, 13]]; // part: the lanes to the next rooms stay clear
    const BORDER = {
      *trench() { // the cathedral's last wall, and the wire in front of it
        const bays = 6, bw = (W + 1) / bays; for (let i = 0; i <= bays; i++) { const x = -.5 + i * bw, broke = i === 2 || i === 3 || i === 5, h = broke ? .8 + r() * .9 : 3; slab.box(.95, .3, .95, M(x, 1.25, -.62), ct, .06); for (const [a, b] of [[0, 0], [-.26, .2], [.26, .2]]) mas.lathe([[.24, 0], [.2, .12], [.2, h - .15], [.28, h]], 8, M(x + a, 1.35, -.7 + b, 0, PI / 8, 0, a ? .8 : 1.15), cw, true); if (!broke) { slab.box(1.0, .24, .9, M(x, 1.42 + h, -.65), ct, .06); slab.lathe([[.34, 0], [.34, .15], [.2, .3], [0, 1.5]], 4, M(x, 1.55 + h, -.7, 0, PI / 4, 0), ct, true); }
          if (i < bays) { const cx = x + bw / 2, t0 = i === 3 ? .3 : 0, t1 = i === 1 ? .62 : i === 4 ? .5 : i === 2 ? .2 : 1; pointedArch(mas, M(cx, 1.35, -.75), bw / 2 - .42, 1.6, 1.9, .34, .5, cw, t0, t1); if (i === 0 || i === 5) { for (const s of [-1, 0, 1]) mas.box(.12, 2.6 + (s ? 0 : .5), .16, M(cx + s * .85, 2.4, -.8), cw, .02); for (const s of [-1, 1]) pointedArch(mas, M(cx + s * .425, 1.35, -.8), .4, 1.5, .55, .1, .16, cw); }
            for (let q = 0; q < 6; q++) bag(G, M(cx - 1.2 + q * .48, 1.2, -.22, 0, (r() - .5) * .2, 0), undefined, .5, .32); if (i % 3 === 1) { cluster(cx + 1, 1.12, -.55, 5, .24, 1.1); spots.push({ x: cx + 1, y: 2, z: .5, color: th.flame, k: 11, d: 8, w: 1 }); } prop(cx - .5, 1.12, -.62, 1.1); } } yield;
        side((s, x) => { for (let i = 0; i < 32; i++) if (i % 8 < 6) { bag(G, M(x + .24, 1.05, .28 + i * .5, 0, PI / 2 + (r() - .5) * .2, 0), undefined, .5, .42); bag(G, M(x - .24, 1.05, .5 + i * .5, 0, PI / 2 + (r() - .5) * .2, 0), undefined, .5, .42); if (r() < .3) bag(G, M(x, 1.22, .4 + i * .5, 0, PI / 2 + (r() - .5) * .5, 0)); } else if (i % 8 === 6) { i < 9 || i > 20 ? brazier(x, .96, .5 + i * .5, .9) : prop(x, .96, .5 + i * .5); }
          for (let row = 0; row < 3; row++) { const bx = x + s * (1.7 + row * 1.5); let p = null; for (let z = -.5; z < H + 2; z += 1.9) { const q = [bx + (r() - .5) * .5, .55, z + r() * .5]; post(q[0], -.6, q[2], 1.25); if (p) { strand([p[0], .5, p[2]], [q[0], .5, q[2]], .16); strand([p[0], .15, p[2]], [q[0], .4, q[2]], .1); } if (row === 0 && r() < .6) PROP.wire(G, M(bx, -.3, z + 1, 0, PI / 2, 0), 1.7, .26); p = q; } } });
        fieldGun(G, M(-3.4, -.35, part ? 3.6 : 5.2, 0, .5, 0), 1.9, 1.3); deadHull(G, M(W + 3.6, -.3, part ? 11.8 : 9.5, .1, 1.2, .1, 1.35), 2.2); for (const [x, z] of far) { if (r() < .6) PROP.grave(G, M(x + s2(r), -.25, z + s2(r), 0, r(), 0, 1.3)); mas.box(.8 + r(), 1.6 + r() * 1.4, .6, M(x * 1.35 - 4, 0, z, .1, r(), .1), cw, .1); }
        for (let i = 0; i < 9; i++) mas.lathe([[1.0, -2], [.9, -.2], [.72, 0], [.62, 1 + r() * 3.5]], 7, M(-6 + i * 4.6, -.4, -4.5 - (i & 1) * 3), cw, true); },
      rime() { // a snowed-in line at the lake's edge
        for (let x = -.75; x < W + 1; x += 1.5) { soft.box(1.52, .16, .9, M(x, 1.18, -.5 + (r() - .5) * .1), vary(c.dress, .05), .07); if (r() < .5) soft.lathe([[.7, 0], [.5, .16], [0, .3]], 9, M(x, 1.2, -.6), vary(c.dress, .04)); }
        for (let i = 0; i < 4; i++) { const x = 2.6 + i * 6.3; slab.box(2.2, .8, .9, M(x, 1.5, -.75), col(0x737c82), .07); slab.box(2.5, .18, 1.1, M(x, 1.96, -.72), col(0x838c92), .05); soft.box(2.4, .2, 1, M(x, 2.12, -.74), vary(c.dress, .03), .1); det.quad([x - .8, 1.45, -.29], [x + .8, 1.45, -.29], [x + .8, 1.65, -.29], [x - .8, 1.65, -.29], [0, 0, 1], dark); rod(iron, null, [x, 1.52, -.5], [x, 1.42, .1], .06, ci, 8); prop(x + 1.7, 1.28, -.35); prop(x - 1.7, 1.28, -.35); if (i & 1) drum(x + 2.6, 1.24, -.5); }
        side((s, x) => { for (let z = .6; z < H; z += 1.2) soft.box(.92, .13, 1.24, M(x + (r() - .5) * .06, 1.0, z), vary(c.dress, .05), .06); for (let i = 0; i < 6; i++) { const z = 1.6 + i * 2.6; i === 1 || i === 4 ? drum(x, 1.05, z) : prop(x, 1.06, z, 1.1, PI / 2); } for (let z = 0; z < H; z += .3) if (r() < .7) soft.lathe([[.03, 0], [0, -.2 - r() * .22]], 5, M(x - s * .49, .95, z), col(0xa8c4d8)); });
        const tree = (x, z, h) => { const l = (r() - .5) * .8, m = (r() - .5) * .6, bk = vary(col(0xb8bab2), .1); rod(det, null, [x, -.6, z], [x + l, h, z + m], .13, bk, 7, .05); for (let i = 0; i < 6; i++) { const t = .35 + i * .1, a = r() * 6.3, L = .5 + r() * .7; rod(det, null, [x + l * t, h * t, z + m * t], [x + l * t + cos(a) * L, h * t + .5, z + m * t + sin(a) * L], .035, bk, 4, .008); } for (let i = 0; i < 7; i++) det.box(.13, .05, .1, M(x + l * i * .1, h * i * .1 + .1, z + m * i * .1 + .07), dark); };
        side((s, x) => { for (let i = 0; i < 8; i++) tree(x + s * (1.7 + r() * 5), -1 + i * 2.5 + r(), 2.4 + r() * 2.2); }); for (let i = 0; i < 11; i++) tree(-3 + i * 2.8 + r(), -2.6 - r() * 3.6, 3 + r() * 2.5);
        for (const [x, z, a, L] of [[-6.5, 8, .5, 9], [W + 7, 4, -.5, 10], [8, -9, .1, 12]]) { const m = M(x, -.9, z, .22, a, .06); ship(m, L, 2.0, c.rust, vary(c.wood).lerp(c.dress, .3)); iron.box(L * .22, 1.3, 1.5, mulM(m, M(-L * .2, 2.5, 0)), c.metal, .05); iron.lathe([[.3, 0], [.3, 1.5]], 9, mulM(m, M(-L * .2, 3, 0)), c.rust); for (const q of [-.3, .08, .24]) soft.box(L * .16, .2, 1.4, mulM(m, M(L * q, 2.06, (r() - .5) * .5, 0, r() * .4, 0)), c.dress, .09); }
        deadHull(G, M(-3.6, -.5, 12.5, .1, .8, .14, 1.4), 2.1); PROP.sled(G, M(W + 2.3, -.3, 11, 0, 1, 0, 1.4)); for (const [x, z] of far) PROP.grave(G, M(x, -.45, z, 0, r(), 0, 1.3)); },
      tide() { // the quay edge, cranes, and ships that never left
        for (let x = -.9; x < W + 1; x += .3) det.box(.28, .07, 1.04, M(x, 1.15, -.5, 0, (r() - .5) * .03, 0), vary(col(0x6f6652), .2), .012, floor(x * 7) + 3);
        side((s, x) => { for (let z = .15; z < H; z += .3) det.box(1.04, .06, .28, M(x, .99, z, 0, (r() - .5) * .03, 0), vary(col(0x6f6652), .2), .012, floor(z * 9) + 2); for (let i = 0; i < 8; i++) { const z = 1 + i * 2; if (i % 4 === 3) { iron.lathe([[.17, 0], [.12, .06], [.1, .28], [.2, .33], [.2, .42], [0, .46]], 9, M(x, 1.02, z), c.metal); strand([x, 1.2, z], [x + s * 3, -.7, z + 1], .4, col(0x8a7a54), .025); } else if (i % 2 === 0) prop(x - s * .2, 1.02, z, 1); post(x + s * .62, -1.4, z + 1, 2.7 + r() * .4, c.wood, .22); } });
        for (let i = 0; i < 8; i++) { const x = 1 + i * 3.2; prop(x, 1.18, -.5, 1.1); if (i === 4) spots.push({ x, y: 2.1, z: .5, color: th.flame, k: 11, d: 8, w: 1 }); post(x + 1.5, -1.4, -1.15, 3, c.wood, .22); }
        const crane = (x, z, h, a, L) => { const m = M(x, 0, z, 0, a, 0); for (const e of [-1, 1]) for (const f of [-1, 1]) rod(iron, m, [e * .7, -1.2, f * .7], [e * .35, h, f * .35], .07, c.rust, 5); for (let i = 0; i < 5; i++) { const y = i / 5 * h, w = mix(.7, .35, i / 5), w2 = mix(.7, .35, (i + 1) / 5), y2 = (i + 1) / 5 * h; for (const e of [-1, 1]) { rod(iron, m, [-w, y, e * w], [w2, y2, e * w2], .035, c.rust, 4); rod(iron, m, [e * w, y, w], [e * w2, y2, -w2], .035, c.rust, 4); } } iron.box(1.3, .9, 1.1, mulM(m, M(-.3, h + .4, 0)), c.paint, .06); for (const e of [-.22, .22]) { rod(iron, m, [.2, h + .5, e], [L, h + 2.4, e * .4], .05, c.rust, 5); rod(iron, m, [.2, h + 1, e], [L, h + 2.4, e * .4], .04, c.rust, 5); } for (let i = 1; i < 8; i++) rod(iron, m, [L * i / 8, h + .5 + 1.9 * i / 8, -.2], [L * i / 8, h + .8 + 1.6 * i / 8, .2], .03, c.rust, 4); rod(iron, m, [L, h + 2.4, 0], [L, h - 1.6, 0], .02, c.metal, 4); iron.lathe([[.1, 0], [.16, .1], [.1, .24], [0, .3]], 7, mulM(m, M(L, h - 1.8, 0)), c.rust); };
        crane(-3.8, 4.2, 2.6, -.5, 4); crane(W + 4, part ? 12 : 8.6, 2.6, part ? -2.7 : 2.7, 4);
        for (const [x, z, a, L, t] of [[-5.4, 12, 1.2, 9, .4], [W + 6, 2.5, 1.9, 10, -.35], [12, -7.5, .1, 14, .25]]) { const m = M(x, -1.9, z, t, a, .1); ship(m, L, 2.2, c.paint.clone().multiplyScalar(1.2), vary(col(0x6f6652))); iron.box(L * .3, 1.2, 1.7, mulM(m, M(-L * .12, 2.8, 0)), c.pale.clone().multiplyScalar(.7), .05); iron.lathe([[.34, 0], [.34, 1.6], [.4, 1.62], [.4, 1.8], [0, 1.8]], 10, mulM(m, M(-L * .1, 3.3, 0)), c.rust); rod(iron, m, [L * .28, 2.2, 0], [L * .28, 5, 0], .06, c.rust, 5); for (let i = 0; i < 7; i++) det.box(.22, .22, .02, mulM(m, M(-L * .35 + i * L * .1, 1.6, 1.215)), dark, .05); }
        for (let i = 0; i < 10; i++) { const s = i & 1 ? -1 : 1, x = s < 0 ? -2.2 - r() * 2.6 : W + 2.2 + r() * 2.6; PROP[i % 3 ? 'buoy' : 'barrel'](G, M(x, -.9, 1 + r() * 16, .3, r() * 6, .4, 1.4)); } },
      dune: () => town(G, { W, H, part, spots, pools, flame: th.flame, fc, prop, lamp, brazier }),
      pyre() { // furnaces along the back, moulds and chain hoists at the sides, channels of metal all round
        for (let i = 0; i < 5; i++) { const x = 2.2 + i * 4.9; mas.box(2.5, 1.7, 1.1, M(x, 1.9, -1.0), cw, .06); for (const h of [1.5, 2.5]) iron.box(2.6, .14, 1.2, M(x, h, -1.0), ci.clone().multiplyScalar(1.4), .03); glow.quad([x - .5, 1.22, -.44], [x + .5, 1.22, -.44], [x + .4, 1.95, -.44], [x - .4, 1.95, -.44], [0, 0, 1], hot(1.6)); pointedArch(iron, M(x, 1.2, -.42), .5, .45, .4, .12, .14, ci.clone().multiplyScalar(1.5)); for (let q = -1; q < 2; q++) iron.box(.05, .7, .04, M(x + q * .25, 1.55, -.4), ci); mas.lathe([[.55, 0], [.42, 2.6], [.5, 2.65], [.5, 2.9], [.36, 2.9]], 10, M(x + .6, 2.7, -1.5), cw); iron.box(.9, .05, .5, M(x, 1.15, -.2), ci); pools.push({ x, y: 1.16, z: -.1, s: 1.5, color: fc, k: .7 }); if (i !== 1 && i !== 3) spots.push({ x, y: 1.9, z: .6, color: th.flame, k: 13, d: 8, w: 1.4 }); prop(x + 2.1, 1.12, -.4, 1.2); prop(x + 2.9, 1.12, -.5, 1.1);
          if (i < 4) { iron.lathe([[.12, 0], [.42, .12], [.5, .75], [.56, .8], [.46, .8], [.38, .2], [0, .2]], 11, M(x + 2.45, 2.0, -1.6, .5, 0, 0), c.metal); rod(glow, null, [x + 2.45, 2.55, -1.05], [x + 2.45, .2, -.98 + -.35], .055, hot(3), 6, .035); flames.push({ x: x + 2.45, y: 2.4, z: -1.1, s: .22, color: fc }); } }
        side((s, x) => { for (let i = 0; i < 6; i++) { const z = 1.2 + i * 2.7; iron.box(.9, .16, 1.1, M(x, 1.02, z), c.metal, .03); for (const q of [-.28, .02, .32]) (i & 1 ? det : glow).box(.6, .03, .18, M(x, 1.095, z + q), i & 1 ? dark : hot(.5 + r() * .6)); if (!(i & 1)) pools.push({ x, y: 1.12, z, s: 1.3, color: fc, k: .35 }); prop(x, .98, z + 1.35, 1.2); if (i === 1 || i === 4) brazier(x, .98, z + .85, .8); }
          for (let i = 0; i < 4; i++) { const z = part ? [1.5, 4.9, 11.1, 14.7][i] : 1.5 + i * 4.4, bx = x + s * 2; for (const e of [-1, 1]) iron.box(.2, 4.4, .2, M(bx, .9, z + e * .8), ci, .02); iron.box(.24, .24, 2, M(bx, 3.1, z), ci, .02); for (let q = 0; q < 9; q++) iron.box(.07, .2, .03, M(bx, 2.9 - q * .17, z, 0, q & 1 ? PI / 2 : 0, 0), c.rust, .01); iron.lathe([[0, 0], [.3, .05], [.36, .5], [.3, .5], [0, .3]], 9, M(bx, .85, z), c.metal); mas.lathe([[.8, -1], [.55, 4.5], [.7, 4.6], [.7, 4.9]], 9, M(x + s * (4.4 + (i & 1)), -.4, z + 1.4), cw); }
          glow.quad([x + s * 1.1, -.62, -2], [x + s * 1.75, -.62, -2], [x + s * 1.75, -.62, H + 4], [x + s * 1.1, -.62, H + 4], [0, 1, 0], hot(.8)); for (let z = -1.5; z < H + 3; z += .8) soft.box(.3 + r() * .4, .06, .3 + r() * .4, M(x + s * (1.15 + r() * .6), -.6, z, 0, r() * 3, 0), dark, .02); });
        glow.quad([-3, -.6, H + 1.5], [W + 3, -.6, H + 1.5], [W + 3, -.6, H + 1.95], [-3, -.6, H + 1.95], [0, 1, 0], hot(.5)); for (let x = -3; x < W + 3; x += .42) soft.box(.3 + r() * .4, .06, .24 + r() * .35, M(x, -.58, H + 1.5 + r() * .45, 0, r() * 3, 0), dark, .02); deadHull(G, M(W + 3.4, -.7, part ? 4.2 : 6.2, 0, .4, .1, 1.4), 2.1); for (let i = 0; i < 10; i++) mas.box(1.2 + r() * 1.4, 3 + r() * 3, 1.2, M(-4 + i * 3.6, .6, -5 - r() * 2), cw, .06); },
    };
    // whose ground this is: long banners down the far wall, standards along both sides, one torn flag flying past each upper corner; between them nailed bones and candle ends
    const hung = part ? [3.5, 7.9, 16.1, 20.5].map(x => ({ x, run: 0 })) : hangings(tiles); for (const b of hung) { const x0 = b.x - HANG.w / 2, ph = b.x; for (const s of [-1, 1]) { rod(det, null, [b.x + s * 1.08, 1.05, -.16], [b.x + s * 1.08, 1.42, -.1], .045, c.wood, 6); candle(b.x + s * 1.3, 1.13, -.16, .12 + r() * .1, .9); if (r() < .6) candle(b.x + s * 1.44, 1.13, -.24, .07 + r() * .07, 1); } rod(det, null, [x0 - .22, 1.36, -.08], [x0 + HANG.w + .22, 1.36, -.08], .04, c.wood, 6); pools.push({ x: b.x, y: 1.16, z: -.2, s: 1.3, color: fc, k: .1 });
      flags.add('A', (u, v) => [x0 + u * HANG.w, 1.36 - v * 1.345, .02 + .035 * sin(u * 11 + ph) * v + .04 * v], { nx: 12, ny: 6, v0: 0, v1: b.run ? HANG.split * 3 : .6, loose: (u, v) => .25 * sin(v * PI) }); }
    if (key === 'tide') yield* quay(G, { W, H, part, spots, pools, fc, flame: th.flame, hung, tiles });
    else if (key === 'dune') farWall(G, { W, pools, fc, free: x => !'#H'.includes(tiles[floor(x)]) && !hung.some(b => abs(b.x - x) < 1.5) && !(part && abs(x - W / 2) < 1.9) });
    else for (let x = 1; x < W; x += 1.5) { if (tiles[floor(x)] === '#' || tiles[floor(x)] === 'H' || hung.some(b => abs(b.x - x) < 1.5) || r() < .3) continue; const q = M(x, .62, .035, 0, 0, (r() - .5) * .3), b = vary(c.bone, .12), k = floor(r() * 3); // a comb of bones on one bar, a stair of them, or a skull over a single long one
      if (k === 0) { rod(det, mulM(q, M(0, 0, 0)), [-.34, .2, 0], [.34, .17, 0], .018, c.wood, 5); for (let i = 0; i < 4; i++) bone(det, mulM(q, M(-.26 + i * .17, -.3 + (i * 3 % 4) * .06, 0)), .46 - (i * 3 % 4) * .06, b); } else if (k === 1) for (let i = 0; i < 3; i++) bone(det, mulM(q, M(-.24 + i * .1, .2 - i * .2, 0, 0, 0, -PI / 2 + .12)), .4 - i * .06, b); else { skull(det, mulM(q, M(0, .08, .03)), 1.15, b, dark); bone(det, mulM(q, M(.02, -.5, 0)), .5, b); } iron.box(.035, .035, .1, mulM(q, M(0, .02, .05)), c.metal); } // nailed up, never the same twice
    side((s, x) => { (part ? [2.5, 5.0, 11.0, 13.4] : [3.0, 7.4, 11.8]).forEach((z, i) => { const X = x + s * .1, w = 1.0, top = 2.35, ph = z * 3 + s, ln = 1.75; rod(det, null, [X, .7, z - .05], [X + s * .06, top + .22, z - .18], .05, c.wood, 6, .035); rod(det, null, [X - w * .56, top, z - .1], [X + w * .56, top + (r() - .5) * .08, z - .1], .032, c.wood, 5); iron.lathe([[.06, 0], [.045, .06], [0, .22]], 5, M(X + s * .06, top + .2, z - .18), c.metal, true);
        flags.add('A', (u, v) => [X + (u - .5) * w, top - .02 - v * 1.05, z - .08 + v * ln * .86 + .05 * sin(u * 7 + ph) * v], { nx: 7, ny: 10, loose: (u, v) => v * v * 1.3 }); });
      const X = x + s * 1.1, z = 1.0; rod(det, null, [X, -.8, z], [X, 2.5, z - .3], .06, c.wood, 6, .04); flags.add('B', (u, v) => [X + s * u * 2.2, 2.45 - v * .72 - u * .22, z - .25 + v * 1.02 + u * .16 + .07 * sin(u * 8)], { nx: 14, ny: 7, loose: (u, v) => u * 2 }); });
    // front kerb furniture stays low: nothing may hide a hull in the last row
    for (let x = 0; x <= W; x += 1) { const z = H + .42; if (x % 6 === 0) { block[0].box(.62, .36, .62, M(x, .28, z), vary(block[1]), .06); if (x % 12 === 0) { key === 'trench' ? cluster(x, .46, z, 5, .17) : lamp(x, .46, z, .16); } else PROP[key === 'rime' ? 'jerrycan' : key === 'tide' ? 'glassfloat' : key === 'dune' ? 'jar' : 'skull'](G, M(x, .46, z)); if (x === 12) spots.push({ x, y: 1.5, z: H - .2, color: th.flame, k: 9, d: 7, w: .8 }); }
      else if (key === 'trench') { bag(G, M(x - .24, .33, z, 0, (r() - .5) * .2, 0), undefined, .5, .4); bag(G, M(x + .26, .33, z + .05, 0, (r() - .5) * .2, 0), undefined, .5, .4); } else if (key === 'rime') soft.box(1.04, .1, .74, M(x, .28, z + .04, 0, (r() - .5) * .04, 0), vary(c.dress, .05), .05); else if (key === 'tide') { det.box(1.0, .07, .3, M(x, .28, z - .2), vary(col(0x7a705a), .2), .01, x + 1); det.box(1.0, .07, .3, M(x, .28, z + .16), vary(col(0x6f6652), .2), .01, x + 2); } else if (key === 'dune') kerb(G, x, z); else spike(x, .26, z, .3, 1); }
    yield; const FRONT = { trench: ['wire', 'grave', 'wire', 'planks', 'wheel'], rime: ['birch', 'grave', 'sled', 'birch'], tide: ['buoy', 'barrel', 'planks', 'buoy'], dune: ['stump', 'rug', 'jar', 'carpet', 'stump', 'rib'], pyre: ['ingots', 'plate', 'chain', 'barrel', 'ingots'] }[key]; for (let i = 0; i < 16; i++) { const x = -3 + i * 2 + r(), z = H + 2.2 + r() * 5; PROP[FRONT[floor(r() * FRONT.length)]](G, M(x, key === 'tide' ? -.85 : key === 'pyre' ? -.7 : -.45, z, 0, r() * 6.3, 0, 1.5 + r() * .6)); }
    if (key === 'tide') for (let i = 0; i < 14; i++) rod(det, null, [-2 + i * 2.1, -1.6, H + 1.3], [-2 + i * 2.1 + r() * .1, .1 + r() * .2, H + 1.2], .12, vary(c.wood), 7);
    yield; yield* BORDER[key]() || []; yield; all.forEach((g, i) => { g.tint = keep[i]; });
  }

  /* ---- post ---- */
  let post = null;
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  function makePost() {
    const vs = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', o = { depthTest: false, depthWrite: false };
    const rt = s => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: s, depthBuffer: !!s }), main = rt(4), mip = [rt(0), rt(0), rt(0), rt(0), rt(0)]; for (const m of mip) m.depthBuffer = false;
    const tap = 'vec3 t(vec2 o){ return min(texture2D(tex,vUv+o*px).rgb,vec3(24.)); }';
    const down = new THREE.ShaderMaterial({ ...o, uniforms: { tex: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, vertexShader: vs, fragmentShader: `uniform sampler2D tex; uniform vec2 px; uniform float th; varying vec2 vUv; ${tap} void main(){ vec3 c=t(vec2(0.))*.5+(t(vec2(1.,1.))+t(vec2(-1.,1.))+t(vec2(1.,-1.))+t(vec2(-1.,-1.)))*.125; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th*.6,th*1.6,l); } gl_FragColor=vec4(c,1.); }` });
    const up = new THREE.ShaderMaterial({ ...o, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { tex: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `uniform sampler2D tex; uniform vec2 px; varying vec2 vUv; ${tap} void main(){ vec3 c=(t(vec2(1.,0.))+t(vec2(-1.,0.))+t(vec2(0.,1.))+t(vec2(0.,-1.)))*.1667+(t(vec2(1.))+t(vec2(-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.)))*.0833; gl_FragColor=vec4(c*.8,1.); }` });
    const fin = new THREE.ShaderMaterial({ ...o, uniforms: { tex: { value: null }, blo: { value: null }, uLift: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uMood: { value: 0 }, uHaze: { value: 0 }, uFog: { value: col(0) }, uT: uni.uT, uAsp: { value: 1 } }, vertexShader: vs,
      fragmentShader: `uniform sampler2D tex,blo; uniform vec3 uLift,uTint,uFog; uniform float uSat,uMood,uT,uAsp,uHaze; varying vec2 vUv; void main(){ vec2 hz=vUv+uHaze*vec2(sin(vUv.y*74.-uT*2.6+sin(vUv.x*19.)*2.),cos(vUv.x*51.+vUv.y*33.-uT*3.1))*.00055; vec3 c=texture2D(tex,hz).rgb+texture2D(blo,vUv).rgb*.2; { float far=smoothstep(.15,1.05,vUv.y), s=vUv.x*3.1+vUv.y*1.7, d=.5+.5*sin(s*2.3+uT*.05+sin(vUv.y*5.-uT*.07+s)*1.1); c=mix(c,uFog,far*(.012+.05*d*d)); } c*=uTint; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat*(1.-.75*max(uMood,0.))),0.); vec2 q=(vUv-.5)*vec2(min(uAsp,1.6),1.); float v=1.-smoothstep(.42,1.12,length(q))*.66; c*=v*(1.-.35*max(uMood,0.)); c+=vec3(.05,.025,.0)*max(-uMood,0.); c+=uLift*.35;
        gl_FragColor=vec4(c,1.); ${OUT} float gg=fract(sin(dot(gl_FragCoord.xy+fract(floor(uT*18.)*.37)*61.,vec2(12.9898,78.233)))*43758.5453)-.5; float gl=dot(gl_FragColor.rgb,vec3(.3,.6,.1)); gl_FragColor.rgb+=gg*mix(.05,.022,gl); }` });
    const mesh = new THREE.Mesh(tri, fin), s = new THREE.Scene(), cam = new THREE.Camera(); mesh.frustumCulled = false; s.add(mesh);
    const pass = (m, src, w, h, dst, clear) => { mesh.material = m; m.uniforms.tex.value = src; if (m.uniforms.px) m.uniforms.px.value.set(1 / w, 1 / h); renderer.setRenderTarget(dst); renderer.autoClear = clear; renderer.render(s, cam); };
    return { main, fin, resize(w, h) { const n = renderer.getPixelRatio() > 1.3 ? 2 : 4; if (main.samples !== n) { main.samples = n; main.dispose(); } main.setSize(w, h); for (const m of mip) { w = max(2, w >> 1); h = max(2, h >> 1); m.setSize(w, h); } fin.uniforms.uAsp.value = main.width / main.height; },
      run() { const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; down.uniforms.th.value = 1.05; pass(down, main.texture, main.width, main.height, mip[0], true); down.uniforms.th.value = 0; for (let i = 1; i < mip.length; i++) pass(down, mip[i - 1].texture, mip[i - 1].width, mip[i - 1].height, mip[i], true);
        for (let i = mip.length - 1; i > 0; i--) pass(up, mip[i].texture, mip[i].width, mip[i].height, mip[i - 1], false); fin.uniforms.blo.value = mip[0].texture; pass(fin, main.texture, 1, 1, null, true); renderer.autoClear = true; renderer.shadowMap.autoUpdate = sh; },
      compile() { for (const m of [down, up, fin]) { mesh.material = m; renderer.setRenderTarget(m === fin ? null : mip[0]); renderer.compile(s, cam); } },
      dispose() { main.dispose(); for (const m of mip) m.dispose(); down.dispose(); up.dispose(); fin.dispose(); } };
  }

  /* ---- camera ---- */
  const view = { pos: new THREE.Vector3(), target: new THREE.Vector3(), off: 0, shift: 0, offX: 0 }, _v = new THREE.Vector3(), _w = new THREE.Vector3(), dir = new THREE.Vector3(); let cw = 0, ch = 0, bufW = 0, bufH = 0, rect = { left: 0, top: 0, width: 1, height: 1 };
  const corners = []; for (const x of [-.32, W + .32]) for (const [y, z] of [[1.12, -.42], [.26, H + .34]]) corners.push([x, y, z]);
  function place(dist, tilt) { dir.set(0, sin(tilt), cos(tilt)); view.target.set(W / 2, 0, H / 2); camera.position.copy(view.target).addScaledVector(dir, dist); camera.lookAt(view.target); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); }
  function frameCamera() {
    const asp = cw / ch, tilt = mix(1.05, 1.22, sstep(1.25, .6, asp)); camera.aspect = asp; camera.fov = asp < 1 ? 30 : 24; const mt = .995, mb = .995, mx = .995; let lo = 10, hi = 130, y0, y1;
    const test = d => { place(d, tilt); let ax = 0; y0 = 9; y1 = -9; for (const c of corners) { _v.set(c[0], c[1], c[2]).project(camera); ax = max(ax, abs(_v.x)); y0 = min(y0, _v.y); y1 = max(y1, _v.y); } return ax <= mx && (y1 - y0) / 2 <= (mt + mb) / 2; };
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; test(m) ? hi = m : lo = m; } test(hi); view.pos.copy(camera.position); view.dist = hi; const portrait = sstep(1.1, .7, asp); view.shift = (y0 + y1) / 2 - portrait * .16; camera.far = hi + 45; project0();
  }
  /* The wheel: from the whole arena (1) down to a quarter of it (ZOOM: half as wide, half as high) with the player's own hull in the middle. */
  const zoom = { to: 1, z: 1, lens: 0, x: W / 2, y: H / 2, home: new THREE.Vector3() }, held = z => sstep(1, 1.3, z); // held: how far the hull has taken the middle over from the arena
  function project0(z = 1) { zoom.lens = z; camera.near = max(z > 1 ? 1.5 : 4, view.dist / z - 26); camera.updateProjectionMatrix(); camera.projectionMatrix.elements[9] += view.shift * (1 - held(z)); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
  /** Where the camera stands for this frame, once zoomed in. me: our hull as the rules have it; it is drawn elsewhere while the crew is on its way. */
  function zoomCamera(me, dt) {
    const on = me && me.alive, want = on ? zoom.to : 1; zoom.z += (want - zoom.z) * (1 - Math.exp(-dt * 12)); if (abs(zoom.z - want) < .002) zoom.z = want; const z = zoom.z, k = held(z);
    if (zoom.lens !== z) project0(z); if (on) { const p = tanks.get(me.id)?.m.root.position; zoom.x = p ? p.x : me.x; zoom.y = p ? p.z : me.y; }
    if (z === 1) { zoom.home.copy(view.pos); return; }
    _v.copy(view.pos).sub(view.target).divideScalar(z); zoom.home.set(mix(view.target.x, on ? me.x : zoom.x, k), 0, mix(view.target.z, on ? me.y : zoom.y, k)).add(_v); // _w: the middle of the picture without zoom
    _w.set(mix(_w.x, zoom.x, k), 0, mix(_w.z, zoom.y, k)); camera.position.copy(_w).add(_v); camera.lookAt(_w);
  }
  function resize() {
    rect = canvas.getBoundingClientRect(); const w = max(1, Math.round(rect.width || innerWidth)), h = max(1, Math.round(rect.height || innerHeight)), dpr = globalThis.devicePixelRatio || 1; cw = w; ch = h;
    let pr = quality === 'low' ? min(dpr, 1.6) : min(dpr, 2); pr = min(pr, Math.sqrt((quality === 'low' ? .9e6 : 2.1e6) / (w * h))) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); bufW = canvas.width; bufH = canvas.height; if (post) post.resize(bufW, bufH); frameCamera();
  }

  function applyQuality() {
    const low = quality === 'low', sz = low ? 1024 : 1536; // the filter is as wide as its texels: this size gives the soft edge of a veiled moon
     if (moon.shadow.mapSize.x !== sz) { moon.shadow.mapSize.set(sz, sz); freeShadows(); }
    still.stale = true; still.only = low; renderer.shadowMap.autoUpdate = !low; renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; if (low && post) { post.dispose(); post = null; } if (!low && !post) post = makePost();
  }
  /** Same light on open ground as th.sun and th.moonK gave it, but more of it from the key and less from the sky: the shade is deeper, the floor is not darker. */
  function light() {
    const L = q => q.x * .21 + q.y * .72 + q.z * .07, q = KEYS[themeKey] || KEYS.trench, c = probe.sh.coefficients, o = _v.set(th.sun[0] - 10, th.sun[1], th.sun[2] - 8).normalize().y, m = L(_w.setFromColor(moon.color)); aimMoon(q.at); MOON_AT.set(...q.at).normalize(); sky(th); const n = MOON_AT.y, F = L(_w.setFromColor(fill.color)); // .476: how much of the fill used to reach the floor, .256: now that it stands lower
    const was = th.moonK * m * o + PI * (L(c[4]) + L(c[7]) * (.22 + .78 * o)) + th.fillK * F * .476; for (let i = 4; i < 7; i++) c[i].multiplyScalar(q.dome); c[7].multiplyScalar(q.haze); moon.intensity = (was * (q.gain || 1.08) - fill.intensity * F * .256 - PI * (L(c[4]) + L(c[7]) * (.22 + .78 * n))) / (m * n);
  }
  function applyTheme() {
    still.stale = true; scene.background = col(th.fog); moon.color.set(th.moon); fill.color.set(th.fill); fill.intensity = th.fillK * 1.15; light(); wear.uRust.value.set(th.rustC); wear.uWear.value = th.grime; wear.uDamp.value = { trench: 1, rime: .5, tide: 1.3 }[themeKey] || 0; dirtOf(th.mud, themeKey === 'rime' || themeKey === 'dune' ? .5 : .85);
    if (post) { const u = post.fin.uniforms; u.uLift.value.set(...th.lift); u.uTint.value.set(...th.tint); u.uSat.value = th.sat; u.uHaze.value = th.haze || 0; u.uFog.value.set(th.mist).lerp(moon.color, .25); }
  }

  /* ---- entities ---- */
  // Hulls are drawn a little over their collision circle (0.42): at 1.15 the sides (0.40) stay inside it and only nose and barrel lead.
  const scaleOf = k => FOES[k]?.boss ? 1.06 : 1.15;
  const dropTank = (id, e) => { scene.remove(e.m.root); if (e.gear) e.gear.dispose(); e.m.dispose && e.m.dispose(); tanks.delete(id); };
  // A death takes over from the live model in place: hull yaw, turret yaw and all. It stays on as the wreck.
  const openFloor = (x, y) => { const c = tiles && tiles[floor(y) * W + floor(x)]; return c !== undefined && !'#HWxoDC'.includes(c); };
  function die(t, a, ta, mood, scene) { wrecks.crew.setup(openFloor, quality === 'low', tileAt); wrecks.crew.onCrush = ranOver; wrecks.crew.onShred = shot; let away = null, bd = 1e9; for (const [id, q] of tanks) { const p = q.m.root.position, d = hypot(p.x - t.x, p.z - t.y); if (!q.dead && (id[0] === 'p') !== (t.k === 'p') && d < bd) { bd = d; away = { x: p.x, y: p.z }; } }
    wrecks.stage(m => corpse(t, a, ta, m, scene, away), mood); }
  const tileAt = (x, y) => tiles ? tiles[floor(y) * W + floor(x)] || '#' : '#';
  const ranOver = (id, x, y) => { const e = tanks.get(id); if (e) e.wet = 1; R.onSound?.({ e: 'squash', x, y }); }; // the treads print it for the next few cells
  const shot = (x, y) => R.onSound?.({ e: 'splat', x, y });
  const cookOff = (e, x, y) => R.onSound?.({ e, x, y });
  function corpse(t, a, ta, mood, scene, away) {
    const o = { crew: wrecks.crew, mood, scene, away, sound: cookOff,  cls: t.cls | 0, faction: themeKey, livery: t.slot >= 0 ? t.slot : 0, seed: (t.x * 7.31 + t.y * 3.17 + wrecks.list.length * 1.7) % 97, ta: ta - a, fx, open: openFloor, low: quality === 'low' };
    const d = Models.makeDeath(t.k, o), root = d ? d.root : Models.makeWreck(t.k, o); root.position.set(t.x, 0, t.y); root.rotation.y = -a; root.scale.setScalar(scaleOf(t.k)); return [root, d, themeKey];
  }
  function clearEntities(crew) { for (const [id, e] of tanks) if (!crew || id[0] !== 'p' || e.dead) dropTank(id, e); for (const m of [shells, mines]) { for (const e of m.values()) { scene.remove(e.m.root); e.m.dispose && e.m.dispose(); } m.clear(); } wrecks.clear(); putOut(); }
  function removeCrate(i) { const c = arena && arena.crates.get(i); if (!c) return; arena.crates.delete(i); unhint(arena, i); c[0].setMatrixAt(c[1], ZERO); c[0].instanceMatrix.needsUpdate = still.stale = true; const x = i % W + .5, y = floor(i / W) + .5; if (alight.delete(i)) fx.ashFall(x, y); else fx.crateBreak(x, y); }
  /* crates on fire: cell -> { t, seconds; how it looked before }. The sim says when one catches and when it falls; between the two it chars and sinks here. */
  const alight = new Map(), CHAR = col(0x0b0908), BURNS = 1.2, _c = new THREE.Color(), _m = new THREE.Matrix4();
  function light1(i) { const c = arena && arena.crates.get(i); if (!c || alight.has(i)) return; const b = { t: 0, c, col: new THREE.Color(), mat: new THREE.Matrix4() }; c[0].getColorAt(c[1], b.col); c[0].getMatrixAt(c[1], b.mat); alight.set(i, b); }
  function putOut() { for (const [i, b] of alight) { const [im, k] = b.c; im.setColorAt(k, b.col); im.setMatrixAt(k, b.mat); im.instanceColor.needsUpdate = im.instanceMatrix.needsUpdate = true; } alight.clear(); } // the room is left while it burns: its meshes are kept
  function burnCrates(dt) { for (const [i, b] of alight) { b.t += dt; if (b.t > BURNS + 2) { alight.delete(i); continue; } const [im, k] = b.c, f = min(1, b.t / BURNS);
      im.setColorAt(k, _c.copy(b.col).lerp(CHAR, min(.96, f * 1.5))); im.instanceColor.needsUpdate = true;
      if (f > .5) { _m.copy(b.mat); const s = 1 - .5 * (f - .5), e = _m.elements; e[1] *= s; e[5] *= s; e[9] *= s; im.setMatrixAt(k, _m); im.instanceMatrix.needsUpdate = true; }
      fx.crateFire(i % W + .5, floor(i / W) + .5, f, dt); } }
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0); ZERO.setPosition(0, -5, 0);
  /** Where a hull meets the ground. Without shadows of its own it gets a second patch, thrown the way the walls throw theirs. */
  const shade = (x, y, r, k) => { fx.glyph(fx.G_DOT, x + cast.x * .1, .02, y + cast.z * .1, r * 1.6, NONE, 0, .5, .5 * k); if (still.only) fx.glyph(fx.G_DOT, x + cast.x * .32, .019, y + cast.z * .32, r * 1.45, NONE, 0, .5, .42 * k); };
  const AIR = { stops: (x, y) => stopsFire(x, y), shells: null }; // what the flock of a tank must know of the room (js/drones.js)
  let stamp = 0; const white = col(0xffffff), dim = col(0x8890a8);

  function syncTanks(v, dt) { let ns = 0;
    for (const t of v.tanks) { let e = tanks.get(t.id);
      if (e && e.dead) { if (t.alive && time - e.dead < 1) { e.seen = stamp; continue; } dropTank(t.id, e); e = null; } // a late snapshot may still show it standing
      if (!t.alive) { if (e) { die(t, t.a, t.ta); dropTank(t.id, e); } continue; }
      if (e && (e.k !== t.k || e.cls !== (t.cls | 0))) { dropTank(t.id, e); e = null; }
      if (!e) { const m = Models.makeTank(t.k, { livery: t.slot >= 0 ? LIVERY[t.slot] : null, cls: t.cls | 0, faction: themeKey }); e = { m, k: t.k, cls: t.cls | 0, plate: t.plate ?? 3, armor: t.armor || 0, idle: 0, seed: (t.x * 3.7 + t.y * 1.3) % 7, lx: t.x, ly: t.y, seen: 0, dead: false, puff: 0 }; m.root.scale.setScalar(scaleOf(t.k)); tanks.set(t.id, e); scene.add(m.root); if (t.k === 'p') e.gear = createGear(m, 'p'); }
      e.seen = stamp; const R = e.m.root, cl = t.cloak || 0, mine = t.slot >= 0 && t.slot === v.mySlot; R.position.set(t.x, 0, t.y); R.rotation.y = -t.a; e.m.turret.rotation.y = -(t.ta - t.a); e.m.update(t, dt, time); if (e.gear) { e.gear.sync(t); AIR.shells = v.shells; AIR.t = v.t; e.gear.update(t, dt, time, AIR); e.gear.shine(fx, mine, time); }
      const pl = t.plate ?? 3, ar = t.armor || 0; if (pl < e.plate || ar < e.armor) { const px = t.x + cos(t.a) * t.r, py = t.y + sin(t.a) * t.r, off = pl < e.plate ? !pl : !ar; fx.plate(px, py, t.a, off); } e.plate = pl; e.armor = ar; // iron knocked off
      if ((e.idle += dt) > .42 && cl < .5 && t.k !== 'a' && t.k !== 'g') { e.idle = -.2 * ((stamp * 7 + t.r * 90) % 3) / 3; fx.chimney(t.x - cos(t.a) * t.r * .8, t.y - sin(t.a) * t.r * .8, fx.C.ember); }
      const dx = t.x - e.lx, dy = t.y - e.ly, d = hypot(dx, dy); if (d > 1.5) { e.lx = t.x; e.ly = t.y; } else if (d > .13) { fx.decals.tread(e.lx + dx * .5, e.ly + dy * .5, t.a, t.r, cl); fx.wade(e, e.lx + dx * .5, e.ly + dy * .5, t.a, t.r); e.lx = t.x; e.ly = t.y; if (++e.puff % (t.k === 'p' ? 3 : 2) === 0) fx.dustAt(t.x - cos(t.a) * t.r, t.y - sin(t.a) * t.r); if (cl < .5 && e.puff % 4 === 0) fx.chimney(t.x - cos(t.a) * t.r * .7, t.y - sin(t.a) * t.r * .7, fx.C.ember); }
      const c = t.k === 'p' ? RINGS[t.slot] || RINGS[0] : glowOf(t.k, t.slot), vis = 1 - cl;
      // Your own hull stands in its lantern pool inside a chalk ring; friends get the ring alone. Foes get no colour at all: shape, paint and army tell them apart.
      if (t.k === 'p') { const s = max(1, t.r / .42); if (mine) { shade(t.x, t.y, t.r, 1); fx.glyph(fx.G_POOL, t.x, .02, t.y, 1.35 * s, LANTERN, .2); fx.glyph(fx.G_OWN, t.x, .025, t.y, .88 * s, c, .8 + .08 * sin(time * 3), t.slot, .5); fx.xray(fx.G_RING, t.x, .4, t.y, .5, c, .5); } else { shade(t.x, t.y, t.r, 1); fx.glyph(fx.G_RING, t.x, .025, t.y, .78 * s, c, .6, t.slot, .4); fx.xray(fx.G_RING, t.x, .4, t.y, .46, c, .32); } }
      else if (vis > .05) { // nothing coloured: a soft shadow, worn ground, and under the great ones the seal
        fx.glyph(fx.G_POOL, t.x, .018, t.y, t.r * 3, NONE, 0, .5, .55 * vis); shade(t.x, t.y, t.r, vis);
        if (t.st) fx.glyph(fx.G_POOL, t.x + cos(t.ta) * t.r * 1.7, .03, t.y + sin(t.ta) * t.r * 1.7, t.r * 1.5, c, (.42 + .3 * sin(time * 24)) * vis), fx.lights.hold(t.id, t.x + cos(t.ta) * t.r * 1.5, .8, t.y + sin(t.ta) * t.r * 1.5, c, FOES[t.k]?.boss ? 16 : 7, 4.5); // about to fire
        if (ns < SEALS && (FOES[t.k]?.boss || t.k === 'i' || t.k === 'g')) seal.setMatrixAt(ns++, M(t.x, .012, t.y, 0, e.seed + time * (FOES[t.k].boss ? .07 : -.05), 0, t.r * (FOES[t.k].boss ? 2.5 : 2.7) * min(1, vis * 1.2))); }
      if (mine) { state.me = true; fx.lights.lantern(t.x, t.y, LANTERN, 4); }
    }
    for (const [id, e] of tanks) if (e.seen !== stamp) dropTank(id, e);
    if (ns || seal.count) { seal.count = ns; seal.instanceMatrix.needsUpdate = true; } seal.visible = ns > 0;
  }
  const RINGS = LIVERY.map(l => col(l.main).lerp(col(l.glow), .3).multiplyScalar(1.5));
  const LANTERN = col(0xffc98a), NONE = col(0);
  // ---- shells, mines, burning ground, aim (looks in js/shots.js)
  const stopsFire = (x, y) => { const c = x >= 0 && y >= 0 && x < W && y < H && tiles ? tiles[floor(y) * W + floor(x)] : '#'; return c === '#' || c === 'H' || c === 'W' || c === 'x' || c === 'D' || c === 'C'; };
  const broken = []; let hand = null; // broken: where a Splitbell or a pane has just burst; hand: this player's tank
  const smash = (s) => { for (const q of broken) if (time - q.t < .3 && hypot(q.x - s.x, q.y - s.y) < 1.1) return true; return false; };
  const dropSmall = (map, id, e) => { scene.remove(e.m.root); e.m.dispose && e.m.dispose(); map.delete(id); };
  /* What flies, burns or saws meets the little figures on its way (js/crew.js). Each client works it out from what it draws; nothing here can touch a shell. */
  const SHOT_W = .13, SAW_W = .16, SAW = PASSIVES.findIndex(q => q.key === 'spindle'), saws = new Map(), lick = (x, y, a, len) => wrecks.crew.scorch(x, y, a, len);
  /** The way of a shell since the last frame, or its last step when it has just been fired, set right by the host or gone out. */
  function flown(e, x, y, vx, vy, dt) { const l = hypot(x - e.px, y - e.py), sp = hypot(vx, vy), far = !(l <= sp * dt * 3 + .6), b = min(dt, .05); wrecks.crew.sweep(far ? x - vx * b : e.px, far ? y - vy * b : e.py, x, y, SHOT_W, Math.atan2(vy, vx)); }
  function sawing(v) { for (const t of v.tanks) { const j = t.alive && t.p ? t.p.indexOf(SAW) : -1; if (j < 0 || (t.pas?.[j] ?? 1) < 1) { saws.delete(t.id); continue; } const a = v.t * SPINDLE.v + max(0, t.slot) * PI / 2, x = t.x + cos(a) * SPINDLE.r, y = t.y + sin(a) * SPINDLE.r; let q = saws.get(t.id); if (!q) saws.set(t.id, q = { x, y }); if (hypot(x - q.x, y - q.y) > 1.2) { q.x = x; q.y = y; } wrecks.crew.sweep(q.x, q.y, x, y, SAW_W, a + PI / 2); q.x = x; q.y = y; } }
  function syncSmall(v, dt) {
    const out = wrecks.crew.alive > 0; hand = null; for (const t of v.tanks) if (t.alive && t.slot >= 0 && t.slot === v.mySlot) hand = t;
    fx.setUnder(th.under || 0); fx.track(v.tanks, dt, stopsFire); if (v.embers) fx.coals(v.embers, dt);
    for (const s of v.shells) { let e = shells.get(s.id); if (e && (e.k !== s.k || e.owner !== s.owner)) { dropSmall(shells, s.id, e); e = null; } // turned round and changed sides
      if (!e) { const w = s.k === 'p' ? s.w | 0 : 0, slot = s.k === 'p' ? slotOf(v, s.owner) : -1, piece = (w === 9 || w === 16) && smash(s); e = { m: Models.makeShell(s.k === 'p' ? 'p' + slot : s.k, w, piece), k: s.k, owner: s.owner, w, piece, seen: 0, tr: 0, seed: s.id * .377 % 1, c: glowOf(s.k, slot), fast: (FOES[s.k]?.shellSpeed || 0) >= 9 }; e.m.root.scale.setScalar(s.big || s.burst && w !== 4 && w < 17 ? 1.7 : 1.25); shells.set(s.id, e); scene.add(e.m.root); }
      e.seen = stamp; const R = e.m.root, step = .022, sp = hypot(s.vx, s.vy); R.position.set(s.x, .45, s.y); R.rotation.y = -Math.atan2(s.vy, s.vx); e.m.update && e.m.update(s, dt); fx.shell(s, e); if (out) flown(e, s.x, s.y, s.vx, s.vy, dt); e.px = s.x; e.py = s.y; e.vx = s.vx; e.vy = s.vy;
      e.tr = min(e.tr + dt, .2); while (e.tr > step) { e.tr -= step; fx.trail(s.x - s.vx * e.tr, s.y - s.vy * e.tr, s.vx, s.vy, e.c, e.fast, e.w, s.k !== 'p', sp * step); } }
    for (const [id, e] of shells) if (e.seen !== stamp) { if (out && e.vx !== undefined) { const b = min(dt, .05), x = e.px + e.vx * b, y = e.py + e.vy * b; if (!stopsFire(x, y)) flown(e, x, y, e.vx, e.vy, b); } dropSmall(shells, id, e); }
    if (out && dt > 0) { fx.burning(lick); sawing(v); } else if (saws.size) saws.clear();
    for (const m of v.mines) { let e = mines.get(m.id); if (!e) { e = { m: Models.makeMine(!!m.small), small: !!m.small, seen: 0 }; mines.set(m.id, e); scene.add(e.m.root); } e.seen = stamp; e.m.root.position.set(m.x, 0, m.y); e.m.update(m, dt, time);
      if (e.small) { fx.glyph(fx.G_TAR, m.x, .022, m.y, .42, white, .3, m.id % 9, .8); fx.glyph(fx.G_POOL, m.x, .2, m.y, .12, fx.C.ember, .8 + .5 * sin(time * 13 + m.id)); continue; } // tar: no red, it spares the crew
      const b = m.hot ? .6 + .5 * sin(time * 30) : m.armed ? .32 + .16 * sin(time * 5) : .15; fx.glyph(fx.G_POOL, m.x, .022, m.y, m.hot ? 1.1 : .62, fx.C.red, b); }
    for (const [id, e] of mines) if (e.seen !== stamp) dropSmall(mines, id, e);
    if (hand && !(hand.under > .5)) { const st = statsOf(hand); if (st.lob && v.aimAt) fx.aimBomb(hand, v.aimAt.x, v.aimAt.y, st.lob * .45, !(hand.cd > 0) && !(hand.stun > 0)); else if (st.flame && v.aimLine) fx.aimFire(hand, st.flame, st.arc, !(hand.stun > 0)); }
  }
  /** What had burst, for the look of the blast: a Censer's pot or a small tar charge. The snapshot may already be without it, the scene is not yet. */
  function burstOf(x, y) { for (const e of shells.values()) if (e.w === 4 && hypot(e.m.root.position.x - x, e.m.root.position.z - y) < .9) return 'pot'; for (const e of mines.values()) if (e.small && hypot(e.m.root.position.x - x, e.m.root.position.z - y) < .3) return 'tar'; return undefined; }
  function smashAt(ev) { broken.push({ x: ev.x, y: ev.y, t: time }); if (broken.length > 6) broken.shift(); for (const [id, e] of shells) if ((e.w === 9 || e.w === 16) && !e.piece && hypot(e.m.root.position.x - ev.x, e.m.root.position.z - ev.y) < .7) dropSmall(shells, id, e); }
  const ownerOf = ev => { let b = 0, d = .9; for (const e of shells.values()) { const q = hypot(e.m.root.position.x - ev.x, e.m.root.position.z - ev.y); if (e.k === 'p' && q < d) { d = q; b = +String(e.owner).slice(1) || 0; } } return b; }; // whose shell has just bounced here
  const slotOf = (v, id) => { for (const t of v.tanks) if (t.id === id) return t.slot; return 0; };
  function aimDots(line, c) { if (hand && (hand.w === 7 || hand.w === 8)) return; const step = .34; let off = time * .5 % step, run = 0; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], L = hypot(b.x - a.x, b.y - a.y); while (off < L) { const f = off / L, k = .75 / (1 + (run + off) * .16); if (run + off > .55) fx.glyph(fx.G_DOT, a.x + (b.x - a.x) * f, .45, a.y + (b.y - a.y) * f, .05, c, k); off += step; } off -= L; run += L; } const e = line[line.length - 1]; if (e) fx.glyph(fx.G_RING, e.x, .45, e.y, .17, c, .5); }

  /* Adaptive resolution. Steps down when a 45-frame window averages under ~48 fps. A vsynced loop hides spare time, so stepping up is a trial: after a
     calm spell try one step; if that window is slow, step back and wait twice as long before the next trial. When the lowest step gains nothing the
     limit is not the pixels (30 Hz display, battery saver, busy CPU): return to full size and leave it alone, without the shadows of moving things. The last two steps go without them too. */
  const LADDER = [1, .87, .76, .66, .58], perf = { t: 0, n: 0, last: 0, step: 0, calm: 0, wait: 8, trial: false, first: 0, lock: 0, flat: false };
  const plain = () => quality === 'low' || perf.step > 2 || perf.flat; // no moving shadows
  function perfReset() { perf.t = perf.n = perf.last = perf.calm = 0; perf.trial = false; }
  function setStep(k) { perf.step = k; scale = LADDER[k]; resize(); perf.t = perf.n = 0; perf.last = 0; }
  function adapt() {
    if (!R.adaptive) return; const n = performance.now(), d = n - perf.last, first = !perf.last; perf.last = n; if (first || d > 200) return;
    perf.t += d; if (++perf.n < 45) return; const avg = perf.t / perf.n, span = perf.t / 1000; perf.t = perf.n = 0;
    if (n < perf.lock) return;
    if (avg > 21) { perf.calm = 0;
      if (perf.trial) { perf.trial = false; perf.wait = min(240, perf.wait * 2); return setStep(perf.step + 1); }
      if (!perf.step) perf.first = avg;
      if (perf.step < LADDER.length - 1) return setStep(perf.step + 1);
      if (perf.first && avg > perf.first * .9) { perf.lock = n + 600000; perf.first = 0; perf.flat = true; setStep(0); }
      return; }
    if (perf.trial) { perf.trial = false; perf.wait = max(8, perf.wait / 2); } // the larger size held
    if (avg > 18.2 || !perf.step) { perf.calm = 0; return; }
    if ((perf.calm += span) >= perf.wait) { perf.calm = 0; perf.trial = true; setStep(perf.step - 1); }
  }

  /* Loading: bake, build and compile in slices while the card is up. R.frame draws nothing until every program has linked, so no fight ever waits on a shader. */
  let job = null, shown = false; const roomThings = () => things ||= createPickups(scene);
  function* loadSteps(maps) { // maps: the floor kept from the last try at this same mission
    const sheet = yield* bakeBanners(themeKey); sealFor(themeKey); yield;
    if (!maps) maps = yield* bakeFloor(tiles, th, quality === 'low' ? 44 : 72, 500 + (mission.id || 1) * 17, aniso, sheet);
    yield; arena = yield* build(maps, sheet); yield;
    const kinds = new Set('ph'), all = mission.map ? mission.map.join('') : ''; for (const c of all) if (foeOf(c)) kinds.add(foeOf(c)); if (/[Iz]/.test(all)) kinds.add('j');
    yield* warmUp(kinds);
  }
  function* warmUp(kinds) {
    const warm = new THREE.Group(), things = []; let bit = null; if (inRooms || loot.size) warm.add(roomThings().warm()); if (inRooms) { { const q = new THREE.Mesh(kit.pan.pic.geometry, kit.pan.pic.material); warm.add(q); } bit = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['edge', 1]]) bit.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(k * 3), k)); for (const m of [...Object.values(mats), liquid, mist]) { const o = new THREE.Mesh(bit, m); o.receiveShadow = m !== mats.glow; warm.add(o); } const c = new THREE.InstancedMesh(bit, mats.detail, 1); c.setColorAt(0, col(0xffffff)); c.receiveShadow = true; warm.add(c); things.push(c); } // what later rooms may hold and this one does not
    try { for (const k of kinds) { things.push(Models.makeTank(k, { livery: 0 })); yield; } things.push(Models.makeShell('p'), Models.makeMine()); for (const o of things) if (o.root) warm.add(o.root); warm.visible = false; scene.add(warm);
    const t0 = performance.now(), linked = () => renderer.info.programs.every(p => p.isReady()); renderer.setRenderTarget(post ? post.main : null); renderer.compile(scene, camera); if (post) post.compile(); renderer.setRenderTarget(null); if (inRooms) { kit.pan.keep(camera, post?.main); for (const _ of kit.pan.send(arena.root)); }
    while (R.adaptive && !linked() && performance.now() - t0 < 2200) yield 'wait'; } finally { for (const o of things) o.dispose(); if (bit) bit.dispose(); scene.remove(warm); }
  }
  /* ---- The Long Below: one kit per descent (floor sheets, border, crates, doors), and what a room adds to it. A room costs a few milliseconds of building, done ahead when a hull nears an open door (prepare). */
  const rooms = new Map(); let things = null, warmed = ''; // at most two: where the crew is, and where it is about to go
  const kitKey = () => themeKey + quality, sigOf = (t, m = mission) => t.map(c => c === 'x' ? '.' : c === '~' || c === 'i' ? '.' : c === 'C' || c === '_' ? 'D' : c).join('') + JSON.stringify(kindsOf(m)) + m.kind;
  function forget(k) { const e = rooms.get(k); rooms.delete(k); scene.remove(e.root); for (const o of e.own) o.dispose(); }
  function dropKit() { endPan(); unprepare(); warmed = ''; for (const k of [...rooms.keys()]) forget(k); if (!kit) return; if (kit.border) { scene.remove(kit.border.root); for (const o of kit.border.own) o.dispose(); } kit.pan?.dispose(); for (const o of kit.own) o.dispose(); kit = null; }
  function* makeKit() {
    const k = kit = { key: '', own: [], crate: [] }, sheet = yield* bakeBanners(themeKey), ppc = quality === 'low' ? 44 : 72, all = c => Array(W * H).fill(c), seed = 500 + key0(themeKey); sealFor(themeKey); yield;
    const got = []; try { got.push(yield* bakeFloor(OPEN, th, ppc, seed, aniso, sheet, { loose: true }), yield* bakeFloor(all('~'), th, ppc / 2, seed + 1, aniso, sheet, { plain: true })); if (themeKey === 'rime') got.push(yield* bakeFloor(all('i'), th, ppc / 2, seed + 2, aniso, sheet, { plain: true })); } finally { if (got.length < 2) for (const t of got) for (const n in t) t[n].dispose(); }
    got.forEach((t, i) => { for (const n in t) { t[n].generateMipmaps = false; t[n].minFilter = t[n].magFilter = i ? THREE.LinearFilter : THREE.NearestFilter; } }); // the bare floor has the size of the result: read texel for texel
    k.composer = createComposer(renderer, W * ppc, H * ppc, aniso, th, ...got); k.floor = floorMaterial(k.composer.maps); k.own.push(k.composer, k.floor); yield;
    k.border = yield* build(null, sheet, 'border', OPEN); k.border.root.add(weatherMesh(k.border.own)); k.border.root.visible = false; scene.add(k.border.root); yield; { const paths = {}; for (const s of DOOR_SIDES) { paths[s] = wayOf(s); yield; } k.pan = createPan(scene, renderer, mats, quality === 'low', k.border.root, paths); k.pan.solid(k.border.root); }
    for (const v of [0, 1]) { k.crate.push(crateGeo(v, rng(v + 5))); k.own.push(k.crate[v]); yield; }
    k.doors = createDoors(scene, mats, themeKey, { ci: col(th.iron), cr: col(th.rustC), flame: th.flame, c: palette(themeKey) }); k.own.push(k.doors); yield; k.shaft = makeShaft(); k.own.push(k.shaft); k.lift = createLift(scene, mats, { ci: col(th.iron), cr: col(th.rustC), c: palette(themeKey) }); k.own.push(k.lift); k.pan.solid(k.shaft.g); k.pan.solid(k.lift.root); for (const o of k.doors.solid) k.pan.solid(o); k.sheet = sheet; k.key = kitKey(); lightUp(themeKey);
  }
  /** One side's half of the way to the next room, on its own: for the room that is left. */
  function wayOf(s) {
    const G = { r: rng(77), key: themeKey, c: palette(themeKey) }, l = [['mas', th.brick], ['slab', .5], ['det', 1], ['iron', .6], ['soft', .6], ['glow', 1]]; for (const [k, u] of l) G[k] = new Geo(u); G.mas.tint = G.iron.tint = (x, y) => mix(.32, 1, sstep(-.05, .7, y));
    pourPath(G, s, { cw: col(th.wall), ct: col(th.top), ci: col(th.iron), cr: col(th.rustC), flame: th.flame, vary: (c, a = .12) => c.clone().multiplyScalar(1 - a + G.r() * a * 2) });
    return l.filter(([k]) => G[k].i.length).map(([k]) => [G[k].build(), mats[k === 'det' ? 'detail' : k === 'mas' ? 'mason' : k]]);
  }
  /* The room ahead: built, sent to the card and its floor worked out a slice per frame, while the crew still drives up to the door. */
  let prep = null, pan = null, lastV = null; const SLICE = 3;
  function unprepare() { if (!prep) return; prep.it?.return(); prep = null; }
  function* ahead(q) {
    let e = rooms.get(q.id); if (e && (e.sig !== q.sig || tiles0(e, q.tiles))) { forget(q.id); e = null; }
    if (!e) { for (const k of [...rooms.keys()]) if (rooms.get(k) !== arena) forget(k); e = yield* build(null, kit.sheet, 'room', q.tiles, kit); e.sig = q.sig; kit.pan.solid(e.root); rooms.set(q.id, e); yield; yield* kit.pan.send(e.root); }
    yield* kit.composer.ahead(q.tiles);
  }
  const tiles0 = (e, tl) => tl.some((c, i) => c === 'x' && !e.crates.has(i) || c === 'C' && !e.walled.has(sideOf(i)));
  function pumpPrep(ms) { const end = performance.now() + ms, was = mission, had = loot; mission = prep.mission; loot = prep.loot; try { while (prep.it) { if (prep.it.next().done) prep.it = null; if (performance.now() > end) break; } } finally { mission = was; loot = had; } }
  /** The last picture of the room, without its crew: they are drawn on their way. */
  function shoot() {
    const v = { ...lastV, tanks: lastV.tanks.filter(t => !(t.slot >= 0)), mySlot: -1, aimLine: null, aimAt: null }, crew = []; stamp++;
    for (const [id, e] of tanks) if (id[0] === 'p' && !e.dead) { const p = e.m.root; e.seen = stamp; e.from = { x: p.position.x, y: p.position.z, a: -p.rotation.y, ta: -p.rotation.y - e.m.turret.rotation.y }; crew.push(p); p.visible = false; }
    syncTanks(v, 0); syncSmall(v, 0); syncRoom(v, 0); fx.update(0, time); if (zoom.lens !== 1) project0(); camera.position.copy(view.pos); camera.lookAt(view.target); camera.updateMatrixWorld();
    renderer.autoClear = true; renderer.setRenderTarget(post ? post.main : null); renderer.render(scene, camera); kit.pan.keep(camera, post?.main); for (const p of crew) p.visible = true;
  }
  const canPan = theme => !!(arena?.room && !job && shown && lastV && kit?.pan && kit.key === theme + quality && warmed === kit.key && !globalThis.document?.hidden);
  function startPan(o) { const D = kit.pan.start(o.fade ? null : o.from); pan = { t: 0, secs: o.secs, from: o.fade ? null : o.from, D, ghosts: new Map() }; if (pan.from) kit.doors.at[pan.from].dim = 1; }
  let dolly = 0; const DOLLY_S = 1.8; // an arena of the campaign: the camera settles down on it while its card is up
  function endPan() { if (!pan) return; pan = null; kit?.pan?.stop(); for (const e of tanks.values()) e.from = null; }
  /** The view while the camera is on its way: the crew where it is drawn, the door behind it open. */
  function panView(v, dt) {
    pan.t = min(1, pan.t + dt / pan.secs); kit.pan.step(pan.t); if (!pan.from) return v;
    const list = v.tanks.map(t => { const at = tanks.get(t.id)?.from; if (!(t.slot >= 0) || !t.alive || !at) return t; let q = pan.ghosts.get(t.id); if (!q) pan.ghosts.set(t.id, q = {}); return along(Object.assign(q, t), at, pan.t, pan.from, pan.secs, dt, t.slot === v.mySlot ? v.aim : null); });
    return { ...v, tanks: list, aimLine: null, aimAt: null, doors: v.doors && { ...v.doors, [pan.from]: 'open' } };
  }
  function makeShaft() { // a ring of stones, a stair that winds down into the dark, a lamp on either side
    const mas = new Geo(th.brick), det = new Geo(1), glow = new Geo(1), iron = new Geo(.6), g = new THREE.Group(), r = rng(3), ct = col(th.top), cw = col(th.wall), own = [], N = 16;
    for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; mas.box(.3, .15 + r() * .05, .42, M(cos(a) * 1.02, .06, sin(a) * 1.02, 0, -a + (r() - .5) * .1, 0), ct.clone().multiplyScalar(.8 + r() * .35), .05); }
    det.lathe([[.9, .012], [0, .013]], 28, M(0, 0, 0), col(0x020202)); for (let i = 0; i < N; i++) { const a = i / N * 2 * PI - 1.9, b = a + 2 * PI / N * .93, k = Math.pow(1 - i / N, 2) * 1.25, I = mix(.3, .5, i / N), y = .016 + i * .0005, R = mix(.88, .8, i / N), c = cw.clone().multiplyScalar(.75 * k), d = cw.clone().multiplyScalar(.12 * k), p = (q, R) => [cos(q) * R, y, sin(q) * R]; det.quad(p(a, I), p(a, R), p(b, R), p(b, I), [0, 1, 0], c); const e = b - .05; det.quad(p(e, I), p(e, R), p(b, R), p(b, I), [0, 1, 0], d); }
    for (const s of [-1, 1]) { rod(iron, null, [s * 1.12, 0, -.55], [s * 1.02, .95, -.5], .035, col(th.iron), 6); iron.box(.17, .035, .17, M(s * 1.02, .95, -.5), col(th.rustC)); glow.box(.1, .15, .1, M(s * 1.02, 1.05, -.5), col(th.flame).multiplyScalar(1.8)); iron.lathe([[.13, .16], [0, .27]], 4, M(s * 1.02, .97, -.5), col(th.rustC), true); rod(iron, null, [s * 1.02, .7, -.5], [s * .55, .03, .1], .012, col(th.rustC), 4); }
    for (const [b, m, sh] of [[mas, mats.mason, 1], [det, mats.detail, 0], [iron, mats.iron, 1], [glow, mats.glow, 0]]) { const q = b.build(), e = new THREE.Mesh(q, m); e.castShadow = !!sh; e.receiveShadow = b !== glow; e.renderOrder = -1; g.add(e); own.push(q); } g.visible = false; scene.add(g); return { g, age: 0, dispose() { scene.remove(g); for (const o of own) o.dispose(); } };
  }
  function* roomSteps() {
    if (!kit || kit.key !== kitKey()) { dropKit(); things ||= createPickups(scene); yield* makeKit(); } else if (arena && arena.root.parent) scene.remove(arena.root); arena = null; if (prep) { if (prep.it && prep.id === String(mission.roomKey)) pumpPrep(1e4); unprepare(); }
    const id = String(mission.roomKey), sig = sigOf(tiles); let e = rooms.get(id);
    if (e && (e.sig !== sig || tiles0(e, tiles))) { forget(id); e = null; }
    if (e) rooms.delete(id); else { e = yield* build(null, kit.sheet, 'room', tiles, kit); e.sig = sig; kit.pan.solid(e.root); }
    for (const k of [...rooms.keys()]) forget(k); rooms.set(id, e); // the one that is left is only a picture now
    for (const [i, c] of e.crates) if (tiles[i] !== 'x') hideCrate(e, i, c); for (const s of [...e.walled.keys()]) if (tiles[cellsOf(s)[0]] !== 'C') fell(e, s);
    yield; kit.composer.run(tiles, seedOf(mission)); yield;
    scene.add(e.root); kit.border.root.visible = true; stand(e.root, kit.border.root); arena = e; e.room = true; e.key = ''; e.dispose = () => {}; e.fresh = true; things.room(mission.kind); kit.shaft.g.visible = false; kit.shaft.age = -1; kit.lift.hide();
    fx.setTheme(th, [...e.flames, ...kit.border.flames], [...e.pools, ...kit.border.pools], pickSpots([...e.spots, ...kit.border.spots]));
    if (warmed !== kitKey()) { yield; yield* warmUp('abcdefghijklp' + (BOSS_OF[themeKey] || '')); warmed = kitKey(); }
  }
  const BOSS_OF = { trench: 'v', rime: 'w', tide: 'y', dune: 'u', pyre: 'z' };
  function hideCrate(e, i, c) { e.crates.delete(i); unhint(e, i); c[0].setMatrixAt(c[1], ZERO); c[0].instanceMatrix.needsUpdate = still.stale = true; }
  /** The cracked stretch of a side leaves the meshes; the doorway behind it was there all along. */
  function fell(e, s) { for (const [n, a, b] of e.walled.get(s) || []) { const g = e.solid.get(n); if (g) { g.index.array.fill(0, a, b); g.index.needsUpdate = still.stale = true; } } e.walled.delete(s); }
  const localTo = (s, x, y, z) => { _v.set(x, y, z).applyMatrix4(FRAME[s]); return _v; };
  function collapse(s) { if (!arena?.walled?.has(s)) return; fell(arena, s); for (const o of [-.6, .1, .7]) { const p = localTo(s, o, 0, .5), x = p.x, y = p.z; fx.debris(x, y, 12, col(th.wall), 3.4, .3); fx.debris(x, y, 5, col(th.top), 2.6, .22); fx.smoke(x, .35, y, 7, 1.5, .8, 1.7, fx.C.dust, .6, .8); } fx.shake(.35); }
  function syncRoom(v, dt) {
    const e = arena, D = kit.doors; let ds = v.doors; if (!ds) { ds = {}; for (const s of DOOR_SIDES) { const t = tiles[cellsOf(s)[0]]; ds[s] = t === 'D' ? 'shut' : t === '_' ? 'open' : t === 'C' ? 'cracked' : 'none'; } }
    for (const [s, was, is] of D.set(ds, kindsOf(mission), e.fresh)) { const [x, y] = DOOR_AT[s]; if (was === 'cracked') { collapse(s); continue; } if (is === 'open') { fx.smoke(x, .1, y, 6, 1.1, .4, 1.1, fx.C.dust, .4, .3); if (was === 'locked') { fx.debris(x, y, 16, col(0x8a8478), 3, .12); fx.sparks(x, .7, y, 16, 3, fx.C.hot); } fx.shake(.08); } else fx.smoke(x, .1, y, 5, .8, .35, .8, fx.C.dust, .4, .2); }
    D.update(dt, time, fx, true); things.sync(v.things, dt, time, fx, v.tanks);
    const S = kit.shaft; if (v.shaft) { if (!S.g.visible) { S.g.visible = true; S.age = e.fresh ? 9 : 0; if (!e.fresh) { fx.smoke(v.shaft.x, .15, v.shaft.y, 14, 2, .9, 1.8, fx.C.dust, .6, .7); fx.debris(v.shaft.x, v.shaft.y, 16, col(th.top), 3.4, .24); fx.shake(.4); } } S.age += dt; const k = min(1, S.age / .4); S.g.position.set(v.shaft.x, (k - 1) * .3, v.shaft.y); S.g.scale.setScalar(.82 * (.4 + .6 * k)); } else S.g.visible = false;
    const L = v.lift, deep = kit.lift.update(L, dt, time, fx, e.fresh); if (deep > .01) for (const q of tanks.values()) if (!q.dead && q.k === 'p' && hypot(q.m.root.position.x - L.x, q.m.root.position.z - L.y) < .95) q.m.root.position.y = -deep; // the hulls on the lid go with it
    if (mission.kind === 'shrine' && !seal.count) { seal.setMatrixAt(0, M(W / 2, .012, H / 2, 0, time * .03, 0, 3.1)); seal.count = 1; seal.instanceMatrix.needsUpdate = true; seal.visible = true; }
    e.fresh = false;
  }
  function enterRoom() { if (job) { job.it.return(); job = null; } if (arena && !arena.room) { arena.dispose(); arena = null; } const quick = !!kit && kit.key === kitKey() && warmed === kitKey() && !!arena; job = { it: roomSteps(), t0: performance.now(), last: performance.now(), quick }; if (!quick) { shown = false; canvas.style.transition = 'none'; canvas.style.opacity = 0; } }
  function begin() { if (inRooms) return enterRoom(); if (arena?.room) arena = null; if (kit) dropKit(); things?.room(''); if (job) { job.it.return(); job = null; } const old = arena, keep = old && old.key === shadeKey() ? old.maps : null; arena = null; if (old) old.dispose(!!keep); job = { it: loadSteps(keep), t0: performance.now(), last: performance.now() }; shown = false; canvas.style.transition = 'none'; canvas.style.opacity = 0; }
  function pump() { const t = performance.now(), late = t - job.t0 > 1600 || !R.adaptive, end = t + (job.quick ? 42 : max(9, min(40, (t - job.last) * .5))); job.last = t;
    for (;;) { const s = job.it.next(); if (s.done) { job = null; perfReset(); return; } if (s.value === 'wait' || !late && performance.now() > end) return; } }

  const R = {
    adaptive: true, get crew() { return wrecks.crew; }, renderer, scene, camera, info: renderer.info,
    /** opt.room: a room of The Long Below, changed in a few frames with the last picture standing meanwhile. opt.key names the room (same key = kept meshes); opt.doorKinds { n: 'boss' } marks doors by what is behind them. */
    loadMission(ms, tl, theme, opt = {}) {
      endPan(); const go = !!(opt.pan && opt.room) && canPan(THEMES[theme]?.key); if (go) shoot();
      inRooms = !!opt.room; mission = ms || { id: 1 }; if (inRooms) mission = { ...mission, roomKey: opt.key ?? mission.room ?? mission.id, doorKinds: opt.doorKinds || mission.doorKinds };
      loot = new Set(opt.loot || []); tiles = Array.from(tl || mission.map.join('')).map(c => (inRooms ? '#HxoW~iDC_' : '#HxoW~i').includes(c) ? c : '.'); th = THEMES[theme] || THEMES.trench; themeKey = th.key;
      clearEntities(go); fx.clear(); mood.v = mood.to = 0; if (!go) applyTheme(); begin(); if (go) { while (!job.it.next().done); job = null; perf.last = 0; startPan(opt.pan); } dolly = opt.dolly ? 1 : 0; return go;
    },
    setTiles(tl) { for (let i = 0; i < W * H; i++) { const a = tiles[i], b = tl[i]; if (a === b) continue; if (a === 'x') { tiles[i] = '.'; removeCrate(i); } else if ('DC_'.includes(a) && 'DC_.'.includes(b)) { tiles[i] = b; if (a === 'C') collapse(sideOf(i)); } } },
    /** A room the crew may soon drive into: built a slice per frame. Does nothing when it is there already, and never for another floor. */
    prepare(ms, tl, theme, opt = {}) {
      if (!inRooms || job || pan || !kit || kit.key !== theme + quality || warmed !== kit.key) return; const id = String(opt.key); if (prep?.id === id) return; unprepare();
      const m = { ...ms, roomKey: id, doorKinds: opt.doorKinds }; prep = { id, mission: m, loot: new Set(opt.loot || []), tiles: Array.from(tl), sig: sigOf(tl, m), it: null }; prep.it = ahead(prep);
    },
    get panning() { return !!pan; }, get prepared() { return prep && !prep.it ? prep.id : null; }, get alive() { return rooms.size + (prep?.it && !rooms.has(prep.id) ? 1 : 0); }, hull: id => tanks.get(id)?.m.root.position,
    get busy() { return !!job; }, get scale() { return scale; },
    frame(v, dt) {
      if (job) pump(); if (job || !arena) return; dt = min(dt, .1); const own = v.mySlot >= 0 && !v.attract ? v.tanks.find(t => t.slot === v.mySlot) : null; if (pan) v = panView(v, dt); else { lastV = v; if (prep?.it) pumpPrep(SLICE); } time += dt; stamp++; uni.uT.value = time; renderer.info.reset(); state.me = false; const b = canvas.clientWidth, h = canvas.clientHeight; if (b && (b !== cw || h !== ch)) resize();
      R.meId = v.mySlot >= 0 ? 'p' + v.mySlot : null; syncTanks(v, dt); syncSmall(v, dt); if (arena.room) syncRoom(v, dt); else if (things || v.things?.length) roomThings().sync(v.things, dt, time, fx, v.tanks); if (arena.hints.size) hintsLive(dt); if (!state.me) fx.lights.lantern(0, 0, null, 0); if (v.aimLine && v.aimLine.length > 1) aimDots(v.aimLine, glowOf('p', v.mySlot));
      if (!shown) { shown = true; canvas.style.transition = 'opacity .5s'; canvas.style.opacity = 1; }
      mood.v += (mood.to - mood.v) * min(1, dt * 1.4); { const q = fx.hold(dt); wrecks.update(q, v.tanks, fx); if (alight.size) burnCrates(q); fx.update(q, time); } fx.decals.render(renderer, dt);
      camera.position.copy(view.pos); if (v.attract) { const a = sin(time * .09) * .22, k = .9; _v.copy(view.pos).sub(view.target); camera.position.set(view.target.x + _v.z * sin(a) * k, view.pos.y * k + sin(time * .13) * .8, view.target.z + _v.z * cos(a) * k); } if (pan?.from) { const [ox, oy] = OUTWARD[pan.from], k = pan.D * (1 - glide(pan.t)); _w.set(ox * k, 0, oy * k); camera.position.add(_w); _w.add(view.target); camera.lookAt(_w); } else { _w.copy(view.target); if (dolly > 0) { const k = dolly * dolly * dolly * .075; camera.position.addScaledVector(dir.copy(view.pos).sub(view.target), k); dolly = max(0, dolly - dt / DOLLY_S); } camera.lookAt(view.target); } zoomCamera(own, v.attract ? 1 : dt); fx.applyShake(camera, time); camera.updateMatrixWorld();
      const only = plain(), half = perf.step > 0; if (only !== still.only) { still.only = only; still.stale = true; } renderer.shadowMap.autoUpdate = !half && !only; // half-rate shadows
      if (only) { if (still.stale) renderer.shadowMap.needsUpdate = true; still.stale = false; } else if (half) renderer.shadowMap.needsUpdate = (stamp & 1) === 1;
      if (post) { post.fin.uniforms.uMood.value = mood.v; renderer.setRenderTarget(post.main); renderer.autoClear = true; renderer.render(scene, camera); post.run(); } else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
      if (pan && pan.t >= 1) endPan(); adapt();
    },
    event(ev) {
      if (ev.e === 'door') { if (ev.i === 3 && kit) { let b = null, bd = 9; for (const s of DOOR_SIDES) { const d = hypot(DOOR_AT[s][0] - ev.x, DOOR_AT[s][1] - ev.y); if (d < bd) { bd = d; b = s; } } kit.doors.rattle(b); fx.sparks(ev.x, .7, ev.y, 6, 1.6, fx.C.hot); } return; }
      if (ev.e === 'crate') { const i = ev.i ?? floor(ev.y) * W + floor(ev.x); if (tiles && tiles[i] === 'x') { tiles[i] = '.'; removeCrate(i); } return; }
      if (ev.e === 'rattle') { const h = arena?.hints.get(ev.i); if (h) h.t = .4; fx.debris(ev.x, ev.y, 3, fx.C.wood, 1.6, .12); return; }
      if (ev.e === 'unbox') { fx.debris(ev.x, ev.y, 7, fx.C.iron, 2.8, .09); fx.debris(ev.x, ev.y, 4, fx.C.wood, 3, .5); fx.sparks(ev.x, .5, ev.y, 8, 2.4, fx.C.hot); return; }
      if (ev.e === 'kindle') { const i = ev.i ?? floor(ev.y) * W + floor(ev.x); if (tiles && tiles[i] === 'x') light1(i); return; }
      if (ev.e === 'boom') wrecks.crew.burst(ev.x, ev.y, (ev.r || BLAST_R) * .75); else if (ev.e === 'fizzle' || ev.e === 'bounce') wrecks.crew.burst(ev.x, ev.y, .38);
      if (ev.e === 'lose') { mood.to = 1; return; } if (ev.e === 'win') { mood.to = -1; wrecks.recast(ev.mood); }
      if (ev.e === 'hatch') { let b = null, bd = 1.5; for (const q of tanks.values()) { const d = q.k === 'i' ? hypot(q.m.root.position.x - ev.x, q.m.root.position.z - ev.y) : 9; if (d < bd) { bd = d; b = q; } } if (b) b.m.hatch(); }
      const e = ev.id !== undefined ? tanks.get(ev.id) : null; state.slot = ev.slot ?? (typeof ev.id === 'string' && ev.id[0] === 'p' ? +ev.id.slice(1) : 0); state.k = e ? e.k : null; const wasMe = state.me; state.me = ev.id !== undefined && ev.id === R.meId; if (ev.e === 'hit' && e && e.m.flash) e.m.flash();
      if (ev.e === 'die') { if (e && !e.dead) { const p = e.m.root.position; die({ k: e.k, cls: e.cls, slot: ev.slot ?? -1, x: p.x, y: p.z }, -e.m.root.rotation.y, -e.m.root.rotation.y - e.m.turret.rotation.y, ev.mood, ev.scene); e.dead = time || 1e-3; scene.remove(e.m.root); } if (ev.by && ev.by === R.meId && ev.id !== R.meId) fx.kick(ev.x, ev.y); } if (ev.e === 'pas' && e && e.gear) e.gear.fire(ev.k, ev.x, ev.y); if (ev.e === 'phase' && ev.x === undefined && e) { ev = { ...ev, x: e.lx, y: e.ly }; } if (ev.e === 'boom') ev = { ...ev, how: burstOf(ev.x, ev.y) }; if (ev.e === 'bounce' && (ev.w === 9 || ev.w === 16)) smashAt(ev); if (ev.k === 'p' && ev.e === 'bounce') state.slot = ownerOf(ev); fx.event(ev, state); state.me = wasMe;
    },
    pick(px, py) { _v.set((px - rect.left) / rect.width * 2 - 1, 1 - (py - rect.top) / rect.height * 2, .5).unproject(camera); _w.copy(_v).sub(camera.position); const k = (.45 - camera.position.y) / _w.y, h = pan?.from ? zoom.home : camera.position; return { x: h.x + _w.x * k, y: h.z + _w.z * k }; },
    project(x, y, h = 0) { _v.set(x, h, y).project(camera); return { x: rect.left + (_v.x + 1) / 2 * cw, y: rect.top + (1 - _v.y) / 2 * ch }; },
    /** 1: the whole arena. ZOOM: a quarter of it, about our own hull. */
    get zoom() { return zoom.to; }, set zoom(z) { zoom.to = min(ZOOM, max(1, +z || 1)); },
    resize, setGore(b) { setGore(b); fx.setGore(b); goreOn = !!b; }, setShake(b) { shakeOn = !!b; fx.setShake(shakeOn); },
    setQuality(q) { if (q === quality) return; endPan(); quality = q; scale = LADDER[perf.step = 0]; perf.wait = 8; perf.lock = 0; perf.flat = false; perfReset(); fx.dispose(); fx = createFx(scene, q); fx.setShake(shakeOn); fx.setGore(goreOn); applyQuality(); if (mission) { const ms = mission, tl = tiles; clearEntities(); applyTheme(); mission = ms; tiles = tl; begin(); } resize(); },
    dispose() { if (job) job.it.return(); job = null; clearEntities(); if (arena) arena.dispose(); inRooms = false; dropKit(); if (things) things.dispose(); hintGeo?.dispose(); fx.dispose(); if (post) post.dispose(); tex.grime.dispose(); for (const k in seals) seals[k].dispose(); sealMat.dispose(); seal.dispose(); cloths.dispose(); depthOnly.dispose(); freeShadows(); renderer.dispose(); },
  };
  applyQuality(); resize(); return R;
}
