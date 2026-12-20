import test from 'node:test'
import assert from 'node:assert/strict'
import {roofClearance} from '../src/roof-clearance.js'
import {passes,routePoint,selectPass,tougeLength} from '../src/touge-track.js'

function reference(samples,origin){
  let limit=Infinity
  for(let i=0;i<samples.length;i+=3){
    const dx=samples[i]-origin.x,dz=samples[i+2]-origin.z
    if(dx*dx+dz*dz<225)limit=Math.min(limit,samples[i+1]-origin.y-4)
  }
  return limit
}

test('Roof clearance finds the lower arm of a hairpin across cell boundaries',()=>{
  const samples=new Float32Array([-17,9,-17,-4,18,-16,-31,4,-17,-47,-30,-17])
  const clearance=roofClearance(samples)
  assert.equal(clearance({x:-16,y:3,z:-16}),2)
  assert.equal(clearance({x:-17,y:3,z:-17}),-3)
  assert.equal(clearance({x:100,y:3,z:100}),Infinity)
  assert.equal(roofClearance(new Float32Array([0,5,0]))({x:9,y:0,z:12}),Infinity)
})

test('Spatial roof clearance is exact for every mountain and both shoulders',()=>{
  const point={}
  try{
    for(let pass=0;pass<passes.length;pass++){
      selectPass(pass)
      const samples=new Float32Array((tougeLength/8+1)*3)
      for(let d=0;d<=tougeLength;d+=8){
        routePoint(d,0,point)
        samples.set([point.x,point.y,point.z],d*3/8)
      }
      const clearance=roofClearance(samples)
      for(let d=0;d<=tougeLength;d+=13){
        for(const offset of [-79,-50,-31,-15,0,15,31,50,79]){
          routePoint(d,offset,point)
          assert.equal(clearance(point),reference(samples,point))
        }
      }
    }
  }finally{selectPass(0)}
})
