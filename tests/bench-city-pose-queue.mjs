// Run from any directory with Node: node tests/bench-city-pose-queue.mjs
// Simulated receiver age of the latest snapshot BEFORE interpolation.
// This is neither RTT nor input-to-photon latency.
import assert from 'node:assert/strict'
import {CityMatch} from '../src/city/session.js'
import {LanParty} from '../src/party.js'

function measure(ticksPerSecond,oneWayMs,pressure){
  const party=new LanParty(),inFlight=[]
  const seats=[0,1].map(()=>({sent:0,ages:[],latest:null}))
  let now=0
  function channel(seat){
    return {open:true,dataChannel:{bufferedAmount:0},send(raw){
      if(JSON.parse(raw).type!=='cityPose')return
      seat.sent++
      inFlight.push({seat,at:now,eta:now+oneWayMs})
    }}
  }
  const slow=channel(seats[1])
  party.multi=true
  party.links.set(1,channel(seats[0]))
  party.links.set(2,slow)
  const members=new Map([[1,{seat:1,who:{nick:'Ready'}}],[2,{seat:2,who:{nick:'Delayed'}}]])
  const match=new CityMatch('bench',{},true,members.get(1).who,0,party,members)
  const race={player:{ridge:0,mx:1,mz:0,prototype:0},warps:0,time:0}
  for(let tick=0;tick<ticksPerSecond*10;tick++){
    now=1000+tick*1000/ticksPerSecond
    race.time=tick/ticksPerSecond
    race.player.x=race.time
    slow.dataChannel.bufferedAmount=pressure&&tick%ticksPerSecond<ticksPerSecond/5?8192:0
    match.update(race,1/ticksPerSecond,now)
    while(inFlight[0]?.eta<=now+1e-8){
      const {seat,at}=inFlight.shift()
      seat.latest=at
    }
    if(tick>=ticksPerSecond)for(const seat of seats){
      if(seat.latest!==null)seat.ages.push(now-seat.latest)
    }
  }
  return {ticksPerSecond,oneWayMs,pressure,seats:seats.map(({sent,ages})=>{
    ages.sort((a,b)=>a-b)
    const p=f=>Number(ages[Math.ceil(f*ages.length)-1].toFixed(2))
    return {sent,samples:ages.length,p50:p(.5),p95:p(.95),max:p(1)}
  })}
}

const clear=measure(120,25,false),blocked=measure(120,25,true)
assert.deepEqual(blocked.seats[0],clear.seats[0],'a blocked seat must not age another seat’s view')
assert(blocked.seats[1].p95>blocked.seats[0].p95,'the fixture must add pressure to the intended seat')
console.log(JSON.stringify([measure(120,0,false),clear,blocked,measure(60,25,true)],null,2))
