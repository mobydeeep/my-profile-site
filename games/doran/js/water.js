// 물소리와 잠수
// ---------- 물소리: 물이 튀는 소리에 크고 작은 물방울 수십 개의 "퐁" 소리를 겹쳐서 만듭니다 ----------
const WSR=22050,WBUF={},WK={
  // d 길이, s 철썩[세기, 시작 높이, 끝 높이, 줄어드는 시간, 커지는 시간], m 흩날림[세기, 시작, 줄어드는 시간], c 풍덩[세기, 시작, 높이, 줄어드는 시간], n 물방울 수, f 물방울 높이, b 물방울이 퍼지는 시간, g 물방울 세기
  stroke:{d:1,s:[.8,3000,560,.14,.024],m:[.42,.03,.2],c:[.46,.1,205,.11],n:96,f:[380,2300],b:.23,g:.56},
  kick:{d:.7,s:[.66,3600,760,.085,.014],m:[.5,.02,.15],c:[.26,.05,300,.07],n:62,f:[520,2800],b:.16,g:.5},
  wade:{d:.6,s:[.5,2800,620,.085,.016],m:[.2,.03,.11],c:[.26,.05,280,.06],n:46,f:[460,2300],b:.14,g:.54},
  dive:{d:1.6,s:[1,2300,330,.23,.028],m:[.5,.08,.36],c:[.72,.09,135,.18],n:150,f:[260,2000],b:.42,g:.56},
  rise:{d:1.3,s:[.56,3200,640,.14,.035],m:[.5,.05,.36],c:[.2,.07,230,.1],n:130,f:[480,2800],b:.42,g:.55},
  lap:{d:1.1,s:[.14,1300,380,.3,.12],m:[.03,.1,.2],c:[.1,.2,270,.1],n:17,f:[450,1500],b:.34,g:.48},
  under:{d:1.5,s:[0,300,200,.1,.02],m:[0,0,.1],c:[0,0,200,.1],n:34,f:[230,760],b:-1,g:.5}};
function waterGen(k,v){const q=WK[k],r=rng(k.length*977+v*131+k.charCodeAt(0)),N=(q.d*WSR)|0,o=new Float32Array(N);let l1=0,l2=0,h1=0,h2=0,hp=0,gr=0;
  for(let i=0;i<N;i++){const t=i/WSR,n=r()*2-1;let x=0;
    // 철썩: 점점 낮아지는 거친 소리
    if(q.s[0]){const f=q.s[2]+(q.s[1]-q.s[2])*Math.exp(-t/(q.s[3]*.8)),a=1-Math.exp(-TAU*f/WSR);l1+=a*(n-l1);l2+=a*(l1-l2);x+=l2*3.4*q.s[0]*Math.min(1,t/q.s[4])*Math.exp(-Math.max(0,t-q.s[4])/q.s[3])}
    // 흩날리는 물보라: 알갱이처럼 끊기는 높은 소리
    if(q.m[0]&&t>q.m[1]){h1+=.62*(n-h1);h2+=.2*(h1-h2);hp=h1-h2;if(r()<.006)gr=.35+r()*1.1;gr*=.9972;const u=t-q.m[1];x+=hp*gr*q.m[0]*Math.min(1,u/.02)*Math.exp(-u/q.m[2])}
    o[i]+=x}
  const add=(t0,f,a,rise,dk)=>{const n=Math.min(N,((t0+dk*6)*WSR)|0);let ph=0;for(let i=(t0*WSR)|0;i<n;i++){const u=i/WSR-t0;ph+=TAU*f*(1+rise*u/dk)/WSR;o[i]+=Math.sin(ph)*a*Math.exp(-u/dk)*Math.min(1,u*900)}};
  // 풍덩: 물속에 생긴 커다란 공기 방울
  if(q.c[0]){add(q.c[1],q.c[2]*(.9+r()*.25),q.c[0],.16,q.c[3]);add(q.c[1]+.05+r()*.03,q.c[2]*(1.4+r()*.4),q.c[0]*.45,.2,q.c[3]*.7)}
  // 물방울: 작을수록 높고 짧게, 떠오르며 음이 살짝 올라갑니다
  for(let i=0;i<q.n;i++){const f=q.f[0]*Math.pow(q.f[1]/q.f[0],Math.pow(r(),1.2)),t0=q.b<0?((i/q.n*5|0)*.26+r()*.2)*(q.d-.2)/1.5:.02-Math.log(1-r()*.98)*q.b;if(t0>q.d-.06)continue;add(t0,q.b<0?f*(1+(i%7)*.09):f,q.g*(.25+r()*.75)*Math.pow(q.f[0]/f,.45)*(q.b<0?.7:Math.exp(-t0/(q.b*3.4))),.05+r()*.16,clamp(12/f,.006,.05))}
  let m=0;for(let i=0;i<N;i++){const e=N-i;if(e<900)o[i]*=e/900;m=Math.max(m,Math.abs(o[i]))}for(let i=0;i<N;i++)o[i]=Math.tanh(o[i]/m*1.5)/.905;return o}
