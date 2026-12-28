// 얕은 물 걷기와 헤엄, 바다와 파도
// ---------- 물에 들어가기 ----------
const SWH=-1.62,SWD=.52;// 들어갈 수 있는 바닥 높이, 헤엄을 시작하는 깊이
const wetZone=r=>!r||r==='@visit'||r.startsWith('@is')&&r!=='@is3';
const bedAt=(x,z,r=me.room)=>!wetZone(r)?9:r&&r!=='@visit'?ZN[r].gy(x,z):bridgeAt(x,z)||!r&&(pierAt(x,z)||iceAt(x,z))?9:heightAt(x,z);
const depthAt=(x,z,r)=>WATER_Y-bedAt(x,z,r);
const swimming=(o,r)=>!o.vh&&!o.pl&&!o.sit&&wetZone(r)&&depthAt(o.x,o.z,r)>SWD;
// 물 위에서도 막히는 것: 배가 매인 자리, 섬 바깥 깊은 곳
for(let i=0;i<6;i++)if(i!==3){const z=ZN['@is'+i],b=z.block,q=ISLE[i];z.block=function(x,zz,r){if(!isPl(q,x,zz)){const y=isGY(q,x,zz);if(y<-.36&&y>SWH&&isC(q,x,zz)>-3.4)return this.cols.some(c=>dist(x,zz,c.x,c.z)<c.r+r)}return b.call(this,x,zz,r)}}
{const _v=vBlock;vBlock=function(V,x,z,r=.24){if(!bridgeAt(x,z)){const h_=heightAt(x,z);if(h_<=-.36&&h_>SWH)return vCols(V).some(c=>boxHit(c,x,z,r))}return _v(V,x,z,r)}}
// 물결 고리와 물방울
const Rip={L:[],i:0,add(x,z,s=1,y=WATER_Y){if(!this.L.length)for(let i=0;i<18;i++){const m=new THREE.Mesh(memo('ripg',()=>{const g=new THREE.RingGeometry(.78,1,34);g.rotateX(-Math.PI/2);return g}),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false}));m.renderOrder=2;m.visible=false;this.L.push({m,t:-9,s:1})}const o=this.L[this.i=(this.i+1)%18];o.t=T;o.s=s;o.m.position.set(x,y+.035,z);(me.room?IN:SC).add(o.m);o.m.visible=true},tick(){for(const o of this.L){if(!o.m.visible)continue;const u=(T-o.t)/1.5;if(u>1){o.m.visible=false;continue}o.m.scale.setScalar(o.s*(.18+u*.85));o.m.material.opacity=.62*(1-u)*(1-u)*(1-U.uNight.value*.45)}}};
// 헤엄 자세: 움직이면 엎드려 개구리헤엄, 멈추면 선 채로 둥둥
function swimPose(g,o,room,mv,dt){const on=swimming(o,room)&&!o.lay&&!o.ds;o.swk=lerp(o.swk||0,on?1:0,1-Math.exp(-dt*9));const dep=wetZone(room)&&!o.vh&&!o.pl&&!o.sit?depthAt(o.x,o.z,room):-1;if(dep>.06&&mv>.12){o.wsa=(o.wsa||0)+dt*(on?1.5:3.2);if(o.wsa>1){o.wsa=0;Rip.add(o.x-Math.sin(o.ry)*.15,o.z-Math.cos(o.ry)*.15,on?1.25:.8);burst(o.x+Math.sin(o.ry)*.25,WATER_Y+.08,o.z+Math.cos(o.ry)*.25,'#e8fbff',on?5:4,on?1.3:1.6);if(o===me)Snd.hiss(on?.22:.12,on?.075:.06,on?900:1500)}}else if(on){o.wsa=(o.wsa||0)+dt*.55;if(o.wsa>1){o.wsa=0;Rip.add(o.x,o.z,.9)}}
  const k=o.swk;if(k<.02){if(o.swx){g.rotation.x=0;o.swx=0}return}o.swx=1;const P=g.userData.P,m=smooth(.08,.5,mv);o.swm=lerp(o.swm||0,m,1-Math.exp(-dt*6));const w=o.swm*k,ph=o.swp=(o.swp||0)+dt*lerp(2.4,5.6,o.swm),c=Math.sin(ph),pull=Math.max(0,c),bob=Math.sin(T*2.1+(o.x||0))*.03;
  g.rotation.x=lerp(.12,1.08,w)+Math.sin(ph+.6)*.09*w;g.position.y=lerp(g.position.y,WATER_Y+lerp(-.42,.02,o.swm)+bob+Math.max(0,Math.sin(ph+.4))*.07*o.swm,k);g.position.x-=Math.sin(o.ry)*.42*w;g.position.z-=Math.cos(o.ry)*.42*w;
  const A=P.arms,L=P.legs,q=(r,a,v)=>r[a]=lerp(r[a],v,k);q(A[0].rotation,'x',lerp(-1.1+c*.35,-2.75+pull*1.35,o.swm));q(A[1].rotation,'x',lerp(-1.1-c*.35,-2.75+pull*1.35,o.swm));q(A[0].rotation,'z',lerp(-.95-c*.3,-.12-pull*1.25,o.swm));q(A[1].rotation,'z',lerp(.95-c*.3,.12+pull*1.25,o.swm));const kk=Math.max(0,Math.sin(ph-1.1));q(L[0].rotation,'x',lerp(c*.5,.25-kk*.95,o.swm));q(L[1].rotation,'x',lerp(-c*.5,.25-kk*.95,o.swm));q(P.head.rotation,'x',lerp(-.08,-.86,o.swm))}
