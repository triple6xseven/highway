import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch,snapshot,cityProtocol} from '../src/city/session.js'
import {PassengerLink} from '../src/passenger-link.js'
import {RoomProbes,posePeerRtt,cityMotionRtt,readRoomLatency,peerPingFreshMs} from '../src/room-latency.js'

const dt=1/120
function drive(clock,rtts){
  const probes=new RoomProbes(),relay=[],members=new Map([[2,{seat:2,who:{}}]])
  const peer={multi:true,seats:[1,2],primary:1,broadcast(p,except){if(except)relay.push(p);return true}}
  const m=new CityMatch('trace',{},true,{},0,peer,members,false,
    (seat,now)=>posePeerRtt(probes.samples,seat,true,now),null,(seat,now)=>cityMotionRtt(probes.samples,seat,true,now))
  const race={match:m,city:true,player:{x:500,z:80,ridge:0,mx:0,mz:0},time:0,warps:0}
  m.passenger=new PassengerLink(m,()=>race,{driver(){}})
  const cars=[],passengers=[],other=[],badge=[]
  // Poses arrive at an identical 20 Hz on both runs. Only one pong changes,
  // as when the browser schedules a heartbeat reply late.
  for(let f=0;f<=1200;f++){
    clock.now=f*1000/120;race.time=f*dt
    for(let i=0;i<rtts.length;i++){
      const sent=i*3000,ms=rtts[i]
      if(f===Math.ceil((sent+ms)*120/1000)){
        probes.issue(sent);probes.reply(1,sent,sent+ms/2,sent+ms)
        badge.push(readRoomLatency(peer,{},false,true,probes.samples,clock.now).ms)
      }
    }
    if(f%6===0){
      const car=snapshot({x:40*race.time,z:0,mx:40,mz:0})
      const pkt={type:'cityPose',id:m.id,version:cityProtocol,seq:1+f/6,warp:0,car}
      const mate={seq:pkt.seq,warp:0,car:snapshot({x:30*race.time,z:3,mx:30,mz:0}),who:f===0?{nick:'Passenger'}:undefined}
      m.receiveCity({...pkt,mate},1,race);m.receiveCity(pkt,2,race)
    }
    m.update(race,dt,clock.now)
    cars.push(m.remote.x);passengers.push(m.passenger.peer.remote.x);other.push(m.extras[0].remote.x)
  }
  return {cars,passengers,other,relay,badge}
}

test('one slow pong must not lurch a 40 m/s City car when real poses keep arriving on time',t=>{
  const clock={now:0};t.mock.method(performance,'now',()=>clock.now)
  const clean=drive(clock,[20,20,20,20]),spike=drive(clock,[20,170,20,20])
  assert.deepEqual(spike.badge,[20,170,20,20],'never hide real peer RTT on the badge')
  assert.deepEqual(spike.relay,clean.relay,'wire relays stay identical')
  assert.deepEqual(spike.other,clean.other,'a separate seat has its own travel estimate')
  assert.deepEqual(spike.passengers,clean.passengers,'split passenger shares the carrier’s motion estimate')
  assert.equal(spike.relay.length,402)
  const deltas=spike.cars.map((v,i)=>v-clean.cars[i])
  assert.equal(Math.max(...deltas.map(Math.abs)),0,'remote car deviated in metres despite unchanged poses')
})

test('sustained path changes take effect after two replies, not the pose frequency; raw RTT and countdown alignment stay independent',()=>{
  const probes=new RoomProbes(),read=(seat,host,now)=>cityMotionRtt(probes.samples,seat,host,now)
  for(const [i,[ms,city]] of [[170,170],[20,170],[170,170],[170,170],[20,170],[20,20],[170,20],[170,170]].entries()){
    const sent=i*3000,now=sent+ms
    probes.issue(sent);probes.reply(0,sent,sent+ms/2+600,now)
    for(let n=0;n<40;n++)assert.equal(read(2,false,now+n),city,'guests measure only the forwarding host hop')
    assert.equal(posePeerRtt(probes.samples,2,false,now),ms,'non-City gameplay clock gets raw RTT')
    assert.equal(probes.startDelay(now+600+1500,now),1500)
    assert.equal(read(2,true,now),0)
  }
})

test('old estimates cannot outlive other evidence, leave/rejoin or the active room',()=>{
  const probes=new RoomProbes(),read=(now)=>cityMotionRtt(probes.samples,1,true,now)
  const reply=(sent,ms)=>{probes.issue(sent);probes.reply(1,sent,sent+ms/2,sent+ms)}
  reply(0,20);reply(3000,170)
  assert.equal(read(3170),20)
  assert.equal(read(20+peerPingFreshMs),170,'only the new sample is fresh after a gap')
  assert.equal(read(3170+peerPingFreshMs),0)
  reply(15000,90);assert.equal(read(15090),90)
  probes.drop(1);reply(18000,140);assert.equal(read(18140),140)
  probes.clear();assert.equal(read(18150),0)
})

test('City traffic remains on raw host time; missing poses still stop advancing and Recover still snaps',t=>{
  let now=3170;t.mock.method(performance,'now',()=>now)
  const probes=new RoomProbes(),hop=(seat,at)=>posePeerRtt(probes.samples,seat,false,at)
  for(const [sent,ms] of [[0,20],[3000,170]]){
    probes.issue(sent);probes.reply(0,sent,sent+ms/2,sent+ms)
  }
  const motion=(seat,at)=>cityMotionRtt(probes.samples,seat,false,at)
  const race=path=>{
    const m=new CityMatch('moving',{},false,{},0,{seat:1,send:()=>true},new Map(),false,hop,null,path)
    return {match:m,city:true,player:{x:0,z:100,ridge:0,mx:0,mz:0},time:3.17,trafficOffset:0,warps:0}
  }
  const view=race(motion),raw=race()
  const packet=(seq,x,warp)=>({type:'cityPose',id:'moving',version:cityProtocol,clock:Math.round(now),
    seq,warp,car:snapshot({x,z:0,mx:40,mz:0})})
  const first=packet(1,100,0)
  for(const g of [view,raw])g.match.receiveCity(first,0,g)
  for(let f=0;f<120;f++){
    now+=1000*dt
    for(const g of [view,raw]){g.time+=dt;g.match.update(g,dt,now)}
    assert.equal(view.trafficOffset,raw.trafficOffset)
  }
  assert.equal(view.match.lastReceived,3170)
  assert.equal(view.match.lead,.085);assert.equal(view.match.motionLead,.010)
  assert(Math.abs(view.match.remote.x-(100+40*.145))<.001,'after a real gap the prediction stops at the original 145ms cap')
  const recover=packet(2,-80,1)
  view.match.receiveCity(recover,0,view)
  assert.equal(view.match.remote.x,-80)
  view.match.receiveCity(first,0,view)
  assert.equal(view.match.previous.seq,2)
})
