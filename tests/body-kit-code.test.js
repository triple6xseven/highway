import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fitPart,partAt,signatureKit,signaturePart,kitValue} from '../src/body-kit-code.js'

test('all 3,750 permitted body combinations round-trip and the 1,280 old codes are unchanged',()=>{
  let original=0
  const codes=new Set()
  for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let c=0;c<5;c++)for(let d=0;d<5;d++)for(let e=0;e<6;e++){
    const parts=[a,b,c,d,e],code=parts.reduce(fitInSlot,0)
    assert.equal(kitValue(code),code)
    assert.equal([4,3,2,1,0].reduce((n,i)=>fitPart(n,i,parts[i]),0),code)
    assert.deepEqual(parts.map((_,i)=>partAt(code,i)),parts)
    if(a<4&&b<4&&c<4&&d<4&&e<5){
      assert.equal(code,a|b<<2|c<<4|d<<6|(e?(0x800|e<<8):0))
      original++
    }
    for(let i=0;i<5;i++){
      const replaced=fitPart(code,i,0)
      assert.equal(partAt(replaced,i),0)
      assert.equal(fitPart(replaced,i,parts[i]),code)
    }
    codes.add(code)
  }
  assert.equal(original,1280)
  assert.equal(codes.size,3750)
})
function fitInSlot(code,part,slot){return fitPart(code,slot,part)}

test('non-canonical codes cannot bypass any slot and adding a signature part clears only that old field',()=>{
  for(const raw of [-1,1.5,NaN,Infinity,'4096',2**32+4096,0x800,0xd00,0x20000,0x1001,0x10900])
    assert.equal(kitValue(raw),0)
  const full=signatureKit(0xaff)
  assert.equal(signatureKit(full),full)
  assert.deepEqual(Array.from({length:5},(_,i)=>partAt(full,i)),[4,4,4,4,5])
  for(let i=0;i<5;i++){
    assert.equal(partAt(fitPart(full,i,1),i),1)
    assert.equal(fitPart(fitPart(full,i,1),i,signaturePart(i)),full)
  }
  for(const [slot,part] of [[-1,4],[5,4],[0,-1],[0,9],[4,6],[1,1.5]])assert.equal(fitPart(full,slot,part),full)
})
