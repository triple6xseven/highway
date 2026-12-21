import test from 'node:test'
import assert from 'node:assert/strict'
import {TrafficContactWindow,visitTraffic} from '../src/city/traffic.js'
import {timetable,lanePosition,avenues,period} from '../src/city/signals.js'
import {size,wrap} from '../src/city/atlas.js'

const {fleet}=timetable()
function check(window,x,z,time){
  const p={x,z},actual=[],expected=[]
  window.visit(p,time,(car,at,dz,speed)=>actual.push([car.id,at,dz,speed]))
  visitTraffic(p,time,16,(car,at,dz,speed)=>expected.push([car.id,at,dz,speed]))
  assert.deepEqual(actual,expected)
  return expected.length
}

test('rolling contact broadphase matches exhaustive ordered traffic on wrapped drives and teleports',()=>{
  const windows=[new TrafficContactWindow(),new TrafficContactWindow()]
  let checked=0
  for(let i=0;i<14000;i++){
    const player=i%2,step=i>>1
    const [road]=avenues[(player+Math.floor(step/700))%avenues.length]
    const x=road+20*Math.sin(step*.005)+player*size
    const z=wrap((player?-1:1)*(1050+step*.567))+player*size
    const time=step/120-(step>=3500?40:0)+player*700
    checked+=check(windows[player],x,z,time)
  }
  assert.ok(checked>1800,'trace must encounter actual traffic')
})

test('cars at contact boundaries cannot enter unnoticed while the window is reused',()=>{
  const cache=new TrafficContactWindow()
  for(const [i,car] of fleet.entries()){
    for(const delta of [-.39999999,.39999999]){
      const t=car.phase+period*i+Math.max(0,car.launch)+2
      const now=t+delta
      const pos=wrap(lanePosition(car,now))
      const sign=Math.sign(car.speed*delta)
      // At the second query the player and car have approached from opposite
      // sides. X and Z sit just inside and outside the exact 16 m contact box.
      for(const boundary of [15.999999,16.000001]){
        const x=car.x-boundary,z=pos+sign*boundary
        check(cache,x-11.9999,z+sign*11.9999,t)
        check(cache,x,z,now)
      }
    }
  }
})
