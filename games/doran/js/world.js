// 섬 지형, 물, 하늘, 날씨와 시간
const WORLD=112, WATER_Y=-.42;
const riverX=z=>11+Math.sin(z*.13)*3.6+Math.sin(z*.31+1)*1.1;
const POND={x:-19,z:11,r:4.2}, HILL={x:-17,z:-13,r:13,h:2.6}, PLAZA={x:0,z:2,r:4.6}, SHOP={x:-6.5,z:-5.5};
const BRIDGES=[{z:-7},{z:11}].map(b=>({...b,x:riverX(b.z)}));
const PATHS=[[[0,2],[-3,-1],[-6.5,-3]],[[0,2],[4,-3],[7,-7],[15,-7],[22,-9],[27,-4]],[[0,2],[3,8],[7,11],[16,11],[24,9]],[[0,2],[0,10],[-3,17],[-2,26]],[[0,2],[-8,3],[-13,5],[-15,-1],[-16,-9]]];
const segD=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);return dist(x,z,a[0]+dx*t,a[1]+dz*t)};
const pathD=(x,z)=>{let d=99;for(const p of PATHS)for(let i=1;i<p.length;i++)d=Math.min(d,segD(x,z,p[i-1],p[i]));return d};
const coast=(x,z)=>{const a=Math.atan2(z,x);const k=1+.05*Math.sin(a*3+1)+.045*Math.sin(a*5+2)+.02*Math.sin(a*11);return (1-Math.pow(Math.pow(Math.abs(x/(38*k)),2.6)+Math.pow(Math.abs(z/(31*k)),2.6),1/2.6))*34};
function heightAt(x,z){ // 땅 높이
  const c=coast(x,z);let h=lerp(-2.1,0,smooth(-5,4.2,c));
  const hd=dist(x,z,HILL.x,HILL.z);h+=HILL.h*smooth(HILL.r,HILL.r*.42,hd)*smooth(1,6,c);
  const rd=Math.abs(x-riverX(z));h=lerp(-1.35,h,smooth(1.15,2.75,rd));
  const pd=dist(x,z,POND.x,POND.z)+Math.sin(Math.atan2(z-POND.z,x-POND.x)*3)*.5;h=lerp(-1.25,h,smooth(POND.r-1.3,POND.r+.5,pd));
  return h}
const bridgeAt=(x,z)=>BRIDGES.find(b=>Math.abs(x-b.x)<3.7&&Math.abs(z-b.z)<.95);
// 눈이 내리는 동안에만 강과 연못이 업니다 (fest.js의 iceTick이 켜고 끕니다)
let ICE=false;const ICE_Y=-.3,ICE_C=3.2,iceAt=(x,z)=>ICE&&heightAt(x,z)<ICE_Y&&(coast(x,z)>ICE_C&&Math.abs(x-riverX(z))<3||dist(x,z,POND.x,POND.z)<POND.r+.9);
const groundY=(x,z)=>{const b=bridgeAt(x,z);if(typeof pierAt==='function'&&pierAt(x,z))return Math.max(.13,heightAt(x,z));return Math.max(heightAt(x,z),b?.02+.55*Math.cos((x-b.x)/3.7*Math.PI/2):iceAt(x,z)?ICE_Y:-9)};
const walkable=(x,z)=>bridgeAt(x,z)||pierAt(x,z)?true:heightAt(x,z)>-.36||iceAt(x,z);

