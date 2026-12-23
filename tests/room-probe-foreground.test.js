import test from 'node:test'
import assert from 'node:assert/strict'
import {RoomProbes,readRoomLatency,posePeerRtt,seatQuietMs} from '../src/room-latency.js'

test('resuming a room rejects a queued pong spanning suspension and reacquires the real host clock',()=>{
  const probes=new RoomProbes(),link={},friend={},origin=400
  const badge=now=>readRoomLatency(link,friend,false,false,probes.samples,now)
  probes.foreground(0)
  probes.issue(3000)
  // Remote answered 20 ms later, then WebKit froze local delivery for 18 seconds.
  const wake=21000
  probes.foreground(wake)
  assert.equal(probes.reply(0,3000,3020+origin,wake),undefined)
  assert.equal(badge(wake).ms,null)
  assert.equal(posePeerRtt(probes.samples,1,false,wake),0)
  assert.equal(probes.startDelay(wake+origin+2200,wake),2900)
  // The next ordinary probe may have exactly the foreground timestamp.
  probes.issue(wake)
  assert.equal(probes.reply(0,wake,wake+20+origin,wake+40).ms,40)
  assert.equal(badge(wake+40).ms,40)
  assert.equal(probes.startDelay(wake+40+origin+2200,wake+40),2200)
})

test('background samples delivered before pageshow are retired, but admitted seats keep their silence grace',()=>{
  const p=new RoomProbes()
  for(const seat of [1,2])p.heard(seat,1000)
  p.issue(0)
  p.reply(1,0,20,40)
  p.reply(2,0,3000,6000)
  p.issue(7000)
  const wake=7100
  p.foreground(wake)
  assert.equal(p.samples.size,0,'a callback dispatched just before pageshow still belongs to the old epoch')
  assert.equal(p.reply(1,7000,7040,wake),undefined,'a probe issued while hidden is retired too')
  assert.equal(p.quiet([1,2],wake+seatQuietMs),0)
  p.heard(1,wake+seatQuietMs+1)
  assert.equal(p.quiet([1,2],wake+seatQuietMs+1),1)
  p.issue(wake+6500)
  assert.equal(p.reply(2,wake+6500,wake+6510,wake+6520).ms,20)
  p.clear()
  assert.equal(p.samples.size,0)
  assert.equal(p.reply(1,wake+6500,wake+6510,wake+6520),undefined)
})
