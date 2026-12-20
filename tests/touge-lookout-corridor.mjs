import assert from 'node:assert/strict'
import {Group} from 'three'
import * as track from '../src/touge-track.js'
import {makeTouge} from '../src/touge-scenery.js'
import {roadCorridor,auditProps} from './road-corridor.js'

const scenes=[]
for(let pass=track.sharedPassCount;pass<track.passes.length;pass++){
  track.selectPass(pass)
  const {length,halfWidth}=track.tougeCourse(1)
  const point=(s,x)=>track.routePoint(s,x,{})
  const scene=new Group(), u={valleyRange:{value:255}}, draw=makeTouge(scene,u)
  const props=[]
  let bytes=0,allFaces=0,maxReach=0,largestChunk=0
  try{
    for(let i=0;i<length/120;i++){
      const s=i*120+60,part=draw.prepare(s,0)
      assert(part,'Missing authored chunk '+i)
      const geometry=part.children[0].geometry
      const {lookouts}=geometry.userData
      const chunkBytes=geometry.index.array.byteLength+Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)
      largestChunk=Math.max(largestChunk,chunkBytes)
      bytes+=chunkBytes
      allFaces+=geometry.index.count/3
      if(!lookouts?.count)continue
      assert(lookouts.start>=0&&lookouts.count%3===0&&lookouts.start%3===0&&
        lookouts.start+lookouts.count<=geometry.index.count,'Invalid marker')
      const positions=geometry.attributes.position.array
      const indices=geometry.index.array.subarray(lookouts.start,lookouts.start+lookouts.count)
      const center=point(s,0)
      for(const i of indices){
        maxReach=Math.max(maxReach,Math.hypot(positions[3*i]-center.x,positions[3*i+1]-center.y,positions[3*i+2]-center.z))
      }
      props.push({name:track.passes[pass][0]+'/'+i,positions,indices})
    }
    assert.equal(u.passStream.resident,length/120)
    assert(props.length>=3,'No recognizable added architecture for route '+pass)
    assert(maxReach<154,'Architecture exceeded conservative chunk distance guard')
    assert(bytes<2100000&&allFaces<75000,'Opaque terrain exceeded the route geometry budget')
    const grid=roadCorridor({min:-length,max:2*length,width:halfWidth,step:.25,point})
    const result=auditProps(grid,props,{top:Infinity})
    scenes.push({pass,name:track.passes[pass][0],chunks:props.length,bytes,largestChunk,
      allFaces,maxReach:Math.round(maxReach*100)/100,...result})
  }finally{draw.release();track.selectPass(0)}
}
assert(scenes.length>=3,'Candidate did not add at least three routes')
console.log(JSON.stringify(scenes,null,2))
if(scenes.some(x=>x.hits>0))process.exitCode=1
