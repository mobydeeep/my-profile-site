// 한 세상: 마을, 바다, 섬이 한 장면에 이어져 있습니다. 화면을 바꾸지 않고 기준점만 옮깁니다
const OUTR=r=>!r||r==='@sea'||r==='@visit'||r.startsWith('@if');
const VISO=[1500,90],FO=[0,0],MW={x:0,z:0},CV={o:0,s:0,k:.0046,d:12.6,p:.66,snap:1,sd:99};
const plcOf=r=>!r?ocI('home'):r.startsWith('@if')?ocI('f'+farI(r)):null,roomOf=q=>q.k==='home'?'':'@if'+q.f,orgOf=r=>{if(r==='@visit')return VISO;const q=plcOf(r);return q?[q.x,q.z]:[0,0]};
// 지금 서 있는 땅의 물가까지 거리(섬마다 다름), 연못인지
const shoreC=(x,z)=>{if(!me.room||me.room==='@visit')return coast(x,z);const q=plcOf(me.room);return q?q.c(x,z):-20},inPond=(x,z)=>{if(!me.room||me.room==='@visit')return dist(x,z,POND.x,POND.z)<6;const q=FAR[farI(me.room)];return!!q&&(q.ponds||[]).some(p=>dist(x,z,p[0],p[1])<p[2]+1.8)};
// 기준점 옮기기: 우리 마을(SC)과 바다(OCG)를 지금 있는 곳에 맞춰 놓습니다
function setOrg(r){const P=OUTR(r)?SCR:INR;if(IN.parent!==P)P.add(IN);if(!OUTR(r)){U.uFo.value.set(0,0);return}const[a,b]=orgOf(r),H=ocI('home');FO[0]=a;FO[1]=b;U.uFo.value.set(a,b);SC.position.set(H.x-a,0,H.z-b);OCG.position.set(-a,0,-b);MW.x=me.x+a;MW.z=me.z+b}
// 배가 섬 앞바다를 드나들 때: 보이는 것은 그대로 두고 자리 번호만 바꿉니다
function frameTo(r){if(r===me.room)return;if(farI(r)>=0)detNow(farI(r));const was=me.room,ox=FO[0],oz=FO[1];if(!was&&OC.m.home){OC.m.home.traverse(o=>{if(o.isMesh)o.geometry.dispose()});OC.m.home.removeFromParent();delete OC.m.home}if(fish){fish=null;endFish()}setOrg(r);const dx=ox-FO[0],dz=oz-FO[1],mv=o=>{o.x+=dx;o.z+=dz};me.room=roomId=r;mv(me);mv(camT);if(me.ux!=null){me.ux+=dx;me.uz+=dz}for(const c of IN.children)mv(c.position);for(const f of Others.values())if(f.r===was){f.r=r;mv(f);f.tx+=dx;f.tz+=dz}(r?IN:SC).add(MEG);MEG.position.set(me.x,me.y,me.z);target=null;btnK='';syncObjs();MW.x=me.x+FO[0];MW.z=me.z+FO[1];if(Net.peers?.length)readPeers()}
// 이웃한 자리의 사람은 내 기준점으로 바꿔서 봅니다
function toMine(q){const r=typeof q.r==='string'?q.r:'';if(!OUTR(r)||r==='@visit')return q;const[a,b]=orgOf(r),X=num(q.x)+a,Z=num(q.z)+b,w=[X,Z];if(r===me.room||!OUTR(me.room)||me.room==='@visit')return{...q,w};const x=X-FO[0],z=Z-FO[1];return Math.hypot(x-me.x,z-me.z)<175?{...q,r:me.room,x,z,w,o:1}:{...q,w}}
// ---------- 가까운 섬은 자세하게: 조금씩 나눠 지어서 화면이 멈추지 않습니다 ----------
const DET=new Map(),detOn=r=>{const i=farI(r);return i>=0?DET.get(i)?.g||null:null};
const detMk=i=>{const d={i,g:null,rdy:0,it:ZN['@if'+i].gen()};DET.set(i,d);return d};
function detRun(d,ms){const t=performance.now();do{const r=d.it.next();if(r.done){const q=ocI('f'+d.i);d.g=r.value;d.rdy=1;d.g.position.set(q.x,0,q.z);OCG.add(d.g);const m=OC.m[q.k];if(m)m.visible=false;syncObjs();syncNature();return true}}while(performance.now()-t<ms);return false}
const detNow=i=>{const d=DET.get(i)||detMk(i);while(!d.rdy)detRun(d,1e9);return d};
function detDrop(i){const d=DET.get(i);if(!d)return;DET.delete(i);const r='@if'+i;for(const[id,v]of VIEW)if(v.in===r){v.m.removeFromParent();if(v.house)v.m.geometry.dispose();VIEW.delete(id)}if(d.g){d.g.removeFromParent();d.g.traverse(m=>{if(!m.userData.keep)m.geometry?.dispose()})}const z=ZN[r];z.nodes=[];z.N=null;z.M=null}
// 집을 새로 지으면 나무와 등이 비켜서도록 그 섬만 다시 놓습니다
function detRedo(i){detDrop(i);detNow(i)}
const NON=[],herN=()=>me.room?ZN[me.room]?.nodes||NON:NODES;
function*allNodes(){yield*NODES;for(const d of DET.values())if(d.rdy)yield*ZN['@if'+d.i].nodes||NON}
function islUnder(){for(const d of DET.values())if(d.rdy){const r='@if'+d.i;for(const n of ZN[r].nodes||NON)n.under=n.k!=='bug'&&COL.some(c=>c.in===r&&(c.o?.t==='house'?Math.abs(c.x-n.x)<c.w+(n.k==='tree'||n.k==='pine'?.75:.4)&&n.z>c.z-c.d-.6&&n.z<c.z+c.d+1.3:!KIND[n.k].r&&Math.abs(c.x-n.x)<c.w+.1&&Math.abs(c.z-n.z)<c.d+.1))}}
// ---------- 바다: 물은 하나, 가까운 두 섬의 바닥 모양을 읽어 얕은 물과 파도를 그립니다 ----------
const HTX={};let WM=null;const OCE=new THREE.Group(),BTG=new THREE.Group();
function*htGen(q){if(q.k==='home'||q.dm!=null)return W.ht;if(HTX[q.k])return HTX[q.k];const N=128,H=new Uint8Array(N*N*4);for(let j=0;j<N;j++){for(let i=0;i<N;i++){const k=(j*N+i)*4;H[k]=clamp((q.h((i/(N-1)-.5)*WORLD,(j/(N-1)-.5)*WORLD)+2.2)/3*255,0,255);H[k+3]=255}if(j%6===5)yield}const t=new THREE.DataTexture(H,N,N);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return HTX[q.k]=t}
function waterMk(){const w=W.water,u=w.uniforms,fn='uniform sampler2D uH2;uniform vec4 uPl;float hAt(vec2 p){vec2 a=(p-uPl.xy)/112.+.5,b=(p-uPl.zw)/112.+.5;if(a.x>0.&&a.y>0.&&a.x<1.&&a.y<1.)return texture2D(uH,a).r*3.-2.2;if(b.x>0.&&b.y>0.&&b.x<1.&&b.y<1.)return texture2D(uH2,b).r*3.-2.2;return -2.2;}\n';
  const cut=(s,a,b)=>{if(!s.includes(a))throw Error('물 셰이더: '+a.slice(0,40));return s.replace(a,b)};let vs=w.vertexShader,fs=w.fragmentShader;
  vs=cut(vs,'void main(){vec3 q=position;','uniform vec2 uOff;'+fn+'void main(){vec3 q=position+vec3(uOff.x,0.,uOff.y);');vs=vs.replace(/vec2 u=q\.xz.*?r\*3\.-2\.2;/,'float h=hAt(q.xz);');fs=cut(fs,'void main(){vec2 p=vP.xz,','uniform vec2 uFr;'+fn+'void main(){vec2 p=vP.xz,');fs=fs.replace(/,u=p\/.*?r\*3\.-2\.2;/,';float h=hAt(p);');fs=cut(fs,'smoothstep(34.,72.,vD)','smoothstep(uFr.x,uFr.y,vD)');if(/\/112\.\+\.5;float h=\(/.test(vs+fs))throw Error('물 셰이더 바꾸기');
  const m=new THREE.ShaderMaterial({uniforms:{...u,uH:{value:W.ht},uH2:{value:W.ht},uPl:{value:new THREE.Vector4(0,0,9e3,9e3)},uOff:{value:new THREE.Vector2()},uFr:{value:new THREE.Vector2(34,72)},uDeep:{value:new THREE.Color('#1f86b8')},uShal:{value:new THREE.Color('#86ead9')},uRain:{value:0}},transparent:true,vertexShader:vs,fragmentShader:fs});
  WM=new THREE.Mesh(seaGeo(340,140),m);WM.frustumCulled=false;WM.renderOrder=1;SCR.add(WM)}
function worldInit(){waterMk();SCR.fog=new THREE.Fog('#cfe',32,68);OCG.add(OCE,BTG);setOrg('')}
let hGen=null,hK='';const SKT={k:0,a:new THREE.Color('#6fc4f0'),b:new THREE.Color('#fff0d0'),p:0};
function waterTick(dt){const u=WM.material.uniforms,x=camT.x+FO[0],z=camT.z+FO[1];WM.position.set(-FO[0],WATER_Y,-FO[1]);u.uOff.value.set(x,z);
  if(me.room==='@visit'){u.uH.value=u.uH2.value=W.ht;u.uPl.value.set(VISO[0],VISO[1],9e3,9e3)}else{const L=SEAI.map(q=>[dist(q.x,q.z,x,z),q]).sort((a,b)=>a[0]-b[0]).slice(0,2),P=[];if(hGen){const t=performance.now();while(performance.now()-t<2){if(hGen.next().done){hGen=null;break}}}for(const[d,q]of L){const t=q.k==='home'||q.dm!=null?W.ht:HTX[q.k];if(!t&&!hGen&&d<190&&!DET.has(q.f))hGen=htGen(q);P.push(t?[t,q.x,q.z]:[W.ht,9e3,9e3])}u.uH.value=P[0][0];u.uH2.value=P[1][0];u.uPl.value.set(P[0][1],P[0][2],P[1][1],P[1][2])}
  const f=FAR[farI(me.room)],e=CV.s2?1:1-Math.exp(-dt*.8);CV.s2=0;u.uDeep.value.lerp(_c.set(f?f.deep:'#1f86b8'),e);u.uShal.value.lerp(_c.set(f?f.shal:me.room==='@sea'?'#5fc8d8':'#86ead9'),e)}
// ---------- 시점: 걸을 때는 위에서, 배를 타면 뒤에서. 두 시점을 부드럽게 잇습니다 ----------
const wrapA=a=>{a%=TAU;return a>Math.PI?a-TAU:a<-Math.PI?a+TAU:a},inlandB=()=>onBoat()&&shoreC(me.x,me.z)>.6;
function camOut(dt,d0,p0){const e=r=>CV.snap?1:1-Math.exp(-dt*r),bt=onBoat()||me.hb>T,inl=bt&&inlandB();CV.sd=ocNear(MW.x,MW.z)[1];CV.o=lerp(CV.o,bt?inl?.25:1:0,e(2.1));CV.s=lerp(CV.s,bt?smooth(6,52,CV.sd):0,e(1.3));const s=CV.s,o=CV.o,d=lerp(d0,lerp([12.6,14.8,17.4][D.opt.z??1],[14.5,17,20][D.opt.z??1],s),o),p=lerp(p0,lerp(.5,.21,s),o);CV.d=lerp(CV.d,d,e(PL?5:3.4));CV.p=lerp(CV.p,p,e(3.4));CV.k=lerp(CV.k,lerp(.0046,lerp(.0024,.00013,s),o),e(3));
  if(bt&&!inl){if(OC.spin<=T){const w=wrapA(me.ry+Math.PI-OC.yaw),r=mv0()>.15?1.25:.5;OC.yaw=wrapA(OC.yaw+clamp(w*r,-1.7,1.7)*dt)}}else{OC.yaw=wrapA(OC.yaw)*(CV.snap?0:Math.exp(-dt*2.8));if(Math.abs(OC.yaw)<.004)OC.yaw=0}CV.s2=CV.snap||CV.s2;CV.snap=0;return[CV.d,CV.p,OC.yaw,3.4*o]}
const boatTop=()=>lerp(5.6,seaTop(),CV.s)*(inlandB()?.8:1);
// ---------- 하늘, 안개, 파도 ----------
function envOut(dt){waterTick(dt);const c=W.cur,N=c.n,o=CV.o,s=CV.s,st=OC.st,fg=OC.fg,S=W.sky.uniforms,F=W.fxs,q=FAR[farI(me.room)],e=1-Math.exp(-dt*.9),tw=onTower();
  if(q&&q.sky){const k=SKT.k<.02?1:e;SKT.a.lerp(_c.set(q.sky[0]),k);SKT.b.lerp(_c.set(q.sky[1]),k)}SKT.k=lerp(SKT.k,q&&q.sky?q.sky[2]*(1-N*.85):0,e);S.a.value.lerp(SKT.a,SKT.k);S.b.value.lerp(SKT.b,SKT.k);S.a.value.lerp(_c.set('#2f3a50'),st*.88).lerp(_c.set('#dfe6ea'),fg*.8);S.b.value.lerp(_c.set('#5f6b7e'),st*.88).lerp(_c.set('#e6ebee'),fg*.9);S.uCl.value=Math.max(S.uCl.value,st);
  SCR.fog.color.copy(S.b.value);const li=lightOn()?.35:0,bn=lerp(lerp(lerp(48,115,s),60,st),4,fg),bf=lerp(lerp(lerp(132,lerp(345,265,N*(1-li)),s),150,st),46,fg),near=tw?70:lerp(32,bn,o),far=tw?170:lerp(68,bf,o),k=snapF.k!==me.room&&!onBoat()?1:1-Math.exp(-dt*3);snapF.k=me.room;SCR.fog.near=lerp(SCR.fog.near,near,k);SCR.fog.far=lerp(SCR.fog.far,far,k);const fr=Math.max(160,Math.ceil((SCR.fog.far+92)/12)*12);if(CAM.far!==fr){CAM.far=fr;CAM.updateProjectionMatrix()}
  const u=WM.material.uniforms;u.uFog.value.copy(S.b.value);u.uFr.value.set(SCR.fog.near+2,SCR.fog.far+4);u.uRain.value=Math.max(c.rain,st);F.rain.uniforms.uO.value=Math.max(c.rain,st);const fx=q?.fx==='leaf'?.9:q?.fx==='spore'?.7:q&&q.fx!=='steam'?.16:0;SKT.p=lerp(SKT.p,fx,e);F.petal.uniforms.uO.value=Math.max(c.petal,SKT.p)*(1-s);
  LT.sun.intensity*=1-Math.max(st,fg)*.7;LT.hemi.intensity=LT.hemi.intensity*(1-st*.3)+(OC.fl>T?2.4:0)+N*s*(.25+li)}
const snapF={k:''};
// ---------- 매 프레임: 앞바다 드나들기, 먼 섬 보이기 ----------
function frameTick(){if(!OUTR(me.room)||me.room==='@visit')return;MW.x=me.x+FO[0];MW.z=me.z+FO[1];if(onBoat()&&T>(OC.mv||0)&&!me.hop){const[q,d]=ocNear(MW.x,MW.z),lx=MW.x-q.x,lz=MW.z-q.z,big=q.r>30,e=big?(lx/57)**2+(lz/51)**2:(d+q.r)**2/((q.r+12)**2),cur=plcOf(me.room);if(e<1&&cur!==q)frameTo(roomOf(q));else if(cur){const a=MW.x-cur.x,b=MW.z-cur.z,f=cur.r>30?(a/61)**2+(b/55)**2:(a*a+b*b)/((cur.r+17)**2);if(f>1)frameTo('@sea')}}}
let wT=0,mG=null;function worldTick(dt){if(!SMB.ok&&playing&&(onBoat()||T>12))smStep(2);const out=OUTR(me.room)&&me.room!=='@visit',bt=out&&playing&&(onBoat()||CV.o>.04);SC.visible=OUTR(me.room)&&me.room!=='@visit'&&(!me.room||bt&&dist(MW.x,MW.z,ocI('home').x,ocI('home').z)<172);OCG.visible=out;if(!out)return;MW.x=me.x+FO[0];MW.z=me.z+FO[1];
  if(T>wT){wT=T+.5;const L=SEAI.map(q=>[dist(q.x,q.z,MW.x,MW.z),q]).sort((a,b)=>a[0]-b[0]);if(bt&&!mG)for(const[d,q]of L)if(!OC.m[q.k]&&d<420&&!(q.k==='home'&&SC.visible&&d<120)){mG={q,it:ocGen(q)};break}
    const near=L.filter(([d,q])=>q.f>=0&&d-q.r<92).slice(0,2).map(q=>q[1].f),cur=farI(me.room);if(bt&&!([...DET.values()].some(d=>!d.rdy)))for(const i of near)if(!DET.has(i)){detMk(i);break}for(const i of[...DET.keys()]){if(i===cur)continue;const q=ocI('f'+i),d=dist(q.x,q.z,MW.x,MW.z)-q.r;if(d>150||!bt&&DET.size>3)detDrop(i)}}
  if(mG){const t=performance.now();do{const r=mG.it.next();if(r.done){OCG.add(OC.m[mG.q.k]=r.value);mG=null;wT=0;break}}while(performance.now()-t<2.5)}else for(const d of DET.values())if(!d.rdy){detRun(d,4);break}
  const cur=farI(me.room);for(const q of SEAI){const m=OC.m[q.k],d=dist(q.x,q.z,MW.x,MW.z),D_=q.f>=0?DET.get(q.f):null,full=q.f<0?SC.visible:!!D_?.g;if(D_?.g)D_.g.visible=q.f===cur||bt;if(m)m.visible=bt&&!full&&d<430}
  const g=W.cur?.n||0;if(GEO.ocgl)GEO.ocgl.opacity=clamp((g-.4)*1.5,0,.85);for(const k in OC.m)OC.m[k].userData.gl.visible=g>.45||OC.fg>.4;boatsTick();
  if(playing&&onBoat())oceanTick(dt);else{OCE.visible=false;OC.st=lerp(OC.st,0,1-Math.exp(-dt*1.4));OC.fg=lerp(OC.fg,0,1-Math.exp(-dt*1.4));const e=$('seamap');if(e)e.hidden=true}
  // 배 없이 깊은 물에 남겨지면 가까운 뭍으로 건져 줍니다
  if(playing&&!onBoat()&&!me.sit&&!me.hop&&!me.vh&&gyAt(me.x,me.z)<SWH){OC.dp=(OC.dp||0)+dt;if(OC.dp>1){OC.dp=0;toLand();UI.toast('펠로 선장이 건져 주었어요')}}else OC.dp=0}
// ---------- 배: 어디에나 내리고, 내린 자리에 그대로 둡니다 ----------
const dockHit=(q,x,z)=>q.k==='home'||q.dm!=null?Math.abs(x-PIER.x)<PIER.w+.55&&z<PIER.z1+.4&&z>PIER.z0-3:(FAR[q.f].dk||[]).some(k=>Math.abs(x-k[0])<k[2]+.55&&Math.abs(z-k[1])<k[3]+.45),brHit=(q,x,z)=>q.k==='home'||q.dm!=null?!!bridgeAt(x,z):fBr(FAR[q.f],x,z)>-1;
const ocFree=(x,z)=>{if(Math.abs(x)>SEAW||Math.abs(z)>SEAH)return false;const[q,d]=ocNear(x,z);if(d<24){const a=x-q.x,b=z-q.z;if(q.c(a,b)>-5.4&&(q.h(a,b)>-.9||dockHit(q,a,b)||brHit(q,a,b)))return false}for(const e of OC.L.values())if(e.rk)for(const[a,b,r]of e.rk)if(dist(x,z,a,b)<r+.9)return false;return true};
const boatGo=(x,z)=>!OUTR(me.room)||me.room==='@visit'?false:ocFree(x+FO[0],z+FO[1])||!me.room&&waterOK(x,z);
// 발 디딜 수 있는 마른 땅
const footOK=(x,z)=>gyAt(x,z)>-.32&&!(me.room?blockedIn(x,z):blockedAt(x,z));
function shoreSpot(R=5.6,x0=me.x,z0=me.z,av){if(me.room==='@sea'||!OUTR(me.room))return null;for(let r=.6;r<R;r+=.3)for(let i=0;i<26;i++){const a=i/26*TAU,x=x0+Math.cos(a)*r,z=z0+Math.sin(a)*r;if(!(av&&dist(x,z,...av)<.85)&&footOK(x,z)){let n=0;for(let k=0;k<8;k++)if(footOK(x+Math.cos(k*.785)*.7,z+Math.sin(k*.785)*.7))n++;if(n>3)return[x,z]}}return null}
function toLand(){me.vh='';me.pl='';me.plv='';const p=shoreSpot(30)||null;if(p){me.x=p[0];me.z=p[1]}else if(!me.room){me.x=PIER.x;me.z=PIER.z1-.8}else{const q=FAR[farI(me.room)];if(q)[me.x,me.z]=q.bal}me.y=gyAt(me.x,me.z);snapCam=true}
// 폴짝 뛰어 옮겨 타기
function hopTo(x,z,y,cb){const d=dist(x,z,me.x,me.z);me.hop={x0:me.x,z0:me.z,y0:me.y,x,z,y,t:T,d:clamp(d/7.5,.34,.75),cb};me.busy=T+me.hop.d+.06;me.vx=me.vz=0;if(d>.05)me.ry=Math.atan2(x-me.x,z-me.z);Snd.fx('shot')}
function hopTick(){const q=me.hop;if(!q)return;const u=clamp((T-q.t)/q.d,0,1);me.x=lerp(q.x0,q.x,u);me.z=lerp(q.z0,q.z,u);me.y=lerp(q.y0,q.y,u)+Math.sin(u*Math.PI)*(.55+q.d*.6);me.mv=0;if(u>=1){me.hop=null;me.y=q.y;q.cb?.()}}
const btKey=()=>'bt_'+Net.uid,btOK=b=>b&&typeof b.r==='string'&&OUTR(b.r)&&b.r!=='@visit'&&b.r!=='@sea'&&(farI(b.r)<0||!!FAR[farI(b.r)])&&Number.isFinite(b.x)&&Number.isFinite(b.z)&&Math.abs(b.x)<70&&Math.abs(b.z)<70;
const btList=()=>Object.keys(Net.world).filter(k=>k.startsWith('bt_')&&btOK(Net.world[k])).map(k=>{const b=Net.world[k],[a,c]=orgOf(b.r);return{k,...b,wx:b.x+a,wz:b.z+c}});
const btClear=k=>{if(btOK(Net.world[k]))Net.putDoc('world',k,{r:'-',t:Date.now()})};
function boatIn(x,z,ry,cb){fish=null;endFish();me.act='';me.hold='';if(me.sit){me.sit=null;me.lay=0;me.ride=null}me.sw=0;me.hb=T+3;hopTo(x,z,WATER_Y+.36,()=>{me.hb=0;me.vh='boat';me.pl='';me.plv='';me.ry=ry;Fp.yaw=ry;Snd.fx('splash');burst(x,0,z,'#e8fbff',14,2);cb?.();if(!D.px.t_boat){D.px.t_boat=1;touch();UI.toast('어디든 저어 가세요. 물가에 다가가면 내릴 수 있어요')}else if(!D.px.t_bpark){D.px.t_bpark=1;touch();UI.toast('배는 내린 자리에 그대로 있어요. 다시 와서 타면 돼요')}})}
// 선착장에는 언제나 배가 한 척 있습니다
function pierBoat(){const h_=!me.room,q=h_?null:FAR[farI(me.room)];if(!h_&&!q)return;let x,z,ry;if(h_||q.dm!=null){x=PIER.x+2.2;z=PIER.z1+1.1;ry=0}else{const[a,b]=dockD[q.dock[2]];x=q.bt[0]+a*2.2;z=q.bt[1]+b*2.2;ry=Math.atan2(a,b)}for(let r=0;r<9&&!boatGo(x,z);r+=.5){x+=Math.sin(ry)*.5;z+=Math.cos(ry)*.5}boatIn(x,z,ry,()=>btClear(btKey()))}
function boatFind(add){for(const b of btList()){if(b.r!==me.room)continue;const d=dist(b.x,b.z,me.x,me.z);if(d<6.6)add({x:b.x,z:b.z,y:1.1,label:'배 타기',icon:'star',run:()=>{const c=btList().find(q=>q.k===b.k);if(!c){UI.toast('방금 다른 사람이 배를 타고 갔어요');return}boatIn(c.x,c.z,num(c.ry),()=>{btClear(c.k);btClear(btKey())})}},.1+d*.17,-.1)}if(me.room)plTarget(add)}
// 어느 물가에서나 내립니다
function boatLand(){if(me.hop)return;const p=shoreSpot(),drv=me.vh==='boat';if(!p){UI.toast('물가에 조금 더 가까이 가면 내릴 수 있어요');return}fish=null;endFish();me.act='';if(drv)Net.putDoc('world',btKey(),{r:me.room,x:+me.x.toFixed(2),z:+me.z.toFixed(2),ry:+me.ry.toFixed(2),bs:bsOf(me)?1:0,t:Date.now()});me.vh='';me.pl='';me.plv='';Snd.fx('splash');hopTo(p[0],p[1],gyAt(...p),()=>{Snd.fx('close');const i=farI(me.room);if(i>=0)farHi(i)})}
const boatOff=()=>toLand();
// 노 젓는 사람이 내리면 옆 사람도 함께 내립니다. 연결이 끊기면 노를 넘겨받습니다
const oars=()=>{me.pl='';me.plv='';me.vh='boat';UI.toast('노를 넘겨받았어요');return true};
function mateBoat(f){if(!f)return oars();if(f.r===me.room){if(f.vh==='boat'){me.lb=[f.tx,f.tz];return null}const c=me.lb||[f.x,f.z],p=shoreSpot(8,...c,shoreSpot(5.6,...c))||shoreSpot(8);if(!p)return oars();me.pl='';me.plv='';hopTo(p[0],p[1],gyAt(...p),()=>{const i=farI(me.room);if(i>=0)farHi(i)});return true}
  if(f.r==='@sky'){if(OC.mv>T)return true;OC.mv=T+1.4;OC.back=[MW.x,MW.z];me.pl='';me.plv='';skyVeil(['회오리바람이 배를 들어 올렸어요!','배가 구름 위로 둥실 떠올라요'],2600,()=>setPlace('@sky',f.x+.7,f.z+.2),skyHi);return true}if(OUTR(f.r)&&f.vh==='boat'){me.pl='';me.plv='';boardMate([...Others].find(([,q])=>q===f)?.[0]);return true}return oars()}
// 상대의 배에 옮겨 타기: 가까우면 폴짝, 멀리 있으면 그 배로 갑니다
function boardMate(id){const f=Others.get(id);if(!f||f.vh!=='boat'||[...Others.values()].some(q=>q.pl===id)||me.hop||OC.mv>T)return false;const sit=()=>{me.pl=id;me.plv='boat';me.vh='';me.hb=0;Snd.fx('heart');floatIcon('heart',4)};me.hold='';if(me.sit){me.sit=null;me.lay=0;me.ride=null}if(f.r===me.room&&dist(f.x,f.z,me.x,me.z)<14){me.hb=T+3;hopTo(f.x,f.z,WATER_Y+.36,sit);return true}if(!f.w)return false;OC.mv=T+1.2;const[x,z]=f.w;fade(()=>{me.vh='';me.pl='';const[q,d]=ocNear(x,z),r=d<(q.r>30?14:10)?roomOf(q):'@sea',[a,b]=orgOf(r);placeRaw(r,x-a,z-b);sit()});return true}
// 물 위로 바로 옮기기
function placeRaw(r,x,z){setPlace(r,x,z);me.x=x;me.z=z;camT.set(x,0,z);snapCam=true;CV.snap=1;MW.x=x+FO[0];MW.z=z+FO[1];if(Net.peers?.length)readPeers()}
// 먼바다의 한 지점으로 (구름나라에서 돌아올 때)
function oceanGo(x,z,ry){if(OC.mv>T)return;OC.mv=T+1.2;fish=null;endFish();me.hold='';Snd.fx('splash');fade(()=>{const[q,d]=ocNear(x,z),r=d<8?roomOf(q):'@sea',[a,b]=orgOf(r);me.pl='';me.vh='boat';placeRaw(r,x-a,z-b);me.vh='boat';me.ry=ry;Fp.yaw=ry;OC.yaw=wrapA(ry+Math.PI)})}
// 세워 둔 배 그리기
const BTM=new Map();let btT=0,btL=[];function boatsTick(){if(T>btT){btT=T+.4;btL=btList();for(const[k,m]of BTM)if(!btL.some(b=>b.k===k)){m.removeFromParent();BTM.delete(k)}for(const b of btL){let m=BTM.get(b.k);const s=b.bs?'duckb':'sboat';if(m&&m.userData.s!==s){m.removeFromParent();m=null}if(!m){m=new THREE.Mesh(itemGeo(s),MAT.actor);m.userData={s,keep:1};m.castShadow=true;BTG.add(m);BTM.set(b.k,m)}m.userData.b=b}}for(const m of BTM.values()){const b=m.userData.b,d=dist(b.wx,b.wz,MW.x,MW.z);m.visible=d<150;if(!m.visible)continue;m.position.set(b.wx,WATER_Y-.06+Math.sin(T*1.6+b.wx)*.04,b.wz);m.rotation.set(Math.sin(T*1.1+b.wz)*.02,num(b.ry),Math.sin(T*1.3)*.03)}}
