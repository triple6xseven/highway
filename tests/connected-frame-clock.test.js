import test from 'node:test'
import assert from 'node:assert/strict'
import {installConnectedFrameClock} from './connected-frame-clock.js'

test('connected fixture delivers actual callbacks, fixes only maneuver deltas, and resumes real cadence',()=>{
  const callbacks=[],seen=[]
  const host={requestAnimationFrame(fn){callbacks.push(fn);return callbacks.length}}
  installConnectedFrameClock(host)
  const frame=(now,count=1)=>{
    for(let i=0;i<count;i++)host.requestAnimationFrame(t=>seen.push(t))
    callbacks.splice(0).forEach(fn=>fn(now))
  }
  frame(100);frame(950,2)
  assert.deepEqual(seen,[100,950,950],'real wall gaps and same-frame timestamps preserved')
  host.connectedFrameClock.fixed(true)
  frame(1600,2);frame(1700)
  assert.ok(Math.abs(seen[3]-seen[2]-1000/60)<1e-8)
  assert.equal(seen[3],seen[4])
  assert.ok(Math.abs(seen[5]-seen[4]-1000/60)<1e-8)
  host.connectedFrameClock.interrupt()
  frame(1720);frame(1740)
  assert.ok(seen[6]-seen[5]>500,'explicit 600ms interruption is not clamped')
  assert.ok(Math.abs(seen[7]-seen[6]-1000/60)<1e-8,'one gap only')
  host.connectedFrameClock.fixed(false)
  frame(1750);frame(2450)
  assert.ok(Math.abs(seen[8]-seen[7]-10)<1e-8)
  assert.ok(Math.abs(seen[9]-seen[8]-700)<1e-8,'subsequent measurement keeps actual >500ms gap')
  assert.throws(()=>host.connectedFrameClock.interrupt(),/fixed/)
})


test('bounded local-drive fixture may use 100ms timestamps without changing wall gaps outside the fixture',()=>{
  const callbacks=[],seen=[]
  const host={requestAnimationFrame(fn){callbacks.push(fn);return callbacks.length}}
  installConnectedFrameClock(host)
  const frame=now=>{host.requestAnimationFrame(t=>seen.push(t));callbacks.splice(0).forEach(fn=>fn(now))}
  frame(100);frame(700)
  host.connectedFrameClock.fixed(true,100)
  frame(1400);frame(2100);frame(2800)
  host.connectedFrameClock.fixed(false)
  frame(3500)
  assert.deepEqual(seen,[100,700,800,900,1000,1700])
  for(const ms of [0,-1,101,600,Infinity,NaN])assert.throws(()=>host.connectedFrameClock.fixed(true,ms),/bounded/)
})
