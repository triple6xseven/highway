import test from 'node:test'
import assert from 'node:assert/strict'
import {RadioSwipe} from '../src/radio-swipe.js'

test('short guided swipes switch one station in either direction on compact and wide pills',()=>{
  for(const width of [126,149])for(const dx of [-28,28]){
    const swipe=new RadioSwipe(width)
    assert(swipe.begin(1,70,20))
    assert.equal(swipe.move(1,70+dx,23),dx<0?'left':'right')
    assert.deepEqual(swipe.end(1,70+dx,23),{type:'step',direction:dx<0?1:-1})
    assert.equal(swipe.end(1,70+dx,23),null)
  }
})
test('short jitter taps while vertical, diagonal, cancelled and foreign fingers never tune',()=>{
  const swipe=new RadioSwipe()
  swipe.begin(1,50,20)
  assert.deepEqual(swipe.end(1,55,26),{type:'tap'})
  swipe.begin(2,50,20)
  assert.equal(swipe.move(2,51,35),null)
  assert.deepEqual(swipe.end(2,12,35),{type:'cancel'})
  swipe.begin(3,50,20)
  assert.deepEqual(swipe.end(3,15,53),{type:'cancel'})
  swipe.begin(4,50,20)
  assert.equal(swipe.begin(5,20,20),false)
  assert.equal(swipe.end(5,20,20),null)
  assert(swipe.cancel(4))
  assert.equal(swipe.end(4,15,20),null)
})
test('tracing away from the station dial and back never opens the receiver',()=>{
  const swipe=new RadioSwipe()
  swipe.begin(1,50,20)
  swipe.move(1,13,22)
  assert.deepEqual(swipe.end(1,50,20),{type:'cancel'})
})
