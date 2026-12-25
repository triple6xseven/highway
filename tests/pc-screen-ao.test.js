import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,UnsignedByteType,HalfFloatType} from 'three'
import {makeLens} from '../src/lens.js'
import {makeScreenAO} from '../src/screen-ao.js'

test('AO is desktop opt-in only, consumes the real single-sample depth texture, and retires it when disabled',()=>{
  let selected,passes=[],invalidations=0
  const gl={getExtension:()=>({}),invalidateFramebuffer(){invalidations++},DEPTH_ATTACHMENT:1}
  const renderer={getContext:()=>gl,capabilities:{maxSamples:4},info:{reset(){}},
    setRenderTarget(target){selected=target},
    render(){passes.push({target:selected,depth:selected?.depthTexture,samples:selected?.samples,type:selected?.texture.type})}}
  const view=new PerspectiveCamera(60,2,.1,80)
  const lens=makeLens(renderer),mobile=makeLens(renderer,{mobileSafePc:true})
  function draw(lens,pc,ao,interior){
    passes=[];invalidations=0
    lens.resize(1600,800,'ultra','auto',pc,ao)
    assert.equal(lens.ambientActive(),false)
    lens.draw(null,view,0,interior)
    return {scene:passes[0],passCount:passes.length,invalidations,active:lens.ambientActive()}
  }
  for(const l of [lens,mobile]){
    const stock=draw(l,false,true)
    assert.equal(stock.scene.depth,null);assert.equal(stock.scene.samples,4)
    assert.equal(stock.scene.type,UnsignedByteType);assert.equal(stock.passCount,4)
    assert.equal(stock.invalidations,1);assert.equal(stock.active,false)
  }
  const ordinary=draw(lens,true,false)
  assert.equal(ordinary.scene.samples,0);assert.equal(ordinary.scene.depth,null)
  assert.equal(ordinary.scene.type,HalfFloatType);assert.equal(ordinary.passCount,4)
  assert.equal(ordinary.active,false)
  const enabled=draw(lens,true,true)
  assert(enabled.scene.depth.isDepthTexture)
  assert.equal(enabled.scene.samples,0);assert.equal(enabled.scene.type,HalfFloatType)
  assert.equal(enabled.passCount,5);assert.equal(enabled.invalidations,0);assert.equal(enabled.active,true)
  assert.deepEqual([passes[1].target.width,passes[1].target.height],[800,400])
  const skip=draw(lens,true,true,()=>{})
  assert.equal(skip.passCount,4);assert.equal(skip.invalidations,1);assert.equal(skip.active,false)
  const disabled=draw(lens,true,false)
  assert.equal(disabled.scene.depth,null);assert.equal(disabled.passCount,4);assert.equal(disabled.active,false)
  const restored=draw(lens,true,true)
  assert.equal(restored.scene.depth,enabled.scene.depth)
  lens.shrink();assert.equal(lens.ambientActive(),false)
  const phone=draw(mobile,true,true)
  assert.equal(phone.scene.type,UnsignedByteType);assert.equal(phone.scene.samples,0)
  assert.equal(phone.scene.depth,null);assert.equal(phone.passCount,4)
  assert.equal(phone.active,false)
  lens.releaseGPU();mobile.releaseGPU()
})

test('the AO pass dimensions never exceed one-quarter of the scene or its fixed pixel ceiling',()=>{
  const ao=makeScreenAO()
  for(const [w,h] of [[640,360],[3000,1393],[8000,4000],[960,1920]]){
    ao.resize(w,h)
    assert(ao.buffer.width*ao.buffer.height<=600000)
    assert(ao.buffer.width*ao.buffer.height<=w*h/4)
    assert(ao.buffer.width>=1&&ao.buffer.height>=1)
  }
  ao.releaseGPU()
})
