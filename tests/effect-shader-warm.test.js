import test from 'node:test'
import assert from 'node:assert/strict'
import {createEffectShaderWarm} from '../src/effect-shader-warm.js'

function harness(){
  const trace=[],live=new Set(),variants=new Map(),ids=new Map()
  const env={now:1,extension:true,lost:false}
  const queue=createEffectShaderWarm({
    enabled:()=>env.extension,
    lost:()=>env.lost,
    clock:()=>env.now,
    owns(p){assert(!env.lost,'Do not inspect a lost GL generation');return live.has(p)},
    link(mesh){
      assert(!env.lost,'Do not link without a live GL generation')
      trace.push(['link',mesh.name])
      return variants.get(mesh.name)()
    }
  })
  function program(name,readiness=()=>true,reflection=()=>{}){
    const p={
      isReady(){assert(!env.lost);trace.push(['poll',name]);return readiness()},
      getUniforms(){assert(!env.lost);trace.push(['uniforms',name]);return reflection()}
    }
    live.add(p)
    return p
  }
  function steps(names,count=12){
    const meshes=names.map(name=>{
      if(!ids.has(name))ids.set(name,{name})
      return ids.get(name)
    })
    for(let i=0;i<count;i++){
      env.now+=16
      const start=trace.length
      queue.step(meshes)
      const gpu=trace.slice(start).filter(([kind])=>kind==='link'||kind==='uniforms')
      assert(gpu.length<=1,'Only one optional GPU link or reflection per application frame')
    }
  }
  function did(kind){
    return trace.filter(([label])=>label===kind).map(([,name])=>name)
  }
  return {trace,live,variants,env,queue,program,steps,did}
}

test('Optional FX prewarm never starts without parallel shader compile support',()=>{
  const h=harness(),p=h.program('rain')
  h.variants.set('rain',()=>[p])
  h.env.extension=false
  h.steps(['rain'],24)
  assert.deepEqual(h.trace,[])
  h.env.extension=true
  h.steps(['rain'])
  assert.deepEqual(h.did('link'),['rain'])
  assert.deepEqual(h.did('uniforms'),['rain'])
})

test('A pending link defers reflection until completion, and shared programs reflect only once',()=>{
  const h=harness()
  let ready=false
  const p=h.program('shared',()=>ready)
  h.variants.set('rain',()=>[p,p])
  h.variants.set('spray',()=>[p])
  h.steps(['rain','spray','rain'],6)
  assert(h.did('poll').length>0,'The extension is polled before slow reflection')
  assert.deepEqual(h.did('uniforms'),[])
  ready=true
  h.steps(['rain','spray','rain'],12)
  assert.deepEqual(h.did('link').sort(),['rain','spray'])
  assert.deepEqual(h.did('uniforms'),['shared'])
})

test('An abandoned or restored context does not poll stale driver handles',()=>{
  const h=harness()
  let p=h.program('old',()=>false)
  h.variants.set('rain',()=>[p])
  h.steps(['rain'],4)
  assert(h.did('poll').includes('old'))
  const start=h.trace.length
  h.env.lost=true
  h.steps(['rain'],4)
  assert.deepEqual(h.trace.slice(start),[])
  h.live.clear()
  h.queue.reset()
  p=h.program('restored')
  h.env.lost=false
  h.steps(['rain'])
  assert(!h.trace.slice(start).some(([,name])=>name==='old'))
  assert.deepEqual(h.did('uniforms'),['restored'])

  const retired=h.program('retired')
  h.variants.set('spray',()=>[retired])
  h.steps(['rain','spray'],1)
  assert(h.did('link').includes('spray'))
  h.live.delete(retired)
  h.steps(['rain','spray'])
  assert(!h.trace.some(([,name])=>name==='retired'))
})

test('Deadline abandons a driver that never signals completion without retrying its mesh',()=>{
  const h=harness()
  const p=h.program('slow',()=>false)
  h.variants.set('rain',()=>[p])
  h.steps(['rain'],5)
  assert(h.did('poll').length>0)
  const rows=h.trace.length
  h.env.now+=10000
  h.steps(['rain'],5)
  assert.deepEqual(h.trace.slice(rows),[])
})

test('An optional link or reflection failure does not retry indefinitely or abort other FX',()=>{
  const h=harness(),bad=h.program('bad',undefined,()=>{throw Error('Driver reflection fixture')})
  const good=h.program('good')
  h.variants.set('fail-link',()=>{throw Error('Driver link fixture')})
  h.variants.set('fail-reflect',()=>[bad])
  h.variants.set('clear',()=>[good])
  h.steps(['fail-link','fail-reflect','clear'],16)
  assert.deepEqual(h.did('link').sort(),['clear','fail-link','fail-reflect'])
  assert.deepEqual(h.did('uniforms').sort(),['bad','good'])
})

test('A loss reported by the completion query prevents reflection until the next generation',()=>{
  const h=harness()
  let p=h.program('old',()=>{h.env.lost=true;return true})
  h.variants.set('rain',()=>[p])
  h.steps(['rain'],4)
  assert.deepEqual(h.did('poll'),['old'])
  assert.deepEqual(h.did('uniforms'),[])
  h.env.lost=false
  h.live.clear()
  p=h.program('restored')
  h.steps(['rain'])
  assert.deepEqual(h.did('uniforms'),['restored'])
})

test('An effect removed from the current view cannot perform deferred reflection',()=>{
  const h=harness()
  const p=h.program('hidden')
  const q=h.program('visible')
  h.variants.set('rain',()=>[p])
  h.variants.set('spray',()=>[q])
  h.steps(['rain'],1)
  h.steps(['spray'])
  assert(!h.trace.some(([,name])=>name==='hidden'))
  assert.deepEqual(h.did('uniforms'),['visible'])
})
