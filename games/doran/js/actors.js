// 캐릭터: 생김새, 옷, 표정, 움직임
const SKIN=['#ffe6d4','#ffdcc0','#ffcfa8','#f2b98f','#e0a075','#c58560','#9c6444','#744831'];
const PAL=['#ff8f86','#ff6f7d','#ffb3c8','#ffcf5c','#ffa34d','#a7d96a','#57b98c','#6fd0d0','#6db5e6','#5a7fd0','#b196e0','#ffffff','#e9d3b4','#a9764c','#5a6480','#3b3a46'];
const HAIRC=['#4a3530','#7a4f34','#c07f45','#f0c869','#f29ab0','#7fa6dd','#8c7bd0','#f3ece4','#2c2730','#a8432f','#ef7f4d','#8fd0b4','#d8a6e8','#9aa3ad'],EYEC=['#5a3a2c','#2f2a35','#3f7f5c','#3f74c0','#8a5fc0','#c05a6a','#c98a2c','#6f7f8c'];
const TOPC=PAL; // 예전 저장과 이름만 맞춤
const HAIRN=['단발','바가지','양갈래','뽀글','긴머리','짧은머리','포니테일','똥머리','땋은머리','히메컷','삐죽머리','가르마','물결','버섯머리'];
const EYEN=['동글눈','반짝눈','속눈썹','졸린눈','웃는눈','콩눈'],MOUTHN=['방긋','고양이입','앙다문입','활짝','삐죽입','덧니'];
const TOPN=['티셔츠','원피스','멜빵','줄무늬','후드티','니트','세일러','조끼','꽃원피스','한복','우비','잠옷'],BOTN=['긴바지','반바지','치마','주름치마','레깅스'],SHOEN=['운동화','장화','구두','슬리퍼','맨발'];
const HATN=['없음','곰 귀','토끼 귀','밀짚모자','개구리','꽃핀','털모자','리본','고양이 귀','베레모','화관','왕관','마법사','캡모자','딸기모자','안전모'],FACEN=['없음','동그란 안경','선글라스','주근깨','반창고','별 스티커','콧수염'],BACKN=['없음','배낭','천사 날개','나비 날개','망토','거북 등딱지','곰인형','기타'];
const LSPEC={h:HAIRN.length,hc:HAIRC.length,s:SKIN.length,e:EYEN.length,ec:EYEC.length,m:MOUTHN.length,t:TOPN.length,tc:PAL.length,b:BOTN.length,bc:PAL.length,sh:SHOEN.length,shc:PAL.length,a:HATN.length,ac:PAL.length,g:FACEN.length,k:BACKN.length,kc:PAL.length};
// 라라의 옷 가게에서 사야 하는 것: 부위, 번호, 도토리
const LOCK={a:{4:260,10:320,11:900,12:640,14:380,15:300},k:{2:760,3:820,4:360,5:420,6:480,7:560},t:{8:300,9:520,10:260,11:240},g:{2:200,5:120,6:180}};
const cleanLook=l=>{l=l&&typeof l==='object'?l:{};const o={};for(const k in LSPEC){const d=k==='bc'?9:k==='shc'?13:k==='ac'?0:k==='kc'?0:0;const n=LSPEC[k];o[k]=((num(l[k],d)|0)%n+n)%n}if(typeof l.pt==='string'&&/^[\w-]{2,24}$/.test(l.pt))o.pt=l.pt;return o};

// ---------- 얼굴 그리기 ----------
const FC=512,FS=FC/.86;const FTEX={};
function faceTex(L,x,np){const key=[np||'',L.e,L.ec,L.m,L.g,L.s,x].join();if(FTEX[key])return FTEX[key];
  const t=canvasTex(FC,FC,g=>{const X=v=>FC/2+v*FS,Y=v=>FC/2-v*FS,ink='#3a2a2c',ec=np?'#4a3432':EYEC[L.ec],ey=np?.025:-.078,ex=np?.134:.152;g.lineCap=g.lineJoin='round';const pt=np&&SPEC[np].patch;if(pt)for(const s of[-1,1]){g.fillStyle=pt[0];g.beginPath();g.ellipse(X(s*pt[1]),Y(pt[2]),pt[3]*FS,pt[4]*FS,s*(pt[5]||0),0,TAU);g.fill()}
    // 볼터치
    const strong=['shy','love','kiss','happy'].includes(x);for(const s of[-1,1]){const q=g.createRadialGradient(X(s*.262),Y(ey-.098),6,X(s*.262),Y(ey-.098),50);q.addColorStop(0,`rgba(255,120,128,${strong?.85:.62})`);q.addColorStop(.55,`rgba(255,128,134,${strong?.5:.32})`);q.addColorStop(1,'rgba(255,128,134,0)');g.fillStyle=q;g.save();g.translate(0,Y(ey-.098)*.32);g.scale(1,.68);g.fillRect(0,0,FC,FC*1.5);g.restore();g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.ellipse(X(s*.262)-12,Y(ey-.09)-6,7,4.500,-.5,0,TAU);g.fill();
      if(x==='shy'||x==='kiss'){g.strokeStyle='rgba(240,90,95,.7)';g.lineWidth=5;for(const o of[-14,0,14]){g.beginPath();g.moveTo(X(s*.245)+o+4,Y(ey-.09));g.lineTo(X(s*.245)+o-4,Y(ey-.12));g.stroke()}}}
    const arc=(cx,cy,w,h,up)=>{g.beginPath();g.moveTo(cx-w,cy);g.quadraticCurveTo(cx,cy+(up?-h:h)*2,cx+w,cy);g.stroke()};
    const heart=(cx,cy,r)=>{g.beginPath();g.moveTo(cx,cy+r);g.bezierCurveTo(cx-r*1.7,cy-r*.1,cx-r*.9,cy-r*1.25,cx,cy-r*.45);g.bezierCurveTo(cx+r*.9,cy-r*1.25,cx+r*1.7,cy-r*.1,cx,cy+r);g.fill()};
    const open=(s,o={})=>{const cx=X(s*ex),cy=Y(ey),st=np?0:L.e,w=(st===5?21:st===1?47:np?41:43)*(o.k||1),hh=(st===5?28:st===1?63:st===3?50:np?57:60)*(o.k||1);
      g.save();if(st===3||o.lid){g.beginPath();g.rect(0,cy-hh+hh*(o.lid||.62)-1,FC,FC);g.clip()}g.beginPath();g.ellipse(cx,cy,w,hh,0,0,TAU);g.clip();
      if(st===5){g.fillStyle=ink;g.fillRect(0,0,FC,FC)}else{const q=g.createLinearGradient(0,cy-hh,0,cy+hh);q.addColorStop(0,'#241720');q.addColorStop(.42,new THREE.Color(ec).multiplyScalar(.72).getStyle());q.addColorStop(.72,ec);q.addColorStop(1,new THREE.Color(ec).lerp(new THREE.Color('#ffd2a0'),.55).getStyle());g.fillStyle=q;g.fillRect(0,0,FC,FC);
        g.fillStyle='rgba(25,16,22,.82)';g.beginPath();g.ellipse(cx,cy-hh*.08,w*.5,hh*.48,0,0,TAU);g.fill();g.fillStyle='rgba(255,244,224,.36)';g.beginPath();g.ellipse(cx,cy+hh*.66,w*.68,hh*.27,0,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.5)';for(const[a,b,z]of[[-.3,.6,.07],[.05,.74,.05],[.36,.56,.06]]){g.beginPath();g.arc(cx+w*a,cy+hh*b,w*z*1.4,0,TAU);g.fill()}}
      g.restore();g.fillStyle='#fff';g.beginPath();g.ellipse(cx+w*.28,cy-hh*.36+(st===3?14:0),w*.36,hh*.29,.3,0,TAU);g.fill();g.beginPath();g.arc(cx-w*.38,cy+hh*.3,w*.18,0,TAU);g.fill();if(st===1){g.beginPath();g.arc(cx+w*.42,cy+hh*.12,w*.1,0,TAU);g.fill()}
      g.strokeStyle=ink;g.lineWidth=st===5?0:9;if(st!==5){g.beginPath();const y0=st===3||o.lid?cy-hh+hh*(o.lid||.62)-2:cy-hh*.62;if(st===3||o.lid){g.moveTo(cx-w-3,y0+3);g.quadraticCurveTo(cx,y0-7,cx+w+3,y0+3)}else g.ellipse(cx,cy,w+1,hh+1,0,Math.PI*1.17,Math.PI*1.83);g.stroke();
        if(st===2){g.lineWidth=7;for(const[a,l]of[[-.55,19],[-.2,21]]){const A=-Math.PI/2+s*(1.1+a*.8);const px=cx+Math.cos(A)*w,py=cy+Math.sin(A)*hh;g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(A)*l,py+Math.sin(A)*l*.8-3);g.stroke()}}}};
    const eyes=f=>{f(-1);f(1)};const E=st=>{g.strokeStyle=ink;g.lineWidth=st||11};
    if(x==='blink'||x==='sleep')eyes(s=>{E();arc(X(s*ex),Y(ey-.012),34,9,false)});
    else if(x==='happy'||x==='eat'||(!np&&L.e===4&&(x==='n'||x==='talk')))eyes(s=>{E(12);arc(X(s*ex),Y(ey-.03),35,17,true)});
    else if(x==='laugh')eyes(s=>{E(12);const c=X(s*ex),y=Y(ey);g.beginPath();g.moveTo(c+s*27,y-23);g.lineTo(c-s*20,y);g.lineTo(c+s*27,y+23);g.stroke()});
    else if(x==='love')eyes(s=>{g.fillStyle='#ff4f74';heart(X(s*ex),Y(ey),42);g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.ellipse(X(s*ex)-14,Y(ey)-14,8,6,-.6,0,TAU);g.fill()});
    else if(x==='wink'||x==='kiss'){open(-1);E(12);arc(X(ex),Y(ey-.02),34,14,true)}
    else if(x==='angry')eyes(s=>open(s,{lid:.45}));else if(x==='sad'||x==='cry')eyes(s=>open(s,{k:1.03}));else if(x==='wow')eyes(s=>open(s,{k:1.14}));else eyes(s=>open(s));
    if(x==='cry')eyes(s=>{g.fillStyle='#8fd4ff';g.beginPath();g.moveTo(X(s*(ex+.03)),Y(ey-.075));g.quadraticCurveTo(X(s*(ex+.03))+15,Y(ey-.16),X(s*(ex+.03)),Y(ey-.165));g.quadraticCurveTo(X(s*(ex+.03))-15,Y(ey-.16),X(s*(ex+.03)),Y(ey-.075));g.fill()});
    // 눈썹
    if(!np||['angry','sad','cry','wow'].includes(x)){g.strokeStyle=np?'rgba(60,40,38,.8)':new THREE.Color(HAIRC[L.hc]||'#4a3530').multiplyScalar(.62).getStyle();g.globalAlpha=np?1:.82;g.lineWidth=9;eyes(s=>{const c=X(s*(ex-.004)),y=Y(ey+(x==='wow'?.158:.136)),k=x==='angry'?s*-13:x==='sad'||x==='cry'||x==='shy'?s*11:0;g.beginPath();g.moveTo(c-20,y-k*-1*(1)+0);g.quadraticCurveTo(c,y-7,c+20,y+k*1);g.stroke()});g.globalAlpha=1}
    // 입
    if(!np){const my=ey-.122,c=X(0),y=Y(my);g.strokeStyle='#8a3f3c';g.lineWidth=8;const mouth=(w,h,tooth)=>{g.beginPath();g.moveTo(c-w,y-4);g.quadraticCurveTo(c,y+2,c+w,y-4);g.quadraticCurveTo(c+w*.8,y+h,c,y+h);g.quadraticCurveTo(c-w*.8,y+h,c-w,y-4);g.fillStyle='#8f3140';g.fill();g.save();g.clip();g.fillStyle='#ff8f93';g.beginPath();g.ellipse(c,y+h,w*.62,h*.5,0,0,TAU);g.fill();if(tooth){g.fillStyle='#fff';g.fillRect(c-w,y-8,w*2,h*.24)}g.restore();g.lineWidth=6;g.stroke()};
      const mm={happy:1,laugh:2,love:1,talk:3,wow:4,sad:5,cry:6,angry:7,eat:8,kiss:9,sleep:10,shy:11}[x];
      if(mm===1)mouth(25,27);else if(mm===2)mouth(36,42,1);else if(mm===3)mouth(17,20);else if(mm===4||mm===10){g.fillStyle='#8f3140';g.beginPath();g.ellipse(c,y+8,mm===10?9:14,mm===10?9:19,0,0,TAU);g.fill()}else if(mm===5||mm===7)arc(c,y+9,17,7,true);else if(mm===6){g.beginPath();g.moveTo(c-24,y+10);g.bezierCurveTo(c-10,y-14,c-6,y+16,c+2,y+2);g.bezierCurveTo(c+8,y-10,c+16,y+8,c+24,y+8);g.stroke()}
      else if(mm===8){g.beginPath();g.moveTo(c-16,y+4);g.quadraticCurveTo(c-8,y-6,c,y+4);g.quadraticCurveTo(c+8,y+14,c+16,y+4);g.stroke()}else if(mm===9){g.fillStyle='#ff6f7d';heart(c,y+5,13)}else if(mm===11){g.beginPath();g.moveTo(c-14,y+3);g.quadraticCurveTo(c-7,y+10,c,y+3);g.quadraticCurveTo(c+7,y-4,c+14,y+3);g.stroke()}
      else[()=>arc(c,y-2,23,9),()=>{arc(c-13,y-2,13,7);arc(c+13,y-2,13,7)},()=>{g.beginPath();g.moveTo(c-13,y+3);g.lineTo(c+13,y+3);g.stroke()},()=>mouth(26,24),()=>arc(c,y+7,15,6,true),()=>{arc(c,y-2,23,9);g.fillStyle='#fff';g.beginPath();g.moveTo(c+7,y+5);g.lineTo(c+18,y+2);g.lineTo(c+13,y+15);g.fill()}][L.m]();
      if(L.g===3){g.fillStyle='rgba(170,95,60,.55)';for(const s of[-1,1])for(const[a,b]of[[.2,-.1],[.235,-.125],[.27,-.095],[.215,-.145]]){g.beginPath();g.arc(X(s*a),Y(ey+b),4.500,0,TAU);g.fill()}}
      if(L.g===4){g.save();g.translate(X(.235),Y(ey-.12));g.rotate(-.5);g.fillStyle='#ffd9a8';g.beginPath();g.roundRect(-34,-12,68,24,12);g.fill();g.fillStyle='#f3b981';g.fillRect(-11,-12,22,24);g.restore()}
      if(L.g===5){g.fillStyle='#ffd23f';for(const s of[-1,1]){g.save();g.translate(X(s*.25),Y(ey-.105));g.beginPath();for(let k=0;k<10;k++){const r=k%2?10:22,q=k/10*TAU-Math.PI/2;g.lineTo(Math.cos(q)*r,Math.sin(q)*r)}g.fill();g.restore()}}}});
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return FTEX[key]=t}