function makeTerrain(scene){
  const N=1024,H=new Uint8Array(256*256*4);
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){const h=heightAt((i/255-.5)*WORLD,(j/255-.5)*WORLD),k=(j*256+i)*4;H[k]=clamp((h+2.2)/3*255,0,255);H[k+3]=255}
  const ht=W.ht=new THREE.DataTexture(H,256,256);ht.magFilter=ht.minFilter=THREE.LinearFilter;ht.needsUpdate=true;
  const tex=canvasTex(N,N,(g)=>{const im=g.createImageData(N,N),d=im.data;
    const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
    const G1=[126,196,92],G2=[104,180,84],G3=[150,210,104],S1=[246,226,176],S2=[226,196,140],P1=[232,205,150],P2=[214,182,126],BED=[120,170,160];
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i/N-.5)*WORLD,z=(j/N-.5)*WORLD,c=coast(x,z);let k=(j*N+i)*4;
      if(c<-6){d[k]=120;d[k+1]=190;d[k+2]=190;d[k+3]=255;continue}
      const n=(noise(x*.31+z*.12+50,z*.33-x*.1+50)+noise(x*.19-z*.2+9,z*.21+x*.17+70))/2,n2=noise(x*1.6+90,z*1.6+20);
      let col=mix(G2,G1,smooth(.3,.6,n));col=mix(col,G3,smooth(.62,.8,n)*.7);
      const hd=dist(x,z,HILL.x,HILL.z);col=mix(col,[118,188,100],smooth(12,7,hd)*.5);
      const pd=c>1?pathD(x,z)+(n2-.5)*.7:9;col=mix(col,mix(P1,P2,n2*.7),smooth(1.15,.8,pd));
      const sand=smooth(6.2,5.2,c+(n2-.5)*1.2);col=mix(col,mix(S1,S2,smooth(2.4,.6,c)),sand);
      const rd=Math.min(Math.abs(x-riverX(z)),dist(x,z,POND.x,POND.z)-POND.r+2.6);
      if(c>1){col=mix(col,[206,190,140],smooth(2.95,2.55,rd+(n2-.5)*.3)*(1-sand));col=mix(col,BED,smooth(2.2,1.4,rd))}
      col=mix(col,BED,smooth(.4,-2.5,c));
      d[k]=col[0];d[k+1]=col[1];d[k+2]=col[2];d[k+3]=255}
    g.putImageData(im,0,0)});
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;tex.flipY=false;
  U.uCn.value=SkyU.uCn.value=cloudNoise();U.uDetail.value=canvasTex(256,256,(g)=>{g.fillStyle='#808080';g.fillRect(0,0,256,256);const r=rng(5);
    const tri=(x,y,s,a,c)=>{for(const ox of[0,256,-256])for(const oy of[0,256,-256]){g.save();g.translate(x+ox,y+oy);g.rotate(a);g.fillStyle=c;g.beginPath();g.moveTo(0,-s);g.quadraticCurveTo(s*.2,0,s*.8,s*.6);g.quadraticCurveTo(0,s*.35,-s*.8,s*.6);g.quadraticCurveTo(-s*.2,0,0,-s);g.fill();g.restore()}};
    for(let i=0;i<34;i++)tri(r()*256,r()*256,9+r()*7,r()*TAU,`rgba(${r()>.5?'205,215,190':'70,80,70'},.32)`);
    for(let i=0;i<90;i++)tri(r()*256,r()*256,3+r()*2,r()*TAU,`rgba(${r()>.5?'225,235,200':'60,70,60'},.35)`)},false);
  const seg=180,g=new THREE.PlaneGeometry(WORLD,WORLD,seg,seg);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv,col=new Float32Array(p.count*3).fill(1);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,heightAt(x,z));uv.setXY(i,x/WORLD+.5,z/WORLD+.5)}
  g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();
  MAT.ground.map=tex;const m=new THREE.Mesh(g,MAT.ground);m.receiveShadow=true;m.frustumCulled=false;scene.add(m);

  // 하늘
  W.sky=new THREE.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{uT:U.uT,a:{value:new THREE.Color()},b:{value:new THREE.Color()},uNight:U.uNight,uCl:{value:.5},uBow:{value:0},uAsp:{value:2},uMet:{value:new THREE.Vector3(-1,0,0)},uUp:{value:0},uTurn:{value:new THREE.Vector2()},...SkyU},
    vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`varying vec2 v;uniform vec3 a,b;uniform float uT,uNight,uCl,uBow,uAsp,uUp;uniform vec3 uMet;uniform vec2 uTurn,uTan;uniform mat3 uCam;uniform vec3 uSun,uSc,uLit,uSh;uniform float uTc;uniform sampler2D uCn;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 dr=normalize(uCam*vec3(v.x*uTan.x,v.y*uTan.y,-1.));float el=dr.y;vec3 c=mix(b,a,smoothstep(-.04,.62,el));c=mix(c,mix(b,vec3(1.),.35*(1.-uNight)),smoothstep(.16,-.02,el)*.55);
vec2 p=vec2(v.x*uAsp+uTurn.x,v.y+uTurn.y);
float sd=max(dot(dr,uSun),0.);c+=uSc*(pow(sd,7.)*.13+pow(sd,60.)*.28)*(1.-uCl*.55)*(1.-uNight*.55);float ds=mix(.99935,.9991,uNight);float disc=smoothstep(ds,ds+.00028,dot(dr,uSun));if(uNight>.8){vec3 q3=normalize(uSun+vec3(.018,.012,0.));disc*=1.-smoothstep(.99925,.9995,dot(dr,q3));}c=mix(c,mix(vec3(1.,.98,.9),vec3(1.,.97,.85),uNight),disc*(1.-smoothstep(.5,.85,uCl)));
float cv=0.;if(el>.015&&uCl>.01){vec2 q=dr.xz/(el+.09);float fd=smoothstep(.015,.2,el);
vec2 w=q*.055+vec2(uTc*.0011,uTc*.0003);float k1=texture2D(uCn,w*vec2(1.,1.9)).r,k2=texture2D(uCn,w*3.1+k1*.12).g;float ci=smoothstep(.5,.95,k1*.72+k2*.38)*(.3+.35*uCl);c=mix(c,uLit,ci*fd*.55*(1.-uNight*.55));
vec2 w2=q*.034+vec2(uTc*.0019,uTc*.0006);float f=texture2D(uCn,w2).r*.68+texture2D(uCn,w2*3.7).g*.32,f2=texture2D(uCn,w2+uSun.xz*.022).r*.68+texture2D(uCn,w2*3.7+uSun.xz*.05).g*.32,th=.9-uCl*.62;cv=smoothstep(th,th+.2,f)*smoothstep(.55,.85,uCl);float lt=clamp(.52+(f-f2)*3.2-(f-th)*.55,0.,1.);c=mix(c,mix(uSh,uLit,lt),cv*fd*.94);}
vec2 g=p*24.,i=floor(g);float s=h(i);if(s>.93)c+=uNight*(1.-uCl*.7)*(1.-cv)*smoothstep(.14,.0,length(fract(g)-.5))*(.6+.4*sin(uT*2.+s*90.));
if(uUp>.5){vec2 g2=p*11.+3.,i2=floor(g2);float s2=h(i2+7.);if(s2>.82){vec2 o2=vec2(h(i2+1.),h(i2+2.))*.6+.2;float d2=length(fract(g2)-o2);c+=uNight*vec3(1.,.95,.8)*(smoothstep(.13,.0,d2)*.9+smoothstep(.4,.0,d2)*.14)*(.6+.4*sin(uT*1.5+s2*70.));}float mw=n(vec2(p.x*1.4+p.y*1.6,p.y*2.-p.x*.8)*2.);c+=uNight*vec3(.35,.3,.6)*smoothstep(.45,.9,mw)*.35*smoothstep(1.1,.0,abs(p.x*.6+p.y-.7));}
if(uMet.x>=0.){vec2 q0=vec2(uMet.y,uMet.z)+vec2(-1.1,-.62)*uMet.x,dir=normalize(vec2(1.1,.62)),dp=p-q0;float al=dot(dp,dir),pe=length(dp-dir*al);c+=vec3(1.,.96,.8)*(smoothstep(.012,.0,pe)*smoothstep(.55,.0,al)*step(0.,al)+smoothstep(.05,.0,length(dp)))*sin(3.14*uMet.x);}
float r=length(p-vec2(.2,-.35));float q=(r-1.02)/.2;if(q>0.&&q<1.){vec3 w=clamp(abs(mod((1.-q)*5.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);c=mix(c,w,uBow*.42*smoothstep(0.,.2,q)*smoothstep(1.,.8,q));}
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`});
  // 물
  W.water=new THREE.ShaderMaterial({uniforms:{...U,...SkyU,a:W.sky.uniforms.a,b:W.sky.uniforms.b,uCl:W.sky.uniforms.uCl,uH:{value:ht},uDeep:{value:new THREE.Color('#1f86b8')},uShal:{value:new THREE.Color('#86ead9')},uLight:{value:new THREE.Color(1,1,1)},uFog:{value:new THREE.Color()},uRain:{value:0}},transparent:true,vertexShader:SEAV,fragmentShader:SEAF});
  const sk=new THREE.Mesh(new THREE.PlaneGeometry(2,2),W.sky);sk.frustumCulled=false;sk.renderOrder=-10;SCR.add(sk,cloudMesh());
}

