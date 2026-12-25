// GRAVETREAD renderer: arena, camera, light, post. All art is original and generated here at runtime.
import * as THREE from 'three';
import * as Models from './models.js';
import { createFx, glowOf, NOISE, OUT, PREMUL } from './fx.js';
import { createRemains, setGore } from './deaths.js';
import { foeOf } from './levels.js';
import { GRID_W as W, GRID_H as H, FOES, LIVERY, BLAST_R, SPINDLE } from './const.js';
import { PASSIVES } from './items.js';
import { Geo, M, mulM, paint, rng } from './props.js';
import { Cloth, bakeBanners, clothMaterial } from './banners.js';
import { TURF, createGround, createLand, turfTexture } from './land.js';
import { THEMES, buildRound, buildWall, buildWalls, crateGeo, groundsheet, hintGeo as lockGeo, outerHeight, raiseFlags, wreck } from './places.js';
import { createGear } from './gear.js';
import { createPickups } from './pickups.js';
import { DOOR_AT, DOOR_SIDES, FRAME, cellsOf, createDoors, createLift, createShaft, pourDoor, sideOf } from './doors.js';
import { dirtOf } from './kit.js';
import { CUT_DEPTH, OUTWARD, SHEET as HALF, along, createPan, cuts, glide, pourPath, uCut } from './pan.js';
import { statsOf } from './rogue.js';

const { sin, cos, min, max, abs, floor, hypot, PI } = Math;
const HAZE = '{ float hd=length(max(max(vec2(-1.)-vA.xz,vA.xz-vec2(25.,17.)),0.)); outgoingLight=mix(outgoingLight,uHaze,smoothstep(1.,30.,hd)*.6); }\n';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const col = h => new THREE.Color(h);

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

export { THEMES };

