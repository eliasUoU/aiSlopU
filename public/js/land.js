// GRAVETREAD land: what the ground and everything built on it is made of. All surfaces are worked out on the graphics card when a place is loaded:
// a stack of tiling materials (brick, plaster, concrete, planks, roof tiles ... at true scale, 1 cell = 6.4 m) shared by one material for everything that stands,
// and the ground itself, one picture of the arena and one of the country round it, both from the same sums, so that fields, roads and craters run on past the edge.
import * as THREE from 'three';
import { GRID_W as W, GRID_H as H } from './const.js';

const { min, max, floor, ceil, sin, cos } = Math, mix = (a, b, t) => a + (b - a) * t;
/** Layers of the stack. SPAN: how many cells one tile of it covers. */
export const L = { PLAIN: 0, BRICK: 1, PLASTER: 2, CONC: 3, WOOD: 4, TILE: 5, CORR: 6, STONE: 7, EARTH: 8, BAG: 9, RUBBLE: 10, SNOW: 11, ADOBE: 12, THATCH: 13, RUST: 14, BARK: 15, LEAF: 16, FIR: 17, PALM: 18, GRASS: 19 };
export const SPAN = [1, 1.1, 2.2, 2, 1, 1.1, 1.2, 1.3, 1.6, .45, 1.15, 2, 1.6, .8, 1, .7, 1, 1, 1, 1];
const DEPTH = 20;
/** Which of them a place needs: only those are drawn. */
const COMMON = [0, 1, 2, 3, 4, 7, 8, 9, 10, 14, 15, 19];
const NEEDS = { trench: [5, 16, 13], rime: [11, 13, 17, 16], tide: [5, 6, 13, 16, 18], dune: [11, 12, 13, 18, 16], pyre: [5, 6, 16] };

/* ---------- noise: R and G lumps from a quarter of the sheet down, B distance to the next crack, A one value per flake ---------- */
const NS = 256; let noise = null;
export function noiseTexture() {
  if (noise) return noise; const d = new Uint8Array(NS * NS * 4), rnd = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (const [c, seed] of [[0, 11], [1, 29]]) { const o = new Float32Array(NS * NS), r = rnd(seed); let amp = .5; for (let per = 4; per <= 128; per *= 2, amp *= .56) { const g = Float32Array.from({ length: per * per }, r), k = per / NS;
    for (let y = 0; y < NS; y++) { const fy = y * k, y0 = floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * per, b = (y0 + 1) % per * per; for (let x = 0; x < NS; x++) { const fx = x * k, x0 = floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % per; o[y * NS + x] += amp * mix(mix(g[a + x0], g[a + x1], sx), mix(g[b + x0], g[b + x1], sx), sy); } } }
    let lo = 9, hi = -9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < o.length; i++) d[i * 4 + c] = (o[i] - lo) / (hi - lo) * 255; }
  const r = rnd(303), n = 8, c = NS / n, px = [], py = []; for (let i = 0; i < n * n; i++) { px.push((i % n + .12 + r() * .76) * c); py.push((floor(i / n) + .12 + r() * .76) * c); }
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { let a = 1e9, b = 1e9, id = 0; const gx = floor(x / c), gy = floor(y / c); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = gx + i, cy = gy + j, k = (cy + n) % n * n + (cx + n) % n, dx = px[k] + (cx < 0 ? -NS : cx >= n ? NS : 0) - x, dy = py[k] + (cy < 0 ? -NS : cy >= n ? NS : 0) - y, q = dx * dx + dy * dy; if (q < a) { b = a; a = q; id = k; } else if (q < b) b = q; } d[(y * NS + x) * 4 + 2] = min(1, (Math.sqrt(b) - Math.sqrt(a)) / c) * 255; d[(y * NS + x) * 4 + 3] = id * 97 % 256; }
  noise = new THREE.DataTexture(d, NS, NS); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true; return noise;
}

const VS = 'out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const SUMS = `
  vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
  float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
  #define ss smoothstep`;

