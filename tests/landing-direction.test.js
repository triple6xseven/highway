import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {setupPass} from '../src/touge-run.js'
import {driveCourse} from '../src/physics/session.js'
import {ruleset,supportRuleset,stepSeconds as dt} from '../src/physics/version.js'

// A twin still 3m above the very same deck isolates the touchdown impulse
// from aerodynamic drag, course-frame rotation and deliberate steering.
const archived=supportRuleset+'-sport2'
function tick({index,vx,version,height,station=1760}){
  const g=new Drift(668,2)
  assert(setupPass(g,1,{index,version}))
  const p=g.player
  Object.assign(p,{s:station,v:20,vx,yaw:.4,airborne:true,airY:height,airV:-17})
  g.curvature=g.course.curvature(p.s)
  driveCourse(g,dt,{steer:.2,throttle:.4})
  return p
}

for(const index of [1,14])test('Downhill '+index+': shock does not steer a crossing car or erase its yaw',()=>{
  for(const vx of [-12,0,12]){
    const from={index,vx,version:ruleset}
    const air=tick({...from,height:3}),land=tick({...from,height:.001})
    assert(air.airborne&&!land.airborne)
    assert.equal(air.yaw,land.yaw)
    const retention=land.v/air.v
    assert(retention>0.86&&retention<.99)
    assert(Math.abs(land.vx-air.vx*retention)<1e-12,
      'lateral m/s '+land.vx+' vs physically consistent '+air.vx*retention)
    const oldAir=tick({...from,version:archived,height:3}),oldLand=tick({...from,version:archived,height:.001})
    assert.equal(oldLand.vx,oldAir.vx,'archived sport2 preserves its original one-axis impulse')
    assert.deepEqual(oldAir,air,'arrival fix does not steer in flight')
    assert.equal(oldLand.v,land.v,'no change to longitudinal speed or launch dynamics')
  }
})
