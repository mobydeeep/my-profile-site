const F=require('./fluid.js');const fs=require('fs');
const DIRS=[[0,1],[-1,0],[0,-1],[1,0]],SEG=2.4;
const L=(fs.readFileSync('hg_a.jsonl','utf8')+fs.readFileSync('hg_b.jsonl','utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);
function replay(map,seq,seed,need){const w=F.makeWorld(map,seed);const dt=1/120;for(const d of seq){const[gx,gy]=DIRS[d];for(let t=0;t<SEG;t+=dt)F.stepWorld(w,gx,gy,dt)}return F.inTank(w)>=Math.ceil(w.n*need)}
const robust=o=>{let ok=0;for(let s=1;s<=5;s++)if(replay(o.map,o.seq.split('').map(Number),s,o.need))ok++;return ok};
const want={2:3,3:6,4:7};const picked=[];
for(const m of [2,3,4]){const c=L.filter(o=>o.moves===m).map(o=>({...o,rob:robust(o)})).filter(o=>o.rob>=4).sort((a,b)=>a.need-b.need);
  console.error('moves',m,'robust',c.length,'of',L.filter(o=>o.moves===m).length);
  // spread across the need range
  const k=want[m];for(let i=0;i<k&&c.length;i++){const idx=Math.round(i*(c.length-1)/Math.max(1,k-1));picked.push(c[idx]);}
}
const uniq=[...new Map(picked.map(o=>[o.seed,o])).values()];
console.error(uniq.map(o=>`seed ${o.seed} moves ${o.moves} need ${o.need} n ${o.n} robust ${o.rob}/5 seq ${o.seq}`).join('\n'));
fs.writeFileSync('hg_picked.json',JSON.stringify(uniq));
