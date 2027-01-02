// 저장과 동시 접속. 저장소가 없는 곳(미리보기 등)에서는 이 기기에만 저장합니다.
const LS={get(k){try{return JSON.parse(localStorage.getItem('dd_'+k))}catch(e){return null}},set(k,v){try{localStorage.setItem('dd_'+k,JSON.stringify(v))}catch(e){}}};
const Net={db:null,room:null,uid:null,mode:'local',peers:[],objs:new Map(),harvest:{},mine:{},folks:{},gifts:[],duo:{},diary:[],world:{},photos:{},museum:{},caps:{},on:{},readOnly:false,pend:{},
  async init(){
    const use=async(n,ms)=>{try{return await Promise.race([window.claude?.use?window.claude.use(n):null,new Promise(r=>setTimeout(()=>r(null),ms))])}catch(e){return null}};
    const[user,db]=await Promise.all([use('user',9000),use('db',9000)]);
    if(user)try{this.uid=await user.id()}catch(e){}
    if(user)try{if(await user.can('data.write')===false)this.readOnly=true}catch(e){}
    if(db&&this.uid){this.db=db;this.mode='cloud'}else this.uid=this.uid||LS.get('uid')||('me'+Math.random().toString(36).slice(2,9)),LS.set('uid',this.uid);
    use('room',60000).then(r=>{if(r){this.room=r;this.bindRoom()}})},
  // 저장된 내 정보. {ok, data}: ok가 아니면 덮어쓰지 않습니다
  loadMe(){if(!this.db)return Promise.resolve({ok:true,data:LS.get('me')});
    return new Promise(res=>{let un=()=>{},done=false;const fin=v=>{if(done)return;done=true;clearTimeout(t);setTimeout(()=>un(),0);res(v)};const t=setTimeout(()=>fin({ok:false}),12000);
      un=this.db.doc('players/'+this.uid).onSnapshot(s=>{if(!s.metadata.fromCache)fin({ok:true,data:s.exists?s.data():null})},()=>fin({ok:false}))})},
  watch(){
    if(!this.db){for(const o of LS.get('objs')||[])this.objs.set(o.id,o);this.mine=LS.get('hv')||{};this.harvest={me:this.mine};this.diary=LS.get('diary')||[];for(const c of['world','photos','museum','caps'])this[c]=LS.get(c)||{};const du=LS.get('duo');if(du)MY=cleanDuo(du);duoReady=true;this.on.duo?.();this.on.objs?.();this.on.harvest?.();return}
    this.db.collection('objects').onSnapshot(s=>{const m=new Map();for(const d of s.docs){const o=cleanObj(d.id,d.data());if(o)m.set(o.id,o)}if(Wld.on){Wld.priv=m;if(Wld.ok)Wld.mix();return}this.objs=m;this.on.objs?.()},()=>this.on.lost?.());
    this.db.collection('harvest').onSnapshot(s=>{for(const d of s.docs){const m=d.data()?.m;if(m&&typeof m==='object'){if(d.id===this.uid)this.mine={...m,...this.mine};this.harvest[d.id]=d.id===this.uid?this.mine:m}}this.harvest[this.uid]=this.mine;this.on.harvest?.()},()=>{});
    this.db.collection('players').onSnapshot(s=>{this.folks={};for(const d of s.docs){const v=d.data();this.folks[d.id]={id:d.id,name:cleanName(v.name),look:cleanLook(v.look),t:num(v.t),coins:num(v.coins)}}this.fk=1;this.on.folks?.()},()=>{});
    for(const c of['world','photos','museum','caps'])this.db.collection(c).onSnapshot(s=>{const m={};for(const d of s.docs){const v=d.data();if(v&&typeof v==='object')m[d.id]=v}if(Wld.ok&&c==='museum')return;this[c]=m;if(Wld.ok&&c==='world')Wld.worldMix();this.on.world?.(c)},()=>{});
    this.db.collection('duo').onSnapshot(s=>{for(const d of s.docs){const v=cleanDuo(d.data()||{});if(d.id===this.uid){if(!duoReady&&!s.metadata?.fromCache)MY=v}else this.duo[d.id]=v}if(!s.metadata?.fromCache)duoReady=true;this.on.duo?.()},()=>{});
    this.db.collection('diary').onSnapshot(s=>{this.diary=s.docs.map(d=>d.data()).filter(x=>x&&typeof x.t==='string'&&num(x.d)&&typeof x.u==='string');this.on.diary?.()},()=>{});
    this.db.collection('gifts').where('to','==',this.uid).onSnapshot(s=>{this.gifts=s.docs.map(d=>({id:d.id,...d.data()})).filter(g=>I[g.item]&&num(g.n)>0);this.on.gifts?.()},()=>{})},
  // 문서마다 한 번에 하나씩, 마지막 상태만 저장
  put(path,data){if(this.readOnly&&this.db)return Promise.resolve(false);const p=this.pend[path]||(this.pend[path]={});p.next=data;if(p.run)return p.run;
    return p.run=(async()=>{let ok=true;while(p.next!==undefined){const d=p.next;p.next=undefined;try{d===null?await this.db.doc(path).delete():await this.db.doc(path).set(d);ok=true}catch(e){ok=false;if(e?.code==='unavailable'||e?.code==='resource_exhausted'){p.try=(p.try||0)+1;if(p.try<5){await new Promise(r=>setTimeout(r,900*p.try+Math.random()*600));if(p.next===undefined)p.next=d;continue}}if(e?.code==='invalid_argument')this.on.denied?.();break}}
      p.try=0;p.run=null;this.on.saved?.(ok);return ok})()},
  saveMe(d){LS.set('me_backup',d);if(this.db)return this.put('players/'+this.uid,d);LS.set('me',d);return Promise.resolve(true)},
  putDoc(c,id,v){if(v)this[c]={...this[c],[id]:v};else{const m={...this[c]};delete m[id];this[c]=m}this.on.world?.(c);if(this.db)return this.put(c+'/'+id,v);LS.set(c,this[c]);return Promise.resolve(true)},
  saveObj(o){this.objs.set(o.id,o);if(this.db){const{id,...d}=o;this.put('objects/'+id,d)}else LS.set('objs',[...this.objs.values()]);this.on.objs?.()},
  delObj(id){this.objs.delete(id);if(this.db)this.put('objects/'+id,null);else LS.set('objs',[...this.objs.values()]);this.on.objs?.()},
  take(id){const n=Date.now();this.mine[id]=n;for(const k in this.mine)if(n-this.mine[k]>4e5)delete this.mine[k];this.harvest[this.db?this.uid:'me']=this.mine;this.emit('pick',{id});if(this.ht)return;this.ht=setTimeout(()=>{this.ht=0;if(this.db)this.put('harvest/'+this.uid,{m:{...this.mine}});else LS.set('hv',this.mine)},1500)},
  taken(id,re){const n=Date.now();for(const u in this.harvest){const t=num(this.harvest[u]?.[id]);if(t&&n-t<re*1000&&t<n+60000)return true}return false},
  gift(to,item,n,from,msg){const id='g'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);return this.put('gifts/'+id,{to,item,n,from,msg,t:Date.now()})},
  bindRoom(){const r=this.room;r.onPeers(c=>{this.peers=c.peers;this.on.peers?.()},()=>{this.peers=[]});r.on('pick',m=>{if(!m.sameTab&&typeof m.data?.id==='string'){const k=(m.by||m.peer);(this.harvest[k]=this.harvest[k]||{});if(Object.isFrozen(this.harvest[k]))this.harvest[k]={...this.harvest[k]};this.harvest[k][m.data.id]=Date.now();this.on.harvest?.()}},()=>{});
    r.on('x',m=>{if(!m.sameTab)this.on.x?.(m.data||{},m.peer)},()=>{});r.on('hit',m=>{if(!m.sameTab)this.on.hit?.(m.data||{},m.peer)},()=>{});r.on('pop',m=>{if(!m.sameTab)this.on.pop?.(m.data||{})},()=>{});r.on('down',m=>{if(!m.sameTab)this.on.down?.(m.data||{})},()=>{})},
  emit(t,d){this.room?.emit(t,d).catch(()=>{})},pres(p){this.room?.presence(p).catch(()=>{})},
  others(){return this.peers.filter(p=>!p.sameTab&&p.kind==='viewer'&&p.presence?.n)},me(){return this.peers.find(p=>p.sameTab)?.peer||''},
  host(){const m=this.me();return!this.others().some(p=>p.peer<m&&p.presence.on)}};
