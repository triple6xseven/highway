import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { LanLink } from '../src/lan.js'
import {homeWord,lanScope,pathType} from '../src/lan-route.js'

test('named groups bypass gateway lookup and stay separate from the worldwide list',async()=>{
  assert.equal(homeWord(' a '),'')
  assert.equal(homeWord(' /not/a/room '),'')
  const lan=await lanScope(' coral8 ')
  assert.deepEqual(lan,await lanScope('CORAL8'))
  const world=await lanScope('coral8',undefined,true)
  assert.notEqual(world.id,lan.id)
  assert.notEqual((await lanScope('',undefined,true)).id,world.id)
  assert.equal(pathType('srflx','prflx'),'routed')
  assert.equal(pathType('relay','host'),'')
})
import { normalizeRoom,randomRoom } from '../src/quick-link.js'

function setup(t,host){
  const events={requests:[],cards:[],playing:false,messages:[],closed:[]}
  const link=new LanLink({
    onMessage:data=>events.messages.push(data),
    onOpen:()=>events.playing=true,
    onClose:msg=>events.closed.push(msg),
    preview:()=>({driver:{nick:'Sun'}}),
    request:data=>events.requests.push(data),
    rooms:rooms=>events.cards=rooms
  })
  link.host=host
  link.peer={disconnect(){events.offline=true},destroy(){events.destroyed=true}}
  t.after(()=>link.close())
  function channel(peer){
    const c=new EventEmitter()
    c.peer=peer
    c.out=[]
    c.send=message=>c.out.push(JSON.parse(message))
    c.input=data=>c.emit('data',JSON.stringify(data))
    c.close=()=>{
      if(!c.open)return
      c.open=false
      c.emit('close')
    }
    link.watch(c)
    c.open=true
    c.emit('open')
    return c
  }
  return {link,events,channel}
}

test('discovery never starts a match without host consent',t=>{
  const {link,events,channel}=setup(t,true)
  const first=channel('a'),second=channel('b')
  assert.equal(first.out[0].type,'preview')
  first.input({type:'profile',data:{nick:'unexpected'}})
  first.input({type:'allow'})
  first.input({type:'knock',data:{nick:'Azure'}})
  second.input({type:'knock',data:{nick:'Mint'}})
  assert.equal(second.out.at(-1).type,'busy')
  assert.equal(events.playing,false)
  assert.deepEqual(events.messages,[])
  assert.deepEqual(events.requests,[{nick:'Azure'}])
  link.decline()
  assert.equal(first.out.at(-1).type,'deny')
  second.input({type:'knock',data:{nick:'Mint'}})
  link.accept()
  assert.equal(events.playing,true)
  assert.equal(events.offline,true)
  assert.equal(second.out.at(-1).type,'allow')
  assert.equal(first.open,false)
  first.input({type:'start'})
  second.input({type:'profile'})
  assert.deepEqual(events.messages,[{type:'profile'}])
  assert(link.send({type:'ready'}))
  second.close()
  assert.equal(events.closed.length,1)
  assert(events.destroyed)
})

test('guest sees direct rooms, chooses one and drops stale rooms and unrelated accepts',t=>{
  const {link,events,channel}=setup(t,false)
  const a=channel('a'),b=channel('b'),c=channel('c')
  for(const item of [a,b,c])item.input({type:'preview',data:{driver:{nick:item.peer}}})
  const stale=events.cards[1]
  assert.equal(events.cards.length,3)
  const firstKey=events.cards[0].key
  assert(firstKey,'discovery card carries a live entry identity')
  a.input({type:'preview',data:{driver:{nick:'Renamed'}}})
  assert.equal(events.cards[0].key,firstKey,'new previews retain entry identity')
  b.close()
  assert.equal(events.cards.length,2)
  assert(!stale.join({nick:'Sky'}))
  assert(events.cards[0].join({nick:'Sky'}))
  assert(!events.cards[1].join({nick:'Sky'}))
  assert.equal(a.out.at(-1).type,'knock')
  c.input({type:'allow'})
  assert.equal(events.playing,false)
  a.input({type:'allow'})
  assert(events.playing)
  assert.equal(c.open,false)
  a.emit('data','?')
  a.emit('data','x'.repeat(8193))
  assert.deepEqual(events.messages,[])
  link.close()
  assert.equal(link.connections.size,0)
  assert.equal(a.open,false)
  assert.deepEqual(events.closed,[])
})

test('closing a join request leaves the host available for another driver',t=>{
  const {link,events,channel}=setup(t,true)
  const a=channel('a')
  a.input({type:'knock',data:{nick:'Sky'}})
  a.close()
  assert.equal(events.requests.at(-1),null)
  link.accept()
  assert(!events.playing&&!link.closed)
  const b=channel('b')
  b.input({type:'knock',data:{nick:'Fair'}})
  link.accept()
  assert(events.playing)
})

test('manual short codes still support custom names and generated codes',()=>{
  assert.equal(normalizeRoom(' zXc '),'ZXC')
  assert.equal(normalizeRoom('Z1X2C3X4'),'Z1X2C3X4')
  for(const invalid of ['','<zxc>','ZX','Z X C','abcdefgh9'])assert.equal(normalizeRoom(invalid),'')
  assert.match(randomRoom(),/^[A-HJ-NP-Z2-9]{5}$/)
})
