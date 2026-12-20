import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {LanLink} from '../src/lan.js'
import {linkTransport} from '../src/link/route-peer.js'

function directory(t,world){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const doc=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false}})
  t.after(()=>doc?Object.defineProperty(globalThis,'document',doc):delete globalThis.document)
  const attempts=[],messages=[],updates=[]
  let opened=0
  class Directory extends EventEmitter{
    bridge=Object.assign(new EventEmitter(),{rooms:new Set(['r0']),admitted(){}})
    connect(id){
      const ch=Object.assign(new EventEmitter(),{
        peer:id,open:false,closed:false,
        close(){if(this.closed)return;this.closed=true;this.open=false;this.emit('close')},
        send(raw){messages.push(JSON.parse(raw))}
      })
      attempts.push(ch)
      return ch
    }
    destroy(){}
    disconnect(){}
  }
  const link=new LanLink({ready(){},rooms:list=>updates.push(list),onOpen(){opened++},onClose(){}})
  link.prefix='qa-';link.scope={world};link.limit=world?12:3
  link.register(Directory,0)
  t.after(()=>link.close())
  link.peer.emit('open')
  return {link,attempts,messages,updates,opened:()=>opened}
}

for(const world of [false,true])test((world?'Global':'LAN')+' Refresh does not restart a slow room response; its original card can join',t=>{
  const {link,attempts,messages,updates,opened}=directory(t,world)
  const original=attempts[0],initial=attempts.length
  assert.equal(initial,world?1:3)
  for(let i=0;i<5;i++){
    t.mock.timers.tick(500)
    link.rescan()
  }
  assert.equal(attempts.length,initial,'Five taps while offers are in flight must not open more connections')
  assert.equal(original.closed,false)
  original.open=true;original.emit('open')
  original.emit('data',JSON.stringify({type:'preview',data:{driver:{nick:'Waiting friend'}}}))
  const [room]=updates.at(-1)
  assert.equal(room.info.driver.nick,'Waiting friend')
  assert(room.join({nick:'Guest'}))
  assert.equal(messages.filter(m=>m.type==='knock').length,1)
  original.emit('data',JSON.stringify({type:'allow',seat:1,party:1}))
  assert.equal(opened(),1)
})

test('Refresh only redials failed or expired slots; healthy in-flight neighbours survive',t=>{
  const {link,attempts}=directory(t,false)
  const [missing,closed,slow]=attempts
  missing.missingOffer=true // hybrid's native offer returned peer-unavailable; no alternate is active
  closed.close()
  link.rescan()
  assert.equal(missing.closed,true)
  assert.equal(slow.closed,false)
  assert.deepEqual(attempts.map(c=>c.peer),['qa-0','qa-1','qa-2','qa-0','qa-1'])
  link.rescan()
  assert.equal(attempts.length,5)
  t.mock.timers.tick(12201) // LanLink's bounded unanswered-channel deadline
  assert.equal(link.connections.size,0)
  link.rescan()
  assert.equal(attempts.length,8)
})

test('hybrid Wi-Fi refresh distinguishes an explicit missing slot from active direct, retry and relay offers',async t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  for(const [key,value] of [['location',{origin:'https://triple6xseven.github.io'}],['WebSocket',class{close(){}}]]){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
  }
  const offer=()=>Object.assign(new EventEmitter(),{close(){this.emit('close')}})
  class Direct extends EventEmitter{
    open=true
    connect(){return offer()}
    destroy(){}
  }
  const Hybrid=linkTransport(Direct,{id:'fixture',tag:'fixture'},'qa','room-')
  const peer=new Hybrid('qa-guest',{})
  t.after(()=>peer.destroy())
  peer.direct.emit('open')
  const c=peer.connect('room-0',{})
  await Promise.resolve()
  const missing=()=>peer.direct.emit('error',{type:'peer-unavailable',message:'Missing room-0'})
  assert.equal(c.missingOffer,false)
  missing()
  assert.equal(c.missingOffer,true)
  // A directory advertisement schedules one direct retry, then can supply
  // a relay. Neither a queued retry nor a live relay should be discarded.
  peer.bridge.open=true
  peer.bridge.dial=offer
  peer.bridge.rooms.add('r0')
  peer.bridge.emit('rooms')
  assert.equal(c.missingOffer,false)
  t.mock.timers.tick(260)
  assert.equal(c.missingOffer,false)
  missing()
  assert.equal(c.missingOffer,false)
  assert(c.alternate)
  c.alternate.emit('open')
  assert.equal(c.open,true)
  assert.equal(c.missingOffer,false)
})
