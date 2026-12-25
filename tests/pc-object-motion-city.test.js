import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector2,Vector3,Matrix4} from 'three'
import {createObjectMotionBlur} from '../src/pc-object-motion.js'
import {makeCar} from '../src/cars.js'
import {makeCityTraffic} from '../src/city/traffic-view.js'

const resolution=new Vector2(896,414)
test('actual City rider follows its world translation, not camera, seam or actor replacement',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(55,2,.1,100)
  scene.matrixWorldAutoUpdate=false
  const rider=makeCar(0xff3527,'hero',0,{},true),hero=makeCar(0x1af9ec,'hero',0,{},true)
  scene.add(rider,hero);hero.position.set(1.7,-.3,-7)
  const base=rider.children[0].children[0].material,heroMaterial=hero.children[0].children[0].material
  const motion=createObjectMotionBlur(scene,null,{capacity:5,worldPeriod:100})
  const actor={x:49.7,y:0,z:13},owner={}
  let position=0
  function frame(epoch=0){
    rider.position.set(position,0,-13)
    assert(motion.begin(camera,0,1/60,resolution,true))
    return motion.observeWorld(0,rider,actor,owner,epoch)
  }
  assert.equal(frame(),0);motion.end()
  camera.position.x=.4;assert.equal(frame(),0);motion.end()
  // Crossing 50 -> -50 is .8 metres east in the torus. Render at the
  // nearest image; the shutter knows the old physical displacement.
  actor.x=-49.5;position=.8
  assert.equal(frame(),6)
  const samples=scene.children.slice(2)
  assert.equal(samples.length,6)
  for(const sample of samples){
    assert(sample.visible)
    assert.equal(sample.matrixWorld.elements[12],sample.matrix.elements[12])
  }
  assert.equal(hero.children[0].children[0].material,heroMaterial)
  assert.equal(motion.observeWorld(1,rider,actor,owner),0)
  motion.end()
  assert.equal(rider.children[0].children[0].material,base)
  assert(samples.every(s=>!s.visible))
  actor.x+=.6;position+=.6
  assert.equal(frame(1),0);motion.end()
  actor.x+=12;position+=12
  assert.equal(frame(1),0);motion.end()
  actor.x+=.8;position+=.8
  rider.userData.coverage.y=.6;rider.userData.drive()
  assert.equal(frame(1),0);motion.end()
  rider.userData.coverage.y=1;rider.userData.drive()
  // Missing history, including a render with no observation, never blurs.
  motion.begin(camera,0,1/60,resolution,true);motion.end()
  actor.x+=.8;position=0
  assert.equal(frame(1),0);motion.end()
  motion.dispose();assert.equal(scene.children.length,2)
  rider.userData.release();hero.userData.release()
})

test('actual City traffic batch shutter selects only one stable actor despite row reordering',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(55,2,.1,100)
  scene.matrixWorldAutoUpdate=false
  makeCityTraffic(scene,{reach:{value:300}})
  const [sedans,trucks,chips]=scene.children,base=sedans.material
  trucks.visible=chips.visible=false;sedans.count=2
  const mat=(x,z,paint,brake)=>{const a=new Matrix4().makeTranslation(x,0,z);a.elements[3]=paint;a.elements[7]=brake;return a}
  const spectator=mat(2,-16,1,0),owner=100,actor={x:0,y:0,z:-13}
  sedans.setMatrixAt(0,mat(0,-13,3,1));sedans.setMatrixAt(1,spectator)
  const motion=createObjectMotionBlur(scene,null,{capacity:5})
  const begin=()=>motion.begin(camera,0,1/60,resolution,true)
  const observe=(row,id=owner,epoch=0)=>motion.observeInstanceWorld(3,sedans,row,actor,id,epoch)
  begin();assert.equal(observe(0),0);motion.end()
  actor.x=.8
  sedans.setMatrixAt(0,spectator);sedans.setMatrixAt(1,mat(.8,-13,3,1))
  const original=Array.from(sedans.instanceMatrix.array)
  begin();assert.equal(observe(1),3)
  assert.equal(sedans.material.uniforms.pcShutterRow.value,1)
  assert.equal(trucks.material,base)
  assert.equal(motion.observeInstanceWorld(4,sedans,0,{x:2,y:0,z:-16},200),0)
  assert.deepEqual(Array.from(sedans.instanceMatrix.array),original)
  const samples=scene.children.slice(3)
  assert.equal(samples.length,3)
  const row=new Matrix4();samples[2].getMatrixAt(0,row)
  const offset=(.8-row.elements[12])/3
  assert(offset>0&&offset<=.8/3+1e-6)
  for(let i=0;i<samples.length;i++){
    const clone=samples[i]
    assert.equal(clone.count,1);assert.equal(clone.instanceMatrix.count,1)
    assert.notEqual(clone.instanceMatrix,sedans.instanceMatrix)
    assert.equal(clone.geometry,sedans.geometry)
    clone.getMatrixAt(0,row)
    const e=row.elements
    assert(Math.abs(e[12]-(.8-(i+1)*offset))<1e-6)
    assert.equal(e[14],-13);assert.equal(e[3],3);assert.equal(e[7],1)
  }
  motion.end()
  assert.equal(sedans.material,base)
  assert(samples.every(v=>!v.visible))
  camera.position.x=.4;begin();assert.equal(observe(1),0);motion.end()
  actor.x+=.7;sedans.setMatrixAt(1,mat(actor.x,-13,3,1))
  begin();assert.equal(observe(1,200),0);motion.end()
  assert.equal(scene.children.length,3)
  actor.x+=.6;sedans.setMatrixAt(1,mat(actor.x,-13,3,1))
  begin();assert.equal(observe(1,200),3);motion.end()
  begin();assert.equal(observe(1,200,1),0);motion.end()
  motion.dispose();assert.equal(scene.children.length,3)
  assert.equal(sedans.material,base);assert.equal(sedans.count,2)
})
