import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { LanLink } from '../src/lan.js'

function setup(t,host=true){
  const events={messages:[],joined:[],left:[],open:0,length:-2}
  const link=new LanLink({
    onMessage:(msg,seat)=>events.messages.push([seat,msg]),
    onOpen:()=>{events.open++;events.seat=host?link.primary:link.seat},
    onClose:()=>events.closed=true,
    preview:()=>({driver:{nick:'Sky'},rules:{length:events.length},token:'test'}),
    request:data=>events.request=data,
    extraRequest:data=>events.extra=data,
    joined:(seat,data)=>events.joined.push([seat,data.nick]),
    left:(seat,primary)=>events.left.push([seat,primary]),
    rooms:list=>events.rooms=list
  })
  link.host=host
  link.peer={disconnect(){events.disconnected=true},destroy(){}}
  t.after(()=>link.close())
  function channel(peer){
    const c=new EventEmitter()
    Object.assign(c,{peer,open:true,out:[]})
    c.send=message=>c.out.push(JSON.parse(message))
    c.input=data=>c.emit('data',JSON.stringify(data))
    c.close=()=>{
      if(!c.open)return
      c.open=false
      c.emit('close')
    }
    link.watch(c)
    c.emit('open')
    c.knock=()=>c.input({type:'knock',data:{nick:peer},party:1})
    c.join=()=>{c.knock();link.accept()}
    return c
  }
  return {link,events,channel}
}

test('Arcade approves each of three seats separately and never admits an observer',t=>{
  const {link,events,channel}=setup(t)
  const [a,b,c,extra]=['A','B','C','D'].map(channel)
  assert.equal(extra.out[0].data.max,4)
  assert.equal(extra.out[0].data.token,'test')
  a.join()
  assert.equal(events.seat,1)
  assert.deepEqual(link.seats,[1])
  assert.equal(b.out.at(-1).data.size,2)
  b.knock()
  assert.equal(events.extra.nick,'B')
  c.knock()
  assert.equal(c.out.at(-1).type,'busy')
  b.input({type:'state'})
  assert.equal(events.messages.length,0)
  link.accept()
  assert.equal(events.extra,null)
  c.join()
  assert.equal(events.open,1)
  assert.deepEqual(events.joined,[[2,'B'],[3,'C']])
  assert.equal(extra.open,false)
  assert(!link.preview())
  assert.deepEqual(link.seats,[1,2,3])
  assert(!channel('E').open)
  b.input({type:'pose',seat:1})
  assert.deepEqual(events.messages,[[2,{type:'pose',seat:1}]])
  assert(link.broadcast({type:'frame'},2))
  assert.equal(a.out.at(-1).type,'frame')
  assert.equal(b.out.at(-1).type,'allow')
  assert.equal(c.out.at(-1).type,'frame')
  assert(link.sendTo(2,{type:'private'}))
  assert.equal(b.out.at(-1).type,'private')
  assert.equal(c.out.at(-1).type,'frame')
  assert(!link.sendTo(4,{type:'private'}))
  b.bufferSize=17
  assert(!link.broadcast({type:'next'}))
  assert.equal(c.out.at(-1).type,'next')
})

test('the lobby can reopen, promote a guest, reuse a free seat and close on last exit',t=>{
  const {link,events,channel}=setup(t)
  const a=channel('a'),b=channel('b'),c=channel('c')
  a.join()
  b.join()
  c.knock()
  link.setLobby(false)
  assert.equal(c.out.at(-1).type,'deny')
  assert.equal(c.open,false)
  assert.equal(events.extra,null)
  assert(!channel('late').open)
  a.close()
  assert.deepEqual(events.left,[[1,2]])
  assert.equal(link.primary,2)
  assert(link.send({type:'test'}))
  assert.equal(b.out.at(-1).type,'test')
  assert(!link.preview())
  link.setLobby(true)
  events.length=1000
  link.refreshPreview()
  assert(!link.preview())
  events.length=-2
  link.refreshPreview()
  const d=channel('d')
  d.join()
  assert.equal(d.out.at(-1).seat,1)
  assert.deepEqual(link.seats,[2,1])
  assert.equal(link.primary,2)
  d.close()
  assert(!events.closed)
  b.close()
  assert(events.closed)
  assert.deepEqual(link.seats,[])
})

test('legacy peers remain in two-player rooms and cannot take an extra seat',t=>{
  const first=setup(t)
  const a=first.channel('a')
  a.input({type:'knock',data:{nick:'Old'}})
  first.link.accept()
  assert.equal(first.events.seat,1)
  assert(first.events.disconnected)
  assert(!first.link.preview())
  const second=setup(t)
  second.channel('a').join()
  const b=second.channel('b')
  b.input({type:'knock',data:{nick:'Old'}})
  assert.equal(b.out.at(-1).type,'deny')
  assert.deepEqual(second.link.seats,[1])
})

