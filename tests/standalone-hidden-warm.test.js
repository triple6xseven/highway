import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {passes,tougeCourse} from '../src/touge-track.js'

test('all eleven standalone landscape passes slice optional scenery and preserve submitted geometry',t=>{
  let time=0
  t.mock.method(performance,'now',()=>time+=.6)
  const camera=new PerspectiveCamera(55,896/414,.23,520)
  camera.position.set(0,2.32,6)
  camera.lookAt(0,.91,-9)
  const stamp=valley=>valley.children.flatMap(chunk=>chunk.visible?chunk.children.flatMap((m,i)=>{
    const g=m.geometry
    return m.visible?[{i,z:g.boundingSphere.center.z,start:g.drawRange.start,count:g.drawRange.count,
      positions:g.attributes.position.count}]:[]
  }):[]).sort((a,b)=>a.z-b.z||a.i-b.i)
  for(const [index,[name]] of passes.entries()){
    const course=tougeCourse(1,index)
    const scene=new Scene(),u={clock:{value:0},valleyRange:{value:280}},drive=makeTouge(scene,u,null,index)
    try{
      for(let i=0;i<3;i++)assert(drive.prepare(5,280,index))
      const [valley]=scene.children
      drive(camera,course,5)
      const built=u.passStream.built,visible=stamp(valley)
      assert(visible.length>0,name)
      drive(camera,course,5)
      assert.equal(u.passStream.built,built,name+' completed an entire optional section in one draw')
      assert.deepEqual(stamp(valley),visible,name)
      for(let frame=0;frame<120&&u.passStream.built===built;frame++){
        drive(camera,course,5)
        assert.deepEqual(stamp(valley),visible,name+' changed while only hidden work progressed')
      }
      assert(u.passStream.built>built,name+' never completed its optional section')
      const prior=u.passStream.built
      drive(camera,course,667)
      assert(u.passStream.built>prior,name+' did not build visible scenery on a long move')
      assert(stamp(valley).some(r=>r.count>0))
    }finally{drive.release()}
    assert.equal(u.passStream.resident,0,name)
  }
})
