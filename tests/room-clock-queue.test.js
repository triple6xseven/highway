import test from 'node:test'
import assert from 'node:assert/strict'
import {RoomProbes,readRoomLatency,peerPingFreshMs,roomPingIntervalMs as interval} from '../src/room-latency.js'

// Each leg includes application scheduling as well as transit. The guest
// and host clocks run at the same rate but have different time origins.
function exchange(probes,seat,t,outbound,returning,clockOffset){
  probes.issue(t)
  return probes.reply(seat,t,t+outbound+clockOffset,t+outbound+returning)
}

test('one queued pong does not move the countdown, but still raises the displayed RTT',()=>{
  const probes=new RoomProbes(),origin=420
  for(const [t,outbound,returning] of [[0,20,20],[interval,20,340],[2*interval,340,20]]){
    const sample=exchange(probes,0,t,outbound,returning,origin)
    assert.deepEqual(readRoomLatency({}, {},false,false,probes.samples,sample.at),
      {target:'host',ms:outbound+returning})
    // The host schedules a future countdown in its own time base.
    const start=sample.at+2500
    assert.equal(start+origin-sample.offset,start)
  }
})

test('clock selection ages per observation, takes newer ties and never crosses seat lifetimes',()=>{
  const probes=new RoomProbes()
  exchange(probes,1,0,10,10,100)
  exchange(probes,1,interval,20,20,130)
  const now=peerPingFreshMs+interval
  // The first sample has expired but the second-best sample is still fresh.
  const fresh=exchange(probes,1,now-300,200,100,130)
  assert.equal(fresh.offset,130)
  assert.equal(fresh.ms,300)
  assert.equal(exchange(probes,1,now+interval,140,160,50).offset,40)
  assert.equal(exchange(probes,2,now+2*interval,30,30,-100).offset,-100)
  probes.samples.delete(1) // the online room releases a departed seat
  assert.equal(exchange(probes,1,now+3*interval,200,100,750).offset,800)
  probes.clear()
  assert.equal(exchange(probes,2,now+4*interval,20,20,200).offset,200)
})