/* ---------- the stack ---------- */
const TILE_FS = `precision highp float; in vec2 vU; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform sampler2D nz; uniform int uL; ${SUMS}
  float A(vec2 p){ return texture(nz,p).r; } float B(vec2 p){ return texture(nz,p).g; } float K(vec2 p){ return texture(nz,p).b; }
  vec4 vor(vec2 x,vec2 n){ vec2 c=floor(x),f=x-c,id=vec2(0.); float a=9.,b=9.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 g=vec2(float(i),float(j)),q=mod(c+g,n),r=g+h2(q)*.8+.1-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=q; } else if(d<b) b=d; } return vec4(sqrt(a),sqrt(b)-sqrt(a),h2(id+7.)); }
  float gb(vec2 f,vec2 s){ vec2 e=min(f,1.-f)*s; return min(e.x,e.y); }
  // a sheet of small leaves (or needles, blades) for cards: each one an ellipse lying its own way, the topmost wins
  void main(){ vec2 u=vU; vec3 c=vec3(1.); float h=0.,r=.9,a=-1.; float n1=A(u*2.),n2=B(u*4.),n3=A(u*8.+.3);
    if(uL==0){ c*=.86+n1*.18+n2*.1; h=n3*.0015; r=.7+n1*.2; }
    else if(uL==1){ // brick: 60 courses, stretchers with a header now and then
      float R=60.,y=u.y*R+(n1-.5)*.35,w=floor(y); float x=u.x*18.+mod(w,2.)*.5; vec2 id=vec2(mod(floor(x),18.),mod(w,R)); vec2 f=vec2(fract(x),y-w); float d=gb(f,vec2(3.3,1.))+(n3-.5)*.12,m=ss(.03,.13,d); vec2 t=h2(id); float gone=step(.985,h1(id+3.));
      vec3 b=mix(vec3(.92,.43,.28),vec3(.62,.30,.23),t.x); b=mix(b,vec3(.42,.27,.24),step(.86,t.y)); b*=.72+.38*h1(id)+(n2-.5)*.5; c=mix(vec3(.92,.84,.72)*(.7+n2*.5),b,m*(1.-gone)); h=m*(1.-gone)*.006+(t.x-.5)*.0025+n3*.002; r=.9; }
    else if(uL==2){ float cr=(1.-ss(.0,.045,K(u*2.+n1*.06)))*ss(.5,.62,A(u+.37)); float chip=ss(.66,.70,n2*.7+n3*.3); c*=.86+n1*.22+(n2-.5)*.16; c*=1.-cr*.5; c=mix(c,vec3(.62,.55,.46),chip*.55); h=n1*.004+n3*.0015-cr*.006-chip*.004; r=.93; }
    else if(uL==3){ float R=14.,y=u.y*R,w=floor(y),f=y-w; float j=ss(.0,.05,min(f,1.-f)); vec2 t=h2(vec2(mod(w,R),3.)); float hole=ss(.70,.74,B(u*7.))*.8,st=ss(.45,.8,A(vec2(u.x*6.,u.y*.5+.2))); c*=.84+t.x*.12+n1*.16+(n3-.5)*.10; c*=1.-(1.-j)*.22-hole*.35-st*.16; h=t.y*.0025+j*.002-hole*.005+n3*.0015; r=.88; }
    else if(uL==4){ float R=22.,y=u.y*R,w=floor(y),f=y-w; vec2 t=h2(vec2(w,9.)); float x=u.x*2.+t.x,k=floor(x),e=min(fract(x),1.-fract(x))*8.; vec2 q=h2(vec2(w,mod(k,2.)+t.y*7.)); float gr=B(vec2(u.x*2.+q.x,u.y*24.+q.y)),fi=A(vec2(u.x*4.+q.y,u.y*48.)); float gap=ss(.0,.10,min(f,1.-f))*ss(0.,.04,e); c*=(.60+q.x*.55)*(.62+gr*.5+fi*.24); c=mix(c,vec3(dot(c,vec3(.4)))*vec3(.98,.95,.9),q.y*.55); c*=mix(.16,1.,gap); h=gap*.008+gr*.004+q.y*.003; r=.86; }
    else if(uL==5){ // pantiles: v runs up the slope, every row laps the one below
      float R=22.,y=u.y*R,w=floor(y),f=y-w,x=u.x*24.,k=floor(x),g=fract(x); vec2 id=vec2(k,w),t=h2(id); float curve=sin(g*3.14159),slip=step(.965,t.y); c=mix(vec3(.98,.42,.25),vec3(.62,.28,.19),t.x); c=mix(c,vec3(.36,.27,.22),step(.84,h1(id+5.))); c*=.7+.35*t.y+(n2-.5)*.4; float moss=ss(.56,.74,n1*.7+n3*.3); c=mix(c,vec3(.34,.36,.22),moss*.45); float lap=ss(0.,.16,f); c*=mix(.55,1.,lap)*(.72+.28*curve); c*=1.-slip*.8; h=(1.-f)*.010+curve*.009-slip*.012; r=.9; }
    else if(uL==6){ float w=sin(u.x*6.28318*26.); vec2 id=floor(u*vec2(2.,3.)),t=h2(id); float sx=min(fract(u.x*2.),1.-fract(u.x*2.)),sy=fract(u.y*3.),ru=ss(.48,.70,n1*.5+n2*.3+t.x*.22),st=ss(.5,.8,A(vec2(u.x*9.,u.y*.6))); c=vec3(.92,.96,.97)*(.72+t.y*.4+(n3-.5)*.1); c=mix(c,vec3(.72,.36,.18)*(.6+n2*.8),clamp(ru+st*.45,0.,1.)); c*=1.-.35*(1.-ss(.0,.05,sy)); c*=.9+.1*w; h=w*.010+(1.-sy)*.004; r=.62+ru*.3; }
    else if(uL==7){ vec4 v=vor(u*vec2(13.,19.)+(vec2(n1,n2)-.5)*.5,vec2(13.,19.)); float m=ss(.03,.16,v.y); c=mix(vec3(.92,.88,.80),vec3(.62,.60,.57),v.z)*(.66+v.w*.5+(n3-.5)*.3); c=mix(vec3(.50,.45,.37)*(.8+n2*.3),c,m); float li=ss(.6,.75,n1); c=mix(c,vec3(.55,.56,.42),li*.3); h=m*.014+v.w*.004+n3*.003; r=.92; }
    else if(uL==8){ vec4 v=vor(u*26.+(vec2(n1,n2)-.5)*1.2,vec2(26.)),q=vor(u*61.,vec2(61.)); c*=.66+n1*.3+n2*.3+(v.z-.5)*.25; float st=step(.9,q.w)*ss(.05,.2,q.y); c=mix(c,vec3(1.25,1.2,1.1),st*.6); c*=.62+.38*ss(.0,.25,v.y); h=ss(0.,.4,v.y)*.012+n2*.012+st*.004; r=.95; }
    else if(uL==9){ float a1=sin(u.x*6.28318*42.),b1=sin(u.y*6.28318*42.); c*=.82+.10*a1*b1+n1*.22-ss(.55,.8,n2)*.2; h=(a1*b1)*.0012+n1*.012+n2*.006; r=.96; }
    else if(uL==10){ // what a house leaves: lumps of masonry, single bricks, mortar dust
      vec4 v=vor(u*vec2(9.)+(vec2(n1,n2)-.5)*.7,vec2(9.)),q=vor(u*34.+(vec2(n2,n1)-.5)*.6,vec2(34.)); float big=step(.62,v.w)*ss(.05,.12,v.y); vec3 k=q.z<.44?mix(vec3(.88,.42,.28),vec3(.60,.32,.25),q.w):q.z<.8?vec3(.82,.76,.66)*(.7+q.w*.4):vec3(.5,.47,.43); float m=ss(.02,.14,q.y); k=mix(vec3(.62,.55,.46)*(.55+n3*.5),k,m); vec3 g=v.z<.4?vec3(.82,.46,.33):vec3(.90,.85,.76); c=mix(k*(.66+n1*.5),g*(.7+n2*.45),big); h=mix(m*.012+q.w*.008,.026+v.z*.010+n3*.004,big); c*=mix(.5,1.,mix(ss(0.,.14,q.y),1.,big)); r=.95; }
    else if(uL==11){ c*=.93+n1*.08+n2*.03; h=n1*.03+n2*.010+n3*.002; r=.85; }
    else if(uL==12){ float R=20.,y=u.y*R+(n1-.5)*.8,w=floor(y); float x=u.x*9.+mod(w,2.)*.5; vec2 f=vec2(fract(x),y-w); float d=ss(.0,.16,gb(f,vec2(2.2,1.))+(n3-.5)*.25),bare=ss(.55,.66,A(u+.6)*.7+n2*.3); float er=ss(.5,.8,A(vec2(u.x*5.,u.y*.7))); c*=.84+n1*.18+(n3-.5)*.14; c*=1.-er*.16; c*=mix(1.,mix(.62,.96,d)*(.86+.2*h1(vec2(mod(floor(x),9.),w))),bare); h=n1*.012+n3*.003+(d*.006-.006)*bare; r=.95; }
    else if(uL==13){ float s=B(vec2(u.x*22.,u.y*2.)),t=A(vec2(u.x*41.,u.y*3.+.4)),f=fract(u.y*6.+(n1-.5)*.5); c*=(.5+s*.6+t*.25)*mix(.66,1.,ss(0.,.3,f)); c=mix(c,vec3(.55,.55,.5),ss(.5,.75,n1)*.4); h=s*.014+(1.-f)*.012; r=.95; }
    else if(uL==14){ float ru=n1*.5+n2*.35+n3*.15; c=mix(vec3(.30,.24,.21),vec3(.70,.34,.17),ss(.32,.62,ru)); c=mix(c,vec3(.95,.52,.26),ss(.60,.76,ru)*.8); c*=.72+n3*.55; float dr=ss(.5,.8,A(vec2(u.x*8.,u.y*.8))); c*=1.-dr*.3; h=ru*.004; r=.84; }
    else if(uL==15){ float s=B(vec2(u.x*3.,u.y*16.)),t=A(vec2(u.x*5.,u.y*31.)); c*=.5+s*.6+t*.3; h=s*.012+t*.005; r=.94; }
    else { // cards
      a=0.; c=vec3(.72); vec2 p=u*2.-1.; r=.8;
      if(uL==16){ float an0=atan(p.y,p.x),edge=.68+.13*sin(an0*3.+1.)+.15*sin(an0*7.+2.); for(int k=0;k<4;k++){ float n=19.+float(k)*3.; vec2 x=u*n+float(k)*3.7,g=floor(x); for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 q=g+vec2(float(i),float(j)),t=h2(q+float(k)*17.),o=q+.5+(t-.5)*.9,e=x-o; vec2 at=(o-float(k)*3.7)/n*2.-1.; if(length(at)>min(.97,edge*(1.12-.35*t.x))||A(at*.42+float(k)*.23)<.40+.05*float(k)) continue; float an=6.283*h1(q+float(k)); e=mat2(cos(an),sin(an),-sin(an),cos(an))*e; float d=length(e/vec2(.66,.36)); if(d<1.){ a=1.; c=vec3(.42+.95*t.y*(.5+.25*float(k)))*(1.-.35*ss(.0,.06,abs(e.y))*.4)*mix(.72,1.1,float(k)/3.); h=float(k)*.01+e.y*.03; } } } }
      else if(uL==17){ float s=u.x; float w=(1.-s)*.85+.06; float y=p.y; for(int k=0;k<34;k++){ float t=float(k)/34.,sd=mod(float(k),2.)*2.-1.,l=((1.-t)*.85+.05)*(.8+.3*h1(vec2(float(k),1.))); vec2 o=vec2(t*.96,0.),d=normalize(vec2(.55,sd)); vec2 e=vec2(s*1.,y*1.)-o; float al=dot(e,d),ac=abs(dot(e,vec2(-d.y,d.x))); float nd=.045*(1.-.5*al/max(l,.01))*(.65+.35*sin(al*95.)); if(al>0.&&al<l&&ac<nd){ a=1.; c=vec3(.62+.5*h1(vec2(float(k),4.))+(n3-.5)*.5)*(.75+.4*al/l); h=.02-ac*.2; } } if(abs(y)<.02&&s<.9){ a=1.; c=vec3(.6,.45,.35); } }
      else if(uL==18){ float s=u.x,y=p.y; for(int k=0;k<44;k++){ float t=.10+float(k)/44.*.88,sd=mod(float(k),2.)*2.-1.,l=.86*sqrt(sin(min(1.,t*1.02)*3.0+.10))*(.85+.2*h1(vec2(float(k),2.))); vec2 d=normalize(vec2(.62,sd)),e=vec2(s,y)-vec2(t*.97,0.); float al=dot(e,d),ac=abs(dot(e,vec2(-d.y,d.x))); if(al>0.&&al<l&&ac<.022*(1.-.7*al/l)+.004){ a=1.; c=vec3(.66+.6*h1(vec2(float(k),6.))); h=.02; } } if(abs(y)<.022*(1.1-s)){ a=1.; c=vec3(1.25,1.1,.7); } }
      else { for(int k=0;k<46;k++){ float t=float(k)/46.; vec2 q=h2(vec2(float(k),8.)); float x0=.5+(t-.5)*.5,le=.45+q.x*.52,b=(t-.5)*1.1*(.5+q.y); float yy=u.y/le; if(yy<1.){ float x=x0+b*yy*yy*.55; if(abs(u.x-x)<.013*(1.-yy)+.004){ a=1.; c=vec3(.6+.6*q.y)*(.55+.6*yy); h=.01*q.x; } } } }
    }
    oA=vec4(sqrt(clamp(c*.5,0.,1.)),h); oB=vec4(r,a,0.,1.); }`;

