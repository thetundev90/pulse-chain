// Plays Rush with simple bots to check how long a round lasts.
const E=require('../site/engine.js'),W=6,H=7;
function run(policy,tps,seed,P){const r=E.rng(seed),b={w:W,h:H,kind:Array(42).fill(0),val:Array(42).fill(0),dir:Array(42).fill(0)},v=b.val;let lines;
 const spawn=t=>{const e=v.map((x,i)=>i).filter(i=>!v[i]);if(!e.length)return false;const i=e[r()*e.length|0];b.kind[i]=1;v[i]=1+(r()*(t<15?3:t<40?4:5)|0);b.dir[i]=E.randomDir(r);lines=E.linesOf(b);return e.length>1};
 for(let i=0;i<14;i++)spawn(0);let ns=1,nt=0,score=0;
 for(let t=0;t<400;t+=.02){if(t>=ns){if(!spawn(t))return[t,score];ns=t+Math.max(.12,P.a*Math.pow(P.d,t))}
  if(t>=nt){nt=t+1/tps;let c=v.map((x,i)=>i).filter(i=>v[i]>0);if(!c.length)continue;let i;
   if(policy==='random')i=c[r()*c.length|0];else{let m=-9;for(const q of c){const u=v.slice(),n=E.burst(b.kind,u,lines,q).length,s=policy==='chain'?n-.7*v[q]:n/v[q];if(s>m){m=s;i=q}}}
   ns-=P.k;if(--v[i]===0){const n=E.burst(b.kind,v,lines,i).length;score+=5*n*(n+1);if(n>=3)ns+=P.c*(n-2)}}}return[400,score]}
for(const P of [{a:.8,d:.985,c:.3,k:.1},{a:1,d:.985,c:.35,k:.15},{a:1.1,d:.985,c:.4,k:.2}])for(const [p,tp] of [['random',2],['random',4],['chain',1.5],['chain',3]]){const x=[...Array(20)].map((_,s)=>run(p,tp,s+1,P)),m=k=>x.map(a=>a[k]).sort((a,b)=>a-b)[10]|0;console.log(JSON.stringify(P),p,tp,'secs',m(0),'score',m(1))}
