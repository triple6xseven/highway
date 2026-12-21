import test from 'node:test'
import assert from 'node:assert/strict'
import {RoomProbes,readRoomLatency,roomPingIntervalMs} from '../src/room-latency.js'

test('a guest on a delayed link gets continuous RTT and clock offset across subsequent probes',()=>{
  const probes=new RoomProbes(),interval=roomPingIntervalMs,delay=interval+600
  for(let i=0;i<5;i++){
    const now=i*interval
    probes.issue(now)
    if(!i)continue
    const sent=now-interval,received=sent+delay,clock=sent+delay/2+400
    const sample=probes.reply(0,sent,clock,received)
    assert.equal(sample.ms,delay)
    assert.equal(sample.offset,400)
    assert.deepEqual(readRoomLatency({}, {},false,false,probes.samples,received),{target:'host',ms:delay})
  }
})

test('a late or duplicate reply cannot overwrite a newer sample; separate seats keep their own clocks',()=>{
  const probes=new RoomProbes()
  probes.issue(100);probes.issue(3100)
  const latest=probes.reply(1,3100,3140,3180)
  assert.equal(latest.ms,80)
  assert.equal(probes.reply(1,100,2000,3800),undefined)
  assert.equal(probes.reply(1,3100,3140,4000),undefined)
  assert.equal(probes.samples.get(1),latest)
  assert.equal(probes.reply(2,100,1950,3800).ms,3700)
  assert.equal(probes.reply(2,3100,3550,4000).ms,900)
})

test('only issued probes within this room and the original thirty-second window count',()=>{
  const probes=new RoomProbes()
  for(let t=0;t<=30000;t+=roomPingIntervalMs)probes.issue(t)
  assert.equal(probes.reply(1,0,15000,30000).ms,30000)
  assert.equal(probes.reply(2,0,15000,30001),undefined)
  assert.equal(probes.reply(2,250,15125,30000),undefined)
  probes.clear()
  assert.equal(probes.samples.size,0)
  assert.equal(probes.reply(1,30000,30001,30002),undefined)
  probes.issue(31000)
  assert.equal(probes.reply(1,31000,31002,31004).ms,4)
})
