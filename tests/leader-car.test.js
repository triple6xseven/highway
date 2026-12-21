import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene} from 'three'
import {leaderCar} from '../src/leader-car.js'
import {makeCar} from '../src/cars.js'

class Element {
  constructor(){this.children=[];this.dataset={};this.style={};this.attr={}}
  append(...children){for(const c of children){c.remove();c.parentNode=this;this.children.push(c)}}
  remove(){if(!this.parentNode)return;const i=this.parentNode.children.indexOf(this);this.parentNode.children.splice(i,1);this.parentNode=null}
  setAttribute(name,value){this.attr[name]=value}
}
const mesh=car=>car.children[0].children[0]
const input={x:0,z:0}
function live(variant,reference,metric='time',distance=9){
  return {variant,metric,gap:distance,separation:distance,a:distance,b:0,x:0,z:-distance,altitude:0,
    rack:{frontSpin:.5,rearSpin:1},steer:.25,roll:.1,brake:.17,airPitch:.2,azimuth:.1,tape:{reference,leader:{name:reference?'Practice':'World '+variant}}}
}
function bench(t){
  const root=new Element(), stats={ghostPrep:0,ghostMs:0,ghosts:0,mask:0,carMs:0}
  const camera=new PerspectiveCamera(60,2,.1,500)
  camera.position.set(0,2,8)
  camera.updateMatrixWorld()
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{
    createElement(tag){return tag==='canvas'?{getContext:()=>({fillText(){}})}:new Element()},
    getElementById(id){assert.equal(id,'hud');return root}
  }})
  const ghost=leaderCar({rideStats:stats},camera)
  t.after(()=>{ghost.dispose();if(descriptor)Object.defineProperty(globalThis,'document',descriptor);else delete globalThis.document})
  const world=new Scene()
  const paint=(time,drift,scene=world,pose)=>ghost.draw(scene,time?{...time,other:drift}:drift,input,pose,900,450)
  const shape=(car,n)=>{
    const compare=makeCar(0xff3721,'hero',n)
    try{
      assert.equal(mesh(car).geometry,mesh(compare).geometry)
      assert.equal(car.children[2].geometry,compare.children[2].geometry)
    }finally{compare.userData.release()}
  }
  return {ghost,root,world,stats,paint,shape}
}

test('reuses the two local shells across official playback, route changes and toggling',t=>{
  const {ghost,root,world,stats,paint,shape}=bench(t)
  ghost.warm(1,'time')
  assert.equal(world.children.length,0)
  assert.equal(stats.ghostPrep,1)
  paint(live(1,true),live(1,true,'drift',14))
  assert.equal(stats.mask,15)
  assert.equal(stats.ghostPrep,2)
  const practice=[...world.children]
  const [timeTag,driftTag]=root.children
  assert.equal(timeTag.children[1].textContent,'Practice')
  assert.equal(driftTag.children[0].textContent,'Drift')
  assert.ok(root.children.every(x=>!x.hidden))
  for(const car of practice)shape(car,1)

  paint(live(6,false),live(8,false,'drift',14))
  assert.equal(stats.mask,3)
  assert.equal(stats.ghostPrep,4)
  assert.ok(practice.every(x=>!x.parent))
  assert.equal(world.children.length,2)
  const retired=[...world.children]
  let released=0,localReleased=0
  for(const car of retired)mesh(car).material.addEventListener('dispose',()=>released++)
  for(const car of practice)mesh(car).material.addEventListener('dispose',()=>localReleased++)
  assert.equal(driftTag.children[1].textContent,'World 8')
  ghost.park() // Ghosts off, or away from a live pass.
  assert.ok(root.children.every(x=>x.hidden))
  assert.ok(retired.every(x=>!x.visible))
  const nextWorld=new Scene()
  const time=live(1,true), drift=live(1,true,'drift',14)
  const pose=(car,live)=>{
    car.visible=true
    car.position.set(-1,0,live.z)
    car.rotation.set(0,.35,0)
    car.userData.drive(-.7,2,.48,.41,.13,1.3)
  }
  paint(time,drift,nextWorld,pose)
  assert.deepEqual(nextWorld.children,practice)
  assert.equal(stats.ghostPrep,4)
  assert.equal(stats.mask,15)
  assert.match(timeTag.attr['aria-label'],/Time reference/)
  assert.equal(practice[0].children[0].rotation.z,.41)
  assert.equal(practice[0].rotation.y,.35)
  assert.equal(mesh(practice[1]).material.uniforms.braking.value,.48)
  paint(live(4,false),live(5,false,'drift',14),nextWorld)
  assert.equal(stats.ghostPrep,6)
  assert.equal(released,2)
  assert.equal(localReleased,0)
  shape(nextWorld.children[0],4)
  shape(nextWorld.children[1],5)
  assert.ok(retired.every(x=>!x.parent&&!x.userData.release))
  paint(live(1,true),live(1,true,'drift',14),nextWorld)
  assert.deepEqual(nextWorld.children,practice)
  assert.equal(practice[0].children[0].rotation.z,.1)
  assert.equal(practice[0].rotation.y,-.1)
  assert.equal(mesh(practice[1]).material.uniforms.braking.value,.17)
  assert.equal(stats.ghostPrep,6)
  assert.equal(stats.mask,15)
  ghost.dispose()
  assert.equal(localReleased,2)
  assert.equal(root.children.length,0)
  assert.equal(nextWorld.children.length,0)
  assert.equal(world.children.length,0)
})

