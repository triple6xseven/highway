import test from 'node:test'
import assert from 'node:assert/strict'
import {climbs,approach,crest,end} from '../src/city/climbs.js'
import {City} from '../src/city/drive.js'
import {mountainSampler,tougeLength} from '../src/touge-track.js'
import {roadData,prepareRoadData,ridgePoint,summitSpeed} from '../src/city/ridge-road.js'

function allocations(t){
  const n={route:0,city:0}
  const F64=Float64Array,F32=Float32Array
  t.mock.method(globalThis,'Float64Array',class extends F64{
    constructor(...args){super(...args);if(args[0]===2*tougeLength+1)n.route++}
  })
  t.mock.method(globalThis,'Float32Array',class extends F32{
    constructor(...args){super(...args);if(args[0]===(end/2+1)*7)n.city++}
  })
  return n
}

test('Summit entry reuses the chooser’s partially integrated centreline',async t=>{
  const game=new City(1),count=allocations(t),g=climbs[6],warm=prepareRoadData(g)
  for(let i=0;i<12;i++)assert.equal(warm.next().done,false)
  assert.deepEqual(count,{route:2,city:0})
  assert.equal(game.startRidge(g,1),true,'same Summit action as the City map')
  assert.equal(game.portalStart,true)
  assert.equal(game.player.v,summitSpeed)
  const pose=ridgePoint(g,crest+9,-2.45)
  assert.deepEqual(count,{route:2,city:1},'no second pair of route arrays during immediate entry')
  assert.deepEqual(warm.next(),{done:true,value:roadData(g)})
  const ref=await import('../src/city/ridge-road.js?entry-reference')
  assert.deepEqual(pose,ref.ridgePoint(g,crest+9,-2.45))
  assert.deepEqual(roadData(g),ref.roadData(g))
})

test('the first driver can finish a partly written road profile shared by two previews',async t=>{
  const count=allocations(t),g=climbs[9],left=prepareRoadData(g),right=prepareRoadData(g)
  for(let i=0;!count.city&&i<80;i++)assert.equal(left.next().done,false)
  assert.deepEqual(count,{route:2,city:1})
  for(let i=0;i<12;i++)assert.equal(right.next().done,false)
  left.return()
  const profile=roadData(g)
  assert.deepEqual(count,{route:2,city:1},'another warm view or quick drive may not recreate the arrays')
  assert.deepEqual(right.next(),{done:true,value:profile})
  assert.deepEqual(profile,(await import('../src/city/ridge-road.js?profile-reference')).roadData(g))
})

test('canceling the last preview releases its partial table without publishing it',()=>{
  const g=climbs[2],a=prepareRoadData(g),b=prepareRoadData(g)
  assert.equal(a.next().done,false)
  assert.equal(b.next().done,false)
  a.return();b.return()
  const retry=prepareRoadData(g)
  let steps=0
  while(!retry.next().done)steps++
  assert(steps>45,'the canceled cold route and profile restart from scratch')
  assert(roadData(g).data.every(Number.isFinite))
})


test('every rapid-entry ramp and summit apron preserves its wrapped tangent and local grade',()=>{
  for(const g of climbs){
    const sampler=mountainSampler(g.index),path=roadData(g)
    const cap=-sampler.grade(0),slope=-sampler.grade(tougeLength)*approach
    for(let d=0;d<=end;d+=2){
      if(d>=approach&&d<=crest)continue
      const i=d/2*7,a=sampler.heading(d<approach?tougeLength:0)
      assert.equal(path.data[i+3],Math.fround(-g.dir*Math.sin(a)))
      assert.equal(path.data[i+4],Math.fround(g.dir*Math.cos(a)))
      let grade,curvature
      if(d<approach){
        const f=d/approach
        grade=(66*f*(1-f)+slope*f*(3*f-2))/approach
        curvature=(66*(1-2*f)+slope*(6*f-2))/(approach*approach)
      }else{
        const t=Math.min(1,(d-crest)/12)
        grade=cap*(1-t)
        curvature=t<1?-cap/12:0
      }
      assert.equal(path.data[i+5],Math.fround(grade))
      assert.equal(path.data[i+6],Math.fround(curvature))
    }
  }
})
