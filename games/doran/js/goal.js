// 목표: 장으로 나누어 하나씩 보여 주고, 어디에서 하는지와 가는 길을 알려 줍니다
// 저장: D.px.gl = {목표 이름: 1}, D.px.gc = {장 번호: 1}. 예전 기록의 D.goal(번호)은 처음 한 번만 옮겨 읽습니다
const hasHs=()=>myObjs().some(o=>o.t==='house'),inHs=o=>!!o.in&&o.in[0]!=='@',gAt=(n,f)=>()=>{const p=f();return p?{r:'',x:p[0],z:p[1],n}:null},gSite=(n,k)=>()=>siteAt(k)?{r:'',x:siteOut(k)[0],z:siteOut(k)[1],n}:null,noOne=()=>!Others.size;
const nearN=f=>{const fi=farI(me.room)>=0;if(me.room&&!fi)return null;const n=(fi?ZN[me.room].nodes||[]:NODES).filter(n=>n.full&&!n.under&&f(n)).sort((a,b)=>dist(a.x,a.z,me.x,me.z)-dist(b.x,b.z,me.x,me.z))[0];return n?{r:me.room,x:n.x,z:n.z,n:''}:null};
const myPlot=()=>{const o=myObjs().filter(o=>o.t==='house').sort((a,b)=>(a.lv||0)-(b.lv||0))[0];return o?{r:o.in||'',x:o.x,z:o.z+HOUSE[o.lv||1].d/2+.8,n:o.lv?'우리 집':'집터'}:null};
// t: 할 일, ok: 마쳤는지, at: 어디서, w: 지금은 할 수 없어 다음으로 미룰 때, h: 조금 더 자세히
const GL={
wood:{t:'나무토막 14개 모으기',h:'나무 앞에 서서 오른쪽 큰 단추를 눌러요.',ok:()=>hv('wood')>=14||hasHs(),at:()=>nearN(n=>n.k==='tree'||n.k==='pine'),c:()=>[hv('wood'),14]},
stone:{t:'돌멩이 6개 모으기',h:'바위 앞에서 큰 단추를 눌러요.',ok:()=>hv('stone')>=6||hasHs(),at:()=>nearN(n=>n.k==='rock'),c:()=>[hv('stone'),6]},
site:{t:'집터 놓기',h:'위쪽 망치 단추를 누르고 터 고르기를 눌러요. 마음에 드는 자리면 어디든 좋아요.',ok:hasHs},
house:{t:'집 완성하기',h:'집터 앞에서 집 짓기를 눌러 재료를 넣어요.',ok:()=>myObjs().some(o=>o.t==='house'&&o.lv),at:myPlot},
furn:{t:'집 안에 가구 하나 놓기',h:'망치 단추의 가구에서 하나 만든 다음, 집 안에서 가방을 열어 놓아요.',ok:()=>myObjs().some(inHs),at:myPlot},
talk:{t:'섬 주민에게 말 걸기',h:'주민 앞에 서서 큰 단추를 눌러요.',ok:()=>num(MY.tot.tk)>0,at:()=>{const z=ZN[me.room];if(farI(me.room)>=0&&z.npcs?.[0]){const[n,x,zz]=z.npcs[0];return{r:me.room,x,z:zz,n:SPEC[n].n}}const n=!me.room&&NPCS.find(n=>n.id==='sheep');return n?{r:'',x:n.px??n.x,z:n.pz??n.z,n:SPEC.sheep.n}:null}},
plaza:{t:`${HOMEN} 광장에 가 보기`,h:'이웃이 모이는 곳이에요. 열기구를 타면 바로 가요.',ok:()=>!me.room&&dist(me.x,me.z,PLAZA.x,PLAZA.z)<9,at:gAt('광장',()=>[PLAZA.x+2,PLAZA.z+3.2])},
board:{t:'같이 할 사람 게시판 보기',h:'광장 게시판이나 지도의 이웃에서 열 수 있어요. 같이 하고 싶은 일을 골라 붙여 보세요.',ok:()=>!!D.px.t_mt,at:gAt('게시판',()=>[MPOS[0],MPOS[1]+.9]),w:()=>!Meet.ok},
greet:{t:'이웃에게 인사하기',h:'다른 이웃 곁에 서면 인사하기 단추가 나와요. 지도의 이웃에서 찾아갈 수도 있어요.',ok:()=>num(MY.tot.hi)>0,w:()=>!Object.keys(Wld.on_).some(a=>a!==Wld.me?.uid&&!isMateA(a)),at:()=>{const f=[...Strs.values()].find(f=>f.r===me.room);return f?{r:me.room,x:f.x,z:f.z,n:f.name}:null}},
mis:{t:'오늘의 미션 확인하기',h:'위쪽 하트 단추를 누르면 매일 새로운 미션이 있어요.',ok:()=>!!D.px.t_mis||MY.pts>0||num(MY.tot.diary)>0},
team:{t:'이웃과 팀 만들기',h:'이웃 곁에서 인사하기를 누르고 같이 놀기를 신청해요. 지도의 이웃과 게시판에서도 할 수 있어요.',ok:()=>num(MY.tot.team)>0,w:()=>!Tm.ok||!Object.keys(Wld.on_).some(a=>a!==Wld.me?.uid&&!isMateA(a)&&!hidA(a))},
game:{t:'함께 놀이 한 판 하기',h:'하트 단추의 놀이나 왼쪽 위의 팀 단추에서 골라요.',ok:()=>num(MY.tot.gm)>0,w:noOne},
baton:{t:'이어달리기 바통 잇기',h:'게시판의 이어달리기에 있는 일을 마치고 바통을 이어요. 혼자 있을 때도 할 수 있어요.',ok:()=>num(MY.tot.rly)>0,w:()=>!Meet.ok||Meet.rl?.a===Wld.me?.uid,at:gAt('게시판',()=>[MPOS[0],MPOS[1]+.9])},
fish:{t:'물가에서 물고기 낚기',h:'물가를 바라보고 서면 낚시하기 단추가 나와요.',ok:()=>FISH.some(k=>D.found[k])},
hunt:{t:'동물에게 살금살금 다가가기',h:'뛰면 도망가요. 천천히 다가가 새총으로 맞히면 털이나 깃털을 놓고 가요.',ok:()=>D.found.meat||D.found.fur||D.found.feather,at:()=>null,rm:''},
quest:{t:'주민의 부탁 하나 들어주기',h:'주민과 이야기하면 필요한 물건을 말해 줘요.',ok:()=>Object.keys(D.q).length>0},
museum:{t:'박물관에 하나 기증하기',h:'물고기, 곤충, 땅에서 나온 유물을 가져가요.',ok:()=>num(MY.tot.don)>0||Object.values(Net.museum).some(q=>q?.u===Net.uid),at:gSite('박물관','museum'),w:()=>Object.keys(I).filter(k=>['fish','bug','relic'].includes(I[k].c)).every(k=>Net.museum[k])},
bld:{t:'이웃집이나 가게에 들어가 보기',h:'마을의 집과 가게는 문 앞에서 들어갈 수 있어요.',ok:()=>num(MY.tot.bld)>0||num(MY.tot.isle)>0},
egg:{t:'광장 남쪽의 알 품어 주기',h:'여럿이 품으면 더 빨리 깨어나요.',ok:()=>!!petD()||num(X().egg)>3,at:gSite('알','pet')},
farm:{t:'목장에서 동물 돌보기',h:'목장 가는 길로 들어가요.',ok:()=>num(MY.tot.ranch)>0,at:gSite('목장 가는 길','farm')},
draw:{t:'라라의 옷 가게에서 무늬 그리기',h:'내가 그린 무늬로 옷과 러그를 만들 수 있어요.',ok:()=>num(MY.tot.draw)>0||ptList().length>0,at:gAt('라라의 옷 가게',()=>[STALLS[0].x,STALLS[0].z+1.5])},
fund:{t:'마을 꾸미기에 도토리 보태기',h:'하트 단추의 마을에서 모두 함께 모으고 있어요.',ok:()=>Object.values(obj(X().fd)).some(v=>num(v)>0)},
cave:{t:'언덕 뒤편에 숨은 동굴 찾기',h:'관람차 언덕 북쪽을 살펴보세요.',ok:()=>!!D.px.ug,at:gAt('동굴',()=>Cave.out())},
king:{t:'함께 두더지 왕의 문 열기',h:'동굴 속 왕국의 북서쪽 문에 두 사람이 동시에 손을 얹어요.',ok:()=>ugOwn()>0,w:noOne,at:gAt('동굴',()=>Cave.out())},
lv2:{t:'집을 더 크게 증축하기',h:'집 앞에서 집 관리를 눌러요.',ok:()=>myObjs().some(o=>o.lv>1),at:myPlot},
deco:{t:'꾸미기로 가구 옮겨 보기',h:'방 안에서 꾸미기 단추를 눌러요.',ok:()=>D.opt.dc,at:myPlot},
day:{t:'우리가 만난 날 적기',h:'하트 단추의 기념일에서 적어요.',ok:()=>!!Net.world.day?.since,w:()=>!mateId()},
voice:{t:'짝꿍에게 목소리 남기기',h:'소라나 선물함에 남길 수 있어요.',ok:()=>num(MY.tot.voice)>0,w:()=>!mateId()},
f2:{t:'집에 2층 올리기',h:'집 관리의 짓기에서 할 수 있어요.',ok:()=>myObjs().some(o=>o.f2),at:myPlot},
our:{t:'함께 갖는 집 만들기',h:'집 관리의 주인에서 짝꿍이나 곁에 있는 이웃을 더해요.',ok:()=>myObjs().some(o=>o.t==='house'&&ownOf(o).length>1)},
boat:{t:'선착장에서 배 타기',h:'어느 섬이든 물가에 선착장이 있어요.',ok:()=>!!D.px.t_boat,at:()=>{const q=FAR[farI(me.room)];return q?{r:me.room,x:q.dock[0],z:q.dock[1],n:'선착장'}:{r:'',x:PIER.x,z:PIER.z1-1,n:'선착장'}}},
sea:{t:'배를 타고 먼바다로 나가기',h:'섬에서 멀어질 때까지 저어 가요.',ok:()=>!!D.px.t_oc},
land:{t:'다른 섬에 내려 보기',h:'배나 열기구로 갈 수 있어요.',ok:()=>FAR.filter((_,q)=>farSeen(q)).length>(hmRoom()?1:0)},
isq:{t:'다른 섬에서 섬 부탁 들어주기',h:'섬 어르신이 특산물을 부탁해요.',ok:()=>stampN()>0},
fhouse:{t:'집 한 채 더 짓기',h:'다른 섬에 지으면 쉬어 갈 곳이 생겨요. 집은 네 채까지 지을 수 있어요.',ok:()=>myObjs().filter(o=>o.t==='house'&&o.lv).length>1},
stamp:{t:'섬 도장 열 개 모으기',h:'섬 어르신의 부탁을 들어주면 도장을 받아요.',ok:()=>stampN()>9,c:()=>[stampN(),10]}};
const GCH=[['첫 집 짓기',['wood','stone','site','house','furn'],['pie',2]],['이웃 만나기',['talk','plaza','board','greet','mis'],['t_candle',1]],['함께 놀기',['team','game','baton','fish','hunt'],['starf',2]],[`${HOMEN} 한 바퀴`,['quest','museum','bld','egg','farm','draw','fund','cave','king'],['crystal',2]],['더 넓은 세상',['lv2','deco','day','voice','f2','our','boat','sea','land','isq','fhouse','stamp'],['starf',5]]];
// 예전 목표 번호 순서: 이미 지나온 것은 다시 묻지 않습니다
const GOLD=['wood','stone','site','house','furn','fish','hunt','mis','quest','lv2','deco','museum','bld','egg','day','game','f2','cave','boat','','king','fund','farm','draw','voice','sea','land','isq','fhouse','our','stamp'];
const Gl={cur:'',ci:0,t:0,on:0,
  ready:()=>playing&&!making&&duoReady&&(!Wld.on||Wld.ok),
  init(){this.on=1;if(D.px.gl)return;const g=D.px.gl={},n=num(D.goal),real=myObjs().some(o=>o.t==='house'&&o.lv);if(n>4||real)GOLD.forEach((k,i)=>{if(k&&i<n)g[k]=1});for(const k in GL)if(!g[k]&&this.test(k))g[k]=1;D.px.gc={};GCH.forEach(([,L],i)=>{if(L.every(k=>g[k]))D.px.gc[i]=1});touch()},
  test(k){try{return!!GL[k].ok()}catch(e){return false}},wait(k){try{return!!GL[k].w?.()}catch(e){return true}},
  // 아직 못 하는 목표(이웃이 없을 때의 '함께 놀기' 등)는 건너뛰고 다음 것을 보여 줍니다
  find(){const g=obj(D.px.gl);for(const[i,[,L]]of GCH.entries())for(const k of L)if(!g[k]&&!this.wait(k))return[k,i];return['',0]},
  tick(){if(T<this.t||!this.ready())return;this.t=T+.5;if(!this.on)this.init();const g=D.px.gl=obj(D.px.gl);let hit='';for(const[,L]of GCH){for(const k of L)if(!g[k]&&this.test(k)){hit=k;break}if(hit)break}
    if(hit){g[hit]=1;D.goal=Math.max(num(D.goal),Object.keys(g).length);D.coins+=30;const i=GCH.findIndex(q=>q[1].includes(hit)),c=D.px.gc=obj(D.px.gc),all=GCH[i][1].every(k=>g[k]);if(D.px.gw===hit)D.px.gw='';Snd.fx('heart');UI.toast(`목표를 이뤘어요: ${GL[hit].t}. 도토리 30개`,'starf');if(all&&!c[i]){c[i]=1;D.coins+=200;const[k,n]=GCH[i][2];later(1.6,()=>{give(k,n,true);Snd.fx('build');floatIcon('star',6);UI.toast(`'${GCH[i][0]}' 장을 마쳤어요! 도토리 200개와 ${I[k].n} ${n}개`,k)})}touch();if(UI.open==='goals')UI.redraw?.()}
    const[k,i]=this.find();if(k!==this.cur||GL[k]?.c){this.cur=k;this.ci=i;goalHud()}}};