// ---------- 머리 모양 ----------
const HR=[.405,.385,.385],HY=.34; // 머리 반지름, 머리 중심 높이
const headGeo=()=>memo('head',()=>{const g=new THREE.SphereGeometry(1,40,30),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const low=smooth(.25,-.55,y),ch=smooth(.05,-.35,y)*smooth(-.98,-.45,y);x*=.372*(1+.07*ch);z*=.362*(1+.05*ch*(z>0?1:0));y*=y<0?.345:.365;p.setXYZ(i,x,y-low*.004,z)}g.computeVertexNormals();return g});
const faceGeo=()=>memo('face',()=>{const src=headGeo(),p=src.attributes.position,n=src.attributes.normal,ix=src.index,P=[],N=[],T_=[],I_=[],map={};for(let i=0;i<ix.count;i+=3){const a=[ix.getX(i),ix.getX(i+1),ix.getX(i+2)];if(a.some(k=>p.getZ(k)<.1))continue;for(const k of a){if(map[k]==null){map[k]=P.length/3;P.push(p.getX(k)*1.003,p.getY(k)*1.003,p.getZ(k)*1.004+.0015);N.push(n.getX(k),n.getY(k),n.getZ(k));T_.push(p.getX(k)/.86+.5,p.getY(k)/.86+.5)}I_.push(map[k])}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(T_,2));g.setAttribute('color',new THREE.Float32BufferAttribute(P.map(()=>1),3));g.setIndex(I_);return g});
const D2R=Math.PI/180;
// 머리카락 한 가닥: 방위각 az, 정수리에서 p0~p1도까지 머리를 타고 내려온 뒤 hang만큼 늘어짐
const HGL=new THREE.Color('#fff4e4');
function lock(b,az,p0,p1,w,c,o={}){const hang=o.hang||0,th=o.th??.05,K=o.k??1.03,fl=o.fl||0,az1=o.az1??az,wave=o.wave||0,N=13,M=8,c1=new THREE.Color(shade(c,.8*(o.dk||1))),c2=new THREE.Color(shade(c,1.2*(o.dk||1))),pts=[];
  const arc=(p1-p0)*D2R*.38,tot=arc+hang,at=u=>{const d=u*tot;let p,y=0;if(d<=arc){p=lerp(p0,p1,arc?d/arc:1)}else{p=p1;y=d-arc}const a=lerp(az,az1,u)*D2R,q=p*D2R,sn=Math.sin(q),e=K+fl*u*u;return new THREE.Vector3(Math.sin(a)*sn*HR[0]*e+(wave?Math.sin(u*12+az)*wave*u:0),Math.cos(q)*HR[1]*K-y,Math.cos(a)*sn*HR[2]*e)};
  for(let i=0;i<=N;i++)pts.push(at(i/N));const P=[],C=[],I_=[];
  for(let i=0;i<=N;i++){const u=i/N,t=new THREE.Vector3().subVectors(pts[Math.min(N,i+1)],pts[Math.max(0,i-1)]).normalize(),O=new THREE.Vector3(pts[i].x,pts[i].y*.5,pts[i].z).normalize(),S=new THREE.Vector3().crossVectors(t,O).normalize();O.crossVectors(S,t);
    const pr=u<.55?lerp(o.root??.7,1,Math.sin(u/.55*Math.PI/2)):Math.pow(Math.max(0,1-((u-.55)/.45)**(o.sharp||2.2)),.62)*(1-(o.tip||0))+(o.tip||0);
    /* 가닥이 시작되는 끝을 막아 정수리가 비어 보이지 않게 */const t0=i?1:0,dn=i?0:th*.9;for(let j=0;j<M;j++){const a=j/M*TAU,cs=Math.cos(a),sn=Math.sin(a);P.push(pts[i].x+S.x*cs*w*pr*t0+O.x*(sn*th*pr*t0-dn),pts[i].y+S.y*cs*w*pr*t0+O.y*(sn*th*pr*t0-dn),pts[i].z+S.z*cs*w*pr*t0+O.z*(sn*th*pr*t0-dn));const k=u<.35?lerp(.75,1,u/.35):lerp(1,.15,(u-.35)/.65);const m=c1.clone().lerp(c2,clamp(k*(sn>0?1:.4),0,1)),pa=p0+(p1-p0)*Math.min(1,u*tot/Math.max(arc,.01)),gl=Math.exp(-(((pa-38)/7.5)**2))*(sn>.2?1:0)*(hang&&u*tot>arc?0:1);if(gl>.02)m.lerp(HGL,gl*.24);C.push(m.r,m.g,m.b);if(i<N){const A=i*M+j,B=i*M+(j+1)%M;I_.push(A,A+M,B,B,A+M,B+M)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I_);g.computeVertexNormals();b.add(g,'#fff',0,HY+(o.y||0),0)}
const capHair=(b,c,back=1)=>{b.add(memo('hcap',()=>{const g=new THREE.SphereGeometry(1,28,18,0,TAU,0,Math.PI*.52);return g}),shade(c,.92),0,HY,-.012,{sx:HR[0]*1.0,sy:HR[1]*1.02,sz:HR[2]*1.0,rx:-.42,top:shade(c,1.12)});b.add(sph(1,20,12),shade(c,1.08),0,HY+.13,-.03,{sx:.33,sy:.265,sz:.31});if(back)b.add(sph(1,20,14),shade(c,.84),0,HY-.03,-.05,{sx:.385,sy:.34,sz:.355,top:c})};
const bangs=(b,c,A)=>A.forEach(([az,az1,p1,w,dk],i)=>lock(b,az,8,p1,w,c,{az1,dk:dk||(i%2?.95:1.04),th:.045,k:1.035,root:.5}));
const sides=(b,c,p1,hang,o={})=>{for(const s of[-1,1])for(const a of[78,100])lock(b,s*a*.8,14,p1,.085,c,{az1:s*a,hang:hang*(a>90?1:.85),...o})};
const backs=(b,c,p1,hang,o={})=>{o={sharp:3.2,...o};[-155,-130,130,155,180].forEach((a,i)=>lock(b,a,14,p1,.125,c,{hang:hang*(1-(i%2)*.07),dk:i%2?.94:1.02,...o}))};
const BANG={full:[[-10,-62,64,.085],[8,58,64,.085],[-6,-36,62,.088],[6,33,62,.088],[0,-11,60,.085],[0,13,61,.08]],side:[[40,-58,66,.1],[36,-32,61,.1],[34,-6,58,.095],[36,20,57,.09],[42,46,62,.085],[48,64,70,.07]],mid:[[4,-34,58,.09],[6,-58,72,.09],[-4,34,58,.09],[-6,58,72,.09]],cut:[[-8,-66,63,.09],[-6,-42,63,.09],[-3,-17,63,.09],[3,10,63,.09],[6,35,63,.09],[8,60,63,.09]]};
const HAIR=[
  (b,c,D)=>{backs(b,c,96,.13);sides(b,c,92,.13);bangs(b,c,BANG.full)},
  (b,c,D)=>{backs(b,c,104,.02);sides(b,c,88,.03);bangs(b,c,BANG.cut)},
  (b,c,D,col)=>{backs(b,c,108,.0);sides(b,c,84,.0);bangs(b,c,BANG.full);for(const s of[-1,1])D([s*.36,HY+.06,-.1],q=>{q.add(tor(.05,.026,12),col,0,0,0,{ry:Math.PI/2,rz:s*.3});tail(q,c,s*.11,-.3,.105,s*.5)},{k:70,s})},
  (b,c,D)=>{const r=rng(3);for(let i=0;i<46;i++){const a=i*2.39996,y=1-i/46*1.45,q=Math.sqrt(Math.max(0,1-y*y)),z=Math.cos(a)*q;if(z>.42&&y<.5||z>.1&&y<-.05)continue;b.add(sph(.098+r()*.03,9,7),shade(c,.88+r()*.16),Math.sin(a)*q*.385,HY+y*.36,z*.365-.02,{top:shade(c,1.18)})}bangs(b,c,[[0,-40,50,.08],[0,-12,48,.08],[0,16,49,.08],[0,42,52,.08]])},
  (b,c,D)=>{D([0,HY,-.05],q=>{const m={add:(g,cc,x,y,z,o)=>q.add(g,cc,x,y-HY,z+.05,o)};backs(m,c,94,.42,{fl:.1})},{k:55,a:.5});sides(b,c,90,.25,{fl:.04});bangs(b,c,BANG.side)},
  (b,c,D)=>{backs(b,c,100,-.0);sides(b,c,70,.0);bangs(b,c,[[50,-52,58,.1],[46,-28,54,.1],[44,-2,53,.1],[46,26,54,.09],[52,50,60,.08]]);lock(b,150,2,24,.05,c,{k:1.12,fl:.3})},
  (b,c,D,col)=>{backs(b,c,96,.0);sides(b,c,82,.1,{sharp:1.6});bangs(b,c,BANG.side);D([0,HY+.24,-.33],q=>{q.add(tor(.06,.03,14),col,0,0,0,{rx:1.1});tail(q,c,0,-.46,.13,0,-.2)},{k:48,a:1.2})},
  (b,c,D,col)=>{backs(b,c,96,.0);sides(b,c,80,.07,{sharp:1.6});bangs(b,c,BANG.full);b.add(sph(.155,16,12),shade(c,.9),0,HY+.44,-.07,{sy:.88,top:shade(c,1.2)});for(let i=0;i<4;i++)b.add(tor(.09+i*.012,.018,14,4),shade(c,.82),0,HY+.40+i*.032,-.07,{rx:Math.PI/2+.2*i,rz:i*1.7});b.add(tor(.115,.026,16),col,0,HY+.35,-.065,{rx:Math.PI/2-.12})},
  (b,c,D,col)=>{backs(b,c,104,.0);sides(b,c,84,.02);bangs(b,c,BANG.mid);for(const s of[-1,1])D([s*.33,HY-.17,.0],q=>{for(let i=0;i<5;i++)q.add(sph(.068-i*.005,10,8),shade(c,i%2?.9:1.05),s*.02+s*i*.006,-i*.075,.02,{sy:.82,sx:1.1,top:shade(c,1.2)});q.add(tor(.034,.018,10),col,s*.045,-.36,.02,{rx:Math.PI/2});q.add(cone(.05,.1,8),c,s*.048,-.42,.02,{rx:Math.PI})},{k:60,s})},
  (b,c,D)=>{D([0,HY,-.05],q=>{const m={add:(g,cc,x,y,z,o)=>q.add(g,cc,x,y-HY,z+.05,o)};backs(m,c,94,.46,{tip:.75,sharp:6})},{k:60,a:.35});for(const s of[-1,1]){lock(b,s*62,12,86,.075,c,{az1:s*74,hang:.12,tip:.8,sharp:6});lock(b,s*85,14,92,.09,c,{hang:.34,tip:.75,sharp:6})}bangs(b,c,BANG.cut.map(a=>[...a]))},
  (b,c,D)=>{backs(b,c,96,.02);sides(b,c,72,.0);for(const[a,p,k]of[[0,30,1.2],[60,34,1.16],[-60,34,1.16],[120,38,1.18],[-120,38,1.18],[180,34,1.2],[150,62,1.15],[-150,62,1.15],[95,58,1.12],[-95,58,1.12]])lock(b,a,4,p,.1,c,{fl:.42,k:1.04,sharp:1.4});bangs(b,c,[[20,-50,56,.09],[14,-20,52,.09],[-10,14,54,.09],[-16,46,57,.09]])},
  (b,c,D)=>{backs(b,c,98,.05);sides(b,c,90,.06);bangs(b,c,BANG.mid)},
  (b,c,D)=>{D([0,HY,-.05],q=>{const m={add:(g,cc,x,y,z,o)=>q.add(g,cc,x,y-HY,z+.05,o)};backs(m,c,94,.4,{wave:.035,fl:.2,tip:.3})},{k:50,a:.5});sides(b,c,90,.3,{wave:.03,fl:.1,tip:.3});bangs(b,c,BANG.side)},
  (b,c,D)=>{b.add(memo('mshr',()=>new THREE.SphereGeometry(1,30,16,0,TAU,0,Math.PI*.56)),shade(c,.86),0,HY-.0,-.02,{sx:.47,sy:.44,sz:.44,rx:-.26,top:shade(c,1.2)});b.add(tor(.44,.035,30),shade(c,.95),0,HY+.03,-.03,{rx:Math.PI/2-.26,sy:.95});backs(b,c,100,.0)}];
function tail(q,c,dx,dy,w,sw=0,dz=0){const N=12,M_=12,P=[],C=[],I_=[],c1=new THREE.Color(shade(c,.84)),c2=new THREE.Color(shade(c,1.18));for(let i=0;i<=N;i++){const u=i/N,r=w*(u<.4?lerp(.35,1,Math.sin(u/.4*Math.PI/2)):Math.sqrt(Math.max(0,1-((u-.4)/.6)**2.3))),x=dx*Math.sin(u*Math.PI*.6)+sw*.05*u,y=dy*u,z=dz*Math.sin(u*Math.PI*.7);for(let j=0;j<M_;j++){const a=j/M_*TAU,k=1+.07*Math.cos(a*4);P.push(x+Math.cos(a)*r*.86*k,y,z+Math.sin(a)*r*.86*k);const m=c1.clone().lerp(c2,clamp(.5+.35*Math.cos(a*4)*.6-(u-.4)*.5,0,1));C.push(m.r,m.g,m.b);if(i<N){const A=i*M_+j,B=i*M_+(j+1)%M_;I_.push(A,B,A+M_,B,B+M_,A+M_)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I_);g.computeVertexNormals();q.add(g,'#fff')}

// ---------- 모자, 얼굴 장식, 등 장식 ----------
const lobe=(b,c,x,y,z,o={})=>b.add(sph(1,14,10),c,x,y,z,{s:.12,...o});
const HATS=[null,
  (b,c,D)=>{for(const s of[-1,1])D([s*.25,HY+.31,-.02],q=>{lobe(q,'#a9764c',0,.06,0,{sz:.55,top:'#c4915f'});lobe(q,'#ffd9b8',0,.055,.045,{s:.072,sz:.45})},{k:160,s})},
  (b,c,D)=>{for(const s of[-1,1])D([s*.14,HY+.36,-.04],q=>{q.add(cap(.078,.3,12),'#f4eef2',0,.2,0,{sz:.55,top:'#fff'});q.add(cap(.045,.22,10),'#ffb9c6',0,.2,.036,{sz:.35})},{k:70,s,a:1.4});},
  (b,c)=>{b.add(lathe('straw',[[.7,0],[.68,.03],[.5,.05],[.45,.08],[.43,.2],[.33,.32],[0,.36]],30),'#e2bd62',0,HY+.12,-.045,{rx:-.13,top:'#ffe9ae'});b.add(cyl(.447,.455,.08,30),c,0,HY+.225,-.058,{rx:-.13});b.add(sph(.05,10,8),YL,.24,HY+.21,.385);for(let i=0;i<5;i++)b.add(sph(.04,8,6),PK,.24+Math.cos(i/5*TAU)*.055,HY+.21+Math.sin(i/5*TAU)*.055,.36,{sz:.5})},
  (b,c,D)=>{b.add(memo('hood',()=>new THREE.SphereGeometry(1,28,18,0,TAU,0,Math.PI*.6)),'#5fb457',0,HY+.01,-.035,{sx:.49,sy:.475,sz:.475,rx:-.42,top:'#a6e487'});for(const s of[-1,1])D([s*.2,HY+.38,.06],q=>{lobe(q,'#8ed672',0,.04,0,{s:.115,top:'#b8ee96'});lobe(q,'#fff',0,.055,.06,{s:.078});lobe(q,'#2f2a35',0,.06,.115,{s:.04})},{k:200,s});for(const s of[-1,1])lobe(b,'#ff9d96',s*.31,HY+.16,.22,{s:.045,sy:.6,sz:.5})},
  (b,c)=>{for(let i=0;i<5;i++){const a=i/5*TAU;b.add(sph(.062,10,8),c,.27+Math.cos(a)*.066,HY+.225+Math.sin(a)*.066,.265,{sz:.5,ry:.7,top:shade(c,1.25)})}b.add(sph(.042,9,7),YL,.285,HY+.225,.295)},
  (b,c,D)=>{b.add(memo('beanie',()=>new THREE.SphereGeometry(1,30,16,0,TAU,0,Math.PI*.5)),shade(c,.88),0,HY+.1,-.03,{sx:.435,sy:.4,sz:.425,rx:-.16,top:shade(c,1.12)});b.add(tor(.415,.065,30),'#fff',0,HY+.11,-.03,{rx:Math.PI/2-.16,sy:.97});D([0,HY+.49,-.09],q=>{for(let i=0;i<9;i++)q.add(sph(.065,8,6),'#fff',Math.cos(i*2.4)*.05,.05+Math.sin(i*1.7)*.045,Math.sin(i*2.4)*.05)},{k:150})},
  (b,c,D)=>{D([0,HY+.37,.02],q=>{for(const s of[-1,1]){q.add(cone(.14,.22,14),c,s*.12,.03,0,{rz:s*Math.PI/2,sz:.5,top:shade(c,1.15)});q.add(sph(.115,12,9),c,s*.2,.03,0,{sx:.55,sz:.55})}q.add(sph(.062,12,9),shade(c,1.15),0,.03,.01)},{k:170})},
  (b,c,D,L)=>{const h=HAIRC[L.hc];for(const s of[-1,1])D([s*.24,HY+.29,-.0],q=>{q.add(cone(.13,.21,12),h,0,.09,0,{rz:-s*.22,sz:.6,top:shade(h,1.15)});q.add(cone(.08,.14,10),'#ffb9c6',0,.08,.035,{rz:-s*.22,sz:.4})},{k:190,s})},
  (b,c)=>{b.add(sph(1,26,14),shade(c,.9),.04,HY+.31,-.05,{sx:.45,sy:.13,sz:.42,rz:-.16,rx:-.1,top:shade(c,1.12)});b.add(tor(.33,.04,26),shade(c,.8),0,HY+.255,-.03,{rx:Math.PI/2-.12});b.add(cyl(.016,.02,.08,8),shade(c,.8),.065,HY+.45,-.06,{rz:-.2})},
  (b,c)=>{const r=rng(5);for(let i=0;i<17;i++){const a=i/17*TAU,x=Math.sin(a)*.41,z=Math.cos(a)*.4-.02,y=HY+.225+Math.cos(a)*.03;b.add(sph(.05,8,6),'#6dbb5e',x,y,z,{sy:.7});if(i%2===0){const k=[PK,'#fff',YL,c][(i/2)%4];for(let j=0;j<5;j++)b.add(sph(.034,8,6),k,x+Math.cos(j/5*TAU)*.042*Math.cos(a),y+.03+Math.sin(j/5*TAU)*.042,z-Math.cos(j/5*TAU)*.042*Math.sin(a));b.add(sph(.026,7,5),'#fff0a0',x*1.08,y+.035,z*1.08)}}},
  (b,c)=>{b.add(cyl(.27,.25,.12,26),'#ffc93c',0,HY+.36,-.02,{});b.add(cyl(.24,.24,.08,22),c,0,HY+.4,-.02);for(let i=0;i<7;i++){const a=i/7*TAU;b.add(cone(.09,.17,10),'#ffd65a',Math.sin(a)*.235,HY+.48,Math.cos(a)*.235-.02);b.add(sph(.036,9,7),'#fff6d0',Math.sin(a)*.235,HY+.575,Math.cos(a)*.235-.02)}b.add(sph(.045,10,8),RD,0,HY+.37,.24)},
  (b,c,D)=>{b.add(cyl(.62,.64,.04,30),shade(c,.85),0,HY+.17,-.05,{rx:-.14});b.add(cyl(.385,.4,.08,28),YL,0,HY+.225,-.06,{rx:-.14});D([0,HY+.24,-.07],q=>{q.add(lathe('wiz',[[.39,0],[.31,.16],[.2,.34],[.1,.5],[.0,.62]],24),shade(c,.9),0,0,0,{rx:-.16,top:shade(c,1.15)});for(const[x,y]of[[.1,.16],[-.14,.28],[.05,.42]])q.add(sph(.03,7,5),'#ffe27a',x,y,.27-y*.42,{glow:.8})},{k:120,a:.6})},
  (b,c)=>{b.add(memo('capm',()=>new THREE.SphereGeometry(1,28,14,0,TAU,0,Math.PI*.48)),shade(c,.9),0,HY+.09,-.03,{sx:.43,sy:.385,sz:.42,rx:-.12,top:shade(c,1.1)});b.add(sph(1,20,8),shade(c,.85),0,HY+.15,.42,{sx:.26,sy:.022,sz:.2,rx:.2});b.add(sph(.03,8,6),'#fff',0,HY+.47,-.07);b.add(cyl(.09,.09,.03,18),'#fff',0,HY+.28,.33,{rx:Math.PI/2-.75});b.add(heartGeo(),'#ff6f7d',0,HY+.285,.345,{s:.09,rx:-.7})},
  (b,c)=>{b.add(memo('capm',()=>new THREE.SphereGeometry(1,28,14,0,TAU,0,Math.PI*.48)),'#ec4a5c',0,HY+.06,-.03,{sx:.44,sy:.45,sz:.43,rx:-.2,top:'#ff7f88'});for(let i=0;i<20;i++){const a=i*2.4,y=.15+i/20*.72,q=Math.sqrt(1-y*y);b.add(sph(.017,6,5),'#ffe9a0',Math.sin(a)*q*.44,HY+.06+y*.45,Math.cos(a)*q*.43-.03-y*.08,{sy:1.5})}for(let i=0;i<6;i++){const a=i/6*TAU;b.add(sph(.08,9,6),'#5fae4c',Math.sin(a)*.1,HY+.49,Math.cos(a)*.1-.12,{sx:Math.abs(Math.sin(a))+.5,sz:Math.abs(Math.cos(a))+.5,sy:.3})}b.add(cyl(.02,.025,.1,8),'#4d9e4a',0,HY+.55,-.12,{rz:.2})},
  (b,c)=>{b.add(memo('capm',()=>new THREE.SphereGeometry(1,28,14,0,TAU,0,Math.PI*.48)),'#ffc531',0,HY+.09,-.03,{sx:.445,sy:.4,sz:.435,rx:-.1,top:'#ffe07a'});b.add(tor(.44,.028,30),'#ffb81f',0,HY+.09,-.03,{rx:Math.PI/2-.1});b.add(box(.09,.04,.72,.02),'#fff3c4',0,HY+.46,-.07,{});b.add(sph(1,18,8),'#ffb81f',0,HY+.13,.4,{sx:.3,sy:.02,sz:.12,rx:.15});b.add(cyl(.065,.065,.03,16),'#5fb8a8',0,HY+.29,.35,{rx:Math.PI/2-.55})}];
const FACES=[null,b=>{for(const s of[-1,1])b.add(tor(.108,.0125,24),'#5a4030',s*.142,HY-.05,.362,{ry:s*.34});b.add(cyl(.01,.01,.09,6),'#5a4030',0,HY-.03,.385,{rz:Math.PI/2})},b=>{for(const s of[-1,1])b.add(sph(1,16,10),'#34303c',s*.15,HY-.04,.345,{sx:.115,sy:.09,sz:.035,ry:s*.36,top:'#6b6680'});b.add(cyl(.012,.012,.1,6),'#34303c',0,HY-.02,.385,{rz:Math.PI/2})},null,null,null,b=>{for(const s of[-1,1])b.add(sph(1,12,8),'#5a4030',s*.065,HY-.15,.36,{sx:.075,sy:.03,sz:.025,rz:-s*.28})}];
const BACKS=[null,
  (b,c)=>{b.add(box(.34,.34,.17,.09),shade(c,.92),0,.42,-.25,{top:shade(c,1.12)});b.add(box(.36,.14,.19,.07),shade(c,.8),0,.55,-.25,{top:c});b.add(box(.2,.13,.05,.04),shade(c,1.2),0,.36,-.34);b.add(sph(.025,8,6),YL,0,.5,-.35);for(const s of[-1,1])b.add(tor(.13,.022,12,2.6),shade(c,.75),s*.12,.45,-.09,{ry:Math.PI/2,rz:-1.3})},
  (b,c,D)=>{for(const s of[-1,1])D([s*.07,.48,-.18],q=>{for(let i=0;i<5;i++)q.add(sph(1,11,7),i%2?'#f1f4ff':'#fff',s*(.09+i*.055),.1-i*.055,-.03,{sx:.05,sy:.17-i*.018,sz:.028,rz:-s*(.55+i*.16)})},{k:60,s,flap:.35})},
  (b,c,D)=>{for(const s of[-1,1])D([s*.05,.46,-.18],q=>{q.add(sph(1,16,10),c,s*.17,.12,-.02,{sx:.17,sy:.19,sz:.015,rz:-s*.4,top:shade(c,1.3),glow:.25});q.add(sph(1,14,9),shade(c,1.15),s*.13,-.1,-.02,{sx:.115,sy:.13,sz:.015,rz:s*.3,glow:.25});q.add(sph(.045,8,6),'#fff',s*.22,.18,-.0,{sz:.4,glow:.3});q.add(sph(.03,8,6),'#fff',s*.15,-.13,-.0,{sz:.4,glow:.3})},{k:80,s,flap:.6})},
  (b,c,D)=>{b.add(tor(.17,.045,18),shade(c,.9),0,.565,-.0,{rx:Math.PI/2});D([0,.56,-.13],q=>{for(let i=0;i<7;i++)q.add(cap(.055,.36,8),shade(c,i%2?.9:1.04),(i-3)*.062,-.22,-.03-Math.cos((i-3)/3*1.3)*.04,{rz:(i-3)*.055,rx:.13,sz:.6})},{k:40,a:1.5})},
  (b,c)=>{b.add(sph(1,20,14),'#5a9e58',0,.41,-.2,{sx:.27,sy:.27,sz:.17,top:'#8fce7a'});b.add(tor(.235,.04,24),'#f2dfae',0,.41,-.16);for(const[x,y]of[[0,0],[.13,.08],[-.13,.08],[0,.15],[.1,-.11],[-.1,-.11]])b.add(cyl(.06,.055,.04,6),'#b9e29a',x,.41+y,-.36+Math.hypot(x,y)*.35,{rx:Math.PI/2+y*1.6,rz:0})},
  (b,c)=>{M.bear({add:(g,cc,x,y,z,p={})=>b.add(g,cc,x*.5,.33+y*.5,-.26-z*.35,{...p,s:(p.s??1)*.5,ry:(p.ry||0)})})},
  (b,c)=>{b.add(sph(1,16,12),'#c98a4a',-.09,.3,-.25,{sx:.17,sy:.18,sz:.07,rz:-.5,top:'#e8b06a'});b.add(sph(1,14,10),'#c98a4a',.0,.43,-.25,{sx:.13,sy:.13,sz:.065,top:'#e8b06a'});b.add(cyl(.045,.045,.02,14),'#5a3a28',-.05,.36,-.32,{rx:Math.PI/2});b.add(box(.05,.42,.04,.015),'#8a5a35',.17,.66,-.25,{rz:-.6});b.add(box(.09,.12,.045,.02),'#6a4228',.3,.85,-.25,{rz:-.6})}];

// ---------- 몸과 옷 ----------
const TORSO={shirt:[[0,.2],[.17,.205],[.205,.24],[.2,.32],[.178,.44],[.15,.55],[.1,.6],[0,.615]],dress:[[0,.17],[.29,.165],[.31,.19],[.265,.3],[.2,.42],[.152,.55],[.1,.6],[0,.615]],coat:[[0,.16],[.255,.16],[.265,.19],[.235,.32],[.195,.46],[.16,.56],[.1,.605],[0,.615]],han:[[0,.13],[.31,.13],[.345,.17],[.33,.27],[.26,.39],[.19,.47],[.14,.52],[0,.53]],skirt:[[0,.19],[.28,.185],[.29,.21],[.235,.29],[.19,.345],[0,.35]]};
const LEGY=.217,BODY0=-.022;
function makeChar(look,sp){
  const g=new THREE.Group(),A=MAT.actor,P={dang:[]},NP=SPEC[sp],L=cleanLook(look);g.rotation.order='YXZ';/* 눕는 방향이 가구 방향을 따라가도록 */const mk=(f,x,y,z,par=g)=>{const b=new Build();f(b);if(!b.P.length)return null;const m=b.mesh(A);m.receiveShadow=false;m.position.set(x,y,z);par.add(m);return m};
  const body=P.body=new THREE.Group();g.add(body);const head=P.head=new THREE.Group();head.position.set(0,.562,0);head.scale.setScalar(1.085);
  const skin=NP?NP.fur:SKIN[L.s],tc=NP?NP.top:PAL[L.tc],bc=PAL[L.bc],shc=PAL[L.shc],ac=PAL[L.ac],kc=PAL[L.kc],hc=HAIRC[L.hc],dk=shade(tc,.86),lt=shade(tc,1.08),PT=!NP&&L.pt&&ptTex(L.pt)?L.pt:'',T_=NP?0:PT?(L.t===1||L.t===8?1:0):L.t;
  const dangle=par=>(p,f,o={})=>{const q=new THREE.Group();q.position.set(...p);par.add(q);mk(f,0,0,0,q);P.dang.push({g:q,k:o.k||80,s:o.s||0,a:o.a||1,flap:o.flap||0,x:0,z:0,vx:0,vz:0})};
  const dressy=!NP&&(T_===1||T_===8||T_===9),skirt=!NP&&!dressy&&(L.b===2||L.b===3),coat=T_===10;if(PT){const q=ptWear(dressy?'dress':'shirt',PT);if(q)body.add(q)}
  mk(b=>{const T=(k,c,o)=>b.add(lathe(k,TORSO[k]),c,0,0,0,o);
    if(NP){T('shirt',dk,{top:lt});b.add(sph(1,16,10),shade(tc,.8),0,.24,0,{sx:.2,sy:.07,sz:.2});NP.body?.(b,tc)}
    else{
      if(T_===9){T('han',dk,{top:tc});b.add(lathe('jeogori',[[0,.42],[.2,.42],[.195,.47],[.158,.56],[.1,.605],[0,.615]]),'#fff8ea',0,0,0);for(const s of[-1,1])b.add(box(.045,.2,.03,.012),tc,s*.045,.52,.155,{rz:s*.42,rx:-.2});b.add(box(.045,.22,.02,.01),RD,.055,.37,.215,{rz:.12,rx:-.35});b.add(sph(.035,8,6),RD,.03,.47,.19,{sx:1.3,sz:.6})}
      else if(dressy){T('dress',dk,{top:lt});if(T_===1){b.add(tor(.3,.026,26),'#fff',0,.185,0,{rx:Math.PI/2});for(const y of[.38,.46])b.add(sph(.02,8,6),'#fff',0,y,.208-(y-.38)*.3);b.add(tor(.115,.032,18),'#fff',0,.575,0,{rx:Math.PI/2})}else{const r=rng(4);for(let i=0;i<22;i++){const y=.2+r()*.28,a=r()*TAU,R=lerp(.305,.18,(y-.19)/.3);const cc=['#fff',YL,'#ffd3dc'][i%3];for(let j=0;j<4;j++)b.add(sph(.015,6,5),cc,Math.sin(a)*R+Math.cos(a)*Math.cos(j*1.57)*.018,y+Math.sin(j*1.57)*.018,Math.cos(a)*R-Math.sin(a)*Math.cos(j*1.57)*.018)}b.add(cyl(.183,.19,.04,20),'#fff',0,.445,0);b.add(heartGeo(),'#fff',0,.45,.19,{s:.07})}}
      else if(coat){T('coat','#ffd23f',{top:'#ffe784'});for(const y of[.25,.35,.45])b.add(sph(.02,8,6),'#fff',0,y,.258-(y-.2)*.28);for(const s of[-1,1])b.add(box(.09,.08,.03,.015),'#ffc21f',s*.13,.27,.205,{ry:s*.5})}
      else{T('shirt',dk,{top:lt});const R=y=>lerp(.207,.152,(y-.24)/.31);
        if(T_===2){b.add(lathe('bib',[[0,.2],[.18,.2],[.214,.24],[.209,.34],[.198,.365],[0,.365]]),shade(bc,.9),0,0,0,{top:bc});b.add(box(.2,.13,.03,.02),bc,0,.42,.178,{rx:-.16});for(const s of[-1,1]){b.add(box(.04,.23,.025,.01),bc,s*.085,.5,.155,{rx:-.28});b.add(box(.04,.26,.025,.01),bc,s*.085,.48,-.165,{rx:.25});b.add(sph(.02,8,6),YL,s*.085,.45,.2)}}
        if(T_===3)for(const y of[.29,.37,.45,.52])b.add(cyl(R(y+.02)+.005,R(y-.02)+.006,.036,24),'#fff',0,y,0);
        if(T_===4){b.add(tor(.15,.055,20),dk,0,.565,-.035,{rx:Math.PI/2+.25,top:lt});b.add(box(.2,.09,.04,.03),dk,0,.31,.185,{rx:-.1});for(const s of[-1,1])b.add(cyl(.009,.009,.1,6),'#fff',s*.05,.49,.18,{rx:-.2})}
        if(T_===5){b.add(tor(.105,.04,18),lt,0,.575,0,{rx:Math.PI/2});for(let i=0;i<13;i++){const a=i/13*TAU;for(const y of[.42,.36])b.add(box(.03,.03,.024,.006),'#fff',Math.sin(a)*(R(y)+.008),y+(i%2)*.03,Math.cos(a)*(R(y)+.008),{ry:a})}b.add(cyl(.205,.202,.045,24),shade(tc,.76),0,.245,0)}
        if(T_===6){b.add(cyl(.12,.19,.07,20),'#4a6aa8',0,.545,0);b.add(cyl(.123,.193,.014,20),'#fff',0,.522,0);b.add(cone(.055,.12,8),RD,0,.45,.175,{rx:Math.PI});for(const s of[-1,1])b.add(sph(.045,9,7),RD,s*.05,.5,.17,{sx:1.2,sy:.7,sz:.5})}
        if(T_===7){b.add(tor(.09,.03,16),'#fff',0,.585,0,{rx:Math.PI/2});b.add(box(.075,.24,.02,.01),'#fff',0,.46,.172,{rx:-.17});b.add(sph(.035,8,6),RD,0,.55,.15,{sx:1.5});for(const y of[.4,.47])b.add(sph(.014,7,5),YL,.055,y,.19)}
        if(T_===0){b.add(tor(.098,.018,18),shade(tc,.78),0,.585,0,{rx:Math.PI/2});b.add(heartGeo(),'#fff',0,.42,.182,{s:.09,rx:-.16})}
        if(T_===11){b.add(tor(.1,.026,18),'#fff',0,.58,0,{rx:Math.PI/2});for(const y of[.29,.37,.45])b.add(sph(.018,8,6),'#fff',0,y,R(y)+.004);for(let i=0;i<14;i++){const a=i*2.1,y=.27+(i%5)*.055;if(Math.cos(a)>.93)continue;b.add(sph(.018,7,5),'#fff6c8',Math.sin(a)*R(y),y,Math.cos(a)*R(y),{sz:.5,ry:a})}}
        if(T_!==2){if(skirt){T('skirt',shade(bc,.88),{top:bc});if(L.b===3)for(let i=0;i<16;i++){const a=i/16*TAU;b.add(box(.03,.13,.014,.005),shade(bc,1.12),Math.sin(a)*.252,.255,Math.cos(a)*.252,{ry:a,rx:-.38})}}else b.add(sph(1,18,10),T_===11?dk:shade(bc,.92),0,.225,0,{sx:.196,sy:.07,sz:.19,top:T_===11?tc:bc})}else b.add(sph(1,18,10),shade(bc,.9),0,.225,0,{sx:.198,sy:.07,sz:.192})}
      BACKS[L.k]?.(b,kc,dangle(body))}
    b.add(cyl(.07,.08,.07,12),skin,0,.6,0)},0,0,0,body);
  body.add(head);
  mk(b=>{b.add(headGeo(),shade(skin,.97),0,HY,0,{top:skin});
    if(!NP){for(const s of[-1,1]){b.add(sph(1,12,9),skin,s*.385,HY-.06,-.0,{sx:.045,sy:.065,sz:.055});}b.add(sph(1,10,8),shade(skin,.9),0,HY-.122,.373,{sx:.022,sy:.017,sz:.016,top:skin});capHair(b,hc,L.h!==13);
      const hatHides=[3,4,6,12,13,14,15].includes(L.a);HAIR[L.h](b,hc,dangle(head),PAL[L.tc]);HATS[L.a]?.(b,ac,dangle(head),L);FACES[L.g]?.(b)}
    else NP.head(b,dangle(head))},0,0,0,head);
  P.faceKey='';P.L=L;P.sp=sp;const fm=patch(new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,map:faceTex(L,'n',sp),polygonOffset:true,polygonOffsetFactor:-1}),{soft:1});P.face=new THREE.Mesh(faceGeo(),fm);P.face.position.y=HY;P.face.scale.set(1,1,sp==='penguin'?1.12:sp==='sheep'?1.01:1);head.add(P.face);
  const sleeve=T_===9?'#fff8ea':coat?'#ffd23f':T_===7?'#fff':tc,long=NP||[2,3,4,5,6,7,9,10,11].includes(T_);
  P.arms=[-1,1].map(s=>mk(b=>{const w=T_===9?1.35:1;b.add(lathe('arm',[[0,.03],[.05,.02],[.066,-.04],[.062,-.12],[.056,-.17],[0,-.175]],14),long?sleeve:skin,0,0,0,{sx:w,sz:w,top:long?shade(sleeve,1.06):skin});if(!long)b.add(lathe('slv',[[0,.035],[.056,.025],[.076,-.03],[.082,-.085],[.05,-.09],[0,-.09]],14),sleeve,0,0,0,{top:shade(sleeve,1.06)});else if(!NP)b.add(tor(.056*w,.014,14),T_===9?tc:shade(sleeve,T_===5?.76:.9),0,-.165,0,{rx:Math.PI/2});
      b.add(sph(1,14,10),skin,0,-.2,0,{s:.063,sy:.95});b.add(sph(1,8,6),skin,-s*.04,-.185,.032,{s:.028})},s*.165,.54,0,body));P.arms.forEach(m=>m.scale.set(1.12,.97,1.12));
  P.legs=[-1,1].map(s=>mk(b=>{const lg=NP?skin:T_===11?tc:dressy||skirt?skin:L.b===1&&!coat?skin:L.b===4?shade(bc,1.05):bc;b.add(lathe('leg',[[0,.02],[.07,.01],[.073,-.06],[.066,-.14],[0,-.145]],14),lg,0,0,0);if(!NP&&!dressy&&!skirt&&L.b===1)b.add(lathe('shrt',[[0,.02],[.078,.01],[.092,-.08],[.06,-.085],[0,-.085]],14),bc,0,0,0);
      const sh=NP?4:L.sh,f=NP?NP.foot||skin:shc;if((sh===0||sh===2)&&!NP)b.add(cyl(.062,.064,.04,14),'#fff',0,-.125,0);
      if(sh===0){b.add(sph(1,14,10),f,0,-.185,.022,{sx:.082,sy:.058,sz:.115,top:shade(f,1.15)});b.add(sph(1,14,8),'#fff',0,-.222,.022,{sx:.086,sy:.026,sz:.12});b.add(box(.05,.014,.05,.005),'#fff',0,-.135,.075,{rx:.5})}
      if(sh===1){b.add(cyl(.082,.074,.13,16),shade(f,.92),0,-.12,0,{top:f});b.add(sph(1,14,10),shade(f,.92),0,-.195,.03,{sx:.084,sy:.054,sz:.118,top:f});b.add(tor(.08,.014,16),'#fff',0,-.06,0,{rx:Math.PI/2})}
      if(sh===2){b.add(sph(1,14,10),f,0,-.195,.024,{sx:.076,sy:.046,sz:.112,top:shade(f,1.25)});b.add(sph(.016,7,5),YL,0,-.162,.075)}
      if(sh===3){b.add(sph(1,12,8),skin,0,-.19,.02,{sx:.07,sy:.04,sz:.1});b.add(box(.15,.03,.22,.014),f,0,-.222,.022);b.add(sph(1,12,8),f,0,-.18,.065,{sx:.086,sy:.045,sz:.05,top:shade(f,1.2)})}
      if(sh===4)b.add(sph(1,14,10),f,0,-.195,.026,{sx:.078,sy:.05,sz:.108,top:shade(f,1.05)})},s*.09,LEGY,0));P.legs.forEach(m=>m.scale.set(1.14,.88,1.14));
  P.hand=new THREE.Group();P.hand.position.set(0,-.21,.02);P.arms[1].add(P.hand);P.top=new THREE.Group();P.top.position.y=1.42;g.add(P.top);g.userData.P=P;P.look0=0;P.id=(makeChar.n=(makeChar.n||0)+1);return g}
const mouth3=(b,z,y,w=.035)=>b.add(tor(w,.0095,10,Math.PI),'#6a3a34',0,y,z,{rz:Math.PI});
const SPEC={
  otter:{n:'보리',fur:'#a8764f',top:'#5fb8a8',body:(b,c)=>{b.add(box(.25,.24,.02,.02),'#fff',0,.36,.196,{rx:-.13});b.add(heartGeo(),RD,0,.38,.212,{s:.09});b.add(cap(.06,.3,9),'#a8764f',0,.2,-.3,{rx:1})},head:(b,D)=>{b.add(sph(1,18,12),'#f6e3c8',0,HY-.1,.24,{sx:.21,sy:.13,sz:.17});b.add(sph(1,12,9),'#4a3230',0,HY-.045,.4,{sx:.05,sy:.036,sz:.03});mouth3(b,.385,HY-.105);for(const s of[-1,1])D([s*.31,HY+.24,-.02],q=>{lobe(q,'#8a5f3f',0,0,0,{s:.085,sz:.6});lobe(q,'#d9a57f',0,0,.03,{s:.05,sz:.5})},{k:200,s});b.add(cyl(.2,.25,.12,20),'#fff',0,HY+.37,-.02);for(let i=0;i<7;i++)b.add(sph(.11,10,8),'#fff',Math.sin(i/7*TAU)*.15,HY+.48,Math.cos(i/7*TAU)*.15-.02);b.add(sph(.17,12,8),'#fff',0,HY+.5,-.02)}},
  sheep:{n:'몽글',fur:'#ffe9d9',top:'#b196e0',foot:'#8a6f68',body:(b,c)=>{for(let i=0;i<14;i++)b.add(sph(.05,8,6),'#fff',Math.sin(i/14*TAU)*.13,.57,Math.cos(i/14*TAU)*.13);b.add(sph(.03,8,6),YL,0,.52,.17)},head:(b,D)=>{for(let i=0;i<44;i++){const a=i*2.39996,y=1-i/44*1.4,k=Math.sqrt(Math.max(0,1-y*y)),z=Math.cos(a)*k;if(z>.36&&y<.52)continue;b.add(sph(.105+.02*((i*7)%3),10,8),'#f3e9df',Math.sin(a)*k*.385,HY+y*.37,z*.36-.03,{top:'#fff'})}for(const s of[-1,1]){D([s*.38,HY-.0,.02],q=>lobe(q,'#f5cdbb',s*.07,-.02,0,{s:.095,sy:.5,sx:1.25,rz:-s*.35}),{k:150,s});b.add(tor(.1,.038,16,4.6),'#d9b98f',s*.36,HY+.2,.05,{ry:s*1.1});b.add(tor(.085,.009,18),'#8a6a4a',s*.135,HY+.035,.365,{ry:s*.3})}b.add(sph(1,10,8),'#c98a80',0,HY-.06,.375,{sx:.032,sy:.022,sz:.02});mouth3(b,.362,HY-.105)}},
  penguin:{n:'도도',fur:'#5b7bb0',top:'#ffcf5c',foot:'#ff9f45',body:(b,c)=>{b.add(tor(.15,.045,18),RD,0,.565,0,{rx:Math.PI/2});b.add(cap(.045,.12,8),RD,.09,.48,.17,{rz:.2})},head:(b,D)=>{b.add(sph(1,18,12),'#fff',0,HY-.075,.12,{sx:.33,sy:.26,sz:.262});for(const s of[-1,1])b.add(sph(1,16,12),'#fff',s*.135,HY+.03,.16,{sx:.16,sy:.19,sz:.205});b.add(cone(.07,.15,12),'#ff9f45',0,HY-.05,.43,{rx:Math.PI/2+.12,sx:1.25});D([0,HY+.36,0],q=>{for(const[x,r]of[[0,.25],[.045,-.3],[-.04,.6]])q.add(cone(.04,.17,8),'#5b7bb0',x,.05,0,{rz:r})},{k:90})}},
  rabbit:{n:'라라',fur:'#fff3f0',top:'#ff9fb8',foot:'#ffe0dc',body:(b,c)=>{b.add(lathe('skirt',TORSO.skirt),'#fff',0,-.0,0,{top:'#ffe3ea'});b.add(sph(.045,9,7),RD,0,.55,.16,{sx:1.6});b.add(sph(.08,10,8),'#fff',0,.27,-.24)},head:(b,D)=>{for(const s of[-1,1])D([s*.14,HY+.31,-.02],q=>{q.add(cap(.085,.34,12),'#fff3f0',0,.22,0,{sz:.55});q.add(cap(.048,.25,10),'#ffb3c2',0,.22,.038,{sz:.35})},{k:65,s,a:1.4});b.add(sph(1,14,10),'#fff',0,HY-.09,.27,{sx:.12,sy:.085,sz:.12});b.add(sph(1,9,7),'#ff8fa0',0,HY-.045,.385,{sx:.032,sy:.024,sz:.02});mouth3(b,.38,HY-.09,.026);for(let i=0;i<5;i++)b.add(sph(.05,9,7),'#ff8fa8',.27+Math.cos(i/5*TAU)*.055,HY+.24+Math.sin(i/5*TAU)*.055,.24,{sz:.5});b.add(sph(.036,8,6),YL,.275,HY+.24,.265)}},
  bear:{n:'우디',fur:'#b07a4a',top:'#6f93c8',foot:'#8a5a35',body:(b,c)=>{b.add(box(.26,.24,.02,.02),'#d8b078',0,.36,.196,{rx:-.13});b.add(box(.12,.08,.03,.015),'#b98a50',0,.31,.21,{rx:-.1})},head:(b,D)=>{for(const s of[-1,1])D([s*.28,HY+.27,-.02],q=>{lobe(q,'#a06c40',0,.02,0,{s:.115,sz:.55,top:'#b07a4a'});lobe(q,'#f0c9a0',0,.02,.045,{s:.068,sz:.45})},{k:180,s});b.add(sph(1,18,12),'#f0d4b0',0,HY-.1,.23,{sx:.17,sy:.125,sz:.17});b.add(sph(1,12,9),'#4a3230',0,HY-.045,.39,{sx:.05,sy:.036,sz:.03});mouth3(b,.385,HY-.11);b.add(tor(.375,.04,28),'#f4e4c0',0,HY+.14,-.0,{rx:Math.PI/2-.18});b.add(box(.05,.22,.05,.01),'#ffd05a',.37,HY+.15,.1,{rx:.9});b.add(cone(.03,.05,6),'#5a4030',.37,HY+.215,.2,{rx:.9})}}
};
const NPCS=[{id:'otter',x:-7.2,z:-2.9,wander:0},{id:'sheep',x:4.6,z:5.2,wander:2.6},{id:'penguin',x:-3,z:21.5,wander:2.4},{id:'rabbit',x:7.0,z:.55,wander:0},{id:'bear',x:-5.4,z:7.95,wander:0}];

// ---------- 움직임 ----------
const EMF={hi:'happy',bow:'blink',heart:'love',joy:'laugh',laugh:'laugh',dance:'happy',clap:'happy',cheer:'laugh',shy:'shy',kiss:'kiss',wink:'wink',think:'n',wow:'wow',sad:'sad',cry:'cry',angry:'angry',sleep:'sleep',spin:'happy',pray:'blink',flop:'happy'};
const setFace=(P,x)=>{if(P.faceKey!==x){P.faceKey=x;P.face.material.map=faceTex(P.L,x,P.sp)}};
// S={mv,act,actT,em,emT,sit,lay,hold,umb,look(월드 방향),talk}
function animChar(g,S,t,dt){
  const P=g.userData.P,U_=g.userData,mv=S.mv||0,run=smooth(.5,.95,mv),id=P.id;U_.ph=(U_.ph||0)+dt*(mv>.04?lerp(8.5,13.5,run):0);const ph=U_.ph,s=Math.sin(ph),c=Math.cos(ph),w=Math.min(1,mv*1.9);
  // 이동 속도와 회전에서 관성 계산
  const px=g.position.x,pz=g.position.z,py=g.position.y;if(U_.px==null||Math.abs(px-U_.px)+Math.abs(pz-U_.pz)>1.2){U_.px=px;U_.pz=pz;U_.py=py;U_.vx=U_.vz=U_.vy=0;U_.ry=g.rotation.y}
  const id_=1/Math.max(dt,.008),vx=(px-U_.px)*id_,vz=(pz-U_.pz)*id_,vy=(py-U_.py)*id_;let dr=(g.rotation.y-U_.ry)%TAU;if(dr>Math.PI)dr-=TAU;if(dr<-Math.PI)dr+=TAU;const yr=clamp(dr*id_,-9,9),sn=Math.sin(g.rotation.y),cs=Math.cos(g.rotation.y);
  const ax=clamp((vx-U_.vx)*id_,-40,40),az=clamp((vz-U_.vz)*id_,-40,40),ay=clamp((vy-U_.vy)*id_,-60,60),fA=ax*sn+az*cs,sA=ax*cs-az*sn;Object.assign(U_,{px,pz,py,vx,vz,vy,ry:g.rotation.y});U_.yr=lerp(U_.yr||0,yr,Math.min(1,dt*9));U_.la=(U_.la||0);
  // 기본: 걷기와 뛰기
  let al=s*lerp(.65,1.05,run)*w,ar=-al,zl=-.2-.16*run*w,zr=-zl,by=(Math.abs(c)*lerp(.03,.075,run)-.012)*w,brx=lerp(.05,.24,run)*w,brz=-s*.05*w-U_.yr*.028*w,bry=-s*.13*w,hx=0,hy=s*.1*w,hz=s*.03*w,ll=-s*lerp(.62,1.05,run)*w,lr=-ll,sq=1+(Math.abs(c)-.5)*.05*w*(.5+run),lz=0,face=null;
  const talk=S.talk&&Math.sin(t*22)>0;const idle=mv<.04&&!S.sit&&!S.lay&&!S.act;
  if(idle){const b=Math.sin(t*2.1+id);sq=1+b*.012;by+=0;al+=.04*b;ar+=.04*b;zl-=.03*b;zr+=.03*b;brz+=Math.sin(t*.9+id*2)*.02;hz+=Math.sin(t*.9+id*2+.6)*.025;
    const cyc=8+id%3,k=Math.floor((t+id*3)/cyc),q=((t+id*3)%cyc)-cyc+3;if(q>0&&!S.em){const kind=(hash(k,id)*5)|0,e=Math.sin(clamp(q/3,0,1)*Math.PI);
      if(kind===0)hy+=Math.sin(q*2.1)*.6*e;if(kind===1){al=lerp(al,-2.9,e);ar=lerp(ar,-2.9,e);zl=lerp(zl,.25,e);zr=lerp(zr,-.25,e);sq+=.05*e;hx-=.15*e;if(e>.5)face='blink'}if(kind===2){lr+=Math.max(0,Math.sin(q*9))*-.25*e;hz+=.1*e;hy+=.25*e}if(kind===3){brz+=Math.sin(q*3)*.07*e;hz-=Math.sin(q*3)*.12*e;al+=.3*e;face='happy'}if(kind===4){ar=lerp(ar,-1.9,e);zr=lerp(zr,-.55,e);hx+=.05*e;hz+=.12*e}}}
  if(S.sit){ll=-1.42+Math.sin(t*2.6+id)*.09;lr=-1.42-Math.sin(t*2.6+id)*.09;by=-.13;al=ar=-.62;zl=-.05;zr=.05;brx=.0;brz=Math.sin(t*1.3)*.02;hz=Math.sin(t*1.3+.5)*.035}
  if(S.hold){const sw=Math.sin(ph*.5)*.35*w+Math.sin(t*2)*.06;if(S.hold>0){ar=sw;zr=.62}else{al=sw;zl=-.62}}
  if(S.umb){ar=-1.75;zr=-.12}
  if(S.look!=null&&!S.act){let d=(S.look-g.rotation.y)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;if(Math.abs(d)<2.2)hy=clamp(d,-.95,.95)*(1-.6*run)}
  // 도구와 동작: 준비 → 휘두르기 → 여운
  const a=S.act,k=a?t-S.actT:9,E=(p0,p1,p2)=>{const u=clamp(k/.6,0,1);return u<.42?lerp(0,p0,smooth(0,.42,u)):u<.56?lerp(p0,p1,((u-.42)/.14)**1.5):lerp(p1,p2,smooth(.56,1,u))};
  if(a&&k<.62){
    if(a==='chop'||a==='mine'){al=ar=E(-2.95,-.35,-.6);zr=-.22;zl=.22;brx=E(-.28,.42,.1);bry=E(a==='chop'?.5:0,a==='chop'?-.3:0,0);by=E(.045,-.05,0);hx=E(-.1,.05,0);sq=1+E(.06,-.09,0);face=k<.25?'angry':'blink'}
    if(a==='net'){al=ar=E(-2.6,-.15,-.3);zr=-.2;zl=.2;bry=E(.55,-.65,-.2);brx=E(-.18,.34,.1);by=E(.03,-.06,0);face=k<.3?'wow':'happy'}
    if(a==='dig'){al=ar=E(-1.6,-.35,-1.3);zr=-.25;zl=.25;brx=E(-.1,.55,.05);by=E(.03,-.09,0);sq=1+E(.05,-.1,0);ll=-.35;lr=.25;face=k<.3?'n':'blink'}
    if(a==='shake'){al=ar=-1.45;zl=.12;zr=-.12;bry=Math.sin(k*36)*.16;brz=Math.sin(k*36+1)*.07;hz=-Math.sin(k*36)*.1;brx=.14;face='angry'}
    if(a==='pick'){const e=Math.sin(clamp(k/.62,0,1)*Math.PI);brx=.85*e;al=ar=-.95*e-.2;by=-.09*e;ll=-.5*e;lr=-.5*e;hx=-.35*e;sq=1-.05*e;face='happy'}
    if(a==='shot'){const u=k/.6;al=-1.55;ar=u<.45?lerp(-1.2,-1.35,u/.45):-1.55;zl=.12;zr=u<.45?lerp(-.2,.55,u/.45):-.1;bry=u<.45?-.35:-.2;brx=u<.45?-.06:.05;face=u<.45?'wink':'wow'}
    if(a==='cast'){ar=E(-3.0,-.95,-1.1);al=E(-2.5,-.75,-.95);zl=.35;zr=-.12;brx=E(-.24,.24,.04);bry=E(.3,-.1,0);by=E(.03,-.03,0)}
    if(a==='build'){al=ar=-1.2+Math.sin(k*32)*.6;brx=.15;face='angry'}
    if(a==='water'){ar=al=-1.15;zr=-.2;zl=.3;brx=.12+Math.sin(k*9)*.03;hz=.14;face='happy'}
    if(a==='wave'){ar=-2.8}}
  if(a==='fish'){const n=Math.sin(t*1.7)*.02;ar=-1.12+n;al=-.95+n;zl=.36;zr=-.1;hx=.06;if(S.bite){brx=-.22+Math.sin(t*40)*.03;ar=-1.6;al=-1.45;face='wow'}}
  if(a==='get'&&k<1.7){const u=clamp(k/.28,0,1),o=1+Math.sin(u*Math.PI)*.25;al=ar=-3.02*u*o+Math.sin(k*7)*.03;zl=-.6;zr=.6;by=Math.sin(clamp(k/.35,0,1)*Math.PI)*.17;sq=1+(k<.12?-.1:k<.35?.08:Math.sin(k*8)*.012);hx=-.14;hz=Math.sin(k*4)*.06;face=k<1.5?'laugh':'happy'}
  if(a==='eat'&&k<1.3){ar=al=-1.75+Math.sin(k*18)*.1;zl=.32;zr=-.32;hx=.06+Math.sin(k*18)*.06;face=k>.9?'love':'eat'}
  // 감정 표현
  const e=S.em,q=t-(S.emT||0);if(e&&q<3.2&&mv<.12){const u=Math.min(1,q/.18)*Math.min(1,(3.2-q)/.2),A={};face=EMF[e]||face;
    if(e==='hi'){A.ar=-2.85;A.zr=.75+Math.sin(q*13)*.38;A.hz=-.12;A.by=Math.abs(Math.sin(q*6.5))*.03;A.brz=.06}
    if(e==='bow'){const z=Math.sin(clamp(q/2.2,0,1)*Math.PI);A.brx=.85*z;A.hx=.2*z;A.al=A.ar=-.45;A.zl=.32;A.zr=-.32}
    if(e==='heart'){A.al=A.ar=-2.72;A.zl=.78;A.zr=-.78;A.brz=Math.sin(q*4)*.09;A.hz=Math.sin(q*4)*.08;A.by=Math.abs(Math.sin(q*4))*.03}
    if(e==='joy'||e==='cheer'){const j=Math.abs(Math.sin(q*7.5));A.by=j*.24;A.al=A.ar=-2.9+j*.4;A.zl=-.8;A.zr=.8;A.sq=1+(j-.4)*.12;A.ll=-j*.5;A.lr=j*.35;if(e==='cheer')A.bry=Math.sin(q*3.7)*.35}
    if(e==='laugh'){A.brx=.12+Math.sin(q*17)*.05;A.hx=-.1+Math.sin(q*17)*.05;A.al=A.ar=-.75;A.zl=.4;A.zr=-.4;A.by=Math.abs(Math.sin(q*17))*.015}
    if(e==='dance'){const m=q*7,z=Math.sin(m);A.brz=z*.16;A.bry=Math.sin(m*.5)*.7;A.al=z*1.2-1.1;A.ar=-z*1.2-1.1;A.zl=-.5;A.zr=.5;A.by=Math.abs(Math.cos(m))*.07;A.ll=Math.max(0,z)*-.6;A.lr=Math.max(0,-z)*-.6;A.hz=-z*.14}
    if(e==='clap'){const z=Math.abs(Math.sin(q*12));A.al=A.ar=-1.5;A.zl=lerp(.42,-.25,z);A.zr=-A.zl;A.by=z*.015;A.hz=Math.sin(q*4)*.07}
    if(e==='shy'){A.al=A.ar=-2.0;A.zl=.55;A.zr=-.55;A.hx=.22;A.bry=Math.sin(q*3.5)*.3;A.hz=Math.sin(q*3.5)*.08}
    if(e==='kiss'){const z=smooth(.3,.7,q);A.ar=q<1?-1.95:-1.5;A.zr=q<1?-.5:.25;A.brx=.14*z;A.hx=-.08;A.lr=.45*z}
    if(e==='wink'){A.ar=-2.25;A.zr=-.05;A.hz=.16;A.brz=.07;A.lr=.3}
    if(e==='think'){A.ar=-2.05;A.zr=-.45;A.al=-.75;A.zl=.55;A.hz=.13+Math.sin(q*1.6)*.05;A.hx=-.12;A.hy=.3}
    if(e==='wow'){const z=Math.sin(clamp(q/.35,0,1)*Math.PI);A.by=z*.2;A.al=A.ar=-1.1;A.zl=-.75;A.zr=.75;A.hx=-.12;A.sq=1+z*.09}
    if(e==='sad'){A.hx=.38;A.brx=.12;A.al=A.ar=.0;A.sq=.97}
    if(e==='cry'){A.hx=.18+Math.sin(q*14)*.03;A.al=A.ar=-2.05;A.zl=.52+Math.sin(q*9)*.09;A.zr=-A.zl;A.by=Math.abs(Math.sin(q*9))*.015}
    if(e==='angry'){A.al=A.ar=.25;A.zl=-.62;A.zr=.62;A.hx=.08;A.ll=Math.max(0,Math.sin(q*10))*-.55;A.hz=Math.sin(q*22)*.03;A.by=.01}
    if(e==='sleep'){A.hx=.32+Math.sin(q*2)*.07;A.hz=.12;A.al=A.ar=0;A.brx=.05}
    if(e==='spin'){A.bry=q*6.2831*1.25*(q<2.4?1:0);A.al=A.ar=-.6;A.zl=-1.15;A.zr=1.15;A.by=Math.abs(Math.sin(q*8))*.04;U_.snap=1}
    if(e==='pray'){A.al=A.ar=-1.75;A.zl=.34;A.zr=-.34;A.hx=.22}
    if(e==='flop'){A.ll=A.lr=-1.45;A.by=-.22;A.al=A.ar=.45;A.zl=-.3;A.zr=.3;A.hz=Math.sin(q*2)*.08;A.legs=1}
    const M_=(v,n)=>A[n]==null?v:lerp(v,A[n],u);al=M_(al,'al');ar=M_(ar,'ar');zl=M_(zl,'zl');zr=M_(zr,'zr');by=M_(by,'by');brx=M_(brx,'brx');brz=M_(brz,'brz');bry=e==='spin'&&A.bry!=null?A.bry:M_(bry,'bry');hx=M_(hx,'hx');hy=M_(hy,'hy');hz=M_(hz,'hz');ll=M_(ll,'ll');lr=M_(lr,'lr');sq=M_(sq,'sq')}
  // 착지할 때 눌렸다 펴지기
  if(S.air){al=ar=-1.9;zl=-.5;zr=.5;ll=-.45;lr=.35;sq=1.07;U_.sqv=-1.9;face=face||'happy'}U_.sqx=U_.sqx||0;U_.sqv=U_.sqv||0;if(!S.air){U_.sqv+=(-U_.sqx*320-U_.sqv*17)*dt;U_.sqx=clamp(U_.sqx+U_.sqv*dt,-.22,.22)}sq+=U_.sqx;
  if(S.lay){face='sleep';al=ar=-.15;sq=1+Math.sin(t*1.7)*.018}
  const R=(o,p,v,sp=20)=>o[p]+=(v-o[p])*Math.min(1,dt*sp),fast=a&&k<.62?46:18;
  R(P.arms[0].rotation,'x',al,fast);R(P.arms[1].rotation,'x',ar,fast);R(P.arms[0].rotation,'z',zl);R(P.arms[1].rotation,'z',zr);R(P.legs[0].rotation,'x',ll,26);R(P.legs[1].rotation,'x',lr,26);
  R(P.body.rotation,'x',brx,fast);R(P.body.rotation,'z',brz,15);if(e==='spin'&&q<2.4)P.body.rotation.y=bry;else{if(Math.abs(P.body.rotation.y)>Math.PI)P.body.rotation.y%=TAU;R(P.body.rotation,'y',bry,fast)}R(P.body.position,'y',by+BODY0,28);
  P.body.scale.set(1.035/Math.sqrt(sq),sq,1.035/Math.sqrt(sq));const pb=P.body.position.y-BODY0,lb=S.sit||(e==='flop'&&q<3.2)?pb:pb*.55;P.legs.forEach((l,i)=>{l.position.y=LEGY+lb+Math.max(0,(i?s:-s))*.03*w});
  R(P.head.rotation,'x',hx-brx*.7,14);R(P.head.rotation,'y',hy-bry*.6*(e==='spin'?0:1),9);R(P.head.rotation,'z',hz-brz*.6,12);
  // 머리카락, 귀, 날개, 망토의 출렁임
  for(const d of P.dang){const inX=-fA*.011*d.a*(1)-vy*.0+ay*.004*d.a+brx*.25,inZ=(sA*.010-U_.yr*.022)*d.a;d.vx+=((clamp(inX+(d.a>.9?.10*run*w:0),-.7,.7)-d.x)*d.k-d.vx*7.5)*dt+Math.abs(c)*w*run*.35*dt*d.a*8*(s>0?1:-1)*.4;d.vz+=((clamp(inZ,-.6,.6)-d.z)*d.k-d.vz*7.5)*dt;d.x=clamp(d.x+d.vx*dt,-.85,.85);d.z=clamp(d.z+d.vz*dt,-.7,.7);d.g.rotation.x=d.x+Math.sin(t*1.5+d.s)*.012;d.g.rotation.z=d.z+(d.s?-d.s*Math.abs(d.x)*.35:0);if(d.flap)d.g.rotation.y=d.s*(.25+Math.sin(t*(3+8*w)+id)*d.flap*(.45+.6*w))}
  // 표정
  if(!face&&S.mood)face=S.mood;const bl=(t*.29+id*.37)%1,b2=(t*.29+id*.37)%3<1;if(talk)face='talk';if(!face||face==='n'||face==='talk')if(bl>.968||(b2&&bl>.925&&bl<.945))face='blink';setFace(P,face||'n')}

// ---------- 도구 ----------
const TLC=[['#c98f5c','#b8a898'],['#c98f5c','#c3d0dc'],['#8a6fc8','#8fe6f2']],TOOLN={axe:'도끼',pick:'곡괭이',shovel:'삽',net:'잠자리채',rod:'낚싯대',sling:'새총',can:'물뿌리개',umb:'우산'},TLV=['엉성한','튼튼한','별빛'];
const TOOL={axe:(b,h,m)=>{b.add(cyl(.02,.026,.52,9),h,0,-.03,.14,{rx:Math.PI/2});b.add(box(.045,.09,.1,.02),m,0,-.03,.36);b.add(cyl(.1,.1,.03,18,0),m,0,-.1,.37,{rz:Math.PI/2,sx:1,sz:.9,top:shade(m,1.2)})},
  pick:(b,h,m)=>{b.add(cyl(.02,.026,.54,9),h,0,-.03,.14,{rx:Math.PI/2});b.add(tor(.24,.032,14,1.8),m,0,-.24,.345,{ry:Math.PI/2,rz:.67});b.add(box(.055,.07,.07,.02),shade(m,.85),0,-.02,.36)},
  shovel:(b,h,m)=>{b.add(cyl(.018,.022,.56,9),h,0,-.03,.12,{rx:Math.PI/2});b.add(tor(.045,.014,12),h,0,-.03,-.2,{rx:Math.PI/2});b.add(sph(1,14,10),m,0,-.045,.5,{sx:.095,sy:.022,sz:.14,top:shade(m,1.2)})},
  net:(b,h,m)=>{b.add(cyl(.016,.021,.78,9),h,0,-.03,.28,{rx:Math.PI/2});b.add(tor(.19,.02,22),m,0,-.03,.86,{rx:Math.PI/2});b.add(lathe('netb',[[.185,0],[.17,-.14],[.1,-.3],[0,-.36]],16),'#ffffff',0,-.03,.86,{sway:.05})},
  rod:(b,h,m)=>{b.add(cyl(.007,.022,1.25,9),h,0,.12,.58,{rx:1.25,top:m});b.add(cyl(.045,.045,.05,14),m,.03,-.05,.06,{rz:Math.PI/2});b.add(sph(.018,7,5),RD,.075,-.05,.06)},
  sling:(b,h,m)=>{b.add(cyl(.022,.026,.18,9),h,0,-.05,.05);for(const s of[-1,1]){b.add(cyl(.016,.02,.16,8),h,s*.05,.09,.05,{rz:-s*.6});b.add(sph(.024,8,6),m,s*.095,.155,.05)}b.add(cyl(.006,.006,.19,5),'#5a4030',0,.15,.05,{rz:Math.PI/2})},
  can:(b,h,m)=>{b.add(cyl(.085,.1,.16,18),m,0,-.05,.12,{top:shade(m,1.15)});b.add(cyl(.016,.024,.22,9),m,0,-.02,.28,{rx:1.05});b.add(cone(.05,.06,12),shade(m,.85),0,.045,.38,{rx:-2.1});b.add(tor(.07,.013,14,3.4),h,0,.05,.1,{ry:Math.PI/2})},
  umb:(b,h,m)=>{b.add(cyl(.012,.012,.95,8),'#fff',0,.05,.4,{rx:Math.PI/2});b.add(tor(.05,.013,12,3.1),RD,0,-.045,-.07,{ry:Math.PI/2,rx:0});for(let i=0;i<8;i++){const g=memo('umbs',()=>new THREE.SphereGeometry(.56,5,6,0,TAU/8,0,Math.PI/2.5));b.add(g,i%2?'#ffffff':'#ff8f9f',0,.05,.42,{rx:Math.PI/2,m:new THREE.Matrix4().makeRotationZ(i*TAU/8)})}b.add(sph(.02,7,5),YL,0,.05,.99)}};
const TGEO={};const toolGeo=(k,lv)=>TGEO[k+lv]||(TGEO[k+lv]=(()=>{const b=new Build();TOOL[k](b,...TLC[clamp(lv,1,3)-1]);return b.geo()})());const toolMesh=(k,lv=1)=>{const m=new THREE.Mesh(toolGeo(k,lv),MAT.actor);m.castShadow=true;return m};
