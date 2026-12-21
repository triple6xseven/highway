import test from 'node:test'
import assert from 'node:assert/strict'
import * as pause from '../src/online-pause.js'
import {LanParty,sendPacket} from '../src/party.js'

// Four owned seats and the actual production channel queue gates, with no
// browser, sockets or timers. An accepted reliable send is delivered in order;
// a refusal never enters the wire queue.
const seats=[0,1,2,3], roomId=71
const packet=(seq,away,fields={})=>({type:'away',id:roomId,version:pause.pauseVersion,seq,away,...fields})

function rig(){
  const party=new LanParty(),wire=[],traffic=[],attempts=[]
  let now=1000, onQueue=null
  const timers=new Map(),make=(seat,id=roomId)=>{
    const drivers=seats.filter(s=>s!==seat).map(remoteSeat=>({remoteSeat,away:false}))
    return {id,seat,host:seat===0,drivers,extras:drivers.slice(1),arcade:true,contact:{pending:{seq:42}}}
  }
  const matches=seats.map(s=>make(s))
  const race=seats.map(seat=>({player:{s:10+seat},time:0,combo:3,score:410}))
  const channels=Array.from({length:4},()=>[])
  function channel(from,to){
    return {open:true,bufferSize:0,dataChannel:{bufferedAmount:0},
      send(bytes){
        const event={from,to,packet:JSON.parse(bytes)}
        wire.push(event);traffic.push(event);onQueue?.(event)
      }}
  }
  for(const seat of seats.slice(1)){
    channels[0][seat]=channel(0,seat)
    channels[seat][0]=channel(seat,0)
    party.links.set(seat,channels[0][seat])
  }
  function ownSend(from,to,data){
    attempts.push({from,to,seq:data.seq,via:data.via})
    return from===0?party.sendTo(to,data):sendPacket(channels[from][to],data)
  }
  const destinations=(seat,except)=>{
    const recipients=seat===0?party.seats.filter(s=>s!==except):[0]
    return recipients.map(to=>data=>ownSend(seat,to,data))
  }
  const later=(callback,ms)=>{
    const timer={callback,due:now+ms}
    timers.set(timer,callback)
    return timer
  }
  const clear=timer=>timers.delete(timer)
  const delivery=seats.map(seat=>pause.awayDelivery(
    ()=>matches[seat],except=>destinations(seat,except),{later,clear}))
  function drain(){
    while(wire.length){
      const {from,to,packet:data}=wire.shift()
      pause.receiveAway(matches[to],data,from,(copy,except)=>delivery[to].send(copy,except),now)
    }
  }
  function step(ms){
    const target=now+ms
    while(true){
      const ready=[...timers.keys()].filter(t=>t.due<=target).sort((a,b)=>a.due-b.due)[0]
      if(!ready)break
      timers.delete(ready)
      now=ready.due
      ready.callback()
      drain()
    }
    now=target
  }
  function away(seat,value){
    pause.setAway(matches[seat],race[seat],value,delivery[seat].send,now)
    drain()
  }
  function sent(from,to,seq,via){
    return traffic.filter(e=>e.from===from&&e.to===to&&e.packet.seq===seq&&e.packet.via===via).length
  }
  function block(from,to,blocked=true,bytes=false){
    const c=channels[from][to]
    if(bytes)c.dataChannel.bufferedAmount=blocked?65537:0
    else c.bufferSize=blocked?17:0
  }
  function reuse(){
    for(const seat of seats)matches[seat]=make(seat)
    const replacement=channel(0,3)
    party.links.set(3,replacement)
    channels[0][3]=replacement
    channels[3][0]=channel(3,0)
  }
  const driver=(observer,subject)=>matches[observer].drivers.find(d=>d.remoteSeat===subject)
  return {away,block,delivery,driver,matches,race,wire,traffic,attempts,timers,drain,step,reuse,sent,
    onQueue(fn){onQueue=fn},
    receive(to,data,from){
      pause.receiveAway(matches[to],data,from,(copy,except)=>delivery[to].send(copy,except),now)
      drain()
    },
    get now(){return now}}
}

test('direct guest refusal and an independently refused host relay eventually converge all seats, without repeats',()=>{
  const r=rig()
  r.block(2,0)
  r.block(0,3,true,true)
  r.away(2,true)
  assert.equal(r.matches[2].localAway,true)
  assert.equal(r.race[2].combo,0)
  assert.equal(r.race[2].score,410)
  assert.equal(r.matches[2].contact.pending,null)
  assert.equal(r.driver(0,2).away,false)
  assert.equal(r.traffic.length,0)
  assert.equal(r.attempts.length,1)
  r.step(249)
  assert.equal(r.attempts.length,1,'no tight polling before retry deadline')
  r.step(501)
  assert.equal(r.traffic.length,0)
  r.block(2,0,false)
  r.step(250)
  assert.equal(r.driver(0,2).away,true)
  assert.equal(r.driver(1,2).away,true)
  assert.equal(r.driver(3,2).away,false)
  assert.equal(r.sent(0,1,1,2),1)
  assert.equal(r.sent(0,2,1,2),0,'never echo a guest relay to the originating seat')
  r.step(1000)
  assert.equal(r.sent(0,1,1,2),1,'healthy destinations must not be replayed')
  assert.equal(r.attempts.filter(e=>e.from===0&&e.to===1).length,1)
  r.block(0,3,false,true)
  r.step(250)
  assert.deepEqual([0,1,3].map(s=>r.driver(s,2).away),[true,true,true])
  assert.equal(r.sent(0,3,1,2),1)
  assert.equal(r.timers.size,0)
  r.step(1000)
  assert.equal(r.traffic.length,3,'no periodic resend after every leg accepted')
})

