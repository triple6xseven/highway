import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {CityMatch} from '../src/city/session.js'
import {slot} from '../src/city/light-heat.js'

// Exercise the actual city packet router and the same enter/travel path used
// by the map. Only transport delivery/order and the simulation clock are manual.
function party(seeOffer=true){
  const toGuest=[],toHost=[]
  function side(host,queue){
    const peer={send:m=>(queue.push(m),true),seat:1}
    const m=new CityMatch('heat-1',{},host,{nick:'Rider'},0,peer,new Map(),true)
    const g=new City(1,1,'sport',null,{},m)
    return g
  }
  const h=side(true,toGuest),g=side(false,toHost)
  const hostReceive=msg=>h.match.receiveCity(msg,1,h)
  const guestReceive=msg=>g.match.receiveCity(msg,0,g)
  const pose=()=>{
    g.match.sendPose(g,g.player,performance.now(),0)
    hostReceive(toHost.pop())
  }
  g.travel('orbital',1,slot(1)) // a legitimate free-drive pose near the start
  pose()
  h.arena.enter(h,false,false)
  const offer=toGuest.pop()
  if(seeOffer)guestReceive(offer)
  // Join in the final half second. A guest who opened the City map can
  // request a grid without having received an invitation announcement.
  while(h.arena.grid>.5){
    h.time+=.5
    g.time+=.5
    h.arena.update(h,performance.now())
  }
  const atStart=()=>{
    assert.ok(g.arena.enter(g))
    hostReceive(toHost.pop())
    return toGuest.pop()
  }
  const go=()=>{
    // Advance the actual grid clock; retain just the first running snapshot.
    while(h.arena.phase==='grid'){
      h.time+=.5
      g.time+=.5
      h.arena.update(h,performance.now())
    }
    const state=toGuest.at(-1)
    assert.equal(state.phase,'run')
    return state
  }
  return {h,g,toGuest,toHost,atStart,go,pose,guestReceive}
}

test('A joined driver reaches the live start once even if the last grid acknowledgement arrives after GO',()=>{
  const {h,g,atStart,go,pose,guestReceive}=party()
  const ack=atStart(),warp=g.warps
  assert.equal(ack.phase,'grid')
  const run=go()
  // The host can get a physics tick before the guest hears GO. Even standing
  // on the grid, a pre-join city pose is not the guest's first heat pose.
  h.time+=1/30
  h.arena.update(h,performance.now())
  guestReceive(run)
  assert.ok(g.arena.driving)
  assert.equal(g.arena.mine.id,1)
  assert.equal(g.warps,warp+1)
  assert.equal(g.arena.round,1)
  guestReceive(ack)
  guestReceive(run)
  assert.equal(g.warps,warp+1)
  pose()
  h.time+=1/30
  h.arena.update(h,performance.now())
  assert.equal(h.arena.heat.rival(1).born,true)
  assert.equal(h.arena.heat.rival(1).place,0)
  g.travel('orbital')
  pose()
  h.time+=1/30
  h.arena.update(h,performance.now())
  assert.equal(h.arena.heat.rival(1).out,'left','a subsequent real warp still retires a driver')
})

test('An on-time grid acknowledgement still parks once and holds until GO',()=>{
  const {h,g,atStart,go,pose,guestReceive}=party()
  const warp=g.warps
  guestReceive(atStart())
  assert.equal(g.warps,warp+1)
  assert.equal(g.arena.hold,true)
  pose()
  guestReceive(go())
  assert.equal(g.warps,warp+1)
  assert.ok(g.arena.driving)
  h.time+=1/30
  h.arena.update(h,performance.now())
  assert.equal(h.arena.heat.rival(1).born,true)
})

test('A grid reply cannot take a driver away after a new travel, timeout, other event, or room change',()=>{
  const changes=[
    g=>g.travel('glass'),g=>{g.time+=4.01},g=>{g.match.localAway=true},
    g=>{g.match.battle.current={phase:'run'}},
    g=>{g.match=Object.assign(Object.create(Object.getPrototypeOf(g.match)),g.match)}
  ]
  for(const change of changes){
    const {g,atStart,guestReceive}=party(false)
    const ack=atStart()
    change(g)
    const warp=g.warps
    guestReceive(ack)
    assert.equal(g.warps,warp,change.toString())
    assert.equal(g.arena.entered,false)
  }
})

test('A failed local Join can be retried immediately; an offer never enters a spectator',()=>{
  const {g,toHost,atStart,go,guestReceive}=party()
  assert.equal(g.arena.entered,false)
  const send=g.match.send
  g.match.send=()=>false
  assert.equal(g.arena.enter(g),false)
  g.match.send=send
  assert.equal(toHost.length,0)
  const ack=atStart()
  assert.equal(ack.mask,3)
  g.time+=4.01
  guestReceive(go())
  guestReceive(ack)
  assert.equal(g.arena.entered,false)
})

test('Returning to free drive from an online result does not reset a later City activity',()=>{
  const {h,g,atStart,go,pose,guestReceive}=party()
  guestReceive(atStart())
  pose()
  guestReceive(go())
  const tick=dt=>{h.time+=dt;h.arena.update(h,performance.now())}
  tick(1/30)
  h.travel('glass')
  tick(1/30)
  assert.equal(h.arena.result.out,'left')
  h.arena.leave(h) // the result screen's Return to free drive action
  let resets=0
  h.events={timer:9,goal:'New City activity',reset(){resets++}}
  for(let i=0;i<32;i++)tick(.25)
  assert.equal(h.arena.phase,'')
  assert.equal(resets,0)
  assert.equal(h.events.goal,'New City activity')
})

test('A missed grid never counts the old pose as a racer; a late result cannot move the guest',()=>{
  const {h,g,toGuest,atStart,go,guestReceive}=party()
  const ack=atStart(),warp=g.warps
  go()
  for(let i=0;i<80;i++){
    h.time+=1/30
    g.time+=1/30
    h.arena.update(h,performance.now())
  }
  assert.equal(h.arena.heat.rival(1).out,'left')
  const done=toGuest.at(-1)
  assert.equal(done.phase,'done')
  guestReceive(done)
  guestReceive(ack)
  assert.equal(g.warps,warp)
  assert.equal(g.arena.active,false)
})

test('Starting offline after an unanswered online Join advances the local heat instead of waiting for old packets',()=>{
  const {g}=party(false)
  assert.ok(g.arena.enter(g))
  assert.equal(g.arena.phase,'')
  g.match=null
  assert.ok(g.arena.enter(g,true))
  for(let i=0;i<3*120;i++)g.step(1/120,{})
  assert.ok(g.arena.active)
  assert.ok(g.arena.heat.elapsed>2.9)
  assert.equal(g.arena.seat,0)
})
