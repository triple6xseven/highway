import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel} from '../src/duel.js'
import {LanParty} from '../src/party.js'
import {setAway} from '../src/online-pause.js'

function setup(){
  const party=new LanParty(),first=[],second=[]
  const channel=out=>({open:true,dataChannel:{bufferedAmount:0},send:raw=>out.push(JSON.parse(raw))})
  const slow=channel(second)
  slow.dataChannel.bufferedAmount=8192
  party.links.set(1,channel(first))
  party.links.set(2,slow)
  const match=new Duel('road',{length:-2},true,{},0,packet=>party.broadcast(packet),()=>{})
  const other=new Duel('road',{length:-2},true,{},0,()=>false,()=>{})
  match.extras=[other]
  const race={player:{s:0,v:30,alive:true,hits:0,landings:0},warps:0,skipped:0,score:0}
  const tick=now=>{
    race.time=now*.001
    race.player.s=now*.03
    match.update(race,1/120,now)
  }
  return {match,race,tick,slow,first,second}
}

test('Arcade partial broadcasts pace ordinary movement and send the newest pose when a seat recovers',()=>{
  const {match,tick,slow,first,second}=setup()
  for(let i=0;i<120;i++)tick(i*1000/120)
  assert.equal(first.length,20,'48 ms pacing on 120 Hz callbacks')
  assert.equal(second.length,0)
  assert.equal(match.mine,null,'a partial broadcast is not an all-seat delivery')
  slow.dataChannel.bufferedAmount=0
  tick(1000)
  assert.equal(second.length,1)
  assert.equal(second[0].car.s,30)
  assert.deepEqual(first.at(-1),second[0])
  assert.equal(match.mine.time,1000)
})

test('Arcade parking and explicit catch-up publish immediately even after a partial broadcast',()=>{
  const {match,race,tick,first}=setup()
  tick(0)
  setAway(match,race,true,()=>true,5)
  tick(8)
  for(let now=16;now<230;now+=8)tick(now)
  assert.deepEqual(first.map(p=>[p.time,p.car.v]),[[0,30],[8,0]])
  tick(238)
  setAway(match,race,false,()=>true,240)
  tick(246)
  // Arcade.place explicitly forces the first post-warp snapshot.
  race.warps++
  match.lastSend=-Infinity
  tick(254)
  assert.deepEqual(first.slice(2).map(p=>[p.time,p.car.v,p.warps]),[[238,0,0],[246,30,0],[254,30,1]])
})

test('a standard two-player finish retries immediately without claiming a failed delivery',()=>{
  let accept=false
  const attempts=[]
  const match=new Duel('finish',{length:1000},true,{},0,m=>{attempts.push(m);return accept},()=>{})
  const race={player:{s:1000,v:30,alive:true},time:20}
  match.update(race,1/120,20000)
  assert.equal(match.mine,null)
  accept=true
  match.update(race,1/120,20008)
  assert.equal(attempts.length,2)
  assert.equal(attempts[1].done,true)
  assert.equal(match.mine.done,true)
})

test('Arcade does not suppress a failed companion update as plain host movement',()=>{
  const {match,tick,slow,first,second}=setup()
  match.passenger={update(){},packet(){return {seq:1,who:{nick:'Co-driver'}}}}
  tick(0)
  slow.dataChannel.bufferedAmount=0
  tick(8)
  assert.equal(first.length,2)
  assert.equal(second.length,1)
  assert.equal(second[0].mate.who.nick,'Co-driver')
  assert.equal(match.mine.time,8)
})
