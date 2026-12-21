import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {assist} from '../src/assist.js'
import {Crew} from '../src/crew.js'
import {Duel} from '../src/duel.js'
import {receiveAway,pauseVersion} from '../src/online-pause.js'

// A guest receives host poses and a second guest's relayed poses on the
// same link. A healthy host must not refresh the silent driver's position.
function crewRide(t){
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const race=new Arcade(17,0,{seat:1,traffic:false,collisions:true})
  const match=new Duel(17,{length:-2},false,{},0,()=>true,()=>{})
  const crew=new Crew()
  crew.read([{seat:1,who:{}},{seat:2,who:{}}])
  crew.attach(match,{seat:1})
  race.match=match
  Object.assign(race.player,{s:0,v:38})
  const feed=(via,s)=>crew.route(null,match,{
    type:'state',id:17,via,time:now,car:{s,x:race.player.x,v:0},alive:true
  },0)
  function drive(){
    const state={steer:0,boost:false,brake:false}
    race.time=now*.001
    assist(race,state,true,false)
    return state
  }
  return {match,feed,drive,at(ms){now=ms}}
}

test('Arcade Auto stops braking for one stale seat while other poses continue, and brakes again when it returns',t=>{
  const {feed,drive,at}=crewRide(t)
  feed(0,200)
  feed(2,13)
  assert.equal(drive().brake,true)
  at(1230)
  feed(0,200)
  assert.equal(drive().brake,true,'ordinary packet jitter still leaves a live obstacle')
  at(1231)
  feed(0,200)
  const clear=drive()
  assert.equal(clear.brake,false,'a fresh host cannot keep an old guest pose solid')
  assert.equal(clear.boost,true)
  at(1250)
  feed(0,12)
  assert.equal(drive().brake,true,'the other seat is still live')
  at(1300)
  feed(0,200)
  feed(2,11)
  assert.equal(drive().brake,true,'the next guest pose re-enters normal checks')
})

test('paused Arcade guests and their return grace do not cause phantom lane changes or braking',t=>{
  const {match,feed,drive,at}=crewRide(t)
  feed(2,13)
  const away=(seq,flag,now)=>receiveAway(match,{type:'away',id:17,seq,version:pauseVersion,away:flag,via:2},0,()=>{},now)
  away(1,true,1000)
  const parked=drive()
  assert.equal(parked.brake,false)
  assert.equal(parked.steer,0)
  at(1100)
  away(2,false,1100)
  feed(2,13)
  assert.equal(drive().brake,false)
  at(2350)
  feed(2,13)
  assert.equal(drive().brake,true)
})
