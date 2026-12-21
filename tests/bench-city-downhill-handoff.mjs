import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Group,Scene} from 'three'
import {cityMountainRoutes} from '../src/mountain-contract.js'
import {makeTouge} from '../src/touge-scenery.js'

assert(process.argv[2],'usage: node tests/bench-city-downhill-handoff.mjs <baseline-checkout>')
const {makeTouge:original}=await import(pathToFileURL(resolve(process.argv[2],'src/touge-scenery.js')))
const u=()=>({clock:{value:0},valleyRange:{value:280}})
const seen=[0,0],steps=[0,0],wall=[[],[]]
let bytes=0,sections=0
for(const {index} of cityMountainRoutes){
  const c=[original,makeTouge].map(make=>make(new Scene(),u(),{section:()=>new Group()},index))
  const s=[original,makeTouge].map(make=>make(new Scene(),u(),null,index))
  try{
    // Keep the handoff within the same bounded City cache window. Cold or
    // evicted sections must still take the ordinary path (covered by tests).
    for(let k=1;k<20;k++){
      const station=k*120+60,parts=[]
      for(const j of (index+k)%2?[1,0]:[0,1]){
        const parent=c[j].prepare(station,0,index),t=performance.now()
        let part=false
        while(!part){part=s[j].prepareStep(station,0,20,index);steps[j]++}
        wall[j].push(performance.now()-t)
        if(part.children[0].geometry.attributes.position.array===parent.children[0].geometry.attributes.position.array)seen[j]++
        parts[j]=part
      }
      assert.equal(parts[1].children.length,2)
      assert.deepEqual(parts[0].userData.window,parts[1].userData.window)
      for(let m=0;m<2;m++){
        const [a,b]=parts.map(part=>part.children[m].geometry)
        assert.deepEqual(a.boundingSphere,b.boundingSphere)
        for(const [key,attr] of Object.entries(a.attributes)){
          assert.deepEqual(attr.array,b.attributes[key].array);bytes+=attr.array.byteLength
        }
        assert.deepEqual(a.index?.array,b.index?.array)
        bytes+=a.index?.array.byteLength??0
      }
      sections++
    }
  }finally{for(const draw of [...c,...s])draw.release()}
}
const ms=wall.map(row=>row.sort((a,b)=>a-b))
console.log(JSON.stringify({sections,steps,reusedSources:seen,identicalAttributeAndIndexBytes:bytes,medianPerSectionMs:ms.map(a=>+a[a.length>>1].toFixed(3)),p95PerSectionMs:ms.map(a=>+a[Math.floor(a.length*.95)].toFixed(3))},null,2))
