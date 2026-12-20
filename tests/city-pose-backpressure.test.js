import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch} from '../src/city/session.js'
import {LanParty} from '../src/party.js'

function setup(level=8192){
  const party=new LanParty(),first=[],second=[]
  party.multi=true
  party.links.set(1,{open:true,send:json=>first.push(JSON.parse(json))})
  const delayed={open:true,dataChannel:{bufferedAmount:level},send:json=>second.push(JSON.parse(json))}
  party.links.set(2,delayed)
  const members=new Map([[1,{seat:1,who:{nick:'Ready'}}],[2,{seat:2,who:{nick:'Delayed'}}]])
  const match=new CityMatch('private-park',{},true,members.get(1).who,0,party,members)
  const race={player:{ridge:0,mx:1,prototype:0},warps:0,time:0}
  const tick=now=>{race.time=now*.001;match.update(race,1/120,now)}
  return {match,race,tick,delayed,first,second}
}

test('flat City movement does not flood the healthy guest when a peer falls behind',()=>{
  const {match,race,tick,delayed,first,second}=setup()
  for(let i=0;i<120;i++){
    race.player.x=i/12
    tick(i*1000/120)
  }
  assert.equal(first.length,20,'48 ms pacing on 120 Hz callbacks')
  assert.equal(match.seq,20,'do not construct a fresh pose every callback')
  assert.equal(second.length,0)
  assert(first.every((p,i)=>p.seq===i+1&&p.street===undefined))
  delayed.dataChannel.bufferedAmount=0
  race.player.x=10.4
  tick(1000)
  assert.equal(second.length,1)
  assert.equal(second[0].seq,21)
  assert.equal(second[0].car[1],10400,'the next pulse sends the newest pose, not a queued old copy')
  assert.deepEqual(first.at(-1),second[0])
})

test('street hits, collision sends and companion information keep the existing retries',()=>{
  const {match,race,tick,delayed,first,second}=setup()
  tick(0) // The replaceable pose was rejected on one path.
  race.streets={outgoing:()=>[[77,0,100]]}
  tick(8)
  assert.deepEqual(second[0].street,[[77,0,100]],'street events bypass the retry period and soft queue pressure')
  assert.equal(first[1].seq,2)
  const hit={type:'cityHit',id:match.id}
  assert.equal(match.send(hit),true)
  assert.deepEqual(second[1],hit)
  match.lastSend=-Infinity
  race.streets=null
  tick(16) // A replaceable pose has just been attempted.
  match.passenger={update(){},packet(){return {seq:37,who:{nick:'Companion'}}}}
  tick(24);tick(32)
  assert.equal(first.at(-2).mate.who.nick,'Companion')
  assert.equal(first.at(-1).mate.who.nick,'Companion','a failed companion delivery is retried')
  assert.equal(second.length,2)
  delayed.dataChannel.bufferedAmount=0
  tick(40)
  assert.equal(second[2].mate.who.nick,'Companion')
})

test('a failed flat pulse does not delay a warp, Hangar craft switch or new pause state',()=>{
  const {match,race,tick,first}=setup()
  tick(0)
  race.warps++
  tick(8)
  race.player.prototype=3
  tick(16)
  match.localAway=true
  tick(24)
  assert.deepEqual(first.map(p=>[p.seq,p.warp,p.car[5]]),[[1,0,1000],[2,1,1000],[3,1,1000],[4,1,0]])
})
