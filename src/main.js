import * as THREE from 'three';
import gsap from 'gsap';

/* ───────────── Destinations ─────────────
   sky: three light gradient stops · tone: the city's colour, used in the banner and motion trails · text: a softer readable shade of it · accent: the shaded side of the banner letters.
   Everything else (font, sizes, slots) is shared, so every slide matches. */
const TOUR = [
  { name:'Paris', country:'France', img:'paris', sky:['#fbd9e8','#fffaf8','#ffd6d2'], tone:'#e0609a', text:'#a5406e', accent:'#b01e56',
    line:'Café mornings, long museum afternoons and a tower that sparkles after dark.',
    places:[['eiffel','Eiffel Tower','Opened 1889'],['notredame','Notre-Dame','Begun 1163'],['arc','Arc de Triomphe','Finished 1836']] },
  { name:'New York', country:'United States', img:'newyork', sky:['#d2defd','#fbfbff','#e2d8fd'], tone:'#5b7ff0', text:'#4d63b8', accent:'#1f3fc4',
    line:'Bridges at sunrise, skyline at sunset and a different city on every block.',
    places:[['liberty','Statue of Liberty','Dedicated 1886'],['empire','Empire State Building','Opened 1931'],['brooklyn','Brooklyn Bridge','Opened 1883']] },
  { name:'London', country:'United Kingdom', img:'london', sky:['#c9ecdf','#fafffc','#d9f1d3'], tone:'#22a083', text:'#22735e', accent:'#07614a',
    line:'River walks, old stone and the best people-watching from the top deck.',
    places:[['bigben','Big Ben','Ringing since 1859'],['eye','London Eye','Opened 2000'],['towerbridge','Tower Bridge','Opened 1894']] },
  { name:'Dubai', country:'United Arab Emirates', img:'dubai', sky:['#ffe8b4','#fffcf3','#ffd8b8'], tone:'#ea9420', text:'#95591a', accent:'#a83a05',
    line:'Desert light, impossible towers and an island shaped like a palm.',
    places:[['burj','Burj Al Arab','Opened 1999'],['museum','Museum of the Future','Opened 2022'],['palm','Palm Jumeirah','Begun 2001']] },
  { name:'Sydney', country:'Australia', img:'sydney', sky:['#c6e5fd','#f8feff','#c2f0ea'], tone:'#2796dd', text:'#276a9c', accent:'#045c9c',
    line:'Ferries, white sails and a swim before breakfast.',
    places:[['tower','Sydney Tower','Opened 1981'],['harbour','Harbour Bridge','Opened 1932'],['opera','Opera House','Opened 1973']] },
];
const N = TOUR.length, IMAGES = window.TOUR_IMAGES, FONT = '"Gloock",Georgia,serif';
const MOVE = 2.1, REST = 4.8;                                  // seconds
const $ = s => document.querySelector(s);
const clamp = (v,a=0,b=1) => Math.min(b,Math.max(a,v)), lerp = (a,b,t) => a+(b-a)*t, seg = (t,a,b) => clamp((t-a)/(b-a));
const wrap = i => (i%N+N)%N;
const orbitEase = gsap.parseEase('power3.inOut'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ───────────── Stage: one world unit is one CSS pixel at z = 0 ───────────── */
THREE.ColorManagement.enabled = false;
const renderer = new THREE.WebGLRenderer({ canvas:$('#stage'), antialias:true, powerPreference:'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.sortObjects = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40,1,10,8000);
let W=1, H=1, BOX=1, tall=false, CITY={x:0,y:0}, SLOTS=[], sharp=1;
const shared = { uView:{value:new THREE.Vector2()}, uTime:{value:0} };
const mat = (vertexShader,fragmentShader,uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms:{...uniforms,...shared}, transparent:true, depthTest:false, depthWrite:false, side:THREE.DoubleSide,
  blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor });   // premultiplied
const add = (geo,m,order) => { const o = new THREE.Mesh(geo,m); o.frustumCulled=false; o.renderOrder=order; scene.add(o); return o; };

/* Background: a plain three-stop gradient; the next one glides across it as one soft front */
const c3 = h => new THREE.Color(h);
const sky = add(new THREE.PlaneGeometry(2,2), mat(
  `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  `varying vec2 v; uniform vec3 uA[3],uB[3]; uniform float uMix,uDir,uTime; uniform vec2 uView,uSheen;
   vec3 paint(vec3 c[3],vec2 p){ vec3 k=mix(c[2],c[0],smoothstep(.0,1.05,p.y*.82+(1.-p.x)*.22)); float d=length((p-vec2(.52,.46))*vec2(uView.x/uView.y,1.)*vec2(.72,1.)); vec3 o=mix(c[1],k,smoothstep(.0,.62,d)); float satin=pow(.5+.5*sin((p.x*1.1+p.y*.9)*4.2-uTime*.22+uSheen.x),6.); return o+(1.-o)*satin*.20; }
   void main(){ float x=uDir>0.?v.x:1.-v.x; float m=smoothstep(0.,1.,(uMix*1.9-(1.-x)-.10*sin(v.y*3.+uMix*2.))/.9);
     vec3 c=mix(paint(uA,v),paint(uB,v),m); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/160.; gl_FragColor=vec4(c,1.); }`,
  { uA:{value:TOUR[0].sky.map(c3)}, uB:{value:TOUR[0].sky.map(c3)}, uMix:{value:0}, uDir:{value:1}, uSheen:{value:new THREE.Vector2()} }), 0);

/* City: a mosaic. At rest it is the untouched picture; in motion each tile peels off,
   streams sideways in a twisting ribbon, and the next city is laid tile by tile. */
const RICH = `vec3 rich(vec3 c,float a){ float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.20); return clamp((c-.5*a)*1.07+.515*a,0.,a); }
  float gloss(vec2 v,float t){ float d=v.x+v.y*.45-mix(-.35,1.8,t); return (exp(-d*d*110.)*.34+exp(-pow(d+.16,2.)*900.)*.26)*step(.001,t)*step(t,.999); }`;
const COLS=72, ROWS=48;
const mosaic = new THREE.InstancedBufferGeometry(); { const p=new THREE.PlaneGeometry(1,1); mosaic.index=p.index; mosaic.setAttribute('position',p.attributes.position);
  const cell=new Float32Array(COLS*ROWS*2), rnd=new Float32Array(COLS*ROWS*3);
  for(let i=0;i<COLS*ROWS;i++){ cell[i*2]=(i%COLS+.5)/COLS; cell[i*2+1]=(Math.floor(i/COLS)+.5)/ROWS; for(let k=0;k<3;k++) rnd[i*3+k]=Math.random(); }
  mosaic.setAttribute('aCell',new THREE.InstancedBufferAttribute(cell,2)); mosaic.setAttribute('aRnd',new THREE.InstancedBufferAttribute(rnd,3)); mosaic.instanceCount=COLS*ROWS; }
const cityVert = `
  attribute vec2 aCell; attribute vec3 aRnd; varying vec2 v; varying float vW,vLit;
  uniform vec2 uSize,uView,uTilt; uniform vec3 uAt; uniform float uT,uDir,uIn,uRipple,uMirror; const vec2 G=vec2(${COLS}.,${ROWS}.);
  mat3 turn(vec3 a,float t){ a=normalize(a); float s=sin(t),c=cos(t),o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }
  void main(){
    float lead=uDir>0.?aCell.x:1.-aCell.x;
    float delay=lead*.60+aRnd.x*.16+(uIn>.5?aCell.y:1.-aCell.y)*.24;
    float T=clamp((uT-delay*.52)/.48,0.,1.);
    float w=uIn>.5?pow(1.-T,3.2):pow(T,2.6), side=uIn>.5?uDir:-uDir;
    vec2 c=(aCell-.5)*uSize; float a=w*5.2*uDir, r=c.y*mix(1.,.5,w)+(aRnd.z-.5)*uSize.y*.55*w;
    float body=uIn>.5?pow(1.-uT,3.):uT*uT*uT; vec3 p=vec3(c.x*(1.+w*.55)+side*body*uView.x*.20+side*w*(uView.x*(1.0+aRnd.x*.3)), r*cos(a)+sin(w*3.1416)*uSize.y*.16*(uIn>.5?1.:-1.), r*sin(a)*1.5+w*(aRnd.y-.35)*420.);
    float s=mix(1.,.62,smoothstep(0.,.45,w)), rot=smoothstep(0.,.9,w)*(aRnd.y*7.+3.);
    vec3 q=vec3(position.xy*uSize/G*s,0.); q=turn(vec3(aRnd.xy-.5,.25)+vec3(0.,.35,0.),rot)*q;
    p+=q; vec2 e=p.xy/uSize; p.z+=uRipple*46.*sin(length(e)*13.-(1.-uRipple)*11.)*(1.-w);
    if(uMirror>.5) p.y=-p.y-uSize.y*.985;
    float cx=cos(uTilt.x),sx=sin(uTilt.x),cy=cos(uTilt.y),sy=sin(uTilt.y);
    p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy); p=vec3(p.x,p.y*cx-p.z*sx,p.y*sx+p.z*cx);
    v=aCell+position.xy/G; vW=w; vLit=abs(cos(rot));
    gl_Position=projectionMatrix*viewMatrix*vec4(p+uAt,1.); }`;
const cityFrag = `varying vec2 v; varying float vW,vLit; uniform sampler2D uMap; uniform float uGloss,uMirror; ${RICH} void main(){ vec4 c=texture2D(uMap,v); if(c.a<.004) discard; float m=smoothstep(0.,.12,vW);
   c.rgb=rich(c.rgb,c.a); c.rgb*=mix(1.,.82+.30*vLit,m); c.rgb+=c.a*m*pow(vLit,18.)*.42; c.rgb+=gloss(v,uGloss)*c.a;
   gl_FragColor=c*(1.-smoothstep(.80,1.,vW))*(uMirror>.5?.26*pow(1.-smoothstep(0.,.27,v.y),1.5):1.); }`;
const cities = [0,1,2,3].map(n=>add(mosaic, mat(cityVert,cityFrag,{ uMap:{value:null}, uSize:{value:new THREE.Vector2()}, uAt:{value:new THREE.Vector3()}, uTilt:{value:new THREE.Vector2()}, uT:{value:0}, uDir:{value:1}, uIn:{value:0}, uRipple:{value:0}, uGloss:{value:0}, uMirror:{value:n>1?1:0} }), n>1?7:20));   // 2 and 3 are the reflections

/* Soft contact shadows */
const shadowMat = () => mat(`varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  `varying vec2 v; uniform float uA; uniform vec3 uInk; void main(){ float a=pow(max(0.,1.-length(v)),1.7)*uA; gl_FragColor=vec4(uInk*a,a); }`, { uA:{value:0}, uInk:{value:c3('#3a2a2c')} });
const flat = new THREE.PlaneGeometry(1,1), cityShadow = add(flat,shadowMat(),8);

/* Under each landmark: a soft pool of white light and a faint reflection, the same floor the city stands on */
const poolFrag = `varying vec2 v; uniform float uA; void main(){ float d=length(v*2.-1.), a=pow(max(0.,1.-d),1.5)*uA; gl_FragColor=vec4(a); }`;
/* Places: three small pieces. Each takes a lap round the stage and turns into the next city's place mid-spin */
const placeVert = `varying vec2 v; uniform float uSkew; void main(){ v=uv; vec3 p=position; p.x+=uSkew*(uv.y-.5)*(uv.y+.2); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const trailVert = `attribute float aK; varying float k; void main(){ k=aK; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const TR = 30;
const places = [0,1,2].map(i=>{
  const mesh = add(new THREE.PlaneGeometry(1,1,1,14), mat(placeVert,`varying vec2 v; uniform sampler2D uMap; uniform float uA; ${RICH} void main(){ vec4 c=texture2D(uMap,v); c.rgb=rich(c.rgb,c.a); gl_FragColor=c*uA; }`,{ uMap:{value:null}, uSkew:{value:0}, uA:{value:1} }), 30);
  const g = new THREE.BufferGeometry(), k = new Float32Array((TR+1)*2), idx=[];
  for(let j=0;j<=TR;j++){ k[j*2]=k[j*2+1]=j/TR; if(j<TR) idx.push(j*2,j*2+1,j*2+2,j*2+1,j*2+3,j*2+2); }
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((TR+1)*6),3)); g.setAttribute('aK',new THREE.BufferAttribute(k,1)); g.setIndex(idx);
  const trail = add(g, mat(trailVert,`varying float k; uniform float uA; uniform vec3 uTone; void main(){ float a=pow(1.-k,1.6)*uA; gl_FragColor=vec4(uTone*a,a); }`,{ uA:{value:0}, uTone:{value:new THREE.Color()} }), 9);
  const pool = add(flat,mat(`varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,poolFrag,{ uA:{value:0} }),7);
  const mirror = add(mesh.geometry,mat(placeVert,`varying vec2 v; uniform sampler2D uMap; uniform float uA; void main(){ gl_FragColor=texture2D(uMap,v)*uA*pow(1.-smoothstep(0.,.30,v.y),1.4); }`,{ uMap:{value:null}, uSkew:{value:0}, uA:{value:0} }),8);
  return { pool, mirror, mesh, trail, hot:0, shadow:add(flat,shadowMat(),8) };
});

/* Banner: same font, same size, same place on every slide. Between slides it rolls round a drum */
const letterGeo = new THREE.PlaneGeometry(1,1,16,1);
const letterVert = `varying vec2 v; varying float vF; uniform vec2 uBox; uniform float uX,uY,uShift,uDrum,uR; void main(){ v=uv; float x=uX+position.x*uBox.x+uShift, t=x/uR; vec3 d=vec3(sin(clamp(t,-1.9,1.9))*uR,0.,(cos(clamp(t,-1.9,1.9))-1.)*uR*.9);
   vec3 p=mix(vec3(x,0.,0.),d,uDrum); vF=mix(1.,smoothstep(-.05,.55,cos(clamp(t,-3.,3.))),uDrum); gl_Position=projectionMatrix*viewMatrix*vec4(p.x,uY+position.y*uBox.y,p.z-2.,1.); }`;
const letterFrag = `varying vec2 v; varying float vF; uniform sampler2D uMap,uSoft; uniform vec2 uBox; uniform vec3 uInk,uTop; uniform float uShine,uLean; void main(){
   float a=texture2D(uMap,v).a; if(a*vF<.004) discard; vec2 e=uBox.y*.018/uBox;
   vec2 n=vec2(texture2D(uSoft,v-vec2(e.x,0.)).a-texture2D(uSoft,v+vec2(e.x,0.)).a, texture2D(uSoft,v-vec2(0.,e.y)).a-texture2D(uSoft,v+vec2(0.,e.y)).a)*2.6;   // rounded edge, from a blurred copy
   float lit=dot(n,normalize(vec2(-.45+uLean,.85))), y=smoothstep(.06,.94,v.y);
   vec3 c=mix(uTop,uInk,clamp(-lit,0.,1.)*.25); float w=clamp(lit,0.,1.)*.75, d=v.x*.75+v.y*.5-uShine; w=max(w,exp(-d*d*26.)*.7);   // lit edge and light sweep
   c=mix(c,vec3(1.),w); a*=vF*mix(mix(.13,.36,y),.85,w); gl_FragColor=vec4(c*a,a); }`;
let words = [];
function buildWords() {
  words.flat().forEach(l=>{ scene.remove(l.mesh); l.mesh.material.uniforms.uMap.value.dispose(); l.mesh.material.uniforms.uSoft.value.dispose(); l.mesh.material.dispose(); });
  const m = document.createElement('canvas').getContext('2d'); m.font=`400 100px ${FONT}`; if('letterSpacing' in m) m.letterSpacing='0px';
  const widths = TOUR.map(d=>[...d.name.toUpperCase()].map(ch=>ch===' '?24:m.measureText(ch).width-1.5));
  const size = Math.min((tall?.94:.90)*W/Math.max(...widths.map(w=>w.reduce((a,b)=>a+b,0)))*100, H*.42), cap = size*m.measureText('H').actualBoundingBoxAscent/100;
  const mid = H/2-(tall?H*.105:H*.125)-cap/2, k = Math.min(devicePixelRatio,1.5);
  words = TOUR.map((d,wi)=>{ const total=widths[wi].reduce((a,b)=>a+b,0)*size/100; let x=-total/2; const out=[];
    [...d.name.toUpperCase()].forEach((ch,i)=>{ const w=widths[wi][i]*size/100; if(ch!==' '){ const bw=w+size*.1, bh=cap*1.14, c=document.createElement('canvas'); c.width=Math.ceil(bw*k); c.height=Math.ceil(bh*k);
        const q=c.getContext('2d'); q.scale(k,k); q.font=`400 ${size}px ${FONT}`; q.fillText(ch,size*.05,bh/2+cap/2);
        const soft=document.createElement('canvas'); soft.width=Math.ceil(c.width/3); soft.height=Math.ceil(c.height/3); const z=soft.getContext('2d'); z.filter=`blur(${size*k*.0085}px)`; z.drawImage(c,0,0,soft.width,soft.height);
        const [t,ts]=[c,soft].map(src=>{ const t=new THREE.CanvasTexture(src); t.generateMipmaps=false; t.minFilter=THREE.LinearFilter; t.premultiplyAlpha=true; renderer.initTexture(t); return t; });
        const mesh=add(letterGeo,mat(letterVert,letterFrag,{ uMap:{value:t}, uSoft:{value:ts}, uInk:{value:c3(d.accent)}, uTop:{value:c3(d.tone)}, uShine:{value:-2}, uLean:{value:0}, uBox:{value:new THREE.Vector2(bw,bh)}, uX:{value:x+w/2}, uY:{value:mid}, uShift:{value:0}, uDrum:{value:0}, uR:{value:W*.56} }),5);
        mesh.visible=false; out.push({mesh,u:mesh.material.uniforms}); } x+=w; }); return out; });
}

/* ───────────── Layout: the same slots on every slide ───────────── */
const tex = {};
const fit = (key,mw,mh) => { const i=tex[key].image, s=Math.min(mw/i.width,mh/i.height); return [i.width*s,i.height*s]; };
const placeSize = key => { const i=tex[key].image, a=i.width/i.height, box=BOX;  // equal visual weight, whatever the shape
  const h=Math.min(box*1.17,box*.90/Math.sqrt(a)), w=Math.min(h*a,box*1.10); return [w,w/a]; };
const citySize = i => tall?fit(TOUR[i].img,W*.92,H*.36):fit(TOUR[i].img,W*.50,H*.585);
function layout() {
  W=innerWidth; H=innerHeight; tall=W/H<.9; shared.uView.value.set(W,H);
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3.4e6/(W*H)))*sharp); renderer.setSize(W,H,false);
  const D=Math.max(W,H)*1.25; camera.aspect=W/H; camera.fov=2*Math.atan(H/2/D)*180/Math.PI; camera.position.z=D; camera.updateProjectionMatrix();
  BOX = tall?Math.min(W*.25,H*.118):Math.min(W*.142,H*.248);        // size of one place
  CITY = tall?{x:0,y:H*.115}:{x:0,y:-H*.015};
  SLOTS = (tall?[[.18,.602],[.50,.602],[.82,.602]]:[[.135,.42],[.850,.290],[.862,.652]]).map(([x,y])=>({x:(x-.5)*W,y:(.5-y)*H}));
  buildWords();
  document.querySelectorAll('.tag').forEach((t,i)=>{ t.style.left=SLOTS[i].x+W/2+'px'; t.style.top=H/2-SLOTS[i].y+BOX*.56+H*(tall?.008:.016)+'px'; });
}

/* ───────────── The move ─────────────
   Every object is a pure function of S.p (0 → 1), so the same move can play, be dragged by hand, or run back. */
const S = { cur:-1, to:0, dir:1, p:0, busy:false };
const mouse = { x:0,y:0,sx:0,sy:0,px:-9999,py:-9999 };
function orbit(i,s) {                          // one full lap on a tilted ring, starting and ending in the slot
  const o=SLOTS[i], ox=o.x-CITY.x, oy=o.y-CITY.y, sg=Math.sign(ox)||1, r=Math.max(Math.abs(ox),W*.30), a=-S.dir*s*Math.PI*2, m=Math.sin(Math.PI*clamp(s)), rr=lerp(Math.abs(ox),r,m);
  const z=Math.sin(a)*rr*sg*(tall?.9:.78); return { x:CITY.x+(ox===0?Math.sin(a)*rr:sg*rr*Math.cos(a)), y:CITY.y+oy*lerp(1,.30,m)-z*.20, z };
}
function show(mesh,key) { const t=tex[key]; if(mesh.material.uniforms.uMap.value!==t) mesh.material.uniforms.uMap.value=t; }
function render() {
  const t=shared.uTime.value, {p,dir}=S, moving=p>0||S.cur<0, A=S.cur, B=S.to;
  const u=sky.material.uniforms, from=TOUR[A<0?B:A].sky, to=TOUR[B].sky; from.forEach((c,k)=>u.uA.value[k].set(c)); to.forEach((c,k)=>u.uB.value[k].set(c));
  u.uSheen.value.set(mouse.sx*.5,mouse.sy*.5); u.uDir.value=dir; u.uMix.value=moving?gsap.parseEase('sine.inOut')(seg(p,.06,.86)):0;

  const bobY=Math.sin(t*1.1)*H*.008, tx=-mouse.sy*.05, ty=mouse.sx*.09;
  [[A,0,0],[B,1,1],[A,0,2],[B,1,3]].forEach(([i,isIn,n])=>{ const m=cities[n], q=m.material.uniforms, T=isIn?seg(p,.17,.95):seg(p,0,.64);
    m.visible=i>=0&&(isIn?moving&&T>0:T<1); if(!m.visible) return; show(m,TOUR[i].img);
    q.uSize.value.set(...citySize(i)); q.uT.value=T; q.uDir.value=dir; q.uIn.value=isIn; q.uAt.value.set(CITY.x+mouse.sx*W*.004,CITY.y+bobY,0); q.uTilt.value.set(tx,ty); q.uRipple.value=isIn?0:ripple.v; q.uGloss.value=isIn?0:shine.v; });
  const gone=moving?(A<0?0:1-seg(p,.10,.45)):1, here=moving?seg(p,.62,.95):0, sh=Math.max(gone,here), [cw,ch]=citySize(moving&&here>gone?B:Math.max(A,0));
  cityShadow.position.set(CITY.x,CITY.y-ch*.56-H*.012,0); cityShadow.scale.set(cw*.74*(.7+.3*sh),H*.075,1); cityShadow.material.uniforms.uA.value=.42*sh*(1-bobY/H*12);

  places.forEach((P,i)=>{
    const raw=seg(p,.02+i*.045,.86+i*.045), s=moving?orbitEase(raw):0, o=orbit(i,s), swap=s>=.5, city=swap||A<0?B:A, key=TOUR[city].places[i][0], [w,h]=placeSize(key);
    const spin=s<.5?s*Math.PI*3:(s-1)*Math.PI*3, speed=orbitEase(clamp(raw+.012))-orbitEase(clamp(raw-.012)), on=A<0?seg(s,.5,.75):1;
    const near=!moving&&Math.hypot(mouse.px-W/2-o.x,H/2-mouse.py-o.y)<BOX*.62; P.hot+=((near?1:0)-P.hot)*.12;
    const rest=1-seg(Math.min(raw,1-raw),0,.12), order=o.z<-1?10:30+i*4, tone=TOUR[city].tone, gx=o.x+mouse.sx*W*.008*(i===0?1.2:1), gy=o.y-mouse.sy*H*.008+Math.sin(t*1.1+i*2.1)*H*.004*(moving?rest:1);
    const q=clamp((hop.v-i*.13)/.62), air=moving?1-rest:Math.sin(Math.PI*clamp(q/.62))*.55*(q<1?1:0), land=q>.62&&q<1&&!moving?Math.sin(Math.PI*(q-.62)/.38):0, up=air+P.hot*.35;   // a hop on arrival, a lift on hover
    show(P.mesh,key); P.mesh.position.set(gx,gy-BOX*.42+up*BOX*.22+h*(1+P.hot*.08)*(1-land*.07)/2,o.z); P.mesh.rotation.set(0,spin+mouse.sx*.12,-dir*speed*1.4);
    P.mesh.scale.set(w*(1+P.hot*.08)*(1+land*.05),h*(1+P.hot*.08)*(1-land*.07),1); P.mesh.material.uniforms.uSkew.value=dir*speed*2.2*Math.sign(Math.cos(spin)); P.mesh.material.uniforms.uA.value=on;
    P.mesh.renderOrder=order+1; P.trail.renderOrder=o.z<-1?9:29;
    const floor=gy-BOX*.42, calmFloor=on*rest*(1-.6*clamp(up));
    show(P.mirror,key); P.mirror.visible=rest>0; P.mirror.position.set(gx,floor-h/2-BOX*.015-up*BOX*.22,o.z); P.mirror.rotation.y=P.mesh.rotation.y; P.mirror.scale.set(w,-h,1); P.mirror.material.uniforms.uA.value=.26*calmFloor;
    P.pool.position.set(o.x,floor-BOX*.02,o.z); P.pool.scale.set(BOX*1.75,BOX*.62,1); P.pool.material.uniforms.uA.value=.85*on*rest;
    P.shadow.position.set(o.x,floor-BOX*.015,o.z); P.shadow.scale.set(Math.max(w*1.15,BOX*.5),BOX*.13,1); P.shadow.material.uniforms.uA.value=.36*calmFloor;
    const tr=P.trail; tr.visible=moving&&speed>.004&&on>0; if(tr.visible){ const a=tr.geometry.attributes.position, pts=[]; for(let j=0;j<=TR;j++) pts.push(orbit(i,orbitEase(clamp(raw-j*.0065))));
      for(let j=0;j<=TR;j++){ const c=pts[j], n=pts[Math.min(j+1,TR)], b=pts[Math.max(j-1,0)], dx=b.x-n.x, dy=b.y-n.y, l=Math.hypot(dx,dy)||1, wd=BOX*.17*(1-j/TR); a.setXYZ(j*2,c.x-dy/l*wd,c.y+dx/l*wd,c.z); a.setXYZ(j*2+1,c.x+dy/l*wd,c.y-dx/l*wd,c.z); }
      a.needsUpdate=true; tr.material.uniforms.uA.value=clamp(speed*9)*.34*on; tr.material.uniforms.uTone.value.set(tone); }
  });

  tags.forEach((tag,i)=>{ const [,label,note]=TOUR[A<0||p>=.5?B:A].places[i]; if(tag.firstChild.textContent!==label){ tag.firstChild.textContent=label; tag.lastChild.textContent=note; }
    tag.style.opacity=moving?Math.max(A<0?0:1-seg(p,0,.07),seg(p,.88+i*.02,.96+i*.02)):1; });

  words.forEach((word,wi)=>{ const out=wi===A, inn=moving&&wi===B, n=word.length; word.forEach((l,i)=>{ l.mesh.visible=out||inn; if(!l.mesh.visible) return;
    const ord=(dir>0?i:n-1-i)/Math.max(1,n-1); let shift=0,drum=0;
    if(inn){ const q=1-seg(p,.22+ord*.12,.84+ord*.12), e=q**3.4; shift=dir*e*W*1.5; drum=Math.min(1,e*2.2); }
    else if(moving){ const q=seg(p,ord*.10,.50+ord*.10), e=q**2.6; shift=-dir*e*W*1.5; drum=Math.min(1,e*2.2); }
    l.u.uShift.value=shift-mouse.sx*W*.006; l.u.uDrum.value=drum; l.u.uLean.value=mouse.sx*.5; l.u.uShine.value=inn||moving?-2:(shine.v>0&&shine.v<1?shine.v*(n+2.2)-i-.6:-2); }); });
  renderer.render(scene,camera);
}
const ripple = { v:0 }, shine = { v:0 }, hop = { v:9 };

/* ───────────── Interface ───────────── */
const dots=$('#dots'), tags=[...document.querySelectorAll('.tag')], lines=['#country','#name','#line','#upnext'];
const fill = i => { const d=TOUR[i]; return [d.country,d.name,d.line,TOUR[wrap(i+1)].name]; };
TOUR.forEach((d,i)=>{ const b=document.createElement('button'); b.setAttribute('aria-label',`Go to ${d.name}`); b.innerHTML='<i></i>'; b.onclick=()=>i!==S.cur&&go(i>S.cur?1:-1,i); dots.append(b); });
function swapText(i,dir) {
  const next=fill(i); document.documentElement.style.setProperty('--ink',TOUR[i].text); $('#count').textContent=`${i+1} / ${N}`;
  [...dots.children].forEach((b,k)=>b.setAttribute('aria-current',k===i)); 
  lines.forEach((sel,k)=>{ const old=$(sel+' span'), e=$(sel); gsap.killTweensOf(e.children); [...e.children].slice(0,-1).forEach(c=>c.remove()); const cur=e.lastElementChild, neu=document.createElement('span'); neu.textContent=next[k]; e.append(neu); cur.setAttribute('aria-hidden','true');
    gsap.to(cur,{ xPercent:-dir*28, yPercent:0, opacity:0, duration:.45, delay:k*.04, ease:'power2.in', onComplete:()=>cur.remove() });
    gsap.fromTo(neu,{ xPercent:dir*36, opacity:0 },{ xPercent:0, opacity:1, duration:1, delay:.62+k*.07, ease:'expo.out' }); });
}
let queued=null, wait=0, playing=!calm, tween=null, drag=null, ms=0, count=0, slow=0;
function go(dir,target) {
  if(S.busy){ queued=[dir,target]; tween?.timeScale(2.2); return; }
  const to=target??wrap(S.cur+dir); if(to===S.cur) return;
  if(S.p>0&&(S.dir!==dir||S.to!==to)) S.p=0;
  S.dir=dir; S.to=to; S.busy=true; wait=0; ms=count=0; swapText(to,dir);
  if(calm){ S.p=.999; done(); return; }
  tween=gsap.to(S,{ p:1, duration:MOVE*(1-S.p), ease:S.p>0?'power1.out':'none', onComplete:done });
}
function done() {
  const first=S.cur<0; S.cur=S.to; S.p=0; S.busy=false; wait=0; if(!calm) gsap.fromTo(ripple,{v:.35},{v:0,duration:1.1,ease:'power2.out',overwrite:true}); if(!calm) gsap.fromTo(hop,{v:0},{v:1,duration:1.15,ease:'none',overwrite:true}); if(!calm) gsap.fromTo(shine,{v:0},{v:1,duration:1.5,ease:'sine.inOut',overwrite:true});
  slow=!first&&count>10&&ms/count>40?slow+1:0; if(slow>1&&sharp===1){ sharp=.75; layout(); }       // slower machine: trade sharpness for smoothness
  if(queued){ const q=queued; queued=null; go(...q); }
}
$('#next').onclick=()=>go(1); $('#prev').onclick=()=>go(-1); $('#upnext').parentElement.onclick=()=>go(1);
$('#play').onclick=e=>{ playing=!playing; wait=0; e.currentTarget.setAttribute('aria-label',playing?'Pause':'Play'); e.currentTarget.classList.toggle('off',!playing); };
addEventListener('keydown',e=>{ if(e.key==='ArrowRight') go(1); if(e.key==='ArrowLeft') go(-1); });
let wheelAt=0; addEventListener('wheel',e=>{ const v=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY; if(S.busy||Math.abs(v)<12||performance.now()-wheelAt<700) return; wheelAt=performance.now(); go(v>0?1:-1); },{passive:true});
const cv=$('#stage');
cv.addEventListener('pointerdown',e=>{ if(S.busy||e.button||calm) return; gsap.killTweensOf(S); S.p=0; drag={x:e.clientX,dx:0}; cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); });
addEventListener('pointermove',e=>{ if(e.pointerType==='mouse'){ mouse.x=e.clientX/W*2-1; mouse.y=e.clientY/H*2-1; mouse.px=e.clientX; mouse.py=e.clientY; }
  if(drag&&!S.busy){ drag.dx=e.clientX-drag.x; S.dir=drag.dx<0?1:-1; S.to=wrap(S.cur+S.dir); S.p=clamp(Math.abs(drag.dx)/W*.75,0,.55); } });
const drop=e=>{ if(!drag) return; const far=Math.abs(drag.dx)>Math.min(90,W*.14)&&e.type==='pointerup'; drag=null; cv.classList.remove('drag'); if(far) go(S.dir,S.to); else gsap.to(S,{p:0,duration:.6,ease:'power3.out'}); };
cv.addEventListener('pointerup',drop); cv.addEventListener('pointercancel',drop);
document.documentElement.addEventListener('pointerleave',()=>{ mouse.x=mouse.y=0; mouse.px=-9999; });
let rz; addEventListener('resize',()=>{ clearTimeout(rz); rz=setTimeout(layout,100); });

/* ───────────── Start ───────────── */
const load = key => new Promise(ok=>{ const i=new Image(); i.onload=()=>{ const t=new THREE.Texture(i); t.premultiplyAlpha=true; t.anisotropy=8; t.minFilter=THREE.LinearMipmapLinearFilter; t.needsUpdate=true; renderer.initTexture(t); tex[key]=t; ok(); }; i.src=IMAGES[key]; });
(async()=>{
  await Promise.all([ document.fonts.load(`400 100px ${FONT}`), document.fonts.load('500 16px "Jost Variable"'), ...TOUR.flatMap(d=>[d.img,...d.places.map(p=>p[0])]).map(load) ]);
  layout(); const [a,b,c,d]=fill(0); [a,b,c,d].forEach((s,k)=>$(lines[k]+' span').textContent=''); document.body.classList.add('ready');
  if(calm){ S.cur=0; swapText(0,1); } else { S.to=0; S.p=.14; S.busy=true; swapText(0,1); tween=gsap.to(S,{p:1,duration:MOVE*.95,ease:'none',onComplete:done}); }
  gsap.ticker.lagSmoothing(120,16);
  gsap.ticker.add((time,delta)=>{ shared.uTime.value=calm?0:time; if(S.busy){ ms+=delta; count++; }
    mouse.sx+=(mouse.x-mouse.sx)*.06; mouse.sy+=(mouse.y-mouse.sy)*.06;
    if(!S.busy&&!drag&&S.p===0&&playing&&!document.hidden){ wait+=Math.min(delta,60)/1000; if(wait>REST) go(1); }
    [...dots.children].forEach((b,i)=>b.firstChild.style.clipPath=`inset(0 ${100-100*(i===(S.busy?S.to:S.cur)?(playing?(S.busy?0:clamp(wait/REST)):1):0)}% 0 0 round 9px)`);
    render(); });
})();
window.__tour = { S, render, layout };
