import test from 'node:test'
import assert from 'node:assert/strict'
import {setAway,receiveAway,idleDrive,pauseVersion} from '../src/online-pause.js'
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
