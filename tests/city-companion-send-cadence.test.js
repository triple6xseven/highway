import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch} from '../src/city/session.js'
import {PassengerLink} from '../src/passenger-link.js'
import {QuickLink} from '../src/quick-link.js'

function rolling(){
  const wire=[],attempts=[]
  const peer=new QuickLink({})
  peer.connected=true
  peer.link={open:true,dataChannel:{bufferedAmount:0},send:s=>wire.push(JSON.parse(s))}
  const send=peer.send.bind(peer)
  peer.send=packet=>{attempts.push(packet);return send(packet)}
  const game={city:true,player:{mx:1},warps:0,time:0,sideDriver:{friend:{nick:'P2'}},
    companion:{player:{x:1,v:10},warps:0,match:{}}}
  const match=game.match=new CityMatch('private-city',{},true,{nick:'Guest'},0,peer,new Map(),true)
  const passenger=match.passenger=new PassengerLink(match,()=>game,{second(){},driver(){}})
  const tick=ms=>{game.time=ms/1000;match.update(game,1/120,1000+ms)}
  for(const ms of [0,48,96,144,192])tick(ms)
  assert.equal(wire.at(-1).mate.who.nick,'P2') // Accepted periodic introduction, idle until 2092 ms.
  attempts.length=wire.length=0
  peer.link.dataChannel.bufferedAmount=8192
  return {game,tick,wire,attempts,passenger,channel:peer.link.dataChannel}
}

test('backpressured ordinary split City motion builds only paced, current passenger poses',()=>{
  const {game,tick,attempts,wire,passenger,channel}=rolling()
  const seq=passenger.seq
  for(let i=0;i<120;i++){
    game.companion.player.x=i/10
    tick(250+i*1000/120)
  }
  assert.equal(attempts.length,20,'20 transport attempts, not 120')
  assert.equal(passenger.seq-seq,20,'only build passenger poses that reach the transport')
  assert.equal(wire.length,0)
  channel.bufferedAmount=0
  game.companion.player.x=20
  tick(1250)
  assert.equal(wire.length,1)
  assert.equal(wire[0].mate.car[1],20000,'send fresh position, not a delayed rejected packet')
})

test('passenger warps, immunity edges and due identity repair bypass a rejected movement deadline',()=>{
  const {game,tick,attempts,wire,channel}=rolling()
  tick(250)
  game.companion.warps++
  tick(258)
  game.companion.match.localSafeUntil=1270
  tick(266)
  tick(274)
  assert.deepEqual(attempts.map(p=>[p.mate.warp,!!p.mate.safe]),[[0,false],[1,false],[1,true],[1,false]])
  // Identity repair is due 1900ms after the accepted one at 192ms.
  tick(2088)
  tick(2092)
  assert.equal(attempts.at(-1).mate.who.nick,'P2')
  channel.bufferedAmount=0
  tick(2100)
  assert.equal(wire[0].mate.who.nick,'P2','a refused introduction retries on the first free callback')
})
