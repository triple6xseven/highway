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
