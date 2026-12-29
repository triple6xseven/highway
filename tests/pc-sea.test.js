import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {makeHorizon} from '../src/horizon.js'
import {attachPcSea,makeRippleTile} from '../src/pc-sea.js'

test('finite-difference ripples run at fixed ticks on 24/60/120 Hz displays; no idle uploads',()=>{
  const runs=[24,60,120].map(hz=>{
    const tile=makeRippleTile(),first=tile.bytes.slice(),storage=tile.bytes
    let steps=0
    for(let i=0;i<=hz*4;i++)steps+=tile.advance(i/hz)
    assert.equal(steps,96);assert.equal(tile.bytes,storage);assert.equal(tile.bytes.length,4096)
    assert.notDeepEqual(first,storage);assert.equal(tile.advance(4),0)
    // A resumed or rewound tab must not integrate time spent in the background.
    assert.equal(tile.advance(NaN),0);assert.equal(tile.advance(60),2);assert.equal(tile.advance(0),0)
    return tile.bytes
  })
  assert.deepEqual(runs[0],runs[1]);assert.deepEqual(runs[0],runs[2])
})

test('switching off or losing sea geometry returns the exact stock material and releases private GPU objects',()=>{
  const scene=new Scene();makeHorizon(scene,{})
  const sea=scene.children.find(x=>x.material.vertexShader.includes('p.z-=204.'))
  const base=sea.material,oldBefore=sea.onBeforeRender,set=attachPcSea(sea,{})
  for(const event of ['switch','geometry']){
    set(false);assert.equal(sea.material,base);assert.equal(sea.onBeforeRender,oldBefore)
    set(true);const pc=sea.material;set(true);assert.equal(sea.material,pc)
    const target=pc.uniforms.pcReflection.value.renderTarget,tex=pc.uniforms.pcRipples.value
    assert.equal(target.width*target.height,256*144);assert.equal(target.samples,0)
    let released=0;for(const owned of [pc,target,tex])owned.addEventListener('dispose',()=>released++)
    if(event==='switch')set(false);else sea.geometry.dispose()
    set(false);assert.equal(released,3);assert.equal(sea.material,base);assert.equal(sea.onBeforeRender,oldBefore)
  }
})

test('independent water effects own only their requested texture or capture target',()=>{
  const scene=new Scene(),u={pcRipplesFx:{value:1},pcCausticsFx:{value:0},pcPlanarFx:{value:0}}
  makeHorizon(scene,u)
  const sea=scene.children.find(x=>x.material.vertexShader.includes('p.z-=204.'))
  const base=sea.material,set=attachPcSea(sea,u)
  set(true)
  const pc=sea.material,uniforms=pc.uniforms
  assert.ok(uniforms.pcRipples.value)
  assert.equal(uniforms.pcReflection.value,null)
  const first=uniforms.pcRipples.value
  let ripplesDisposed=0,capturesDisposed=0
  first.addEventListener('dispose',()=>ripplesDisposed++)
  u.pcCausticsFx.value=1;u.pcRipplesFx.value=0;set(true)
  assert.equal(uniforms.pcRipples.value,first,'both ripple controls share one owner')
  u.pcPlanarFx.value=1;set(true)
  const target=uniforms.pcReflection.value.renderTarget
  target.addEventListener('dispose',()=>capturesDisposed++)
  assert.equal(uniforms.pcRipples.value,first)
  u.pcCausticsFx.value=0;set(true)
  assert.equal(uniforms.pcRipples.value,null)
  assert.equal(ripplesDisposed,1)
  assert.equal(uniforms.pcReflection.value.renderTarget,target)
  u.pcRipplesFx.value=1;u.pcPlanarFx.value=0;set(true)
  assert.equal(sea.material,pc,'mode changes must not rebuild the shader')
  assert.equal(uniforms.pcReflection.value,null)
  assert.equal(uniforms.pcMirrorReady.value,0)
  assert.equal(capturesDisposed,1)
  const second=uniforms.pcRipples.value
  assert.notEqual(second,first)
  let final=0;second.addEventListener('dispose',()=>final++)
  set(false);set(false)
  assert.equal(final,1)
  assert.equal(sea.material,base)
})

test('temporary route park keeps only the material owner, hard disable or geometry loss still disposes it',()=>{
  const scene=new Scene()
  makeHorizon(scene,{})
  const sea=scene.children.find(x=>x.material.vertexShader.includes('p.z-=204.'))
  const base=sea.material,oldBefore=sea.onBeforeRender,set=attachPcSea(sea,{})
  for(const retire of [()=>set(false),()=>sea.geometry.dispose()]){
    set(true)
    const pc=sea.material,tex=pc.uniforms.pcRipples.value,target=pc.uniforms.pcReflection.value.renderTarget
    let materialDisposals=0,textureDisposals=0,targetDisposals=0
    pc.addEventListener('dispose',()=>materialDisposals++)
    tex.addEventListener('dispose',()=>textureDisposals++)
    target.addEventListener('dispose',()=>targetDisposals++)
    set.park();set.park()
    assert.equal(sea.material,base);assert.equal(sea.onBeforeRender,oldBefore)
    assert.equal(materialDisposals,0)
    assert.equal(textureDisposals,1);assert.equal(targetDisposals,1)
    assert.equal(pc.uniforms.pcRipples.value,null);assert.equal(pc.uniforms.pcReflection.value,null)
    assert.equal(pc.uniforms.pcMirrorReady.value,0)
    set(true)
    assert.equal(sea.material,pc,'reuse only the material/program owner')
    assert.notEqual(pc.uniforms.pcRipples.value,tex)
    assert.notEqual(pc.uniforms.pcReflection.value.renderTarget,target)
    set.park()
    retire()
    assert.equal(materialDisposals,1,'hard release drops parked shader')
    assert.equal(sea.material,base)
  }
})