const wBuf=(k,v)=>{const L=WBUF[k]||(WBUF[k]={n:-1,b:[]});if(!L.b[v]){const d=waterGen(k,v),b=Snd.ctx.createBuffer(1,d.length,WSR);b.copyToChannel(d,0);L.b[v]=b}return L.b[v]};
let wPre=0,wPreT=0;// 놀이를 시작하면 조금씩 미리 만들어 둡니다
Snd.water=function(k,g=.5,rate=1){const A=this.ctx;if(!A||!WK[k]||g<.012)return;const L=WBUF[k]||(WBUF[k]={n:-1,b:[]});let v=(Math.random()*4)|0;if(v===L.n)v=(v+1)%4;L.n=v;const s=A.createBufferSource(),G=A.createGain();s.buffer=wBuf(k,v);s.playbackRate.value=rate*(.92+Math.random()*.17);G.gain.value=g*.34*(.85+Math.random()*.3);s.connect(G).connect(this.out);s.start()};
// 다른 사람의 물소리는 거리만큼 작게
function wSay(o,k,g){if(!playing)return;if(o!==me){if((o.r||'')!==me.room)return;g*=Math.pow(clamp(1-dist(o.x,o.z,me.x,me.z)/13,0,1),1.4)*.8}Snd.water(k,g)}

// ---------- 잠수: 물거품이 오르는 자리는 제멋대로 생겼다 사라집니다. 가 봐도 비어 있을 때가 있어요 ----------
const DVC=5.5,dvR=r=>r?[...r].reduce((a,c)=>(a*7+c.charCodeAt(0))%997,3):0,dvOK=(x,z)=>depthAt(x,z)>SWD+.06&&bedAt(x,z)>SWH+.02&&!Object.values(PROJ).some(p=>!me.room&&dist(x,z,p.x,p.z)<p.r+.6);
const dvC=new Map();function dvSpot(i,j){const s=dvR(me.room),p=170+hash(i,j,s,61)*400,t=Date.now()/1000+hash(i,j,s,62)*900,n=Math.floor(t/p);if(hash(i,j,s,n)>.38)return null;const id=`${s}_${i}_${j}_${n%1e5}`;let q=dvC.get(id);if(q===undefined){q=null;for(let k=0;k<8&&!q;k++){const x=(i+.1+.8*hash(i,j,n,s+70+k))*DVC,z=(j+.1+.8*hash(i,j,n,s+90+k))*DVC;if(dvOK(x,z))q={id,x,z,ok:hash(i,j,n,s+66)<.7}}if(dvC.size>400)dvC.clear();dvC.set(id,q)}return q&&!iceAt(q.x,q.z)?q:null}
const dvGot=id=>num(obj(D.px.dvk)[id])>Date.now();function dvNear(R_){const L=[],a=Math.floor((me.x-R_)/DVC),b=Math.floor((me.x+R_)/DVC),c=Math.floor((me.z-R_)/DVC),e=Math.floor((me.z+R_)/DVC);for(let i=a;i<=b;i++)for(let j=c;j<=e;j++){const q=dvSpot(i,j);if(q&&!dvGot(q.id)&&dist(q.x,q.z,me.x,me.z)<R_)L.push(q)}return L}
const DVL={sea:[['shell',5],['star',3],['coral',1.2],['pearl',.5],['coinold',1],['bottle',.7]],river:[['stone',4],['coinold',2],['iron',1.4],['bottle',1],['bone',1]]},DVRARE=['pearl','bottle','iron','bone'];
const DVNO=['바닥에는 고운 모래뿐이에요','물고기가 놀라서 달아났어요','조개인 줄 알았는데 동그란 돌이었어요','보글보글, 내 숨소리만 들려요','꽃게가 집게를 흔들고 가 버렸어요','물풀이 살랑살랑, 아무것도 없어요'];
let Dv=null,dvHT=0;const dvDown=on=>{me.dv=on;tellX({k:'dive',o:on})},dvY=o=>(o.dvk||0)*1.25;
function dive(){if(T<(me.dvT||0)||Dv||!me.sw)return;me.dvT=T+2.6;me.busy=T+1.6;me.dive=T;const rm=me.room;dvDown(1);wSay(me,'dive',.75);Rip.add(me.x,me.z,1.7);burst(me.x,WATER_Y+.1,me.z,'#e8fbff',12,2.4);later(.3,()=>wSay(me,'under',.6));later(.5,()=>Rip.add(me.x,me.z,.7));ev('dive');
  later(1,()=>{if(me.room!==rm||!me.sw){dvDown(0);return}const q=dvNear(1.9).sort((a,b)=>dist(a.x,a.z,me.x,me.z)-dist(b.x,b.z,me.x,me.z))[0];if(q){const o=obj(D.px.dvk),t=Date.now();D.px.dvk={...Object.fromEntries(Object.entries(o).filter(([,v])=>v>t).slice(-60)),[q.id]:t+12e5};touch()}
    if(q?q.ok:Math.random()<.06)dvStart();else later(.5,()=>dvUp(DVNO[(Math.random()*DVNO.length)|0]))})}