const cleanName=v=>(typeof v==='string'?v:'').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g,'').trim().slice(0,8)||'이웃';
function cleanObj(id,d){if(!d||!(d.t==='house'||d.t==='crop'&&CROPS[d.k]||I[d.t]?.c==='furn'||I[d.t]?.small))return null;const o={id,t:d.t,x:clamp(num(d.x),-40,40),z:clamp(num(d.z),-34,34),r:(num(d.r)|0)&3,in:typeof d.in==='string'?d.in:''};
  if(d.t==='crop'){Object.assign(o,{k:d.k,rdy:num(d.rdy),w:num(d.w),big:d.big?1:0});return o}if(d.t!=='house'){o.c=((num(d.c)|0)%TINTN+TINTN)%TINTN;o.off=d.off?1:0;if(I[d.t].use==='share'){o.inv=Object.fromEntries(Object.entries(obj(d.inv)).filter(([k,v])=>num(v)>0).map(([k,v])=>[k,Math.floor(v)]));o.iv=obj(d.iv)}extraObj(o,d)}
  if(d.t==='house')Object.assign(o,{lv:clamp(num(d.lv)|0,0,3),roof:num(d.roof)|0,wall:num(d.wall)|0,fl:num(d.fl)|0,wp:num(d.wp)|0,name:cleanName(d.name),put:d.put&&typeof d.put==='object'?Object.fromEntries(Object.entries(d.put).filter(([k,v])=>I[k]&&num(v)>0)):{},pu:obj(d.pu)});if(d.t==='house')extraHouse(o,d);return o}
