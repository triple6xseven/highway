import test from 'node:test'
import assert from 'node:assert/strict'
import {readGamepads} from '../src/browser-gamepads.js'
import {splitInput,splitKeys,splitOptions} from '../src/split-input.js'
import {createKeymap} from '../src/keyboard.js'

test('Gamepad reads are optional, preserve native binding and keep sparse device slots',()=>{
  assert.equal(readGamepads({},{}),null)
  assert.equal(readGamepads({getGamepads(){throw new DOMException('Denied','SecurityError')}},{}),null)
  assert.equal(readGamepads({get getGamepads(){throw new Error('Unavailable')}},{}),null)
  const pad={index:1,connected:true},result=[null,pad]
  const nav={getGamepads(){assert.equal(this,nav);return result}}
  assert.equal(readGamepads(nav,{}),result)
  assert.deepEqual(readGamepads({getGamepads:()=>({0:null,1:pad,length:2})},{}),result)
})

test('Known Permissions Policy denies without triggering native access; unknown directives use the native guard',()=>{
  let reads=0,probes=0,allowed=false
  const devices=[null]
  const nav={getGamepads(){++reads;return devices}}
  const policy={features(){++probes;return ['gamepad']},allowsFeature(feature){
    assert.equal(feature,'gamepad')
    return allowed
  }}
  assert.equal(readGamepads(nav,{featurePolicy:policy}),null)
  assert.equal(readGamepads(nav,{permissionsPolicy:policy}),null)
  assert.deepEqual([reads,probes],[0,1])
  allowed=true
  assert.equal(readGamepads(nav,{permissionsPolicy:policy}),devices)
  assert.deepEqual([reads,probes],[1,1])
  assert.equal(readGamepads(nav,{featurePolicy:{features:()=>['camera'],allowsFeature:()=>assert.fail()} }),devices)
})

test('Split screen keeps preferred pads but falls back to both keyboards when the browser denies them',()=>{
  const saved={split:{pads:[0,1]}}
  splitOptions(saved)
  const games=[{player:{}},{player:{}}]
  const keys=createKeymap(null,splitKeys)
  let pads=null
  const controls=splitInput(saved,keys,()=>{},()=>pads)
  const key=(code,type='keydown')=>controls.key({code,type})
  key('KeyW');key('ArrowUp')
  const throttle=()=>controls.poll(1,games,'drive').map(s=>s.throttle)
  assert.deepEqual(throttle(),[1,1])
  assert.deepEqual(saved.split.pads,[0,1])
  assert.equal(saved.split.usePads,true)
  const pad=index=>({connected:true,index,mapping:'standard',axes:[0,0,0,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:i===0,value:Number(i===0)}))})
  pads=[null,pad(1)]
  assert.deepEqual(throttle(),[0,1],'an ordinary unplug must not move P2 to P1 or reveal P1 keyboard')
  pads=[]
  assert.deepEqual(throttle(),[0,0])
  pads=null
  key('KeyW','keyup');key('ArrowUp','keyup')
  assert.deepEqual(throttle(),[0,0])
})
