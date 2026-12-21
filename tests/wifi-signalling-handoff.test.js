import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {linkTransport} from '../src/link/route-peer.js'

function simulatedWifi(t){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  for(const [name,value] of [['location',{origin:'https://triple6xseven.github.io'}],['WebSocket',class{close(){}}]]){
    const previous=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>previous?Object.defineProperty(globalThis,name,previous):delete globalThis[name])
  }
  const channels=[]
  const channel=()=>Object.assign(new EventEmitter(),{close(){this.emit('close')}})
  class Direct extends EventEmitter{
    open=false
    connect(peer){const c=channel();channels.push({peer,c});return c}
    destroy(){}
  }
  const Hybrid=linkTransport(Direct,{id:'fixture',tag:'fixture'},'qa','room-')
  const peer=new Hybrid('guest',{})
  t.after(()=>peer.destroy())
  const {bridge,direct}=peer
  bridge.open=true;bridge.emit('open')
  t.mock.timers.tick(1750)
  assert.equal(peer.open,true)
  const ready=()=>{direct.open=true;direct.emit('open')}
  return {peer,bridge,channels,channel,ready}
}

test('direct-only Wi-Fi room gets its first offer when local signalling opens after discovery',async t=>{
  const {peer,bridge,channels,ready}=simulatedWifi(t)
  const c=peer.connect('room-0',{})
  let opened=0
  c.on('open',()=>opened++)
  await Promise.resolve()
  assert.equal(bridge.rooms.size,0)
  assert.equal(channels.length,0)
  ready()
  assert.deepEqual(channels.map(x=>x.peer),['room-0'])
  channels[0].c.emit('open')
  ready()
  t.mock.timers.tick(12000)
  assert.equal(c.open,true)
  assert.equal(opened,1)
  assert.equal(channels.length,1)
})

test('late direct signalling does not replace a pending relay or revive a cancelled search',async t=>{
  const {peer,bridge,channels,channel,ready}=simulatedWifi(t)
  const relay=channel()
  relay.relay=true
  bridge.rooms.add('r1')
  bridge.dial=()=>relay
  const retained=peer.connect('room-1',{})
  const cancelled=peer.connect('room-2',{})
  await Promise.resolve()
  cancelled.close()
  ready()
  relay.emit('open')
  assert.equal(channels.length,0)
  assert.equal(retained.open,true)
  assert.equal(retained.relay,true)
  assert.equal(cancelled.open,false)
})
