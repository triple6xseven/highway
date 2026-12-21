import test from 'node:test'
import assert from 'node:assert/strict'
import {paintLookoutSteps,lookoutStyles} from '../src/touge-lookouts.js'
import {makeTouge} from '../src/touge-scenery.js'
import {Scene} from 'three'
import {mountainSampler,tougeCourse} from '../src/touge-track.js'

test('hidden-stream preparation yields inside the heavy authored landscapes, not just before the entire section',()=>{
  let split=0
  for(let index=9;index<=14;index++){
    let max=0,whole=0
    const route=mountainSampler(index),course=tougeCourse(1,index)
    for(let start=0;start<2400;start+=120){
      let indices=0,next=1536,prev=0,verts=0
      const api={anchor(){},glow(){},tri(){indices+=3},box(){indices+=36;verts+=8},v(){return verts++},
        band(a,b){indices+=(b-a)/2*6},routePoint:route.point,tougeGrade:route.grade,isTunnel:course.tunnel}
      const job=paintLookoutSteps(lookoutStyles[index],start,start+120,course.halfWidth/5.2,api,()=>{
        if(indices<next)return false
        next=indices+1536;return true
      })
      for(let step=job.next();;step=job.next()){
        max=Math.max(max,indices-prev)
        prev=indices
        if(step.done)break
        split++
      }
      whole=Math.max(whole,indices)
    }
    assert(max<=3400,`route ${index} authored ${max} indices without a checkpoint`)
    if(index>=11)assert(max<.7*whole,`route ${index} still emits a whole dense section at once`)
  }
  assert(split>50)
})

test('abandoning a partially written authored chunk cannot contaminate the next ride',()=>{
  const uniforms=()=>({clock:{value:0},valleyRange:{value:270}})
  const a=makeTouge(new Scene(),uniforms(),null,11)
  const b=makeTouge(new Scene(),uniforms(),null,12)
  try{
    // Sunline owns its shoulders, so the first few resumes are inside the art.
    for(let i=0;i<4;i++)assert.equal(a.prepareStep(1020,0,20,11),false)
    a.discard()
    for(const [route,station] of [[12,60],[11,1020],[14,540]]){
      const expected=b.prepare(station,0,route)
      let actual
      do{actual=a.prepareStep(station,0,20,route)}while(actual===false)
      assert.deepEqual(actual.userData.window,expected.userData.window)
      for(let i=0;i<2;i++){
        const [g,h]=[actual,expected].map(part=>part.children[i].geometry)
        for(const key of Object.keys(g.attributes))assert.deepEqual(g.attributes[key].array,h.attributes[key].array)
        assert.deepEqual(g.index?.array,h.index?.array)
        assert.deepEqual(g.boundingSphere,h.boundingSphere)
      }
    }
  }finally{a.release();b.release()}
})