test('superseding guest status coalesces unsent local and relayed messages and never extends resume grace',()=>{
  const r=rig()
  r.block(2,0)
  r.away(2,true)
  r.step(100)
  r.away(2,false)
  r.block(2,0,false)
  r.step(500)
  assert.deepEqual(r.traffic.map(e=>e.packet.seq),[2,2,2],'unobserved pause must never leak after the newer resume')
  assert.deepEqual([0,1,3].map(s=>r.driver(s,2).remoteAwaySeq),[2,2,2],'newer same-value revision must reach observers')
  assert(r.matches[2].checkReentry)
  assert.equal(r.matches[2].localSafeUntil,2350)
  assert.equal(r.driver(1,2).safeUntil,undefined,'there was no remote pause/resume transition')

  r.block(0,3)
  r.away(2,true)
  assert.equal(r.driver(1,2).away,true)
  assert.equal(r.driver(3,2).away,false)
  r.step(30)
  r.away(2,false)
  const grace=r.now+1250
  const observer=r.driver(1,2)
  assert.equal(observer.safeUntil,grace)
  r.block(0,3,false)
  r.step(500)
  assert.equal(r.sent(0,3,3,2),0,'an unsent old pause must not arrive behind resume')
  assert.equal(r.sent(0,3,4,2),1)
  assert.equal(r.driver(3,2).remoteAwaySeq,4)
  assert.equal(r.driver(3,2).safeUntil,undefined)
  const n=r.traffic.length
  r.receive(0,packet(4,false),2)
  r.receive(0,packet(3,true),2)
  r.receive(1,packet(4,false,{via:2}),0)
  r.receive(1,packet(3,true,{via:2}),0)
  assert.equal(r.traffic.length,n,'exact duplicates and stale revisions must not relay')
  assert.equal(observer.safeUntil,grace)
  assert.equal(observer.away,false)
  r.receive(0,packet(5,false),2)
  assert.equal(observer.remoteAwaySeq,5)
  assert.equal(observer.safeUntil,grace,'a newer same-value receipt must not reset contact grace')
  assert.equal(pause.protectedDriver(observer,grace-1),true)
  assert.equal(pause.protectedDriver(observer,grace),false)
  assert.equal(pause.protectedSelf(r.matches[2],grace-1),true)
  assert.equal(pause.protectedSelf(r.matches[2],grace),false)
})

test('host messages and two concurrent relays keep separate latest states through one blocked destination',()=>{
  const r=rig()
  r.block(0,3)
  r.away(0,true)
  r.away(1,true)
  r.away(2,true)
  r.away(1,false)
  assert.equal(r.driver(3,0).away,false)
  assert.equal(r.driver(3,1).away,false)
  assert.equal(r.driver(3,2).away,false)
  r.block(0,3,false)
  r.step(500)
  assert.deepEqual([0,1,2].map(s=>r.driver(3,s).away),[true,false,true])
  assert.equal(r.sent(0,3,1,undefined),1)
  assert.equal(r.sent(0,3,1,1),0)
  assert.equal(r.sent(0,3,2,1),1)
  assert.equal(r.sent(0,3,1,2),1)
  assert.equal(r.timers.size,0)
})

test('cancel and same-id room replacement retire the actual scheduled callback without leaking old states',()=>{
  const r=rig()
  r.block(0,3)
  r.away(2,true)
  r.away(0,true)
  assert(r.timers.size>0)
  const stale=[...r.timers.values()]
  const n=r.traffic.length
  r.reuse() // deliberately reuse both numeric room ID and seat number
  for(const cb of stale)cb()
  r.step(1000)
  assert.equal(r.traffic.length,n,'old ownership cannot reach a new match on a reused seat')
  assert.equal(r.timers.size,0)
  assert.equal(r.driver(3,0).away,false)
  assert.equal(r.driver(3,2).away,false)
  r.block(0,3)
  r.away(2,true)
  const closed=[...r.timers.values()]
  const delivered=r.traffic.length
  r.delivery[0].cancel()
  r.block(0,3,false)
  for(const cb of closed)cb()
  r.step(1000)
  assert.equal(r.traffic.length,delivered,'a callback dequeued just before leave cannot replay after cancel')
  assert.equal(r.timers.size,0)
  assert.equal(r.driver(3,2).away,false)
})


test('transport close during host send cannot admit old work on the rest of the crew',()=>{
  const r=rig()
  r.onQueue(event=>{
    assert.equal(event.to,1)
    r.onQueue(null)
    r.delivery[0].cancel()
    // The old connection may synchronously close as the first send queues.
    // Tear down the old delivery owner before replacement seats are visible.
    r.reuse()
    r.wire.length=0
  })
  r.away(0,true)
  r.step(1000)
  assert.equal(r.traffic.length,1,'the remaining two seats must not get the old message')
  assert.equal(r.driver(2,0).away,false)
  assert.equal(r.driver(3,0).away,false)
  assert.equal(r.timers.size,0)
})
