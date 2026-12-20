import test from 'node:test'
import assert from 'node:assert/strict'
import {setAway,receiveAway,idleDrive,pauseVersion,guardRoamReturn,protectedSelf,peerSilenceAction} from '../src/online-pause.js'
import {CityContact} from '../src/city/contact.js'
import {RideContact} from '../src/ride-contact.js'
import {TickClock} from '../src/physics/version.js'

test('A guest can phase only their own seat, with an ordered resume and contact grace',()=>{
  const peer={remoteSeat:1},other={remoteSeat:2},relay=[]
  const match={id:81,host:true,drivers:[peer,other],extras:[other]}
  const note={type:'away',id:81,seq:1,version:pauseVersion,away:true,via:2}
  const feed=(value,from=1)=>receiveAway(match,{...note,...value},from,(m,n)=>relay.push([m,n]),1000)
  feed({})
  feed({})
  feed({seq:2,away:'yes'})
  feed({seq:3,id:7})
  feed({seq:4,away:false},3)
  assert.equal(peer.away,true)
  assert.equal(other.away,undefined)
  assert.equal(relay.length,1)
  assert.equal(relay[0][0].via,1)
  assert.equal(relay[0][1],1)
  feed({seq:2,away:false})
  feed({})
  assert(!peer.away)
  assert.equal(peer.safeUntil,2250)
  assert.equal(relay.length,2)
})

test('Pausing free drive holds the pose, advances the traffic clock and suppresses contacts',()=>{
  const contact=new RideContact()
  let samples=0
  const p={s:40,v:44,x:0,vx:0,airY:0,yaw:0,rollRate:0}
  const match={id:33,host:true,arcade:true,contact,lastReceived:1100,
    previous:{time:1100,car:{...p,s:43,v:0}},send:()=>true,update:()=>samples++}
  const race={match,time:.1,player:{...p},score:30,combo:3,impact(){}}
  setAway(match,race,true,()=>{},100)
  idleDrive(race,new TickClock(),1100)
  assert.equal(race.time,1.1)
  assert.deepEqual(race.player,p)
  assert.equal(race.score,30)
  assert.equal(race.combo,0)
  assert.equal(samples,1)
  assert.equal(contact.count,0)
  setAway(match,race,false,()=>{},1100)
  contact.step(race,match,1100)
  assert.equal(contact.count,0)
  match.lastReceived=2500
  contact.step(race,match,2500)
  assert.equal(contact.count,1)
})

test('A transient room outage distinguishes an open cruise from timed or local pause',()=>{
  const road={openLAN:true,arcade:true},city={openLAN:true,city:true}
  const action=(m,age=13000,g={},hidden=false)=>peerSilenceAction(age,hidden,m,{match:m,player:{},...g})
  for(const m of [road,city]){
    assert.equal(action(m,10000),null)
    assert.equal(action(m),'warn')
    assert.equal(action(m,30000),'warn')
    assert.equal(action(m,30001),'close','visible room still expires')
    assert.notEqual(action(m,30001,{},true),'close','hidden tab retains the existing deadline policy')
    assert.equal(action({...m,localAway:true}),null)
    assert.equal(action({...m,finished:true}),null)
    assert.equal(action(m,13000,{match:{}}),'pause','never classify a stale match as the active cruise')
  }
  for(const m of [{arcade:true},{city:true},{rules:{length:1000}},{mountain:true},{openLAN:true,drift:true}]){
    assert.equal(action(m),'pause','other room modes keep their existing watchdog')
  }
  assert.equal(action(city,13000,{player:{ridge:1}}),'pause')
  assert.equal(action({...city,battle:{running:true}}),'pause')
  assert.equal(action(city,13000,{arena:{active:true}}),'pause')
  assert.equal(action(road,13000,{trial:true}),'pause')
  assert.equal(action(null),null)
})

test('Returning open cruise traffic protects both local seats without touching manual Pause or scores',()=>{
  const m={openLAN:true,arcade:true,localAway:false,contact:{pending:{seq:1}}}
  const second={localSafeUntil:16000,contact:{pending:{seq:2}}}
  const g={match:m,companion:{match:second},score:30,combo:3}
  guardRoamReturn(m,g,14000)
  assert.equal(m.localAway,false)
  assert.equal(m.contact.pending,null)
  assert.equal(second.contact.pending,null)
  assert.equal(protectedSelf(m,15249),true)
  assert.equal(protectedSelf(m,15250),false)
  assert.equal(second.localSafeUntil,16000,'never shorten a longer protection window')
  assert.equal(g.score,30)
  assert.equal(g.combo,3)
  m.localAway=true
  guardRoamReturn(m,g,18000)
  assert.equal(m.localAway,true,'packet receipt must not resume a manual pause')
  const duel={localSafeUntil:0,openLAN:false}
  guardRoamReturn(duel,{match:duel},18000)
  assert.equal(duel.localSafeUntil,0)
})

test('A City impact queued before an open-room gap is consumed without moving the guest on return',()=>{
  const contact=new CityContact(()=>true)
  const m={city:true,openLAN:true,host:false,contact}
  const p={mx:0,mz:0}
  const g={city:true,match:m,player:p,warps:1}
  const hit={seq:1,warp:1,fx:4,fz:0,yaw:0,speed:5}
  guardRoamReturn(m,g,12000)
  contact.receive(hit,m,g,12000)
  assert.equal(contact.ack,1,'Retire the old hit so it cannot be replayed after grace')
  assert.equal(contact.count,0)
  assert.deepEqual(p,{mx:0,mz:0})
  contact.receive(hit,m,g,15000)
  assert.equal(contact.count,0)
})
