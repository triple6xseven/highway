import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {sites} from '../src/city/street-plan.js'
import {intersections,signalAt,red,green,period,avenues,timetable,lanePosition,laneSpeed} from '../src/city/signals.js'

test('Junctions clear both directions, stop at red and award a timed launch once',()=>{
  const poles=sites.filter(o=>o.kind==='signal')
  assert.equal(poles.length,intersections.length*4)
  for(const {delay} of intersections){
    for(let i=0;i<period;i+=.12)assert.ok(signalAt(i,delay)===red||signalAt(i,delay,true)===red)
  }
  const car=timetable().corridors.get(240)[0].cars[0]
  assert.equal(laneSpeed(car,car.phase-1),0)
  assert.ok(Math.abs(lanePosition(car,car.phase-1)-car.station)<.001)
  assert.equal(signalAt(car.phase-1,avenues[3][2]),red)
  assert.equal(signalAt(car.phase,avenues[3][2]),green)
  const g=new City(1,1,'sport')
  g.travel('rush',0,{x:245,z:18,azimuth:0})
  g.player.tank=.3
  for(let n=0;n<270;n++)g.step(1/120,{throttle:n>=170?1:0})
  assert.equal(g.greenStart.count,1)
  assert.ok(g.player.tank>=.46)
  const o=poles[0]
  Object.assign(g.player,{x:o.x,z:o.z+1,v:27,mz:-27,altitude:o.y})
  g.streets.tick(g,1/120)
  assert.ok(g.streets.active.has(o.id))
  assert.ok(g.player.v<27)
})
