const F=require('./fluid.js');const fs=require('fs');
const DIRS=[[0,1],[-1,0],[0,-1],[1,0]],SEG=2.4;
const L=(fs.readFileSync('hg_a.jsonl','utf8')+fs.readFileSync('hg_b.jsonl','utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);
function frac(map,seq,seed){const w=F.makeWorld(map,seed);const dt=1/120;for(const d of seq){const[gx,gy]=DIRS[d];for(let t=0;t<SEG;t+=dt)F.stepWorld(w,gx,gy,dt)}return F.inTank(w)/w.n}
const out=[];
for(const o of L.filter(o=>o.moves===4)){const fr=[1,2,3,4,5].map(s=>frac(o.map,o.seq.split('').map(Number),s));const mn=Math.min(...fr);
 const need=+Math.min(.8,mn*0.92).toFixed(2);const b3=o.best[3];
 console.log(o.seed,'fracs',fr.map(v=>v.toFixed(2)).join(' '),'best≤3 turns',b3,'→ need',need,need>b3*1.1&&need>=.4?'OK':'no');
 if(need>b3*1.1&&need>=.4)out.push({...o,need,rob:5});}
fs.writeFileSync('hg_picked4.json',JSON.stringify(out));
