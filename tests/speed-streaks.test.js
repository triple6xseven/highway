import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Object3D,Scene} from 'three'
import {makeEffects} from '../src/effects.js'

function effects(rival=false){
  const scene=new Scene(),hero=new Object3D()
  hero.userData.exhaust=[[.3,.4,.5]]
  const fx=makeEffects(scene,rival)
  const [plume,sparks,rush]=scene.children
  const show=({kmh=160,nitro=0,city=false,menu=false,reduced=false,eco=false}={})=>
    fx.update(hero,{v:kmh/3.6,s:1500,nitro,airY:0,pitch:0,roll:0,azimuth:city?0:undefined},
      1/60,false,reduced,menu,eco)
  return {plume,sparks,rush,show}
}

test('peripheral speed streaks stay sparse in coast and reserve density for nitro',()=>{
  const {rush,show}=effects()
  show({kmh:80})
  assert.equal(rush.visible,false)
  show()
  assert.equal(rush.visible,true)
  assert.equal(rush.geometry.instanceCount,20)
  assert(rush.material.uniforms.speed.value>0&&rush.material.uniforms.speed.value<.08)
  const streetWind=rush.material.uniforms.speed.value
  show({nitro:1})
  assert.equal(rush.geometry.instanceCount,80)
  assert(rush.material.uniforms.speed.value>streetWind*8)
  show({nitro:1,eco:true})
  assert.equal(rush.geometry.instanceCount,52)
  show({nitro:5})
  assert.equal(rush.geometry.instanceCount,rush.geometry.attributes.scatter.count)
  assert.equal(rush.material.uniforms.rushBoost.value,1)
  show({nitro:-1})
  assert.equal(rush.geometry.instanceCount,20)
  assert.equal(rush.material.uniforms.rushBoost.value,0)
  show({eco:true,city:true})
  assert.equal(rush.geometry.instanceCount,12)
})

test('menu, reduced motion and rival cars do not render screen streaks',()=>{
  const {rush,plume,sparks,show}=effects()
  show({nitro:1})
  assert.equal(plume.visible,true)
  assert.equal(sparks.visible,true)
  show({nitro:1,reduced:true})
  assert.equal(rush.visible,false)
  assert.equal(plume.visible,true)
  assert.equal(sparks.visible,false)
  show({nitro:1,menu:true})
  assert.equal(rush.visible,false)
  assert.equal(effects(true).rush,undefined)
})
