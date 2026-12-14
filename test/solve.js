const F=require('./fluid.js');
const DIRS=[[0,1],[-1,0],[0,-1],[1,0]];
function clone(w){const c={...w};for(const k of ['x','y','px','py','vx','vy'])c[k]=w[k].slice();return c}
function run(w,d,secs){const [gx,gy]=DIRS[d];const dt=1/120;for(let t=0;t<secs;t+=dt)F.stepWorld(w,gx,gy,dt)}
function key(w){const c=new Uint16Array(w.TW*w.TH);for(let i=0;i<w.n;i++){const k=(w.y[i]|0)*w.TW+(w.x[i]|0);c[k]++}let s='';for(let k=0;k<c.length;k++)s+=c[k]>>1;return s}
// min number of gravity changes (after the starting "down") that fill the tank to `need`
function solve(map,need,maxMoves=4,segT=3){
  const w0=F.makeWorld(map);const target=Math.ceil(w0.n*need);
  run(w0,0,segT);
  let frontier=[{w:w0,last:0,seq:[0]}];const seen=new Set([key(w0)]);
  if(F.inTank(w0)>=target)return{moves:0,seq:[0],n:w0.n,target};
  for(let m=1;m<=maxMoves;m++){const nf=[];
    for(const s of frontier)for(let d=0;d<4;d++){if(d===s.last)continue;const w=clone(s.w);run(w,d,segT);
      const got=F.inTank(w);if(got>=target)return{moves:m,seq:[...s.seq,d],n:w0.n,target,got};
      const k=key(w);if(seen.has(k))continue;seen.add(k);nf.push({w,last:d,seq:[...s.seq,d]})}
    frontier=nf;if(!frontier.length)break}
  return{moves:-1,n:w0.n,target};
}
module.exports={solve,DIRS};
if(require.main===module){
  const src=require('fs').readFileSync(process.argv[2],'utf8');const LV=eval(src.match(/const LEVELS = (\[[\s\S]*?\n    \]);/)[1]);
  const names=['↓','←','↑','→'];
  for(const L of LV){const t0=Date.now();const r=solve(L.map,L.need);console.log(L.en,'need',L.need,'→ min moves',r.moves,r.seq?r.seq.map(d=>names[d]).join(''):'',`${r.got||''}/${r.target} of ${r.n}`,(Date.now()-t0)+'ms')}
}
