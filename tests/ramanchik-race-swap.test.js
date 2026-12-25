import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {ramanchikId} from '../src/collection.js'
import {City} from '../src/city/drive.js'
import {Arcade} from '../src/arcade.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {configureDrive} from '../src/physics/session.js'
import {getSetup,selectPreset,tuneParts,profiles} from '../src/physics/profiles.js'
import {measureSetup} from '../src/physics/bench.js'
import {ruleset,pivotRuleset,stepSeconds as dt} from '../src/physics/version.js'

const parts={compound:'drift',engine:3,gearbox:3,brakes:3,suspension:3,weight:3}
const max=preset=>tuneParts(selectPreset(null,preset),parts)
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')

test('already saved max parts equip the taxi-specific swap, preserving stock, earlier stages and all other cars',()=>{
  const tune=max('drift'),s=getSetup(ramanchikId,tune),old=getSetup(ramanchikId,tune,false,false,false,false,true)
  assert.equal(digest(old),'efcd8d106f330f4ee01769a43ac6c5c11ef2d636d36d9d4549e5c1cf04c52a56')
  assert.equal(old.hp,288);assert.equal(s.hp,901)
  assert.equal(s.torque,979.4);assert.equal(s.mass,old.mass);assert.equal(s.inertia,old.inertia)
  assert.equal(s.wheelbase,old.wheelbase);assert.equal(s.drive,'RWD')
  assert(s.compoundRear<1&&s.compoundRear<s.compoundFront)
  for(const p of ['street','drift','grip','highway'])for(let car=0;car<profiles.length;car++){
    if(car===ramanchikId)continue
    assert.deepEqual(getSetup(car,max(p)),getSetup(car,max(p),false,false,false,false,true))
  }
  for(const stage of [0,1,2]){
    const t=tuneParts(tune,{engine:stage})
    assert.deepEqual(getSetup(ramanchikId,t),getSetup(ramanchikId,t,false,false,false,false,true))
  }
  assert.equal(getSetup(ramanchikId).hp,244)
  assert.equal(getSetup(ramanchikId,tuneParts(tune,{compound:'grip'})).compoundRear,1.17)
  const before=measureSetup(old),after=measureSetup(s),highway=measureSetup(getSetup(ramanchikId,max('highway')))
  assert.deepEqual(before,{name:'RAMANCHIK',secondsTo100:6.19,peakKmh:224,stopMetres:40.5})
  assert(after.secondsTo100>=2.1&&after.secondsTo100<=3.2&&after.peakKmh>=295)
  assert(highway.peakKmh>=345&&highway.peakKmh>after.peakKmh)
  assert(after.stopMetres>=30&&after.stopMetres<=43)
})

test('old pivot2 checkpoints reconstruct the original max engine and exact subsequent player trajectory',()=>{
  const g=new Arcade(8274,ramanchikId)
  assert(configureDrive(g,'pro',max('drift'),{},pivotRuleset))
  for(let i=0;i<120;i++)g.step(dt,{throttle:.8,steer:.12})
  const restored=restoreCheckpoint(checkpoint(g))?.race
  assert(restored)
  assert.equal(restored.surface.version,pivotRuleset)
  assert.equal(restored.setup.hp,288)
  assert.equal(digest(restored.setup),'efcd8d106f330f4ee01769a43ac6c5c11ef2d636d36d9d4549e5c1cf04c52a56')
  for(let i=0;i<480;i++){
    const cmd={throttle:i<240?1:.5,steer:i<240?0:i<310?.8:-.2,handbrake:Number(i>=280&&i<300)}
    restored.step(dt,cmd)
  }
  assert.equal(digest(restored.player),'e0362a2e93d4f135f31183f482d5bee7bfb3952ede9e407785623828b28c4f13')
  const fresh=new Arcade(8274,ramanchikId)
  assert(configureDrive(fresh,'pro',max('drift')))
  const next=restoreCheckpoint(checkpoint(fresh))?.race
  assert.equal(next.surface.version,ruleset);assert.equal(next.setup.hp,901)
})

// Separate acceptance panel: four entry speeds under explicit throttle,
// finite brake flick and countersteer. No manufactured yaw or sideslip.
for(const handling of ['sport','pro'])test('race taxi holds and catches a real mirrored City drift at four entry speeds — '+handling,()=>{
  for(const entry of [15,19,23,24])for(const sign of [-1,1]){
    const g=new City(8274,ramanchikId,handling,max('drift')),p=g.player
    assert(g.travel('drift',0,{x:-480,z:220,azimuth:0}))
    let ticks=0,peak=0,useful=0,rate=0
    while(p.v<entry&&ticks++<600)g.step(dt,{throttle:1})
    assert(p.v>=entry)
    for(let i=0;i<480;i++){
      const t=i*dt,turn=handling==='sport'?.42:.57,catchAt=handling==='sport'?1.1:1.26
      const steer=sign*(t<turn?.90:t<catchAt?.42:t<2.1?-.3:0)
      g.step(dt,{steer,throttle:t<turn?.57:t<catchAt?.75:t<2.1?.38:.44,
        handbrake:Number(t>.16&&t<(handling==='sport'?.32:.35))})
      const deg=Math.abs(p.slip)*180/Math.PI
      peak=Math.max(peak,deg);rate=Math.max(rate,Math.abs(p.dynamics.yawRate))
      if(deg>=10&&deg<=65)useful++
      assert(!p.airborne)
    }
    assert(peak>25&&peak<65&&useful*dt>1&&rate<2.2,JSON.stringify({entry,sign,peak,useful:useful*dt,rate,exit:p.v*3.6,hits:g.hits,x:p.x,z:p.z}))
    assert.equal(g.hits,0)
    assert(Math.abs(p.slip)<.025&&p.v*3.6>85)
  }
})

test('the powertrain swap still honours a real City obstacle at an excessive entry',()=>{
  const g=new City(8274,ramanchikId,'sport',max('drift')),p=g.player
  assert(g.travel('drift',0,{x:-480,z:220,azimuth:0}))
  for(let i=0;i<600&&p.v<26;i++)g.step(dt,{throttle:1})
  assert(p.v>=26)
  for(let i=0;i<480;i++){
    const t=i*dt
    g.step(dt,{steer:-(t<.42?.90:t<1.1?.42:t<2.1?-.3:0),
      throttle:t<.42?.57:t<1.1?.75:t<2.1?.38:.44,
      handbrake:Number(t>.16&&t<.32)})
  }
  assert.equal(g.hits,1)
  assert(p.v*3.6<60)
})