// ---------- 날씨와 시간: 시계에서 뽑아내서 두 사람 화면이 항상 같아요 ----------
const SLOT=240000, TIMES=['아침','한낮','노을','밤'], WEATHERS=['맑음','구름','비','눈','꽃바람'];
const WINT=[11,0,1].includes(new Date().getMonth());// 겨울에는 비의 대부분이 눈이 됩니다
const slotEnv=s=>{const f=n=>(hash(n,77)*4)|0;let t=f(s);if(t===f(s-1))t=(t+1)%4;const r=hash(s,991),w=r<.4?0:r<.55?1:r<(WINT?.6:.71)?2:r<.83?3:4;return{t,w}};
const W={force:null,light:[],env:{t:1,w:0},cur:null,
  now(){const s=Math.floor(Date.now()/SLOT);return this.force||this.ovr?.()||slotEnv(s)},
  bow(){if(this.force)return this.force.bow?1:0;if(this.ovr?.())return 0;const s=Math.floor(Date.now()/SLOT);return slotEnv(s-1).w===2&&slotEnv(s).w===0&&slotEnv(s).t<3?1:0}};
const PRE=[ // 해색, 해세기, 하늘빛, 땅빛, 세기, 하늘위, 하늘아래, 해방향
  {s:'#ffe2b8',si:2.5,h:'#d8ecff',g:'#c9b58c',hi:1.75,a:'#6fc0ee',b:'#ffe9cf',d:[-8,10,6],n:0},
  {s:'#fff3d6',si:2.9,h:'#d9f0ff',g:'#b9c98c',hi:1.8,a:'#3fa9ec',b:'#c9efff',d:[6,14,7],n:0},
  {s:'#ffa963',si:2.6,h:'#ffcfc0',g:'#b58a86',hi:1.55,a:'#7d74c9',b:'#ffb487',d:[11,7,5],n:.45},
  {s:'#8fb0ff',si:1.25,h:'#7f95e4',g:'#3f4a78',hi:1.65,a:'#0e1b4d',b:'#3a4f9c',d:[-6,12,7],n:1}];
