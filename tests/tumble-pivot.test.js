import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {bodyRollLift,centerRollXZ} from '../src/tumble-presentation.js'

test('rotating around the model origin cannot move the CG sideways, aft or vertically in free flight',()=>{
  const model=new Object3D(),cg=.59
  const centre=new Vector3(0,cg,0),expected=new Vector3()
  for(const pitch of [-.42,0,.27])for(const yaw of [-2.4,-.78,1.21,3.14])for(const bank of [-.20,.04,.3]){
    model.position.set(6,5,-11);model.rotation.set(pitch,yaw,bank,'YXZ')
    model.localToWorld(expected.copy(centre))
    for(const a of [-Math.PI,-1.7,-.02,0,.31,Math.PI/2,Math.PI]){
      const dz=bodyRollLift(model,{},a,5,cg,pitch,pitch,bank)
      model.position.set(6,5+dz,-11);model.rotation.set(pitch,yaw,bank+a,'YXZ')
      centerRollXZ(model,a,cg)
      assert(expected.distanceTo(model.localToWorld(centre.clone()))<1e-12)
    }
  }
})
