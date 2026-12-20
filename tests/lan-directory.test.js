import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {LanLink} from '../src/lan.js'

function browser(t,world){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const doc=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false}})
  t.after(()=>doc?Object.defineProperty(globalThis,'document',doc):delete globalThis.document)
  const attempts=[],rooms=[]
  class DiscoveryPeer extends EventEmitter{
    bridge=Object.assign(new EventEmitter(),{rooms:new Set()})
    connect(id){
      attempts.push(id)
      const c=new EventEmitter()
      return Object.assign(c,{peer:id,open:false,close(){this.open=false;this.emit('close')}})
    }
    destroy(){}
  }
  const link=new LanLink({ready(){},rooms:value=>rooms.push(value),onClose(){}})
  link.prefix='qa-';link.scope={world};link.limit=world?12:3
  link.register(DiscoveryPeer,0)
  t.after(()=>link.close())
  link.peer.emit('open')
  function advertise(...slots){
    link.peer.bridge.rooms=new Set(slots.map(i=>'r'+i))
    link.peer.bridge.emit('rooms',link.peer.bridge.rooms)
  }
  return {link,attempts,rooms,advertise}
}

test('world discovery only allocates entries for advertised rooms, on open, refresh and ticks',t=>{
  const {link,attempts,advertise}=browser(t,true)
  assert.deepEqual(attempts,[])
  advertise()
  link.rescan()
  t.mock.timers.tick(32000)
  assert.deepEqual(attempts,[])
  assert.equal(link.connections.size,0)
  advertise(2,11)
  assert.deepEqual(attempts,['qa-2','qa-11'])
  advertise(2,11)
  assert.equal(link.connections.size,2)
  assert.equal(attempts.length,2,'Duplicate directory update should not restart pending connections')
  const old=link.connections.get('qa-2').c
  advertise(11)
  old.close()
  assert.equal(attempts.length,2)
  advertise(2,11)
  assert.deepEqual(attempts,['qa-2','qa-11','qa-2'])
  assert.notEqual(link.connections.get('qa-2').c,old)
  old.emit('close')
  assert(link.connections.has('qa-2'),'Old close must not remove the reappeared room')
})

test('local discovery probes its three direct slots even with no advertised bridge rooms',t=>{
  const {link,attempts,advertise}=browser(t,false)
  assert.deepEqual(attempts,['qa-0','qa-1','qa-2'])
  advertise()
  assert.equal(link.connections.size,3)
  assert.equal(attempts.length,3)
})
