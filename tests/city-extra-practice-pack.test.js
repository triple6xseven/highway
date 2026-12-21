import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {carAt} from '../src/city/record-identity.js'
import {passTable} from '../src/pass-standings.js'
import {mountainRoute,sharedPassCount,tougeLength} from '../src/mountain-contract.js'
import {readTape,readLocalPassTape} from '../src/world-ghost.js'

test('the three extra native City roads have distinct local pace and drift traces each way',()=>{
  const bytes=Uint8Array.from(readFileSync(new URL('../public/city-extra-paces.hwg',import.meta.url)))
  const v=new DataView(bytes.buffer),header=116
  assert.equal(v.getUint32(0),header)
  assert.equal(v.getUint32(header-4),bytes.byteLength)
  assert(bytes.byteLength<124000)
  for(let n=12;n<29;n++)assert.equal(v.getUint32(n*4),bytes.byteLength,'no non-City slots')
  for(let index=sharedPassCount;index<=10;index++)for(const direction of [-1,1]){
    const kind=passTable(direction,true),rows=[]
    for(const n of [0,2]){
      const slot=(4*(index-sharedPassCount)+(direction===1?1:0)+n)*4
      const a=v.getUint32(slot),b=v.getUint32(slot+4)
      assert(a>=header&&b>a&&b<=bytes.byteLength)
      assert.equal(v.getUint16(a+16),200)
      assert.equal(v.getUint8(a+24),0x4c)
      assert.equal(v.getUint8(a+25),mountainRoute(index).layout)
      const row={name:'ReflexCore',car:carAt(v.getUint8(a+6)),handling:'sport',weather:'clear',
        time:v.getUint32(a+8),drift:v.getUint32(a+12)}
      const payload=bytes.buffer.slice(a,b),tape=readLocalPassTape(payload,kind,index,row)
      assert(tape&&tape.direction===direction&&tape.index===index)
      assert.equal(readTape(payload,kind,index,row),null)
      assert.equal(readLocalPassTape(payload,passTable(direction),index,row),null,'No standalone interpretation')
      assert.equal(readLocalPassTape(payload,passTable(-direction,true),index,row),null)
      assert.equal(tape.sample(0,{}).a,0)
      assert.equal(tape.sample(tape.duration,{}).a,tougeLength)
      rows.push(row)
    }
    assert(rows[0].time+4000<rows[1].time,'pace and drift are independently driven')
    assert(rows[1].drift>0)
  }
})
