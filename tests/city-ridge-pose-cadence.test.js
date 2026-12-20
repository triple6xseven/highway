import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch} from '../src/city/session.js'
import {LanParty} from '../src/party.js'

function setup(){
  const party=new LanParty(),packets=[],delayed=[]
  party.multi=true
  party.links.set(1,{open:true,send:json=>packets.push(JSON.parse(json))})
  const blocked={open:true,dataChannel:{bufferedAmount:8192},send:json=>delayed.push(JSON.parse(json))}
  party.links.set(2,blocked)
  const members=new Map([[1,{seat:1,who:{nick:'Ready'}}],[2,{seat:2,who:{nick:'Delayed'}}]])
  const match=new CityMatch('private-fixture',{},true,members.get(1).who,0,party,members)
  const race={player:{ridge:1,climb:925,mx:1},warps:0,time:0}
  const tick=now=>{race.time=now*.001;match.update(race,1/120,now)}
  return {match,race,tick,packets,delayed,blocked}
}

test('ridge pose fan-out stays on cadence when a single guest is congested',()=>{
  const {match,race,tick,packets,delayed,blocked}=setup()
  for(let i=0;i<120;i++){race.player.climb-=.2;tick(i*1000/120)}
  assert.equal(packets.length,20,'48 ms pacing on 120 Hz callbacks')
  assert.equal(match.seq,20,'no repeated payload construction for a rejected guest')
  assert.equal(delayed.length,0)
  assert(packets.every((p,i)=>p.seq===i+1&&p.street===undefined))
  blocked.dataChannel.bufferedAmount=0
  race.player.climb=899
  tick(1000)
  assert.equal(delayed.length,1)
  assert.equal(delayed[0].seq,21)
  assert.equal(delayed[0].car.at(-1),899000,'send current position, not stale rejected poses')
  assert.equal(packets.at(-1).seq,21)
})

test('one blocked guest cannot make a two-player host construct a pose on every frame',()=>{
  const ready=[],attempts=[]
  const connection={open:true,dataChannel:{bufferedAmount:8192},send:json=>ready.push(JSON.parse(json))}
  const party=new LanParty()
  party.links.set(1,connection)
  const match=new CityMatch('private-pair',{},true,{nick:'Guest'},0,{
    send(packet){attempts.push(packet);return party.sendTo(1,packet)}
  },new Map())
  const race={player:{ridge:1,climb:925,mx:1},warps:0,time:0}
  for(let i=0;i<120;i++)match.update(race,1/120,i*1000/120)
  assert.equal(attempts.length,20)
  assert.equal(ready.length,0)
  connection.dataChannel.bufferedAmount=0
  match.update(race,1/120,1000)
  assert.equal(ready.length,1)
  assert.equal(ready[0].seq,21)
})

test('a ridge warp, a changed route and a return to the city do not inherit a failed retry deadline',()=>{
  const {race,tick,packets,blocked,delayed}=setup()
  tick(0)
  race.warps++
  tick(8)
  race.player.ridge=2
  tick(16)
  race.player.ridge=0
  race.streets={outgoing:()=>[[77,0,100]]}
  blocked.dataChannel.bufferedAmount=0
  tick(24)
  assert.deepEqual(packets.map(p=>[p.seq,p.warp]),[[1,0],[2,1],[3,1],[4,1]])
  assert.deepEqual(delayed[0].street,[[77,0,100]])
})
