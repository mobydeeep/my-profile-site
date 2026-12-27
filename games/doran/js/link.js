// 프로필 사이트용: 서버 없이 두 기기를 직접 이어 줍니다(WebRTC, PeerJS).
// 마을은 각자 기기에 통째로 저장되고, 함께 접속하면 문서마다 더 나중에 바뀐 쪽으로 합쳐집니다.
// 주소 끝의 #v=마을코드 를 아는 사람만 같은 마을에 들어옵니다.
(()=>{
  if(window.claude?.use)return;
  const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
  const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return[...a].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('')};
  const fromUrl=(location.hash.match(/v=([a-z0-9]{10,32})/)||[])[1],code=fromUrl||get('dv_last')||rid(14);
  set('dv_last',code);try{history.replaceState(null,'','#v='+code)}catch(e){}addEventListener('hashchange',()=>{const c=(location.hash.match(/v=([a-z0-9]{10,32})/)||[])[1];if(c&&c!==code)location.reload()});
  const list=get('dv_list')||{};if(!list[code]){list[code]={t:Date.now(),n:''};set('dv_list',list)}
  const uid=get('dv_uid_'+code)||'u'+rid(12);set('dv_uid_'+code,uid);
  // ---------- 저장 ----------
  const KEY='dv_'+code,S=get(KEY)||{},OK=/^(players|objects|duo|diary|harvest|gifts)\/[\w-]{1,80}$/,subs=[];let st=0,full=false;
  for(const p in S)if(S[p][1]===null&&Date.now()-S[p][0]>45*864e5)delete S[p];
  const flush=()=>{clearTimeout(st);st=0;const ok=set(KEY,S);if(!ok&&!full){full=true;window.UI?.toast?.('이 기기의 저장 공간이 가득 찼어요')}};
  const keep=()=>{if(!st)st=setTimeout(flush,700)};
  const snap=(id,v)=>({id,exists:v!=null,data:()=>v??undefined,metadata:{fromCache:false,hasPendingWrites:false}});
  let fq=new Set();const fire=p=>{if(!fq.size)queueMicrotask(()=>{const q=[...fq];fq=new Set();for(const s of subs)if(q.some(s.m))s.f()});fq.add(p)};
  const apply=(p,t,v,from)=>{if(!OK.test(p)||typeof t!=='number'||!isFinite(t)||v!==null&&(typeof v!=='object'||Array.isArray(v))||JSON.stringify(v).length>120000)return;t=Math.min(t,Date.now()+36e5);if(S[p]&&S[p][0]>=t)return;S[p]=[t,v];keep();fire(p);cast({t:'doc',p,ts:t,v},from)};
  const write=(p,v)=>{apply(p,Math.max(Date.now(),(S[p]?.[0]||0)+1),v&&JSON.parse(JSON.stringify(v)));return Promise.resolve()};
  const sub=(m,f)=>{const s={m,f};subs.push(s);setTimeout(f,0);return()=>{const i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}};
  const col=(c,flt)=>({where:(f,o,v)=>col(c,x=>x[f]===v),onSnapshot:n=>sub(p=>p.startsWith(c+'/'),()=>n({docs:Object.keys(S).filter(p=>p.startsWith(c+'/')&&S[p][1]&&(!flt||flt(S[p][1]))).map(p=>snap(p.slice(c.length+1),S[p][1])),metadata:{fromCache:false}}))});
  const db={doc:p=>({set:v=>write(p,v),delete:()=>write(p,null),onSnapshot:n=>sub(q=>q===p,()=>n(snap(p.split('/').pop(),S[p]?.[1])))}),collection:c=>col(c)};
  // ---------- 같이 있는 사람 ----------
  const pid='p'+rid(12),me={peer:pid,by:uid,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:{},updatedAt:0},P=new Map(),pf=[],on={};let pq=0;
  const peers=()=>[me,...P.values()],tell=()=>{if(!pq)pq=setTimeout(()=>{pq=0;for(const f of pf)f({peers:peers(),joined:[],left:[],updated:[]})},30)};
  const room={presence:async p=>{for(const k in p)p[k]===null?delete me.presence[k]:me.presence[k]=p[k];cast({t:'pres',d:me.presence})},emit:async(k,d)=>{cast({t:'ev',k,d})},on:(k,f)=>{(on[k]=on[k]||[]).push(f)},onPeers:f=>{pf.push(f);tell()},peers,connected:()=>conns.size>0};
  // ---------- 연결 ----------
  const conns=new Map(),PFX='dorandoran-'+code+'-',MAX=4;let peer=null,slot=-1,retry=0;
  const cast=(m,not)=>{if(!conns.size)return;const s=JSON.stringify(m);for(const c of conns.values())if(c!==not&&c.open)try{c.send(s)}catch(e){}};
  const drop=c=>{if(conns.get(c.peer)===c)conns.delete(c.peer);if(c.pid&&P.delete(c.pid))tell()};
  function wire(c){c.on('open',()=>{const old=conns.get(c.peer);if(old&&old!==c){try{old.close()}catch(e){}drop(old)}conns.set(c.peer,c);c.seen=Date.now();c.send(JSON.stringify({t:'hi',pid,by:uid}));c.send(JSON.stringify({t:'sync',d:S}));c.send(JSON.stringify({t:'pres',d:me.presence}))});
    c.on('data',raw=>{if(typeof raw!=='string'||raw.length>4e6)return;let m;try{m=JSON.parse(raw)}catch(e){return}c.seen=Date.now();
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
  addEventListener('pagehide',e=>{flush();if(!e.persisted)peer?.destroy()});if(document.readyState==='complete')claim(0);else addEventListener('load',()=>claim(0));
  // ---------- 게임에서 쓰는 창구 ----------
  const user={id:async()=>uid,can:async()=>true},downloads={save:async({filename,data})=>{const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),9000)}};
  window.claude={use:async n=>({db,room,user,downloads})[n]||null};
  const link=()=>location.origin+location.pathname+'#v='+code;
  window.DORAN={code,link,near:()=>conns.size,uid,name(n){const l=get('dv_list')||{};l[code]={t:Date.now(),n};set('dv_list',l)},others:()=>Object.entries(get('dv_list')||{}).filter(([c,v])=>c!==code&&v.n),go:c=>{location.hash='v='+c},
    async invite(){if(navigator.share&&matchMedia('(pointer:coarse)').matches)try{await navigator.share({title:'도란도란 마을',text:'우리 마을로 놀러 와! 이 링크로 들어오면 같은 마을이야.',url:link()});return'shared'}catch(e){if(e?.name==='AbortError')return''}try{await navigator.clipboard.writeText(link());return'copied'}catch(e){return'show'}},
    full(){if(!matchMedia('(pointer:coarse)').matches||document.fullscreenElement)return;document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{})}};
})();
