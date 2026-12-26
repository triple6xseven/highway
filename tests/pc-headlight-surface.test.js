import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {headlightSurfaceUniforms,updateHeadlightSurface} from '../src/pc-headlight-surface.js'
import {normalizeGraphics,selectProfile} from '../src/graphics.js'
test('presentation-space twin headlight shares uniforms, follows yaw and grade, retires without allocation',()=>{
  const u={},car=new Object3D(),a=headlightSurfaceUniforms(u),b=headlightSurfaceUniforms(u)
  assert.equal(a.pcHeadlampFrame.value.w,0);assert.equal(a.pcHeadlampFrame,b.pcHeadlampFrame);assert.equal(a.pcHeadlampInverse,b.pcHeadlampInverse)
  for(const [x,y,z,yaw,pitch] of [[5,2,-9,0,0],[-1000,13,998,Math.PI*.6,.24],[8,-3,14,-Math.PI*.5,-.4]]){
    car.position.set(x,y,z);car.rotation.set(pitch,yaw,.12)
    updateHeadlightSurface(u,car,1)
    assert.deepEqual(u.pcHeadlampFrame.value.toArray(),[x,y,z,1])
    const local=new Vector3(.73,.68,-12),world=local.clone().applyMatrix4(car.matrixWorld)
    assert(world.applyMatrix4(u.pcHeadlampInverse.value).distanceTo(local)<1e-8)
  }
  updateHeadlightSurface(u,car,0);assert.equal(a.pcHeadlampFrame.value.w,0)
  assert.equal(u.pcHeadlampInverse,a.pcHeadlampInverse)
})
test('headlight surfaces have their own preset-independent switch',()=>{
  const saved={graphics:normalizeGraphics({experimental:{headlightSurfaces:false,directLighting:true,fog:true}}),quality:'auto',drawDistance:'auto'}
  for(const mode of ['pc','saver','high','auto']){selectProfile(saved,mode);assert.equal(saved.graphics.experimental.headlightSurfaces,false);assert.equal(saved.graphics.experimental.directLighting,true)}
  assert.equal(normalizeGraphics({}).experimental.headlightSurfaces,true)
})
