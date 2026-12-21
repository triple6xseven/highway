import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Scene} from 'three'

// Compare whole, independently produced section meshes and the busiest
// cooperative step per section. No graphics driver or device FPS implied.
assert(process.argv[2],'usage: node tests/bench-downhill-scenery-slices.mjs <baseline-checkout>')
const make=await Promise.all([pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)].map(async root=>
  (await import(new URL('src/touge-scenery.js',root))).makeTouge))
const rows=[[],[]],totals=[[],[]],steps=[0,0],bytes=[0,0]
function run(j,index,measure){
  const u={clock:{value:0},valleyRange:{value:270}}
  const draw=make[j](new Scene(),u,null,index),parts=[]
  try{
    for(let k=0;k<20;k++){
      let part,peak=0,total=0
      do{
        const t=performance.now()
        part=draw.prepareStep(k*120+60,0,20,index)
        const ms=performance.now()-t
        peak=Math.max(peak,ms);total+=ms
        if(measure)steps[j]++
      }while(!part)
      if(measure){rows[j].push(peak);totals[j].push(total)}
      else parts.push(part)
    }
  }finally{draw.release()}
  return parts
}
const buffer=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
for(let index=9;index<=14;index++){
  const [a,b]=[0,1].map(j=>run(j,index,false))
  for(let k=0;k<20;k++)for(let m=0;m<2;m++){
    const [g,h]=[a,b].map(parts=>parts[k].children[m].geometry)
    assert.deepEqual(g.boundingSphere,h.boundingSphere)
    assert.deepEqual(a[k].userData.window,b[k].userData.window)
    for(const field of [...Object.keys(g.attributes),'index']){
      const u=(g.attributes[field]??g[field])?.array,v=(h.attributes[field]??h[field])?.array
      if(!u){assert.equal(v,undefined);continue}
      assert.equal(Buffer.compare(buffer(u),buffer(v)),0,'buffer mismatch '+[index,k,m,field])
      bytes[0]+=u.byteLength;bytes[1]+=v.byteLength
    }
  }
}
for(let rep=0;rep<12;rep++)for(let route=9;route<=14;route++)
  for(const j of (rep+route)%2?[1,0]:[0,1])run(j,route,rep>=2)
const pct=a=>{a.sort((x,y)=>x-y);return [0.50,.95,.99].map(q=>+a[Math.floor(q*a.length)].toFixed(3))}
// Each route+station repeats ten times. Report the distribution of its
// median peaks too, so another CPU user does not define a course's hardest part.
const stationMedians=versions=>versions.map(batch=>{const out=[];for(let i=0;i<120;i++){
  const same=batch.filter((_,k)=>k%120===i).sort((a,b)=>a-b);out.push(same[Math.floor(same.length/2)])
}return pct(out)})
console.log(JSON.stringify({typicalStationPeakMsP50P95P99:stationMedians(rows),routes:'9..14',sections:120,matchingBytes:bytes,measuredSections:rows[0].length,
  steps,peakStepMsP50P95P99:rows.map(pct),totalMsP50P95P99:totals.map(pct)},null,2))