function dvUp(msg){dvDown(0);Dv=null;$('dvg').hidden=true;btnK='';wSay(me,'rise',.7);Rip.add(me.x,me.z,1.9);burst(me.x,WATER_Y+.1,me.z,'#e8fbff',14,2.8);if(msg)UI.toast(msg);if([...Others.values()].some(f=>f.r===me.room&&swimming(f,f.r)&&dist(f.x,f.z,me.x,me.z)<4)&&!MY.cl.sw){MY.cl.sw=1;reward(1,60);UI.toast('나란히 헤엄친 날! 하트 1개를 받았어요')}}
function dvStart(){const sea=me.room||coast(me.x,me.z)<5,L=DVL[sea?'sea':'river'];let r=Math.random()*L.reduce((s,q)=>s+q[1],0),k=L[0][0];for(const[q,w]of L)if((r-=w)<0){k=q;break}const rare=DVRARE.includes(k),b=bfOn('swim');Dv={k,rare,need:rare?4:3,got:0,miss:0,br:0,max:(rare?11:9.5)+(b?4:0),w:(rare?.085:.092)*(b?1.3:1),sp:rare?2.35:1.95,ph:Math.random()*TAU,u:.5,t:0,rm:me.room,fl:-9};me.busy=0;dvDraw(1);$('dvg').hidden=false;Snd.fx('bite');target=findTarget();btnK='';drawButton()}
function dvDraw(all){const e=$('dvg'),q=Dv;if(!q)return;if(all||!e.firstChild){e.replaceChildren(h('p',{textContent:q.rare?'무언가 아주 반짝여요!':'무언가 있어요!'}),h('div',{cls:'dvb'},h('b'),h('i',{html:'<svg viewBox="0 0 24 24"><path d="M12 2l2.700 6.600 7.100.5-5.500 4.600 1.700 6.900L12 16.900 6 20.600l1.700-6.900L2.200 9.100l7.100-.5z"/></svg>'})),h('div',{cls:'dvr'},h('span',{cls:'dvn'}),h('span',{cls:'dva'},h('em'))));e.classList.toggle('rare',q.rare)}e.children[1].firstChild.style.width=q.w*200+'%'}
function dvHit(){const q=Dv;if(!q||q.t<.25||T-q.lt<.28)return;q.lt=T;act('pick');const d=Math.abs(q.u-.5);if(d<q.w){q.got++;q.fl=T;Snd.fx('get');wSay(me,'lap',.7);q.sp*=1.1;q.w*=.93;if(q.got>=q.need){const k=q.k;dvUp();later(.45,()=>{give(k,1,true);if(k==='bottle')later(1.6,readBottle)});return}}else{q.miss++;q.br+=1.4;q.bad=T;Snd.fx('no');wSay(me,'under',.5);q.ph+=.9+Math.random()*1.4;if(q.miss>1){dvUp('앗, 모래 속으로 숨어 버렸어요');return}}dvDraw()}
const dvTarget=()=>Dv?{t:'dvg',label:'지금 잡기!',icon:'hand',run:dvHit}:null;
function dvTick(dt){for(const o of[me,...Others.values()]){o.dvk=lerp(o.dvk||0,o.dv?1:0,1-Math.exp(-dt*(o.dv?4.5:7)))}if(wPre<28&&playing&&Snd.ctx&&T>wPreT){wPreT=T+.35;const ks=Object.keys(WK);wBuf(ks[wPre%7],(wPre/7)|0);wPre++}const q=Dv;if(q){q.t+=dt;q.br+=dt;q.ph+=dt*q.sp*(1+.42*Math.sin(q.t*2.1+q.need)+.24*Math.sin(q.t*4.7));q.u=.5+.46*Math.sin(q.ph);const e=$('dvg'),l=Math.max(0,q.max-q.br);if(e.children[1]){e.children[1].lastChild.style.left=q.u*100+'%';e.children[1].className='dvb'+(T-q.fl<.25?' ok':T-(q.bad??-9)<.3?' no':Math.abs(q.u-.5)<q.w?' in':'');const s='잡기 '+q.got+'/'+q.need;if(e.children[2].firstChild.textContent!==s)e.children[2].firstChild.textContent=s;e.querySelector('em').style.width=l/q.max*100+'%'}if(T>dvHT){dvHT=T+.7;Rip.add(me.x+(Math.random()-.5)*.4,me.z+(Math.random()-.5)*.4,.4);burst(me.x,WATER_Y+.03,me.z,'#ffffff',2,.8);if(Math.random()<.4)wSay(me,'under',.28)}
    if(!me.sw||me.room!==q.rm||UI.open){dvUp();return}if(l<=0)dvUp('푸하! 숨이 차서 올라왔어요')}
  else if(playing&&!UI.open&&wetZone(me.room)&&T>dvHT){dvHT=T+.42;for(const s of dvNear(14)){Rip.add(s.x+(Math.random()-.5)*.3,s.z+(Math.random()-.5)*.3,.3+Math.random()*.2);burst(s.x+(Math.random()-.5)*.25,WATER_Y+.03,s.z+(Math.random()-.5)*.25,'#ffffff',2,.75)}}}