function envTarget(e){const p=PRE[e.t],w=e.w,dim=[1,.72,.55,.72,1][w],gray=[0,.35,.55,.5,.08][w];const k=new THREE.Color(e.t===3?'#2c3866':e.t===2?'#b79aa6':'#c3d3df');
  return{s:new THREE.Color(p.s),si:p.si*dim,h:new THREE.Color(p.h),g:new THREE.Color(p.g),hi:p.hi*(w?1.02:1),a:new THREE.Color(p.a).lerp(k,gray),b:new THREE.Color(p.b).lerp(k,gray*.8),d:new THREE.Vector3(...p.d),
    n:Math.max(p.n,w===2?.3:0),cl:[.35,.8,1,.9,.45][w],rain:w===2?1:0,snow:w===3?1:0,petal:w===4?1:0,wind:[1,1.3,1.8,1,2.4][w],bow:0,cover:w===3?1:0}}
function makeLights(scene){
  const sun=new THREE.DirectionalLight('#fff',2.5);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);const c=sun.shadow.camera;c.left=-20;c.right=20;c.top=19;c.bottom=-15;c.near=1;c.far=60;sun.shadow.bias=-.0012;sun.shadow.normalBias=.05;
  const hemi=new THREE.HemisphereLight('#fff','#888',1.6);scene.add(sun,sun.target,hemi);scene.fog=new THREE.Fog('#cfe',32,68);
  const pts=[0,1].map(()=>{const p=new THREE.PointLight('#ffc27a',0,9,1.6);scene.add(p);return p});return{sun,hemi,pts}}
function updateEnv(L,scene,dt,px,pz,instant){
  const T=envTarget(W.now());{const e=W.now(),g_=[0,.3,.62,.42,.05][e.w],k_=new THREE.Color(e.t===3?'#27305c':e.t===2?'#83758f':'#8698ac');T.cA=new THREE.Color(CLC[e.t][0]).lerp(k_,g_*.7);T.cB=new THREE.Color(CLC[e.t][1]).lerp(k_,g_);T.csh=e.t===3?0:[.17,.1,0,.05,.16][e.w]*(e.t===2?.7:1)}T.bow=W.bow();if(!W.cur||instant)W.cur=T;const c=W.cur,k=1-Math.exp(-dt*.45);
  for(const q in T)if(T[q].lerp)c[q].lerp(T[q],k);else c[q]=lerp(c[q],T[q],q==='cover'?k*.35:k);
  L.sun.color.copy(c.s);L.sun.intensity=c.si;L.hemi.color.copy(c.h);L.hemi.groundColor.copy(c.g);L.hemi.intensity=c.hi;
  L.sun.target.position.set(px,0,pz);L.sun.position.set(px,0,pz).addScaledVector(_v.copy(c.d).normalize(),28);
  scene.fog.color.copy(c.b);U.uNight.value=c.n;U.uWind.value=c.wind;U.uSnow.value=c.cover;
  U.uCs.value=c.csh;SkyU.last=c;W.sky.uniforms.a.value.copy(c.a);W.sky.uniforms.b.value.copy(c.b);W.sky.uniforms.uCl.value=c.cl;W.sky.uniforms.uBow.value=c.bow;
  const wl=W.water.uniforms.uLight.value;wl.copy(c.s).multiplyScalar(c.si*.2).add(_c.copy(c.h).multiplyScalar(c.hi*.27));W.water.uniforms.uFog.value.copy(c.b);W.water.uniforms.uRain.value=c.rain;
}
// 비, 눈, 꽃잎, 반짝이
function makeWeather(scene){
  const mk=(n,size,draw,fall,sway)=>{const g=new THREE.BufferGeometry(),a=new Float32Array(n*3),r=rng(n);for(let i=0;i<n*3;i++)a[i]=r();g.setAttribute('position',new THREE.BufferAttribute(a,3));
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:U.uT,uFo:U.uFo,uO:{value:0},uC:{value:new THREE.Vector3()},uS:{value:size},tx:{value:canvasTex(64,64,draw)},uL:{value:1}},
      vertexShader:`uniform float uT,uS;uniform vec3 uC;uniform vec2 uFo;varying float vR;void main(){vec3 b=vec3(34.,16.,30.),F=vec3(uFo.x,0.,uFo.y),c=uC+F;vec3 p=position*b;p.y-=uT*float(${fall})*(.7+.6*fract(position.x*17.));p.x+=sin(uT*.9+position.z*40.)*${sway}+uT*${sway};p=mod(p-c,b)+uC-vec3(17.,1.,18.);vR=fract(position.y*31.);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uS*(.6+.8*vR)*300./-m.z;}`,
      fragmentShader:`uniform sampler2D tx;uniform float uO,uL,uT;varying float vR;void main(){vec2 p=gl_PointCoord-.5;float a=${sway>.4&&fall<1.6&&n<200?'uT*(1.+vR*2.)+vR*9.':'0.'};p=mat2(cos(a),-sin(a),sin(a),cos(a))*p+.5;vec4 c=texture2D(tx,clamp(p,0.,1.));gl_FragColor=vec4(c.rgb*uL,c.a*uO);if(gl_FragColor.a<.02)discard;
#include <colorspace_fragment>
}`});const o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=5;scene.add(o);return m};
  W.fxs={rain:mk(900,.95,(g)=>{const l=g.createLinearGradient(0,4,0,60);l.addColorStop(0,'rgba(220,240,255,0)');l.addColorStop(1,'rgba(240,250,255,.95)');g.fillStyle=l;g.fillRect(30.8,4,2.400,56)},19,.15),
    snow:mk(420,.16,(g)=>{const l=g.createRadialGradient(32,32,2,32,32,28);l.addColorStop(0,'#fff');l.addColorStop(.6,'rgba(255,255,255,.9)');l.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=l;g.fillRect(0,0,64,64)},1.9,.35),
    petal:mk(130,.2,(g)=>{g.fillStyle='#ffc4d6';g.beginPath();g.ellipse(32,32,24,13,.5,0,TAU);g.fill();g.fillStyle='#ff9fbd';g.beginPath();g.ellipse(22,27,9,5,.5,0,TAU);g.fill()},1.1,.9)};
}
function updateWeather(px,py,pz){const c=W.cur;for(const k in W.fxs){const m=W.fxs[k],u=m.uniforms;u.uO.value=c[k];u.uC.value.set(px,py,pz-4);u.uL.value=1-c.n*.35}}

