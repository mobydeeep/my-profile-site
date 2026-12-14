const src=require('fs').readFileSync(process.argv[2],'utf8');
const ST=eval(src.match(/const STAGES = (\[[\s\S]*?\]\.map\([\s\S]*?\)\);)/)[1].replace(/;$/,''));
let prev=0,ok=true;
for(const s of ST){const sc=s.len*(0.7/s.dur)*(s.rev?1.5:1)*(s.dim?1.4:1);const up=sc>prev;if(!up)ok=false;
console.log(String(s.n).padStart(2),`${s.len}음`,`${s.dur}s`,s.rev?'거꾸로':'      ',s.dim?'어둠':'    ',sc.toFixed(2),up?'↑':'✗ NOT HARDER');prev=sc}
console.log(ok?'difficulty rises every stage':'FAIL');
