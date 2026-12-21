import test from 'node:test'
import assert from 'node:assert/strict'
import {LanParty,sendPacket,transportStats} from '../src/party.js'

const channel=(queue=0,bytes=0)=>({open:true,bufferSize:queue,dataChannel:{bufferedAmount:bytes},
  frames:[],send(wire){this.frames.push(wire)}})

test('congested pose fan-out declines movement before encoding, then encodes once for healthy seats',()=>{
  const party=new LanParty(),source=channel(),a=channel(3),b=channel(0,4097)
  party.links.set(1,source);party.links.set(2,a);party.links.set(3,b)
  let encoded=0
  const pose={type:'cityPose',seq:0,toJSON(){
    encoded++
    return {type:this.type,seq:this.seq,car:{x:this.seq}}
  }}
  const skipped=transportStats.skipped
  for(let i=1;i<=120;i++){
    pose.seq=i
    assert.equal(party.broadcast(pose,1),false)
  }
  assert.equal(transportStats.skipped-skipped,240)
  assert.equal(encoded,0)
  assert.deepEqual([source.frames.length,a.frames.length,b.frames.length],[0,0,0])
  a.bufferSize=0
  assert.equal(party.broadcast(pose,1),false)
  assert.equal(encoded,1)
  b.dataChannel.bufferedAmount=0;pose.seq++
  assert.equal(party.broadcast(pose,1),true)
  assert.equal(encoded,2)
  assert.equal(a.frames.at(-1),b.frames.at(-1))
  assert.equal(JSON.parse(b.frames[0]).seq,121)
  assert.equal(source.frames.length,0)
})

test('receipts from a channel that closes during send never confirm the whole fan-out',()=>{
  const party=new LanParty(),closed=channel(),other=channel(3)
  closed.send=()=>{closed.open=false}
  party.links.set(1,closed);party.links.set(2,other)
  const sent=transportStats.sent
  const control={type:'state',done:true}
  assert.equal(party.broadcast(control),false)
  assert.deepEqual(other.frames.map(s=>JSON.parse(s)),[control])
  assert.equal(transportStats.sent-sent,1)
  closed.open=true
  assert.equal(sendPacket(closed,{type:'ping',t:1}),false)
  assert.equal(transportStats.sent-sent,1)
})