// ---------- 자연물 ----------
const KIND={
  tree:{r:.42,re:300},pine:{r:.42,re:240},rock:{r:.62,re:260},bush:{r:.45,re:280},flower:{re:200},mush:{re:300},shell:{re:260},bug:{re:200}};
const NODES=[];
(function gen(){
  const r=rng(20261227),ok=(x,z,m)=>NODES.every(n=>n.k==='flower'||n.k==='mush'?dist(x,z,n.x,n.z)>.9:dist(x,z,n.x,n.z)>m);
  const MEADOW=[[-9,14,5.4],[4,18,5],[23,2,5.6],[20,-15,5],[-1,-13,5],[-27,-1,4.6]];
  const free=(x,z)=>coast(x,z)>6.6&&heightAt(x,z)>-.05&&pathD(x,z)>1.7&&dist(x,z,PLAZA.x,PLAZA.z)>6&&dist(x,z,SHOP.x,SHOP.z)>4.6&&Math.abs(x-riverX(z))>3.5&&MEADOW.every(m=>dist(x,z,m[0],m[1])>m[2]);
  const put=(k,n,f,m,ex)=>{for(let i=0,t=0;i<n&&t<n*200;t++){const x=(r()-.5)*74,z=(r()-.5)*62;if(f(x,z)&&ok(x,z,m)){NODES.push({id:k[0]+k[1]+i,k,x,z,s:.88+r()*.3,ry:r()*TAU,v:r(),...ex?.(i,x,z)});i++}}};
  put('tree',44,(x,z)=>free(x,z)&&dist(x,z,HILL.x,HILL.z)>9,3,i=>({f:['apple','orange','peach','apple','blossom'][i%5]}));
  put('pine',20,(x,z)=>free(x,z)&&(dist(x,z,HILL.x,HILL.z)<13||z<-16),2.5);
  put('rock',13,free,3.4);put('bush',16,free,2.2);
  put('flower',56,(x,z)=>coast(x,z)>6.6&&heightAt(x,z)>-.05&&pathD(x,z)>1.4&&dist(x,z,PLAZA.x,PLAZA.z)>5&&dist(x,z,SHOP.x,SHOP.z)>4&&Math.abs(x-riverX(z))>3.2,1.1,(i)=>({f:['fl_r','fl_y','fl_b'][(i/4|0)%3]}));
  put('mush',12,(x,z)=>free(x,z)&&NODES.some(n=>(n.k==='pine'||n.k==='tree')&&dist(x,z,n.x,n.z)<2),1);
  put('shell',14,(x,z)=>coast(x,z)<4.6&&heightAt(x,z)>-.2&&Math.abs(x-riverX(z))>3.6,2.5);
  put('bug',12,(x,z)=>coast(x,z)>7&&heightAt(x,z)>-.05&&Math.abs(x-riverX(z))>3,5);
})();
const bugKind=n=>{const s=Math.floor(Date.now()/SLOT),e=W.now(),r=n.id[0]==='f'?hash(n.v*997|0,n.x*31|0,s):hash(n.id.charCodeAt(2),n.id.charCodeAt(3)||0,s);if(e.w===2)return r<.4?'ladybug':null;if(e.w===3)return null;if(e.t===3)return r<.8?'firefly':null;
  return r<.36?'bf_w':r<.58?'bf_y':r<.7?'bf_b':r<.88?'dragon':'ladybug'};
