import test from 'node:test'
import assert from 'node:assert/strict'
import {CubeTexture} from 'three'
import {makeCar} from '../src/cars.js'

const body=car=>car.children[0].children[0]
const wheels=car=>car.children.find(o=>o.isInstancedMesh)
test('only ready PC Full close body adopts the live environment, with exact material fallback',()=>{
  const pcEffects={value:0},pcFullEffects={value:0},pcEnvironmentReady={value:0}
  const pcEnvironmentMap={value:null},pcEnvironmentMaxMip={value:6}
  const sky={closeCarDetail:true,pcEffects,pcFullEffects,pcEnvironmentReady,pcEnvironmentMap,pcEnvironmentMaxMip}
  const car=makeCar(0x881144,'hero',31,sky,true),peer=makeCar(0x881144,'hero',31,{...sky,closeCarDetail:false},true)
  const stock=body(car).material
  const capture=new CubeTexture(),replacement=new CubeTexture()
  try{
    pcEffects.value=1;car.userData.drive()
    const analytic=body(car).material
    assert.notEqual(analytic,stock)
    assert.equal(analytic.defines.PC_ENVIRONMENT,undefined)
    assert.equal(stock.uniforms.pcEnvironmentMap,undefined)
    pcEnvironmentReady.value=1;pcEnvironmentMap.value=capture;car.userData.drive()
    assert.equal(body(car).material,analytic,'Compact does not allocate the environment material')
    pcFullEffects.value=1;pcEnvironmentMap.value=null;car.userData.drive()
    assert.equal(body(car).material,analytic,'No texture means no live environment')
    pcEnvironmentMap.value=capture;car.userData.drive();peer.userData.drive()
    const dynamic=body(car).material
    assert.notEqual(dynamic,analytic)
    assert.equal(dynamic.defines.PC_ENVIRONMENT,1)
    assert.equal(wheels(car).material,stock)
    assert.equal(body(peer).material.defines.PC_ENVIRONMENT,undefined)
    assert.equal(dynamic.uniforms,stock.uniforms)
    for(const key of ['pcEnvironmentMap','pcEnvironmentReady','pcEnvironmentMaxMip'])assert.equal(dynamic.uniforms[key],sky[key])
    const mesh=body(car).geometry
    pcEnvironmentMap.value=replacement;car.userData.drive()
    assert.equal(dynamic.uniforms.pcEnvironmentMap.value,replacement)
    assert.equal(body(car).geometry,mesh)
    assert.equal(body(car).material,dynamic)
    pcEnvironmentReady.value=0;car.userData.drive();assert.equal(body(car).material,analytic)
    pcEnvironmentReady.value=1;car.userData.coverage.y=.5;car.userData.drive();assert.equal(body(car).material.defines.PC_ENVIRONMENT,undefined)
    car.userData.coverage.y=1;car.userData.drive();assert.equal(body(car).material,dynamic)
    pcFullEffects.value=0;car.userData.drive();assert.equal(body(car).material,analytic)
    pcEffects.value=0;car.userData.drive();assert.equal(body(car).material,stock)
    let releases=0,probeReleases=0
    dynamic.addEventListener('dispose',()=>releases++)
    capture.addEventListener('dispose',()=>probeReleases++)
    replacement.addEventListener('dispose',()=>probeReleases++)
    car.userData.release()
    assert.equal(releases,1)
    assert.equal(probeReleases,0,'Car owns the shader but not the shared cube texture')
  }finally{car.userData.release?.();peer.userData.release();capture.dispose();replacement.dispose()}
})
