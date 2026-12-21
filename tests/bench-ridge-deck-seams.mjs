import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {climbs,crest,end} from '../src/city/climbs.js'
import {tougeLength} from '../src/mountain-contract.js'
const span=120,sections=tougeLength/span

// One cold mesh build for each actual City pass section, on a
// reused TileWriter. Time only the CPU deck build/finalisation, not loading,
// profile creation or GPU rendering. Compare actual buffers outside timing.
assert(process.argv[2],'usage: node tests/bench-ridge-deck-seams.mjs BASELINE [paired rounds]')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
const worlds=await Promise.all(roots.map(async root=>{
  const {TileWriter}=await import(new URL('src/city/blocks-view.js',root))
  const {deck,paintMouth}=await import(new URL('src/city/ridge-art.js',root))
  const {roadData}=await import(new URL('src/city/ridge-road.js',root))
  const {climbs}=await import(new URL('src/city/climbs.js',root))
  for(const g of climbs)roadData(g)
  return {TileWriter,deck,paintMouth,climbs}
}))
function build(w,writer,route,section){
  const g=w.climbs[route],s=section*span,t=s+span
  if(t===tougeLength)w.paintMouth(writer,g,true)
  w.deck(writer,g,crest-t,s?crest-s:end)
  return writer.finish()
}
let oldCalls=0,newCalls=0,elements=0,bytes=0
for(const g of climbs){
  const writers=worlds.map(w=>new class extends w.TileWriter{
    calls=0
    vertex(...v){this.calls++;return super.vertex(...v)}
  })
  for(let section=0;section<sections;section++){
    const [a,b]=worlds.map((w,j)=>build(w,writers[j],g.index,section))
    for(const prop of ['index','position','tint']){
      const aa=(prop==='index'?a.index:a.attributes[prop]).array
      const bb=(prop==='index'?b.index:b.attributes[prop]).array
      assert.equal(Buffer.compare(Buffer.from(aa.buffer,aa.byteOffset,aa.byteLength),Buffer.from(bb.buffer,bb.byteOffset,bb.byteLength)),0,g.name+'/'+section+' '+prop)
      bytes+=aa.byteLength
    }
    elements+=b.index.count;a.dispose();b.dispose()
  }
  oldCalls+=writers[0].calls;newCalls+=writers[1].calls
}
console.log(JSON.stringify({sections:climbs.length*sections,matchingBytes:bytes,elements,vertexProbes:[oldCalls,newCalls],saved:oldCalls-newCalls}))
const rounds=Number(process.argv[3]??11),times=[[],[]],spans=[[],[]]
for(let n=0;n<rounds+2;n++)for(const j of n%2?[1,0]:[0,1]){
  const w=worlds[j],writer=new w.TileWriter(),t=process.cpuUsage()
  for(const g of climbs)for(let k=0;k<sections;k++){
    const a=performance.now(),geom=build(w,writer,g.index,k)
    if(n>=2)spans[j].push(performance.now()-a)
    geom.dispose()
  }
  const used=process.cpuUsage(t)
  if(n>=2)times[j].push((used.user+used.system)/1000)
}
const stats=a=>[.5,.95].map(f=>+a.toSorted((x,y)=>x-y)[Math.ceil(f*a.length)-1].toFixed(3))
console.log(JSON.stringify({rounds,allSectionsCpuMs:times.map(stats),oneSectionWallMs:spans.map(stats),metric:'p50/p95, cloud Node only'}))
