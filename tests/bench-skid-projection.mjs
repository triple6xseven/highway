import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {makeSkid} from '../src/skid.js'
import {mountainRibbon,tougeCourse} from '../src/touge-track.js'

// Supply an unmodified checkout with its dependencies. Focus on the effect
// update itself: moving the two-row fixture ribbon isn't part of the timer.
const root=process.argv[2]
assert(root,'node tests/bench-skid-projection.mjs BASELINE_CHECKOUT')
const oldSkid=await import(pathToFileURL(resolve(root,'src/skid.js')))
const oldRoad=await import(pathToFileURL(resolve(root,'src/touge-track.js')))
function setup(makeSkid,mountainRibbon,tougeCourse,history){
  const scene=new Scene(),ribbon=mountainRibbon(new Float32Array(20),2,2,true)
  const at=(d,x,v)=>ribbon.at(d,x,v)
  if(history)at.history=ribbon.atHistory
  const draw=makeSkid(scene,at),p={}
  const frames=Array.from({length:300},(_,i)=>({s:392+i*.63,x:.72*Math.sin(i*.07),v:37,yaw:.33*Math.cos(i*.16),
    airY:0,slip:i%96<70?.43+.18*Math.sin(i*.14):0,impact:i%123===82?.85:0}))
  return ()=>{
    let time=0
    for(const id of [4,8,10])for(const direction of [1,-1]){
      const course=tougeCourse(direction,id)
      for(let i=0;i<frames.length;i++){
        Object.assign(p,frames[i]);ribbon.update(p.s,course,i%113>90)
        const start=performance.now()
        draw(p,1/60,i%80<40?.44:0,true,i%80>39,false)
        time+=performance.now()-start
        for(const m of scene.children)for(const a of Object.values(m.geometry.attributes))a.clearUpdateRanges()
      }
    }
    return time
  }
}
const run=[setup(oldSkid.makeSkid,oldRoad.mountainRibbon,oldRoad.tougeCourse,false),setup(makeSkid,mountainRibbon,tougeCourse,true)]
const times=[[],[]]
for(let i=0;i<13;i++)for(const n of i%2?[1,0]:[0,1]){
  const t=run[n]()
  if(i>=2)times[n].push(t)
}
const median=values=>values.toSorted((a,b)=>a-b)[values.length>>1]
console.log(JSON.stringify({framesPerSample:1800,pairs:11,medianMs:times.map(median),
  pairedPercent:(median(times[1].map((t,i)=>t/times[0][i]))-1)*100}))
