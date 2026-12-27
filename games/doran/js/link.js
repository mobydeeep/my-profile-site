// 프로필 사이트용: 서버 없이 두 기기를 직접 이어 줍니다(WebRTC, PeerJS).
// 마을은 각자 기기에 통째로 저장되고, 함께 접속하면 문서마다 더 나중에 바뀐 쪽으로 합쳐집니다.
// config.js에 온라인 저장 주소가 있으면 그곳에도 저장해, 따로 접속해도 서로에게 전해집니다.
// 주소 끝의 #v=마을코드 를 아는 사람만 같은 마을에 들어옵니다.
// 저장 형식: localStorage 'dv_<코드>' = { "종류/아이디": [바뀐 시각, 내용] }. 이 형식과 이름은 바꾸지 마세요(이미 쓰는 사람의 기록).
(()=>{
  if(window.claude?.use)return;
  const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
  const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return[...a].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('')};
  const H=k=>(location.hash.match(new RegExp('[#&]'+k+'=([a-z0-9]{10,40})'))||[])[1],fromUrl=H('v'),code=fromUrl||get('dv_last')||rid(14);
  if(fromUrl&&H('me'))set('dv_uid_'+code,H('me'));// 다른 기기에서 이어하기 링크
  set('dv_last',code);try{history.replaceState(null,'','#v='+code)}catch(e){}addEventListener('hashchange',()=>{const c=H('v');if(c&&(c!==code||H('me')))location.reload()});
  const list=get('dv_list')||{};if(!list[code]){list[code]={t:Date.now(),n:''};set('dv_list',list)}
  const uid=get('dv_uid_'+code)||'u'+rid(12);set('dv_uid_'+code,uid);
  // ---------- 저장 ----------
  const KEY='dv_'+code;try{const raw=localStorage.getItem(KEY);if(raw&&raw.length>20&&!localStorage.getItem('dvbak1_'+code))localStorage.setItem('dvbak1_'+code,raw)}catch(e){}// 업데이트 전 기록을 한 번 따로 보관
  const S=get(KEY)||{},OK=/^(players|objects|duo|diary|harvest|gifts|world|photos|museum|caps)\/[\w-]{1,80}$/,subs=[];let st=0,full=false;
  for(const p in S)if(S[p][1]===null&&Date.now()-S[p][0]>45*864e5)delete S[p];
  const flush=()=>{clearTimeout(st);st=0;const ok=set(KEY,S);if(!ok&&!full){full=true;window.UI?.toast?.('이 기기의 저장 공간이 가득 찼어요. 앨범에서 사진을 지워 주세요')}return ok};
  const keep=()=>{if(document.hidden)flush();else if(!st)st=setTimeout(flush,700)};
  const snap=(id,v)=>({id,exists:v!=null,data:()=>v??undefined,metadata:{fromCache:false,hasPendingWrites:false}});
  let fq=new Set();const fire=p=>{if(!fq.size)queueMicrotask(()=>{const q=[...fq];fq=new Set();for(const s of subs)if(q.some(s.m))s.f()});fq.add(p)};
  // 떨어져 있을 때 둘 다 바꾼 것 중 사람마다 따로 세는 칸(pu, iv)은 어느 쪽도 잃지 않게 합칩니다
  const mx=(a,b)=>{const o={...a};for(const k in b){const x=o[k],y=b[k];o[k]=typeof y==='number'?Math.max(typeof x==='number'?x:-Infinity,y):y&&typeof y==='object'?mx(x&&typeof x==='object'?x:{},y):x??y}return o};
  const join=(w,l)=>{if(!w||!l||typeof w!=='object'||typeof l!=='object')return w;let o=w;for(const k of['pu','iv'])if(l[k]&&typeof l[k]==='object')o={...o,[k]:mx(o[k]||{},l[k])};if(w.t==='house'){if(l.lv>w.lv)o={...o,lv:l.lv,put:{}};if(l.f2&&!w.f2)o={...o,f2:1}}return o};
  const apply=(p,t,v,from)=>{if(!OK.test(p)||typeof t!=='number'||!isFinite(t)||v!==null&&(typeof v!=='object'||Array.isArray(v)))return;const inc=JSON.stringify(v);if(inc.length>150000)return;t=Math.min(t,Date.now()+36e5);const c=S[p];let nt=t,nv=v;if(c){if(t>c[0])nv=join(v,c[1]);else{nt=c[0];nv=join(c[1],v)}}
    const js=JSON.stringify(nv);if(c&&nt===c[0]&&js===JSON.stringify(c[1]))return;S[p]=[nt,nv];keep();fire(p);cast({t:'doc',p,ts:nt,v:nv},js===inc?from:null);Cloud.mark(p)};
  const write=(p,v)=>{apply(p,Math.max(Date.now(),(S[p]?.[0]||0)+1),v&&JSON.parse(JSON.stringify(v)));return Promise.resolve()};
  const sub=(m,f)=>{const s={m,f};subs.push(s);setTimeout(f,0);return()=>{const i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}};
  const col=(c,flt)=>({where:(f,o,v)=>col(c,x=>x[f]===v),onSnapshot:n=>sub(p=>p.startsWith(c+'/'),()=>n({docs:Object.keys(S).filter(p=>p.startsWith(c+'/')&&S[p][1]&&(!flt||flt(S[p][1]))).map(p=>snap(p.slice(c.length+1),S[p][1])),metadata:{fromCache:false}}))});
  const db={doc:p=>({set:v=>write(p,v),delete:()=>write(p,null),onSnapshot:n=>sub(q=>q===p,()=>n(snap(p.split('/').pop(),S[p]?.[1])))}),collection:c=>col(c)};
  // ---------- 온라인 저장(선택) ----------
  const Cloud={url:/^https:\/\/|^http:\/\/(localhost|127)/.test(window.DORAN_DB||'')?window.DORAN_DB.replace(/\/+$/,'')+'/villages/'+code:'',C:{},q:new Set(),t:0,wait:900,ok:false,
    mark(p){if(!this.url||S[p][0]<=(this.C[p]||0))return;this.q.add(p);if(!this.t)this.t=setTimeout(()=>this.push(),this.wait)},
    async push(){this.t=0;const ps=[...this.q].slice(0,60);if(!ps.length)return;const b={},ts={};for(const p of ps){this.q.delete(p);b[p]={t:S[p][0],v:JSON.stringify(S[p][1])};ts[p]=S[p][0]}
      try{const r=await fetch(this.url+'.json?print=silent',{method:'PATCH',body:JSON.stringify(b),keepalive:JSON.stringify(b).length<60000});if(!r.ok)throw 0;for(const p in ts)this.C[p]=Math.max(this.C[p]||0,ts[p]);this.wait=900;this.ok=true}catch(e){for(const p of ps)this.q.add(p);this.wait=Math.min(60000,this.wait*2)}
      if(this.q.size&&!this.t)this.t=setTimeout(()=>this.push(),this.wait)},
    eat(path,d){if(d&&typeof d==='object'){const s=path.split('/').filter(Boolean);if(s.length===2&&typeof d.t==='number'&&typeof d.v==='string'){const p=s.join('/');this.C[p]=Math.max(this.C[p]||0,d.t);let v;try{v=JSON.parse(d.v)}catch(e){return}apply(p,d.t,v,null);return}if(s.length<2)for(const k in d)this.eat(path+'/'+k,d[k])}},
    start(){if(!this.url||!window.EventSource)return;let first=true;const go=()=>{const es=new EventSource(this.url+'.json');const on=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}if(!m)return;this.ok=true;this.eat(m.path||'/',m.data);if(first){first=false;for(const p in S)this.mark(p)}};es.addEventListener('put',on);es.addEventListener('patch',on);es.onerror=()=>{if(es.readyState===2)setTimeout(go,8000)}};go()}};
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
  setInterval(()=>{const n=Date.now();for(const c of[...conns.values()]){if(n-c.seen>9000&&c.pid&&P.delete(c.pid))tell();if(n-c.seen>35000){try{c.close()}catch(e){}drop(c)}}cast({t:'hb'});dial()},4000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){flush();return}if(peer?.destroyed||!peer)claim(0);else if(peer.disconnected)try{peer.reconnect()}catch(e){}dial()});
  addEventListener('pagehide',e=>{flush();if(!e.persisted)peer?.destroy()});const begin=()=>{claim(0);Cloud.start()};if(document.readyState==='complete')begin();else addEventListener('load',begin);
  // ---------- 게임에서 쓰는 창구 ----------
  const save=(filename,data)=>{const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),9000)};
  const user={id:async()=>uid,can:async()=>true},downloads={save:async({filename,data})=>save(filename,data)};
  window.claude={use:async n=>({db,room,user,downloads})[n]||null};
  const link=()=>location.origin+location.pathname+'#v='+code;
  const send=async(title,text,url)=>{if(navigator.share&&matchMedia('(pointer:coarse)').matches)try{await navigator.share({title,text,url});return'shared'}catch(e){if(e?.name==='AbortError')return''}try{await navigator.clipboard.writeText(url);return'copied'}catch(e){return'show'}};
  window.DORAN={code,link,flush,near:()=>conns.size,cloud:()=>Cloud.url?Cloud.ok?2:1:0,uid,name(n){const l=get('dv_list')||{};l[code]={t:Date.now(),n};set('dv_list',l)},others:()=>Object.entries(get('dv_list')||{}).filter(([c,v])=>c!==code&&v.n),go:c=>{location.hash='v='+c},
    invite:()=>send('도란도란 마을','우리 마을로 놀러 와! 이 링크로 들어오면 같은 마을이야.',link()),myLink:()=>link()+'&me='+uid,moveLink:()=>send('도란도란 마을 이어하기','내 캐릭터로 이어서 하는 링크예요. 나만 쓰세요.',link()+'&me='+uid),
    adopt(u){set('dv_uid_'+code,u);flush();location.reload()},
    backup(){flush();const d=new Date(),z=n=>String(n).padStart(2,'0');save(`doran_backup_${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}.json`,new Blob([JSON.stringify({doran:1,code,uid,S})],{type:'application/json'}))},
    async restore(file){const o=JSON.parse(await file.text());if(!o||o.doran!==1||!/^[a-z0-9]{10,32}$/.test(o.code)||typeof o.S!=='object')throw Error('bad');const k='dv_'+o.code,cur=o.code===code?S:get(k)||{};for(const p in o.S){const x=o.S[p];if(OK.test(p)&&Array.isArray(x)&&typeof x[0]==='number'&&(!cur[p]||cur[p][0]<x[0]))cur[p]=x}if(!set(k,cur))throw Error('full');if(o.code===code)flush();if(/^[a-z0-9]{6,40}$/.test(o.uid))set('dv_uid_'+o.code,o.uid);set('dv_last',o.code);location.hash='v='+o.code;location.reload()},
    full(){if(!matchMedia('(pointer:coarse)').matches||document.fullscreenElement)return;document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{})}};
})();
