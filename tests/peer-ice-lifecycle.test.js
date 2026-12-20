import test from 'node:test'
import assert from 'node:assert/strict'
import {Peer,unpackSignal} from '../src/peer.js'

// Local mock only: use a sample room code instead of starting real ICE.
const key='0011223344556677'
const room=['HW1O.'+key,'room','012345678901234567890123','A'.repeat(43),
  '0','actpass','5000','65536','h,u,100,192.0.2.1,5555'].join('~')

const reply=room.replace('HW1O.','HW1A.').replace('~actpass~','~active~')

async function openRoom(t,established=true){
  t.mock.timers.enable({apis:['setTimeout']})
  const original=Object.getOwnPropertyDescriptor(globalThis,'RTCPeerConnection')
  class LocalConnection{
    iceGatheringState='complete'
    createDataChannel(label){return {label,readyState:'connecting',close(){}}}
    createOffer(){return unpackSignal(room,'offer').description}
    setLocalDescription(desc){
      this.localDescription=desc
      this.signalingState='have-local-offer'
    }
    setRemoteDescription(){this.signalingState='stable'}
    close(){}
    ice(state){
      this.iceConnectionState=state
      this.oniceconnectionstatechange()
    }
  }
  Object.defineProperty(globalThis,'RTCPeerConnection',{value:LocalConnection,configurable:true})
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'RTCPeerConnection',original)
    else delete globalThis.RTCPeerConnection
  })
  const closed=[]
  const peer=new Peer({onClose:reason=>closed.push(reason)})
  t.after(()=>peer.close())
  await peer.start(key)
  if(established){
    peer.channel.readyState='open'
    peer.channel.onopen()
  }else await peer.accept(reply)
  return {peer,pc:peer.pc,closed}
}

test('a hotspot ride stays open when ICE recovers directly to completed',async t=>{
  const {peer,pc,closed}=await openRoom(t)
  pc.ice('disconnected')
  t.mock.timers.tick(1000)
  pc.ice('completed')
  t.mock.timers.tick(8000)
  assert.equal(peer.pc,pc)
  assert.equal(closed.length,0)
})

test('a hotspot ride still closes once when ICE does not recover',async t=>{
  const {peer,pc,closed}=await openRoom(t)
  pc.ice('disconnected')
  t.mock.timers.tick(7999)
  assert.equal(peer.pc,pc)
  t.mock.timers.tick(1)
  assert.equal(peer.pc,null)
  pc.ice('completed')
  t.mock.timers.tick(8000)
  assert.equal(closed.length,1)
})

test('a recovered hotspot may finish opening its data channel after the old ICE deadline',async t=>{
  const {peer,pc,closed}=await openRoom(t,false)
  t.mock.timers.tick(4000)
  pc.ice('disconnected')
  t.mock.timers.tick(7500)
  pc.ice('completed')
  // SCTP remains in negotiation for another second, past the 8 s ICE
  // deadline but within the original 25 s deadline after scanning a reply.
  t.mock.timers.tick(1000)
  assert.equal(peer.pc,pc)
  assert.deepEqual(closed,[])
  peer.channel.readyState='open'
  peer.channel.onopen()
  t.mock.timers.tick(25000)
  assert.equal(peer.pc,pc)
  assert.deepEqual(closed,[])
})

test('ICE recovery still honors the initial data-channel deadline',async t=>{
  const {peer,pc,closed}=await openRoom(t,false)
  pc.ice('disconnected')
  t.mock.timers.tick(2000)
  pc.ice('completed')
  t.mock.timers.tick(22999)
  assert.equal(peer.pc,pc)
  t.mock.timers.tick(1)
  assert.equal(peer.pc,null)
  assert.equal(closed.length,1)
})

test('two observers of the same outage do not postpone its deadline',async t=>{
  const {peer,pc,closed}=await openRoom(t)
  pc.ice('disconnected')
  t.mock.timers.tick(7900)
  pc.onconnectionstatechange()
  t.mock.timers.tick(99)
  assert.equal(peer.pc,pc)
  t.mock.timers.tick(1)
  assert.equal(peer.pc,null)
  assert.equal(closed.length,1)
})

test('leaving during an outage retires both deadlines before replacing the room',async t=>{
  const {peer,pc,closed}=await openRoom(t,false)
  t.mock.timers.tick(3000)
  pc.ice('disconnected')
  const old=peer.channel
  const onOldOpen=old.onopen
  peer.close()
  await peer.start(key)
  const next=peer.pc
  assert.notEqual(next,pc)
  // Late native events from the first RTC connection are inert.
  onOldOpen()
  pc.ice('disconnected')
  t.mock.timers.tick(179999)
  assert.equal(peer.pc,next)
  assert.deepEqual(closed,[])
  t.mock.timers.tick(1)
  assert.equal(peer.pc,null)
  assert.equal(closed.length,1)
})
