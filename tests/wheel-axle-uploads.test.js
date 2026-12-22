import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'

test('independent axle changes keep untouched wheel matrices and merge pending GPU ranges',()=>{
  const car=makeCar(0xffffff,'hero',1,{},true)
  try{
    const attr=car.children.find(o=>o.isInstancedMesh).instanceMatrix
    attr.clearUpdateRanges()
    const oldRear=attr.array.slice(32)
    car.userData.drive(.25,.5,0,0,0,0)
    assert.deepEqual(attr.array.slice(32),oldRear)
    assert.deepEqual(attr.updateRanges,[{start:0,count:32}])
    const oldFront=attr.array.slice(0,32)
    car.userData.drive(.25,.5,0,0,0,.7)
    assert.deepEqual(attr.array.slice(0,32),oldFront)
    assert.deepEqual(attr.updateRanges,[{start:0,count:64}],'two axle writes before a draw must both survive')
    attr.clearUpdateRanges()
    car.userData.drive(.25,.5,0,0,0,.9)
    assert.deepEqual(attr.array.slice(0,32),oldFront)
    assert.deepEqual(attr.updateRanges,[{start:32,count:32}])
    const version=attr.version
    car.userData.drive(.25,.5,1,0,0,.9)
    assert.equal(attr.version,version,'brake light alone does not upload wheels')
    attr.clearUpdateRanges()
    car.userData.customize(0xffffff,false,0xffffff,'',fitPart(0,2,2))
    assert.deepEqual(attr.updateRanges,[{start:0,count:64}],'a wider stance refreshes both axles')
    assert.notEqual(attr.array[12],oldFront[12])
    assert.notEqual(attr.array[44],oldRear[12])
  }finally{car.userData.release()}
})
