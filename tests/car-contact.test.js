import test from 'node:test'
import assert from 'node:assert/strict'
import {airborneContact,contact,contactProfile,updateContactProfile} from '../src/car-contact.js'
import {normalizeGraphics,renderPlan} from '../src/graphics.js'

test('high desktop contact shares the original quad and never enables a new pass',()=>{
  const pc={ios:false,android:false,tier:'standard'},detail=contactProfile(pc)
  const g=normalizeGraphics(),base=contact(),car=contact(0,detail),far=contact(7,detail),air=airborneContact()
  assert.equal(contactProfile({ios:true,android:false}),null)
  assert.equal(contactProfile({ios:false,android:true}),null)
  assert.equal(car.material.uniforms.contactDetail,detail)
  assert.equal(contact(0,detail).material,car.material)
  assert.notEqual(contact(0,contactProfile(pc)).material,car.material,'split-seat worlds cannot share quality state')
  for(const mesh of [car,far,air]){
    assert.equal(mesh.geometry,base.geometry)
    assert.equal(mesh.renderOrder,base.renderOrder)
    assert.equal(mesh.material.depthWrite,false)
    assert.equal(mesh.material.transparent,true)
  }
  assert.equal(base.geometry.index.count,6)
  assert.equal(far.material,base.material)
  assert.equal(car.position.y,base.position.y)
  assert.equal(air.position.y,base.position.y)
  assert.deepEqual(air.material.uniforms,{shade:{value:1}})
  assert.match(air.material.fragmentShader,/dark\*\.78\*shade\*opacity/)
  assert.doesNotMatch(base.material.fragmentShader,/contactDetail/)
  for(const quality of ['eco','auto','high','ultra']){
    updateContactProfile(detail,quality,false,renderPlan(pc,quality,g))
    assert.equal(detail.value,+(quality==='high'||quality==='ultra'))
    updateContactProfile(detail,quality,true,renderPlan(pc,quality,g))
    assert.equal(detail.value,0)
  }
  for(const options of [{saver:true},{effects:'low'},{shadows:'off'}]){
    const config=normalizeGraphics(options)
    updateContactProfile(detail,'ultra',false,renderPlan(pc,'ultra',config))
    assert.equal(detail.value,0)
  }
})
