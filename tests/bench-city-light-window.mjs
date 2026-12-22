// node tests/bench-city-light-window.mjs /path/to/previous-checkout
// Isolate camera-cell / reach-band rebuilds. This is not a GPU or FPS timing.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Scene} from 'three'
import {makeBlocks,facadeMaterial} from '../src/city/blocks-view.js'
import {makeStreetProps} from '../src/city/street-view.js'
import {prepareGlowWindow} from '../src/city/glow-window.js'
import {size} from '../src/city/grid.js'

assert(process.argv[2],'Supply the baseline checkout')
const {prepareGlowWindow:reference}=await import(pathToFileURL(resolve(process.argv[2],'src/city/glow-window.js')))
const no=()=>{},gl={canvas:{addEventListener:no},getParameter:()=>null,bindVertexArray:no,deleteVertexArray:no,
  bindBuffer:no,createVertexArray:()=>({}),createBuffer:()=>({}),bufferData:no,bufferSubData:no}
const original=globalThis.document
function geometries(){
  const gradient=()=>({addColorStop:no}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get(o,k){return o[k]??no}})
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})}
  try{
    const u={passes:{value:null},reach:{value:402},horizonRange:{value:680}}
    return [makeStreetProps,makeBlocks].map(make=>{
      const scene=new Scene(),build=make(scene,u,no,facadeMaterial(u),facadeMaterial(u,true),gl)
      while(!build.next().done){}
      return scene.children.find(o=>o.isPoints).geometry
    })
  }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original}
}
const path=[]
// Sweep every wrapped camera cell; vary reach, negative coordinates,
// opposite seams, repeated frames and disconnected camera jumps.
for(let z=0;z<36;z++)for(let x=0;x<36;x++){
  const i=path.length,r=[275,292,410.68,441.64,464,624][(x+2*z)%6]
  const eye={x:(x-18)*60+((i%3)-1)*size,z:(z-18)*60+((z%3)-1)*size}
  path.push([eye,r],[eye,r-.001])
}
function update(f,row){
  const [trim,g]=f
  g.index.clearUpdateRanges()
  trim(...row)
}
const sample=list=>list.toSorted((a,b)=>a-b)[list.length>>1]
for(const [kind,g] of geometries().entries()){
  const fixtures=[reference,prepareGlowWindow].map(build=>{const geom=g.clone();return [build(geom),geom]})
  let rows=0
  for(const row of path){
    for(const f of fixtures)update(f,row)
    const [a,b]=fixtures.map(f=>f[1])
    assert.deepEqual(b.drawRange,a.drawRange)
    assert.deepEqual(b.index.updateRanges,a.index.updateRanges)
    assert.equal(b.index.version,a.index.version)
    assert.deepEqual(b.index.array,a.index.array)
    rows+=b.drawRange.count
  }
  const times=[[],[]]
  for(let k=-3;k<17;k++)for(const ix of (k%2?[1,0]:[0,1])){
    const t=process.cpuUsage()
    for(const row of path)update(fixtures[ix],row)
    const {user,system}=process.cpuUsage(t)
    if(k>=0)times[ix].push((user+system)/1000)
  }
  console.log(JSON.stringify({batch:kind?'buildings':'street',lights:g.attributes.position.count,frames:path.length,submitted:rows,
    medianCpuMs:times.map(sample),candidateWins:times[0].filter((v,i)=>v>times[1][i]).length,pairs:times[0].length}))
}
