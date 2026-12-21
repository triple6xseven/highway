import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Scene} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {passIndex} from '../src/touge-track.js'

test('City scenery shares baked arrays across viewports but not culling ranges, GPU owners or route state',()=>{
  const prior=passIndex
  const views=Array.from({length:3},()=>makeTouge(new Scene(),{valleyRange:{value:280}},
    {section:()=>new Group()},0))
  try{
    for(const route of [4,2]){
      const from=views[0].prepare(60,0,route)
      const second=views[1].prepare(60,0,route)
      const a=from.children[0].geometry,b=second.children[0].geometry
      const lightA=from.children[1].geometry,lightB=second.children[1].geometry
      for(const [first,other] of [[a,b],[lightA,lightB]]){
        assert.notEqual(first,other)
        assert.notEqual(first.boundingSphere,other.boundingSphere)
        for(const [kind,attribute] of Object.entries(first.attributes)){
          const copy=other.attributes[kind]
          assert.notEqual(attribute,copy)
          assert.equal(attribute.array,copy.array)
        }
        if(first.index){
          assert.notEqual(first.index,other.index)
          assert.equal(first.index.array,other.index.array)
        }
      }
      assert.equal(from.userData.window,second.userData.window)
      a.setDrawRange(6,9)
      assert.notDeepEqual(a.drawRange,b.drawRange)
      let secondDisposed=false
      b.addEventListener('dispose',()=>{secondDisposed=true})
      views[0].release()
      assert.equal(secondDisposed,false)
      const revisited=views[2].prepare(60,0,route)
      assert.equal(revisited.children[0].geometry.attributes.position.array,b.attributes.position.array)
      assert.equal(passIndex,prior)
    }
  }finally{views.forEach(v=>v.release())}
})

test('unrelated City sections evict an old source instead of pinning every visited route',()=>{
  const stream=makeTouge(new Scene(),{valleyRange:{value:280}},
    {section:()=>new Group()},0)
  try{
    const first=stream.prepare(60,0,4)
    const original=first.children[0].geometry.attributes.position.array
    stream.release()
    // 20 sections of a different valley exceed the 16-entry cap even if
    // their compressed attribute arrays all happen to fit the byte budget.
    for(let i=0;i<20;i++)assert(stream.prepare(i*120+60,0,5))
    stream.release()
    const returned=stream.prepare(60,0,4)
    const fresh=returned.children[0].geometry.attributes.position.array
    assert.notEqual(fresh,original,'the source should have been evicted')
    assert.deepEqual(fresh,original,'a fresh rebuild is visually identical')
  }finally{stream.release()}
})

test('standalone can borrow a warm City mountainside, never its summit or its deck',()=>{
  const uniforms=()=>({clock:{value:0},valleyRange:{value:280}})
  const city=makeTouge(new Scene(),uniforms(),{section:()=>new Group()},9)
  const solo=makeTouge(new Scene(),uniforms(),null,9)
  try{
    const cityGate=city.prepare(60,0,9),soloGate=solo.prepare(60,0,9)
    assert.notDeepEqual(soloGate.children[0].geometry.attributes.position.array,
      cityGate.children[0].geometry.attributes.position.array,'summit apron and standalone entry differ')
    const warmed=city.prepare(180,0,9)
    const borrowed=solo.prepareStep(180,0,20,9)
    assert(borrowed,'a cache hit completes without any generator work units')
    assert.equal(borrowed.children.length,2)
    assert.equal(warmed.children.length,3)
    const [a,b]=[warmed,borrowed].map(group=>group.children[0].geometry)
    assert.equal(a.attributes.position.array,b.attributes.position.array)
    assert.notEqual(a.attributes.position,b.attributes.position)
    a.setDrawRange(3,3);assert.notDeepEqual(a.drawRange,b.drawRange)
    let disposed=false
    b.addEventListener('dispose',()=>{disposed=true})
    city.release()
    assert.equal(disposed,false)
    solo.release()
    assert.equal(disposed,true)
  }finally{city.release();solo.release()}
})
