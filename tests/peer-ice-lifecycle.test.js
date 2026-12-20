import test from 'node:test'
import assert from 'node:assert/strict'
import {Peer,unpackSignal} from '../src/peer.js'

// Local mock only: use a sample room code instead of starting real ICE.
const key='0011223344556677'
const room=['HW1O.'+key,'room','012345678901234567890123','A'.repeat(43),
  '0','actpass','5000','65536','h,u,100,192.0.2.1,5555'].join('~')

async function openRoom(t){
  t.mock.timers.enable({apis:['setTimeout']})
  const original=Object.getOwnPropertyDescriptor(globalThis,'RTCPeerConnection')
  class LocalConnection{
    iceGatheringState='complete'
    createDataChannel(label){return {label,readyState:'connecting',close(){}}}
    createOffer(){return unpackSignal(room,'offer').description}
    setLocalDescription(desc){this.localDescription=desc}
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
  peer.channel.readyState='open'
  peer.channel.onopen()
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
