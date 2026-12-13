import test from 'node:test'
import assert from 'node:assert/strict'
import { horizontalTilt } from '../src/input.js'

test('screen-right tilt has the same sign in portrait and either landscape', () => {
  for(const angle of [0,90,-90,180,270]){
    const a=angle*Math.PI/180
    for(const lean of [-22,-3,0,3,22]){
      const result=horizontalTilt(lean*Math.sin(a),lean*Math.cos(a),angle)
      assert.ok(Math.abs(result-lean)<.00001)
    }
  }
})

test('pitch alone cannot steer and orientation flips remain finite',()=>{
  for(let beta=-180;beta<=180;beta+=10){
    assert.equal(Math.abs(horizontalTilt(beta,0,0)),0)
    for(let gamma=-90;gamma<=90;gamma+=15)
      assert.ok(Math.abs(horizontalTilt(beta,gamma,90))<=90)
  }
})
