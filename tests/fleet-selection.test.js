import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeCar,trimCars,vehicleParts} from '../src/cars.js'

test('garage comparison keeps the two last choices, not the lowest model id',()=>{
  const cache=[],released=[]
  function select(id){
    if(!cache[id]){
      const car=cache[id]=makeCar(0xff3721,'hero',id)
      const release=car.userData.release
      car.userData.release=()=>{released.push(id);release()}
    }
    const model=cache[id]
    trimCars(cache,id)
    assert.equal(cache[id],model)
    assert.ok(cache.filter(Boolean).length<=2)
    return model
  }
  select(0)
  const a=select(27),b=select(28)
  for(let i=0;i<12;i++){
    assert.equal(select(27),a)
    assert.equal(select(28),b)
  }
  assert.deepEqual(released,[0])
  select(27)
  select(17)
  assert.deepEqual(released,[0,28],'a cache hit must refresh the earlier selection')
  assert.equal(select(27),a)
  for(const car of cache)car?.userData.release()
})

test('interleaved displays own their two resident shells independently',()=>{
  const caches=[[],[]],hits=[0,0]
  function visit(slot,id){
    const c=caches[slot]
    if(!c[id])c[id]={userData:{release(){hits[slot]++}}}
    trimCars(c,id)
  }
  visit(0,7);visit(1,21);visit(0,10);visit(1,24)
  visit(0,7);visit(1,32);visit(0,32);visit(1,24)
  assert.deepEqual(hits,[1,1])
  assert.deepEqual(caches.map(c=>Object.keys(c).filter(k=>c[k]).map(Number)),[[7,32],[24,32]])
})

test('fitting a kit copies into the finished body without materializing a temporary kit mesh',t=>{
  const first=makeCar(0xff3721,'hero',0),second=makeCar(0xff3721,'hero',0)
  t.after(()=>{first.userData.release();second.userData.release()})
  const body=c=>c.children[0].children[0].geometry
  const stock=body(first)
  const finalize=t.mock.method(vehicleParts.Panels.prototype,'geometry')
  first.userData.customize(0xff3721,true,0xffffff,'',0xcff)
  const fitted=body(first),baseline=fitted.attributes.position.array.slice()
  assert.equal(finalize.mock.callCount(),0)
  assert.ok(fitted.index.count>stock.index.count)
  second.userData.customize(0x3492ff,false,0xffffff,'',85)
  assert.deepEqual(fitted.attributes.position.array,baseline)
  assert.notEqual(fitted.attributes.position.array.buffer,stock.attributes.position.array.buffer)
  assert.notEqual(fitted.attributes.position.array.buffer,body(second).attributes.position.array.buffer)
})
