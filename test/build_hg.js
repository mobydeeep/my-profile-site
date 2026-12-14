const F=require('./fluid.js');const fs=require('fs');
const DIRS=[[0,1],[-1,0],[0,-1],[1,0]],SEG=2.4;
const L=(fs.readFileSync('hg_a.jsonl','utf8')+fs.readFileSync('hg_b.jsonl','utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);
const ok=(o,s)=>{const w=F.makeWorld(o.map,s);const dt=1/120;for(const d of o.seq.split('').map(Number)){const[gx,gy]=DIRS[d];for(let t=0;t<SEG;t+=dt)F.stepWorld(w,gx,gy,dt)}return F.inTank(w)>=Math.ceil(w.n*o.need)};
const rob=o=>[1,2,3,4,5].filter(s=>ok(o,s)).length;
const p4=JSON.parse(fs.readFileSync('hg_picked4.json','utf8'));
const two=L.filter(o=>o.moves===2).filter(o=>rob(o)>=4).sort((a,b)=>a.need-b.need).slice(0,8);
const three=L.filter(o=>o.moves===3).filter(o=>rob(o)>=4).sort((a,b)=>a.need-b.need).slice(0,7);
const four=p4.slice(0,1);
const base=JSON.parse(fs.readFileSync('hg_base.json','utf8'));
const base_moves=[0,1,2,2];
const names=[['물웅덩이','PUDDLES'],['두 개의 컵','TWO CUPS'],['계단 폭포','STEP FALLS'],['작은 댐','LITTLE DAM'],['기울어진 방','TILTED ROOM'],['숨은 수로','HIDDEN CHANNEL'],['갈림길','FORKS'],['역류','BACKFLOW'],
 ['뒤집힌 컵','UPTURNED CUP'],['물레방아','WATERWHEEL'],['지하 저수지','CISTERN'],['조수 간만','TIDES'],['소용돌이 통','WHIRL TANK'],['물의 미로','WATER MAZE'],['모래시계','HOURGLASS'],['마지막 한 방울','LAST DROP']];
const gen=[...two,...three,...four].map((o,i)=>({en:names[i][1],ko:names[i][0],need:o.need,moves:o.moves,seq:o.seq,map:o.map}));
const all=[...base.map((b,i)=>({...b,moves:base_moves[i]})),...gen].sort((a,b)=>(a.moves*10+a.need*10)-(b.moves*10+b.need*10));
// ties: ease the earlier one by a hair (a lower share is always still solvable)
for(let i=all.length-2;i>=0;i--){while(all[i].moves*10+all[i].need*10>=all[i+1].moves*10+all[i+1].need*10)all[i].need=+(all[i].need-.01).toFixed(2)}
let prev=-1,mono=true;
all.forEach((l,i)=>{const sc=l.moves*10+l.need*10;if(sc<=prev)mono=false;console.log(String(i+1).padStart(2),l.en.padEnd(16),'turns',l.moves,'need',l.need,'score',sc.toFixed(1),l.seq||'',sc>prev?'↑':'✗');prev=sc});
console.log(mono?'difficulty rises every level':'NOT MONOTONIC');
fs.writeFileSync('hg_levels.json',JSON.stringify(all.map(({en,ko,need,map})=>({en,ko,need,map}))));
