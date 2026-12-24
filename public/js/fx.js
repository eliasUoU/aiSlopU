// GRAVETREAD fx: pooled particles, shards, ground marks, lights, flames and ambience.
// Everything is allocated once in createFx() and reused; hot paths only touch typed arrays.
import * as THREE from 'three';
import { FOES, LIVERY, GRID_W, GRID_H, BLAST_R } from './const.js';
import { createShots } from './shots.js';

const { sin, cos, random, min, max, PI, hypot, abs, floor } = Math;
const rnd = (a, b) => a + (b - a) * random();
const TAU = PI * 2;

// Premultiplied blending lets glowing (alpha 0) and smoky (alpha > 0) things share one draw call.
const PREMUL = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false };
const OUT = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17; }`;
export { NOISE, OUT, PREMUL };

function quadGeo() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  return g;
}
function instAttr(g, name, n, size) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
  a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a;
}
function push(attr, count) { attr.clearUpdateRanges(); attr.addUpdateRange(0, count * attr.itemSize); attr.needsUpdate = true; }

const colorCache = new Map();
function lin(hex) { let c = colorCache.get(hex); if (!c) { c = new THREE.Color(hex); colorCache.set(hex, c); } return c; }
export function glowOf(k, slot) {
  if (k === 'p') return lin(LIVERY[slot >= 0 ? slot : 0].glow);
  return lin(FOES[k] ? FOES[k].glow : 0xffb060);
}

/* ---------- ground marks: persistent tread/scorch buffer sampled by the floor shader ----------
   R tread, G scorch, B spilt oil and worse, A heat where scorched, else the glow of a cloaked hull's tracks */
export function createDecals(ppc) {
  const rt = new THREE.WebGLRenderTarget(GRID_W * ppc, GRID_H * ppc, { depthBuffer: false, generateMipmaps: false });
  const MAX = 128, g = quadGeo();
  const iA = instAttr(g, 'iA', MAX, 4), iB = instAttr(g, 'iB', MAX, 4), iC = instAttr(g, 'iC', MAX, 4);
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec4 iA,iB,iC; varying vec2 vP; varying vec4 vC; varying vec2 vT; void main(){ vP=position.xy; vC=iC; vT=iB.zw;
      vec2 q=position.xy*iB.xy; float c=cos(iA.z),s=sin(iA.z); vec2 w=iA.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c);
      gl_Position=vec4(w/vec2(${GRID_W}.,${GRID_H}.)*2.-1.,0.,1.); }`,
    fragmentShader: `varying vec2 vP; varying vec4 vC; varying vec2 vT; ${NOISE}
      void main(){ float a; if(vT.x<.5){ // two belts of cleats
          float y=abs(vP.y); float belt=smoothstep(.42,.5,y)*(1.-smoothstep(.93,1.,y));
          float cl=.55+.45*smoothstep(.1,.3,abs(fract(vP.x*1.+.25)-.5)); a=belt*cl;
        } else if(vT.x>1.5&&vT.x<2.5){ // a splash: ragged pool, thrown fingers, loose drops
          float r=length(vP), an=atan(vP.y,vP.x); float f=vn(vec2(an*2.5+vT.y,vT.y*3.)); float reach=.3+.55*f*f*f+.16*vn(vP*5.+vT.y); a=1.-smoothstep(reach*.55,reach,r);
          float dr=vn(vP*13.+vT.y*7.); a=max(a,smoothstep(.80,.86,dr)*smoothstep(1.,.7,r)*.7);
        } else if(vT.x>4.5){ // a drag: wet strokes along the way he went
          float y=vP.y+.25*(vn(vec2(vP.x*2.,vT.y))-.5); a=(1.-smoothstep(.45,1.,abs(y)))*(1.-smoothstep(.55,1.,abs(vP.x)))*(.35+.9*smoothstep(.3,.65,vn(vec2(vP.x*1.2+vT.y,y*6.+vT.y))));
        } else if(vT.x>3.5){ // thrown out of one place: thin rays, then drops
          vec2 q=vec2(vP.x+1.,vP.y*1.05)*.5; float r=length(q), an=atan(q.y,q.x); float ray=vn(vec2(an*10.+vT.y,vT.y*2.)), cone=1.-smoothstep(.38,.78,abs(an)+.14*vn(vec2(r*7.,vT.y)));
          float root_=1.-smoothstep(.05,.3,r+.1*ray); a=max(cone*smoothstep(-.06,.10,ray*.95+.12-r)*(.75+.35*(1.-r)),root_*smoothstep(-.02,.06,q.x)); float dr=vn(vec2(an*15.+vT.y,r*13.+vT.y*3.)); a=max(a,cone*smoothstep(.74,.82,dr)*smoothstep(1.,.8,r)*.8);
        } else if(vT.x>2.5){ // a pool: slow, round-shouldered, finding the low places
          float r=length(vP), an=atan(vP.y,vP.x); float e=.62+.5*(vn(vec2(cos(an),sin(an))*1.7+vT.y)-.35)+.1*vn(vP*5.+vT.y); a=(1.-smoothstep(e*.86,e,r))*(.72+.28*smoothstep(e,e*.45,r));
        } else { float r=length(vP), an=atan(vP.y,vP.x); float n=vn(vec2(an*2.2+vT.y,vT.y))*.35+vn(vP*6.+vT.y)*.3;
          a=1.-smoothstep(.35,.95,r+n*.7-.12); }
        gl_FragColor=vC*a; }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  const fadeMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', uniforms: { uB: { value: 0 } }, fragmentShader: 'uniform float uB; void main(){ gl_FragColor=vec4(2.,0.,uB,4.)/255.; }', // spilt things dry up too, within a minute or two: the floor never fills with them
  });
  const fg = new THREE.PlaneGeometry(2, 2), fade = new THREE.Mesh(fg, fadeMat); fade.frustumCulled = false; fade.renderOrder = -1; scene.add(fade);
  const cam = new THREE.Camera();
  let n = 0, clock = 0, dirty = true, dry = 0;
  const add = (x, y, ang, w, h, type, seed, r, gr, b, a) => {
    if (n >= MAX) return; const i = n * 4;
    iA.array[i] = x; iA.array[i + 1] = y; iA.array[i + 2] = ang; iB.array[i] = w; iB.array[i + 1] = h; iB.array[i + 2] = type; iB.array[i + 3] = seed;
    iC.array[i] = r; iC.array[i + 1] = gr; iC.array[i + 2] = b; iC.array[i + 3] = a; n++;
  };
  const clearCol = new THREE.Color();
  return {
    texture: rt.texture,
    tread(x, y, ang, r, cloak) { add(x, y, ang, .1 * r / .42, r * .86, 0, 0, .88 + .12 * cloak, 0, 0, cloak); },
    scorch(x, y, r, heat, k = .9) { add(x, y, random() * TAU, r, r, 1, random() * 50, 0, k, 0, heat); },
    splash(x, y, r, k = 1) { add(x, y, random() * TAU, r * rnd(.9, 1.25), r, 2, random() * 50, 0, 0, k, 0); },
    pool(x, y, r, seed, k) { add(x, y, seed % TAU, r * 1.12, r * .96, 3, seed % 50, 0, 0, k, 0); },
    fan(x, y, ang, r, k) { add(x + cos(ang) * r, y + sin(ang) * r, ang, r, r * .9, 4, random() * 50, 0, 0, k, 0); },
    smear(x, y, ang, r, seed, k) { add(x, y, ang, r * 1.5, r, 5, seed % 50, 0, 0, k, 0); },
    wet(x, y, ang, r, k) { add(x, y, ang, .1 * r / .42, r * .86, 0, 0, 0, 0, k, 0); },
    clear() { dirty = true; n = 0; },
    render(renderer, dt) {
      clock += dt; const doFade = clock > .25 || dirty; // the very first pass too, so that its program is not linked mid-fight
      if (!n && !doFade && !dirty) return;
      const old = renderer.getRenderTarget(), ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.setRenderTarget(rt);
      if (dirty) { renderer.getClearColor(clearCol); const ca = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.clear(true, false, false); renderer.setClearColor(clearCol, ca); dirty = false; }
      fade.visible = doFade; if (doFade) { clock = 0; fadeMat.uniforms.uB.value = (dry = (dry + 1) % 3) ? 0 : 1; }
      g.instanceCount = n; if (n) { push(iA, n); push(iB, n); push(iC, n); }
      renderer.render(scene, cam);
      n = 0; renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh;
    },
    dispose() { rt.dispose(); g.dispose(); mat.dispose(); fg.dispose(); fadeMat.dispose(); },
  };
}

/* ---------- flat ground glyphs: glow pools, rings, dots, shock rings ---------- */
const G_POOL = 0, G_RING = 1, G_DOT = 2, G_SHOCK = 3, G_OWN = 4, G_EMBER = 5;
// p of G_DANGER: 0..1 of the fall; of G_CONE: half its angle; of G_TAR, G_COALS and G_SIGIL: a seed. ang turns G_LAND, G_CONE and G_SIGIL.
const G_DANGER = 6, G_LAND = 7, G_CONE = 8, G_TAR = 9, G_SIGIL = 10, G_COALS = 11, G_HOLD = 12; // p of G_HOLD: how full
function createGlyphs(MAX, xray) {
  const g = quadGeo(), iA = instAttr(g, 'iA', MAX, 4), iC = instAttr(g, 'iC', MAX, 4), iT = instAttr(g, 'iT', MAX, 3);
  const mat = new THREE.ShaderMaterial({ ...PREMUL, transparent: !xray, depthFunc: xray ? THREE.GreaterDepth : THREE.LessEqualDepth,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 } },
    vertexShader: `attribute vec4 iA,iC; attribute vec3 iT; varying vec2 vP; varying vec4 vC; varying vec3 vT;
      void main(){ vP=position.xy; vC=iC; vT=iT; gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+position.x*iA.w,iA.y,iA.z+position.y*iA.w,1.); }`,
    fragmentShader: `uniform float uT; varying vec2 vP; varying vec4 vC; varying vec3 vT; ${NOISE}
      float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
      float chalk(float r, float m, float w, float s){ vec2 q=vP/r; float j=vn(q*2.6+s*9.); float e=abs(r-m-(j-.5)*.05); float t=vn(q*17.+r*30.+s); return (1.-smoothstep(w*.55,w,e))*smoothstep(.16,.5,t+.16*j); } // a dry, hand-drawn ring
      void main(){ float r=length(vP); if(r>1.) discard; float a=0., dk=-1.; float an=atan(vP.y,vP.x); vec2 u=vec2(vP.x*cos(vT.z)+vP.y*sin(vT.z),vP.y*cos(vT.z)-vP.x*sin(vT.z));
        if(vT.x<.5){ a=(1.-r); a*=a; }
        else if(vT.x<1.5){ a=chalk(r,.82,.085,vT.y)+.12*(1.-r); }
        else if(vT.x<2.5){ a=1.-smoothstep(.55,1.,r); }
        else if(vT.x<3.5){ a=smoothstep(vT.y,.93,r)*(1.-smoothstep(.93,1.,r))*(.35+.9*vn(vP/r*5.+vT.y*3.)); }
        else if(vT.x<4.5){ float seg=smoothstep(.05,.12,abs(fract(an/${(PI / 2).toFixed(5)}+.5)-.5)); // two strokes, the inner one quartered
          a=max(chalk(r,.90,.075,vT.y),chalk(r,.74,.05,vT.y+4.)*seg); }
        else if(vT.x>5.5){
          if(vT.x<6.5){ // a bomb is coming: a scorched field, a toothed rim, and a second rim that closes on the middle as it falls
            float t=vT.y, w=.5+.5*sin(uT*(9.+t*26.)); float tooth=abs(fract(an/6.28318*16.)-.5)*2.; float rim=smoothstep(.80,.83,r)*(1.-smoothstep(.95,.98,r)); float teeth=step(.56+.24*(1.-tooth),r)*step(r,.81);
            float c=1.-t*.93; float close=1.-smoothstep(.035,.07,abs(r-c)); vec2 q=abs(vec2(vP.x+vP.y,vP.x-vP.y))*.7071; float x=(1.-smoothstep(.035,.06,min(q.x,q.y)))*step(r,.34);
            a=rim*(.9+.5*w)+teeth*.75+close*1.5+x*(1.+w)+(.10+.22*t*w)*step(r,.95); dk=(.30+.25*t)*step(r,.97)+.3*(rim+teeth)*(1.-w*.5); }
          else if(vT.x<7.5){ // your own bomb: four thin quarter strokes and a small cross, quite still
            float s=smoothstep(.10,.13,abs(fract(an/1.570796+.5)-.5)); a=(1.-smoothstep(.018,.04,abs(r-.93)))*s; vec2 q=abs(u); a=max(a,(1.-smoothstep(.018,.034,min(q.x,q.y)))*step(r,.16)*.9); a=max(a,(1.-smoothstep(.016,.032,min(q.x,q.y)))*step(.80,r)*step(r,.95)); a+=.05; dk=a*.35; }
          else if(vT.x<8.5){ // a wedge of light or heat on the ground
            float d=abs(atan(u.y,u.x)); a=(1.-smoothstep(vT.y*.55,vT.y,d))*(1.-smoothstep(.55,1.,r))*smoothstep(.0,.12,r)*(.75+.5*vn(vec2(d*9.,r*5.-uT*2.))); }
          else if(vT.x<9.5){ // tar: a lobed black puddle, wet along one side
            vec2 q=vP/max(r,.001); float e=.55+.55*(vn(q*2.2+vT.y)-.2); float b=1.-smoothstep(e*.9,e,r); a=b*smoothstep(.62,.8,vn(vP*3.4+vT.y*2.))*.5*(1.-r)+b*(1.-smoothstep(.0,.09,abs(r-e*.84)))*smoothstep(.1,.8,-vP.y+vP.x*.3)*.6; dk=b; }
          else if(vT.x<10.5){ // chalk on the floor: a broken circle, three strokes that miss the centre, a crescent and tally marks
            float n=.45+.75*vn(vP*15.+vT.y); a=(1.-smoothstep(.018,.045,abs(r-.9)))*step(.09,abs(fract(an/6.28318*3.+vT.z*.4)-.5)); vec2 v=u;
            for(int i=0;i<3;i++){ v=vec2(v.x*-.5-v.y*.866,v.x*.866-v.y*.5); a=max(a,1.-smoothstep(.014,.04,seg(v,vec2(-.62,.26),vec2(.80,.17)))); a=max(a,(1.-smoothstep(.014,.035,seg(v,vec2(.70,.0),vec2(.84,.0))))); }
            float m=length(u-vec2(.05,0.)); a=max(a,smoothstep(.17,.19,m)*(1.-smoothstep(.20,.22,r))); a*=n; }
          else if(vT.x>11.5){ // twelve strokes round a thing, chalked in one after the other while a hull waits
            float k=fract(an/6.28318+.25), i=floor(k*12.); float e=abs(fract(k*12.)-.5); float on=step((i+.5)/12.,vT.y+.0417); float b=smoothstep(.70,.73,r)*(1.-smoothstep(.90,.93,r)); a=b*(1.-smoothstep(.22,.30,e))*(on*1.05+.16); dk=b*(1.-smoothstep(.30,.42,e))*.55; }
          else { // coals lying about
            float n=vn(vP*7.+vT.y*3.), f=vn(vP*4.+vT.y+vec2(uT*.7,-uT*.5)); float b=smoothstep(1.,.3,r+(vn(vP*3.+vT.y)-.5)*.8); a=b*(smoothstep(.45,.75,n)*(.5+1.5*f)+.14); dk=b*.55*(1.-smoothstep(.45,.75,n)); }
          if(dk>=0.){ gl_FragColor=vec4(vC.rgb*a,clamp(dk*vC.a,0.,1.)); ${OUT} return; } }
        else { vec2 q=vP/r; float e=vn(q*3.1+vT.y), f=vn(vP*11.+vT.y+vec2(uT*.5,-uT*.35)), g=vn(vP*24.+vT.y*3.); float m=.84+(e-.5)*.09; // a ragged seam of coals, breathing
          float w=.045+.06*e; a=(1.-smoothstep(w*.5,w,abs(r-m)))*(.35+1.5*smoothstep(.42,.72,f))*smoothstep(.34,.56,g*.7+e*.45)+smoothstep(.5,.85,r)*(1.-smoothstep(.85,1.,r))*.26; }
        gl_FragColor=vec4(vC.rgb*a,vC.a*a); ${OUT} }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = xray ? -1 : 1;
  let n = 0;
  return {
    mesh, mat,
    add(type, x, h, y, size, c, k, p = .5, dark = 0, ang = 0) {
      if (n >= MAX || !(size > 0)) return; const i = n * 4;
      iA.array[i] = x; iA.array[i + 1] = h; iA.array[i + 2] = y; iA.array[i + 3] = size;
      iC.array[i] = c.r * k; iC.array[i + 1] = c.g * k; iC.array[i + 2] = c.b * k; iC.array[i + 3] = dark; iT.array[n * 3] = type; iT.array[n * 3 + 1] = p; iT.array[n * 3 + 2] = ang; n++;
    },
    flush(t) { mat.uniforms.uT.value = t; g.instanceCount = n; mesh.visible = n > 0; if (n) { push(iA, n); push(iC, n); push(iT, n); } n = 0; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

/* ---------- billboard particles (premultiplied: embers add, smoke covers) ---------- */
const S = 20; // stride: x y z  vx vy vz  life max  s0 s1  r g b  alpha  drag grav  stretch kind  seed floorBounce
const K_GLOW = 0, K_SMOKE = 1, K_WISP = 2, K_FLASH = 3;
// Drawn along their own direction: a bar of light, a chain of links, a tongue of fire (tip forward), a tin crow (its seed is how far the wings are up).
const K_BAR = 4, K_CHAIN = 5, K_TONGUE = 6, K_CROW = 7, NOW = 220; // NOW: sprites that last one frame, see P.now
function createParticles(MAX) {
  const d = new Float32Array(MAX * S), g = quadGeo(), ALL = MAX + NOW, im = new Float32Array(NOW * 12); let ni = 0;
  const iA = instAttr(g, 'iA', ALL, 4), iC = instAttr(g, 'iC', ALL, 4), iV = instAttr(g, 'iV', ALL, 4);
  const mat = new THREE.ShaderMaterial({ ...PREMUL,
    vertexShader: `attribute vec4 iA,iC,iV; varying vec2 vP; varying vec4 vC; varying float vK; varying float vS; varying float vL;
      void main(){ vP=position.xy; vC=iC; vS=fract(iV.w); vK=floor(iV.w); vL=1.;
        vec4 c=viewMatrix*vec4(iA.xyz,1.); vec2 v=(mat3(viewMatrix)*iV.xyz).xy; float l=length(v);
        vec2 q=position.xy; float s=iA.w;
        if(l>.0001){ vec2 t=v/l; q=t*position.x*(s+l)+vec2(-t.y,t.x)*position.y*s; vL=(s+l)/max(s,.0001); } else { float a=vS*6.283; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; vL=q.y; q*=s; }
        c.xy+=q; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `varying vec2 vP; varying vec4 vC; varying float vK; varying float vS; varying float vL; ${NOISE}
      void main(){ float r=length(vP), a;
        if(vK>3.5){ vec3 c=vC.rgb; float al=vC.a;
          if(vK<4.5){ float e=max(0.,(abs(vP.x)-1.)*vL+1.); a=pow(max(0.,1.-length(vec2(e,vP.y))),1.3)*1.4; al*=a; }
          else if(vK<5.5){ float u=vP.x*vL*.36, i=floor(u); vec2 q=vec2((fract(u)-.5)*2.,vP.y); float flat_=mod(abs(i),2.); float ring=flat_>.5?abs(length(q*vec2(1.,1.25))-.74)-.2:max(abs(q.y)-.2,abs(q.x)-1.); float side=flat_>.5?0.:0.;
            a=1.-smoothstep(.0,.1,ring+side); if(a<.02) discard; c*=.55+.7*smoothstep(.5,-.6,vP.y+q.x*.3); al=a*vC.a; }
          else if(vK<6.5){ float h=vP.x*.5+.5; float y=vP.y+(vn(vec2(h*3.-vS*31.,vS*57.))-.5)*1.1*h; float w=.78*sqrt(h*1.6)*pow(1.-h,.75)+.02; float z=abs(y)/w; a=(1.-smoothstep(.35,1.,z))*smoothstep(0.,.10,h)*1.25; c=mix(c,c*.6+vec3(1.,.72,.36)*length(c)*.62,(1.-smoothstep(0.,.6,z))*(1.-h)); al*=a; }
          else { float y=abs(vP.y), w=.24+.74*vS, x=vP.x; float body=length(vec2((x+.05)*1.5,y*6.)); float b=1.-smoothstep(.9,1.,body); b=max(b,1.-smoothstep(.13,.17,length(vec2(x-.60,y)))); b=max(b,step(.60,x)*step(x,.98)*(1.-smoothstep(.0,.03,y-(.98-x)*.22)));
            b=max(b,step(-.95,x)*step(x,-.5)*(1.-smoothstep(.0,.03,y-(-x-.38)*.36))); float ch=.34*(1.-.55*y/w), mid=.16-.55*y*y; float comb=.05*step(.35,y)*step(x,mid)*step(.5,fract(y*8.)); float wing=step(y,w)*(1.-smoothstep(ch-.03+comb*-1.,ch+comb*-1.,abs(x-mid+.06))); 
            a=max(b,wing); if(a<.02) discard; float lit=.5+.6*step(x,mid)*step(.12,y)+.5*b*step(y,.08); c*=lit; c+=vec3(3.,.5,.15)*(1.-smoothstep(.03,.06,length(vec2(x-.66,y-.07)))); al=a*vC.a; }
          gl_FragColor=vec4(c*a,al); ${OUT} return; }
        if(r>1.) discard;
        if(vK<.5){ a=1.-r; a=a*sqrt(a)*1.25; gl_FragColor=vec4(vC.rgb*a*mix(vec3(1.12,.72,.5),vec3(1.,1.12,1.25),a),0.)+vec4(0.,0.,0.,vC.a*a); ${OUT} return; } /* hot in the middle, red at the rim */ if(vK<1.5){ float n=vn(vP*1.7+vS*40.)*.62+vn(vP*4.1+vS*13.)*.38; a=smoothstep(1.,.25,r+(n-.5)*1.05); gl_FragColor=vec4(vC.rgb*a*(.62+.42*vL+.75*n),vC.a*a); ${OUT} return; } /* lit from above, dark in its folds */
        if(vK<2.5){ a=pow(1.-r,3.)+smoothstep(.3,.18,r)*1.6; }
        else { float an=atan(vP.y,vP.x); float sp=pow(abs(cos(an*3.+vS*9.)),7.); a=pow(1.-r,2.2)*2.+sp*pow(max(1.-r,0.),2.)*1.3; }
        gl_FragColor=vec4(vC.rgb*a,vC.a*a); ${OUT} }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  let n = 0, budget = 1;
  const P = {
    mesh, get count() { return n; }, setBudget(b) { budget = b; },
    now(kind, x, y, z, dx, dy, dz, s, c, k, alpha = 0, seed = 0) { if (ni >= NOW) return; const o = ni++ * 12; im[o] = x; im[o + 1] = y; im[o + 2] = z; im[o + 3] = s; im[o + 4] = c.r * k; im[o + 5] = c.g * k; im[o + 6] = c.b * k; im[o + 7] = alpha; im[o + 8] = dx; im[o + 9] = dy; im[o + 10] = dz; im[o + 11] = kind + min(.999, max(0, seed)); },
    add(kind, x, y, z, vx, vy, vz, life, s0, s1, c, k, alpha = 0, drag = 1, grav = 0, stretch = 0) {
      if (n >= MAX || (budget < 1 && random() > budget && kind !== K_FLASH && kind !== K_WISP && kind !== K_BAR)) return;
      const o = n++ * S;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = life; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1;
      d[o + 10] = c.r * k; d[o + 11] = c.g * k; d[o + 12] = c.b * k; d[o + 13] = alpha; d[o + 14] = drag; d[o + 15] = grav; d[o + 16] = stretch; d[o + 17] = kind; d[o + 18] = random() * .999; d[o + 19] = 0;
    },
    update(dt, t, ember) {
      const a = iA.array, c = iC.array, v = iV.array;
      for (let i = 0; i < n; i++) {
        let o = i * S;
        if ((d[o + 6] -= dt) <= 0) { n--; if (i < n) { d.copyWithin(o, n * S, n * S + S); } i--; continue; }
        const kind = d[o + 17], f = 1 - d[o + 6] / d[o + 7], dr = max(0, 1 - d[o + 14] * dt);
        d[o + 3] *= dr; d[o + 5] *= dr; d[o + 4] = d[o + 4] * dr - d[o + 15] * dt;
        if (kind === K_WISP) { // coals wandering upward
          const s = d[o + 18] * 40; d[o + 3] += sin(t * 2.3 + s) * 1.5 * dt; d[o + 5] += cos(t * 1.9 + s * 1.7) * 1.2 * dt;
          d[o + 19] += dt; if (d[o + 19] > .05) { d[o + 19] = 0; P.add(K_GLOW, d[o], d[o + 1], d[o + 2], rnd(-.1, .1), rnd(-.1, .15), rnd(-.1, .1), rnd(.4, .8), .05, .01, ember, 1.3); }
        }
        d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
        if (d[o + 1] < .03 && d[o + 15] > 0 && d[o] > 0 && d[o] < GRID_W) { d[o + 1] = .03; d[o + 4] *= -.4; d[o + 3] *= .6; d[o + 5] *= .6; }
        const j = i * 4, size = d[o + 8] + (d[o + 9] - d[o + 8]) * (kind === K_SMOKE ? 1 - (1 - f) * (1 - f) : f);
        const fade = kind === K_SMOKE ? min(1, f * 8) * (1 - f) : kind === K_WISP ? min(1, f * 6) * min(1, (1 - f) * 2.5) : (1 - f) * (1 - f * .3);
        a[j] = d[o]; a[j + 1] = d[o + 1]; a[j + 2] = d[o + 2]; a[j + 3] = size;
        c[j] = d[o + 10] * fade; c[j + 1] = d[o + 11] * fade; c[j + 2] = d[o + 12] * fade; c[j + 3] = d[o + 13] * fade;
        const st = d[o + 16]; v[j] = d[o + 3] * st; v[j + 1] = d[o + 4] * st; v[j + 2] = d[o + 5] * st; v[j + 3] = kind + d[o + 18];
      }
      for (let i = 0; i < ni; i++) { const o = i * 12, j = (n + i) * 4; for (let q = 0; q < 4; q++) { a[j + q] = im[o + q]; c[j + q] = im[o + 4 + q]; v[j + q] = im[o + 8 + q]; } }
      const m = n + ni; ni = 0; g.instanceCount = m; mesh.visible = m > 0; if (m) { push(iA, m); push(iC, m); push(iV, m); }
    },
    clear() { n = ni = 0; }, dispose() { g.dispose(); mat.dispose(); },
  };
  return P;
}

/* ---------- solid tumbling shards ---------- */
function createShards(MAX) {
  const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ roughness: .8, metalness: .05 });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const Q = 18, d = new Float32Array(MAX * Q); let n = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    mesh,
    add(x, y, z, vx, vy, vz, sx, sy, sz, c, life) {
      if (n >= MAX) return; const o = n++ * Q; const sh = rnd(.7, 1.15);
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = random() * 6; d[o + 7] = random() * 6; d[o + 8] = random() * 6;
      d[o + 9] = rnd(-11, 11); d[o + 10] = rnd(-11, 11); d[o + 11] = sx; d[o + 12] = sy; d[o + 13] = sz; d[o + 14] = life; d[o + 15] = c.r * sh; d[o + 16] = c.g * sh; d[o + 17] = c.b * sh;
    },
    update(dt) {
      const col = mesh.instanceColor.array;
      for (let i = 0; i < n; i++) {
        const o = i * Q; if ((d[o + 14] -= dt) <= 0) { n--; if (i < n) d.copyWithin(o, n * Q, n * Q + Q); i--; continue; }
        d[o + 4] -= 13 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; d[o + 6] += d[o + 9] * dt; d[o + 7] += d[o + 10] * dt;
        const rest = d[o + 12] * .5 + .01;
        if (d[o + 1] < rest) { d[o + 1] = rest; d[o + 4] = abs(d[o + 4]) > 1 ? -d[o + 4] * .35 : 0; d[o + 3] *= .55; d[o + 5] *= .55; d[o + 9] *= .5; d[o + 10] *= .5; if (!d[o + 4]) { d[o + 6] = 0; d[o + 9] = d[o + 10] = 0; } }
        const k = min(1, d[o + 14] * 1.6); e.set(d[o + 6], d[o + 7], d[o + 8] * (d[o + 9] ? 1 : 0)); q.setFromEuler(e); p.set(d[o], d[o + 1], d[o + 2]); s.set(d[o + 11] * k, d[o + 12] * k, d[o + 13] * k);
        m.compose(p, q, s).toArray(mesh.instanceMatrix.array, i * 16); col[i * 3] = d[o + 15]; col[i * 3 + 1] = d[o + 16]; col[i * 3 + 2] = d[o + 17];
      }
      mesh.count = n; mesh.visible = n > 0; if (n) { push(mesh.instanceMatrix, n); push(mesh.instanceColor, n); }
    },
    clear() { n = 0; }, dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}

/* ---------- candle flames and drifting dust: fully GPU animated ---------- */
function createFlames(MAX) {
  const g = quadGeo(), iA = instAttr(g, 'iA', MAX, 4), iC = instAttr(g, 'iC', MAX, 4);
  const mat = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uT: { value: 0 } },
    vertexShader: `attribute vec4 iA,iC; varying vec2 vP; varying vec3 vC; varying float vS; void main(){ vP=position.xy; vC=iC.rgb; vS=iC.w;
      vec4 c=viewMatrix*vec4(iA.x,iA.y,iA.z,1.); vec3 up=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)); 
      c.xyz+=vec3(1.,0.,0.)*position.x*iA.w*.62+normalize(up+vec3(0.,.55,0.))*(position.y+.62)*iA.w; c.z+=.12; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `uniform float uT; varying vec2 vP; varying vec3 vC; varying float vS; ${NOISE}
      void main(){ float h=vP.y*.5+.5; vec2 p=vP; float t=uT*2.6+vS*17.;
        p.x+=(vn(vec2(h*2.5-t*1.4,vS*9.))-.5)*1.1*h; float w=.62*sqrt(max(h*2.2,0.))*(1.-h)*1.35+.015; float d=abs(p.x)/w;
        float body=(1.-smoothstep(.35,1.,d))*smoothstep(0.,.08,h)*(1.-smoothstep(.72,1.,h+vn(vec2(t,vS))*.25));
        float core=(1.-smoothstep(0.,.7,d))*(1.-smoothstep(.2,.62,h)); float halo=pow(max(1.-length(vP*vec2(1.,.9)+vec2(0.,.25)),0.),2.)*.28;
        vec3 c=vC*(body*2.2+halo)+vec3(1.,.8,.5)*core*2.4; gl_FragColor=vec4(c,0.); ${OUT} }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4;
  return {
    mesh,
    set(list) { const n = min(MAX, list.length); for (let i = 0; i < n; i++) { const f = list[i], c = f.color; iA.array.set([f.x, f.y, f.z, f.s], i * 4); iC.array.set([c.r, c.g, c.b, random()], i * 4); }
      g.instanceCount = n; mesh.visible = n > 0; push(iA, n); push(iC, n); },
    tick(t) { mat.uniforms.uT.value = t; }, dispose() { g.dispose(); mat.dispose(); },
  };
}
function createDust(MAX) {
  const g = quadGeo(), iA = instAttr(g, 'iA', MAX, 4);
  for (let i = 0; i < MAX * 4; i++) iA.array[i] = random();
  const mat = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uMode: { value: 0 } },
    vertexShader: `attribute vec4 iA; uniform float uT,uMode; varying vec2 vP; varying float vA; varying float vH; void main(){ vP=position.xy; float s=iA.w;
      vec3 p=iA.xyz; float sp=mix(.025,.07,s); vH=0.; float size=mix(.018,.04,s*s);
      if(uMode>1.5){ vH=step(.72,s); sp*=mix(1.6,-1.7,vH); size*=mix(1.15,.9,vH); } else if(uMode>.5){ sp*=.5; }
      p.y=fract(p.y-uT*sp); p.x=fract(p.x+uT*.006+sin(uT*.3+s*20.)*.012); p.z=fract(p.z+sin(uT*.23+s*31.)*.012);
      vA=smoothstep(0.,.12,p.y)*smoothstep(1.,.8,p.y)*(.55+.45*sin(uT*(1.+s*2.)+s*50.));
      vec4 c=viewMatrix*vec4(p.x*32.-4.,p.y*7.,p.z*24.-5.,1.); c.xy+=position.xy*size; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `uniform vec3 uCol,uHot; varying vec2 vP; varying float vA,vH; void main(){ float r=length(vP); if(r>1.) discard; gl_FragColor=vec4(mix(uCol,uHot,vH)*(1.-r)*vA,0.); ${OUT} }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; g.instanceCount = MAX;
  return { mesh, set(col, hot, k, mode, frac) { mat.uniforms.uCol.value.set(col).multiplyScalar(k); mat.uniforms.uHot.value.set(hot).multiplyScalar(3); mat.uniforms.uMode.value = mode; g.instanceCount = floor(MAX * frac); },
    tick(t) { mat.uniforms.uT.value = t; }, dispose() { g.dispose(); mat.dispose(); } };
}

