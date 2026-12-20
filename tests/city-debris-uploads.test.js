import assert from 'node:assert/strict'
import test from 'node:test'
import {Color,Scene} from 'three'
import {makeCityTraffic} from '../src/city/traffic-view.js'
import {TrafficPasses} from '../src/city/traffic.js'
import {mockBufferUploads} from './mock-buffer-uploads.js'

test('debris uploads visible poses only and reuses the same visible palette across bursts and wrap',()=>{
  const scene=new Scene(),flow=new TrafficPasses(),p={x:-1079,z:1081}
  const show=makeCityTraffic(scene,{reach:{value:300}})
  const chips=scene.children.at(-1),mock=mockBufferUploads()
  const tints=[0xffdc87,0xeb3978,0xff9b54].map(tint=>new Color(tint).toArray().map(Math.fround))
  const frame=(time,eco,draw,modeChanged=false,cold=false,quiet=false)=>{
    flow.clock=time
    show({player:p,trafficFlow:flow},{intersectsSphere:()=>false},eco,quiet)
    if(!draw||!chips.visible)return
    const before=mock.calls.length
    const mats=mock.upload(chips.instanceMatrix),colors=mock.upload(chips.instanceColor)
    const n=eco?5:10,rows=chips.count
    assert(rows>0&&rows%n===0)
    assert.deepEqual(mats.subarray(0,rows*16),chips.instanceMatrix.array.subarray(0,rows*16))
    for(let i=0;i<rows;i++){
      const j=i%n
      assert.deepEqual(Array.from(colors.subarray(i*3,i*3+3)),tints[j===0?0:j%3===0?1:2])
    }
    const calls=mock.calls.slice(before)
    assert.deepEqual(calls,cold?[{type:'allocate',bytes:60*64},{type:'allocate',bytes:60*12}]:
      [{type:'update',bytes:rows*64},...(modeChanged?[{type:'update',bytes:60*12}]:[])])
  }
  flow.explode(4,1079,0,-1079,12)
  frame(.02,false,true,false,true)
  frame(.06,false,true)
  flow.explode(17,-1077,1,1079,-3)
  frame(.09,false,false)
  p.x=1081
  frame(.1,false,true)
  frame(.14,true,false)
  frame(.16,true,true,true)
  frame(.18,true,true)
  frame(.2,false,true,true)
  frame(.22,true,false,false,false,true)
  assert.equal(chips.visible,false)
  frame(.24,false,true)
  mock.drop(chips.instanceMatrix)
  mock.drop(chips.instanceColor)
  frame(.34,false,true,false,true)
  frame(2,false,false)
  assert.equal(chips.visible,false)
})
