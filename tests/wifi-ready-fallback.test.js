import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {linkTransport} from '../src/link/route-peer.js'

function race(t){
  t.mock.timers.enable({apis:['Date','setInterval','setTimeout'],now:0})
  for(const [name,value] of [['location',{origin:'https://triple6xseven.github.io'}],['WebSocket',class{close(){}}]]){
    const original=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name])
  }
  class Direct extends EventEmitter{open=false;destroy(){}}
  const Hybrid=linkTransport(Direct,{id:'fixture',tag:'fixture'},'qa','room-')
  const peer=new Hybrid('room-0',{})
  t.after(()=>peer.destroy())
  const {bridge,direct}=peer,opened=[]
  peer.on('open',()=>opened.push(Date.now()))
  function relayReady(){bridge.open=true;bridge.emit('open')}
  return {direct,opened,relayReady}
}

for(const event of ['disconnected','error'])test('a ready relay stops waiting when pending Wi-Fi signaling reports '+event,t=>{
  const {direct,opened,relayReady}=race(t)
  relayReady()
  t.mock.timers.tick(150)
  assert.deepEqual(opened,[])
  direct.emit(event,{type:'network'})
  t.mock.timers.tick(1600)
  assert.deepEqual(opened,[150])
  t.mock.timers.tick(2000)
  assert.deepEqual(opened,[150])
})

test('normal Wi-Fi preference is preserved while direct signaling is viable',t=>{
  const {direct,opened,relayReady}=race(t)
  relayReady()
  t.mock.timers.tick(800)
  assert.deepEqual(opened,[])
  direct.open=true;direct.emit('open')
  t.mock.timers.tick(2000)
  assert.deepEqual(opened,[800])
})
