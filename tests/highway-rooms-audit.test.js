import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {LanLink} from '../src/lan.js'

// A real directory update can arrive before an earlier preview channel's
// close, or before the replacement host has sent its first preview.
function discovery(t,world){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const doc=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false}})
  t.after(()=>doc?Object.defineProperty(globalThis,'document',doc):delete globalThis.document)
  const views=[],opened=[],created=[]
  class Directory extends EventEmitter{
    bridge=Object.assign(new EventEmitter(),{rooms:new Set(),admitted(){}})
    connect(peer){
      const c=Object.assign(new EventEmitter(),{peer,open:false,closed:false,
        send(){},close(){if(!this.closed){this.open=false;this.closed=true;this.emit('close')}}})
      created.push(c)
      return c
    }
    destroy(){}
    disconnect(){}
  }
  const link=new LanLink({ready(){},rooms:cards=>views.push(cards),onOpen:()=>opened.push(1),onClose:assert.fail})
  link.prefix='qa-';link.scope={world};link.limit=3
  link.register(Directory,0)
  t.after(()=>link.close())
  link.peer.emit('open')
  const update=(...slots)=>{link.peer.bridge.rooms=new Set(slots.map(i=>'r'+i));link.peer.bridge.emit('rooms')}
  const channel=i=>link.connections.get('qa-'+i).c
  const preview=(c,nick)=>{c.open=true;c.emit('open');c.emit('data',JSON.stringify({type:'preview',data:{driver:{nick}}}))}
  return {link,views,created,opened,update,channel,preview}
}

test('Global directory withdraws old cards and unfinished offers together before presenting a replacement',t=>{
  const {link,views,created,update,channel,preview}=discovery(t,true)
  update(0,1)
  const old=channel(0),notReady=channel(1)
  preview(old,'Old host')
  const [stale]=views.at(-1),before=views.length
  update(2)
  assert.equal(views.length,before+1,'One consistent room list per directory snapshot')
  assert.deepEqual(views.at(-1),[],'No cached card may count as the replacement host’s reply')
  assert(old.closed&&notReady.closed)
  assert.deepEqual([...link.connections.keys()],['qa-2'])
  assert.equal(stale.join({nick:'Guest'}),false)
  const replacement=channel(2)
  update(0,2)
  assert.equal(channel(2),replacement,'Slow but still advertised handshakes survive updates')
  const returned=channel(0)
  assert.notEqual(returned,old)
  old.emit('close');old.emit('data',JSON.stringify({type:'preview',data:{driver:{nick:'Gone'}}}))
  preview(returned,'Returned host')
  assert.deepEqual(views.at(-1).map(card=>card.info.driver.nick),['Returned host'])
  assert.equal(created.length,4)
})

test('Global unlisting while the host accepts does not cancel the selected join',t=>{
  const {link,views,opened,update,channel,preview}=discovery(t,true)
  update(0)
  const host=channel(0)
  preview(host,'Host')
  assert(views.at(-1)[0].join({nick:'Guest'}))
  update()
  assert(!host.closed)
  host.emit('data',JSON.stringify({type:'allow',seat:1,party:1}))
  assert(link.connected)
  assert.deepEqual(opened,[1])
})

test('an empty bridge listing does not remove a working direct Wi-Fi room',t=>{
  const {views,update,channel,preview,created}=discovery(t,false)
  const local=channel(1)
  preview(local,'Local host')
  update()
  assert(!local.closed)
  assert.deepEqual(views.at(-1).map(card=>card.info.driver.nick),['Local host'])
  assert.equal(created.length,3)
})
