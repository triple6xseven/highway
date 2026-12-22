import test from 'node:test'
import assert from 'node:assert/strict'
import {driverBench} from './bench-zxc-driver.mjs'

const bench=await driverBench()
const within=(n,min,max,note)=>assert.ok(n>=min&&n<=max,note+': '+n)

test('stock ZXC runs the two-second sprint on full gas, not nitro, from real standing starts',()=>{
  within(bench.garage().secondsTo100,1.9,2.1,'flat Street / Sport garage run')
  for(const preset of ['sport','pro']){
    within(bench.launch('city',preset),1.85,2.15,'City '+preset)
    within(bench.launch('pass',preset),1.83,2.17,'mountain practice '+preset)
    // The regular Highway grid begins on a real ~25% grade. Do not silently
    // flatten the route or manufacture 2.00 s by assigning a speed.
    within(bench.launch('highway',preset),2.25,2.95,'uphill Highway '+preset)
  }
  within(bench.launch('highway','classic'),2.23,2.25,'untouched Classic Arcade')
})

for(const preset of ['sport','pro'])test('ZXC '+preset+' gives the driver a meaningful manual catch in a slide',()=>{
  const caught=bench.slide(preset),held=bench.slide(preset,.8)
  const mirror=bench.slide(preset,-.7,-1)
  assert.deepEqual(bench.slide(preset),caught,'the same launch and pedals must produce the same trajectory')
  assert.equal(held.entrySeconds,caught.entrySeconds,'both runs receive identical input up to 17 degrees')
  within(caught.peakDeg,20,55,'real slide, no snap-spin')
  within(caught.heldSeconds,.40,1.8,'time actually spent between 10 and 65 degrees')
  assert.ok(caught.maxStepDeg<1.6,'no discontinuous angle correction at 120 Hz')
  assert.ok(caught.endDeg<3&&caught.endKmh>55,'countersteer returns to rolling forward')
  assert.ok(held.catchAngle>caught.catchAngle+7,'holding the bend must differ from opposite lock')
  if(preset==='sport')within(held.opposingRack,.25,.85,'restored Sport caster gently unwinds the held rack')
  else assert.ok(held.opposingRack<.18,'Pro must not wind in opposite lock behind the driver')
  assert.ok(Math.abs(mirror.peakDeg-caught.peakDeg)<.03,'no directional bias in the same flat launch')
  assert.ok(Math.abs(mirror.endKmh-caught.endKmh)<.1)
})

for(const preset of ['noobies','sport','pro'])test('ZXC '+preset+' sustains a full-throttle City slide and recovers on a live mountain pass',()=>{
  const city=bench.powerSlide(preset,true,1,null,preset==='sport'?24:0),pass=bench.passTurn(preset)
  assert.equal(city.hits,0,'road furniture must not be doing the catching')
  within(city.heldSeconds,.65,1.4,'time spent between 8 and 65 degrees under full gas')
  // Historic Sport peaked at 33.7° on this contact-free street. Retain the
  // broad old-school arc, not the intervening 179° spin. Pro has less caster.
  within(city.peakDeg,preset==='pro'?15:27,preset==='pro'?48:42,'peak slip')
  within(city.arcDeg,40,95,'car continues turning rather than locking straight')
  assert.ok(city.endDeg<3&&city.endKmh>55,'recover onto the next straight')
  const noFlick=bench.powerSlide(preset,false)
  assert.ok(noFlick.hits===0&&noFlick.peakDeg<40&&noFlick.endDeg<3,'power alone must not snap the car around')
  assert.equal(pass.hits,0)
  within(pass.peakDeg,5,30,'rear traction breaks under a brief e-brake in mountain practice')
  assert.ok(pass.ticks>=117&&pass.endDeg<3,'real pass advances during the recovery')
})

for(const mode of ['noobies','sport','pro'])test('ZXC '+mode+' can fit drift tyres with Street or Drift tuning and still catch a power slide',async()=>{
  const {selectPreset,tuneParts}=await import('../src/physics/profiles.js')
  const catchAt=mode==='sport'?24:0,stock=bench.powerSlide(mode,true,1,null,catchAt)
  for(const [preset,engine] of [['street',0],['drift',0],['drift',1]]){
    const tuning=tuneParts(selectPreset(null,preset),{compound:'drift',engine})
    const run=bench.powerSlide(mode,true,1,tuning,catchAt)
    const note=preset+' / drift tyres / engine '+engine
    assert.equal(run.hits,0,note+': no object should catch the car')
    within(run.peakDeg,stock.peakDeg+2,74,note+': easier to rotate than factory, still a recoverable arc')
    assert.ok(run.heldSeconds>=.65,note+': sustained lateral slip under throttle')
    assert.ok(run.endKmh>50&&run.endDeg<5,note+': actual forward exit, not a spin to a near-stop')
  }
})
