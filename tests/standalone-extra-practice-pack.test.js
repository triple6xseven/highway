import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {carAt} from '../src/city/record-identity.js'
import {passTable} from '../src/pass-standings.js'
import {mountainRoute,sharedPassCount,tougeLength} from '../src/mountain-contract.js'
import {readTape,readLocalPassTape} from '../src/world-ghost.js'

test('all seven extra standalone courses have two clean, separate local references for each direction',()=>{
  const bytes=Uint8Array.from(readFileSync(new URL('../public/solo-extra-paces.hwg',import.meta.url)))
  const v=new DataView(bytes.buffer),first=sharedPassCount,courses=7,header=(4*courses+1)*4
  assert.equal(v.getUint32(0),header)
  assert.equal(v.getUint32(header-4),bytes.byteLength)
  assert(bytes.byteLength<256000)
  const variants=new Set()
  for(let index=first;index<first+courses;index++)for(const direction of [-1,1]){
    const kind=passTable(direction),stamps=[]
    for(const n of [0,2]){
      const slot=(4*(index-first)+(direction===1?1:0)+n)*4
      const a=v.getUint32(slot),b=v.getUint32(slot+4)
      assert(a>=header&&b>a&&b<=bytes.byteLength)
      assert.equal(v.getUint16(a+16),200)
      assert.equal(v.getUint8(a+24),0x4c)
      assert.equal(v.getUint8(a+25),mountainRoute(index).layout)
      const variant=v.getUint8(a+6)
      variants.add(variant)
      const row={name:'ReflexCore',car:carAt(variant),handling:'sport',weather:'clear',
        time:v.getUint32(a+8),drift:v.getUint32(a+12)}
      const payload=bytes.buffer.slice(a,b),tape=readLocalPassTape(payload,kind,index,row)
      assert(tape&&tape.direction===direction&&tape.index===index)
      assert.equal(readTape(payload,kind,index,row),null)
      assert.equal(readLocalPassTape(payload,passTable(-direction),index,row),null)
      assert.equal(readLocalPassTape(payload,passTable(direction,true),index,row),null)
      assert.equal(tape.sample(0,{}).a,0)
      assert.equal(tape.sample(tape.duration,{}).a,tougeLength)
      const mid=tape.sample(tape.duration*.5,{})
      assert(mid.a>800&&mid.a<1600&&mid.v>6)
      stamps.push(row)
    }
    assert(stamps[0].time+4000<stamps[1].time, 'the pace line is not the drift line')
    assert(stamps[1].drift>stamps[0].drift)
  }
  assert(variants.size>=2,'the authored references include actual distinct car profiles')
})
