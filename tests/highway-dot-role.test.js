import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {LanLink} from '../src/lan.js'

function setup(t){
  t.mock.timers.enable({apis:['setTimeout','setInterval']})
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:{hidden:false},configurable:true})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'document',previous)
    else delete globalThis.document
  })
  class FakePeer extends EventEmitter{
    calls=[]
    bridge=Object.assign(new EventEmitter(),{rooms:new Set(['r0'])})
    connect(id){
      this.calls.push(id)
      return this.dial?.()
    }
    destroy(){}
  }
  function link(host,world,callbacks={}){
    const lobby=new LanLink({
      onOpen(){},onMessage(){},onClose(){},ready(){},rooms(){},
      preview:()=>({driver:{nick:'fixture'}}),
      ...callbacks
    })
    lobby.host=host
    lobby.scope={tag:'fixture',world}
    lobby.prefix=world?'global-':'lan-'
    lobby.limit=1
    lobby.register(FakePeer,0)
    t.after(()=>lobby.close())
    return lobby
  }
  return link
}

test('a guest dial failure cannot re-arm its search after replacement by a host',t=>{
  const link=setup(t)
  let host
  const guest=link(false,false,{onClose(){
    host=link(true,true)
    host.peer.emit('open')
  }})
  guest.peer.dial=()=>{throw Error('Local transport unavailable')}
  guest.peer.emit('open')
  assert.equal(guest.closed,true)
  assert.deepEqual(guest.peer.calls,['lan-0'])
  assert.equal(guest.refresh,undefined)
  assert.equal(host.host,true)
  assert.equal(host.closed,false)
  t.mock.timers.tick(16000)
  assert.deepEqual(guest.peer.calls,['lan-0'])
})

test('switching roles from the ready callback does not install a retired scanner',t=>{
  const link=setup(t)
  let host
  const guest=link(false,true,{ready(){
    guest.close()
    host=link(true,false)
    host.peer.emit('open')
  }})
  guest.peer.emit('open')
  assert.equal(guest.closed,true)
  assert.deepEqual(guest.peer.calls,[])
  assert.equal(guest.rescan,undefined)
  assert.equal(guest.refresh,undefined)
  assert.equal(host.host,true)
  assert.equal(host.closed,false)
})

test('a channel returned after retirement is closed instead of watched',t=>{
  const guest=setup(t)(false,true)
  const late=Object.assign(new EventEmitter(),{
    peer:'global-0',open:true,
    close(){this.open=false;this.emit('close')}
  })
  guest.peer.dial=()=>{guest.close();return late}
  guest.peer.emit('open')
  assert.equal(late.open,false)
  assert.equal(guest.connections.size,0)
  assert.equal(guest.refresh,undefined)
})

test('manual refresh keeps one repaint while live and none after a dial failure',t=>{
  let listed=0
  const guest=setup(t)(false,false,{rooms(){listed++}})
  guest.peer.emit('open')
  assert.notEqual(guest.refresh,undefined)
  guest.rescan()
  t.mock.timers.tick(800)
  assert.equal(listed,1)
  guest.peer.dial=()=>{throw Error('Local transport unavailable')}
  const previous=guest.manual
  guest.rescan()
  assert.equal(guest.closed,true)
  assert.equal(guest.manual,previous)
  t.mock.timers.tick(16000)
  assert.equal(listed,1)
})
