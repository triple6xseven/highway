import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Scene,Vector3} from 'three'
import {makeEffects} from '../src/effects.js'

function rig(){
  const scene=new Scene(),hero=new Object3D(),body=new Object3D(),fx=makeEffects(scene)
  body.position.y=.347;hero.add(body)
  hero.userData.exhaust=[[.59,.22,2.29],[-.59,.22,2.29]]
  const p={s:1500,v:27.8,gear:2,nitro:0,boost:0,airY:0,pitch:0,roll:0},[plume,sparks,rush]=scene.children
  const u=plume.material.uniforms
  const tick=(dt=1/60,{reset=false,suppress=false,preview=false,menu=false,reduced=false,fp=false}={})=>
    fx.update(hero,p,dt,fp,reduced,menu,false,0,preview,p.nitro,reset,suppress)
  return {scene,hero,body,p,fx,u,tick,plume,sparks,rush}
}
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} vs ${b}`)

test('boost starts a fresh finite propagation front, including after a long inactive clock',()=>{
  const a=rig();for(let i=0;i<180;i++)a.tick()
  a.p.nitro=1;a.tick()
  assert(a.plume.visible&&a.sparks.visible)
  near(a.u.emissionAge.value,1/60);near(a.u.particleAge.value,1/60)
  const old=a.plume.geometry,scatter=a.sparks.geometry.attributes.scatter.array
  for(let i=0;i<59;i++)a.tick()
  near(a.u.emissionAge.value,1);near(a.u.particleAge.value,1)
  a.p.nitro=.1;a.tick()
  assert(a.sparks.visible,'existing hot particles fade during the physical decay')
  near(a.u.particleRelease.value,1/60)
  a.p.nitro=0;a.tick()
  assert(!a.plume.visible&&!a.sparks.visible);near(a.u.emissionAge.value,0)
  a.p.nitro=1;a.tick()
  near(a.u.emissionAge.value,1/60);near(a.u.particleAge.value,1/60)
  assert.equal(a.plume.geometry,old);assert.equal(a.sparks.geometry.attributes.scatter.array,scatter)
  assert.equal(a.scene.children.length,3,'no additional draw or pool')
  for(const shader of [a.sparks.material.vertexShader]){
    assert.match(shader,/particleAge/);assert.match(shader,/particleRelease/)
  }
})

test('same elapsed time yields the same birth front and resets on warp, car replacement and retirement',()=>{
  const traces=[]
  for(const hz of [30,60,120]){
    const a=rig();a.p.nitro=1
    for(let i=0;i<hz/5;i++)a.tick(1/hz)
    traces.push([a.u.emissionAge.value,a.u.particleAge.value]);near(traces.at(-1)[0],.2)
    a.tick(1/hz,{reset:true});near(a.u.emissionAge.value,1/hz)
    a.p.nitro=0;a.p.boost=.8;a.tick();a.tick()
    a.p.boost=0;a.tick(1/hz,{reset:true})
    assert(!a.plume.visible,'warp must not manufacture a shift flame from the old driver state')
    a.p.nitro=1;a.tick();a.fx.retire();assert(!a.plume.visible&&!a.sparks.visible)
    a.tick(1/hz,{suppress:true});near(a.u.emissionAge.value,0);assert(!a.plume.visible)
    a.tick(1/hz);near(a.u.emissionAge.value,1/hz)
    a.tick(1/hz,{fp:true});near(a.u.emissionAge.value,0);assert(!a.plume.visible)
    a.tick(1/hz,{reduced:true});near(a.u.emissionAge.value,0);assert(a.plume.visible&&!a.sparks.visible)
  }
  for(const row of traces)row.forEach((v,i)=>near(v,traces[0][i]))
})

test('the actual interpolated suspension moves the nozzle without advancing particle time',()=>{
  const a=rig();a.p.nitro=1;a.tick()
  a.body.position.set(.03,.41,-.04);a.body.rotation.set(.16,.02,-.11)
  a.hero.position.set(1,2,3);a.hero.rotation.set(.1,.4,.03)
  const age=a.u.emissionAge.value
  a.fx.attach(a.hero,a.p)
  const expected=new Vector3().fromArray(a.hero.userData.exhaust[0]);expected.y-=.347
  expected.applyQuaternion(a.body.quaternion).add(a.body.position)
  assert(a.u.pipes.value[0].distanceTo(expected)<1e-8)
  assert.deepEqual(a.plume.position.toArray(),a.hero.position.toArray())
  assert.deepEqual(a.plume.quaternion.toArray(),a.hero.quaternion.toArray())
  near(a.u.emissionAge.value,age)
})

test('a reused driver cannot carry an old plume into a new car or neutral Garage preview',()=>{
  const a=rig();a.p.nitro=1;for(let i=0;i<30;i++)a.tick()
  const next=new Object3D();next.userData.exhaust=[[1,.24,.53]];next.userData.exhaustSide=1
  a.fx.update(next,a.p,1/60,false,false,false,true)
  near(a.u.emissionAge.value,1/60);assert.equal(a.plume.geometry.instanceCount,1)
  assert.equal(a.u.pipeSide.value,1)
  next.userData.nitroLook={color:0,effect:'stars'}
  a.p.nitroDemo=true
  a.fx.update(next,a.p,1/60,false,false,true,true,0,true)
  near(a.u.emissionAge.value,1/60);assert.equal(a.u.nitroShape.value,4);assert.equal(a.u.nitroTint.value,1)
  assert.deepEqual(a.u.nitroColor.value.toArray(),[0,0,0])
  a.p.nitroDemo=false
  a.fx.update(next,a.p,1/60,false,false,true,true,0,true)
  near(a.u.emissionAge.value,0);assert.equal(a.u.nitroShape.value,0);assert.equal(a.u.tech.value,0)
  a.fx.update(next,a.p,NaN,false,false,false,true)
  near(a.u.emissionAge.value,0)
  a.fx.update(next,a.p,-10,false,false,false,true)
  near(a.u.emissionAge.value,0)
})
