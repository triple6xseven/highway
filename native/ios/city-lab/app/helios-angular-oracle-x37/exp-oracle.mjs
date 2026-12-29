// Independent original V8 built-in corpus, not replay lookup data.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
assert.equal(process.version,'v24.24.0');assert.equal(process.platform+' '+process.arch+' '+process.versions.v8,'linux x64 13.6.233.17-node.66')
const [trace,out]=process.argv.slice(2);assert(trace&&out&&process.argv.length===4)
const word=x=>new BigUint64Array(new Float64Array([x]).buffer)[0]
const value=x=>new Float64Array(new BigUint64Array([x]).buffer)[0]
const seen=new Set(),rows=[]
function test(x,kind){
 assert(Number.isFinite(x)&&x>=-64&&x<=0)
 const w=word(x);if(seen.has(w))return;seen.add(w)
 const y=Math.exp(x),k=1-y
 rows.push([w,word(y),word(k)].map(i=>i.toString(16).padStart(16,'0')).join(' ')+' '+kind)
}
let actual=0
for(const line of (await readFile(trace,'utf8')).trim().split('\n')){
 const [tick,phase,len,arg,exp,gain]=line.split('\t')
 if(!phase.endsWith('.flex'))continue
 const x=value(BigInt('0x'+arg))
 assert.equal(word(Math.exp(x)),BigInt('0x'+exp))
 assert.equal(word(1-Math.exp(x)),BigInt('0x'+gain))
 test(x,'actual');actual++
}
test(0,'edge');test(-0,'edge');test(-64,'edge');test(-Number.MIN_VALUE,'edge')
for(const x of [-(2**-28),-0.5*Math.LN2,-1.5*Math.LN2,-64]){
 const w=word(x)
 for(let i=-4;i<=4;i++){const y=value(w+BigInt(i));if(y>=-64&&y<=0)test(y,'edge')}
}
// Actual high-word branch comparisons, not only mathematical thresholds.
for(const h of [0xbe300000n,0xbfd62e42n,0xbfd62e43n,0xbff0a2b2n]){
  const w=h<<32n
  for(const delta of [-2n,-1n,0n,1n,2n,0xfffffffen,0xffffffffn]){
    const x=value(w+delta);if(x>=-64&&x<=0)test(x,'branch')
  }
}
for(let n=0;n<93;n++){
 const x=-(n+0.5)*Math.LN2,w=word(x)
 for(let i=-4;i<=4;i++){const y=value(w+BigInt(i));if(y>=-64&&y<=0)test(y,'reduction')}
}
let seed=0x9e3779b9
for(let i=0;i<100000;i++){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 test(-64*seed/4294967296,'uniform')
}
for(let e=-1074;e<=5;e++){
 const n=2**e
 for(const x of [-n,-1.5*n,-1.9999999999999998*n])if(x>=-64)test(x,'exponent')
}
const bytes=rows.join('\n')+'\n'
await writeFile(out,bytes,{flag:'wx'})
console.log('X37_EXP_ORACLE',JSON.stringify({actualCalls:actual,unique:rows.length,sha:createHash('sha256').update(bytes).digest('hex')}))
