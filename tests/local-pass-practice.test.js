import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {unpackExtraLines,extraPaceDirectory} from '../src/pass-ghosts.js'
import {mountainRoutes,sharedPassCount} from '../src/mountain-contract.js'
import {passTable} from '../src/pass-standings.js'
import {readTape} from '../src/world-ghost.js'

const pack=Uint8Array.from(readFileSync(new URL('../public/solo-extra-paces.hwg',import.meta.url))).buffer
const cityPack=Uint8Array.from(readFileSync(new URL('../public/city-extra-paces.hwg',import.meta.url))).buffer
const first=116,covered=7
const slot=(i,d,k=0)=>16*(i-sharedPassCount)+(d===1?4:0)+k

test('new standalone references expose only exact, complete unranked ReflexCore runs',()=>{
  const view=new DataView(pack),vehicles=new Set()
  assert.equal(view.getUint32(0),first)
  assert.equal(view.getUint32(first-4),pack.byteLength)
  for(const {index,layout} of mountainRoutes.slice(sharedPassCount,sharedPassCount+covered))for(const direction of [-1,1]){
    const lines=unpackExtraLines(pack,index,direction)
    if(index===14)assert(lines?.time&&lines?.drift,'Orbital has distinct physical time and drift runs in each direction')
    for(const [key,increment] of [['time',0],['drift',8]]){
      const p=slot(index,direction,increment),start=view.getUint32(p),end=view.getUint32(p+4)
      assert(start<=end)
      if(start===end){assert(!lines?.[key]);continue}
      assert.equal(view.getUint8(start+25),layout)
      const tape=lines[key],pose={}
      assert.equal(tape.kind,passTable(direction))
      assert.equal(tape.direction,direction)
      assert.equal(tape.index,index)
      assert.equal(tape.leader.name,'ReflexCore')
      assert.equal(tape.key,key)
      assert.equal(tape.reference,true)
      assert.equal(readTape(pack.slice(start,end),tape.kind,index,tape.leader),null)
      assert.equal(tape.sample(0,pose).a,0)
      assert.equal(tape.sample(tape.duration,pose).a,2400)
      if(key==='drift')assert(tape.points>0)
      vehicles.add(tape.variant)
    }
  }
  assert(vehicles.size>=2,'actual recordings use more than one car')
})

test('mismatched layout, exact route and direction, corrupt offsets and shared routes cannot use a local reference',()=>{
  assert.equal(unpackExtraLines(pack,0,1),null)
  assert.equal(unpackExtraLines(pack,14,0),null)
  assert.equal(unpackExtraLines(pack.slice(0,5),14,1),null)
  const copy=pack.slice(0),v=new DataView(copy),p=slot(14,1)
  const start=v.getUint32(p)
  v.setUint8(start+25,v.getUint8(start+25)+1)
  assert.equal(unpackExtraLines(copy,14,1)?.time,undefined)
  const wrong=pack.slice(0),w=new DataView(wrong)
  w.setUint8(start+5,13)
  assert.equal(unpackExtraLines(wrong,14,1)?.time,undefined)
  w.setUint32(p+4,wrong.byteLength+1)
  assert.equal(unpackExtraLines(wrong,14,1)?.time,undefined)
})


test('native City and standalone practice lines do not substitute for each other',()=>{
  for(const direction of [-1,1]){
    for(const index of [8,9,10]){
      const city=unpackExtraLines(cityPack,index,direction,true)
      assert.equal(city.time.kind,passTable(direction,true))
      assert(city.drift.points>0)
      assert.equal(unpackExtraLines(cityPack,index,direction),null)
      assert.equal(unpackExtraLines(pack,index,direction,true),null)
    }
    assert.equal(unpackExtraLines(cityPack,14,direction,true),null)
  }
})

test('published extra packs have no synthetic slots for later routes; malformed directories are refused',()=>{
  for(const payload of [pack,cityPack]){
    assert.deepEqual(extraPaceDirectory(payload),{base:116,count:7})
    for(const {index} of mountainRoutes.slice(sharedPassCount+covered))for(const direction of [1,-1])
      assert.equal(unpackExtraLines(payload,index,direction,payload===cityPack),null)
    for(const base of [1,100,117,132+16*mountainRoutes.length,0xffffffff]){
      const copy=payload.slice(0)
      new DataView(copy).setUint32(0,base)
      assert.equal(extraPaceDirectory(copy),null)
    }
  }
})
