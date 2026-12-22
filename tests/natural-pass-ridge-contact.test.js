import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {setupPass} from '../src/touge-run.js'
import {tougeLength} from '../src/touge-track.js'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {stepSeconds as dt} from '../src/physics/version.js'

// No ramp, injected launch, modified course or synthetic vertical force.
// Sample the same physical station and travel direction on both representations.
function clearance(index,landmark,direction,city,kph){
  const apex=direction===1?landmark:tougeLength-landmark, start=apex-10
  const g=city?new City(101,1,'sport'):new Drift(668,1),p=g.player,v=kph/3.6
  let station,altitude
  if(city){
    const gate=climbs[index],d=direction===1?crest-start:crest-tougeLength+start
    const pose=ridgePoint(gate,d)
    if(direction===1)pose.azimuth+=Math.PI
    assert.ok(g.travel(gate.id,0,pose))
    p.mx=v*Math.sin(pose.azimuth);p.mz=-v*Math.cos(pose.azimuth)
    station=()=>direction===1?crest-p.climb:p.climb-crest+tougeLength
    altitude=()=>p.altitude
  }else{
    assert.ok(setupPass(g,direction,{index}))
    p.s=start;g.curvature=g.course.curvature(start)
    station=()=>p.s
    altitude=()=>g.course.height(p.s)+p.airY
  }
  p.v=p.dynamics.frontWheel=p.dynamics.rearWheel=p.dynamics.longitudinal=v
  let height=0
  for(let n=0;n<180&&station()<apex+4;n++){
    const y=altitude(),vy=p.airV,flying=p.airborne
    g.step(dt,{throttle:.4})
    if(flying&&p.airborne)
      assert.ok(Math.abs((altitude()-y)-(vy+p.airV)*dt*.5)<1e-8,'must follow a ballistic arc')
    if(p.airborne)height=Math.max(height,p.airY)
    assert.equal(g.hits||p.hits||0,0,'guardrail or other collision contaminated the sample')
  }
  assert.ok(station()>=apex+4,'must drive across the crest')
  return height
}

for(const city of [false,true])test((city?'Connected City passes':'Standalone passes')+': attainable speed and crest shape determine loss of contact',()=>{
  for(const direction of [1,-1]){
    const ride=(index,s,kph)=>clearance(index,s,direction,city,kph)
    assert.equal(ride(0,851,72),0,'Midnight: wheels stay down at 72 km/h')
    assert.ok(ride(0,851,151)>.15,'Midnight: lose contact at 151 km/h')
    assert.equal(ride(8,1296.75,205),0,'Saltglass: wide crest is not a jump even at 205 km/h')
    assert.equal(ride(10,1091,151),0,'Vesper: intermediate crest stays grounded at 151 km/h')
    assert.ok(ride(10,1091,205)>.02,'Vesper: reach takeoff speed at 205 km/h')
  }
})