let swTold=0;function swimTick(dt){const inWater=!me.sit&&!me.vh&&!me.pl&&wetZone(me.room)&&depthAt(me.x,me.z)>.06;me.wet=inWater?depthAt(me.x,me.z):0;me.sw=swimming(me,me.room)?1:0;if(me.sw){if(me.act==='fish'){fish=null;endFish();me.act=''}if(!D.px.t_sw){D.px.t_sw=1;touch();UI.toast('첨벙! 헤엄치면서 잠수도 할 수 있어요')}}Rip.tick()}
// 잠수: 하루 여섯 번까지 바닷속에서 무언가를 줍습니다
const dvN=()=>D.px.dv?.d===today()?num(D.px.dv.n):0;function dive(){if(T<(me.dvT||0))return;me.dvT=T+2.6;me.busy=T+1.7;me.dive=T;Snd.fx('splash');Rip.add(me.x,me.z,1.7);burst(me.x,WATER_Y+.1,me.z,'#e8fbff',12,2.4);later(.5,()=>Rip.add(me.x,me.z,.7));later(1.5,()=>{Snd.fx('splash');Rip.add(me.x,me.z,1.9);burst(me.x,WATER_Y+.1,me.z,'#e8fbff',14,2.8);const n=dvN();ev('dive');if(n>=(bfOn('swim')?9:6)){UI.toast('오늘 바닥은 다 뒤졌어요. 그래도 시원하네요!');return}D.px.dv={d:today(),n:n+1};const sea=me.room||coast(me.x,me.z)<5,L=sea?[['shell',5],['star',3],['coral',1.2],['pearl',.5],['coinold',1],['bottle',.7]]:[['stone',4],['coinold',2],['iron',1.4],['bottle',1],['bone',1]];let r=Math.random()*L.reduce((s,q)=>s+q[1],0),k=L[0][0];for(const[q,w]of L)if((r-=w)<0){k=q;break}give(k,1,true);if(k==='bottle')later(1.6,readBottle);if([...Others.values()].some(f=>f.r===me.room&&swimming(f,f.r)&&dist(f.x,f.z,me.x,me.z)<4)&&!MY.cl.sw){MY.cl.sw=1;reward(1,60);UI.toast('나란히 헤엄친 날! 하트 1개를 받았어요')}})}
// main.js가 준비된 뒤에 이어 붙입니다
function swimHook(){
{const _b=blockedAt;blockedAt=function(x,z,r=.24){if(blockedAt.wade&&!bridgeAt(x,z)&&!pierAt(x,z)){const h_=heightAt(x,z);if(h_<=-.36){if(h_<SWH)return true;for(const c of COL)if(!c.in&&boxHit(c,x,z,r))return true;for(const k in PROJ)if(dist(x,z,PROJ[k].x,PROJ[k].z)<PROJ[k].r+r)return true;return false}}return _b(x,z,r)};
const _k=blk;blk=(x,z)=>{if(me.room||me.vh||me.pl)return _k(x,z);blockedAt.wade=1;try{return blockedAt(x,z)}finally{blockedAt.wade=0}}}
{const _f=findTarget;findTarget=function(){if(me.sw&&!PL&&!deco&&!GM.on&&!me.sit&&!me.vh&&!me.pl){const vt=vhTarget();if(vt&&vt.label&&/타기|내리기/.test(vt.label))return vt;const f=[...Others.entries()].find(([,f])=>f.r===me.room&&dist(f.x,f.z,me.x,me.z)<1.7);return{t:'dive',label:'잠수하기',icon:'drop',run:dive,altB:f?{label:me.hold?'손 놓기':'손잡기',run:()=>{me.hold=me.hold?'':f[0];Snd.fx('heart')}}:null}}return _f()}}
}

