import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Scene} from 'three'
import {makeStreetProps} from '../src/city/street-view.js'
import {mockBufferUploads} from './mock-buffer-uploads.js'

test('street prop transforms, paint and event rows survive a second camera update before draw',()=>{
  const scene=new Scene(),u={reach:{value:464}}
  const gen=makeStreetProps(scene,u,()=>{})
  let step;do step=gen.next();while(!step.done)
  const update=step.value,cam=new PerspectiveCamera(55,844/390,.1,1200)
  const pv=new Matrix4(),frustum=new Frustum()
  const g={time:1,player:{x:240,z:0,altitude:0},streets:{active:new Map()}}
  const gpu=mockBufferUploads(),meshes=scene.children.filter(m=>m.isInstancedMesh)
  function pose(x,z,yaw){
    cam.position.set(x,3,z)
    cam.rotation.set(-.12,-yaw,.03,'YXZ')
    cam.updateMatrixWorld()
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    g.time+=1/60
    update(g,cam,frustum,false,false)
  }
  let n=0
  function draw(){
    for(const mesh of meshes)if(mesh.visible)for(const attr of
      [mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.getAttribute('event')]){
      const actual=gpu.upload(attr),end=mesh.count*attr.itemSize
      assert.deepEqual(actual.subarray(0,end),attr.array.subarray(0,end))
      n+=end
    }
  }
  pose(240,7,0);draw()
  pose(241,7,1.8);pose(241.5,7,1.84);draw()
  pose(242,7,2.4);pose(243,7,2.42);draw()
  assert(n>1000)
})
