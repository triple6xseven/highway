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

function setup(t){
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
  const session=new NearbyPlayers(Peer,'f'.repeat(64),n=>events.push(n),()=>events.push('retry'))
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