function leafBall(b,x,y,z,r,c1,c2,sy=.86){b.add(sph(1,14,11),c1,x,y,z,{s:r,sy,top:c2,bump:.28,sway:.05})}
const TREEGEO={};
function treeGeo(f,fruit){const key=f+(fruit?1:0);if(TREEGEO[key])return TREEGEO[key];const b=new Build();
  const T1='#8a5f3c',T2='#b98858';b.add(cyl(.17,.27,1.25,10),T1,0,.6,0,{top:T2});b.add(sph(.3,10,6),T1,0,.05,0,{sy:.35});b.add(cyl(.07,.1,.6,7),T2,.24,1.15,0,{rz:-.7});
  const [a,c]=leafPal(f);
  leafBall(b,0,1.95,0,.98,a,c);leafBall(b,.62,1.6,.22,.6,a,c);leafBall(b,-.6,1.62,.2,.62,a,c);leafBall(b,.05,1.6,-.55,.64,a,c);leafBall(b,.02,1.5,.55,.55,a,c);
  if(fruit&&f!=='blossom'){const fc={apple:['#d9343a','#ff7a62'],orange:['#f08a1c','#ffc04a'],peach:['#ff8f8a','#ffd0b0']}[f];
    for(const p of[[.55,1.55,.75],[-.6,1.75,.72],[.02,2.2,.93]]){b.add(sph(.16,10,8),fc[0],...p,{top:fc[1]});b.add(sph(.07,6,4),'#5aa64a',p[0]+.05,p[1]+.17,p[2],{sy:.4,sx:1.5})}}
  return TREEGEO[key]=b.geo()}
const nodeGeo=(n,full)=>{const k=n.k==='tree'?0:n.k+(n.f||'')+(full?1:0)+(n.k==='rock'?n.v>.7:'');if(n.k==='tree')return treeGeo(n.f,full);if(TREEGEO[k])return TREEGEO[k];const b=new Build();
  if(n.k==='pine'){b.add(cyl(.14,.24,.9,9),'#7a5236',0,.4,0,{top:'#a4744a'});[[.95,1.1,1.0],[.78,1.0,1.62],[.56,.9,2.2],[.32,.7,2.72]].forEach(([r,h,y],i)=>b.add(cone(r,h,13),'#2c7f5e',0,y,0,{top:i>2?'#8fd49a':'#5fb880',sway:.03*(i+1),bump:.1}))}
  if(n.k==='rock'){b.add(sph(1,9,7),'#8d95a3',0,.34,0,{s:.62,sy:.78,top:'#d5dbe2',bump:.5});b.add(sph(1,8,6),'#878f9d',.5,.16,.2,{s:.3,top:'#c9d0d8',bump:.5});b.add(sph(1,8,5),'#6fae58',-.16,.72,.02,{s:.3,sy:.28,top:'#9bd070'});
    if(n.v>.7)for(const[x,y,z,r]of[[.3,.55,.42,.5],[-.35,.4,.45,-.5],[0,.4,.6,.1]])b.add(cone(.09,.34,5),'#7fd8f0',x,y,z,{rx:.7,rz:-r,top:'#e9fbff',glow:.5})}
  if(n.k==='bush'){leafBall(b,0,.38,0,.52,'#3d9456','#94d267',.8);leafBall(b,.34,.28,.12,.34,'#3d9456','#94d267');leafBall(b,-.34,.3,.1,.36,'#3d9456','#94d267');if(full)for(const p of[[.12,.62,.38],[-.25,.45,.42],[.4,.35,.38],[-.02,.3,.56],[-.45,.5,.2],[.3,.66,.12]])b.add(sph(.075,8,6),'#e23b62',...p,{top:'#ff93a6'})}
  if(n.k==='flower'){const c={fl_r:['#e8475e','#ff9aa5'],fl_y:['#ffb21f','#ffe680'],fl_b:['#5b78e6','#b0c4ff']}[n.f];
    for(const[x,z,h]of[[0,0,.42],[.2,.12,.3],[-.17,.14,.33]]){b.add(cyl(.018,.024,h,5),'#4d9e4a',x,h/2,z,{sway:.12,swayY:1});b.add(sph(.08,6,4),'#62b552',x+.07,h*.35,z,{sx:1.5,sy:.35,rz:.5});if(full){for(let i=0;i<5;i++){const a=i/5*TAU;b.add(sph(.065,7,5),c[0],x+Math.cos(a)*.075,h+.02,z+Math.sin(a)*.075,{sy:.6,top:c[1],sway:.05})}b.add(sph(.05,7,5),'#fff0a0',x,h+.05,z,{sway:.05})}}}
  if(n.k==='mush')for(const[x,z,s]of[[0,0,1],[.2,.1,.65]]){b.add(cyl(.05,.07,.2,8),'#f6ead2',x,.1*s,z,{s});b.add(sph(.15,12,8),'#d8503f',x,.2*s,z,{s,sy:.72,top:'#ff8a6b'});for(const a of[0,2,4])b.add(sph(.03,6,4),'#fff6e6',x+Math.cos(a)*.09*s,(.29)*s,z+Math.sin(a)*.09*s,{s})}
  if(n.k==='shell'){const c=n.v>.75;if(c)for(let i=0;i<5;i++){const a=i/5*TAU;b.add(cone(.07,.24,7),'#ff8a5c',Math.sin(a)*.11,.05,Math.cos(a)*.11,{rx:Math.PI/2,ry:a,top:'#ffc49a',sy:1})}
    else{for(let i=-3;i<=3;i++)b.add(sph(.05,7,5),i%2?'#ffd2c4':'#fff0e4',Math.sin(i*.35)*.13,.06,Math.cos(i*.35)*.13-.05,{sz:2,ry:i*.35,sy:.8});b.add(sph(.05,7,5),'#ffb8a6',0,.05,-.07)}}
  return TREEGEO[k]=b.geo()};