// ---------- 바다: 여러 갈래 물결, 하늘이 비치는 수면, 밀려왔다 부서지는 파도 ----------
const SEAV=`uniform float uK,uD0,uT;uniform sampler2D uH;varying vec3 vP;varying float vD;varying float vW;varying vec3 vV;
void main(){vec3 q=position;vec2 u=q.xz/${WORLD}.+.5;float h=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?-2.2:texture2D(uH,u).r*3.-2.2;float a=smoothstep(.05,1.5,(${WATER_Y})-h);
float w=sin(dot(q.xz,vec2(.42,.3))+uT*1.05)*.062+sin(dot(q.xz,vec2(-.36,.62))+uT*1.32)*.04+sin(dot(q.xz,vec2(.15,-1.12))+uT*1.7)*.022;vW=w*a;vP=q;q.y+=w*a+sin(uT*.62)*.038;
vec4 wp=modelMatrix*vec4(q,1.);vV=cameraPosition-wp.xyz;vec4 mvPosition=modelViewMatrix*vec4(q,1.);${CURVE}vD=-mvPosition.z;gl_Position=projectionMatrix*mvPosition;}`;
const SEAF=`uniform float uT,uNight,uRain;uniform sampler2D uH,uCn;uniform vec3 uDeep,uShal,uLight,uFog,uSun,uSc,a,b,uLit;uniform float uCl;varying vec3 vP;varying float vD,vW;varying vec3 vV;
vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
void main(){vec2 p=vP.xz,u=p/${WORLD}.+.5;float h=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?-2.2:texture2D(uH,u).r*3.-2.2;float tide=sin(uT*.62)*.038,dr=${WATER_Y}+tide-h,dep=clamp(dr/1.5,0.,1.),far=smoothstep(26.,62.,vD);
vec2 q1=p*.105+vec2(uT*.011,uT*.007),q2=p*.19+vec2(-uT*.013,uT*.010);float e=.011;
float n1=texture2D(uCn,q1).g,n2=texture2D(uCn,q2+3.7).g;vec2 g=vec2(texture2D(uCn,q1+vec2(e,0.)).g-n1,texture2D(uCn,q1+vec2(0.,e)).g-n1)+vec2(texture2D(uCn,q2+3.7+vec2(e,0.)).g-n2,texture2D(uCn,q2+3.7+vec2(0.,e)).g-n2)*.8;
vec2 sl=vec2(cos(dot(p,vec2(.42,.3))+uT*1.05)*.42*.062+cos(dot(p,vec2(-.36,.62))+uT*1.32)*-.36*.04,cos(dot(p,vec2(.42,.3))+uT*1.05)*.3*.062+cos(dot(p,vec2(-.36,.62))+uT*1.32)*.62*.04)*1.6*smoothstep(.02,.6,dep);
vec3 N=normalize(vec3(-sl.x-g.x*(1.15-far*.75),1.,-sl.y-g.y*(1.15-far*.75))),V=normalize(vV);
vec3 c=mix(uShal,mix(uShal,uDeep,.6),smoothstep(.04,.36,dep));c=mix(c,uDeep,smoothstep(.3,.72,dep));c*=.95+vW*1.5+(n1-.5)*.07;
vec2 wb=g*.55;float r1=texture2D(uCn,p*.062+wb+vec2(uT*.0095,-uT*.004)).b,r2=texture2D(uCn,p*.074-wb+vec2(-uT*.007,uT*.0085)+.37).b,ca=smoothstep(.10,.62,min(r1,r2)*1.5)+max(r1,r2)*.16;c+=ca*vec3(.17,.22,.19)*(1.-smoothstep(.1,1.,dep)*.72)*(1.-far)*(1.-uNight*.6);
c*=uLight;
vec3 R=reflect(-V,N);R.y=abs(R.y);float F=.03+.97*pow(1.-clamp(dot(N,V),0.,1.),4.2);vec3 sk=mix(b,a,smoothstep(0.,.62,R.y));float cl=texture2D(uCn,R.xz/(R.y+.22)*.06+vec2(uT*.0012,0.)).r;sk=mix(sk,uLit,smoothstep(.45,.95,cl)*(.22+.3*uCl));c=mix(c,sk,clamp(F*.82,0.,.72)*smoothstep(.0,.2,dep));
float sp=max(dot(R,uSun),0.);c+=uSc*(pow(sp,140.)*.95+pow(sp,18.)*.10)*(1.-uCl*.6);float gl=texture2D(uCn,p*.62+vec2(uT*.05,uT*.031)).g*texture2D(uCn,p*.71-vec2(uT*.043,uT*.02)).g;c+=uSc*smoothstep(.50,.60,gl)*pow(sp,3.)*.85*(1.-far)*(1.-uCl*.6);
float ft=texture2D(uCn,p*.33+vec2(uT*.006,-uT*.009)).g*.6+texture2D(uCn,p*.93).g*.4,along=texture2D(uCn,p*.018).r;float fo=0.;
for(int i=0;i<3;i++){float ph=fract(uT*.085+float(i)/3.+along*.55),bc=mix(.5,-.02,ph),d=dep-bc,on=smoothstep(0.,.22,ph)*smoothstep(1.,.86,ph);float th=.010+.022*smoothstep(.35,.7,ft);float cr=smoothstep(th+.012,th*.4,abs(d-.004+(ft-.5)*.07))*smoothstep(.34,.48,ft+ph*.16);float lace=smoothstep(.0,.03,d)*smoothstep(.17,.03,d)*smoothstep(.50,.62,ft+(.1-d)*.9);fo=max(fo,on*max(cr*.92,lace*.62));}
fo*=smoothstep(.75,.35,dep);float ed=smoothstep(.055,.008,dep-(ft-.5)*.05);fo=max(fo,ed*.9);fo=max(fo,smoothstep(.075,.115,vW)*smoothstep(.52,.66,ft)*.55*smoothstep(.6,1.,dep));
c=mix(c,vec3(1.)*(uLight*.92+.06),fo);
if(uRain>.01){vec2 q=p*1.6,n=floor(q),f=fract(q)-.5;vec2 r=h2(n);float t=fract(uT*.9+r.x*7.);float d=length(f+(r-.5)*.4);c+=smoothstep(.05,.0,abs(d-t*.4))*(1.-t)*.4*uRain;}
c=mix(c,uFog,smoothstep(34.,72.,vD));float al=mix(.42,.93,smoothstep(.0,.85,dep));al=max(al,max(fo*.96,F*.8));gl_FragColor=vec4(c,al*smoothstep(-.002,.012,dr));
#include <colorspace_fragment>
}`;
// 섬 가까이는 촘촘하게, 먼바다는 성기게 나눈 수면
function seaGeo(S=130,n=120){const g=new THREE.PlaneGeometry(2,2,n,n);g.rotateX(-Math.PI/2);const p=g.attributes.position,f=v=>Math.sign(v)*Math.pow(Math.abs(v),1.5)*S;for(let i=0;i<p.count;i++)p.setXYZ(i,f(p.getX(i)),0,f(p.getZ(i)));return g}
