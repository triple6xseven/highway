import test from 'node:test'
import assert from 'node:assert/strict'
import {RoomProbes,peerPingFreshMs,readRoomLatency} from '../src/room-latency.js'

function exchange(probes,t,out,back,seat=0){
  probes.issue(t)
  // The host's clock is 400 ms ahead. Queuing may affect only one leg.
  return probes.reply(seat,t,t+out+400,t+out+back)
}

test('countdown reselects a fresh clock at Start, without waiting for another Pong',()=>{
  const p=new RoomProbes(),remaining=2700
  exchange(p,0,580,20)      // RTT 600; uneven legs bias the midpoint by 280 ms
  exchange(p,3000,400,400)  // RTT 800; balanced legs
  const expires=600+peerPingFreshMs
  const delay=now=>p.startDelay(now+400+remaining,now)
  assert.equal(delay(expires-1),remaining-280)
  assert.equal(delay(expires),remaining)
  assert.deepEqual(readRoomLatency({}, {},false,false,p.samples,expires),{target:'host',ms:800})
  assert.equal(delay(3800+peerPingFreshMs),2900)
})

test('zero-ms clock is usable, but missing, foreign, cleared and future observations are not',()=>{
  const p=new RoomProbes(),now=13000,at=now+400+2700
  exchange(p,now,0,0,1)
  assert.equal(p.startDelay(at,now),2900)
  exchange(p,now,0,0)
  assert.equal(p.startDelay(at,now-1),2900)
  assert.equal(p.startDelay(at,now),2700)
  assert.equal(p.startDelay(now,now),300)
  assert.equal(p.startDelay(now+10000,now),3500)
  p.clear()
  assert.equal(p.startDelay(at,now),2900)
})