// 집 재료: 예전에 넣은 것(put) + 사람마다 넣은 것(pu, 단계별)
const gotOf=(o,k)=>num(o.put[k])+Object.values(o.pu||{}).reduce((s,m)=>s+Math.max(0,num(m?.[o.lv+k])),0);
const putIn=(o,k,n)=>{const m={...obj(o.pu?.[Net.uid])};m[o.lv+k]=num(m[o.lv+k])+n;return{...o,pu:{...o.pu,[Net.uid]:m}}};
// 우리 상자: 예전 내용(inv) + 사람마다 넣은 수(i_) - 꺼낸 수(o_)
const boxInv=o=>{const r={...o.inv};for(const m of Object.values(o.iv||{}))for(const q in obj(m)){const k=q.slice(2);r[k]=num(r[k])+(q[0]==='i'?1:-1)*Math.max(0,num(m[q]))}for(const k in r)if(!(r[k]>0)||!I[k])delete r[k];return r};
const boxMove=(o,k,n)=>{const m={...obj(o.iv?.[Net.uid])},q=(n>0?'i_':'o_')+k;m[q]=num(m[q])+Math.abs(n);return{...o,iv:{...o.iv,[Net.uid]:m}}};

// 내가 돌보는 집과 물건만(모두의 세상에서는 다른 이웃의 것을 뺍니다)
const myObjs=()=>{const L=[...Net.objs.values()];return Wld.ok?L.filter(o=>Wld.can(o)):L};
function extraObj(){}function extraHouse(){}
