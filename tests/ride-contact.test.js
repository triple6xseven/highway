import test from 'node:test'
import assert from 'node:assert/strict'
import { contact } from '../src/ride-contact.js'
import { Duel,matchRules,profile } from '../src/duel.js'
import { Arcade } from '../src/arcade.js'

const driver={s:0,x:0,v:0,vx:0,yaw:0,airY:0}
const finish=()=>assert.fail('Free riding must never end from a score or collision')
function pair(collisions=true){
  const rules=matchRules({length:-2,traffic:false,collisions})
  const packets=[]
  const runs=[0,1].map(seat=>{
    const race=new Arcade(17,0,{seat,...rules})
    race.match=new Duel(17,rules,!seat,profile(),0,msg=>{
      packets.push({to:1-seat,msg})
      return true
    },finish)
    return race
  })
  const sync=()=>{
    for(const run of runs){
      run.match.lastSend=-Infinity
      run.match.update(run,1/60,performance.now())
    }
    for(const {to,msg} of packets)runs[to].match.receive(msg)
    packets.length=0
  }
  const step=()=>{
    const now=performance.now()
    for(const run of runs)run.match.contact?.step(run,run.match,now)
    sync()
  }
  return {runs,sync,step,packets}
}

test('Live contacts cannot be disabled by legacy lobby preferences',()=>{
  for(const length of [-2,-5]){
    assert.equal(matchRules({length}).collisions,true)
    assert.equal(matchRules({length,collisions:false}).collisions,true)
  }
  assert.equal(matchRules({length:-2,collisions:true}).collisions,true)
  for(const length of [-1,0,1000,3000])assert.equal(matchRules({length,collisions:true}).collisions,undefined)
})

test('coasting apart, narrow misses and clearing the roof cause no hit',()=>{
  assert.equal(contact(driver,{...driver,x:1.9,v:44}),null)
  assert.equal(contact(driver,{...driver,s:4,v:44}),null)
  assert.equal(contact(driver,{...driver,s:-4,v:44,airY:1.3}),null)
  assert.equal(contact(driver,driver),null)
  const side=contact({...driver,vx:6,v:45},{...driver,x:1.8,v:45})
  assert(side.host.dvx<0&&side.guest.dvx>0)
  assert.equal(side.host.dv+side.guest.dv,0)
  const strike=contact({...driver,s:6},{...driver,v:70},.03)
  assert(strike.host.dv>0&&strike.host.dv<=12&&strike.guest.dv< -30)
})

test('a late jumping guest clears a parked car while descending into it still counts',()=>{
  const {runs:[front,rear],sync}=pair()
  Object.assign(front.player,{s:44,x:10.4})
  Object.assign(rear.player,{x:10.4,v:82})
  while(rear.player.s<33.7)rear.step(1/120,{boost:true})
  sync()
  const b=front.match.previous.car
  assert(b.airY<1.18&&b.airV>0)
  assert.equal(contact(front.player,b,.08),null)
  assert(contact(front.player,{...b,airV:-7,airY:1.55},.08))
})

test('host resolves a single nonlethal impact, both cars separate and can collide again',()=>{
  const {runs:[front,rear],step,sync,packets}=pair()
  function lineUp(s){
    Object.assign(front.player,{s:s+4,x:12.9,v:0})
    Object.assign(rear.player,{s,x:12.9,v:33})
    for(const r of [front,rear]){
      r.award('Jump',125)
      r.player.invulnerable=0
    }
    sync()
  }
  lineUp(10)
  front.match.contact.step(front,front.match,performance.now())
  const packet=packets.shift().msg
  assert.equal(packet.type,'bump')
  rear.match.receive(packet)
  rear.match.receive(packet)
  step()
  assert(front.player.v>0&&rear.player.v<20)
  for(const r of [front,rear]){
    assert(r.player.alive&&r.player.invulnerable>0)
    assert.equal(r.hits,1)
    assert.equal(r.combo,0)
    assert.equal(r.match.contact.count,1)
    r.match.receive(packet)
    r.time=2
    r.player.invulnerable=0
  }
  sync()
  step()
  assert.equal(front.hits,1)
  rear.player.s=38
  sync()
  step()
  lineUp(39)
  step()
  step()
  assert.equal(front.hits,2)
  assert.equal(rear.hits,2)
})

test('ghost pause ignores overlap, result messages and remote elimination during long rides',()=>{
  const {runs:[a,b],step,sync}=pair(false)
  b.match.localAway=a.match.away=true
  Object.assign(a.player,{s:11388,x:-13.3,v:0})
  Object.assign(b.player,{s:11384,x:-13.3,v:62})
  a.time=b.time=720
  sync()
  step()
  assert.equal(a.match.previous.car.x,-13.3)
  assert.equal(b.match.previous.car.v,0)
  for(const r of [a,b]){
    r.match.receive({type:'state',id:17,time:720001,car:r.player,done:true,alive:false})
    r.match.receive({type:'result',id:17,winner:0})
    r.match.receive({type:'bump',id:17,seq:1,dv:-35,dvx:2,dx:.1,time:720002})
    assert.equal(r.match.theirs.done,false)
    assert.equal(r.match.theirs.alive,true)
    assert(!r.match.finished&&r.match.contact)
    assert.equal(r.hits,0)
  }
})

test('stale poses, unrelated rides, invalid impulses and blocked sends cause no local hit',()=>{
  const {runs:[a,b],sync,step}=pair()
  a.player.s=4
  b.player.x=a.player.x
  b.player.v=51
  sync()
  a.match.lastReceived-=320
  const bump={type:'bump',seq:1,time:0,dv:-33,dvx:0,dx:0,id:17}
  for(const invalid of [{seq:-1},{dx:76},{id:18},{dv:Infinity},{dvx:-66},{time:NaN}]){
    b.match.receive({...bump,...invalid})
  }
  a.match.receive(bump)
  step()
  assert(!a.hits&&!b.hits)
  a.match.send=()=>false
  b.match.receive({...bump,time:7200})
  step()
  assert(!a.hits&&!b.hits)
  assert.equal(b.match.contact.count,0)
})

test('guest traffic time converges to host without shifting the parked car',()=>{
  const {runs:[host,guest],sync}=pair()
  host.time=12
  guest.time=11.72
  for(let i=0;i<180;i++){
    host.time+=1/60
    guest.time+=1/60
    // Deliver the previous simulation frame one frame before this render.
    guest.match.lastReceived=performance.now()-1000/60
    sync()
  }
  assert(Math.abs(guest.time-host.time)<.02)
  assert.equal(guest.player.s,0)
})