/* ================= renderer ================= */
export const ZOOM = 2;
export function createRenderer(canvas, opts = {}) {
  let quality = opts.quality || 'high', sharp = opts.textures ?? 2; // sharp: 0 to 2, how finely the ground is drawn
  const PPC = [44, 88, 160], PPC_OUT = [14, 28, 44], finer = () => quality === 'low' ? min(sharp, 1) : sharp;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 16 / 9, 8, 140), aniso = min(quality === 'low' ? 1 : 4, renderer.capabilities.getMaxAnisotropy());
  const uni = { uT: { value: 0 }, uDecal: { value: null }, uHaze: { value: col(0) } }, land = createLand(renderer, quality, cuts, uni.uHaze), uTurf = { value: turfTexture(quality === 'low' ? 512 : 1024) };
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
  const mats = { land: land.solid, leaf: land.leaf, glow: cuts(new THREE.MeshBasicMaterial({ vertexColors: true })) };
  // The still masses are laid down once as depth alone, a hair further back: the costly shading then runs for what is seen, not for what lies behind it.
  const depthOnly = new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, uniforms: { uCut }, vertexShader: CUT_DEPTH, fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' });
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
  let fx = createFx(scene, quality, PPC[finer()]), th = THEMES.trench, themeKey = 'trench', arena = null, mission = null, tiles = null, kit = null, inRooms = false, time = 0, scale = 1, shakeOn = true, goreOn = true;
  const tanks = new Map(), shells = new Map(), mines = new Map(), wrecks = createRemains(scene), state = { me: false, slot: -1, k: null }, mood = { v: 0, to: 0, warm: 0 };
  /* A dome of a few colours gives metal and wet stone something to reflect. Its light on a surface facing up, sideways and down is summed once here; the shader blends between the three. */
  const probe = new THREE.LightProbe(), MOON_AT = new THREE.Vector3(-.45, .8, -.4).normalize(); scene.add(probe);
  function sky(t) {
    const c = probe.sh.coefficients, set = (i, q, k = 1) => c[i].set(q.r * k, q.g * k, q.b * k), a = col(t.top), b = col(t.mid), d = col(t.low), m = col(t.sun), k = t.envK, q = col(0), E = [col(0), col(0), col(0)], N = 48; let up = 0, side = 0;
    set(0, a, k); set(1, b, k); set(2, d, k); set(3, m, 1.2 * k);
    for (let i = 0; i < N; i++) for (let j = 0; j < N * 2; j++) { const y = 1 - (i + .5) / N * 2, h = Math.sqrt(1 - y * y), x = h * cos((j + .5) / N * PI), w = 2 / N / N; q.copy(b).lerp(a, sstep(0, .9, y)); if (y < 0) q.lerp(d, sstep(0, .6, -y)); 
      const e = [max(0, y), max(0, x), max(0, -y)]; up += e[0] * w; side += e[1] * w; for (let n = 0; n < 3; n++) { E[n].r += q.r * e[n] * w; E[n].g += q.g * e[n] * w; E[n].b += q.b * e[n] * w; } }
    set(4, E[0], k / up); set(5, E[1], k / side); set(6, E[2], k / up); set(7, m, k * .12); c[8].copy(MOON_AT);
  }

  /** The ground: its picture, tread marks and soot laid over it, and grit from the stack for a close look. outer: the country round the arena. */
  function floorMaterial({ outer: _, ...maps }, outer) {
    const m = new THREE.MeshStandardMaterial({ ...maps, metalness: 0, normalScale: new THREE.Vector2(1, 1) }); m.defines = { ...m.defines, ...(outer ? { GT_OUTER: 1 } : {}) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni, { uN: land.u.uN, uTurf });
      s.uniforms.uCut = uCut; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vA; ${outer ? HALF.vs : ''}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=position;').replace('#include <project_vertex>', `#include <project_vertex>\n${outer ? HALF.at : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vA; uniform sampler2D uDecal; uniform sampler2DArray uN; uniform sampler2D uTurf; uniform vec3 uHaze;' + (outer ? HALF.fs : ''))
        .replace('#include <map_fragment>', `${outer ? HALF.off : ''}\n#include <map_fragment>
          vec2 gq=mat2(1.07,.71,-.71,1.07)*vA.xz; vec4 grit=texture(uN,vec3(gq,8.)); grit.b-=texture(uN,vec3(gq,8.),4.).b; diffuseColor.rgb*=1.+.6*grit.b;
          // seen from close by: blades where it is green, pebbles where it is soil, grains where it is pale. Two sheets of different size, so that no pattern shows
          vec3 tf=texture2D(uTurf,vA.xz/${TURF.toFixed(2)}).rgb*.62+texture2D(uTurf,mat2(.54,.84,-.84,.54)*vA.xz/${(TURF * 1.73).toFixed(2)}).rgb*.38-.5; { vec3 q=diffuseColor.rgb; float lum=dot(q,vec3(.3,.6,.1)), green=smoothstep(.94,1.10,q.g/max(q.r,.001))*step(q.b,q.g*.8), pale=smoothstep(.16,.42,lum); diffuseColor.rgb*=max(.15,1.+mix(mix(tf.g*1.5,tf.b*.7,pale),tf.r*2.6,green)); }
          #ifndef GT_OUTER
            vec4 dc=texture2D(uDecal,vA.xz/vec2(24.,16.)); diffuseColor.rgb*=1.-.62*dc.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.013,.012),dc.g*.8); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.060,.008,.006),vec3(.024,.005,.004),smoothstep(.3,.75,dc.b)),smoothstep(.12,.34,dc.b)*.9);
          #endif
          diffuseColor.rgb*=smoothstep(-1.1,-.05,vA.y)*.62+.38;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          #ifndef GT_OUTER
            roughnessFactor=mix(mix(roughnessFactor,.95,max(dc.r*.5,dc.g)),.5,smoothstep(.45,.8,dc.b)*(1.-dc.g));
          #endif`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(grit.x-.5,0.,grit.y-.5,0.)).xyz*.7*smoothstep(.2,.6,roughnessFactor));')
        .replace('#include <emissivemap_fragment>', `
          #ifndef GT_OUTER
            totalEmissiveRadiance+=vec3(1.,.26,.05)*dc.a*dc.g*.85;
          #endif`)
        .replace('#include <opaque_fragment>', HAZE + '#include <opaque_fragment>');
    }; m.customProgramCacheKey = () => 'gt-ground' + (outer ? 1 : 0);
    return m;
  }
  // water standing in holes, and the sea: murky, moved by the wind, the sky in it
  const liquid = new THREE.ShaderMaterial({ uniforms: { uT: uni.uT, uA: { value: col(0) }, uB: { value: col(0) }, uTop: { value: col(0) }, uMid: { value: col(0) }, uSunC: { value: col(0) }, uSun: { value: new THREE.Vector3() }, uSea: { value: 0 }, uCut },
    vertexShader: `attribute float edge; varying float vE; varying vec3 vW; ${HALF.vs} void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vE=edge; gl_Position=projectionMatrix*viewMatrix*w; ${HALF.at} }`,
    fragmentShader: `uniform float uT,uSea; uniform vec3 uA,uB,uTop,uMid,uSunC,uSun; varying float vE; varying vec3 vW; ${HALF.fs} ${NOISE}
      float hgt(vec2 p){ float t=uT*(.35+uSea*.5); return fbm(p*1.6+vec2(t*.5,t*.2))*.6+fbm(p*4.1-vec2(t*.4,-t*.3))*.4; }
      void main(){ ${HALF.off} vec2 p=vW.xz; float e=.05,a=hgt(p),k=.20+uSea*.12; vec3 n=normalize(vec3((a-hgt(p+vec2(e,0.)))*k/e,1.,(a-hgt(p+vec2(0.,e)))*k/e)), v=normalize(cameraPosition-vW), r=reflect(-v,n); float fr=.03+.97*pow(1.-max(dot(n,v),0.),5.);
        float sh=smoothstep(.35,1.,vE); vec3 c=mix(uA,uB,sh*.8+(a-.5)*.3*uSea); c*=.8; c=mix(c,mix(uMid,uTop,smoothstep(.1,.9,r.y))*.9,clamp(fr*1.5+.05,0.,1.)); c+=uSunC*pow(max(dot(r,uSun),0.),180.)*1.5;
        float foam=uSea*smoothstep(.72,1.05,vE+(fbm(p*3.+uT*.2)-.5)*.6+.16*sin(vE*16.-uT*1.3)); c=mix(c,vec3(.72,.76,.76),foam*.75);
        gl_FragColor=vec4(c,1.); ${OUT} }` });

  /* ---- arena ---- */
  const tl = () => tiles, OPEN = Array(W * H).fill('.'), key0 = k => Object.keys(THEMES).indexOf(k) * 77;
  const kindsOf = ms => ms.doorKinds || (ms.kind === 'boss' ? { n: 'boss', e: 'boss', s: 'boss', w: 'boss' } : {});
  const seedOf = ms => { let h = 2166136261; const s = String(ms.roomKey ?? ms.id) + themeKey; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const inLane = (x, y, z) => y > -.35 && y < 2.6 && (abs(x - W / 2) < 1.75 && (z < -1.7 && z > -4.2 || z > H + 1.7 && z < H + 4.2) || abs(z - H / 2) < 1.75 && (x < -1.7 && x > -4.2 || x > W + 1.7 && x < W + 4.2)); // where the ways between the rooms run (js/pan.js)
  const inGap = (x, y, z) => inLane(x, y, z) || y > -.35 && (abs(x - W / 2) < 1.02 && (z < .3 && z > -1.7 || z > H - .3 && z < H + 1.7) || abs(z - H / 2) < 1.02 && (x < .3 && x > -1.7 || x > W - .3 && x < W + 1.7));
  // whatever the border has standing in the four gaps goes: a doorway or a piece of wall comes with the room
  function openGaps(all, ...lists) { for (const g of all) { const o = [], p = g.p; for (let i = 0, n; i < g.i.length; i += n) { const q = g.i; n = q[i] === q[i + 3] ? 6 : 3; let x = 0, y = 0, z = 0; for (let k = 0; k < n; k++) { const a = q[i + k] * 3; x += p[a] / n; y += p[a + 1] / n; z += p[a + 2] / n; } if (!inGap(x, y, z)) for (let k = 0; k < n; k++) o.push(q[i + k]); } g.i = o; } for (const l of lists) for (let i = l.length - 1; i >= 0; i--) if (inGap(l[i].x, l[i].y, l[i].z)) l.splice(i, 1); }
  const cloths = cuts(clothMaterial(uni.uT));
  // whose hull is whose: a thin arc of the crew's colour on the ground below it, one draw for all
  const arcs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, vertexShader: 'varying vec2 vQ; varying vec3 vC; void main(){ vQ=position.xz; vC=instanceColor; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float d=length(vQ),w=fwidth(d); float a=smoothstep(.90-w,.90+w,d)*(1.-smoothstep(.97-w,.97+w,d))*smoothstep(.60,.72,vQ.y/max(d,.01)); if(a<.01) discard; gl_FragColor=vec4(vC,a*.5); ${OUT} }` }), 4); arcs.frustumCulled = false; arcs.renderOrder = .5; arcs.count = 0; for (let i = 0; i < 4; i++) arcs.setColorAt(i, col(0xffffff)); scene.add(arcs);
  const shadeKey = () => mission.id + themeKey + quality + sharp;
  /** An army's own machine, burnt out: its geometry is already made for the living ones. */
  const dead = {}; const deadOf = (key, k) => dead[key + k] ||= (() => { const u = Models.makeWreck(k, { faction: key }).userData, t = u.turret?.children[0]; return { hull: u.hull.geometry, turret: t?.geometry }; })();
  const paintBox = (theme, r, flames, pools, spots) => ({ g: new Geo(), f: new Geo(), glow: new Geo(), r, key: theme, dead: k => deadOf(theme, k), low: quality === 'low',
    fire(x, y, z, s = 1) { const c = col(th.flame); flames.push({ x, y, z, s: .20 * s, color: c }, { x: x + .06 * s, y: y - .01, z: z + .04, s: .14 * s, color: c }); spots.push({ x, y: y + .7, z: z + .2, color: th.flame, k: 3.2 * s, d: 4.5, w: 3 }); } });
  /** Pours what a builder holds into meshes. The solid ones are laid down as depth first (see depthOnly). */
  function pour(G, root, own, solid) {
    const add = (g, m, cast) => { if (!g.i.length) return null; const b = g.build(), me = new THREE.Mesh(b, m); me.castShadow = cast; me.receiveShadow = m !== mats.glow; me.userData.twice = true; me.renderOrder = -2; me.frustumCulled = false; root.add(me); own.push(b); return me; };
    const g = add(G.g, mats.land, true); if (g) { const e = new THREE.Mesh(g.geometry, depthOnly); e.renderOrder = -3; e.userData.thin = true; e.frustumCulled = false; root.add(e); solid?.set(0, g.geometry); } const f = add(G.f, mats.leaf, true); if (f) { f.customDepthMaterial = land.leafDepth; solid?.set(1, f.geometry); } add(G.glow, mats.glow, false);
  }
  /** The ground as a mesh: flat where one drives, sinking away inside the cells of a pit. */
  function floorGeo(T, cut = '') {
    const p = [], u = [], n = [], ix = [], isO = (x, y) => T(x, y) === 'o' || (x < 0 || y < 0 || x >= W || y >= H) && T(clamp(x, 0, W - 1), clamp(y, 0, H - 1)) === 'o', N = 8; const water = { p: [], e: [], i: [] };
    const depth = (x, y) => { const cx = floor(x), cy = floor(y); let d = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!isO(cx + i, cy + j)) { const a = max(cx + i - x, 0, x - cx - i - 1), b = max(cy + j - y, 0, y - cy - j - 1); d = min(d, hypot(a, b)); } const w = .17 * sin(x * 7.3 + sin(y * 5.1) * 1.6) * sin(y * 6.1 + sin(x * 4.3) * 1.4) + .05 * sin(x * 17 + y * 13); return [-th.pit * sstep(0, .50 + w, d) * (1 + w), d]; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = T(x, y); if (cut && cut.includes(t)) continue; const b = p.length / 3;
      if (t !== 'o') { p.push(x, 0, y, x + 1, 0, y, x + 1, 0, y + 1, x, 0, y + 1); for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { n.push(0, 1, 0); u.push((x + a) / W, (y + c) / H); } ix.push(b, b + 2, b + 1, b, b + 3, b + 2); continue; }
      const wb = water.p.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const X = x + i / N, Z = y + j / N, e = 1e-3, q = (a, c) => depth(clamp(a, x + e, x + 1 - e), clamp(c, y + e, y + 1 - e))[0], h = q(X, Z), dx = (q(X - .06, Z) - q(X + .06, Z)) / .12, dz = (q(X, Z - .06) - q(X, Z + .06)) / .12, l = hypot(dx, 1, dz); p.push(X, h, Z); n.push(dx / l, 1 / l, dz / l); u.push(X / W, Z / H); if (th.waterY !== null) { water.p.push(X, th.waterY, Z); water.e.push(1 - clamp((th.waterY - h) / .22, 0, 1)); } }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = b + j * (N + 1) + i, w = q - b + wb; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); if (th.waterY !== null) water.i.push(w, w + N + 1, w + 1, w + 1, w + N + 1, w + N + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return [g, water];
  }
  const waterMesh = (q, own) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(q.e, 1)); g.setIndex(q.i); const m = new THREE.Mesh(g, liquid); m.renderOrder = -1.4; m.userData.twice = true; m.frustumCulled = false; own.push(g); return m; };
  /** The country round the arena: one coarse sheet of ground with the arena cut out, the sea where there is one. */
  const OUTER = [-18, -20, 60, 54];
  function outerMeshes(mat, own) {
    const S = 1, [X0, Z0, w, h] = OUTER, NX = w / S, NZ = h / S, p = [], n = [], u = [], ix = [], y = (x, z) => outerHeight(themeKey, x, z); for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = X0 + i * S, z = Z0 + j * S, a = y(x - .4, z) - y(x + .4, z), b = y(x, z - .4) - y(x, z + .4), l = hypot(a, .8, b); p.push(x, y(x, z), z); n.push(a / l, .8 / l, b / l); u.push(i / NX, j / NZ); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * S, z = Z0 + j * S; if (x >= 0 && x < W && z >= 0 && z < H) continue; const q = j * (NX + 1) + i; ix.push(q, q + NX + 1, q + 1, q + 1, q + NX + 1, q + NX + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); own.push(g); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = -1.5; m.userData.twice = true; const out = [m];
    if (th.sea !== undefined) { const q = { p: [], e: [], i: [] }, D = 1; for (let j = 0; j <= NZ / D; j++) for (let i = 0; i <= NX / D; i++) { const x = X0 + i * D, z = Z0 + j * D; q.p.push(x, th.sea, z); q.e.push(1 - clamp((th.sea - y(x, z)) / .5, 0, 1)); } const n1 = NX / D + 1; for (let j = 0; j < NZ / D; j++) for (let i = 0; i < NX / D; i++) { const x = X0 + i * D, z = Z0 + j * D; if (x >= 0 && x < W && z >= 0 && z < H) continue; const a = j * n1 + i; q.i.push(a, a + n1, a + 1, a + 1, a + n1, a + n1 + 1); } out.push(waterMesh(q, own)); }
    return out;
  }
  /* A generator: walls, country and meshes are raised a slice at a time behind the card.
     The Long Below splits the work: part 'border' once per floor (tiles all open, four gaps for doors), part 'room' for what differs from room to room. */
  function* build(maps, sheet, part, tiles = tl(), kit = null) {
    const inRoom = part === 'room', key = th.key, root = new THREE.Group(), r = rng(inRoom ? seedOf(mission) : part ? 9001 + key0(themeKey) : 9001 + (mission.id || 1) * 131), T = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? '' : tiles[y * W + x], own = [], flames = [], pools = [], spots = [], G = paintBox(key, r, flames, pools, spots), walled = new Map(), solid = new Map(); G.room = inRoom ? mission.kind : ''; G.flags = new Cloth();
    if (part !== 'border') { const [fg, water] = floorGeo(T), fm = kit ? kit.floor : floorMaterial(maps), m = new THREE.Mesh(fg, fm); m.receiveShadow = true; m.renderOrder = -1.5; m.frustumCulled = false; root.add(m); own.push(fg); if (!kit) own.push(fm); if (water.i.length) root.add(waterMesh(water, own)); yield; }
    if (part !== 'border') {
      for (const _ of buildWalls(G, key, tiles, T)) yield;
      if (inRoom) for (const s of DOOR_SIDES) { const t = tiles[cellsOf(s)[0]], cracked = t === 'C'; pourDoor(G, s, cracked ? 'cracked' : t === 'D' || t === '_' ? 'door' : 'none', { boss: kindsOf(mission)[s] === 'boss' }); if (t === 'D' || t === '_') pourPath(G, s);
        if (cracked) { const from = [G.g.i.length, G.f.i.length], c = cellsOf(s), x0 = min(c[0] % W, c[1] % W), y0 = floor(min(...c) / W), v = s === 'e' || s === 'w'; buildWall(G, key, x0, y0, x0 + (v ? 1 : 2), y0 + (v ? 2 : 1), s); walled.set(s, [[0, from[0], G.g.i.length], [1, from[1], G.f.i.length]].filter(q => q[2] > q[1])); } yield; }
      const used = new Uint8Array(W * H), free = (x, y) => T(x, y) === 'W' && !used[y * W + x]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!free(x, y)) continue; let nx = 1, ny = 1; while (nx < 3 && free(x + nx, y)) nx++; while (ny < 3 && free(x, y + ny)) ny++; const z = ny > nx, n = z ? ny : nx; for (let k = 0; k < n; k++) used[z ? (y + k) * W + x : y * W + x + k] = 1; wreck(G, key, x + (z ? .5 : n / 2), y + (z ? n / 2 : .5), n, z); yield; }
    }
    if (!inRoom) { for (const _ of buildRound(G, key, part)) yield; raiseFlags(G); if (part) openGaps([G.g, G.f, G.glow], flames, pools, spots); const om = kit ? kit.outer : floorMaterial(maps.outer, true); if (!kit) own.push(om); for (const m of outerMeshes(om, own)) root.add(m); yield; }
    if (G.flags.i.length) { const g = G.flags.build(), t = kit ? null : new THREE.CanvasTexture(sheet); if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; cloths.map = t; own.push(t); } const m = new THREE.Mesh(g, cloths); m.userData.twice = true; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = -2; root.add(m); own.push(g); }
    yield; pour(G, root, own, solid); yield;
    // crates
    const crates = new Map(), lists = [[], []]; for (let i = 0; i < W * H; i++) if (tiles[i] === 'x') lists[r() < .55 ? 0 : 1].push(i);
    lists.forEach((l, v) => { if (!l.length) return; const g = kit ? kit.crate[v] : crateGeo(new Geo(), key, v, r).build(), im = new THREE.InstancedMesh(g, mats.land, l.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = -2; l.forEach((i, k) => { const s = 1 + r() * .04; im.setMatrixAt(k, M(i % W + .5, 0, floor(i / W) + .5, 0, floor(r() * 4) * PI / 2 + (r() - .5) * .08, 0, s)); im.setColorAt(k, col(0xffffff).multiplyScalar(.86 + r() * .28)); crates.set(i, [im, k]); }); root.add(im); own.push(im); if (!kit) own.push(g); });
    // the few that hold something: a steel chest with a padlock on top of the stack, which rattles
    const hints = new Map(), held = [...loot].filter(i => crates.has(i)); if (held.length) { const im = new THREE.InstancedMesh(hintGeo ??= lockGeo(new Geo()).build(), mats.land, held.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = -2; held.forEach((i, k) => { im.setMatrixAt(k, hintAt(i, 0)); im.setColorAt(k, col(0xffffff)); hints.set(i, { im, k, t: 0 }); }); root.add(im); own.push(im); }
    if (part) return { root, own, crates, hints, walled, solid, flames, pools, spots };
    const pick = pickSpots(spots); lightUp(key); root.add(weatherMesh(own)); fx.setTheme(th, flames, pools, pick); scene.add(root); stand(root);
    return { root, own, crates, hints, maps, key: shadeKey(), dispose(keepMaps) { scene.remove(root); for (const o of own) o.dispose(); if (!keepMaps) maps.dispose(); } };
  }
  let hintGeo = null, loot = new Set();
  const hintAt = (i, w) => M(i % W + .5 + w * .035, abs(w) * .02, floor(i / W) + .5, 0, w * .05, w * .04);
  /** Now and then the lock catches the light, and after a hit the chain swings out. */
  function hintsLive(dt) { for (const [i, h] of arena.hints) { if (h.t > 0) { h.t = max(0, h.t - dt); h.im.setMatrixAt(h.k, hintAt(i, sin(h.t * 52) * h.t / .4)); h.im.instanceMatrix.needsUpdate = true; } } }
  function unhint(e, i) { const h = e.hints.get(i); if (!h) return; e.hints.delete(i); h.im.setMatrixAt(h.k, ZERO); h.im.instanceMatrix.needsUpdate = true; }
  function pickSpots(spots) { const pick = []; for (let n = 0; n < 3 && spots.length; n++) { let best = null, bs = -1; for (const s of spots) { let d = 9; for (const q of pick) d = min(d, hypot(q.x - s.x, q.z - s.z)); const inside = s.x > 0 && s.x < W && s.z > 0 && s.z < H ? 1.35 : 1, v = d * (1 + s.w * .22) * inside; if (v > bs) { bs = v; best = s; } } pick.push(best); } return pick; }
  function lightUp() {
    uni.uDecal.value = fx.decals.texture; const u = liquid.uniforms; u.uA.value.set(th.water[0]); u.uB.value.set(th.water[1]); u.uTop.value.set(th.top); u.uMid.value.set(th.mid); u.uSunC.value.set(th.sun); u.uSun.value.copy(MOON_AT); u.uSea.value = th.sea !== undefined ? 1 : 0;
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

  /* ---- post ---- */
  let post = null;
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  function makePost() {
    const vs = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', o = { depthTest: false, depthWrite: false };
    const rt = s => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: s, depthBuffer: !!s }), main = rt(4), mip = [rt(0), rt(0), rt(0), rt(0), rt(0)]; for (const m of mip) m.depthBuffer = false;
    const tap = 'vec3 t(vec2 o){ return min(texture2D(tex,vUv+o*px).rgb,vec3(24.)); }';
    const down = new THREE.ShaderMaterial({ ...o, uniforms: { tex: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, vertexShader: vs, fragmentShader: `uniform sampler2D tex; uniform vec2 px; uniform float th; varying vec2 vUv; ${tap} void main(){ vec3 c=t(vec2(0.))*.5+(t(vec2(1.,1.))+t(vec2(-1.,1.))+t(vec2(1.,-1.))+t(vec2(-1.,-1.)))*.125; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th*.6,th*1.6,l); } gl_FragColor=vec4(c,1.); }` });
    const up = new THREE.ShaderMaterial({ ...o, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { tex: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `uniform sampler2D tex; uniform vec2 px; varying vec2 vUv; ${tap} void main(){ vec3 c=(t(vec2(1.,0.))+t(vec2(-1.,0.))+t(vec2(0.,1.))+t(vec2(0.,-1.)))*.1667+(t(vec2(1.))+t(vec2(-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.)))*.0833; gl_FragColor=vec4(c*.8,1.); }` });
    const fin = new THREE.ShaderMaterial({ ...o, uniforms: { tex: { value: null }, blo: { value: null }, uLift: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uMood: { value: 0 }, uFog: { value: col(0) }, uT: uni.uT, uAsp: { value: 1 } }, vertexShader: vs,
      fragmentShader: `uniform sampler2D tex,blo; uniform vec3 uLift,uTint,uFog; uniform float uSat,uMood,uT,uAsp; varying vec2 vUv; void main(){ vec3 c=texture2D(tex,vUv).rgb+texture2D(blo,vUv).rgb*.07; float far=smoothstep(.35,1.15,vUv.y); c=mix(c,uFog,far*far*.07); c*=uTint; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat*(1.-.75*max(uMood,0.))),0.); vec2 q=(vUv-.5)*vec2(min(uAsp,1.6),1.); c*=(1.-smoothstep(.5,1.25,length(q))*.22)*(1.-.35*max(uMood,0.)); c+=uLift;
        gl_FragColor=vec4(c,1.); ${OUT} float gg=fract(sin(dot(gl_FragCoord.xy+fract(floor(uT*18.)*.37)*61.,vec2(12.9898,78.233)))*43758.5453)-.5; gl_FragColor.rgb+=gg*.016; }` });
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
    let pr = quality === 'low' ? min(dpr, 1.6) : min(dpr, 2); pr = min(pr, Math.sqrt((quality === 'low' ? .9e6 : sharp > 1 ? 3.7e6 : 2.1e6) / (w * h))) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); bufW = canvas.width; bufH = canvas.height; if (post) post.resize(bufW, bufH); frameCamera();
  }

  function applyQuality() {
    const low = quality === 'low', sz = low ? 1024 : 1536; // the filter is as wide as its texels: this size gives the soft edge of a veiled moon
     if (moon.shadow.mapSize.x !== sz) { moon.shadow.mapSize.set(sz, sz); freeShadows(); }
    still.stale = true; still.only = low; renderer.shadowMap.autoUpdate = !low; renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; if (low && post) { post.dispose(); post = null; } if (!low && !post) post = makePost();
  }
  function light() { aimMoon(th.at); MOON_AT.set(...th.at).normalize(); sky(th); moon.intensity = th.sunK; }
  function applyTheme() {
    still.stale = true; scene.background = col(th.haze); moon.color.set(th.sun); fill.color.set(th.top); fill.intensity = th.sunK * .05; light(); land.theme(th); uni.uHaze.value.set(th.haze); dirtOf(th.mud, th.mudK);
    if (post) { const u = post.fin.uniforms; u.uLift.value.set(...th.lift); u.uTint.value.set(...th.tint); u.uSat.value = th.sat; u.uFog.value.set(th.haze); }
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
      if (vis > .05) shade(t.x, t.y, t.r, vis);
      if (t.k === 'p') { const s = max(1, t.r / .42); arcs.setMatrixAt(ns, M(t.x, .03, t.y, 0, 0, 0, .80 * s)); arcs.setColorAt(ns++, RINGS[t.slot] || RINGS[0]); fx.xray(fx.G_RING, t.x, .4, t.y, mine ? .5 : .46, c, mine ? .4 : .28); if (mine) state.me = true; }
      else if (vis > .05 && t.st) { fx.lights.hold(t.id, t.x + cos(t.ta) * t.r * 1.5, .8, t.y + sin(t.ta) * t.r * 1.5, LAMP, FOES[t.k]?.boss ? 5 : 2.5, 3.5); } // about to fire: a glint at the muzzle
    }
    for (const [id, e] of tanks) if (e.seen !== stamp) dropTank(id, e);
    if (ns || arcs.count) { arcs.count = ns; arcs.instanceMatrix.needsUpdate = arcs.instanceColor.needsUpdate = true; } arcs.visible = ns > 0;
  }
  const RINGS = LIVERY.map(l => col(l.main).lerp(col(0xb0aca0), .25));
  const LAMP = col(0xffd0a0), NONE = col(0);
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
      if (e.small) { fx.glyph(fx.G_DOT, m.x, .022, m.y, .2, white, 0, .5, .5); continue; } // a sticky bomb: no red, it spares the crew
      const b = m.hot ? .35 + .3 * sin(time * 30) : 0; if (b > 0) fx.glyph(fx.G_POOL, m.x, .022, m.y, .6, fx.C.red, b); }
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
    yield* land.need(themeKey); const sheet = yield* bakeBanners(themeKey); yield; if (!maps) maps = yield* survey();
    yield; arena = yield* build(maps, sheet); yield;
    const kinds = new Set('ph'), all = mission.map ? mission.map.join('') : ''; for (const c of all) if (foeOf(c)) kinds.add(foeOf(c)); if (/[Iz]/.test(all)) kinds.add('j');
    yield* warmUp(kinds);
  }
  /** The two pictures of the ground for an arena of its own: the floor, and the country round it. */
  function* survey() {
    const seed = 500 + (mission.id || 1) * 17, low = quality === 'low', made = [], one = function* (rect, ppc, inside) { const q = createGround(renderer, themeKey, rect, ppc, yield* groundsheet(themeKey, tiles, rect, ppc, seed), inside); made.push(q); yield* q.ahead(tiles); yield; q.run(tiles); q.settle(); yield; return q; };
    const a = yield* one([0, 0, W, H], PPC[finer()], true), b = yield* one(OUTER, PPC_OUT[finer()], false); return { ...a.maps, outer: b.maps, dispose() { for (const q of made) q.dispose(); } };
  }
  function* warmUp(kinds) {
    const warm = new THREE.Group(), things = []; let bit = null; if (inRooms || loot.size) warm.add(roomThings().warm()); if (inRooms) { { const q = new THREE.Mesh(kit.pan.pic.geometry, kit.pan.pic.material); warm.add(q); } bit = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['edge', 1], ['mt', 3]]) bit.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(k * 3), k)); for (const m of [...Object.values(mats), liquid]) { const o = new THREE.Mesh(bit, m); o.receiveShadow = m !== mats.glow; warm.add(o); } const c = new THREE.InstancedMesh(bit, mats.land, 1); c.setColorAt(0, col(0xffffff)); c.receiveShadow = true; warm.add(c); things.push(c); } // what later rooms may hold and this one does not
    try { for (const k of kinds) { things.push(Models.makeTank(k, { livery: 0 })); yield; } things.push(Models.makeShell('p'), Models.makeMine()); for (const o of things) if (o.root) warm.add(o.root); warm.visible = false; scene.add(warm);
    const t0 = performance.now(), linked = () => renderer.info.programs.every(p => p.isReady()); renderer.setRenderTarget(post ? post.main : null); renderer.compile(scene, camera); if (post) post.compile(); renderer.setRenderTarget(null); if (inRooms) { kit.pan.keep(camera, post?.main); for (const _ of kit.pan.send(arena.root)); }
    while (R.adaptive && !linked() && performance.now() - t0 < 2200) yield 'wait'; } finally { for (const o of things) o.dispose(); if (bit) bit.dispose(); scene.remove(warm); }
  }
  /* ---- The Long Below: one kit per descent (floor sheets, border, crates, doors), and what a room adds to it. A room costs a few milliseconds of building, done ahead when a hull nears an open door (prepare). */
  const rooms = new Map(); let things = null, warmed = ''; // at most two: where the crew is, and where it is about to go
  const kitKey = () => themeKey + quality + sharp, sigOf = (t, m = mission) => t.map(c => c === 'x' ? '.' : c === '~' || c === 'i' ? '.' : c === 'C' || c === '_' ? 'D' : c).join('') + JSON.stringify(kindsOf(m)) + m.kind;
  function forget(k) { const e = rooms.get(k); rooms.delete(k); scene.remove(e.root); for (const o of e.own) o.dispose(); }
  function dropKit() { endPan(); unprepare(); warmed = ''; for (const k of [...rooms.keys()]) forget(k); if (!kit) return; if (kit.border) { scene.remove(kit.border.root); for (const o of kit.border.own) o.dispose(); } kit.pan?.dispose(); for (const o of kit.own) o.dispose(); kit = null; }
  function* makeKit() {
    const k = kit = { key: '', own: [], crate: [] }; yield* land.need(themeKey); const sheet = yield* bakeBanners(themeKey), low = quality === 'low', seed = 500 + key0(themeKey), rect = [0, 0, W, H], ground = (at, ppc, sheets, inside) => { const q = createGround(renderer, themeKey, at, ppc, sheets, inside); k.own.push(q); return q; };
    k.composer = ground(rect, PPC[finer()], yield* groundsheet(themeKey, OPEN, rect, PPC[finer()], seed), true); k.floor = floorMaterial(k.composer.maps); const far = ground(OUTER, PPC_OUT[finer()], yield* groundsheet(themeKey, OPEN, OUTER, PPC_OUT[finer()], seed), false); far.run(OPEN); far.settle(); k.outer = floorMaterial(far.maps, true); k.own.push(k.floor, k.outer); yield;
    k.border = yield* build(null, sheet, 'border', OPEN, k); k.border.root.add(weatherMesh(k.border.own)); k.border.root.visible = false; scene.add(k.border.root); yield; { const paths = {}; for (const s of DOOR_SIDES) { paths[s] = wayOf(s); yield; } k.pan = createPan(scene, renderer, mats, low, k.border.root, paths); k.pan.solid(k.border.root); }
    for (const v of [0, 1]) { k.crate.push(crateGeo(new Geo(), themeKey, v, rng(v + 5)).build()); k.own.push(k.crate[v]); yield; }
    k.doors = createDoors(scene, mats); k.shaft = createShaft(scene, mats); k.lift = createLift(scene, mats); k.own.push(k.doors, k.shaft, k.lift); k.pan.solid(k.shaft.g); k.pan.solid(k.lift.root); for (const o of k.doors.solid) k.pan.solid(o); k.sheet = sheet; k.key = kitKey(); lightUp();
  }
  /** One side's half of the way to the next room, on its own: for the room that is left. */
  function wayOf(s) { const G = paintBox(themeKey, rng(77), [], [], []); pourPath(G, s); return [[G.g.build(), mats.land]]; }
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
  const canPan = theme => !!(arena?.room && !job && shown && lastV && kit?.pan && kit.key === theme + quality + sharp && warmed === kit.key && !globalThis.document?.hidden);
  function startPan(o) { const D = kit.pan.start(o.fade ? null : o.from); pan = { t: 0, secs: o.secs, from: o.fade ? null : o.from, D, ghosts: new Map() }; if (pan.from) kit.doors.at[pan.from].dim = 1; }
  let dolly = 0; const DOLLY_S = 1.8; // an arena of the campaign: the camera settles down on it while its card is up
  function endPan() { if (!pan) return; pan = null; kit?.pan?.stop(); for (const e of tanks.values()) e.from = null; }
  /** The view while the camera is on its way: the crew where it is drawn, the door behind it open. */
  function panView(v, dt) {
    pan.t = min(1, pan.t + dt / pan.secs); kit.pan.step(pan.t); if (!pan.from) return v;
    const list = v.tanks.map(t => { const at = tanks.get(t.id)?.from; if (!(t.slot >= 0) || !t.alive || !at) return t; let q = pan.ghosts.get(t.id); if (!q) pan.ghosts.set(t.id, q = {}); return along(Object.assign(q, t), at, pan.t, pan.from, pan.secs, dt, t.slot === v.mySlot ? v.aim : null); });
    return { ...v, tanks: list, aimLine: null, aimAt: null, doors: v.doors && { ...v.doors, [pan.from]: 'open' } };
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
  function collapse(s) { if (!arena?.walled?.has(s)) return; fell(arena, s); for (const o of [-.6, .1, .7]) { const p = localTo(s, o, 0, .5), x = p.x, y = p.z; fx.debris(x, y, 12, col(th.wall), 3.4, .16); fx.debris(x, y, 5, col(th.top), 2.6, .22); fx.smoke(x, .35, y, 7, 1.5, .8, 1.7, fx.C.dust, .6, .8); } fx.shake(.35); }
  function syncRoom(v, dt) {
    const e = arena, D = kit.doors; let ds = v.doors; if (!ds) { ds = {}; for (const s of DOOR_SIDES) { const t = tiles[cellsOf(s)[0]]; ds[s] = t === 'D' ? 'shut' : t === '_' ? 'open' : t === 'C' ? 'cracked' : 'none'; } }
    for (const [s, was, is] of D.set(ds, kindsOf(mission), e.fresh)) { const [x, y] = DOOR_AT[s]; if (was === 'cracked') { collapse(s); continue; } if (is === 'open') { fx.smoke(x, .1, y, 6, 1.1, .4, 1.1, fx.C.dust, .4, .3); if (was === 'locked') { fx.debris(x, y, 16, col(0x8a8478), 3, .12); fx.sparks(x, .7, y, 16, 3, fx.C.hot); } fx.shake(.08); } else fx.smoke(x, .1, y, 5, .8, .35, .8, fx.C.dust, .4, .2); }
    D.update(dt, time, fx, true); things.sync(v.things, dt, time, fx, v.tanks);
    const S = kit.shaft; if (v.shaft) { if (!S.g.visible) { S.g.visible = true; S.age = e.fresh ? 9 : 0; if (!e.fresh) { fx.smoke(v.shaft.x, .15, v.shaft.y, 14, 2, .9, 1.8, fx.C.dust, .6, .7); fx.debris(v.shaft.x, v.shaft.y, 16, col(th.top), 3.4, .24); fx.shake(.4); } } S.age += dt; const k = min(1, S.age / .4); S.g.position.set(v.shaft.x, (k - 1) * .3, v.shaft.y); S.g.scale.setScalar(.82 * (.4 + .6 * k)); } else S.g.visible = false;
    const L = v.lift, deep = kit.lift.update(L, dt, time, fx, e.fresh); if (deep > .01) for (const q of tanks.values()) if (!q.dead && q.k === 'p' && hypot(q.m.root.position.x - L.x, q.m.root.position.z - L.y) < .95) q.m.root.position.y = -deep; // the hulls on the lid go with it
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
      if (!inRooms || job || pan || !kit || kit.key !== theme + quality + sharp || warmed !== kit.key) return; const id = String(opt.key); if (prep?.id === id) return; unprepare();
      const m = { ...ms, roomKey: id, doorKinds: opt.doorKinds }; prep = { id, mission: m, loot: new Set(opt.loot || []), tiles: Array.from(tl), sig: sigOf(tl, m), it: null }; prep.it = ahead(prep);
    },
    get panning() { return !!pan; }, get prepared() { return prep && !prep.it ? prep.id : null; }, get alive() { return rooms.size + (prep?.it && !rooms.has(prep.id) ? 1 : 0); }, hull: id => tanks.get(id)?.m.root.position,
    get busy() { return !!job; }, get scale() { return scale; },
    frame(v, dt) {
      if (job) pump(); if (job || !arena) return; dt = min(dt, .1); const own = v.mySlot >= 0 && !v.attract ? v.tanks.find(t => t.slot === v.mySlot) : null; if (pan) v = panView(v, dt); else { lastV = v; if (prep?.it) pumpPrep(SLICE); } time += dt; stamp++; uni.uT.value = time; renderer.info.reset(); state.me = false; const b = canvas.clientWidth, h = canvas.clientHeight; if (b && (b !== cw || h !== ch)) resize();
      R.meId = v.mySlot >= 0 ? 'p' + v.mySlot : null; syncTanks(v, dt); syncSmall(v, dt); if (arena.room) syncRoom(v, dt); else if (things || v.things?.length) roomThings().sync(v.things, dt, time, fx, v.tanks); if (arena.hints.size) hintsLive(dt); if (v.aimLine && v.aimLine.length > 1) aimDots(v.aimLine, glowOf('p', v.mySlot));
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
    setQuality(q, t = sharp) { if (q === quality && t === sharp) return; endPan(); quality = q; sharp = t; scale = LADDER[perf.step = 0]; perf.wait = 8; perf.lock = 0; perf.flat = false; perfReset(); fx.dispose(); fx = createFx(scene, q, PPC[finer()]); fx.setShake(shakeOn); fx.setGore(goreOn); applyQuality(); if (mission) { const ms = mission, tl = tiles; clearEntities(); applyTheme(); mission = ms; tiles = tl; begin(); } resize(); },
    dispose() { if (job) job.it.return(); job = null; clearEntities(); if (arena) arena.dispose(); inRooms = false; dropKit(); if (things) things.dispose(); hintGeo?.dispose(); fx.dispose(); if (post) post.dispose(); land.dispose(); uTurf.value.dispose(); arcs.geometry.dispose(); arcs.material.dispose(); arcs.dispose(); cloths.dispose(); depthOnly.dispose(); freeShadows(); renderer.dispose(); },
  };
  applyQuality(); resize(); return R;
}
