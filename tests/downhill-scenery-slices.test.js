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
      const api={anchor(s,out){if(out)route.point(s,0,out);return route.grade(s)},glow(){},tri(){indices+=3},box(){indices+=36;verts+=8},v(){return verts++},
        band(a,b){indices+=(b-a)/2*6},isTunnel:course.tunnel}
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

test('a complete ridge can trim and rebuild a missing section without rebuilding its neighbours',()=>{
  // Each completed part owns its final bytes; writing the missing summit
  // after a full ridge, or abandoning it part-way, cannot mutate the rest.
  for(const route of [5,14]){
    const u={clock:{value:0},valleyRange:{value:270}}
    const draw=makeTouge(new Scene(),u,null,route)
    try{
      const parts=Array.from({length:20},(_,i)=>draw.prepare(i*120+60,0,route))
      const [gate,neighbour]=parts
      const neighbourBytes=neighbour.children[0].geometry.attributes.position.array.slice()
      assert.equal(u.passStream.resident,20)
      assert.equal(draw.prepareStep(60,0,20,route),null)
      assert.equal(draw.trim(),true)
      assert.equal(u.passStream.resident,19)
      assert.equal(draw.prepareStep(60,0,20,route),false)
      draw.discard()
      let restored
      do{restored=draw.prepareStep(60,0,20,route)}while(restored===false)
      assert.equal(u.passStream.resident,20)
      assert.equal(u.passStream.built,21)
      assert.deepEqual(restored.userData.window,gate.userData.window)
      for(let i=0;i<2;i++){
        const [g,h]=[restored,gate].map(part=>part.children[i].geometry)
        assert.deepEqual(g.boundingSphere,h.boundingSphere)
        for(const key of Object.keys(g.attributes))assert.deepEqual(g.attributes[key].array,h.attributes[key].array)
        assert.deepEqual(g.index?.array,h.index?.array)
      }
      assert.deepEqual(neighbour.children[0].geometry.attributes.position.array,neighbourBytes)
    }finally{draw.release()}
  }
})