/* ---------- light pool: fixed count so shaders never recompile mid-fight ----------
   Lamps of the arena, the player's lantern, and three that go where they are needed most. flash(): a muzzle or a blast, takes the weakest at once. hold(): something that
   goes on shining (a burning hulk, a glowing shell, a boss about to strike); call it while it lasts, the strongest get what no flash is using. 'low' has none of the three.
   Every flash also leaves a soft glow on the ground, which is all that those get for whom no light is left. */
function createLights(scene, low, glow) {
  const nStatic = low ? 1 : 3, nMove = low ? 0 : 3, st = [], fl = [], held = new Map(), spare = [], GN = 14, glows = Array.from({ length: GN }, () => ({ t: 0, dur: 1, x: 0, y: 0, r: 1, k: 0, c: new THREE.Color() }));
  const mk = () => { const l = new THREE.PointLight(0xffffff, 0, 7, 2); l.castShadow = false; scene.add(l); return l; };
  for (let i = 0; i < nStatic; i++) st.push({ l: mk(), base: 0, seed: random() * 40 });
  const lantern = mk(); lantern.distance = 5.5;
  for (let i = 0; i < nMove; i++) fl.push({ l: mk(), t: 0, dur: 1, k: 0, on: null, v: 0 });
  const drop = (id, o) => { held.delete(id); spare.push(o); for (const f of fl) if (f.on === o) f.on = null; };
  return {
    setStatic(spots) { for (let i = 0; i < nStatic; i++) { const s = spots[i], o = st[i]; o.base = s ? s.k : 0; if (s) { o.l.position.set(s.x, s.y, s.z); o.l.color.set(s.color); o.l.distance = s.d || 8; } } },
    flash(x, h, y, c, k, dur, dist = 7) {
      let g = glows[0]; for (const q of glows) if (q.t < g.t) g = q; g.x = x; g.y = y; g.r = dist * .42; g.k = min(.5, .1 + k * .011) * (low ? 1.5 : 1); g.c.copy(c); g.t = g.dur = dur;
      let b = null, worst = k; for (const f of fl) if (f.v < worst) { worst = f.v; b = f; }
      if (!b) return; b.l.position.set(x, h, y); b.l.color.copy(c); b.l.distance = dist; b.k = b.v = k; b.t = b.dur = dur; b.on = null;
    },
    hold(id, x, h, y, c, k, dist = 5, flicker = 0) {
      if (!nMove) return; let o = held.get(id); if (!o) { if (held.size > 40) return; o = spare.pop() || { c: new THREE.Color(), seed: random() * 40 }; held.set(id, o); }
      o.x = x; o.h = h; o.y = y; o.c.copy(c); o.k = k; o.dist = dist; o.f = flicker; o.ttl = .22;
    },
    lantern(x, y, c, on) { lantern.position.set(x, 1.15, y); if (c) lantern.color.copy(c); lantern.intensity = on ? on : 0; },
    update(dt, t) {
      for (const o of st) o.l.intensity = o.base * (.82 + .12 * sin(t * 7.3 + o.seed) * sin(t * 3.1 + o.seed * 2) + .1 * sin(t * 13.7 + o.seed * 3));
      for (const [id, o] of held) if ((o.ttl -= dt) <= 0) drop(id, o);
      for (const f of fl) {
        if (f.t > 0) { f.t -= dt; const q = max(0, f.t / f.dur); f.v = f.k * q * q; f.l.intensity = f.v; continue; }
        let best = null; for (const o of held.values()) if ((!best || o.k > best.k) && !fl.some(g => g !== f && g.on === o)) best = o;
        if (best && best !== f.on && (!f.on || best.k > f.on.k * 1.4)) { if (f.v > 1 && f.on) { f.v *= max(0, 1 - dt * 12); f.l.intensity = f.v; continue; } f.on = best; f.v = 0; } // the old one goes out before the new one comes up
        const o = f.on; if (!o) { f.v *= max(0, 1 - dt * 12); f.l.intensity = f.v < .05 ? f.v = 0 : f.v; continue; }
        f.v += (o.k - f.v) * min(1, dt * 14); f.l.position.set(o.x, o.h, o.y); f.l.color.copy(o.c); f.l.distance = o.dist; f.l.intensity = f.v * (1 - o.f * (.5 + .5 * sin(t * 17 + o.seed) * sin(t * 7.7 + o.seed * 3)));
      }
      for (const g of glows) if (g.t > 0) { const q = g.t / g.dur; glow(g.x, g.y, g.r, g.c, g.k * q * q); g.t -= dt; }
    },
    clear() { for (const f of fl) { f.t = f.v = 0; f.on = null; f.l.intensity = 0; } for (const [id, o] of held) drop(id, o); for (const g of glows) g.t = 0; lantern.intensity = 0; },
    dispose() { for (const o of st) scene.remove(o.l); for (const f of fl) scene.remove(f.l); scene.remove(lantern); },
  };
}

