import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Object3D,Scene} from 'three'
import {makeEffects} from '../src/effects.js'

function effects(rival=false){
  const scene=new Scene(),hero=new Object3D()
  hero.userData.exhaust=[[.3,.4,.5]]
  const fx=makeEffects(scene,rival)
  const [plume,sparks,rush]=scene.children
  const player={s:1500,airY:0,pitch:0,roll:0}
  const show=({kmh=160,nitro=0,city=false,menu=false,reduced=false,eco=false,fp=false,cue=nitro}={})=>{
    Object.assign(player,{v:kmh/3.6,nitro,azimuth:city?0:undefined})
    fx.update(hero,player,1/60,fp,reduced,menu,eco,0,false,cue)
  }
  return {plume,sparks,rush,show}
}

test('normal peripheral airflow stays sparse; boost needs no extra bars or low-speed quad draw',()=>{
  const {rush,plume,sparks,show}=effects()
  show({kmh:80})
  assert.equal(rush.visible,false)
  show({kmh:80,nitro:1})
  assert.equal(rush.visible,false)
  assert.equal(plume.visible,true)
  assert.equal(sparks.geometry.instanceCount,24)
  show()
  assert.equal(rush.visible,true)
  assert.equal(rush.geometry.instanceCount,20)
  const streetWind=rush.material.uniforms.speed.value
  assert(streetWind>0&&streetWind<.08)
  show({nitro:1})
  assert.equal(rush.geometry.instanceCount,20)
  assert.equal(rush.material.uniforms.speed.value,streetWind)
  show({nitro:1,eco:true})
  assert.equal(rush.geometry.instanceCount,12)
  assert.equal(sparks.geometry.instanceCount,8)
  show({nitro:5,cue:.2})
  assert.equal(plume.material.uniforms.ignition.value,1)
  assert.equal(rush.geometry.instanceCount,rush.geometry.attributes.scatter.count)
  show({nitro:5,cue:0})
  assert.equal(plume.material.uniforms.ignition.value,0,'a reset lens cue cannot retrigger held physical boost')
  show({nitro:-1,cue:.3})
  assert.equal(plume.visible,false)
  assert.equal(plume.material.uniforms.ignition.value,0)
  assert.equal(rush.material.uniforms.speed.value,streetWind)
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
  assert.equal(plume.material.uniforms.tech.value,0)
  assert.equal(sparks.visible,false)
  show({nitro:1,fp:true,kmh:80,cue:.3})
  assert.equal(plume.visible,false)
  assert.equal(sparks.visible,false)
  assert.equal(rush.visible,false)
  assert.equal(plume.material.uniforms.ignition.value,0)
  show({nitro:1,menu:true})
  assert.equal(rush.visible,false)
  assert.equal(effects(true).rush,undefined)
})
