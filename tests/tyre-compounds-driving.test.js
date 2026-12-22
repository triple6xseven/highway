import test from 'node:test'
import assert from 'node:assert/strict'
import {tyreBench} from './bench-tyre-compounds.mjs'

const bench=await tyreBench()

test('a factory Workshop car is physically identical to the car with no tune',()=>{
  const parts={compound:'street',engine:0,brakes:0,suspension:0,weight:0,gearbox:0}
  const advanced={gear1:0,rackSpeed:0,brakePressure:0,frontResponse:0,rearResponse:0}
  assert.deepEqual(bench.roadTest(parts,advanced),bench.roadTest())
  assert.deepEqual(bench.rig(parts,advanced),bench.rig())
})

test('drag trades cornering for launch, drift loosens only the rear; grip leads the lateral sweep',()=>{
  const [street,sport,grip,drift,drag]=['street','sport','grip','drift','drag'].map(compound=>({
    road:bench.roadTest({compound}),force:bench.rig({compound})}))
  assert.ok(drag.road.launch<sport.road.launch&&sport.road.launch<street.road.launch)
  assert.ok(drag.road.launch<grip.road.launch&&drift.road.launch>=street.road.launch)
  for(const axle of [0,1])for(let i=0;i<4;i++){
    const stock=street.force[axle][i],ratio=drift.force[axle][i]/stock
    assert.ok(grip.force[axle][i]>sport.force[axle][i]&&sport.force[axle][i]>stock)
    assert.ok(drag.force[axle][i]<stock*.90)
    assert.ok(axle===1?ratio<.90:ratio>1,'drift tyre preserves front bite and frees the rear')
  }
  // The actual rear tyre builds force over a slip sweep then bleeds it off
  // progressively, rather than snapping to zero or clamping the car’s yaw.
  const [initial,moderate,peak,sliding]=drift.force[1]
  assert.ok(initial>0&&moderate>initial&&peak>moderate&&sliding<peak&&sliding>peak*.72)
})

test('stages and Workshop dials change the measured drive, not only its garage rating',()=>{
  const base=bench.roadTest()
  assert.ok(bench.roadTest({engine:3}).passingKmh>base.passingKmh+2,'rolling acceleration, 144 km/h for two seconds')
  assert.ok(bench.roadTest({weight:3}).passingKmh>base.passingKmh+1)
  assert.ok(bench.roadTest({gearbox:3}).shifting<base.shifting*.8)
  assert.ok(bench.roadTest({suspension:3}).peakRoll<base.peakRoll*.89)
  assert.ok(bench.roadTest({brakes:3}).stop<base.stop*.94,'same 55% pedal from 100 km/h')
  const up=bench.roadTest(null,{brakePressure:20}),down=bench.roadTest(null,{brakePressure:-20})
  assert.ok(up.stop<base.stop&&down.stop>base.stop)
  assert.ok(bench.roadTest(null,{rackSpeed:20}).initialRack>base.initialRack*1.1)
  assert.ok(bench.roadTest(null,{gear1:5}).firstUpshiftKmh<base.firstUpshiftKmh-.8)
  const open=bench.roadTest(null,null,{diff:-25}),locked=bench.roadTest(null,null,{diff:25})
  assert.equal(open.launch,locked.launch,'no left/right load imbalance on a straight')
  assert.ok(Math.abs(open.yaw-locked.yaw)>.0005,'differential changes the response under cornering load')
})

test('front and rear response dials alter force at small slip independently',()=>{
  const [f,r]=bench.rig(),[fTuned,rStock]=bench.rig(null,{frontResponse:15})
  const [fStock,rTuned]=bench.rig(null,{rearResponse:-15})
  assert.ok(fTuned[0]>f[0]*1.10&&rTuned[0]<r[0]*.90)
  assert.deepEqual(fStock,f)
  assert.deepEqual(rStock,r)
})
