import test from 'node:test'
import assert from 'node:assert/strict'
import {IOSOverload} from '../src/ios-overload.js'

function replay(gaps,guard=new IOSOverload(),time=0){
  return gaps.map(gap=>guard.sample(time+=gap,gap))
}
test('good or uneven 30 FPS cadence and an isolated long interruption do not pause',()=>{
  const mixed=[17,33,45,120,33,82,17,50]
  assert.ok(replay([...Array(20).fill(mixed).flat(),1534,...Array(80).fill(33)]).every(x=>!x))
})
test('sustained severe stalls pause before the larger interruption',()=>{
  const slow=[156,171,210,210,231,123,220,573,1534]
  const first=replay(slow).indexOf(true)
  assert.equal(first,5)
})
test('a second long interruption pauses only when close to the first',()=>{
  assert.deepEqual(replay([573,1534]),[false,true])
  assert.ok(replay([573,...Array(180).fill(33),1534]).every(x=>!x))
})
test('healthy intervals and a new or resumed ride clear sustained evidence',()=>{
  const guard=new IOSOverload()
  assert.ok(replay([220,220,220,220,...Array(27).fill(33),220],guard).every(x=>!x))
  guard.reset()
  assert.ok(replay([1534,33,33],guard).every(x=>!x))
})
