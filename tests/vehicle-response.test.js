import test from 'node:test'
import assert from 'node:assert/strict'
import {response} from '../src/physics/damping.js'
import {stepSeconds} from '../src/physics/version.js'

test('fixed-tick response reuses the full-precision gain, arbitrary dt is not quantized',()=>{
  const rates=[3.1,4.7,12,17,18,22,26,30,32,36,37,51]
  for(const rate of rates){
    const gain=response(rate)
    for(const dt of [0,stepSeconds,stepSeconds+Number.EPSILON,1/60,1/144,.0027,stepSeconds])
      assert.equal(gain(dt),1-Math.exp(-rate*dt))
  }
})

test('the fixed integration step evaluates each response once, not once per axle or tick',()=>{
  const exp=Math.exp
  let calls=0
  Math.exp=x=>{calls++;return exp(x)}
  try{
    const gain=response(4.7)
    assert.equal(calls,1)
    for(let i=0;i<120;i++)gain(stepSeconds)
    assert.equal(calls,1)
    gain(1/90)
    assert.equal(calls,2)
  }finally{Math.exp=exp}
})
