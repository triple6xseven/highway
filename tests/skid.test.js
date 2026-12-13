import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeSkid } from '../src/skid.js'

test('smoke and tyre tracks stay near the rear axle even kilometres down the course',()=>{
  const scene=new T.Scene()
  const update=makeSkid(scene,(d,x,out)=>out.set(x,0,-d))
  const [tracks,smoke,sparks]=scene.children
  const p={s:8251,x:2,yaw:.55,slip:.48,v:26,impact:0}
  for(let i=0;i<60;i++){
    update(p,1/60,0,true,false,false)
    p.s+=26/60
  }
  assert(tracks.visible&&smoke.visible&&smoke.geometry.instanceCount>0)
  const pos=tracks.geometry.attributes.position
  const centre=new T.Vector3()
  for(let i=0;i<4;i++)centre.add(new T.Vector3().fromBufferAttribute(pos,i))
  centre.multiplyScalar(.25)
  assert.ok(Math.abs(centre.x-p.x+1.38*Math.sin(p.yaw))<.001)
  assert.ok(Math.abs(centre.z-1.38*Math.cos(p.yaw))<.001)
  const origin=smoke.geometry.attributes.origin
  for(let i=0;i<smoke.geometry.instanceCount;i++){
    assert.ok(Math.abs(origin.getX(i)-p.x)<5)
    assert.ok(Math.abs(origin.getZ(i))<14)
  }
  p.impact=.9
  update(p,1/60,0,true,false,false)
  assert(sparks.visible)
  update(p,1/60,0,false,false,false)
  assert(scene.children.every(mesh=>!mesh.visible))
})
