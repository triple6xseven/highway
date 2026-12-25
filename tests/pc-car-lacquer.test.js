import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'

const body=car=>car.children[0].children[0]
const wheels=car=>car.children.find(o=>o.isInstancedMesh)
const hasLacquer=mat=>mat.fragmentShader.includes('pcCarLacquer')

test('opt-in lacquer uses only the close solid body and returns the original finish',()=>{
  const pcEffects={value:0}
  const car=makeCar(0x881144,'hero',0,{closeCarDetail:true,pcEffects},true)
  const other=makeCar(0x881144,'hero',0,{pcEffects},true)
  const stock=body(car).material
  try{
    assert.equal(hasLacquer(stock),false)
    pcEffects.value=1
    car.userData.drive()
    other.userData.drive()
    const lacquer=body(car).material
    assert.notEqual(lacquer,stock)
    assert.equal(hasLacquer(lacquer),true)
    assert.equal(hasLacquer(body(other).material),false)
    assert.equal(wheels(car).material,stock)
    assert.equal(lacquer.uniforms,stock.uniforms)
    car.userData.coverage.y=.5
    car.userData.drive()
    assert.equal(hasLacquer(body(car).material),false)
    assert.equal(body(car).material,wheels(car).material)
    car.userData.coverage.y=1
    car.userData.drive()
    assert.equal(body(car).material,lacquer)
    pcEffects.value=0
    car.userData.drive()
    assert.equal(body(car).material,stock)
    let disposed=0
    lacquer.addEventListener('dispose',()=>disposed++)
    car.userData.release()
    car.userData.release?.()
    assert.equal(disposed,1)
  }finally{car.userData.release?.();other.userData.release()}
})
