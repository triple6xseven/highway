import test from 'node:test'
import assert from 'node:assert/strict'
import {engineWave} from '../src/engine-wave.js'

// Independent, direct evaluation at harmonic k. No incremental rotations;
// this catches phase drift over 180 partials as well as shifts of one harmonic.
function directVoice(spec,intake,character,k){
  const n=spec.bank.length,order=k/n,body=character?.body??1,runner=character?.intake??1,edge=character?.edge??1
  const width=intake ? .155/runner : .31*spec.pipe*body
  const ring=intake ? .14+.9*order/(order+1.12) : .92+.19*Math.cos(k*.47)
  const reflection=.46*(intake?runner:body),travel=order*(intake?1.45*runner:2.1*body)*spec.pipe
  let x=0,y=0
  for(let i=0;i<n;i++){
    const level=spec.bank[i],offset=spec.delay*(1-level)+.009*Math.sin((i+1)*3.81)
    const phase=2*Math.PI*order*(i+(spec.spacing?.[i]??0)+(intake?-.26-offset*.57:offset))
    const weight=intake?1.09-level*.57:level
    x+=weight*Math.cos(phase)
    y+=weight*Math.sin(phase)
  }
  const scale=ring/(1+(width*order)**2)*(1+(edge-1)*order/(2+order))/n
  const u=1-reflection*Math.cos(travel),v=reflection*Math.sin(travel)
  return [scale*(x*u-y*v),scale*(x*v+y*u)]
}

test('rotated crank pulses preserve the direct 180-harmonic spectrum for even and irregular firing intervals',()=>{
  let coefficients=0
  for(const n of [4,5,6,8,10,12])for(const intake of [false,true])for(const tuned of [false,true]){
    const bank=Array.from({length:n},(_,i)=>i===0?1:.21+.78*((3*i+1)%7)/7)
    const spec={bank,spacing:tuned?bank.map((v,i)=>.18*Math.cos(2*i+v)):undefined,delay:.17,pipe:1.55}
    const character=tuned?{body:1.21,intake:.76,edge:1.28}:null
    const [re,im]=engineWave({createPeriodicWave:(r,i)=>[r,i]},spec,intake,character)
    assert.equal(re.length,181)
    assert.equal(im.length,181)
    assert.equal(re[0],0)
    assert.equal(im[0],0)
    for(let k=1;k<=180;k++){
      const expected=directVoice(spec,intake,character,k)
      for(const [index,actual] of [[0,re[k]],[1,im[k]]]){
        const v=expected[index]
        assert.ok(Math.abs(actual-v)<=1e-13+Math.abs(v)*1e-7,`${n} cylinders at harmonic ${k}: ${actual} vs ${v}`)
        coefficients++
      }
    }
  }
  assert.equal(coefficients,8640)
})
