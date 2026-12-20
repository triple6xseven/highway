// Fixed callback input, no renderer, physics, user data or device FPS.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Pacer} from '../src/graphics.js'

if(!process.argv[2])throw Error('Usage: node tests/bench-wide-pacing.mjs <baseline-checkout>')
const {Pacer:Before}=await import(pathToFileURL(resolve(process.argv[2],'src/graphics.js')))
function sample(Clock,cycle,guard){
  const pacer=new Clock(),gaps=[]
  let now=1000,last=now
  pacer.due(now,30,guard)
  for(let n=0;now<31000;n++){
    now+=1000/60*cycle[n%cycle.length]
    if(pacer.due(now,30,guard)){
      if(now>5000)gaps.push(now-last)
      last=now
    }
  }
  gaps.sort((a,b)=>a-b)
  return {draws:gaps.length,hz:gaps.length/26,p95:gaps[Math.floor(gaps.length*.95)],max:gaps.at(-1),bypass:pacer.passthrough}
}
const report={eligible:0,faster:0,slower:0,p95Regressions:0,maxRegressions:0,maxSubmittedHz:0}
for(let n=2;n<=6;n++)for(let code=0;code<3**n;code++){
  let bits=code
  const cycle=Array.from({length:n},()=>{const v=1+bits%3;bits=Math.floor(bits/3);return v})
  if(60*n/cycle.reduce((s,v)=>s+v,0)<=31)continue
  const a=sample(Before,cycle,true),b=sample(Pacer,cycle,'wide')
  if(a.bypass||b.bypass)continue // Test deadline recovery, not the existing scarce-callback mode.
  report.eligible++
  report.faster+=+(b.hz-a.hz>.1)
  report.slower+=+(a.hz-b.hz>.1)
  report.p95Regressions+=+(b.p95>a.p95+1)
  report.maxRegressions+=+(b.max>a.max+1)
  report.maxSubmittedHz=Math.max(report.maxSubmittedHz,b.hz)
}
const selected=[[1,2,1,3],[1,1,1,3],[1,3,1]].map(cycle=>({cycle,
  before:sample(Before,cycle,true),after:sample(Pacer,cycle,'wide')}))
console.log(JSON.stringify({fixture:'repeating 60-Hz refresh intervals; first four seconds excluded',report,selected},null,2))