test('same practice and official shape shares one shell and overlap always updates paint',t=>{
  const {world,root,stats,paint}=bench(t)
  paint(live(1,false,'both'))
  const same=world.children[0]
  paint(live(1,true))
  assert.equal(world.children[0],same)
  assert.equal(stats.ghostPrep,1)
  assert.equal(root.children[0].children[0].textContent,'Time')
  paint(live(1,false),live(1,true,'drift'))
  assert.equal(world.children[0],same)
  assert.equal(stats.ghostPrep,2)
  assert.equal(stats.mask,11)
  const drift=world.children[1]
  assert.equal(drift.visible,false)
  assert.equal(mesh(same).material.uniforms.replay.value,3)
  assert.equal(mesh(drift).material.uniforms.replay.value,2)
  paint(null,live(1,false,'drift',14))
  assert.equal(stats.mask,2)
  assert.equal(stats.ghostPrep,2)
  assert.equal(same.visible,false)
  assert.equal(drift.visible,true)
  assert.equal(root.children[1].children[1].textContent,'World 1')
  paint(live(1,true))
  assert.equal(same.visible,true)
  assert.equal(mesh(same).material.uniforms.replay.value,1)
  assert.equal(drift.visible,false)
  assert.equal(stats.ghostPrep,2)
})

test('parked title shells do not walk scene transforms and return without rebuilding',t=>{
  const {world,root,stats,ghost,paint}=bench(t)
  const time=live(1,true), drift=live(1,true,'drift',14)
  paint(time,drift)
  const cars=[...world.children], model=cars[0].children[0].children[0]
  const geometry=model.geometry, material=model.material
  let visits=0
  for(const car of cars)car.traverse(obj=>{
    const original=obj.updateMatrixWorld
    obj.updateMatrixWorld=function(force){visits++;return original.call(this,force)}
  })
  world.updateMatrixWorld()
  assert(visits>2)
  ghost.park();ghost.park()
  visits=0;world.updateMatrixWorld()
  assert.equal(visits,0)
  assert.ok(root.children.every(tag=>tag.hidden))
  // Drift can re-enter first; no ghost-specific framebuffer or mesh upload.
  drift.x=8;paint(null,drift)
  assert.equal(cars[1].position.x,8)
  assert.deepEqual(world.children,[cars[1]])
  paint(time,drift)
  assert.equal(stats.ghostPrep,2)
  assert.equal(model.geometry,geometry);assert.equal(model.material,material)
  assert.equal(cars[0].parent,world);assert.equal(cars[1].parent,world)
  assert.equal(stats.mask,15)
})

test('personal playback follows clip geometry and never calls itself a world record',t=>{
  const {world,root,paint,shape}=bench(t)
  const personal=live(1,false)
  personal.tape={variant:9,personal:true,leader:{name:'Driver'}}
  paint(personal)
  shape(world.children[0],9)
  assert.equal(root.children[0].children[1].textContent,'PB · Driver')
  assert.match(root.children[0].attr['aria-label'],/Time personal best · Driver/)
  paint(live(4,false))
  shape(world.children[0],4)
  assert.match(root.children[0].attr['aria-label'],/world record/)
})
