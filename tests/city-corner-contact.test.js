import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {configureDrive} from '../src/physics/session.js'
import {drive3Ruleset,ruleset} from '../src/physics/version.js'
import {walls} from '../src/city/walls.js'
import {obstacles} from '../src/city/blocks.js'
import {half,wrap} from '../src/city/atlas.js'

const dt=1/120
// Added to the collision outline after its rectangular core.
const radius=.135,width=1.14-radius,length=2.38-radius

test('A near miss at either end of a real Asterion column does not become a head-on hit',()=>{
  const col=obstacles.find(b=>b.kind==='column'&&b.x===-502&&b.z===-213)
  assert.ok(col,'Asterion retains this test column')
  for(const side of [-1,1]){
    const race=new City(385,1,'sport'),p=race.player
    // At the next tick, both projected gaps fit inside the 13.5 cm radius,
    // but their diagonal is 17.7 cm. The subsequent path clears the rounded
    // tip, then grazes the side without a false damage or braking impulse.
    const x=col.x+side*(col.w*.5+width+.119)
    const z=col.z+col.d*.5+length+.130+28*dt
    assert(race.travel('orbital',0,{x,z,azimuth:0}))
    p.mz=-28;p.v=28
    for(let i=0;i<8;i++){
      race.step(dt,{throttle:.45})
      assert.equal(race.hits,0)
      assert.equal(p.hits,0)
      assert.equal(p.impactSpeed,0)
      assert.ok(p.mz< -27.7,'Most road speed must survive the grazing trace')
    }
    assert.ok(p.z<z-1.7)
    assert.equal(race.bump,-1)
  }
})

test('Angled corner across the toroidal seam rejects only the air gap; real contact separates and counts once',()=>{
  const wall={x:half-.25,z:half-.25,w:1,d:1,y:0,top:15}
  const angle=Math.asin(.6),s=Math.sin(angle),c=Math.cos(angle)
  const nx=.3,nz=Math.sqrt(1-nx*nx)
  const point=distance=>({
    x:wrap(wall.x+wall.w*.5+distance*nx-(s*length-c*width)),
    z:wrap(wall.z+wall.d*.5+distance*nz-(-c*length-s*width))
  })
  const race=new City(1,1,'sport'),p=race.player
  const pose=distance=>Object.assign(p,{...point(distance),azimuth:angle,altitude:.2,mx:-nx*20,mz:-nz*20})
  pose(radius+.005)
  const clear=[p.x,p.z,p.mx,p.mz,p.dynamics.yawRate]
  walls(race,.2,[wall])
  assert.deepEqual([p.x,p.z,p.mx,p.mz,p.dynamics.yawRate],clear)
  assert.equal(race.hits,0)
  pose(radius-.025)
  const energy=()=>p.mx*p.mx+p.mz*p.mz+p.dynamics.yawRate**2*race.setup.inertia/race.setup.mass
  const before=energy(),safe=point(radius)
  walls(race,.2,[wall])
  assert.ok(Math.abs(wrap(p.x-safe.x))<1e-8 && Math.abs(wrap(p.z-safe.z))<1e-8)
  assert.equal(p.azimuth,angle,'Solve impulse, never force the heading')
  assert.ok(energy()<before)
  assert.equal(race.hits,1)
  assert.equal(p.hits,1)
  assert.ok(Math.abs(p.impactSpeed-20)<1e-8 && p.impact>.5 && p.invulnerable>0)
  assert.equal(race.bump,p.s)
  walls(race,.2,[wall])
  assert.equal(race.hits,1)
})

for(const version of [drive3Ruleset,ruleset])test('A rounded underside near miss does not bounce, but a real roof underside retains vertical and hit behavior: '+version,()=>{
  const block={x:0,z:0,w:1,d:1,y:1.55,top:3}
  const race=new City(1,1,'sport'),p=race.player
  assert(configureDrive(race,'sport',null,{},version))
  race.surface.free=true
  const jump={altitude:.4,airV:5,pitchRate:0}
  Object.assign(p,jump,{x:block.w*.5+width+.115,z:block.d*.5+length+.130,azimuth:0})
  walls(race,.1,[block])
  assert.equal(p.altitude,jump.altitude)
  assert.equal(p.airV,jump.airV)
  assert.equal(p.pitchRate,0)
  Object.assign(p,jump,{x:0,z:0})
  walls(race,.1,[block])
  assert.ok(p.altitude<.21 && p.airV<0)
  assert.equal(p.airV,-1.6,'the vertical rebound is the same in both revisions')
  if(version===drive3Ruleset){
    assert.ok(p.pitchRate<0)
    assert.equal(p.pitchRate,-.36)
    assert.equal(p.dynamics.endRate,undefined)
  }else{
    assert.equal(p.pitchRate,0)
    assert.equal(p.dynamics.endRate,0,'a centred slab does not have a pitching lever')
    for(const z of [-1.6,1.6]){
      Object.assign(p,jump,{z})
      p.dynamics.endRate=0
      walls(race,.1,[block])
      assert.ok(p.altitude<.21 && z*p.dynamics.endRate<0)
      assert.ok(Math.abs(p.airV+z*p.dynamics.endRate+1.6)<1e-10,'the local contact point rebounds once')
    }
  }
  assert.equal(race.hits,0)
})
