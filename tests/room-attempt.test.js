import test from 'node:test'
import assert from 'node:assert/strict'
import {roomAttempt} from '../src/room-attempt.js'

const host={link:{},host:true,revision:0}
const guest={link:{},host:false,revision:0}
function start(room,id,ms,expire,warm,complete,owner=host){
  const ticket=room.reserve(id,ms,expire,owner)
  room.warm(ticket,warm,complete)
  return ticket
}

function clock(){
  const timeouts=new Map(),frames=new Map()
  let id=0
  const queue=(source,fn)=>{source.set(++id,fn);return id}
  return {timeouts,frames,room:roomAttempt({
    later:(fn,ms)=>queue(timeouts,()=>fn(ms)),clear:n=>timeouts.delete(n),
    next:fn=>queue(frames,fn),stop:n=>frames.delete(n)
  })}
}

test('leaving and replacing a room disarms old deadlines and queued city work, even with a reused wire ID',()=>{
  const {room,timeouts,frames}=clock()
  let warmed=0,oldOK=0,oldExpired=0,newOK=0
  start(room,42,20000,()=>oldExpired++,()=>{warmed++;return false},()=>oldOK++)
  assert.equal(warmed,1)
  assert.equal(room.id,42)
  assert.equal(room.ready,false)
  const [staleFrame]=frames.values(),[staleDeadline]=timeouts.values()
  room.cancel()
  assert.equal(room.id,null)
  assert.equal(timeouts.size,0)
  assert.equal(frames.size,0)
  start(room,42,5500,()=>assert.fail('wrong deadline'),()=>true,()=>newOK++)
  // Model callbacks already dequeued by the browser before leaving.
  staleFrame()
  staleDeadline()
  assert.deepEqual({warmed,oldOK,oldExpired,newOK},{warmed:1,oldOK:0,oldExpired:0,newOK:1})
  assert.equal(room.id,42)
  assert.equal(room.ready,true)
})

test('warm-up completion keeps the ACK deadline until start; expiry may cancel its own attempt',()=>{
  const {room,timeouts,frames}=clock()
  const history=[]
  let warm=false
  start(room,1,5500,()=>{history.push(room.id);room.cancel()},()=>warm,()=>history.push('ack'))
  assert.equal(frames.size,1)
  const [[id,frame]]=frames
  frames.delete(id)
  warm=true
  frame()
  assert.deepEqual(history,['ack'])
  assert.equal(room.ready,true)
  const [[timer,expire]]=timeouts
  timeouts.delete(timer)
  expire()
  assert.deepEqual(history,['ack',1])
  assert.equal(room.id,null)
  assert.equal(room.ready,false)
  assert.equal(frames.size,0)
  assert.equal(timeouts.size,0)
})

test('a sync warm step can cancel without scheduling another frame or notifying a closed room',()=>{
  const {room,timeouts,frames}=clock()
  start(room,0,20000,()=>assert.fail('unexpected timeout'),()=>{
    room.cancel()
    return false
  },()=>assert.fail('unexpected ack'))
  assert.equal(room.id,null)
  assert.equal(timeouts.size,0)
  assert.equal(frames.size,0)
})

test('a cold room that reaches its deadline cannot later send ACK',()=>{
  const {room,timeouts,frames}=clock()
  let calls=0
  start(room,9,20000,()=>room.cancel(),()=>++calls>1,()=>assert.fail('stale ack'))
  const [frame]=frames.values()
  const [[timer,expire]]=timeouts
  timeouts.delete(timer)
  expire()
  frame()
  assert.equal(calls,1)
  assert.equal(room.id,null)
  assert.equal(room.ready,false)
  assert.equal(frames.size,0)
})

test('a guest cannot start before an accepted ACK and cannot start twice',()=>{
  const {room,timeouts}=clock()
  const t=room.reserve(8,5500,()=>{},guest)
  assert.equal(room.phase,'reserved')
  assert.equal(room.claimStart(t),false)
  assert.equal(room.reserve(8,5500,()=>assert.fail('duplicate deadline'),guest),null)
  room.warm(t,()=>true,()=>{})
  assert.equal(room.phase,'ready')
  assert.equal(room.claimStart(t),false)
  assert.equal(room.acknowledge(t,()=>false),false)
  assert.equal(room.claimStart(t),false)
  assert.equal(room.acknowledge(t,()=>{
    assert.equal(room.claimStart(t),false)
    return true
  }),true)
  assert.equal(room.phase,'awaiting-start')
  assert.equal(timeouts.size,1)
  assert.equal(room.claimStart(t),true)
  assert.equal(room.claimStart(t),false)
  room.cancel()
  assert.equal(room.phase,'idle')
  assert.equal(timeouts.size,0)
})

test('reentrant replacement does not let the old connection claim a reused ID',()=>{
  const {room}=clock()
  const a=start(room,72,5500,()=>{},()=>true,()=>{},guest)
  let b
  assert.equal(room.acknowledge(a,()=>{
    room.cancel()
    b=start(room,72,5500,()=>{},()=>true,()=>{},host)
    return true
  }),false)
  assert.equal(room.current,b)
  assert.equal(room.claimStart(a),false)
  assert.equal(room.claimStart(b),true)
})
