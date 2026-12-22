import test from 'node:test'
import assert from 'node:assert/strict'
import {fitPart,partAt} from '../src/body-kit.js'
import {toggleBodyStock,equipBodyKit,spareBodyKit} from '../src/garage-body-stock.js'
import {loadPreferences,writePreferences,preferenceKey} from '../src/preferences.js'
import {driverFinish} from '../src/plate.js'

test('all legal body / wing combinations round-trip, without exposing held kits to the ride',()=>{
  let count=0
  for(let low=0;low<256;low++)for(let wing=0;wing<=4;wing++){
    const kit=fitPart(low,4,wing)
    if(!kit)continue
    const saved={variant:0,tunes:[{paint:2,rim:3,coat:0x554433,ink:'0044004400440044',stripe:true,kit}],plate:'BINGO',
      tuning:[{version:1,preset:'drift'}],nitroLooks:{0:{effect:'stars',color:5533}}}
    const original=structuredClone(saved)
    assert.equal(toggleBodyStock(saved),true)
    assert.equal(saved.tunes[0].kit,0)
    assert.deepEqual(Array.from({length:5},(_,i)=>partAt(saved.tunes[0].kit,i)),[0,0,0,0,0])
    assert.equal(spareBodyKit(saved),kit)
    assert.deepEqual(driverFinish(saved),{...original.tunes[0],plate:'BINGO',kit:0})
    const loaded=JSON.parse(JSON.stringify(saved))
    assert.equal(toggleBodyStock(loaded),true)
    assert.deepEqual(loaded,original)
    count++
  }
  assert.equal(count,1279)
})

test('old and fresh saves stay untouched until a change; spares belong only to their car',()=>{
  const saved={variant:0,tunes:[{kit:0},{kit:0x974},{kit:32}]}
  assert.equal(toggleBodyStock(saved),false)
  assert.equal(saved.garageSpareKits,undefined)
  saved.variant=1;toggleBodyStock(saved)
  saved.variant=2;toggleBodyStock(saved)
  assert.deepEqual(saved.garageSpareKits,{1:0x974,2:32})
  equipBodyKit(saved,0)
  assert.equal(spareBodyKit(saved),32,'tapping an individual Stock already fitted preserves undo')
  equipBodyKit(saved,170)
  assert.equal(spareBodyKit(saved),0)
  saved.variant=1;toggleBodyStock(saved)
  assert.equal(saved.tunes[1].kit,0x974)
  assert.equal(saved.tunes[2].kit,170)
  assert.equal(saved.garageSpareKits,undefined)
})

test('two tabs can store different cars, and a stale paint edit cannot undo Stock',()=>{
  let raw=JSON.stringify({variant:0,tunes:[{kit:33,paint:0},{kit:0xb39,paint:1}]})
  const disk=()=>({getItem:key=>key===preferenceKey?raw:null,setItem:(key,v)=>{assert.equal(key,preferenceKey);raw=v}})
  const a=loadPreferences(disk),b=loadPreferences(disk),painter=loadPreferences(disk)
  toggleBodyStock(a);writePreferences(disk,a)
  b.variant=1;toggleBodyStock(b);writePreferences(disk,b)
  painter.tunes[1].paint=4;writePreferences(disk,painter)
  const persisted=loadPreferences(disk)
  assert.deepEqual(persisted.garageSpareKits,{0:33,1:0xb39})
  assert.deepEqual(persisted.tunes,[{paint:0,kit:0},{paint:4,kit:0}])
  for(const id of [1,0]){persisted.variant=id;assert(toggleBodyStock(persisted))}
  assert.deepEqual(persisted.tunes,[{kit:33,paint:0},{kit:0xb39,paint:4}])
})