// 다리, 광장 바닥, 분수: 우리 마을과 다른 마을섬이 같이 씁니다
function bridgeM(){const g=memo('brGeo',()=>{const b=new Build();for(let i=-9;i<=9;i++){const x=i*.38,y=.02+.55*Math.cos(x/3.7*Math.PI/2);b.add(box(.35,.12,1.9,.04),i%2?'#c98f5c':'#d8a26c',x,y-.07,0,{rz:-Math.sin(x/3.7*Math.PI/2)*.23})}
    for(const s of[-1,1])for(let i=-3;i<=3;i++){const x=i*1.1,y=.55*Math.cos(x/3.7*Math.PI/2);b.add(cyl(.07,.08,.66,8),'#a86f43',x,y+.3,s*.98);b.add(sph(.1,8,6),'#e6b884',x,y+.66,s*.98);if(i<3){const x2=x+1.1,y2=.55*Math.cos(x2/3.7*Math.PI/2);b.add(cyl(.045,.045,Math.hypot(1.1,y2-y),7),'#e0b07c',(x+x2)/2,(y+y2)/2+.48,s*.98,{rz:Math.PI/2+Math.atan2(y2-y,1.1)})}}return b.geo()});const m=new THREE.Mesh(g,MAT.prop);m.castShadow=m.receiveShadow=true;m.userData.keep=1;return m}
function plazaM(){const m=memo('plzM',()=>{const S=1024,tx=canvasTex(S,S,g=>{const c=S/2,r=rng(11),k=S/2/PLAZA.r;g.clearRect(0,0,S,S);g.fillStyle='#c8a584';g.beginPath();g.arc(c,c,c-2,0,TAU);g.fill();const pal=['#f3dcc0','#ecccae','#e4bf9f','#f6e4cc','#efd2b8'];
      for(let i=0;i<6;i++){const a=PLAZA.r/6*i*k,b=PLAZA.r/6*(i+1)*k,n=i?6+i*6:1,off=i*.37;for(let j=0;j<n;j++){const t0=off+j/n*TAU,t1=off+(j+1)/n*TAU,m=5;g.fillStyle=i===5?(j%2?'#e9a99a':'#f7e6d2'):pal[(r()*5)|0];g.beginPath();if(!i)g.arc(c,c,b-m,0,TAU);else{g.arc(c,c,b-m,t0+m/b,t1-m/b);g.arc(c,c,a+m,t1-m/a,t0+m/a,true)}g.closePath();g.fill();g.lineWidth=6;g.lineJoin='round';g.strokeStyle=g.fillStyle;g.stroke()}}});
    const g=new THREE.CircleGeometry(PLAZA.r,48);g.rotateX(-Math.PI/2);g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(g.attributes.position.count*3).fill(1),3));const m=new THREE.Mesh(g,patch(new THREE.MeshLambertMaterial({map:tx,vertexColors:true,transparent:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),{snow:1}));m.receiveShadow=true;return m}).clone();m.userData.keep=1;return m}
