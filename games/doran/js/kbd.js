// 게임 안 키보드(두벌식 한글, 영어, 기호)와 날짜 고르기. 휴대폰 키보드가 화면을 가리지 않습니다
const CHO=[...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'],JUNG=[...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'],JONG=['',...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const VMIX={'ㅗㅏ':'ㅘ','ㅗㅐ':'ㅙ','ㅗㅣ':'ㅚ','ㅜㅓ':'ㅝ','ㅜㅔ':'ㅞ','ㅜㅣ':'ㅟ','ㅡㅣ':'ㅢ'},TMIX={'ㄱㅅ':'ㄳ','ㄴㅈ':'ㄵ','ㄴㅎ':'ㄶ','ㄹㄱ':'ㄺ','ㄹㅁ':'ㄻ','ㄹㅂ':'ㄼ','ㄹㅅ':'ㄽ','ㄹㅌ':'ㄾ','ㄹㅍ':'ㄿ','ㄹㅎ':'ㅀ','ㅂㅅ':'ㅄ'};
const unmix=(M_,c)=>{for(const k in M_)if(M_[k]===c)return[...k];return null};
// 한 글자씩 조합하는 상자: a(이미 쓴 글자), L 첫소리, V 가운뎃소리, T 끝소리, b(커서 뒤 글자)
class Hangul{
  constructor(t='',at=t.length){this.a=t.slice(0,at);this.b=t.slice(at);this.L=this.V=this.T=''}
  cur(){const{L,V,T}=this;return L&&V?String.fromCharCode(0xAC00+(CHO.indexOf(L)*21+JUNG.indexOf(V))*28+JONG.indexOf(T)):L||V}
  fix(){this.a+=this.cur();this.L=this.V=this.T=''}
  get text(){return this.a+this.cur()+this.b}
  put(c){this.fix();this.a+=c}
  jamo(c){if(JUNG.includes(c)){
      if(this.T){const m=unmix(TMIX,this.T),n=m?m[1]:this.T;this.T=m?m[0]:'';this.fix();this.L=n;this.V=c}
      else if(this.V){const m=VMIX[this.V+c];if(m)this.V=m;else{this.fix();this.V=c}}else this.V=c;return}
    if(this.L&&this.V){const m=this.T?TMIX[this.T+c]:JONG.includes(c)?c:'';if(m){this.T=m;return}}
    if(this.L||this.V)this.fix();this.L=c}
  back(){if(this.T){const m=unmix(TMIX,this.T);this.T=m?m[0]:''}else if(this.V){const m=unmix(VMIX,this.V);this.V=m?m[0]:''}else if(this.L)this.L='';else this.a=[...this.a].slice(0,-1).join('')}
  move(i){const t=this.text;this.L=this.V=this.T='';this.a=t.slice(0,i);this.b=t.slice(i)}
}
const KROW={ko:['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ','ㅁㄴㅇㄹㅎㅗㅓㅏㅣ','ㅋㅌㅊㅍㅠㅜㅡ'],KO:['ㅃㅉㄸㄲㅆㅛㅕㅑㅒㅖ','ㅁㄴㅇㄹㅎㅗㅓㅏㅣ','ㅋㅌㅊㅍㅠㅜㅡ'],en:['qwertyuiop','asdfghjkl','zxcvbnm'],EN:['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'],sym:['1234567890','~!@#%^&*()','-_+=/:;"\''],SYM:['♥♡★☆♪♬☀☁☂✿','ㅋㅎㅠㅜㅇㅅㅡㅣㄷㅈ','^<>[]{}|·']};
const QUICK=['사랑해','보고 싶었어','이리 와!','어디야?','잠깐만','고마워','최고!','배 타러 가자','낚시하자','ㅋㅋㅋㅋ'];
const kbdOn=()=>matchMedia('(pointer:coarse)').matches&&(typeof D==='undefined'||D.opt.kb!==0);
const kbdField=t=>t&&(t.tagName==='TEXTAREA'||t.tagName==='INPUT'&&['text',''].includes(t.type));
const Kbd={t:null,h:null,m:'ko',up:0,
  // 글 쓰는 칸은 휴대폰 키보드가 뜨지 않도록 읽기 전용으로 두고, 게임 키보드로만 고칩니다
  mark(root=document){const on=kbdOn();for(const e of root.querySelectorAll('input,textarea'))if(kbdField(e)&&!e.closest('#typer'))e.readOnly=on},
  open(t){if(this.t===t)return;if(this.t)this.close(0);this.t=t;this.h=new Hangul(t.value);this.up=0;this.m='ko';t.blur();$('kbd').hidden=false;app.classList.add('kbon');this.draw();Snd.start();Snd.fx('open')},
  sync(){const t=this.t;if(!t)return;const mx=t.maxLength>0?t.maxLength:200;if(this.h.text.length>mx){this.h=this.old||new Hangul(t.value);UI.toast(`${mx}글자까지 쓸 수 있어요`)}this.old=Object.assign(new Hangul(),this.h);t.value=this.h.text;t.dispatchEvent(new Event('input',{bubbles:true}));this.view()},
  key(c){if(!this.t)return;this.old=Object.assign(new Hangul(),this.h);if(this.m==='ko'&&(CHO.includes(c)||JUNG.includes(c)))this.h.jamo(c);else this.h.put(c);Snd.fx('tap');if(this.up===1){this.up=0;this.keys()}this.sync()},
  back(){this.h.back();Snd.fx('tap');this.sync()},
  close(ok){const t=this.t;if(!t)return;this.h.fix();if(ok!==0||t.id!=='chatIn')t.value=this.h.text;this.t=null;$('kbd').hidden=true;app.classList.remove('kbon');clearInterval(this.rp);if(!t.isConnected)return;if(t.id==='chatIn'){if(ok)$('chat').requestSubmit();else{t.value='';$('chat').hidden=true}}else t.dispatchEvent(new Event('change',{bubbles:true}))},
  // 쓴 글 보기: 글자를 누르면 그 자리로 커서가 옮겨갑니다
  view(){const e=$('kbView'),t=this.h.text,at=(this.h.a+this.h.cur()).length;e.replaceChildren();[...t].reduce((i,c)=>{if(i===at)e.append(h('i'));const n=i+c.length;e.append(h('span',{textContent:c==='\n'?'↵\n':c,onclick:q=>{const r=q.currentTarget.getBoundingClientRect(),half=rot?(q.clientY-r.top)/r.height:(q.clientX-r.left)/r.width;this.h.move(half>.5?n:i);this.view();q.stopPropagation()}}));return n},0);if(at===t.length)e.append(h('i'));if(!t)e.append(h('em',{textContent:this.t.placeholder||'여기에 적어요'}));e.scrollTop=e.scrollHeight;e.scrollLeft=e.scrollWidth},
  keys(){const g=$('kbKeys'),m=this.m,R_=KROW[this.up?m.toUpperCase():m],K=(t,f,c='',l)=>h('button',{cls:'kk '+c,textContent:t,ariaLabel:l||t,onpointerdown:e=>{e.preventDefault();e.stopPropagation();f()}}),row=(...c)=>h('div',{},...c),L=s=>[...s].map(c=>K(c,()=>this.key(c)));
    const bk=h('button',{cls:'kk fn',ariaLabel:'지우기',html:st('<path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>'),onpointerdown:e=>{e.preventDefault();this.back();clearInterval(this.rp);const t0=Date.now();this.rp=setInterval(()=>{if(Date.now()-t0>420)this.back()},70)}});for(const n of['pointerup','pointercancel','pointerleave'])bk.addEventListener(n,()=>clearInterval(this.rp));
    const area=this.t.tagName==='TEXTAREA',chat=this.t.id==='chatIn';
    g.replaceChildren(row(L(R_[0])),row(L(R_[1])),row(K(m==='sym'?(this.up?'123':'♥★'):'⇧',()=>{this.up=this.up?0:m==='sym'?2:1;Snd.fx('tap');this.keys()},'fn'+(this.up?' on':''),'윗글자'),L(R_[2]),bk),
      row(K(m==='ko'?'영어':'한글',()=>{this.h.fix();this.m=m==='ko'?'en':'ko';this.up=0;Snd.fx('tap');this.keys()},'fn'),K(m==='sym'?'가나다':'123',()=>{this.h.fix();this.m=m==='sym'?'ko':'sym';this.up=0;Snd.fx('tap');this.keys()},'fn'),K(',',()=>this.key(',')),K('띄어쓰기',()=>this.key(' '),'sp'),K('.',()=>this.key('.')),K('?',()=>this.key('?')),K('!',()=>this.key('!')),area?K('줄바꿈',()=>this.key('\n'),'fn'):null,K(chat?'보내기':'다 썼어요',()=>setTimeout(()=>this.close(1),0),'ok')))},
  draw(){const chat=this.t.id==='chatIn';$('kbd').replaceChildren(h('div',{id:'kbTop'},h('div',{id:'kbView'}),h('button',{cls:'x',html:IC.x,ariaLabel:'닫기',onclick:()=>this.close(chat?0:1)})),chat?h('div',{id:'kbQ'},QUICK.map(q=>h('button',{textContent:q,onclick:()=>{this.h=new Hangul(q);this.close(1)}}))):'',h('div',{id:'kbKeys'}));this.keys();this.view()}
};
{const o=document.createElement.bind(document);new MutationObserver(L=>{for(const m of L)for(const n of m.addedNodes)if(n.nodeType===1&&n.id!=='kbd'){if(kbdField(n))n.readOnly=kbdOn();else if(n.querySelectorAll)Kbd.mark(n)}}).observe(document.body,{childList:true,subtree:true});Kbd.mark()}
document.addEventListener('focusin',e=>{if(kbdOn()&&kbdField(e.target)&&!e.target.closest('#typer')){e.stopImmediatePropagation();Kbd.open(e.target)}},true);
$('kbd').addEventListener('pointerdown',e=>e.stopPropagation());

// ---------- 날짜 고르기: 연대 → 해 → 달 → 날 ----------
function pickDate(title,val,o,done){const n=new Date(),mx=o.max||n.getFullYear(),mn=o.min||1930;let[y,m,d]=(/^(\d{4})-(\d\d)-(\d\d)$/.exec(val||'')||[0,0,0,0]).slice(1).map(Number),dec=y?Math.floor(y/10)*10:o.dec||1990;
  UI.panel('date',title,null,(t,b,foot,re)=>{const B=(t,on,f,dis)=>h('button',{cls:on?'on':'',textContent:t,disabled:!!dis,onclick:()=>{Snd.fx('tap');f();re()}}),D_=[];for(let q=Math.floor(mn/10)*10;q<=mx;q+=10)D_.push(q);const dim=y&&m?new Date(y,m,0).getDate():31;if(d>dim)d=dim;const fut=(Y,M_=1,D1=1)=>o.past&&new Date(Y,M_-1,D1)>n;
    b.append(h('div',{cls:'swr'},h('div',{cls:'sw'},D_.map(q=>B(`${q}년대`,q===dec,()=>dec=q)))),h('div',{cls:'dgrid y'},[...Array(10)].map((_,i)=>B(String(dec+i),y===dec+i,()=>y=dec+i,dec+i>mx||dec+i<mn))),h('p',{cls:'sub',textContent:'몇 월인가요?'}),h('div',{cls:'dgrid m'},[...Array(12)].map((_,i)=>B(`${i+1}월`,m===i+1,()=>m=i+1,y&&fut(y,i+1)))),h('p',{cls:'sub',textContent:'며칠인가요?'}),h('div',{cls:'dgrid d'},[...Array(dim)].map((_,i)=>B(String(i+1),d===i+1,()=>d=i+1,y&&m&&fut(y,m,i+1)))));
    {const s=b.querySelector('.swr'),on=s.querySelector('.on');if(on)requestAnimationFrame(()=>s.scrollLeft=on.offsetLeft-s.clientWidth/2)}foot([h('p',{textContent:y&&m&&d?`${y}년 ${m}월 ${d}일`:'해, 달, 날을 차례로 골라 주세요'}),h('button',{cls:'btn',textContent:'이날이에요',disabled:!(y&&m&&d)||fut(y,m,d),onclick:()=>done(`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`)})])})}
