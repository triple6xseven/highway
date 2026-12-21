import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Peer} from '../src/peer.js'
import {linkTransport} from '../src/link/route-peer.js'

const key='0011223344556677'
const answer=['HW1A.'+key,'room','012345678901234567890123','A'.repeat(43),
  '0','active','5000','65536','h,u,100,192.0.2.1,5555'].join('~')

test('a rejected QR reply does not shorten the original offer or prevent a later retry',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const closed=[]
  const peer=new Peer({onClose:reason=>closed.push(reason)})
  t.after(()=>peer.close())
  peer.key=key
  const pc=peer.pc={signalingState:'have-local-offer',close(){},
    async setRemoteDescription(){throw Error('Reply not applied')}}
  peer.handshakeTimer=setTimeout(()=>peer.closed(pc,'offer expired'),180000)
  await assert.rejects(peer.accept(answer),/Reply not applied/)
  t.mock.timers.tick(30000)
  assert.equal(peer.pc,pc)
  assert.deepEqual(closed,[])

  pc.setRemoteDescription=async()=>{pc.signalingState='stable'}
  await peer.accept(answer)
  t.mock.timers.tick(24999)
  assert.equal(peer.pc,pc)
  t.mock.timers.tick(1)
  assert.equal(closed.length,1)
  assert.equal(peer.pc,null)
})

test('a late QR apply completion cannot replace the next room’s deadline',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const peer=new Peer()
  t.after(()=>peer.close())
  let applied
  peer.key=key
  peer.pc={signalingState:'have-local-offer',close(){},
    setRemoteDescription:()=>new Promise(resolve=>{applied=resolve})}
  const pending=peer.accept(answer)
  peer.close()
  peer.pc={close(){}}
  let timedOut=false
  peer.handshakeTimer=setTimeout(()=>{timedOut=true},5000)
  applied()
  await assert.rejects(pending,/Room closed/)
  t.mock.timers.tick(5000)
  assert.equal(timedOut,true)
})

for(const first of ['relay','direct'])test('a retired '+first+' cannot announce a ready room',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  for(const [name,value] of [['location',{origin:'https://triple6xseven.github.io'}],['WebSocket',class{close(){}}]]){
    const original=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name])
  }
  class Direct extends EventEmitter{open=false;destroy(){}}
  const Hybrid=linkTransport(Direct,{id:'fixture',tag:'fixture'},'qa','room-')
  const peer=new Hybrid('room-0',{})
  t.after(()=>peer.destroy())
  const {direct,bridge}=peer
  const open=[]
  peer.on('open',id=>open.push(id))
  if(first==='relay'){
    bridge.open=true;bridge.emit('open')
    bridge.fail('offline')
  }else{
    direct.open=true;direct.emit('open')
    direct.open=false;direct.emit('disconnected')
  }
  t.mock.timers.tick(2000)
  assert.deepEqual(open,[])
  assert.equal(peer.open,false)
  const survivor=first==='relay'?direct:bridge
  survivor.open=true;survivor.emit('open')
  assert.deepEqual(open,['room-0'])
  assert.equal(peer.open,true)
})
