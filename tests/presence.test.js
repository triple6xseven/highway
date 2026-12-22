import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { NearbyPlayers, hostPair } from '../src/presence.js'

function direct(local='host',remote='host'){
  const pair={local:{type:local},remote:{type:remote}}
  return {sctp:{transport:{iceTransport:{getSelectedCandidatePair:()=>pair}}}}
}

test('online count only accepts a selected, direct host pair',async()=>{
  assert.equal(await hostPair(direct()),true)
  assert.equal(await hostPair(direct('host','prflx')),true)
  assert.equal(await hostPair(direct('prflx','host')),false)
  assert.equal(await hostPair(direct('relay')),false)
  assert.equal(await hostPair(direct('host','srflx')),false)
  assert.equal(await hostPair({}),false)
  const reports=new Map([
    ['t',{type:'transport',selectedCandidatePairId:'chosen'}],
    ['o',{candidateType:'host'}],
    ['r',{candidateType:'host'}],
    ['x',{candidateType:'relay'}],
    ['chosen',{type:'candidate-pair',state:'succeeded',localCandidateId:'o',remoteCandidateId:'x'}],
    ['alternative',{type:'candidate-pair',nominated:true,state:'succeeded',localCandidateId:'o',remoteCandidateId:'r'}]
  ])
  const pc={getStats:async()=>reports}
  assert.equal(await hostPair(pc),false)
  reports.delete('t')
  assert.equal(await hostPair(pc),true)
})

function setup(t,friends,change){
  const events=[],calls=[]
  class Peer extends EventEmitter{
    constructor(id,options){
      super()
      this.id=id
      this.open=true
      assert.deepEqual(options.config.iceServers,[])
    }
    destroy(){this.open=false;this.emit('disconnected')}
    connect(id){calls.push(id);return channel(id)}
  }
  function channel(peer,pc=direct()){
    const c=Object.assign(new EventEmitter(),{
      peer,peerConnection:pc,open:true,label:'hw-live-v1',serialization:'json',sent:[],
      send(data){this.sent.push(data)},
      close(){if(this.open){this.open=false;this.emit('close')}}
    })
    return c
  }
  const session=new NearbyPlayers(Peer,'f'.repeat(64),n=>{events.push(n);change?.(n)},()=>events.push('retry'),friends)
  t.after(()=>session.close())
  function visitor(n,pc){
    const c=channel(session.hub+'-'+n.toString(16).padStart(16,'0'),pc)
    session.peer.emit('connection',c)
    c.emit('open')
    return c
  }
  return {session,visitor,events,calls}
}

test('counts each verified visitor once after a heartbeat and expires silent clients',async t=>{
  const {visitor,events,session}=setup(t)
  const first=visitor(1)
  first.emit('data','+')
  assert.deepEqual(events,[])
  await Promise.resolve()
  assert.deepEqual(events,[1])
  first.emit('data','+')
  assert.equal(visitor(1).open,false)
  const other=visitor(2)
  await Promise.resolve()
  assert.deepEqual(events,[1])
  other.emit('data','+')
  assert.deepEqual(other.sent,['+',first.peer])
  assert.deepEqual(events,[1,2])
  first.close()
  assert.deepEqual(events,[1,2,1])
  session.links.get(other.peer).seen-=20000
  session.tick()
  assert.equal(other.open,false)
  assert.equal(events.at(-1),0)
})

test('ignores relayed candidates, stale callbacks, unverified invitations and game packets',async t=>{
  const {visitor,events,calls}=setup(t)
  const relay=visitor(1,direct('relay'))
  relay.emit('data','+')
  const gone=visitor(2)
  gone.emit('data','+')
  gone.close()
  const fake=visitor(3)
  fake.emit('data','{"type":"allow"}')
  fake.emit('data',relay.peer)
  await Promise.resolve()
  assert.equal(relay.open,false)
  assert.deepEqual(calls,[])
  assert.deepEqual(events,[])
})

test('an occupied presence ID elects a visitor that retries after the introducer departs',async t=>{
  const {session,events,calls}=setup(t)
  const old=session.peer
  old.emit('error',{type:'unavailable-id'})
  assert.equal(old.open,false)
  assert.equal(session.leader,false)
  session.peer.emit('open')
  const hub=session.links.get(session.hub).c
  hub.emit('open')
  hub.emit('data','+')
  await Promise.resolve()
  hub.emit('data','other-room-0000000000000001')
  hub.emit('data',session.peer.id)
  assert.deepEqual(calls,[session.hub])
  hub.close()
  assert.deepEqual(events,[1,0,'retry'])
  assert.equal(session.peer,null)
})

test('a guest whose introducer leaves on the first heartbeat does not reactivate its old friend route',async t=>{
  const active=[]
  const {session,events}=setup(t,{offline(){},nearby:link=>active.push(link.c.peer)})
  session.peer.emit('error',{type:'unavailable-id'})
  session.peer.emit('open')
  const hub=session.links.get(session.hub).c
  hub.emit('data','+')
  // While the ordinary selected-path lookup was pending, the far end left.
  // A native send may synchronously close or throw before returning.
  hub.send=()=>{throw Error('Channel closed')}
  await assert.doesNotReject(hub.listeners('open')[0]())
  assert.deepEqual(events,[0,'retry'])
  assert.deepEqual(active,[])
  assert.equal(session.peer,null)
  assert.equal(session.links.size,0)
})

test('a visitor lost during peer introduction stays offline, and a fresh visit with the same route can join',async t=>{
  const roster=new Set()
  const {session,events,visitor}=setup(t,{offline:link=>roster.delete(link.c),nearby:link=>roster.add(link.c)})
  const first=visitor(1)
  first.emit('data','+')
  await Promise.resolve()
  for(let n=0;n<128;n++){
    const gone=visitor(2)
    gone.send=packet=>{if(packet!=='+')gone.close()}
    gone.emit('data','+')
    await Promise.resolve()
  }
  assert.equal(roster.size,1,'Retired channel objects must not accumulate in the friends roster')
  assert.deepEqual([...roster],[first])
  assert.deepEqual(events,[1])
  assert.equal(session.links.size,1)
  const fresh=visitor(2)
  fresh.emit('data','+')
  await Promise.resolve()
  assert.deepEqual([...roster],[first,fresh])
  assert.deepEqual(events,[1,2])
})

test('leaving the lobby from the online-count callback cannot open a friend route afterwards',async t=>{
  let session,opened=0
  const fixture=setup(t,{offline(){},nearby(){opened++}},count=>{if(count)session.close()})
  session=fixture.session
  const c=session.peer.connect(session.hub+'-0000000000000005')
  session.watch(c)
  c.emit('data','+')
  await assert.doesNotReject(c.listeners('open')[0]())
  assert.equal(opened,0)
  assert.deepEqual(fixture.events,[1,0])
  assert.equal(session.peer,null)
})

test('a retired lobby cannot send from a delayed friend callback while its channel is still closing',async t=>{
  let post
  const {session,visitor}=setup(t,{offline(){},nearby(_link,_id,send){post=send}})
  const c=visitor(1)
  c.emit('data','+')
  await Promise.resolve()
  assert.equal(post({v:1}),true)
  session.close()
  // The transport can report open until the native close event is delivered.
  assert.equal(c.open,true)
  const sent=c.sent.length
  assert.equal(post({v:2}),false)
  assert.equal(c.sent.length,sent)
})
