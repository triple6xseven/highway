import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Scene,Vector3} from 'three'
import {surface as nextSurface} from '../src/surface.js'
import {tougeCourse} from '../src/touge-track.js'

assert(process.argv[2],'usage: node tests/bench-downhill-road-prefix.mjs <baseline checkout>')
const {surface:oldSurface}=await import(pathToFileURL(resolve(process.argv[2],'src/surface.js')))
const binary=await WebAssembly.compile(await readFile(new URL('../public/road.wasm',import.meta.url)))
const stages=[oldSurface,nextSurface].map(make=>{
  const w=new WebAssembly.Instance(binary).exports,scene=new Scene(),road=make(scene,w)
  road.u.valleyRange={value:335}
  return {scene,road,rows:w.rows()}
})
const poses=[],eye=new Vector3()
for(let r=0;r<15;r++)for(let d of [1,-1]){
  const course=tougeCourse(d,r)
  for(let n=0;n<128;n++){
    const s=2400*n/128+.17,r=n%13===0
    poses.push({course,s,r,range:[219,297,335][n%3],x:(n%7-3)*.51,z:r?-4:7})
  }
}
function sample(j){
  let bytes=0,triangles=0
  const {road,scene,rows}=stages[j]
  const start=performance.now()
  for(const p of poses){
    road.u.valleyRange.value=p.range
    road.update(p.s,1,true,false,p.r,p.course,!!j)
    if(j)road.finishMountain(eye.set(p.x,2.4,p.z))
    const {index,drawRange,attributes:{position}}=scene.children[0].geometry
    triangles+=Math.min(index.count,drawRange.count)/3
    bytes+=(position.updateRanges[0]?.count??position.array.length)*4
    position.clearUpdateRanges()
  }
  return {ms:performance.now()-start,bytes,triangles}
}
const times=[[],[]]
let stats,wins=0
for(let round=0;round<19;round++){
  stats=[]
  for(const j of round%2?[1,0]:[0,1])stats[j]=sample(j)
  if(round>=4){
    for(let j=0;j<2;j++)times[j].push(stats[j].ms)
    wins+=+(stats[1].ms<stats[0].ms)
  }
}
console.log(JSON.stringify({poses:poses.length,bytes:stats.map(s=>s.bytes),triangles:stats.map(s=>s.triangles),
  medianMs:times.map(a=>+a.sort((x,y)=>x-y)[a.length>>1].toFixed(2)),wins,comparablePairs:times[0].length}))
