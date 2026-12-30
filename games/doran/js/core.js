// 공통 도구: 난수, 셰이더, 도형 만들기, 소리
const TAU=Math.PI*2, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
// 맨 처음 생긴 마을의 이름
const HOMEN='도란마을';
const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const dist=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
const angLerp=(a,b,t)=>{let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return a+d*t};
const num=(v,d=0)=>typeof v==='number'&&isFinite(v)?v:d;
const hash=(...a)=>{let h=2166136261;for(const v of a){h^=v|0;h=Math.imul(h,16777619);h^=h>>>13;h=Math.imul(h,1540483477);h^=h>>>15}return(h>>>0)/4294967296};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
  return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)};

// ---------- 재질: 지평선이 둥글게 말리는 세계 + 눈 쌓임 + 밤 불빛 + 바람 ----------
const U={uT:{value:0},uK:{value:.0042},uD0:{value:13},uSnow:{value:0},uNight:{value:0},uWind:{value:1},
  uRim:{value:.22},uPv:{value:new THREE.Vector3(0,0,-13)},uDetail:{value:null},uFR:{value:.15},uCn:{value:null},uCs:{value:0},uFo:{value:new THREE.Vector2()}};
const CURVE=`float dz_=max(-mvPosition.z-uD0,-6.);mvPosition.xyz-=(viewMatrix*vec4(0.,1.,0.,0.)).xyz*dz_*dz_*uK;`;
function patch(m,o={}){
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U);
    s.vertexShader=`attribute float aGlow;attribute float aSway;varying float vGlow;varying vec3 vWN;varying vec3 vVP;varying vec2 vWP;
uniform float uT,uK,uD0,uWind;uniform vec2 uFo;
`+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vGlow=aGlow;mat4 mm_=modelMatrix;
#ifdef USE_INSTANCING
mm_=modelMatrix*instanceMatrix;
#endif
float sw_=sin(uT*1.8+(mm_[3].x+uFo.x)*.7+(mm_[3].z+uFo.y)*.5+position.y*1.3)*aSway*uWind;transformed.x+=sw_;transformed.z+=sw_*.4;
vWN=normalize(mat3(mm_)*objectNormal);vWP=(mm_*vec4(transformed,1.)).xz+uFo;`)
    .replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
mvPosition=modelViewMatrix*mvPosition;${CURVE}vVP=mvPosition.xyz;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader=`varying float vGlow;varying vec3 vWN;varying vec3 vVP;varying vec2 vWP;uniform float uSnow,uNight,uRim,uFR;uniform vec3 uPv;uniform sampler2D uDetail,uCn;uniform float uCs,uT;
`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
${o.fade?`{vec2 a_=vVP.xy/-vVP.z,b_=uPv.xy/-uPv.z;float r_=length((a_-b_)*vec2(1.,.85));if(-vVP.z<-uPv.z-1.1&&r_<uFR){vec2 q_=mod(floor(gl_FragCoord.xy),4.);float th_=mod(q_.x*2.+q_.y*5.+q_.x*q_.y,8.)/8.;if(th_>smoothstep(uFR*.5,uFR,r_)-.01)discard;}}`:''}
${o.ground?`{float g_=smoothstep(.02,.14,diffuseColor.g-diffuseColor.r);vec3 d_=texture2D(uDetail,vWP*.22).rgb;diffuseColor.rgb*=mix(vec3(.94+.12*d_.b),.80+d_*.42,g_);}`:''}
${o.snow?`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.93,1.),uSnow*smoothstep(.45,.85,vWN.y)*${o.ground?'.86':'.95'});`:''}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=diffuseColor.rgb*vGlow*${o.off?'0.':'1.'}*(.25+uNight*1.5);`)
    .replace('#include <opaque_fragment>',`${o.soft?`outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(1.07,.99,.965)*(1.-uNight*.42),.42);`:''}
outgoingLight+=diffuseColor.rgb*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6)*uRim*(1.-uNight*.5);
${o.off?'':'if(uCs>.001)outgoingLight*=1.-uCs*smoothstep(.5,.66,texture2D(uCn,vWP*.0115+vec2(uT*.0042,uT*.0014)).r);'}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>JSON.stringify(o);return m;
}
const lam=(o,p)=>patch(new THREE.MeshLambertMaterial({vertexColors:true,...p}),o);
const MAT={prop:lam({snow:1}),off:lam({snow:1,off:1}),fade:lam({snow:1,fade:1}),actor:lam({soft:1}),ground:lam({snow:1,ground:1})};

// ---------- 도형 묶음 ----------
const GEO={};const memo=(k,f)=>GEO[k]||(GEO[k]=f());
const sph=(r=1,w=16,h=12)=>memo('s'+r+w+h,()=>new THREE.SphereGeometry(r,w,h));
const cyl=(a,b,h,n=14,open)=>memo('c'+[a,b,h,n,open],()=>new THREE.CylinderGeometry(a,b,h,n,1,!!open));
const cone=(r,h,n=14)=>cyl(.001,r,h,n);
const tor=(r,t,n=20,arc=TAU)=>memo('t'+[r,t,n,arc],()=>new THREE.TorusGeometry(r,t,8,n,arc));
const cap=(r,h,n=12)=>memo('p'+[r,h,n],()=>new THREE.CapsuleGeometry(r,h,5,n));
const box=(w,h,d,r=.05)=>memo('b'+[w,h,d,r],()=>{
  r=Math.min(r,w/2.01,h/2.01,d/2.01);const g=new THREE.BoxGeometry(w,h,d,3,3,3),p=g.attributes.position,n=g.attributes.normal,H=[w/2,h/2,d/2];
  for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],c=[],e=[];
    for(let k=0;k<3;k++){const s=Math.sign(v[k]),o=Math.abs(v[k])>H[k]*.6;c[k]=s*(H[k]-r);e[k]=o?s:0}
    const l=Math.hypot(...e)||1;p.setXYZ(i,c[0]+e[0]/l*r,c[1]+e[1]/l*r,c[2]+e[2]/l*r);n.setXYZ(i,e[0]/l,e[1]/l,e[2]/l)}
  return g});
const prism=(w,h,d)=>memo('r'+[w,h,d],()=>{const s=new THREE.Shape();s.moveTo(-d/2,0);s.lineTo(d/2,0);s.lineTo(0,h);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:false});g.translate(0,0,-w/2);g.rotateY(Math.PI/2);return g});
const heartGeo=()=>memo('heart',()=>{const s=new THREE.Shape();s.moveTo(0,-.5);s.bezierCurveTo(-.7,0,-.55,.5,-.25,.5);s.bezierCurveTo(-.08,.5,0,.38,0,.28);s.bezierCurveTo(0,.38,.08,.5,.25,.5);s.bezierCurveTo(.55,.5,.7,0,0,-.5);
  const g=new THREE.ExtrudeGeometry(s,{depth:.16,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:3,curveSegments:8});g.translate(0,0,-.08);return g});
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_n=new THREE.Matrix3(),_c=new THREE.Color(),_c2=new THREE.Color();
class Build{
  constructor(){this.P=[];this.N=[];this.C=[];this.G=[];this.S=[];this.I=[]}
  // add(도형, 색, x,y,z, {rx,ry,rz,s,sx,sy,sz, top:위쪽색, glow, sway, bump})
  add(g,col,x=0,y=0,z=0,o={}){
    const s=o.s??1,p=g.attributes.position,n=g.attributes.normal,b=this.P.length/3,vc=g.attributes.color;
    _m.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(o.rx||0,o.ry||0,o.rz||0,'YXZ')),new THREE.Vector3(s*(o.sx??1),s*(o.sy??1),s*(o.sz??1)));
    if(o.m)_m.premultiply(o.m);_n.getNormalMatrix(_m);
    if(!g.boundingBox)g.computeBoundingBox();const y0=g.boundingBox.min.y,yh=g.boundingBox.max.y-y0||1;
    _c.set(col);if(o.top)_c2.set(o.top);
    for(let i=0;i<p.count;i++){
      const t=(p.getY(i)-y0)/yh;_v.fromBufferAttribute(p,i);
      if(o.bump){const k=1+o.bump*(noise(_v.x*4+x*9+20,_v.y*4+_v.z*4+z*5+20)-.5);_v.multiplyScalar(k)}
      _v.applyMatrix4(_m);this.P.push(_v.x,_v.y,_v.z);
      const sw=o.sway?o.sway*(o.swayY?Math.max(0,_v.y):1):0;
      _v.fromBufferAttribute(n,i).applyMatrix3(_n).normalize();this.N.push(_v.x,_v.y,_v.z);
      const u=o.top?t*t*(3-2*t):0;if(vc)this.C.push(vc.getX(i),vc.getY(i),vc.getZ(i));else this.C.push(o.top?lerp(_c.r,_c2.r,u):_c.r,o.top?lerp(_c.g,_c2.g,u):_c.g,o.top?lerp(_c.b,_c2.b,u):_c.b);
      this.G.push(o.glow||0);this.S.push(sw)}
    if(g.index)for(let i=0;i<g.index.count;i++)this.I.push(b+g.index.getX(i));else for(let i=0;i<p.count;i++)this.I.push(b+i);
    return this}
  geo(){const g=new THREE.BufferGeometry(),f=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));
    f('position',this.P,3);f('normal',this.N,3);f('color',this.C,3);f('aGlow',this.G,1);f('aSway',this.S,1);g.setIndex(this.I);
    g.computeBoundingSphere();g.boundingSphere.radius+=1.2;return g}
  mesh(mat=MAT.prop,cast=true){const m=new THREE.Mesh(this.geo(),mat);m.castShadow=cast;m.receiveShadow=true;return m}
}
// 회전체: [반지름, 높이] 점들을 부드럽게 이어 돌립니다
const lathe=(k,pts,n=22)=>memo('l'+k,()=>{const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],p[1],0)),false,'catmullrom',.4).getPoints(pts.length*4).map(v=>new THREE.Vector2(Math.max(.001,v.x),v.y));return new THREE.LatheGeometry(c,n)});
const canvasTex=(w,h,draw,srgb=true)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};

// ---------- 소리 ----------
const Snd={ctx:null,on:true,music:true,
  start(){if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
    try{const A=new(window.AudioContext||window.webkitAudioContext)();this.ctx=A;this.out=A.createGain();this.out.gain.value=this.on?.8:0;this.out.connect(A.destination);
      const d=A.createDelay(1);d.delayTime.value=.33;const f=A.createGain();f.gain.value=.3;const lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;d.connect(lp).connect(f).connect(d);
      this.wet=A.createGain();this.wet.gain.value=.35;this.wet.connect(d);f.connect(this.out);this.mus=A.createGain();this.mus.gain.value=this.music?1:0;this.mus.connect(this.out);this.mus.connect(this.wet);
      const b=A.createBuffer(1,A.sampleRate*2,A.sampleRate),q=b.getChannelData(0);for(let i=0;i<q.length;i++)q[i]=Math.random()*2-1;this.nb=b;
      const loop=(freq,type)=>{const s=A.createBufferSource();s.buffer=b;s.loop=true;const l=A.createBiquadFilter();l.type=type;l.frequency.value=freq;const g=A.createGain();g.gain.value=0;s.connect(l).connect(g).connect(this.out);s.start();return g};
      this.rain=loop(2600,'lowpass');this.sea=loop(420,'lowpass');this.next=A.currentTime+.3;this.step=0}catch(e){this.ctx=null}},
  set(on,music){this.on=on;this.music=music;if(this.ctx){this.out.gain.setTargetAtTime(on?.8:0,this.ctx.currentTime,.05);this.mus.gain.setTargetAtTime(music?1:0,this.ctx.currentTime,.1)}},
  tone(f,d=.15,v=.12,type='sine',to,at=0,dst){const A=this.ctx;if(!A)return;const t=A.currentTime+at,o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0004,t+d);o.connect(g).connect(dst||this.out);o.start(t);o.stop(t+d+.02)},
  hiss(d=.1,v=.1,f=900,type='bandpass',at=0){const A=this.ctx;if(!A)return;const t=A.currentTime+at,s=A.createBufferSource();s.buffer=this.nb;const l=A.createBiquadFilter();l.type=type;l.frequency.value=f;const g=A.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0004,t+d);s.connect(l).connect(g).connect(this.out);s.start(t,Math.random());s.stop(t+d)},
  fx(n){const T=(...a)=>this.tone(...a);({
    tap:()=>T(620,.07,.07,'sine',820),open:()=>{T(420,.09,.07,'triangle',640);T(640,.1,.05,'triangle',900,.05)},close:()=>T(560,.1,.06,'triangle',340),
    step:()=>this.hiss(.05,.035,700+Math.random()*300),get:()=>[660,880,1175].forEach((f,i)=>T(f,.2,.09,'triangle',0,i*.07)),
    chop:()=>{this.hiss(.09,.25,500);T(190,.1,.16,'triangle',90)},mine:()=>{T(1500,.07,.07,'square',1100);this.hiss(.06,.2,2500)},rustle:()=>this.hiss(.22,.13,2600),
    swing:()=>this.hiss(.14,.1,1500),splash:()=>{this.hiss(.3,.2,1200,'lowpass');T(300,.2,.07,'sine',700)},bite:()=>{T(880,.12,.13,'square',1320);T(1320,.14,.1,'square',0,.1)},
    shot:()=>T(500,.12,.12,'triangle',180),hit:()=>{T(240,.12,.18,'square',120);T(900,.1,.05,'sine',400)},poof:()=>{this.hiss(.3,.15,900);T(300,.3,.1,'sine',900)},
    build:()=>[392,494,587,784,988].forEach((f,i)=>T(f,.4,.1,'triangle',0,i*.09)),coin:()=>{T(1180,.08,.07,'square');T(1580,.2,.06,'square',0,.07)},no:()=>T(220,.16,.09,'triangle',170),
    heart:()=>[784,988,1319].forEach((f,i)=>T(f,.3,.07,'sine',0,i*.1)),talk:()=>T(420+Math.random()*260,.06,.05,'triangle')}[n]||(()=>{}))()},
  tick(env){const A=this.ctx;if(!A)return;const t=A.currentTime;this.rain.gain.setTargetAtTime(env.rain*.11*(env.inside?.35:1),t,.5);this.sea.gain.setTargetAtTime(env.sea*.12*(.7+.3*Math.sin(t*.7)),t,.4);
    if(!this.music||!this.on){this.next=t+.2;return}
    // 오르골 느낌의 느린 배경음악을 그때그때 만들어 냅니다
    const zk=MUSZ(env),night=env.time===3&&zk==='v',Q=night?MUS.n:env.rain>.5&&zk==='v'?MUS.r:MUS[zk],[beat,wave,dens,oct,CH]=Q;if(this.zk!==zk){this.zk=zk;this.step=0;this.next=t+.5}
    if(this.next<t-.5)this.next=t+.1;
    while(this.next<t+.25){const s=this.step++,c=CH[(s>>3)%CH.length],at=this.next-t,f=n=>440*2**((n-69)/12);
      if(s%8===0){this.tone(f(c[0]-12),beat*7,.075,'sine',0,at,this.mus);c.forEach((n,i)=>this.tone(f(n),beat*6,.018,'triangle',0,at+i*(Q[5]||.03),this.mus))}
      if(s%8===4)this.tone(f(c[2]-12),beat*4,.05,'sine',0,at,this.mus);if(Q[6]&&s%4===2)this.tone(f(c[1]),beat*.9,.02,'triangle',0,at,this.mus);
      const r=hash(s>>5,s%32,7+zk.length*3+zk.charCodeAt(0));if(r>dens||s%8===0){const n=c[(hash(s%16,s>>5,zk.charCodeAt(0))*c.length)|0]+oct+12*(hash(s%16,3)>.75?1:0);this.tone(f(n),beat*3.2,wave==='sine'?.042:.026,wave,0,at,this.mus);this.tone(f(n)*3,beat*.9,.007,'sine',0,at,this.mus)}
      this.next+=beat*(Q[7]?(s%2?.68:1.32):s%2?.94:1.06)}}
};
// 장소마다 다른 음악: [박자, 소리결, 쉬는 정도, 높이, 화음들, 화음 번짐, 받침음, 흔들림]
const MUS={v:[.4,'sine',.4,12,[[60,64,67,71],[57,60,64,67],[53,57,60,65],[55,59,62,65],[60,64,67,72],[52,55,59,62],[53,57,60,64],[55,60,62,67]]],n:[.5,'sine',.55,12,[[57,60,64,67],[53,57,60,64],[60,64,67,71],[55,59,62,67]]],r:[.46,'sine',.5,12,[[62,65,69,72],[55,59,62,65],[60,64,67,71],[57,60,64,67]]],
home:[.46,'sine',.45,12,[[60,64,67,72],[65,69,72,76],[62,65,69,74],[55,59,62,67]],.12],cafe:[.31,'triangle',.45,12,[[62,65,69,72],[55,59,65,69],[60,64,67,71],[57,61,64,67]],.02,1,1],museum:[.42,'triangle',.5,12,[[60,64,67,72],[57,60,64,69],[62,65,69,74],[55,59,62,67],[64,67,71,76],[53,57,60,65]],.16],
is0:[.36,'triangle',.34,0,[[62,66,69,74],[63,67,70,75],[62,66,69,72],[60,63,67,70]],.05,1],is1:[.27,'sine',.28,12,[[60,64,67,72],[65,69,72,77],[67,71,74,79],[60,64,67,76]],.02,1],is2:[.3,'triangle',.42,0,[[62,65,69,74],[60,64,67,72],[58,62,65,70],[60,65,67,72],[62,65,69,72],[57,60,64,69]],.04,1],is3:[.5,'sine',.5,0,[[57,61,64,68],[54,57,61,64],[62,66,69,73],[59,62,66,69]],.18],is4:[.48,'sine',.5,24,[[64,67,71,74],[60,64,67,71],[62,66,69,73],[59,62,66,71]],.1],is5:[.43,'triangle',.36,12,[[62,64,67,69],[57,60,62,67],[64,67,69,74],[60,62,67,69]],.09],
ug:[.44,'sine',.42,0,[[57,60,64,67],[53,57,60,64],[55,58,62,65],[52,56,59,64]],.08,1],maze:[.62,'sine',.72,0,[[50,53,56,59],[49,52,55,58],[51,54,57,60]],.25],farm:[.35,'triangle',.4,12,[[60,64,67,69],[65,69,72,74],[60,64,67,72],[55,59,62,67],[57,60,64,69],[65,69,72,77],[62,65,69,74],[55,59,62,65]],.05,1,1],
sea:[.33,'triangle',.4,12,[[60,64,67,72],[65,69,72,77],[67,71,74,79],[57,60,64,69]],.04,1,1]};
const MUSZ=e=>{const z=e.zone||'';return z==='@sea'?'sea':z.startsWith('@if')?FAR[farI(z)]?.mz||'v':z.startsWith('@is')?z.slice(1,4):z==='@maze'?'maze':z.startsWith('@ug')?'ug':z==='@cafe'||z==='@shop'||z.startsWith('@b')&&/cafe|shop|kitchen/.test(bOf(z)?.th)?'cafe':z.startsWith('@b')?bOf(z)?.th==='stars'?'museum':'home':z==='@farm'||z==='@green'?'farm':z.startsWith('@sky')?'sky':z==='@museum'?'museum':z&&z[0]!=='@'?'home':e.boat?'sea':'v'};
