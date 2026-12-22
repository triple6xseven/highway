import test from 'node:test'
import assert from 'node:assert/strict'
import {getSetup,selectPreset,tuneCustom,tuneParts,tuneAdvanced,validateTuning,ZXC_RAW_PRESET} from '../src/physics/profiles.js'
import {loadSetup,saveSetup} from '../src/garage-setups.js'
import {driverBench} from './bench-zxc-driver.mjs'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {chooseDrive} from '../src/physics/session.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {startPass} from '../src/touge-run.js'

const raw=selectPreset(null,ZXC_RAW_PRESET)
const custom=tuneAdvanced(tuneParts(tuneCustom(null,{diff:21,lock:3}),{engine:3,compound:'drift'}),{rackSpeed:9})
const parked=selectPreset(custom,ZXC_RAW_PRESET)
test('Raw is an explicit ZXC-only choice that parks rather than destroys the workshop build',()=>{
  assert.deepEqual(raw,{version:2,preset:'zxc-raw'})
  assert.equal(validateTuning({...raw,version:1}),null)
  assert.deepEqual(selectPreset({preset:'street',version:1},ZXC_RAW_PRESET),raw)
  assert.equal(validateTuning(parked,30),null)
  assert.equal(getSetup(30,parked),getSetup(30))
  assert.equal(getSetup(undefined,raw),getSetup(0))
  assert.equal(getSetup(31,raw,false,false,false,true),getSetup(31,null,false,false,false,true),'archived Tune2 cannot opt into Raw')
  const book={}
  assert.equal(saveSetup(book,30,'Not a ZXC',parked),null)
  const row=saveSetup(book,31,'Raw',parked);assert(row)
  assert.deepEqual(loadSetup(JSON.parse(JSON.stringify(book)),31,row.id),parked)
  assert.equal(getSetup(31,parked),getSetup(31,null,false,false,true),'immutable stock ZXC2 build, even with parked parts')
  assert.deepEqual(selectPreset(parked,'custom'),custom)
  assert.deepEqual(getSetup(31,selectPreset(parked,'custom')),getSetup(31,custom))
  assert.ok(selectPreset(raw,'custom')?.custom,'create a fresh custom slot after choosing Raw')
})

// Captured independently on f6d6fb2 (parent of 72fc616), directly from City
// under fixed 120 Hz inputs. The old high-angle spin is intentional in Raw.
const old={sport:[179.19221932635904,129.3186857642537,44.04967185558667,47.252328196179874],
  pro:[179.91454887387073,146.89827741955372,75.87224946521305,57.369063269251235]}
const bench=await driverBench()
for(const mode of ['sport','pro'])test('ZXC Raw reproduces shipping '+mode+' power-slide and default remains catchable',()=>{
  const run=bench.powerSlide(mode,true,1,parked)
  assert.equal(run.hits,0)
  for(const [i,key] of ['peakDeg','arcDeg','endDeg','endKmh'].entries())
    assert(Math.abs(run[key]-old[mode][i])<1e-7,mode+' '+key+' differs from the original run: '+run[key])
  const stable=bench.powerSlide(mode,true,1,null,mode==='sport'?24:0)
  assert(stable.peakDeg<45&&stable.endDeg<1)
})

test('ZXC Raw survives a Highway resume and reaches mountain practice, not verified competition',()=>{
  const g=new Arcade(23,31);assert(chooseDrive(g,'pro',parked))
  for(let i=0;i<60;i++)g.step(dt,{throttle:.9,steer:.20})
  const restored=restoreCheckpoint(checkpoint(g))?.race
  assert(restored);assert.deepEqual(restored.tune,parked);assert.equal(restored.setup,g.setup)
  for(let i=0;i<160;i++)for(const r of [g,restored])r.step(dt,{throttle:.63,steer:-.18})
  for(const key of ['v','vx','s','x','yaw','slip','rpm'])assert.equal(restored.player[key],g.player[key])
  const personal=new Drift(668,31);assert(startPass(personal,'practice',1,{index:0,preset:'pro',tuning:raw}))
  assert.equal(personal.setup,g.setup)
  for(const event of ['attack','slide']){const checked=new Drift(668,31);assert(startPass(checked,event,1,{index:0,preset:'pro',tuning:raw}));assert.equal(checked.setup,getSetup(31))}
})
