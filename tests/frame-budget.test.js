import test from 'node:test'
import assert from 'node:assert/strict'
import { FrameBudget } from '../src/frame-budget.js'
function stream(b,fps,seconds){
  let changes=0
  for(let i=0;i<fps*seconds;i++)changes+=Number(b.sample(1/fps))
  return changes
}
test('isolated stutters and a short stall do not lower resolution',()=>{
  const b=new FrameBudget()
  stream(b,60,8)
  stream(b,20,1)
  stream(b,60,9)
  assert.equal(b.level,0)
})
test('sustained load drops to a bounded budget, recovery is gradual',()=>{
  const b=new FrameBudget()
  assert.equal(stream(b,30,30),2)
  assert.equal(b.level,4)
  assert.equal(b.scale(1.1),.8)
  assert.equal(stream(b,60,10),0)
  assert.equal(stream(b,60,8),1)
  assert.equal(b.level,3)
  assert.equal(stream(b,60,80),3)
  assert.equal(b.scale(3),3)
  assert.equal(stream(b,48,5),1)
  b.reset()
  assert.equal(b.level,0)
})