/* ---------- facade ---------- */
export function createFx(scene, quality) {
  const low = quality === 'low';
  const parts = createParticles(low ? 700 : 1600), shards = createShards(low ? 90 : 220), glyphs = createGlyphs(520, false), xray = createGlyphs(140, true);
  const flames = createFlames(120), dust = createDust(260), decals = createDecals(low ? 40 : 72), lights = createLights(scene, low, (x, y, r, c, k) => glyphs.add(G_POOL, x, .032, y, r, c, k));
  parts.setBudget(low ? .55 : 1);
  scene.add(parts.mesh, shards.mesh, glyphs.mesh, xray.mesh, flames.mesh, dust.mesh);
  const C = { ember: lin(0xff8a35), hot: lin(0xffd9a0), white: lin(0xffffff), smoke: lin(0x2a241e), dust: lin(0x6d6150), bone: lin(0xb8a67c), iron: lin(0x3a332c), rust: lin(0x4e2c18), wood: lin(0x6b4a2c), stone: lin(0x6f6656), red: lin(0xff3322), teal: lin(0x58e0cf), blood: lin(0x4c0d09), flame: lin(0xff6a1c), char: lin(0x17130f) };
  // expanding rings (shockwaves), small fixed pool
  const RN = 24, rings = []; for (let i = 0; i < RN; i++) rings.push({ t: 0, dur: 1, x: 0, y: 0, h: 0, r0: 0, r1: 1, c: C.white, k: 0 });
  let ri = 0, trauma = 0, shakeOn = true, pools = [], theme = null, time = 0;
  const ring = (x, y, h, r0, r1, dur, c, k) => { const r = rings[ri = (ri + 1) % RN]; r.x = x; r.y = y; r.h = h; r.r0 = r0; r.r1 = r1; r.t = r.dur = dur; r.c = c; r.k = k; };
  const shake = v => { trauma = min(1, trauma + v); };

  function sparks(x, h, y, n, sp, c, dirA = null, spread = PI, up = 2.2) {
    for (let i = 0; i < n; i++) { const a = dirA === null ? random() * TAU : dirA + rnd(-spread, spread), v = sp * rnd(.35, 1);
      parts.add(K_GLOW, x, h, y, cos(a) * v, rnd(.2, 1) * up, sin(a) * v, rnd(.18, .5), .035, .012, c, 4, 0, 1.6, 9, .045); }
  }
  function embers(x, h, y, n, sp, c) {
    for (let i = 0; i < n; i++) { const a = random() * TAU, v = sp * random();
      parts.add(K_GLOW, x + cos(a) * .15, h, y + sin(a) * .15, cos(a) * v, rnd(.6, 2.6), sin(a) * v, rnd(.7, 1.9), rnd(.03, .06), .01, c, 3.5, 0, 1.5, -.35, .012); }
  }
  function smoke(x, h, y, n, r, size, life, c, alpha = .5, rise = .7) {
    for (let i = 0; i < n; i++) { const a = random() * TAU, v = r * rnd(.3, 1);
      parts.add(K_SMOKE, x + cos(a) * v * .25, h, y + sin(a) * v * .25, cos(a) * v, rnd(.3, 1) * rise, sin(a) * v, life * rnd(.6, 1.2), size * .4, size * rnd(1, 1.5), c, alpha * .55, alpha, 2.2, 0, 0); }
  }
  function debris(x, y, n, c, sp, long) {
    for (let i = 0; i < n; i++) { const a = random() * TAU, v = sp * rnd(.3, 1), l = long * rnd(.5, 1.2);
      shards.add(x + cos(a) * .2, rnd(.2, .6), y + sin(a) * .2, cos(a) * v, rnd(2, 5.5), sin(a) * v, l, rnd(.04, .08), rnd(.05, .12), c, rnd(1.6, 3.4)); }
  }
  function wisps(x, y, n, c) { for (let i = 0; i < n; i++) { const a = i / n * TAU + random(); parts.add(K_WISP, x + cos(a) * .22, rnd(.3, .6), y + sin(a) * .22, cos(a) * .5, rnd(.7, 1.5), sin(a) * .35, rnd(2, 3.6), rnd(.13, .2), .05, c, 1.7, 0, .5, -.25); } }
  function explosion(x, y, r, c, soot = 12) {
    parts.add(K_FLASH, x, .5, y, 0, 0, 0, .16, r * .9, r * 1.35, C.hot, 3.2);
    for (let i = 0; i < 12; i++) { const a = random() * TAU, v = r * rnd(.4, 2); parts.add(K_GLOW, x, .35, y, cos(a) * v, rnd(.3, 2.2), sin(a) * v, rnd(.25, .5), r * .18, r * .5, i & 1 ? C.ember : c, 1.15, 0, 3); }
    smoke(x, .4, y, soot, r * 1.7, r * .5, 1.5, C.smoke, .6, 1.3); embers(x, .4, y, 26, r * 1.7, C.ember); sparks(x, .4, y, 22, r * 5, C.hot, null, PI, 4);
    ring(x, y, .06, .2, r * 1.15, .38, C.hot, 1.6); lights.flash(x, 1.1, y, C.ember, 46 * r, .5, 5 + r * 3);
  }

  // wet places a tread can pick up, and the shove a kill of your own gives the eye
  const WN = 24, wetX = new Float32Array(WN), wetY = new Float32Array(WN), wetR = new Float32Array(WN), wetT = new Float32Array(WN).fill(-1e3); let wi = 0, gore = true;
  const soak = (x, y, r) => { wi = (wi + 1) % WN; wetX[wi] = x; wetY[wi] = y; wetR[wi] = r; wetT[wi] = time; };
  const punch = { t: 0, x: 0, y: 0, hold: 0, last: -9 };
  // iron scabbing off a plate: bright splinters, a few glowing, a chunk with weight
  function spall(x, h, y, n, sp, c, dir = null, long = .1) {
    for (let i = 0; i < n; i++) { const a = dir === null ? random() * TAU : dir + rnd(-.8, .8), v = sp * rnd(.4, 1); shards.add(x, h, y, cos(a) * v, rnd(1.5, 4.5), sin(a) * v, long * rnd(.5, 1.3), rnd(.02, .05), long * rnd(.3, .7), c, rnd(.9, 2)); }
    sparks(x, h, y, n + 4, sp * 1.6, C.hot, dir, dir === null ? PI : .7, 2.6);
  }

  let under = 0; // how dark the floor needs to be under a light shell
  const arms = createShots({ scene, parts, glyphs: { add: glyphs.add }, xray: { add: xray.add }, shards, lights, ring, shake, decals, sparks, embers, smoke, debris, spall, C, low, under: () => under,
    K: { GLOW: K_GLOW, SMOKE: K_SMOKE, FLASH: K_FLASH, BAR: K_BAR, CHAIN: K_CHAIN, TONGUE: K_TONGUE, CROW: K_CROW }, G: { POOL: G_POOL, RING: G_RING, DOT: G_DOT, DANGER: G_DANGER, LAND: G_LAND, CONE: G_CONE, TAR: G_TAR, SIGIL: G_SIGIL, COALS: G_COALS } });

  const blaze = (x, h, y, k) => lights.hold(floor(x + .5) * 99 + floor(y + .5), x, max(.8, h + .35), y, C.flame, min(34, k), 5.5, .5); // one light for one fire, however many tongues it has
  const fx = {
    C, decals, lights, ring, shake, debris, embers, smoke, sparks, spall,
    /* what the death scenes ask for */
    explosion(x, y, r, c, mode = 1) { explosion(x, y, r, c, mode === 1 ? 6 : 10); },
    jet(x, h, y, ang, k, up) { // one breath of a fire jet; call it while the jet lasts
      blaze(x, h, y, 26 * k);
      const cx = ang === null ? 0 : cos(ang) * 3.2 * k, cy = ang === null ? 0 : sin(ang) * 3.2 * k;
      for (let i = 0; i < 3; i++) parts.add(K_GLOW, x + rnd(-.04, .04), h, y + rnd(-.04, .04), cx * rnd(.6, 1.1) + rnd(-.3, .3), up * rnd(.7, 1.25), cy * rnd(.6, 1.1) + rnd(-.3, .3), rnd(.18, .34), .07 * k + .03, .2 * k, i ? C.flame : C.hot, i ? 1.3 : 1.1, 0, 2.4, 0, .03);
    },
    fire(x, h, y, k) { const s = .3 + .7 * min(1, k); parts.add(K_GLOW, x + rnd(-.1, .1) * s, h, y + rnd(-.1, .1) * s, rnd(-.12, .12), rnd(.7, 1.5) * s, rnd(-.12, .12), rnd(.22, .42), .13 * s * max(1, k), .03, random() < .3 ? C.hot : C.flame, 1.1 * s, 0, .6, 0, .05); if (random() < .12) embers(x, h, y, 1, .5, C.ember); },
    coal(x, h, y, k, s = 1) { blaze(x, h, y, 58 * k * s); glyphs.add(G_POOL, x, .03, y, .75 * s, C.flame, k); },
    fume(x, h, y, k, f) { parts.add(K_SMOKE, x + rnd(-.06, .06), h, y + rnd(-.06, .06), rnd(-.08, .12), rnd(.7, 1.1), rnd(-.12, .04), 1.1 + .9 * f, .06 + .05 * k, .2 + .26 * k, C.char, .2 + .3 * f, .16 + .34 * f, .35); },
    thud(x, y, r) { smoke(x, .06, y, 6, r * 2.2, r * .5, .7, C.dust, .4, .25); },
    spray(x, h, y, ang, n, r, seed) { // out of a hatch or a slit, dark, and down on the floor
      if (!gore) return;
      for (let i = 0; i < n; i++) { const a = ang + rnd(-.42, .42), v = r * rnd(1.1, 3.4); parts.add(K_SMOKE, x, h, y, cos(a) * v, rnd(.6, 2.6), sin(a) * v, rnd(.3, .6), rnd(.025, .055), .02, C.blood, 1, .95, .6, 8, .05); }
      decals.fan(x, y, ang, r * .62, .56);
    },
    pool(x, y, r, seed, k, last) { if (!gore) return; decals.pool(x, y, r, seed, k); if (last) soak(x, y, r); },
    smear(x, y, ang, r, seed) { if (gore) decals.smear(x, y, ang, r, seed, .5); },
    /** A man under the tracks: short, low, and over. The treads take it up in wade(). */
    crush(x, y, ang, seed) {
      fx.thud(x, y, .1); if (!gore) return;
      for (let i = 0; i < 6; i++) { const a = ang + rnd(-1.3, 1.3), v = rnd(.4, 1.3); parts.add(K_SMOKE, x, .06, y, cos(a) * v, rnd(.4, 1.3), sin(a) * v, rnd(.22, .4), rnd(.018, .034), .012, C.blood, 1, .95, .6, 8, .05); }
      decals.pool(x, y, .15, seed, .5); decals.smear(x + cos(ang) * .09, y + sin(ang) * .09, ang, .13, seed, .55); decals.fan(x, y, ang, .15, .42); decals.scorch(x, y, .13, 0, .45);
    },
    /** A man in the way of a shell, a flame or a saw: he bursts like a sack on a fence. Scraps of cloth and a short dark spray along dir, a flat mark, and over. */
    shred(x, y, h, dir, coat, seed) {
      fx.thud(x, y, .09); if (!gore) return; const ca = cos(dir), sa = sin(dir), n = low ? 5 : 8;
      for (let i = 0; i < n; i++) { const a = dir + rnd(-.7, .7), v = rnd(.8, 3.2); shards.add(x + rnd(-.05, .05), h + rnd(0, .14), y + rnd(-.05, .05), cos(a) * v, rnd(1.2, 3), sin(a) * v, rnd(.035, .075), rnd(.012, .03), rnd(.03, .06), i % 3 ? coat : C.blood, rnd(.8, 1.5)); }
      for (let i = low ? 5 : 9; i--;) { const a = dir + rnd(-.32, .32), v = rnd(1.2, 4.2); parts.add(K_SMOKE, x, h + .06, y, cos(a) * v, rnd(.3, 1.6), sin(a) * v, rnd(.2, .42), rnd(.02, .045), .014, C.blood, 1, .95, .6, 8, .05); }
      decals.pool(x + ca * .05, y + sa * .05, .13, seed, .5); decals.fan(x + ca * .08, y + sa * .08, dir, .24, .5);
    },
    /* a crate on fire: call it every frame while it burns. f: 0..1 of the way; it blackens, sinks a little, and is ash */
    crateFire(x, y, f, dt) {
      const k = min(1, f * 4) * (1 - .3 * f), top = .95 - .3 * f, tongue = (h, ox, oy, z) => parts.add(K_GLOW, x + ox, h, y + oy, rnd(-.15, .15), rnd(1.1, 2.1), rnd(-.15, .15), rnd(.24, .44), z * rnd(.7, 1.25) * k, .03, random() < .3 ? C.hot : C.flame, 1.15, 0, .8, 0, .04);
      blaze(x, top, y, 34 * k); glyphs.add(G_POOL, x, .03, y, 1.05, C.flame, .6 * k);
      for (let q = dt * (low ? 50 : 105) * k; random() < q; q--) { const a = rnd(-.42, .42), b = rnd(-.42, .42); if (random() < .6) tongue(top, a, b, .2); else if (random() < .6) tongue(rnd(.15, top), a, .52, .15); else tongue(rnd(.15, top), a > 0 ? .52 : -.52, b, .15); } // out of the top, and licking up the boards that are seen
      if (random() < dt * (low ? 8 : 15)) fx.fume(x, top + .3, y, k, .8);
      if (random() < dt * 9) embers(x, top, y, 1, .9, C.ember);
    },
    ashFall(x, y) { decals.scorch(x, y, .55, 0, .9); smoke(x, .2, y, low ? 5 : 9, 1.1, .4, 1.3, C.char, .5, .5); debris(x, y, 7, C.char, 1.5, .24); embers(x, .25, y, low ? 7 : 14, 1.1, C.ember); lights.flash(x, .8, y, C.ember, 16, .35, 4); },
    wade(e, x, y, a, r) { // treads carry it a hull's length or three, fading
      for (let i = 0; i < WN; i++) if (time - wetT[i] < 40 && hypot(x - wetX[i], y - wetY[i]) < wetR[i] * .7 + r * .5) { e.wet = 1; break; }
      if (e.wet > .12 && gore) { decals.wet(x, y, a, r, .12 + .36 * e.wet); e.wet *= .93; }
    },
    plate(x, y, a, off) { spall(x, .4, y, off ? 9 : 5, off ? 4 : 2.8, C.iron, a, off ? .2 : .12); shards.add(x, .45, y, cos(a) * 1.8, 3.6, sin(a) * 1.8, off ? .34 : .2, .05, off ? .3 : .16, C.rust, 3.2); parts.add(K_FLASH, x, .45, y, 0, 0, 0, .1, .45, .3, C.hot, 2); shake(off ? .16 : .08); },
    setGore(b) { gore = !!b; },
    kick(x, y) { if (!shakeOn || time - punch.last < .3) return; punch.last = time; punch.t = .22; punch.hold = .04; punch.x = x; punch.y = y; },
    hold(dt) { if (punch.hold <= 0) return dt; const h = min(dt, punch.hold); punch.hold -= h; return dt - h; }, // the instant of the hit hangs, for the eye only
    setTheme(th, flameList, poolList, spots) {
      theme = th; flames.set(flameList); pools = poolList; lights.clear(); lights.setStatic(spots);
      dust.set(th.dust, th.dustHot, th.dustK, th.dustMode, low ? .5 : 1);
    },
    clear() { arms.clear(); parts.clear(); shards.clear(); decals.clear(); lights.clear(); trauma = 0; wetT.fill(-1e3); punch.t = punch.hold = 0; for (const r of rings) r.t = 0; },
    setShake(b) { shakeOn = b; if (!b) trauma = 0; },
    glyph: glyphs.add, xray: xray.add, G_POOL, G_RING, G_DOT, G_SHOCK, G_OWN, G_EMBER, G_CONE, G_TAR, G_SIGIL, G_COALS, G_HOLD,
    trail: arms.trail, shell: arms.shell, coals: arms.coals, burning: arms.burning, aimBomb: arms.aimBomb, aimFire: arms.aimFire, track: arms.track, setUnder(k) { under = k; },
    chimney(x, y, c) { parts.add(K_SMOKE, x, .6, y, rnd(-.1, .1), .6, rnd(-.1, .1), 1.1, .05, .22, C.smoke, .12, .34, 1); if (random() < .22) parts.add(K_GLOW, x, .6, y, rnd(-.2, .2), .9, rnd(-.2, .2), .6, .025, .005, c, 2.5); },
    dustAt(x, y) { parts.add(K_SMOKE, x, .06, y, rnd(-.2, .2), .18, rnd(-.2, .2), .7, .07, .2, C.dust, .09, .15, 1); },
    crateBreak(x, y) { debris(x, y, 14, C.wood, 3.6, .42); debris(x, y, 6, C.bone, 3, .22); smoke(x, .3, y, 7, 1.4, .4, 1.1, C.dust, .45, .8); shake(.12); },
    event(ev, own) {
      const { x, y } = ev; if (ev.r !== undefined && !(ev.r > 0)) ev = { ...ev, r: undefined };
      arms.event(ev);
      switch (ev.e) {
        case 'fire': arms.fire(ev, own.slot, own.me); break;
        case 'bounce': arms.bounce(ev, own.slot); break;
        case 'fizzle': arms.fizzle(ev); break;
        case 'mine': smoke(x, .06, y, 5, .6, .2, .6, C.dust, .35, .2); ring(x, y, .05, .1, .45, .3, C.ember, .5); break;
        case 'beep': ring(x, y, .05, .15, .75, .35, C.red, 1.1); break;
        case 'boom': { const r = ev.r || BLAST_R; explosion(x, y, r * .85, C.ember); ring(x, y, .3, .3, r, .5, C.ember, .9); debris(x, y, 9, C.stone, 4, .14); decals.scorch(x, y, r * .8, .9); shake(r < 1.3 ? .3 : .5); arms.burst(ev); break; }
        case 'crate': fx.crateBreak(x, y); break;
        case 'hit': { const c = glowOf(ev.k, ev.slot), boss = FOES[ev.k]?.boss; let px = x, py = y, a = null; // a boss is wide: chip the edge that faces the nearest open side
          if (boss) { a = random() * TAU; px += cos(a) * .55; py += sin(a) * .55; }
          spall(px, .5, py, boss ? 12 : 8, 3.6, C.iron, a, boss ? .16 : .11); spall(px, .5, py, 4, 3, C.rust, a, .16); if (boss) for (let i = 0; i < 3; i++) shards.add(px, .7, py, cos(a) * rnd(1, 2.4), rnd(3, 5), sin(a) * rnd(1, 2.4), rnd(.2, .34), .06, rnd(.14, .24), C.iron, rnd(2.4, 3.6));
          sparks(px, .5, py, 14, 4.5, C.hot, a, a === null ? PI : 1, 3); parts.add(K_FLASH, px, .6, py, 0, 0, 0, .12, .7, .4, c, 2); smoke(px, .5, py, 3, .6, .25, .7, C.smoke, .45); lights.flash(px, 1.2, py, C.hot, 24, .2, 6); shake(boss ? .26 : .22); break; }
        case 'die': { // the blast itself is the death scene's; this is the strike, the scrap and the scar
          const c = glowOf(ev.k, ev.slot), boss = FOES[ev.k]?.boss, small = ev.k === 'j', r = boss ? 2.3 : small ? .6 : .95;
          if (ev.k === 'm') { for (let i = 0; i < 2; i++) debris(x, y, 7, i ? C.rust : C.wood, 4.4 - i, .17 - i * .05); decals.scorch(x, y, .8, 0, .9); break; } // staves; the powder brings its own blast
          if (small) { explosion(x, y, .55, c, 5); debris(x, y, 7, C.iron, 4.5, .13); debris(x, y, 5, C.rust, 3.5, .1); decals.scorch(x, y, .5, 0, .7); shake(.18); break; }
          spall(x, .5, y, boss ? 14 : 8, 4.5, C.iron, null, .13); debris(x, y, boss ? 18 : 7, C.iron, boss ? 5 : 3.6, .2); debris(x, y, boss ? 8 : 4, C.rust, 3.4, .17);
          parts.add(K_FLASH, x, .6, y, 0, 0, 0, .1, .7, .4, c, 2.4); decals.scorch(x, y, r * .85, 0, .92); shake(boss ? .6 : ev.k === 'p' ? .5 : .32); if (boss) ring(x, y, .1, .4, 3.4, .6, C.hot, .6); break; }
        case 'clang': spall(x, .5, y, 4, 2.6, C.iron, ev.a ?? null, .07); sparks(x, .5, y, 14, 5, C.hot, ev.a ?? null, .8, 1.6); parts.add(K_FLASH, x, .5, y, 0, 0, 0, .12, .4, .55, lin(0xffdca8), 2); lights.flash(x, .8, y, lin(0xffdca8), 9, .15, 4); break;
        case 'toll': { const c = glowOf(ev.k || 'y'); ring(x, y, .08, .6, 5.5, .9, c, 1.5); ring(x, y, .4, .4, 3.4, .7, c, 1); ring(x, y, .7, .3, 2.2, .5, C.white, .5); lights.flash(x, 1.6, y, c, 60, .6, 9); shake(.3); break; }
        case 'phase': { const c = own.k ? glowOf(own.k) : C.ember; embers(x, .6, y, 40, 3, c); smoke(x, .4, y, 12, 2.2, .8, 1.6, C.smoke, .6); ring(x, y, .1, .5, 5, .8, c, 1.8); lights.flash(x, 1.6, y, c, 70, .8, 10); shake(.6); break; }
        case 'hatch': { const c = lin(FOES.i.glow); smoke(x, .3, y, 6, .8, .3, .8, C.bone, .4); sparks(x, .4, y, 10, 2.4, c); debris(x, y, 5, C.bone, 2.4, .14); ring(x, y, .05, .1, .8, .35, c, 1); break; }
        case 'win': for (let i = 0; i < 60; i++) parts.add(K_GLOW, rnd(1, 23), rnd(0, .8), rnd(1, 15), 0, rnd(.5, 1.6), 0, rnd(1.5, 3.4), rnd(.04, .08), .01, C.hot, 2, 0, .2, -.2); break;
      }
    },
    update(dt, t) {
      time = t; arms.update(dt, t); parts.update(dt, t, C.ember); shards.update(dt); lights.update(dt, t); flames.tick(t); dust.tick(t);
      for (let i = 0; i < pools.length; i++) { const p = pools[i]; glyphs.add(G_POOL, p.x, p.y, p.z, p.s, p.color, p.k * (.86 + .14 * sin(t * 9 + i * 7) * sin(t * 4.1 + i * 3))); }
      for (const r of rings) if (r.t > 0) { r.t -= dt; const f = 1 - max(0, r.t) / r.dur, e = 1 - (1 - f) * (1 - f) * (1 - f); glyphs.add(G_SHOCK, r.x, r.h, r.y, r.r0 + (r.r1 - r.r0) * e, r.c, r.k * (1 - f), .74 + .16 * f); }
      if (punch.hold <= 0) punch.t = max(0, punch.t - dt); glyphs.flush(t); xray.flush(t); trauma = max(0, trauma - dt * 1.5);
    },
    applyShake(cam, t) {
      if (punch.t > 0) { const k = punch.t / .22, z = .02 * k * k; cam.position.x += (punch.x - cam.position.x) * z; cam.position.y -= cam.position.y * z; cam.position.z += (punch.y - cam.position.z) * z; }
      if (!shakeOn || trauma <= 0) return; const s = trauma * trauma;
      cam.position.x += s * .55 * (sin(t * 71) + sin(t * 43.7 + 2)) * .5; cam.position.y += s * .4 * sin(t * 59 + 1); cam.position.z += s * .5 * (sin(t * 65 + 4) + sin(t * 37)) * .5; cam.rotation.z += s * .012 * sin(t * 47);
    },
    dispose() { arms.dispose(); for (const o of [parts, shards, glyphs, xray, flames, dust]) { scene.remove(o.mesh); o.dispose(); } decals.dispose(); lights.dispose(); },
  };
  return fx;
}
