import test from 'node:test'
import assert from 'node:assert/strict'
import {SoloPhonePressure} from '../src/solo-phone-pressure.js'

function feed(guard,ride,count,seconds,excluded=false){
  let warnings=0
  for(let i=0;i<count;i++)if(guard.sample(ride,seconds,excluded))warnings++
  return warnings
}
test('four consecutive severe windows warn once per solo ride, no repeat after Resume',()=>{
  const guard=new SoloPhonePressure(),ride={pass:{event:'practice'}}
  assert.equal(feed(guard,ride,16,.25),0)
  assert.equal(feed(guard,ride,1,.25),1)
  guard.reset()
  assert.equal(feed(guard,ride,60,.25),0)
  assert.equal(feed(guard,{},17,.25),1,'a fresh drive can issue its own warning')
})
test('normal capped phones, moderate load, isolated stalls and transient cold starts do not warn',()=>{
  for(const dt of [1/120,1/60,1/30,1/12,1/8]){
    const guard=new SoloPhonePressure(),ride={}
    assert.equal(feed(guard,ride,200,dt),0)
    for(let i=0;i<5;i++){
      assert.equal(feed(guard,ride,1,18),0)
      assert.equal(feed(guard,ride,7,.25),0)
      assert.equal(feed(guard,ride,80,1/30),0)
    }
  }
})
test('manual pause, foreground and route boundaries never stitch pressure windows together',()=>{
  const p=new SoloPhonePressure(),r={city:true,player:{ridge:0}}
  for(let i=0;i<2;i++){assert.equal(feed(p,r,13,.25),0);p.reset()}
  assert.equal(feed(p,r,13,.25),0)
  r.player.ridge=1
  assert.equal(feed(p,r,13,.25),0)
  assert.equal(feed(p,{},13,.25),0)
})
test('networked seats, trials, ghosts, ranked passes, lessons and other owners do not trigger',()=>{
  for(const ride of [{match:{}},{openLAN:{}},{trial:true},{ghost:{}},{lesson:{}},{pass:{event:'attack'}}]){
    const p=new SoloPhonePressure()
    assert.equal(feed(p,ride,40,.4),0)
  }
  const p=new SoloPhonePressure(),ride={}
  assert.equal(feed(p,ride,13,.25),0)
  assert.equal(feed(p,ride,40,.4,true),0)
  assert.equal(feed(p,ride,13,.25),0)
  ride.openLAN={}
  assert.equal(feed(p,ride,30,.4),0)
  delete ride.openLAN
  assert.equal(feed(p,ride,13,.25),0)
})
