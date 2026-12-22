import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {City} from '../src/city/drive.js'
import {CityMatch,readPose,snapshot} from '../src/city/session.js'
import {encodeTread,liveTread,treadSmoke} from '../src/city/tyre-cue.js'
import {PassengerLink} from '../src/passenger-link.js'
import {SteeringPose} from '../src/steering-pose.js'
import {makeSkid} from '../src/skid.js'
import {setWeather} from '../src/conditions.js'

const dt=1/120
const noop=()=>{}
function stage(id=31,wet=false){
  const g=new City(8274,id,'pro')
  g.travel('drift',0,{x:-480,z:190,azimuth:0})
  setWeather(g,wet?'rain':'clear')
  for(let i=0;i<240;i++)g.step(dt,{brake:1,throttle:1})
  return g
}
function match(host,send=()=>true){
  return new CityMatch('test-crew',{physics:'pro'},host,{nick:'Driver'},0,{send},new Map(),true)
}

test('rainy City burnout reaches observers through existing paced poses; release, pause, recovery and packet loss clear it',()=>{
  const g=stage(31,true),p=g.player,captured=[]
  const sender=match(false,p=>{captured.push(JSON.parse(JSON.stringify(p)));return true})
  const observer=match(true),view=new City(8274)
  const before=structuredClone(view.player)
  const send=ms=>{sender.sendPose(g,p,ms,240);observer.receiveCity(captured.at(-1),1,view)}
  send(0)
  const first=captured[0],value=liveTread(observer,observer.lastReceived)
  assert(first.tread>150&&first.tread<=800)
  assert(Math.abs(value-p.dynamics.rearWheel)<.051,'wire preserves measured rear tread speed in dm/s')
  assert.deepEqual(readPose(first.car),readPose(snapshot(p)),'no change to position codec')
  for(let i=1;i<240;i++)sender.sendPose(g,p,i,240)
  assert.equal(captured.length,1,'no extra packet cadence for stationary wheelspin')

  const car=observer.remote
  car.yaw=car.azimuth
  const scene=new T.Scene(),draw=makeSkid(scene,(d,x,out)=>out.set(x,0,-d)),rack=new SteeringPose()
  for(let i=0;i<75;i++){
    rack.update(car,dt,i===0,false,i*dt,.345,value)
    draw(car,dt,1,true,true,false,car,null,treadSmoke(value,car.v))
  }
  assert(rack.frontSpin===0&&Math.abs(rack.rearSpin)>.05)
  assert(scene.children[1].visible&&scene.children[1].geometry.instanceCount<=6)
  assert.equal(liveTread(observer,observer.lastReceived+600),0,'do not spin forever on last packet')
  observer.away=true
  assert.equal(liveTread(observer,observer.lastReceived),0)
  observer.away=false
  for(let i=0;i<90;i++)g.step(dt,{throttle:1})
  send(240)
  assert(!('tread' in captured.at(-1)))
  assert.equal(liveTread(observer,observer.lastReceived),0)
  for(let i=0;i<180;i++)draw(car,dt,1,true,true,false,car,null,0)
  assert.equal(scene.children[1].visible,false)
  assert.deepEqual(view.player,before,'observation never feeds an impulse into the viewer')
  assert.equal(g.score,0)
  // Older emitters omit the field; malformed cosmetic data never rejects or
  // displaces an otherwise legitimate car. The following warp clears the cue.
  for(const [i,tread] of [undefined,90000,1.1,'12'].entries()){
    observer.receiveCity({...first,tread,seq:4+i,warp:1},1,view)
    assert.equal(observer.previous.seq,4+i);assert.equal(liveTread(observer,observer.lastReceived),0)
  }
  g.travel('drift',0,{x:-480,z:190,azimuth:0})
  send(480)
  assert(!('tread' in captured.at(-1)))
})

test('paused split passengers withhold the optional wheel cue, active passengers relay it as cosmetic only',()=>{
  const b=stage(3),race=new City(8274)
  const m=race.match=match(true)
  m.previous={car:{}}
  const link=new PassengerLink(m,()=>race,{second(){},driver(){}})
  race.companion=b;b.match={localSafeUntil:0};race.sideDriver={friend:{nick:'Other'}}
  const packet=link.packet(race,5)
  assert.equal(packet.tread,encodeTread(b.player))
  link.receive(packet,10)
  assert.equal(liveTread(link.peer,11),packet.tread*.1)
  m.localAway=true
  const parked=link.packet(race,300)
  assert(!('tread' in parked))
  link.receive(parked,300)
  assert.equal(liveTread(link.peer,301),0)
})

test('front-driven cue preserves the opposite wheel phase; reset, paused frames and ghosts cannot inherit rotation',()=>{
  const car={s:0,v:0,steer:0,slip:0},rack=new SteeringPose()
  rack.update(car,dt,true,false,0,.345,-20)
  rack.update(car,dt,false,false,.025,.345,-20)
  const phase=rack.frontSpin
  assert(phase>0&&rack.rearSpin===0)
  rack.update(car,0,false,false,.05,.345,-20)
  assert.equal(rack.frontSpin,phase)
  rack.update(car,dt,false,false,.06,.345,0)
  assert.equal(rack.frontSpin,phase,'no visual snap when the pedals lift')
  rack.update(car,dt,true,false,.08,.345,0)
  assert.equal(rack.frontSpin,0)
  rack.update({...car,recordedRack:{angle:.3,frontSpin:1,rearSpin:2}},dt,false,false,.1,.345,-20)
  assert.equal(rack.frontSpin,1);assert.equal(rack.rearSpin,2)
})