function createStack(renderer, size, key) {
  const array = () => { const t = new THREE.WebGLArrayRenderTarget(size, size, DEPTH, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: min(4, renderer.capabilities.getMaxAnisotropy()) }); return t; };
  const A = array(), N = array(), raw = new THREE.WebGLRenderTarget(size, size, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), have = new Set();
  const o = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VS }, make = new THREE.ShaderMaterial({ ...o, uniforms: { nz: { value: noiseTexture() }, uL: { value: 0 } }, fragmentShader: TILE_FS });
  const colour = new THREE.ShaderMaterial({ ...o, uniforms: { a: { value: raw.textures[0] }, b: { value: raw.textures[1] } }, fragmentShader: 'precision highp float; in vec2 vU; out vec4 o; uniform sampler2D a,b; void main(){ vec4 q=texture(b,vU); o=vec4(texture(a,vU).rgb,q.g<0.?q.r:q.g); }' });
  const normal = new THREE.ShaderMaterial({ ...o, uniforms: { a: { value: raw.textures[0] }, uK: { value: 1 } }, fragmentShader: `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D a; uniform float uK; void main(){ vec2 t=1./vec2(textureSize(a,0)); float h=texture(a,vU).a,l=texture(a,vU-vec2(t.x,0.)).a,r=texture(a,vU+vec2(t.x,0.)).a,d=texture(a,vU-vec2(0.,t.y)).a,u=texture(a,vU+vec2(0.,t.y)).a; vec3 n=normalize(vec3((l-r)*uK,(d-u)*uK,1.)); float cav=clamp(.5+(h*4.-l-r-d-u)*uK*.35,0.,1.); o=vec4(n.xy*.5+.5,clamp(h*28.,0.,1.),cav); }` });
  const draw = flat(renderer);
  return { A, N, *need(key) {
    const list = [...COMMON, ...NEEDS[key]].filter(l => !have.has(l)); for (let i = 0; i < list.length; i++) { const l = list[i], last = i === list.length - 1; A.texture.generateMipmaps = N.texture.generateMipmaps = last; make.uniforms.uL.value = l; draw(make, raw); draw(colour, A, l); normal.uniforms.uK.value = size / SPAN[l] * .5 * 1.25; draw(normal, N, l); have.add(l); yield; } },
    dispose() { A.dispose(); N.dispose(); raw.dispose(); make.dispose(); colour.dispose(); normal.dispose(); draw.dispose(); } };
}
/** Draws one full sheet with nothing of the shadows or of the target in use touched. */
function flat(renderer) {
  const g = new THREE.BufferGeometry(), s = new THREE.Scene(), cam = new THREE.Camera(), m = new THREE.Mesh(g); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); m.frustumCulled = false; s.add(m);
  const f = (mat, to, layer = 0) => { m.material = mat; const sm = renderer.shadowMap, a = sm.autoUpdate, n = sm.needsUpdate, t = renderer.getRenderTarget(), c = renderer.autoClear; sm.autoUpdate = sm.needsUpdate = false; renderer.autoClear = false; try { renderer.setRenderTarget(to, layer); renderer.render(s, cam); } finally { renderer.setRenderTarget(t); sm.autoUpdate = a; sm.needsUpdate = n; renderer.autoClear = c; } };
  f.dispose = () => g.dispose(); return f;
}

