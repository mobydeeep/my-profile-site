// 모두가 만나는 한 세상: 구글로 들어온 사람들이 같은 마을과 섬을 함께 씁니다.
// 함께 쓰는 것(w1): 집과 물건, 채집한 자리, 박물관, 배, 마을 사업, 지금 있는 자리. 둘만의 것(일기, 사진, 가방, 하트)은 예전처럼 villages/<코드>에만 있습니다.
// 규칙(Firebase 콘솔)도 같은 약속을 지킵니다: 물건은 만든 사람과 그 짝꿍, 함께 주인으로 정한 사람만 바꿀 수 있습니다.
const Wld={on:!!window.DORAN?.shared,ok:false,auth:null,me:null,g:'',gs:new Set(),off:0,obj:new Map(),priv:new Map(),rm:new Map(),h:{},mus:{},pf:{},byU:{},pj:{},bt:{},on_:{},seed:null,peers:[],loaded:{},
  // ---------- 로그인 ----------
  init(){if(this.db)return this.first;const F=window.DORAN_FB,fb=window.firebase;fb.initializeApp(F);this.auth=fb.auth();this.db=window.WDB=fb.database();if(F.emu){this.auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true});this.db.useEmulator('127.0.0.1',9100)}try{this.auth.languageCode='ko'}catch(e){}
    this.db.ref('.info/serverTimeOffset').on('value',s=>{this.off=+s.val()||0});return this.first=new Promise(r=>{let d=0;this.auth.onAuthStateChanged(u=>{this.me=u;if(!d){d=1;r(u)}else if(!u&&playing)location.reload()});setTimeout(()=>{if(!d){d=1;r(null)}},9000)})},
  now(){return Date.now()+this.off},
  inApp(){const u=navigator.userAgent;return/KAKAOTALK/i.test(u)?'카카오톡':/NAVER\(inapp/i.test(u)?'네이버 앱':/Instagram/i.test(u)?'인스타그램':/FBAN|FBAV/i.test(u)?'페이스북':/\bLine\//i.test(u)?'라인':/DaumApps/i.test(u)?'다음 앱':''},
  // 앱 안의 브라우저에서는 구글이 로그인을 막아 두었으므로 바깥 브라우저로 엽니다
  openOut(){const k=DORAN.inv||(DORAN.mine()?.[1]?.name?DORAN.code:''),u=location.origin+location.pathname+(k?'#v='+k:'');if(/KAKAOTALK/i.test(navigator.userAgent))location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(u);else if(/Android/i.test(navigator.userAgent))location.href=`intent://${u.replace(/^https?:\/\//,'')}#Intent;scheme=https;package=com.android.chrome;end`;else navigator.clipboard?.writeText(u).then(()=>UI.toast('주소를 복사했어요. 사파리나 크롬에 붙여 넣어 주세요')).catch(()=>UI.toast('오른쪽 아래 메뉴에서 다른 브라우저로 열기를 눌러 주세요'))},
  async login(){const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});const c=await this.auth.signInWithPopup(p);this.me=c.user;return c.user},
  async logout(){try{if(Tm.k)await Tm.leave(1);this.leave();await this.auth.signOut()}catch(e){}localStorage.removeItem('dv_acct');location.reload()},
  // ---------- 계정과 캐릭터 잇기 ----------
  async acct(){const s=await this.db.ref('acct/'+this.me.uid).once('value');return s.val()},
  async sha(s){return[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('')},
  async gid(c){return(await this.sha('doran-grp:'+c)).slice(0,16)},
  // 내 캐릭터를 구글 계정에 적어 둡니다. 다른 사람이 이미 이어 둔 캐릭터면 false
  async claim(){const c=DORAN.code,u=DORAN.uid,a=this.me.uid,who=(await this.db.ref('w1/cl/'+u).once('value')).val();if(who&&who!==a)return false;const at='villages/'+c+'/players/'+u;if(!(await this.db.ref(at).once('value')).exists()){const m=DORAN.mine();await this.db.ref(at).set({t:m?.[0]||Date.now(),v:JSON.stringify(m?.[1]||meDoc())})}
    const b={['acct/'+a]:{code:c,u,t:Date.now()}};if(!who)b['w1/cl/'+u]=a;await this.db.ref().update(b);try{localStorage.setItem('dv_acct',JSON.stringify({c,u}))}catch(e){}return true},
  async group(){const c=DORAN.code,a=this.me.uid,g=this.g=await this.gid(c);this.gs=new Set([g,...(Array.isArray(D.px.og)?D.px.og:[])]);const at=this.db.ref(`w1/gm/${g}/${a}`);if((await at.once('value')).val()===true)return;try{await this.db.ref().update({['grp/'+g]:{c},[`w1/gm/${g}/${a}`]:true})}catch(e){await at.set(true)}},
  // ---------- 세상 불러오기 ----------
  async start(){const T_=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(Error('느림')),ms))]);await T_(this.group(),15000);const R=k=>this.db.ref('w1/'+k),grab=async(k,put,del)=>{const r=R(k),s=await T_(r.once('value'),25000),v=s.val()||{};for(const q in v)put(q,v[q]);const f=x=>{put(x.key,x.val());this.kick(k)};r.on('child_added',f);r.on('child_changed',f);r.on('child_removed',x=>{del?.(x.key);this.kick(k)});this.loaded[k]=1};
    await Promise.all([grab('p',(a,v)=>{const q=obj(v);this.pf[a]={a,n:nmS(q.n),u:String(q.u||''),g:String(q.g||''),k:q.k,h:/^(h|f\d+)$/.test(q.h)?q.h:'',t:num(q.t),c:num(q.c)};this.byU[q.u]=a}),grab('o',(id,v)=>this.eat(id,v),id=>this.obj.delete(id)),grab('s',(k,v)=>{let q;try{q=JSON.parse(v.v)}catch(e){return}if(k==='seed')this.seed={g:v.g,...obj(q)};if(k==='site')this.site=q}),grab('h',(k,v)=>{this.h[k]=num(v)},k=>{delete this.h[k]}),grab('m',(k,v)=>{try{this.mus[k]=obj(JSON.parse(v))}catch(e){}}),grab('pj',(a,v)=>{try{this.pj[a]=obj(JSON.parse(v))}catch(e){}}),grab('b',(a,v)=>{try{this.bt[a]={g:v.g,...obj(JSON.parse(v.v))}}catch(e){}},a=>{delete this.bt[a]}),grab('on',(a,v)=>{this.on_[a]=obj(v)},a=>{delete this.on_[a]})]);
    this.ok=true;await this.sow();this.mend();this.mix();this.worldMix();Net.museum=this.mus;for(const o of this.obj.values())if(o.t==='house'&&this.mineG(o))this.room(o.id);this.live()},
  kq:new Set(),kt:0,kick(k){this.kq.add(k);if(!this.kt)this.kt=setTimeout(()=>{this.kt=0;const q=this.kq;this.kq=new Set();if(!this.ok)return;if(q.has('o')||q.has('i'))this.mix();if(q.has('h'))Net.on.harvest?.();if(q.has('m')){Net.museum=this.mus;Net.on.world?.('museum')}if(q.has('b')||q.has('s'))this.worldMix(1);if(q.has('pj'))projCheck?.();if((q.has('on')||q.has('p'))&&UI.open==='map')UI.redraw?.()},60)},
  eat(id,v){if(!v||typeof v.v!=='string')return;let d;try{d=JSON.parse(v.v)}catch(e){return}const o=cleanObj(id,{...d,lk:v.l?1:0});if(!o)return;const a=v.a==='h'?'':'@if'+String(v.a).slice(1);if(a&&!ZN[a])return;o.in=a;o.g=v.g;if(v.w)o.w=v.w;this.obj.set(id,o)},
  mix(){const m=new Map();for(const[id,o]of this.priv)if(!isWd(o))m.set(id,o);for(const[id,o]of this.obj)m.set(id,o);for(const r of this.rm.values())for(const[id,o]of r.m)m.set(id,o);Net.objs=m;Net.on.objs?.()},
  worldMix(say){const w={...Net.world};for(const k in w)if(k.startsWith('bt_'))delete w[k];for(const a in this.bt){const u=this.pf[a]?.u;if(u)w['bt_'+u]=this.bt[a]}if(this.site)w.site=this.site;Net.world=w;if(say)Net.on.world?.('world')},
  // ---------- 집 안: 내 집은 늘, 남의 집은 들어갈 때 받아 옵니다 ----------
  room(id){id=id.split('~')[0];let r=this.rm.get(id);if(r)return r.p;r={m:new Map(),t:Date.now()};this.rm.set(id,r);const f=this.db.ref('w1/i/'+id);r.ref=f;const put=(k,v)=>{let d;try{d=JSON.parse(v.v)}catch(e){return}const o=cleanObj(k,d);if(o&&o.in.split('~')[0]===id)r.m.set(k,o)};
    r.p=f.once('value').then(s=>{const v=s.val()||{};for(const k in v)put(k,v[k]);const g=x=>{put(x.key,x.val());this.kick('i')};f.on('child_added',g);f.on('child_changed',g);f.on('child_removed',x=>{r.m.delete(x.key);this.kick('i')});this.mix()}).catch(()=>{this.rm.delete(id)});return r.p},
  drop(id){const r=this.rm.get(id);if(!r)return;r.ref.off();this.rm.delete(id)},
  // ---------- 저장 ----------
  mineG(o){return!!o&&(this.gs.has(o.g)||!!(o.w&&o.w[this.me?.uid]))},
  can(o){if(!o)return false;if(o.in&&o.in[0]!=='@'){const h_=this.obj.get(o.in.split('~')[0]);return!!h_&&this.mineG(h_)}return isWd(o)?!o.g||this.mineG(o):true},
  bad(e){if(!this.bt_||Date.now()-this.bt_>6000){this.bt_=Date.now();UI.toast('저장하지 못해서 되돌렸어요. 인터넷을 확인해 주세요')}},
  save(o){const r=o.in&&o.in[0]!=='@',{id,g,w,lk,...d}=o,h_=r?o.in.split('~')[0]:'';
    if(r){const q=this.rm.get(h_);if(!this.can(o))return;const was=q?.m.get(id);(q||(this.room(h_),this.rm.get(h_))).m.set(id,o);this.mix();this.db.ref(`w1/i/${h_}/${id}`).set({t:firebase.database.ServerValue.TIMESTAMP,v:JSON.stringify(d)}).catch(e=>{const q=this.rm.get(h_);if(q){was?q.m.set(id,was):q.m.delete(id);this.mix()}this.bad(e)});return}
    const was=this.obj.get(id);if(was&&!this.mineG(was))return;const G=was?.g||g||this.g,ow={...(was?.w||w||{})};for(const q of ownOf(o)){const a=this.byU[q[0]];if(a&&a!==this.me.uid&&!(this.pf[a]?.g===G))ow[a]=true}if(o.t==='house')for(const a in ow)if(!ownOf(o).some(q=>this.byU[q[0]]===a)&&this.pf[a]?.g!==this.g)delete ow[a];
    const n={...o,g:G};if(Object.keys(ow).length)n.w=ow;else delete n.w;this.obj.set(id,n);this.mix();if(o.t==='house')this.room(id);const b={a:arKey(o.in),g:G,t:firebase.database.ServerValue.TIMESTAMP,v:JSON.stringify(d)};if(n.w)b.w=n.w;if(o.lk)b.l=true;this.db.ref('w1/o/'+id).set(b).catch(e=>{was?this.obj.set(id,was):this.obj.delete(id);this.mix();this.bad(e)})},
  del(id){const o=Net.objs.get(id);if(!o)return;const r=o.in&&o.in[0]!=='@',h_=r?o.in.split('~')[0]:'';if(r){const q=this.rm.get(h_);if(!q||!this.can(o))return;q.m.delete(id);this.mix();this.db.ref(`w1/i/${h_}/${id}`).remove().catch(e=>{q.m.set(id,o);this.mix();this.bad(e)});return}
    if(!this.mineG(o))return;this.obj.delete(id);if(o.t==='house'){const q=this.rm.get(id),b={['w1/o/'+id]:null};if(q)for(const k of q.m.keys())b[`w1/i/${id}/${k}`]=null;this.drop(id);this.mix();this.db.ref().update(b).catch(e=>{this.obj.set(id,o);this.mix();this.bad(e)});return}this.mix();this.db.ref('w1/o/'+id).remove().catch(e=>{this.obj.set(id,o);this.mix();this.bad(e)})},
  pick(id){this.h[id]=this.now();this.db.ref('w1/h/'+id).set(firebase.database.ServerValue.TIMESTAMP).catch(()=>{})},
  // 함께 쓰는 마을 글: 자리, 배, 박물관
  doc(c,id,v){if(c==='museum'){if(!v||this.mus[id])return;this.mus={...this.mus,[id]:v};Net.museum=this.mus;Net.on.world?.('museum');this.db.ref('w1/m/'+id).set(JSON.stringify(v)).catch(()=>{delete this.mus[id]});return}
    if(id.startsWith('bt_')){const u=id.slice(3),a=u===Net.uid?this.me.uid:this.byU[u];if(!a)return;const g=this.bt[a]?.g||this.g;this.bt[a]={g,...v};this.worldMix(1);this.db.ref('w1/b/'+a).set({g,v:JSON.stringify(v)}).catch(()=>{})}},
  // 마을 사업에 보탠 것과 내 소개
  pub(){if(!this.ok||!duoReady)return;const a=this.me.uid,pj={};for(const k in PROJ)if(MY.pj[k])pj[k]=MY.pj[k];const v=JSON.stringify({u:Net.uid,pj,fd:obj(X().fd)});if(v!==this.pv&&v.length<3000){this.pv=v;this.db.ref('w1/pj/'+a).set(v).catch(()=>{this.pv=''})}
    const l=JSON.stringify(cleanLook(D.look)),q=[D.name,l,hmKey(),this.g].join();if(q!==this.qv&&D.name&&l.length<900){this.qv=q;this.db.ref('w1/p/'+a).set({n:D.name,u:Net.uid,g:this.g,k:l,h:hmKey(),t:firebase.database.ServerValue.TIMESTAMP}).catch(()=>{this.qv=''})}},
  // 짝꿍이 나중에 이 마을로 왔을 때, 예전 묶음으로 지은 집도 함께 돌보도록 적어 둡니다
  share(){if(this.gs.size<2)return;const M=Object.values(this.pf).filter(p=>p.g===this.g&&p.a!==this.me.uid);let n=0;for(const p of M)for(const o of this.obj.values())if(o.g!==this.g&&this.gs.has(o.g)&&!o.w?.[p.a]&&n++<60)this.db.ref(`w1/o/${o.id}/w/${p.a}`).set(true).catch(()=>{})},
  // ---------- 첫 마을 물려주기: 또똥과 씅진의 마을을 모두의 첫 마을로 한 번만 옮깁니다 ----------
  async sow(){if(!DORAN.synced())return;if(this.seed?.done||this.seed&&!this.gs.has(this.seed.g))return;if((await this.sha('doran-first:'+DORAN.code)).slice(0,24)!==FIRST)return;
    const g=this.g,S_=firebase.database.ServerValue.TIMESTAMP,U=b=>this.db.ref().update(b);if(!this.seed){await this.db.ref('w1/s/seed').set({g,t:S_,v:JSON.stringify({n:this.priv.size})})}
    // 옮기기 전에 자리를 마저 정하고, 새로 빚은 땅에 걸리는 것을 비켜 놓습니다
    Net.objs=new Map(this.priv);Net.world={...Net.world};const ho=Net.host;Net.host=()=>true;try{sitePlan();landFix()}finally{Net.host=ho}this.priv=new Map(Net.objs);
    const L=[...this.priv.values()].filter(isWd),out=L.filter(o=>!o.in||o.in[0]==='@'),ins=L.filter(o=>o.in&&o.in[0]!=='@'&&out.some(q=>q.id===o.in.split('~')[0]));let b={},n=0;const go=async()=>{if(n)await U(b);b={};n=0};
    for(const o of out){const{id,g:_,w,lk,...d}=o;b['w1/o/'+id]={a:arKey(o.in),g,t:S_,v:JSON.stringify(d)};if(++n>79)await go()}await go();for(const o of ins){const{id,...d}=o;b[`w1/i/${o.in.split('~')[0]}/${id}`]={t:S_,v:JSON.stringify(d)};if(++n>79)await go()}await go();
    for(const k in Net.museum)if(I[k]&&!this.mus[k])b['w1/m/'+k]=JSON.stringify(Net.museum[k]);await U({...b,'w1/s/site':{g,t:S_,v:JSON.stringify(Net.world.site||{})}});await this.db.ref('w1/s/seed').set({g,t:S_,v:JSON.stringify({n:L.length,done:1,base:Object.entries({[Net.uid]:MY,...Net.duo}).map(([u,m])=>({u,pj:Object.fromEntries(Object.keys(PROJ).filter(k=>m.pj?.[k]).map(k=>[k,m.pj[k]])),fd:obj(m.x?.fd)}))})});this.seed={g,done:1}},
  // 첫 마을 사람인데 새로 온 사람으로 잘못 알고 보관함에 돌려준 물건을 거두고, 고향을 첫 마을로 되돌립니다
  mend(){if(!this.seed?.done||!this.gs.has(this.seed.g)||!D.px.hm||D.px.hmc)return;const r=Net.world.refund;if(r&&!r.back){const L=this.refL();for(const k in L){const n=Math.min(num(D.store[k]),L[k]);if(n>0&&!(D.store[k]-=n))delete D.store[k]}Net.putDoc('world','refund',{...r,back:Date.now()})}D.px.hm='';D.px.at={r:'',x:0,z:6.4};touch();this.mended=1},
  // ---------- 지금 있는 자리 ----------
  cells:new Map(),pl:new Map(),my:{c:'',v:{}},pt:0,
  live(){const a=this.me.uid,on=this.db.ref('w1/on/'+a);this.db.ref('.info/connected').on('value',s=>{if(!s.val())return;this.onv='';this.my={c:'',v:{}};on.onDisconnect().remove();Tm.re();this.beat(1)});this.pub();setInterval(()=>{this.pub();this.beat();this.share()},4000);const back=()=>{if(document.hidden)return;this.onv='';this.my={c:'',v:{}};Tm.my={};this.beat(1)};Blk.start();Tm.start();Meet.start();setTimeout(()=>Op.look(),12000);addEventListener('pagehide',()=>this.leave());addEventListener('pageshow',back);document.addEventListener('visibilitychange',back)},
  beat(f){if(!this.ok||!playing)return;const r=whKey(),v=D.name+r;if(!f&&v===this.onv)return;this.onv=v;for(const[id,q]of this.rm)if(me.room.split('~')[0]!==id&&!this.mineG(this.obj.get(id))){if(q.old)this.drop(id);else q.old=1}else q.old=0;this.db.ref('w1/on/'+this.me.uid).set({n:D.name,r,t:firebase.database.ServerValue.TIMESTAMP}).catch(()=>{this.onv=''})},
  leave(){try{this.db.ref('w1/on/'+this.me.uid).remove();if(this.my.c)this.db.ref(`w1/ps/${this.my.c}/${this.me.uid}`).remove();if(Tm.k)this.db.ref(`w1/tm/${Tm.k}/p/${this.me.uid}`).remove()}catch(e){}},
  cellOf(x,z){return'c'+Math.floor((x+900)/150)+'_'+Math.floor((z+900)/150)},
  // 보이는 곳의 사람만 받아 봅니다: 바깥은 둘레 80미터 안의 칸, 안은 그 방 하나
  look(){const want=new Set();if(playing){if(OUTR(me.room)&&me.room!=='@visit')for(const i of[-80,0,80])for(const j of[-80,0,80])want.add(this.cellOf(MW.x+i,MW.z+j));else want.add('r'+me.room.replace(/[.#$/\[\]]/g,'_'))}
    for(const[c,q]of this.cells)if(!want.has(c)){q.off();this.cells.delete(c);for(const[a,p]of this.pl)if(p.c===c)this.pl.delete(a);this.pt=1}
    for(const c of want)if(!this.cells.has(c)){const r=this.db.ref('w1/ps/'+c),put=s=>{if(s.key===this.me.uid)return;const v=obj(s.val());this.pl.set(s.key,{c,v});this.pt=1};r.on('child_added',put);r.on('child_changed',put);r.on('child_removed',s=>{if(this.pl.get(s.key)?.c===c){this.pl.delete(s.key);this.pt=1}});this.cells.set(c,r)}},
  st:0,send(p){if(!this.ok||T-this.st<(this.pl.size?.3:1.1))return;this.st=T;this.look();const out=OUTR(me.room)&&me.room!=='@visit',c=!playing||GM.hide&&GM.on?'':out?this.cellOf(MW.x,MW.z):'r'+me.room.replace(/[.#$/\[\]]/g,'_'),a=this.me.uid;
    if(c!==this.my.c){if(this.my.c){const o=this.db.ref(`w1/ps/${this.my.c}/${a}`);o.onDisconnect().cancel();o.remove().catch(()=>{})}this.my={c,v:{}};if(c)this.db.ref(`w1/ps/${c}/${a}`).onDisconnect().remove()}if(!c)return;
    // 글은 정해진 인사말의 번호만 보냅니다. 자유롭게 쓴 말은 짝꿍에게만 갑니다
    const sy=T-me.sayT<6?HELLO.indexOf(me.say)+1:0,v={n:p.n,l:JSON.stringify(cleanLook(p.l)),x:p.x,y:p.y,z:p.z,d:p.d,m:p.m,r:p.r,a:p.a||'',q:p.q,e:p.e||'',eq:p.eq,s:p.s,b:p.b,j:p.j,tl:p.tl||'',gk:p.gk||'',rd:p.rd,cr:p.cr,sm:p.sm,vh:p.vh,bs:p.bs,dv:p.dv,sy,fx:me.fxv||'',pl:p.pl?1:0,g:this.g};const u={};let n=0;for(const k in v)if(v[k]!==this.my.v[k]&&v[k]!=null){u[k]=v[k];n++}if(!n)return;this.my.v={...this.my.v,...u};this.db.ref(`w1/ps/${c}/${a}`).update(u).catch(()=>{this.my.v={}})},
  // 짝꿍은 예전처럼 직접 이어져 있으므로 뺍니다
  tick(){if(!this.pt)return;this.pt=0;const near=new Set(Net.others().map(p=>p.by)),L=[];this.peers=[];for(const[a,p]of this.pl){const q=p.v,u=this.pf[a]?.u;if(!q.n||u&&near.has(u)||hidA(a))continue;let l;try{l=JSON.parse(q.l)}catch(e){}L.push({peer:'w'+a,by:u,a,wd:1,presence:{...q,on:true,l,h:'',pl:'',t:HELLO[num(q.sy)-1]||''}})}// 가까운 스물네 명까지 그립니다
    if(L.length>24){for(const p of L){const q=toMine(p.presence);p.d=dist(num(q.x),num(q.z),me.x,me.z)}L.sort((a,b)=>a.d-b.d)}this.peers=L.slice(0,24);readStrs()}};
// 함께 쓰는 자리의 물건인지: 바깥(도란마을과 섬), 집 안. 목장과 온실처럼 둘만의 곳은 아닙니다
const isWd=o=>{const i=o.in||'';return!i||i.startsWith('@if')||i[0]!=='@'},arKey=r=>!r?'h':'f'+farI(r),arRoom=k=>k==='h'?'':'@if'+k.slice(1);
const FIRST=window.DORAN_FB?.first||'09e22abc9cecd0e9d1d10d40',HELLO=['안녕하세요!','반가워요','같이 놀아요','고마워요','마을이 정말 예뻐요','집이 멋져요','도와줄까요?','낚시하러 가요','따라오세요!','여기 좀 보세요!','잠깐 쉴게요','또 만나요',
'여기예요','이쪽으로 와요','기다려 주세요','하나, 둘, 셋!','좋아요!','잠깐만요','조심해요!','왼쪽','오른쪽','위쪽','아래쪽','분홍','노랑','초록','파랑','당근','토마토','동글버섯','통통고기','옥수수','사과','머그컵','유리잔','종이컵','커피','딸기우유','말차','코코아','하트 거품','별사탕','휘핑크림','꽃잎'],SAYN=12;// 번호로 주고받으므로 뒤에만 더합니다
// 내가 사는 섬
const hmRoom=()=>Wld.on&&typeof D.px.hm==='string'&&(!D.px.hm||ZN[D.px.hm])?D.px.hm:'',hmKey=()=>arKey(hmRoom()),hmName=()=>plName(hmRoom());
const whKey=()=>{if(!me.room)return'h';const i=farI(me.room);if(i>=0)return'f'+i;const b=bAt(me.room);if(b)return'f'+b[0];const q=rH(me.room);if(q)return arKey(q.in||'');return me.room==='@sea'?'sea':'h'};
const whName=k=>k==='sea'?'바다':k==='h'?HOMEN:/^f\d+$/.test(k||'')?FAR[+k.slice(1)]?.n||'먼 섬':'어딘가';
// ---------- 저장 창구를 바꿉니다 ----------
if(Wld.on){const N=Net,_s=N.saveObj.bind(N),_d=N.delObj.bind(N),_p=N.putDoc.bind(N),_t=N.take.bind(N),_k=N.taken.bind(N),_pr=N.pres.bind(N);
  N.saveObj=o=>{if(isWd(o)){Wld.save(o);return}const{id,...d}=o;Wld.priv.set(id,o);N.objs.set(id,o);N.put('objects/'+id,d);N.on.objs?.()};N.delObj=id=>{const o=N.objs.get(id);if(!o)return;if(isWd(o)){Wld.del(id);return}Wld.priv.delete(id);N.objs.delete(id);N.put('objects/'+id,null);N.on.objs?.()};
  N.putDoc=(c,id,v)=>{if(Wld.ok&&(c==='museum'||c==='world'&&id.startsWith('bt_'))){Wld.doc(c,id,v);return Promise.resolve(true)}if(Wld.ok&&c==='world'&&id==='site')return Promise.resolve(true);return _p(c,id,v)};
  // 땅에 묻힌 것과 쌍둥이 바위, 별꽃은 사람마다 따로, 나무와 돌은 모두 함께 줄어들고 다시 자랍니다
  const own=id=>N.pn?.has(id)??(N.pn=new Set(NODES.filter(n=>['twin','dig','sfr'].includes(n.k)).map(n=>n.id))).has(id);N.take=id=>{_t(id);if(Wld.ok&&!own(id))Wld.pick(id)};N.taken=(id,re)=>{if(_k(id,re))return true;if(!Wld.ok||own(id))return false;const t=num(Wld.h[id]),n=Wld.now();return!!t&&n-t<re*1000&&t<n+60000};N.pres=p=>{_pr(p);Wld.send(p)}}
