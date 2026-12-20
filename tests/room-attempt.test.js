import test from 'node:test'
import assert from 'node:assert/strict'
import {roomAttempt} from '../src/room-attempt.js'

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
  room.begin(42,20000,()=>oldExpired++)(()=>{warmed++;return false},()=>oldOK++)
  assert.equal(warmed,1)
  assert.equal(room.id,42)
  assert.equal(room.ready,false)
  const [staleFrame]=frames.values(),[staleDeadline]=timeouts.values()
  room.cancel()
  assert.equal(room.id,null)
  assert.equal(timeouts.size,0)
  assert.equal(frames.size,0)
  room.begin(42,5500,()=>assert.fail('wrong deadline'))(()=>true,()=>newOK++)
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
  room.begin(1,5500,()=>{history.push(room.id);room.cancel()})(()=>warm,()=>history.push('ack'))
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
  room.begin(0,20000,()=>assert.fail('unexpected timeout'))(()=>{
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
  room.begin(9,20000,()=>room.cancel())(()=>++calls>1,()=>assert.fail('stale ack'))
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