// 목표의 자리가 다른 섬이면 그 이름을 함께 보여 줍니다
const goalFar=k=>{const q=GL[k]?.at?.();return q&&OUTR(me.room)&&q.r!==me.room?q:null};
function goalHud(){const e=$('goal'),k=Gl.cur;e.hidden=!playing||!k;if(e.hidden)return;const c=GL[k].c?.(),q=goalFar(k),s=`${q&&!q.r&&!GL[k].t.includes(HOMEN)?HOMEN+': ':''}${GL[k].t}${c?` ${Math.min(...c)}/${c[1]}`:''}`;if(e.lastChild.textContent!==s)e.lastChild.textContent=s}
// 화살표: 처음 두 장은 늘, 그다음부터는 목표 창에서 길 안내를 누른 동안만
function goalWay(){const k=Gl.cur;if(!k||Gl.ci>1&&D.px.gw!==k||!OUTR(me.room)||me.room==='@sea'||me.room==='@visit'||onBoat())return null;const q=GL[k].at?.();if(!q)return null;if(q.r===me.room)return q;const f=FAR[farI(me.room)];if(f)return{x:f.bal[0],z:f.bal[1],n:'열기구'};const s=siteAt('balloon');return s?{x:s.x,z:s.z+1.2,n:'열기구'}:null}
function goalGo(k){D.px.gw=k;touch();const q=goalFar(k);UI.close();UI.toast(!OUTR(me.room)?'밖으로 나가면 화살표가 길을 알려 줘요':q?`${q.r?plName(q.r):HOMEN}에서 할 수 있어요. 열기구까지 화살표를 따라가세요`:'화살표를 따라가세요')}
function openGoals(){const g=obj(D.px.gl);UI.panel('goals','목표',null,(t,b)=>{const k=Gl.cur;if(k){const q=GL[k],a=q.at?.(),fr=goalFar(k);b.append(h('div',{cls:'tele ok'},h('p',{textContent:q.t}),h('span',{cls:'sub',textContent:q.h||''}),h('div',{cls:'sw',style:'margin-top:10px;justify-content:flex-end'},fr&&!fr.r?h('button',{textContent:`${HOMEN}로 날아가기`,onclick:()=>{D.px.gw=k;goArea('h')}}):null,a?h('button',{cls:'on',textContent:'길 안내',onclick:()=>goalGo(k)}):null,k==='team'||k==='greet'?h('button',{cls:'on',textContent:'이웃 보기',onclick:()=>mapNb()}):null,k==='mis'||k==='game'||k==='fund'?h('button',{cls:'on',textContent:'하트 창 열기',onclick:()=>{(UI.tab=UI.tab||{}).duo=k==='game'?'play':k==='fund'?'fd':'today';openDuo()}}):null)))}else b.append(h('div',{cls:'empty',textContent:'지금 할 수 있는 목표를 모두 이뤘어요!'}));
  GCH.forEach(([n,L],i)=>{const d=L.filter(q=>g[q]).length,all=d===L.length,cur=L.includes(k);b.append(h('div',{cls:'row'+(all?' ok':'')},ico(GCH[i][2][0]),h('p',{},`${i+1}장 ${n}`,h('br'),h('span',{cls:'sub',textContent:all?'모두 이뤘어요':cur||d?L.filter(q=>!g[q]).map(q=>GL[q].t).slice(0,3).join(', '):`${L.length}가지 목표`})),h('span',{cls:'sub',textContent:`${d}/${L.length}`})))})})}