/* ---------- the one material of everything that stands: layer, soot and cover (snow, dust, moss on what faces up) come with each corner ---------- */
const TANGENT = `mat3 gtTan(vec3 e,vec3 n,vec2 uv){ vec3 q0=dFdx(e),q1=dFdy(e); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,n),b=cross(n,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)),k=d==0.?0.:inversesqrt(d); return mat3(T*k,B*k,n); }`;
function landMaterial(u, leaf) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, side: THREE.DoubleSide }); if (leaf) m.defines = { ...m.defines, GT_LEAF: 1 };
  m.onBeforeCompile = q => { Object.assign(q.uniforms, u);
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mt; varying vec2 vT; varying vec3 vK,vGp,vGn;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=uv; vK=mt; vGp=position; vGn=normal;
      #ifdef USE_INSTANCING
        vGp=(instanceMatrix*vec4(position,1.)).xyz; vGn=mat3(instanceMatrix)*normal;
      #endif`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT; varying vec3 vK,vGp,vGn; uniform sampler2DArray uA,uN; uniform sampler2D uNz; uniform vec3 uCover,uDust; uniform float uDamp; uniform vec3 uHaze; float gtR; vec2 gtNxy; ${TANGENT}`)
      .replace('#include <map_fragment>', `
        float ly=floor(vK.x+.5); vec3 gn=normalize(vGn); 
        #ifdef GT_LEAF
          vec4 tx=texture(uA,vec3(vT,ly)); if(tx.a<.5) discard; diffuseColor.rgb*=tx.rgb*tx.rgb*2.; gtR=.75; gtNxy=vec2(0.);
        #else
          float side_=1.-smoothstep(.45,.75,abs(gn.y)); vec2 wp=side_>.5?vec2(vGp.x+vGp.z,vGp.y*.8):vGp.xz; vec4 wn=texture2D(uNz,wp*.23+vec2(.13,.4)); float wn2=texture2D(uNz,vGp.xz*.061+vGp.y*.05).g; float reveal=0.;
          if(ly==2.){ float q=wn.r*.62+wn.g*.38+vK.y*.22; reveal=smoothstep(.555,.575,q)*side_; if(reveal>.5) ly=1.; else diffuseColor.rgb*=1.-.35*smoothstep(.50,.555,q)*side_; } // plaster has come off the brick in patches
          vec4 tx=texture(uA,vec3(vT,ly)), nn=texture(uN,vec3(vT,ly)); vec3 tc=tx.rgb*tx.rgb*2.; if(reveal>.5) diffuseColor.rgb=vec3(.34); diffuseColor.rgb*=tc*(.72+.56*nn.a); gtR=tx.a; gtNxy=nn.xy*2.-1.;
          diffuseColor.rgb*=.80+.42*wn2; float drip=texture2D(uNz,vec2((vGp.x+vGp.z)*.9,vGp.y*.12+.3)).r; diffuseColor.rgb*=1.-side_*smoothstep(.48,.78,drip)*.42;
          float soot=clamp(vK.y*(.55+wn.g*1.1)-.1,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.015),soot*.86);
          diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(.6+wn.r*.6),side_*(1.-smoothstep(.0,.26,vGp.y+(wn.g-.5)*.2))*.42*step(-.02,vGp.y)); // splashed foot of a wall
          float cv=smoothstep(.40,.50,vK.z*.62+(wn.g-.5)*.55+(gn.y-1.)*.55+(nn.b-.5)*.12)*step(.02,vK.z); diffuseColor.rgb=mix(diffuseColor.rgb,uCover*(.86+wn.r*.25),cv); gtR=mix(gtR,.9,cv); gtNxy*=1.-cv*.7; gtR=clamp(gtR-uDamp*(.18+.22*wn2)*(1.-cv),.25,1.);
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gtR;')
      .replace('#include <normal_fragment_maps>', `
        #ifdef GT_LEAF
          normal=normalize(vNormal);
        #else
          { vec3 mp=vec3(gtNxy*1.5,0.); mp.z=sqrt(max(.05,1.-dot(gtNxy,gtNxy))); normal=normalize(gtTan(-vViewPosition,normal,vT)*mp); }
        #endif`)
      .replace('#include <opaque_fragment>', '{ float hd=length(max(max(vec2(-1.)-vGp.xz,vGp.xz-vec2(25.,17.)),0.)); outgoingLight=mix(outgoingLight,uHaze,smoothstep(1.,30.,hd)*.6); }\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'gt-land' + (leaf ? 1 : 0); return m;
}

/* ---------- the ground ---------- */
const GROUND = {
  // wet fields of early autumn: tired grass, brown soil where anything has driven, puddles
  trench: `
    float gp=A(p*.045)*.5+B(p*.13+.3)*.32+A(p*.42)*.18, bare=clamp(E.b+film*.55+(fine-.5)*.3,0.,1.), g=ss(.40,.56,gp+.12-bare*.62+(n2-.5)*.20);
    float tone=B(p*.19+.7), bl=HB(p*mat2(.98,.55,-.55,.98)+.2,4.); vec3 gr=mix(vec3(.098,.104,.044),vec3(.190,.168,.088),ss(.35,.72,tone*.7+n2*.3)); gr=mix(gr,vec3(.066,.078,.034),ss(.55,.75,B(p*.31))*.6); gr*=.45+1.05*bl;
    vec3 so=mix(vec3(.158,.120,.080),vec3(.098,.073,.049),ss(.35,.7,A(p*.27+.2)*.6+n1*.4)); so*=.62+.45*n2+.34*fine; vec4 ce3=peb(p*29.+jt); float st=step(.86,ce3.a)*ss(.12,.3,ce3.b); so=mix(so,vec3(.22,.20,.17),st*.5);
    c=mix(so,gr,g); h=mix(n1*.020+n2*.012+fine*.006,.020+bl*.026,g); ro=.93; wet=ss(.60,.72,A(p*.21+.55)*.55+n1*.25+E.g*.75-g*.35-.06)*(1.-g*.8); lift=0.;`,
  rime: `
    float sp=A(p*.05)*.45+B(p*.14+.3)*.33+A(p*.45)*.22, bare=clamp(E.b*.95+film*.30+pit*.4+(fine-.5)*.25,0.,1.), g=ss(.50,.62,sp*.55+bare*.62+(n2-.5)*.16);
    vec3 sn=mix(vec3(.60,.65,.72),vec3(.76,.79,.82),ss(.3,.7,A(p*.33)))*(.86+.16*n1+.06*fine); vec3 so=mix(vec3(.115,.088,.062),vec3(.068,.055,.044),n1)*(.6+.8*n2); vec3 gs=vec3(.20,.165,.095)*(.5+HB(p*mat2(.98,.55,-.55,.98)+.2,4.)); so=mix(so,gs,ss(.55,.7,B(p*.4))*.7);
    float mixy=ss(.36,.50,sp*.55+bare*.62+(n2-.5)*.16); sn=mix(sn,vec3(.40,.38,.36),mixy*.45); c=mix(sn,so,g); h=mix(.05+n1*.034+A(p*.9)*.05,n1*.02+fine*.008,g); ro=mix(.82,.93,g); wet=0.; lift=0.;`,
  tide: `
    float con=E.a; vec2 q=p*vec2(.5,.5); vec2 sl=fract(q),id=floor(q); float jo=min(min(sl.x,1.-sl.x),min(sl.y,1.-sl.y))*2.; float lum=.86+.22*h1(id)+(n1-.5)*.24+(fine-.5)*.10; float cr=(1.-ss(.0,.035,texture(nz,p*.13+n1*.03).b))*ss(.52,.66,B(p*.17));
    vec3 k=mix(vec3(.245,.235,.210),vec3(.180,.176,.160),ss(.4,.7,A(p*.12)))*lum; k*=1.-.45*(1.-ss(.0,.03,jo))-.45*cr; k=mix(k,vec3(.12,.095,.07),ss(.58,.72,B(p*.23+.4)*.7+n2*.3)*.5);
    float sg=ss(.47,.60,A(p*.06+.3)*.55+B(p*.19)*.3+film*.22+E.b*.5+(n2-.5)*.14); vec3 sa=mix(vec3(.36,.30,.205),vec3(.245,.20,.135),ss(.35,.7,A(p*.22+.6)))*(.78+.26*n2+.18*fine); float co=step(.74,cel.a)*ss(.12,.3,cel.b); sa=mix(sa,vec3(.52,.47,.40),co*.45*ss(.45,.6,n1));
    c=mix(k,sa,sg); h=mix(.02-(1.-ss(.0,.03,jo))*.012-cr*.014+fine*.003,.012+n1*.03+fine*.006+sin(p.y*9.+n1*9.)*.004,sg); ro=mix(.80,.92,sg); wet=ss(.62,.74,B(p*.16+.2)*.6+n1*.22+E.g*.7+pit*.35)*(1.-sg*.35); lift=0.;`,
  dune: `
    float sp=A(p*.05+.1)*.45+B(p*.15)*.35+A(p*.5)*.2, tr=clamp(E.b,0.,1.), g=ss(.46,.60,sp+tr*.28-film*.10+(n2-.5)*.12);
    float rp=sin((p.x*.55+p.y*1.0)*13.+A(p*.3)*14.+n1*3.)*.5+.5; vec3 sa=mix(vec3(.50,.375,.235),vec3(.42,.30,.175),ss(.3,.75,B(p*.11+.5)))*(.86+.14*n1+.10*fine); vec3 ha=mix(vec3(.37,.285,.185),vec3(.30,.235,.16),n1)*(.74+.30*n2+.22*fine); float pe=step(.62,cel.a)*ss(.08,.26,cel.b),pf=step(.72,ce2.a)*ss(.1,.3,ce2.b); ha=mix(ha,mix(vec3(.46,.40,.31),vec3(.20,.165,.13),cel.a*3.-2.),pe*.55); ha=mix(ha,vec3(.24,.19,.14),pf*.4);
    c=mix(sa,ha,g); h=mix(.02+rp*.016*(1.-tr)+n1*.012,n1*.012+pe*.012+pf*.006+fine*.006,g); ro=.94; wet=0.; lift=0.;`,
  pyre: `
    float con=ss(.46,.50,A(p*.045+.6)*.6+B(p*.12)*.4); vec2 q=p/vec2(1.55,1.55),sl=fract(q),id=floor(q); float jo=min(min(sl.x,1.-sl.x),min(sl.y,1.-sl.y))*1.55; float cr=(1.-ss(.0,.04,texture(nz,p*.12+n1*.04).b))*ss(.46,.62,B(p*.15+.2));
    vec3 k=vec3(.190,.180,.165)*(.82+.24*h1(id)+(n1-.5)*.3+(fine-.5)*.12)*(1.-.5*(1.-ss(.0,.022,jo)))*(1.-.5*cr); vec3 as=mix(vec3(.066,.064,.062),vec3(.098,.094,.088),ss(.35,.7,A(p*.2)))*(.74+.30*n2+.34*fine)*(1.-.45*cr);
    float di=ss(.50,.64,B(p*.09+.1)*.45+A(p*.3+.4)*.3+film*.36+E.b*.55+(n2-.5)*.2); vec3 du=mix(vec3(.185,.150,.118),vec3(.115,.095,.078),ss(.4,.7,n1))*(.62+.45*n2+.36*fine); float br=step(.78,cel.a)*ss(.08,.24,cel.b); du=mix(du,mix(vec3(.30,.14,.09),vec3(.33,.31,.28),step(.89,cel.a)),br*.7);
    c=mix(mix(as,k,con),du,di); h=mix(.014+con*.012-cr*.014-(1.-ss(.0,.022,jo))*.010*con+fine*.004,.012+n2*.02+br*.014+fine*.006,di); ro=mix(.84,.94,di); wet=ss(.62,.72,A(p*.17+.15)*.62+n1*.2+E.g*.75)*(1.-di*.6); float oil=ss(.64,.74,B(p*.26+.7)*.75+n1*.2)*(1.-di); c*=1.-oil*.55; lift=0.;`,
};
const SLOW = { // slow ground: churned mud, deep snow, drifted sand, ash. Never water
  trench: 'float ru=B(p*vec2(.35,1.5)+A(p*.4)*.35); sc=mix(vec3(.052,.038,.026),vec3(.105,.074,.047),ss(.3,.75,ru))*(.65+.5*n2+.25*fine); sh=ru*.10+n1*.035; sr=mix(.42,.86,ss(.38,.6,ru+n1*.2)); sw=ss(.60,.70,(1.-ru)*.62+A(p*.5)*.42)*.9;',
  rime: 'float dn=A(p*.36)*.6+B(p*.9)*.4; sc=vec3(.74,.785,.84)*(.90+.12*dn); sh=.08+dn*.13+n1*.03; sr=.84;',
  tide: 'float ru=B(p*vec2(.4,1.3)+A(p*.4)*.35); sc=mix(vec3(.070,.060,.044),vec3(.130,.108,.076),ss(.3,.75,ru))*(.65+.5*n2+.25*fine); sh=ru*.08+n1*.03; sr=mix(.36,.8,ss(.38,.6,ru+n1*.2)); sw=ss(.60,.70,(1.-ru)*.62+A(p*.5)*.42)*.8;',
  dune: 'float wv=sin((p.x*.5+p.y*1.05)*9.+A(p*.22)*15.+n1*1.5)*.5+.5; sc=mix(vec3(.47,.335,.19),vec3(.60,.45,.275),wv*.6+n1*.4)*(.94+.1*fine); sh=.03+wv*.045+A(p*.3)*.05; sr=.95;',
  pyre: 'float ru=B(p*.7)*.6+n1*.4; sc=mix(vec3(.050,.047,.045),vec3(.150,.143,.135),ss(.3,.75,ru))*(.6+.5*n2+.35*fine); sh=ru*.12+cel.b*.04; sr=.95;',
};
const ground = key => `precision highp float; in vec2 vU; layout(location=0) out vec4 oM; layout(location=1) out vec4 oR; uniform sampler2D nz,tD,tE,mA,mB; uniform vec4 uR; uniform vec2 uF; uniform float uIn; ${SUMS}
  float A(vec2 p){ return texture(nz,p).r; } float B(vec2 p){ return texture(nz,p).g; }
  // detail without the lumps of its own sheet: those would show where it repeats
  float HA(vec2 p,float l){ return clamp(.5+(texture(nz,p).r-textureLod(nz,p,l).r)*1.9,0.,1.); } float HB(vec2 p,float l){ return clamp(.5+(texture(nz,p).g-textureLod(nz,p,l).g)*1.9,0.,1.); }
  vec4 peb(vec2 p){ vec2 c=floor(p),o=h2(c),q=p-c-.5-(o-.5)*.5; float a=6.28*o.x; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); return vec4(o,max(0.,(.24+.2*o.y-length(q*vec2(1.,1.35)))*1.6),h1(c+3.)); }
  void main(){ vec2 p=uR.xy+vU*uR.zw; vec3 c; float h,ro,wet,lift,n1=HA(p*mat2(.35,.21,-.21,.35),5.),n2=HB(p*mat2(.71,-.60,.60,.71),5.),fine=HA(p*mat2(.62,.87,-.87,.62)+.4,4.); vec2 jt=(vec2(n1,n2)-.5)*.8; vec4 cel=peb(p*7.6+jt),ce2=peb(p*17.+jt);
    vec2 inside=step(vec2(0.),p)*step(p,vec2(${W}.,${H}.)); float in_=inside.x*inside.y; vec2 gv=p/vec2(${W}.,${H}.); vec4 a=texture(mA,gv)*uIn,mq=texture(mB,gv)*uIn;
    vec2 wob=(vec2(A(p*1.3),B(p*1.3+.5))-.5)*.10, f=mix(vU,1.-vU,uF), fw=f+wob/uR.zw*(1.-2.*uF); vec4 E=texture(tE,fw),D=texture(tD,f+wob*.16/uR.zw); float film=a.g,pit=a.b,occ=a.r; E.a=1.;
    ${GROUND[key]}
    // rubble and dust spilt at the foot of what stands
    { float sp=ss(.22,.58,film*1.15+(n2-.5)*.36+(B(p*.5)-.5)*.6)*(1.-step(${key === 'rime' ? '0.' : '9.'},pit)); vec3 rb=${{ trench: 'mix(vec3(.235,.195,.155),vec3(.30,.17,.12),step(.55,cel.a))', rime: 'mix(vec3(.30,.29,.29),vec3(.13,.10,.08),step(.5,cel.a))', tide: 'mix(vec3(.30,.27,.22),vec3(.20,.17,.14),step(.5,cel.a))', dune: 'mix(vec3(.44,.33,.21),vec3(.34,.25,.16),step(.5,cel.a))', pyre: 'mix(vec3(.20,.18,.165),vec3(.28,.15,.10),step(.55,cel.a))' }[key]}*(.55+.5*n2+.4*fine); float l=ss(.04,.2,cel.b); c=mix(c,rb*mix(.6,1.,l),sp*.85); h=mix(h,h*.4+l*.020+ce2.b*.010,sp); wet*=1.-sp*.7; }
    if(a.a>.0){ float w=a.a+(n1-.5)*.34+(B(p*.45)-.5)*.62,m=ss(.36,.56,w); vec3 sc=c; float sh=h,sr=ro,sw=0.; ${SLOW[key]} float rim=ss(.24,.42,w)*(1.-m); c=mix(c*(1.-rim*.3),sc,m); h=mix(h,sh,m)+rim*.02; ro=mix(ro,sr,m); wet=mix(wet,sw,m); }
    ${key === 'rime' ? `if(mq.g>.0){ float w=mq.g+(n1-.5)*.24+(A(p*.4)-.5)*.22,m=ss(.44,.50,w); float k1=texture(nz,p*.055+n2*.012).b,k2=texture(nz,p*.21+n1*.02).b; float ck=(1.-ss(.004,.022,k1))+(1.-ss(.0,.03,k2))*.45*ss(.5,.65,B(p*.2)); float bl=A(p*.09+.2)*.6+n1*.4,wind=ss(.50,.68,A(p*vec2(.10,.42)+.3)*.62+n1*.3+(1.-ss(.44,.8,w))*.35); vec3 ic=mix(vec3(.080,.112,.125),vec3(.185,.225,.235),bl); ic=mix(ic,vec3(.42,.47,.50),clamp(ck,0.,1.)*.75); ic=mix(ic,vec3(.62,.67,.73)*(.88+.14*n1),wind*.92); float rim=ss(.38,.46,w)*(1.-ss(.50,.58,w)); ic=mix(ic,vec3(.60,.64,.68),rim*.8); c=mix(c,ic,m); h=mix(h,.01+wind*.03-ck*.008+rim*.03,m); ro=mix(ro,mix(.16+n2*.1,.85,max(wind,rim)),m); wet*=1.-m; }` : ''}
    // what lies on it and what has been pressed into it
    c=mix(c,pow(D.rgb/max(D.a,.001),vec3(2.2))*(.72+.5*n2),D.a*(.86+.14*n1)); h+=(E.r-.5)*.36; ro=mix(ro,.9,D.a);
    float rm=ss(.30,.62,pit+(n1-.5)*.3)*(1.-uIn*0.); c*=1.-rm*${key === 'rime' ? '.25' : '.34'};
    wet=clamp(wet,0.,1.); float deep=ss(.35,.8,wet); c=mix(c*(1.-wet*.45),vec3(.040,.036,.028)+c*.12,deep*.85); ro=mix(ro,mix(.55,.07,deep),wet); h=mix(h,.006,deep*.92);
    c*=(1.-.52*ss(.05,.8,occ))*(1.-.16*ss(.1,.7,film)); 
    float hh=clamp(h*1.6+.35,0.,.9999); oM=vec4(c,1.); oR=vec4(floor(hh*255.)/255.,clamp(ro,.04,1.),fract(hh*255.),deep); }`;
const NORMAL_FS = `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D a; uniform float uK; float H(ivec2 p){ ivec2 s=textureSize(a,0); vec2 q=texelFetch(a,clamp(p,ivec2(0),s-1),0).rb; return q.x+q.y/255.; }
  void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec2 d=vec2(H(p-ivec2(1,0))-H(p+ivec2(1,0)),H(p-ivec2(0,1))-H(p+ivec2(0,1)))*uK; o=vec4(normalize(vec3(d,1.))*.5+.5,1.); }`;

const blur = (src, w, h, r, times) => { let a = src, b = new Float32Array(w * h); const lim = (v, m) => v < 0 ? 0 : v > m ? m : v;
  for (let t = 0; t < times; t++) for (let pass = 0; pass < 2; pass++) { const sx = pass ? w : 1, n = pass ? h : w, m = pass ? w : h, st = pass ? 1 : w; for (let j = 0; j < m; j++) { let s = 0; const o = j * st; for (let k = -r; k <= r; k++) s += a[o + lim(k, n - 1) * sx]; for (let i = 0; i < n; i++) { b[o + i * sx] = s / (2 * r + 1); s += a[o + min(n - 1, i + r + 1) * sx] - a[o + max(0, i - r) * sx]; } } const q = a; a = b; b = q; } return a; };
/** One picture of the ground. rect: x, y, w, h in cells. sheets: { D, E } canvases from groundsheet(). Its maps go to a floor material; run() works them out for a set of cells. */
export function createGround(renderer, key, rect, ppc, sheets, inside) {
  const w = rect[2] * ppc, h = rect[3] * ppc, o = { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: min(ppc > 100 ? 8 : 4, renderer.capabilities.getMaxAnisotropy()) }, rt = new THREE.WebGLRenderTarget(w, h, { ...o, count: 2 }), rn = new THREE.WebGLRenderTarget(w, h, o); rt.textures[0].colorSpace = THREE.SRGBColorSpace;
  const G = 8, gw = W * G, gh = H * G, a = new Uint8Array(gw * gh * 4), b = new Uint8Array(gw * gh * 4), small = d => { const t = new THREE.DataTexture(d, gw, gh); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }, tA = small(a), tB = small(b), cv = c => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.premultiplyAlpha = true; return t; }, tD = cv(sheets.D), tE = cv(sheets.E); tE.premultiplyAlpha = false; tD.colorSpace = THREE.NoColorSpace;
  const q = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VS }, mat = new THREE.ShaderMaterial({ ...q, uniforms: { nz: { value: noiseTexture() }, tD: { value: tD }, tE: { value: tE }, mA: { value: tA }, mB: { value: tB }, uR: { value: new THREE.Vector4(...rect) }, uF: { value: new THREE.Vector2() }, uIn: { value: inside ? 1 : 0 } }, fragmentShader: ground(key) });
  const nm = new THREE.ShaderMaterial({ ...q, uniforms: { a: { value: rt.textures[1] }, uK: { value: ppc / 1.6 / 2 } }, fragmentShader: NORMAL_FS }), draw = flat(renderer); let ready = '';
  return { maps: { map: rt.textures[0], normalMap: rn.texture, roughnessMap: rt.textures[1] },
    /** The sums for a set of cells, a slice at a time, so that run() has only the drawing left. */
    *ahead(tiles) {
      const id = tiles.join(''); if (id === ready) return; ready = ''; const grid = f => { const o = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) o[y * gw + x] = f(tiles[(y >> 3) * W + (x >> 3)]); return o; }, has = c => id.includes(c), none = new Float32Array(gw * gh);
      yield; const occ = grid(t => t === '#' || t === 'H' ? 1 : t === 'C' || t === 'W' ? .8 : t === 'x' ? .5 : 0), ao = blur(occ, gw, gh, 1, 2), film = blur(occ, gw, gh, 5, 2); yield; const pr = has('o') ? blur(grid(t => t === 'o' ? 1 : 0), gw, gh, 3, 2) : none, sl = has('~') ? blur(grid(t => t === '~' ? 1 : 0), gw, gh, 2, 2) : none, ic = has('i') ? blur(grid(t => t === 'i' ? 1 : 0), gw, gh, 2, 2) : none;
      for (let i = 0, j = 0; i < gw * gh; i++, j += 4) { a[j] = ao[i] * 255; a[j + 1] = film[i] * 255; a[j + 2] = pr[i] * 255; a[j + 3] = sl[i] * 255; b[j + 1] = ic[i] * 255; b[j + 3] = 255; } ready = id;
    },
    run(tiles, seed = 0) { for (const _ of this.ahead(tiles)); tA.needsUpdate = tB.needsUpdate = true; mat.uniforms.uF.value.set(seed & 1, seed >> 1 & 1); draw(mat, rt); draw(nm, rn); },
    /** The sheets are only needed while the picture is worked out. */
    settle() { tD.dispose(); tE.dispose(); },
    dispose() { rt.dispose(); rn.dispose(); tA.dispose(); tB.dispose(); tD.dispose(); tE.dispose(); mat.dispose(); nm.dispose(); draw.dispose(); } };
}

