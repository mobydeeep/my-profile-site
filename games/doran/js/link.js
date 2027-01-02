// 프로필 사이트용: 서버 없이 두 기기를 직접 이어 줍니다(WebRTC, PeerJS).
// 마을은 각자 기기에 통째로 저장되고, 함께 접속하면 문서마다 더 나중에 바뀐 쪽으로 합쳐집니다.
// config.js에 온라인 저장 주소가 있으면 그곳에도 저장해, 따로 접속해도 서로에게 전해집니다.
// 주소 끝의 #v=마을코드 를 아는 사람만 같은 마을에 들어옵니다.
// 저장 형식: localStorage 'dv_<코드>' = { "종류/아이디": [바뀐 시각, 내용] }. 이 형식과 이름은 바꾸지 마세요(이미 쓰는 사람의 기록).
(()=>{
  if(window.claude?.use)return;
  const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
  const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return[...a].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('')};
  // 모두가 만나는 한 세상(wd.js): 구글 계정마다 자기 마을 코드가 정해져 있습니다. 주소에는 코드를 남기지 않고, 로그인한 다음에 연결합니다
  const SOLO=()=>{try{return sessionStorage.getItem('dv_solo')==='1'}catch(e){return false}},SH=!!window.DORAN_FB?.apiKey&&!!window.firebase&&!SOLO();
  const H=k=>(location.hash.match(new RegExp('[#&]'+k+'=([a-z0-9]{10,40})'))||[])[1],inUrl=H('v'),last=get('dv_last'),hasMe=c=>{const u=get('dv_uid_'+c),o=u&&get('dv_'+c);return!!o?.['players/'+u]?.[1]},inv=SH&&inUrl&&!H('me')&&last&&last!==inUrl&&(get('dv_acct')||hasMe(last))?inUrl:'',fromUrl=inv?'':inUrl,code=fromUrl||last||rid(14);
  if(fromUrl&&H('me'))set('dv_uid_'+code,H('me'));// 다른 기기에서 이어하기 링크
  set('dv_last',code);try{history.replaceState(null,'',SH?location.pathname+location.search:'#v='+code)}catch(e){}addEventListener('hashchange',()=>{const c=H('v');if(c&&(SH||c!==code||H('me')))location.reload()});
  const list=get('dv_list')||{};if(!list[code]){list[code]={t:Date.now(),n:''};set('dv_list',list)}
  const uid=get('dv_uid_'+code)||'u'+rid(12);set('dv_uid_'+code,uid);
  // ---------- 저장 ----------
  const KEY='dv_'+code;try{const raw=localStorage.getItem(KEY);if(raw&&raw.length>20&&!localStorage.getItem('dvbak1_'+code))localStorage.setItem('dvbak1_'+code,raw)}catch(e){}// 업데이트 전 기록을 한 번 따로 보관
  const S=get(KEY)||{},OK=/^(players|objects|duo|diary|harvest|gifts|world|photos|museum|caps)\/[\w-]{1,80}$/,subs=[];let st=0,full=false;
  for(const p in S)if(S[p][1]===null&&Date.now()-S[p][0]>45*864e5)delete S[p];
  const flush=()=>{clearTimeout(st);st=0;const ok=set(KEY,S);if(!ok&&!full){full=true;window.UI?.toast?.('이 기기의 저장 공간이 가득 찼어요. 앨범에서 사진을 지워 주세요')}if(document.hidden)Cloud.push();return ok};
  const keep=()=>{if(document.hidden)flush();else if(!st)st=setTimeout(flush,700)};
  const snap=(id,v)=>({id,exists:v!=null,data:()=>v??undefined,metadata:{fromCache:false,hasPendingWrites:false}});
  let fq=new Set();const fire=p=>{if(!fq.size)queueMicrotask(()=>{const q=[...fq];fq=new Set();for(const s of subs)if(q.some(s.m))s.f()});fq.add(p)};
  // 떨어져 있을 때 둘 다 바꾼 것 중 사람마다 따로 세는 칸(pu, iv)은 어느 쪽도 잃지 않게 합칩니다
  const mx=(a,b)=>{const o={...a};for(const k in b){const x=o[k],y=b[k];o[k]=typeof y==='number'?Math.max(typeof x==='number'?x:-Infinity,y):y&&typeof y==='object'?mx(x&&typeof x==='object'?x:{},y):x??y}return o};
  const join=(w,l)=>{if(!w||!l||typeof w!=='object'||typeof l!=='object')return w;let o=w;for(const k of['pu','iv'])if(l[k]&&typeof l[k]==='object')o={...o,[k]:mx(o[k]||{},l[k])};if(w.t==='house'){if(l.lv>w.lv)o={...o,lv:l.lv,put:{}};if(l.f2&&!w.f2)o={...o,f2:1}}return o};
  // ---------- 내 기록 합치기 ----------
  // 한 사람이 두 기기(또는 두 브라우저)로 번갈아 하거나 인터넷이 느릴 때, 옛 기록이 새 기록을 덮지 않도록
  // 마지막으로 맞춰진 기록(BS)을 기준으로 양쪽에서 바뀐 만큼만 더합니다. 내 문서에는 어느 기기에서 썼는지(dv)를 함께 적습니다
  const isO=v=>v&&typeof v==='object'&&!Array.isArray(v),js_=JSON.stringify,DEV=get('dv_dev')||rid(8);set('dv_dev',DEV);
  const mineP=p=>p==='players/'+uid||p==='duo/'+uid,BK='dvbase_'+code,BS=get(BK)||{};for(const p of['players/'+uid,'duo/'+uid])if(!BS[p]&&S[p]&&S[p][1])BS[p]=[S[p][0],S[p][1]];
  const base=(p,t,v)=>{if(!mineP(p)||!v||BS[p]&&BS[p][0]>=t)return;BS[p]=[t,v];set(BK,BS)};
  const ADD={players:/^(coins|(bag|store)\.[^.]+)$/,duo:/^(pts|(tot|c)\.[^.]+|pj\.[^.]+\.[^.]+|x\.fd\.[^.]+)$/},ATOM=/^(look|name|x|z|held|opt|n)$/;
  const m3=(b,m,c,path,add)=>{const jb=js_(b),jm=js_(m),jc=js_(c);if(jm===jb||jm===jc)return c;if(jc===jb)return m;if(add.test(path)){const q=Math.max(0,(+c||0)+(+m||0)-(+b||0));return q||(m!==undefined&&c!==undefined?0:undefined)}if(ATOM.test(path))return m;
    if(isO(m)&&isO(c)){const o={};for(const k of new Set([...Object.keys(c),...Object.keys(m)])){const r=m3(isO(b)?b[k]:undefined,m[k],c[k],path?path+'.'+k:k,add);if(r!==undefined)o[k]=r}return o}if(typeof m==='number'&&typeof c==='number')return Math.max(m,c);return m===undefined?c:m};
  const merge=(kind,b,m,c)=>{if(kind==='duo'){if(m.d!==c.d){const n=m.d>c.d?m:c;m={...m,d:n.d,c:n.c,cl:n.cl,tp:n.tp};c={...c,d:n.d,c:n.c,cl:n.cl,tp:n.tp}}else if(b.d!==m.d)b={...b,d:m.d,c:{},cl:{},tp:{}}}return m3(b,m,c,'',ADD[kind])};
  const core_=v=>{const{t,x,z,dv,held,...o}=v||{};if(isO(v?.x))o.x=x;return js_(Object.keys(o).sort().map(k=>[k,o[k]]))};
  const other=(p,t,v)=>{const kind=p.split('/')[0],now=window.mineNow?.(kind),M=now?JSON.parse(js_(now)):S[p]?.[1]||null,b=BS[p]?.[1]||null,nv=M&&b?merge(kind,b,M,v):v;base(p,t,v);const same=core_(nv)===core_(v);
    S[p]=same?[t,v]:[Math.max(Date.now(),t+1,(S[p]?.[0]||0)+1),{...nv,dv:DEV}];keep();fire(p);if(!same)cast({t:'doc',p,ts:S[p][0],v:S[p][1]});Cloud.mark(p);window.mineSet?.(kind,JSON.parse(js_(S[p][1])))};
  const loadT={};for(const p in S)if(mineP(p))loadT[p]=S[p][0];
  const apply=(p,t,v,from)=>{if(!OK.test(p)||typeof t!=='number'||!isFinite(t)||v!==null&&(typeof v!=='object'||Array.isArray(v)))return;const inc=JSON.stringify(v);if(inc.length>150000)return;t=Math.min(t,Date.now()+36e5);if(from!==undefined&&mineP(p)){if(!v)return;const ours=v.dv?v.dv===DEV:t<=(loadT[p]||0);if(ours)base(p,t,v);else if(!BS[p]||t>BS[p][0]){other(p,t,v);return}else return}const c=S[p];let nt=t,nv=v;if(c){if(t>c[0])nv=join(v,c[1]);else{nt=c[0];nv=join(c[1],v)}}
    const js=JSON.stringify(nv);if(c&&nt===c[0]&&js===JSON.stringify(c[1]))return;S[p]=[nt,nv];keep();fire(p);if(p==='world/moved'&&nv&&from!==undefined)Cloud.off=1;cast({t:'doc',p,ts:nt,v:nv},js===inc?from:null);Cloud.mark(p)};
  const write=(p,v)=>{if(v&&mineP(p))v={...v,dv:DEV};apply(p,Math.max(Date.now(),(S[p]?.[0]||0)+1),v&&JSON.parse(JSON.stringify(v)));return Promise.resolve()};
  const sub=(m,f)=>{const s={m,f};subs.push(s);setTimeout(f,0);return()=>{const i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}};
  const col=(c,flt)=>({where:(f,o,v)=>col(c,x=>x[f]===v),onSnapshot:n=>sub(p=>p.startsWith(c+'/'),()=>n({docs:Object.keys(S).filter(p=>p.startsWith(c+'/')&&S[p][1]&&(!flt||flt(S[p][1]))).map(p=>snap(p.slice(c.length+1),S[p][1])),metadata:{fromCache:false}}))});
  const db={doc:p=>({set:v=>write(p,v),delete:()=>write(p,null),onSnapshot:n=>sub(q=>q===p,()=>n(snap(p.split('/').pop(),S[p]?.[1])))}),collection:c=>col(c)};
  // ---------- 온라인 저장(선택) ----------
  const Cloud={url:/^https:\/\/|^http:\/\/(localhost|127)/.test(window.DORAN_DB||'')?window.DORAN_DB.replace(/\/+$/,'')+'/villages/'+code:'',C:{},q:new Set(),t:0,wait:900,ok:false,
    mark(p){if(!this.url||S[p][0]<=(this.C[p]||0))return;this.q.add(p);if(!this.t)this.t=setTimeout(()=>this.push(),this.wait)},
    // 온라인의 최신 기록을 받아 보기 전(hold)에는 올리지 않습니다
    hold:true,done:false,wt:[],es:null,off:0,
    async push(){clearTimeout(this.t);this.t=0;if(this.hold||this.off)return;const ps=[...this.q].slice(0,60);if(!ps.length)return;const b={},ts={};for(const p of ps){this.q.delete(p);b[p]={t:S[p][0],v:js_(S[p][1])};ts[p]=[S[p][0],S[p][1]]}
      try{const r=await fetch(this.url+'.json?print=silent',{method:'PATCH',body:js_(b),keepalive:js_(b).length<60000});if(!r.ok)throw 0;for(const p in ts){this.C[p]=Math.max(this.C[p]||0,ts[p][0]);base(p,...ts[p])}this.wait=900;this.ok=true}catch(e){for(const p of ps)this.q.add(p);this.wait=Math.min(60000,this.wait*2)}
      if(this.q.size&&!this.t)this.t=setTimeout(()=>this.push(),this.wait)},
    eat(path,d){if(d&&typeof d==='object'){const s=path.split('/').filter(Boolean);if(s.length===2&&typeof d.t==='number'&&typeof d.v==='string'){const p=s.join('/');this.C[p]=Math.max(this.C[p]||0,d.t);let v;try{v=JSON.parse(d.v)}catch(e){return}apply(p,d.t,v,null);return}if(s.length<2)for(const k in d)this.eat(path+'/'+k,d[k])}},
    full(d){this.ok=true;this.eat('/',d);this.hold=false;if(S['world/moved']?.[1]){this.off=1;this.done=true;for(const f of this.wt.splice(0))f(true);return}if(!this.done){this.done=true;for(const p in S)this.mark(p);for(const f of this.wt.splice(0))f(true)}if(this.q.size)this.push()},
    ready(ms){return!this.url||this.done?Promise.resolve(true):new Promise(r=>{this.wt.push(r);setTimeout(()=>r(this.done),ms)})},
    async pull(){if(this.off)return;try{const r=await fetch(this.url+'.json',{cache:'no-store'});if(r.ok)this.full(await r.json())}catch(e){}},
    sdk(){const r=window.WDB&&window.WDB.ref('villages/'+code);if(!r)return false;if(this.sd)return true;this.sd=1;this.hold=true;const go=()=>r.once('value').then(s=>this.full(s.val())).catch(()=>{});window.WDB.ref('.info/connected').on('value',s=>{if(s.val())go();else this.hold=true});for(const k of['players','objects','duo','diary','harvest','gifts','world','photos','museum','caps'])for(const e of['child_added','child_changed'])r.child(k).on(e,s=>{if(this.done&&!this.hold){this.ok=true;this.eat('/'+k+'/'+s.key,s.val())}});return true},
    open(){if(this.off)return;if(this.sdk())return;try{this.es?.close()}catch(e){}this.hold=true;const es=this.es=new EventSource(this.url+'.json'),on=e=>{if(es!==this.es)return;let m;try{m=JSON.parse(e.data)}catch(_){return}if(!m)return;const p=m.path||'/';if(e.type==='put'&&p==='/')this.full(m.data);else{this.ok=true;this.eat(p,m.data)}};es.addEventListener('put',on);es.addEventListener('patch',on);es.onerror=()=>{if(es!==this.es)return;this.hold=true;if(es.readyState===2)setTimeout(()=>{if(es===this.es)this.open()},8000)}},
    start(){if(!this.url)return;if(window.EventSource||window.WDB)this.open();setInterval(()=>{if(this.hold&&!document.hidden){this.slow=(this.slow||0)+1;if(this.slow>2)this.pull()}else this.slow=0},9000)}};
  // ---------- 같이 있는 사람 ----------
  const pid='p'+rid(12),me={peer:pid,by:uid,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:{},updatedAt:0},P=new Map(),pf=[],on={};let pq=0;
  const peers=()=>[me,...P.values()],tell=()=>{if(!pq)pq=setTimeout(()=>{pq=0;for(const f of pf)f({peers:peers(),joined:[],left:[],updated:[]})},30)};
  const room={presence:async p=>{for(const k in p)p[k]===null?delete me.presence[k]:me.presence[k]=p[k];cast({t:'pres',d:me.presence})},emit:async(k,d)=>{cast({t:'ev',k,d})},on:(k,f)=>{(on[k]=on[k]||[]).push(f)},onPeers:f=>{pf.push(f);tell()},peers,connected:()=>conns.size>0};
  // ---------- 연결 ----------
  const conns=new Map(),PFX='dorandoran-'+code+'-',MAX=4;let peer=null,slot=-1,retry=0;
  const cast=(m,not)=>{if(!conns.size)return;const s=JSON.stringify(m);for(const c of conns.values())if(c!==not&&c.open)try{c.send(s)}catch(e){}};
  const drop=c=>{if(conns.get(c.peer)===c)conns.delete(c.peer);if(c.pid&&P.delete(c.pid))tell()};
  function wire(c){c.on('open',()=>{const old=conns.get(c.peer);if(old&&old!==c){try{old.close()}catch(e){}drop(old)}conns.set(c.peer,c);c.seen=Date.now();c.send(JSON.stringify({t:'hi',pid,by:uid}));
      const ps=Object.keys(S);for(let i=0;i<ps.length;){const d={};let n=0;while(i<ps.length&&n<200000){d[ps[i]]=S[ps[i]];n+=JSON.stringify(S[ps[i]]).length;i++}c.send(JSON.stringify({t:'sync',d}))}c.send(JSON.stringify({t:'pres',d:me.presence}))});
    c.on('data',raw=>{if(typeof raw!=='string'||raw.length>6e6)return;let m;try{m=JSON.parse(raw)}catch(e){return}c.seen=Date.now();
      if(m.t==='hi'){c.pid=String(m.pid).slice(0,40);c.by=String(m.by).slice(0,40)}
      else if(m.t==='sync'&&m.d&&typeof m.d==='object'){for(const p in m.d)if(Array.isArray(m.d[p]))apply(p,m.d[p][0],m.d[p][1],c)}
      else if(m.t==='doc')apply(m.p,m.ts,m.v,c);
      else if(c.pid&&c.pid!==pid&&m.t==='pres'&&m.d&&typeof m.d==='object'){P.set(c.pid,{peer:c.pid,by:c.by,isMe:false,sameTab:false,kind:'viewer',guest:true,presence:m.d,updatedAt:Date.now()});tell()}
      else if(c.pid&&m.t==='ev')for(const f of on[m.k]||[])f({topic:m.k,data:m.d,peer:c.pid,by:c.by,isMe:false,sameTab:false,kind:'viewer',guest:true})});
    c.on('close',()=>drop(c));c.on('error',()=>drop(c))}
  function dial(){if(!peer||peer.destroyed||peer.disconnected||slot<1)return;for(let i=0;i<slot;i++)if(!conns.has(PFX+i))try{const c=peer.connect(PFX+i,{reliable:true});if(c)wire(c)}catch(e){}}
  function claim(i){if(!window.Peer)return;if(i>=MAX){setTimeout(()=>claim(0),20000);return}const q=new Peer(PFX+i,{debug:0});let opened=false;
    q.on('open',()=>{opened=true;peer=q;slot=i;retry=0;dial()});q.on('connection',c=>{if(conns.size<MAX)wire(c);else c.close()});
    q.on('error',e=>{if(e.type==='unavailable-id'&&!opened){q.destroy();claim(i+1)}else if(e.type!=='peer-unavailable'&&!opened){q.destroy();setTimeout(()=>claim(i),Math.min(30000,2000*2**retry++))}});
    q.on('disconnected',()=>setTimeout(()=>{if(q===peer&&!q.destroyed&&q.disconnected)try{q.reconnect()}catch(e){}},1500))}
  setInterval(()=>{if(!begun)return;const n=Date.now();for(const c of[...conns.values()]){if(n-c.seen>9000&&c.pid&&P.delete(c.pid))tell();if(n-c.seen>35000){try{c.close()}catch(e){}drop(c)}}cast({t:'hb'});dial()},4000);
  let hidT=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){hidT=Date.now();flush();return}if(!begun)return;if(Cloud.url&&!Cloud.sd&&window.EventSource&&Date.now()-hidT>15000)Cloud.open();if(peer?.destroyed||!peer)claim(0);else if(peer.disconnected)try{peer.reconnect()}catch(e){}dial()});
  addEventListener('pagehide',e=>{flush();if(!e.persisted)peer?.destroy()});let begun=false;const begin=()=>{if(begun)return;begun=true;claim(0);Cloud.start()};if(!SH){if(document.readyState==='complete')begin();else addEventListener('load',begin)}
  // ---------- 게임에서 쓰는 창구 ----------
  const save=(filename,data)=>{const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),9000)};
  const user={id:async()=>uid,can:async()=>true},downloads={save:async({filename,data})=>save(filename,data)};
  window.claude={use:async n=>({db,room,user,downloads})[n]||null};
  const link=()=>location.origin+location.pathname+'#v='+code;
  const send=async(title,text,url)=>{if(navigator.share&&matchMedia('(pointer:coarse)').matches)try{await navigator.share({title,text,url});return'shared'}catch(e){if(e?.name==='AbortError')return''}try{await navigator.clipboard.writeText(url);return'copied'}catch(e){return'show'}};
  // 되살리기: 지금과 다른 문서만 새로 씁니다
  const putBack=(o,mine)=>{for(const p in o)if(OK.test(p)&&o[p]?.[1]&&(!mine||mineP(p))&&js_(o[p][1])!==js_(S[p]?.[1]))write(p,o[p][1]);flush();Cloud.push()};
  // 큰 자료(목소리)는 마을 옆 자리(코드+v)에 두고 필요할 때만 주고받습니다. 휴대폰 저장 공간을 쓰지 않습니다
  const bU=(c,id)=>Cloud.url.slice(0,Cloud.url.lastIndexOf('/')+1)+c+'v/voice'+(id?'/'+id:'')+'.json',blob={ok:()=>!!Cloud.url&&navigator.onLine!==false,put:async(id,o)=>{const r=await fetch(bU(code)+'?print=silent',{method:'PATCH',body:js_({[id]:{t:Date.now(),v:js_(o)}})});return r.ok},get:async id=>{if(!Cloud.url||!/^[\w-]{2,40}$/.test(id))return null;const r=await fetch(bU(code,id)),d=r.ok?await r.json():null;return d&&typeof d.v==='string'?JSON.parse(d.v):null},del:id=>fetch(bU(code,id),{method:'DELETE'}).catch(()=>{})};
  // 초대 링크 바꾸기: 새 코드로 모두 옮겨 확인한 뒤, 예전 자리에는 옮겼다는 표시만 남깁니다
  const renew=async()=>{if(!Cloud.url||!Cloud.done||Cloud.hold)return'net';flush();const nc=rid(14),root=Cloud.url.slice(0,Cloud.url.lastIndexOf('/')+1),ps=Object.keys(S).filter(p=>S[p][1]!==null&&p!=='world/moved');for(let i=0;i<ps.length;i+=25){const b={};for(const p of ps.slice(i,i+25))b[p]={t:S[p][0],v:js_(S[p][1])};const r=await fetch(root+nc+'.json?print=silent',{method:'PATCH',body:js_(b)});if(!r.ok)throw 0}
    const back=await(await fetch(root+nc+'.json',{cache:'no-store'})).json();let n=0;for(const k in back||{})n+=Object.keys(back[k]).length;if(n!==ps.length)throw 0;try{const vs=await(await fetch(bU(code))).json();for(const q in vs||{})await fetch(bU(nc)+'?print=silent',{method:'PATCH',body:js_({[q]:vs[q]})});if(vs)fetch(bU(code),{method:'DELETE'}).catch(()=>{})}catch(e){}if(!set('dv_'+nc,Object.fromEntries(ps.map(p=>[p,S[p]]))))throw 0;set('dv_uid_'+nc,uid);set('dvbase_'+nc,BS);
    Cloud.off=1;try{Cloud.es?.close()}catch(e){}const t=Date.now(),r=await fetch(Cloud.url+'.json',{method:'DELETE'});if(r.ok)await fetch(Cloud.url+'.json?print=silent',{method:'PATCH',body:js_({'world/moved':{t,v:js_({t,by:S['players/'+uid]?.[1]?.name||'친구'})}})});
    const l=get('dv_list')||{},me_=l[code];delete l[code];l[nc]={t,n:me_?.n||''};set('dv_list',l);set('dv_last',nc);cast({t:'doc',p:'world/moved',ts:t,v:{t,by:S['players/'+uid]?.[1]?.name||'친구'}});setTimeout(()=>{location.hash='v='+nc;setTimeout(()=>location.reload(),400)},900);return'ok'};
  // 새 링크로 처음 들어온 휴대폰: 예전 마을에서 쓰던 내가 이 마을에 있으면 그대로 이어 줍니다
  const adoptOld=()=>{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k?.startsWith('dv_uid_')||k==='dv_uid_'+code)continue;const u=get(k);if(typeof u!=='string'||u===uid||!S['players/'+u]?.[1])continue;const o=get('dv_'+k.slice(7))||{};for(const p of['players/'+u,'duo/'+u])if(Array.isArray(o[p])&&o[p][1]&&o[p][0]>(S[p]?.[0]||0))S[p]=o[p];set('dv_uid_'+code,u);flush();location.reload();return true}return false};
  // 구글 계정에 적힌 마을과 캐릭터로 바꿔서 다시 엽니다
  const use=(c,u,fl)=>{flush();const l=get('dv_list')||{};if(!l[c]){l[c]={t:Date.now(),n:''};set('dv_list',l)}set('dv_last',c);set('dv_uid_'+c,u);if(fl)set('dv_flow',{t:Date.now(),...fl});try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}location.reload()};
  // 짝꿍 초대: 내 캐릭터와 하트 기록을 그 마을로 옮깁니다
  const copyTo=async c=>{flush();const b={};for(const p of['players/'+uid,'duo/'+uid])if(S[p]?.[1])b[p]={t:S[p][0],v:js_(S[p][1])};const r=await fetch(Cloud.url.slice(0,Cloud.url.lastIndexOf('/')+1)+c+'.json?print=silent',{method:'PATCH',body:js_(b)});if(!r.ok)throw 0;const o=get('dv_'+c)||{};for(const p in b)o[p]=S[p];set('dv_'+c,o)};
  window.DORAN={shared:SH,inv,begin,use,rid,copyTo,mine:()=>S['players/'+uid]||null,docs:k=>Object.keys(S).filter(p=>p.startsWith(k+'/')&&S[p][1]).map(p=>[p.slice(k.length+1),S[p][1]]),blob,renew,adoptOld,putBack,dump:()=>js_(S),code,link,flush,ready:ms=>Cloud.ready(ms),synced:()=>!Cloud.url||Cloud.done,has:()=>!!S['players/'+uid]?.[1],viaLink:!!fromUrl,near:()=>conns.size,cloud:()=>Cloud.url?Cloud.ok?2:1:0,uid,name(n){const l=get('dv_list')||{};l[code]={t:Date.now(),n};set('dv_list',l)},others:()=>Object.entries(get('dv_list')||{}).filter(([c,v])=>c!==code&&v.n),go:c=>{location.hash='v='+c},
    tell:()=>send('도란도란 마을','도란도란 마을에서 만나요! 구글로 로그인하면 바로 들어올 수 있어요.',location.origin+location.pathname),invite:()=>send('도란도란 마을',SH?'도란도란 마을에서 내 짝꿍이 되어 줘! 이 링크로 들어와서 구글로 로그인하면 돼.':'우리 마을로 놀러 와! 이 링크로 들어오면 같은 마을이야.',link()),myLink:()=>link()+'&me='+uid,moveLink:()=>send('도란도란 마을 이어하기','내 캐릭터로 이어서 하는 링크예요. 나만 쓰세요.',link()+'&me='+uid),
    adopt(u){set('dv_uid_'+code,u);flush();location.reload()},
    backup(){flush();const d=new Date(),z=n=>String(n).padStart(2,'0');save(`doran_backup_${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}.json`,new Blob([JSON.stringify({doran:1,code,uid,S})],{type:'application/json'}))},
    async restore(file){const o=JSON.parse(await file.text());if(!o||o.doran!==1||!/^[a-z0-9]{10,32}$/.test(o.code)||typeof o.S!=='object')throw Error('bad');const k='dv_'+o.code,cur=o.code===code?S:get(k)||{};for(const p in o.S){const x=o.S[p];if(OK.test(p)&&Array.isArray(x)&&typeof x[0]==='number'&&(!cur[p]||cur[p][0]<x[0]))cur[p]=x}if(!set(k,cur))throw Error('full');if(o.code===code)flush();if(/^[a-z0-9]{6,40}$/.test(o.uid))set('dv_uid_'+o.code,o.uid);set('dv_last',o.code);location.hash='v='+o.code;location.reload()},
    full(){if(!matchMedia('(pointer:coarse)').matches||document.fullscreenElement)return;document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{})}};
})();
