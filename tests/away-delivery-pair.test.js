import test from 'node:test'
import assert from 'node:assert/strict'
import {Peer} from '../src/peer.js'
import {QuickLink} from '../src/quick-link.js'
import {awayDelivery,receiveAway,setAway,pauseVersion,protectedDriver} from '../src/online-pause.js'

for(const [name,connect] of [
  ['Hotspot QR',channel=>{
    const link=new Peer()
    link.attach(link.pc={},Object.assign(channel,{label:'highway-v1',readyState:'open'}))
    return link
  }],
  ['short code',channel=>Object.assign(new QuickLink({}),{connected:true,link:channel})]
])test(name+' resumes after the real adapter refuses a temporarily full queue',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const host={id:7,host:true},guest={id:7,host:false},wire=[]
  let now=0
  const channel={open:true,bufferedAmount:0,dataChannel:{bufferedAmount:0},send(raw){
    const packet=JSON.parse(raw)
    wire.push(packet)
    receiveAway(guest,packet,0,()=>assert.fail('Guest must not relay'),now)
  }}
  const link=connect(channel)
  const movement=awayDelivery(()=>host,()=>[packet=>link.send(packet)])
  t.after(movement.cancel)
  setAway(host,{},true,movement.send,now)
  channel.bufferedAmount=channel.dataChannel.bufferedAmount=100000
  now=100;setAway(host,{},false,movement.send,now)
  assert.equal(guest.away,true)
  assert.equal(wire.length,1)
  now=349;t.mock.timers.tick(249)
  assert.equal(wire.length,1)
  channel.bufferedAmount=channel.dataChannel.bufferedAmount=0
  now=350;t.mock.timers.tick(1)
  assert.equal(guest.away,false)
  assert.equal(guest.safeUntil,1600)
  assert.deepEqual(wire,[
    {type:'away',version:pauseVersion,id:7,away:true,seq:1},
    {type:'away',version:pauseVersion,id:7,away:false,seq:2}
  ])
  receiveAway(guest,wire[1],0,()=>{},500)
  receiveAway(guest,wire[0],0,()=>{},501)
  receiveAway(guest,{...wire[1],seq:3},0,()=>{},502)
  assert.equal(guest.remoteAwaySeq,3)
  assert.equal(guest.safeUntil,1600,'Duplicate, stale and same-state revisions do not restart grace')
  assert.equal(protectedDriver(guest,1600),false)
  t.mock.timers.tick(1000)
  assert.equal(wire.length,2,'Successful acceptance stops retries')
})