function fountM(){const g=memo('ftGeo',()=>{const b=new Build();b.add(cyl(1.35,1.45,.42,22),'#d9c5b0',0,.2,0,{top:'#fff3e2'});b.add(tor(1.32,.12,26),'#fff6e8',0,.42,0,{rx:Math.PI/2});b.add(cyl(1.22,1.22,.05,22),'#6fd3e0',0,.4,0,{top:'#a6efef'});b.add(cyl(.16,.26,.9,12),'#e8d6c2',0,.75,0,{top:'#fff8ec'});b.add(cyl(.6,.2,.2,18),'#e8d6c2',0,1.2,0,{top:'#fff8ec'});b.add(cyl(.52,.52,.04,18),'#8fe4ea',0,1.3,0);b.add(heartGeo(),'#ff8fa3',0,1.72,0,{s:.42,top:'#ffc2cc',glow:.4});return b.geo()});const m=new THREE.Mesh(g,MAT.prop);m.castShadow=m.receiveShadow=true;m.userData.keep=1;return m}
const GRS={};function makeNature(scene){
  for(const n of NODES){n.y=heightAt(n.x,n.z);if(n.k==='bug')continue;const solid=n.k==='tree'||n.k==='pine';
    const m=n.m=new THREE.Mesh(n.k==='twin'?twinGeo():nodeGeo2(n,1),solid?MAT.fade:MAT.prop);m.position.set(n.x,n.y-.02,n.z);m.rotation.y=n.k==='tree'?(n.v-.5)*.5:n.ry;m.scale.setScalar(n.s*(solid?1.15:1));m.castShadow=!['shell','flower','dig'].includes(n.k);m.receiveShadow=true;scene.add(m);n.full=true}
  // 풀과 작은 꽃 장식
  const inst=(geo,n,f,seed,smin)=>{const im=new THREE.InstancedMesh(geo,MAT.prop,n),r=rng(seed);let i=0;for(let t=0;t<n*30&&i<n;t++){const x=(r()-.5)*76,z=(r()-.5)*64;if(!f(x,z))continue;_m.compose(_v.set(x,heightAt(x,z)-.01,z),_q.setFromEuler(_e.set(0,r()*TAU,0)),new THREE.Vector3().setScalar(smin+r()*.6));im.setMatrixAt(i++,_m)}im.count=i;im.receiveShadow=true;im.frustumCulled=false;scene.add(im)};
  const onGrass=(x,z)=>coast(x,z)>6.4&&heightAt(x,z)>-.06&&pathD(x,z)>1.15&&dist(x,z,PLAZA.x,PLAZA.z)>4.9&&dist(x,z,SHOP.x,SHOP.z)>2.7&&Math.abs(x-riverX(z))>2.9&&dist(x,z,POND.x,POND.z)>5;
  const b=new Build();for(let i=0;i<5;i++){const a=i/5*TAU;b.add(cone(.045,.32,4),'#5fae4c',Math.cos(a)*.07,.13,Math.sin(a)*.07,{rx:Math.sin(a)*.4,rz:-Math.cos(a)*.4,top:'#b9e27a',sway:.18,swayY:1})}GRS.g=b.geo();inst(GRS.g,620,onGrass,3,.7);
  const c=new Build();for(let i=0;i<5;i++){const a=i/5*TAU;c.add(sph(.04,5,4),'#ffffff',Math.cos(a)*.05,.13,Math.sin(a)*.05,{sy:.5})}c.add(sph(.032,5,4),'#ffd34d',0,.15,0);c.add(cyl(.012,.012,.13,4),'#5fae4c',0,.06,0);GRS.f=c.geo();inst(GRS.f,190,(x,z)=>onGrass(x,z)&&noise(x*.3+9,z*.3)>.5,8,.8);
  const d=new Build();for(const[x,z,h]of[[0,0,.9],[.12,.1,.7],[-.12,.06,.8]]){d.add(cyl(.014,.02,h,4),'#5c9a4a',x,h/2,z,{sway:.1,swayY:1});d.add(cap(.045,.14,7),'#8a5a35',x,h,z,{sway:.09})}GRS.r=d.geo();inst(GRS.r,46,(x,z)=>{const q=Math.min(Math.abs(x-riverX(z)),dist(x,z,POND.x,POND.z)-POND.r+2.7);return coast(x,z)>6&&q>2.3&&q<2.75&&!BRIDGES.some(b=>dist(x,z,b.x,b.z)<4.5)},12,.7);
  const e=new Build();e.add(cyl(.32,.3,.03,14),'#4fae6a',0,0,0,{top:'#84d68a'});e.add(sph(.09,8,5),'#ff9fc0',.08,.07,.02,{sy:.7,top:'#fff'});
  for(const[a,r]of[[.4,2],[1.6,1.6],[2.9,2.4],[4.4,1.9],[5.4,2.5]]){const m=e.mesh(MAT.prop,false);m.position.set(POND.x+Math.cos(a)*r,WATER_Y+.03,POND.z+Math.sin(a)*r);m.rotation.y=a*3;m.scale.setScalar(.8+r*.15);scene.add(m)}
  // 다리
  for(const q of BRIDGES){const m=bridgeM();m.position.set(q.x,0,q.z);scene.add(m)}
  {const m=plazaM();m.position.set(PLAZA.x,.03,PLAZA.z);scene.add(m)}
  {const m=fountM();m.position.set(PLAZA.x,0,PLAZA.z);scene.add(m)}
  // 벌레
  for(const n of NODES)if(n.k==='bug'){n.m=new THREE.Group();scene.add(n.m);n.kind=null}
}
const bugPos=(n,t)=>{const a=t*.5+n.v*20;return[n.x+Math.sin(a*.7)*1.5+Math.sin(a*2.1)*.3,.75+Math.sin(a*2.7)*.25,n.z+Math.cos(a*.9)*1.4]};