test('a guest accepts only its chosen host, uses the assigned seat and sends to seat zero',t=>{
  const {link,events,channel}=setup(t,false)
  const host=channel('host')
  host.input({type:'preview',data:{size:2}})
  host.input({type:'preview',data:{size:3}})
  assert.equal(events.rooms[0].info.size,3)
  assert(events.rooms[0].join({nick:'Guest'}))
  assert.equal(host.out.at(-1).party,1)
  host.input({type:'allow',seat:3,party:1})
  assert.equal(events.seat,3)
  assert(link.send({type:'frame'}))
  assert(link.sendTo(0,{type:'hi'}))
  assert(!link.sendTo(1,{type:'hi'}))
  assert(!link.broadcast({type:'no'}))
  host.input({type:'relay',seat:2})
  assert.deepEqual(events.messages,[[0,{type:'relay',seat:2}]])
})

test('Only a fresh invitation can skip manual admission in a closed party',t=>{
  const {link,events,channel}=setup(t)
  const tickets=new Set(['invite-key'])
  link.events.acceptInvite=key=>tickets.delete(key)
  const enter=(name,invitation)=>channel(name).input({type:'knock',data:{nick:name},party:1,invitation})
  enter('Observer','test')
  assert.equal(events.request.nick,'Observer')
  assert.equal(events.open,0)
  link.decline()
  enter('Guest','invite-key')
  assert.equal(events.open,1)
  enter('Replay','invite-key')
  assert.equal(events.extra.nick,'Replay')
  assert.deepEqual(link.seats,[1])
})

// A buffered PeerJS JSON send can close synchronously on native failure
// and return normally. A second ordering marks the channel closed before
// its close event reaches the room.
function closeDuring(c,type,emit){
  const send=c.send
  c.send=raw=>{
    if(JSON.parse(raw).type!==type)return send(raw)
    if(emit)c.close()
    else c.open=false
  }
}
for(const emit of [true,false]){
  const timing=emit?'inside send':'before delayed close event'
  test('refused transport during admission leaves the host seat free: '+timing,t=>{
    const {link,events,channel}=setup(t)
    const a=channel('a')
    closeDuring(a,'allow',emit)
    a.join()
    assert(!link.connected)
    assert.equal(link.requested,null)
    assert.deepEqual(link.seats,[])
    assert.equal(events.open,0)
    assert(!events.closed)
    const b=channel('b')
    b.join()
    assert.deepEqual(link.seats,[1])
    assert.equal(link.link,b)
    const c=channel('a') // same remote returns; original close must be harmless
    a.emit('close')
    closeDuring(c,'allow',emit)
    c.join()
    assert.equal(events.extra,null)
    assert.deepEqual(events.joined,[])
    assert.deepEqual(link.seats,[1])
    const d=channel('next')
    d.join()
    c.emit('close')
    assert.deepEqual(link.seats,[1,2])
    assert.deepEqual(events.joined,[[2,'next']])
    assert(link.sendTo(1,{type:'ping'}))
    assert.equal(b.out.at(-1).type,'ping')
  })

  test('the guest does not enter joining or start a deadline after the host closes on knock: '+timing,t=>{
    t.mock.timers.enable({apis:['setTimeout']})
    const {link,events,channel}=setup(t,false)
    const failures=[],fail=link.fail.bind(link)
    link.fail=reason=>{failures.push(reason);fail(reason)}
    const h=channel('host')
    h.input({type:'preview',data:{size:2}})
    const card=events.rooms[0]
    closeDuring(h,'knock',emit)
    assert.equal(card.join({nick:'Guest'}),false)
    assert.equal(link.closed,true)
    assert.equal(events.closed,true)
    assert.equal(events.open,0)
    assert(!card.join({nick:'Guest'}))
    h.emit('close')
    t.mock.timers.tick(34000)
    assert.equal(failures.length,1,'Closed attempt must not wake its 33-second deadline')
    assert.equal(events.open,0)
  })
}

test('backpressure without a close keeps the directory card available for retry',t=>{
  const {link,events,channel}=setup(t,false)
  const h=channel('host')
  h.input({type:'preview',data:{size:2}})
  const card=events.rooms[0]
  h.bufferSize=17
  assert(!card.join({nick:'Visitor'}))
  assert(!link.closed)
  assert.equal(link.requested,null)
  h.bufferSize=0
  assert(card.join({nick:'Visitor'}))
  h.input({type:'allow',seat:1,party:1})
  assert.equal(events.open,1)
  assert.equal(events.seat,1)
})
