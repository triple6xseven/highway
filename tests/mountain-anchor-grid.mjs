import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
import {Group,Scene} from 'three'

// node tests/mountain-anchor-grid.mjs /path/to/baseline [--counts]
// Compares geometry and CPU-only chunk construction; never opens a renderer.
// --counts uses Node's synchronous module hooks (22.15+).
const source=process.argv[2]
assert(source,'Provide a baseline checkout')
const count=process.argv.includes('--counts')
const base=pathToFileURL(resolve(source,'src/touge-scenery.js')).href
const target=new URL('../src/touge-scenery.js',import.meta.url).href
const calls={baseline:{anchors:0,points:0,grades:0},candidate:{anchors:0,points:0,grades:0}}
globalThis.anchorGridBench=calls
if(count){
  const {registerHooks}=await import('node:module')
  registerHooks({load(url,context,nextLoad){
    const found=nextLoad(url,context)
    if(url!==base&&url!==target)return found
    const key=url===base?'baseline':'candidate'
    const prefix='globalThis.anchorGridBench.'+key+'.'
    let body=String(found.source)
    function replace(a,b){
      assert(body.includes(a),a)
      body=body.replace(a,b)
    }
    replace('  function anchor(s,x=0){','  function anchor(s,x=0){\n    '+prefix+'anchors++')
    replace('routePoint(s,x*width,origin)',prefix+'points++;routePoint(s,x*width,origin)')
    if(url===base)replace('grade=tougeGrade(s)',prefix+'grades++;grade=tougeGrade(s)')
    else{
      replace('if(Number.isNaN(grade))grade=grades[row]=tougeGrade(s)',
        'if(Number.isNaN(grade)){'+prefix+'grades++;grade=grades[row]=tougeGrade(s)}')
      replace('grade=tougeGrade(s)',prefix+'grades++;grade=tougeGrade(s)')
    }
    return {...found,source:body}
  }})
}
const [old,next]=await Promise.all([import(base),import(target)])
const factory=[old.makeTouge,next.makeTouge]
const asset=geo=>[...Object.values(geo.attributes),geo.index].filter(Boolean).map(attr=>
  Buffer.from(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength))
const stats={chunks:0,bytes:0},hash=createHash('sha256')
function fixture(build,connected){
  // Connected cosmetics add the authored bays; the independently tested
  // City road writer is excluded from this particular isolated measurement.
  return build(new Scene(),{clock:{value:0},valleyRange:{value:270}},connected?{section:()=>new Group()}:null)
}
for(const connected of [false,true]){
  const streams=factory.map(f=>fixture(f,connected))
  try{
    for(let route=0;route<11;route++)for(let k=0;k<20;k++){
      const s=k*120+60
      const [a,b]=streams.map(f=>f.prepare(s,0,route))
      assert(a&&b)
      assert.deepEqual(a.userData.window,b.userData.window)
      for(let i=0;i<2;i++){
        const x=a.children[i].geometry,y=b.children[i].geometry
        const l=asset(x),r=asset(y)
        assert.deepEqual(x.boundingSphere,y.boundingSphere)
        assert.equal(l.length,r.length)
        for(let j=0;j<l.length;j++){
          assert(l[j].equals(r[j]),'geometry '+[connected,route,k,i,j].join('/'))
          stats.bytes+=r[j].byteLength
          hash.update(r[j])
        }
      }
      stats.chunks++
    }
  }finally{streams.forEach(f=>f.release())}
}
const result={...stats,sha256:hash.digest('hex')}
if(count){
  assert.equal(calls.baseline.anchors,calls.candidate.anchors)
  assert(calls.candidate.points<calls.baseline.points*.6,calls)
  assert(calls.candidate.grades<calls.baseline.grades*.75,calls)
  console.log(JSON.stringify({...result,calls}))
}else{
  function measure(build,connected){
    const stream=fixture(build,connected)
    const times=[]
    try{
      for(let route=0;route<11;route++)for(let k=0;k<20;k++){
        const now=performance.now()
        assert(stream.prepare(k*120+60,0,route))
        times.push(performance.now()-now)
      }
    }finally{stream.release()}
    return times
  }
  function median(list){return percentile(list,.5)}
  function percentile(list,p){
    return list.slice().sort((a,b)=>a-b)[Math.min(list.length-1,Math.floor(p*list.length))]
  }
  const timed={}
  for(const connected of [false,true]){
    factory.forEach(f=>measure(f,connected))
    const times=[[],[]],totals=[[],[]]
    for(let n=0;n<9;n++)for(const i of n%2?[1,0]:[0,1]){
      const sweep=measure(factory[i],connected)
      times[i].push(...sweep)
      totals[i].push(sweep.reduce((a,b)=>a+b,0))
    }
    const round=n=>+n.toFixed(3)
    timed[connected?'connectedCosmetics':'standalone']={
      chunksPerRound:220,rounds:9,
      medianSweepMs:totals.map(a=>round(median(a))),
      p50ChunkMs:times.map(a=>round(median(a))),
      p95ChunkMs:times.map(a=>round(percentile(a,.95)))
    }
  }
  console.log(JSON.stringify({...result,timed}))
}