/* ---------- close-up detail of the ground, laid over the baked picture by the floor shader: R blades of grass, G soil and pebbles, B grains; mid grey changes nothing. One sheet spans TURF cells. ---------- */
export const TURF = 4.4;
export function turfTexture(size) {
  const S = size, k = S / 1024, layer = () => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S); return g; };
  let s = 77; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const wrap = (x, y, m, f) => { for (const a of x < m ? [0, S] : x > S - m ? [0, -S] : [0]) for (const b of y < m ? [0, S] : y > S - m ? [0, -S] : [0]) f(x + a, y + b); };
  const R = layer(), G = layer(), B = layer(); R.lineCap = 'round';
  for (let i = 0; i < 15000; i++) { // blades in tufts that lean the same way, dark ones first
    const t = i / 15000, x = r() * S, y = r() * S, a = 6.283 * (sin(x / S * 6.283 * 2 + 1) * .11 + sin(y / S * 6.283 * 3) * .09 + .62) + (r() - .5) * 1.9, l = (16 + r() * 30) * k, v = 40 + t * 130 + r() * 60 | 0, b = (r() - .5) * l * .5;
    R.lineWidth = (1.2 + r() * 1.7) * k; R.strokeStyle = `rgba(${v},${v},${v},.85)`; wrap(x, y, 50 * k, (x, y) => { R.beginPath(); R.moveTo(x, y); R.quadraticCurveTo(x + cos(a) * l * .5 - sin(a) * b, y + sin(a) * l * .5 + cos(a) * b, x + cos(a) * l, y + sin(a) * l); R.stroke(); }); }
  for (let i = 0; i < 9000; i++) { const x = r() * S, y = r() * S, q = (1.5 + r() * r() * r() * 15) * k, v = 74 + r() * 110 | 0, a = r() * 6.283, e = .55 + r() * .45; wrap(x, y, 24 * k, (x, y) => { G.fillStyle = 'rgba(30,30,30,.55)'; G.beginPath(); G.ellipse(x + q * .3, y + q * .35, q, q * e, a, 0, 6.3); G.fill(); G.fillStyle = `rgb(${v},${v},${v})`; G.beginPath(); G.ellipse(x, y, q, q * e, a, 0, 6.3); G.fill(); if (q > 4 * k) { G.fillStyle = 'rgba(255,255,255,.16)'; G.beginPath(); G.ellipse(x - q * .25, y - q * .28, q * .5, q * .35 * e, a, 0, 6.3); G.fill(); } }); }
  for (let i = 0; i < 26000; i++) { const x = r() * S, y = r() * S, q = (1 + r() * 2.2) * k, v = 84 + r() * 100 | 0; B.fillStyle = `rgba(${v},${v},${v},.7)`; wrap(x, y, 4 * k, (x, y) => B.fillRect(x, y, q, q)); }
  const [a, b, c] = [R, G, B].map(g => g.getImageData(0, 0, S, S).data), d = new Uint8Array(S * S * 4); for (const [q, o] of [[a, 0], [b, 1], [c, 2]]) { let m = 0; for (let i = 0; i < q.length; i += 4) m += q[i]; m = m / (S * S) - 128; for (let i = 0; i < q.length; i += 4) d[i + o] = max(0, min(255, q[i] - m)); }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Everything one renderer shares: the stack, the two materials of what stands and grows, and how leaves throw their shadow. */
export function createLand(renderer, quality, cuts, uHaze) {
  const stack = createStack(renderer, quality === 'low' ? 256 : 512), u = { uA: { value: stack.A.texture }, uN: { value: stack.N.texture }, uNz: { value: noiseTexture() }, uCover: { value: new THREE.Color() }, uDust: { value: new THREE.Color() }, uDamp: { value: 0 }, uHaze };
  const solid = cuts(landMaterial(u, false)), leaf = cuts(landMaterial(u, true)), leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  leafDepth.onBeforeCompile = q => { q.uniforms.uA = u.uA; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mt; varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=vec3(uv,mt.x);'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; uniform sampler2DArray uA;').replace('#include <map_fragment>', 'if(texture(uA,vec3(vT.xy,floor(vT.z+.5))).a<.5) discard;'); };
  return { stack, u, solid, leaf, leafDepth, need: key => stack.need(key), theme(t) { u.uCover.value.set(t.cover); u.uDust.value.set(t.foot); u.uDamp.value = t.damp || 0; }, dispose() { stack.dispose(); solid.dispose(); leaf.dispose(); leafDepth.dispose(); } };
}