// ---------- 처음 온 사람 안내: 그 섬의 주민이 말을 겁니다 ----------
function guideStart(){if(D.px.gd||myObjs().some(o=>o.t==='house'&&o.lv)){D.px.gd=1;return}D.px.gd=1;touch();const z=ZN[me.room],id=farI(me.room)>=0&&z?.npcs?.[0]?.[0]||'sheep',n=SPEC[id]?.n||'몽글';
  const S=[[`어서 와요! ${plName(me.room)}에 온 걸 환영해요. 나는 ${n}${jo2(n,'이에요','예요').slice(n.length)}.`,'안녕하세요'],['왼쪽을 누른 채 움직이면 걸어요. 오른쪽 큰 단추를 누르면 앞에 있는 것과 어울릴 수 있어요.','알겠어요'],['먼저 집부터 지어 볼까요? 나무토막과 돌멩이를 조금만 모으면 돼요. 화살표를 따라가 보세요.','해 볼게요'],[`집이 생기면 ${HOMEN} 광장에도 놀러 가요. 이웃을 만나 팀이 되면 함께 놀 수 있거든요.`,'기대돼요']];
  let i=0;const go=()=>{if(i>=S.length){UI.close();give('pie',1);UI.toast(`${n} 님이 사과파이를 주었어요`,'pie');return}const[t,a]=S[i++];UI.talk(n,t,[[a,go,'']])};go()}
