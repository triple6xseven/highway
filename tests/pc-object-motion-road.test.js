import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector2,Vector3,Matrix4,InstancedBufferAttribute} from 'three'
import {createObjectMotionBlur} from '../src/pc-object-motion.js'
import {makeTraffic} from '../src/cars.js'

test('Highway fleet shutter owns one metadata row, follows road rebasing and survives batch compaction',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(55,2,.1,100),resolution=new Vector2(896,414)
  const at=(d,x,v)=>v.set(x+.001*d*d,.015*d,-d),motion=createObjectMotionBlur(scene,at,{capacity:6})
  const traffic=makeTraffic(scene,{},at,{traffic:20}),[batch,other]=scene.children,base=batch.material
  const actor={id:0,s:12,x:0,brake:.2},spectator={id:3,s:10,x:3,brake:.8},player={s:0}
  const submit=(cars,row,owner=actor.id,epoch=0)=>{
    traffic(cars,player,false,false,false)
    assert(motion.begin(camera,player.s,1/60,resolution,true))
    return motion.observeInstanceRoad(3,batch,row,actor,owner,epoch)
  }
  assert.equal(submit([actor,spectator],0),0);motion.end()
  player.s=2
  assert.equal(submit([actor,spectator],0),0,'road origin shift alone does not blur');motion.end()
  actor.x=.8;actor.brake=.54
  assert.equal(submit([spectator,actor],1),3)
  assert.equal(batch.material.uniforms.pcShutterRow.value,1)
  assert.equal(other.material,base,'a shared base shader is not mutated')
  assert.equal(motion.observeInstanceRoad(4,batch,0,spectator,spectator.id),0,'one selected row per batch')
  const original=Array.from(batch.instanceMatrix.array),geometry=batch.geometry
  const samples=scene.children.slice(4),privateGeometry=samples[0].geometry
  assert.equal(samples.length,3);assert.notEqual(privateGeometry,geometry)
  if(geometry.index)assert.notEqual(privateGeometry.index,geometry.index)
  for(const name in geometry.attributes){
    assert.notEqual(privateGeometry.attributes[name],geometry.attributes[name])
    assert.notEqual(privateGeometry.attributes[name].array,geometry.attributes[name].array)
  }
  assert.equal(privateGeometry.attributes.livery.count,1)
  assert.equal(privateGeometry.attributes.hwOpacity.count,1)
  assert.deepEqual(Array.from(privateGeometry.attributes.livery.array),
    Array.from(geometry.attributes.livery.array.slice(4,8)))
  assert.equal(privateGeometry.attributes.hwOpacity.getX(0),1)
  const reference=new Matrix4(),row=new Matrix4()
  batch.getMatrixAt(1,reference)
  for(let i=0;i<samples.length;i++){
    const sample=samples[i]
    assert.equal(sample.geometry,privateGeometry);assert.equal(sample.count,1)
    assert.equal(sample.instanceMatrix.count,1);assert.notEqual(sample.instanceMatrix,batch.instanceMatrix)
    sample.getMatrixAt(0,row)
    const shift=reference.elements[12]-row.elements[12]
    assert(shift>0&&shift<=(i+1)*.8/3+1e-6)
    for(let j=0;j<16;j++)if(j!==12)assert.equal(row.elements[j],reference.elements[j])
  }
  assert.deepEqual(Array.from(batch.instanceMatrix.array),original)
  let originalDisposed=0,privateDisposed=0
  geometry.addEventListener('dispose',()=>originalDisposed++)
  privateGeometry.addEventListener('dispose',()=>privateDisposed++)
  motion.end()
  assert.equal(batch.material,base);assert(samples.every(s=>!s.visible))
  actor.x+=.6;actor.brake=.22
  assert.equal(submit([actor,spectator],0),3)
  assert.equal(scene.children.length,7,'same private geometry reused after compaction')
  assert.deepEqual(Array.from(privateGeometry.attributes.livery.array),Array.from(geometry.attributes.livery.array.slice(0,4)))
  motion.end()
  actor.x+=20
  assert.equal(submit([actor,spectator],0),0,'teleport exceeds physical motion bound');motion.end()
  actor.x=.7;actor.s=19
  assert.equal(submit([actor,spectator],0),0,'partial coverage does not seed a shutter');motion.end()
  assert.equal(geometry.attributes.hwOpacity.getX(0)<1,true)
  assert.equal(scene.children.length,4)
  assert.equal(originalDisposed,0);assert.equal(privateDisposed,1)
  actor.s=13;actor.x=.4
  assert.equal(submit([actor,spectator],0),0);motion.end()
  actor.x+=.5
  geometry.setAttribute('unexpected',new InstancedBufferAttribute(new Float32Array(40),1))
  assert.equal(submit([actor,spectator],0),0);motion.end()
  geometry.deleteAttribute('unexpected')
  motion.dispose();assert.equal(batch.material,base);assert.equal(geometry.attributes.livery.count,40)
  assert.equal(originalDisposed,0);assert.equal(privateDisposed,1)
})
