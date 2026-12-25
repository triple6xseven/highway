import test from 'node:test'
import assert from 'node:assert/strict'
import {DonutGesture,burnoutRide} from '../src/burnout-control.js'
import {City} from '../src/city/drive.js'
import {Arcade} from '../src/arcade.js'
import {chooseDrive} from '../src/physics/session.js'
import {setWeather} from '../src/conditions.js'

const dt=1/120, chord={steer:.86,throttle:.92,brake:0,handbrake:1,nitro:false}
const allow=()=>true
function staged(){
  const p={alive:true,gear:1,dynamics:{longitudinal:0,lateral:0}},g=new DonutGesture(),driver=()=>p
  function frame(changes={},permission=allow,gas=chord.throttle,elapsed=dt){
    const cmd={...chord,...changes},live=g.apply(cmd,driver,false,gas,elapsed,permission)
    return {live,cmd}
  }
  return {p,g,frame}
}
test('threshold, driver priority, bounded rollout and fresh intent after invalid contact',()=>{
  const {p,g,frame}=staged()
  for(let i=0;i<32;i++)assert.deepEqual(frame(),{live:false,cmd:chord})
  assert.equal(frame({},allow,.92,.3).live,false,'a stalled frame cannot stage the gesture')
  for(let i=0;i<40;i++)frame()
  assert.equal(frame().cmd.handbrake,0);assert.equal(frame().cmd.brake,0)
  for(let i=0;i<145;i++)frame()
  assert.equal(frame().cmd.brake,1,'no unbounded throttle if obstructed')
  for(const off of [{handbrake:0},{throttle:0},{brake:.6},{nitro:true},{steer:0},{steer:-1}]){
    const cmd={...chord,...off},res=frame(off,allow,cmd.throttle);assert(!res.live);assert.deepEqual(res.cmd,cmd)
    g.reset();for(let i=0;i<40;i++)frame()
  }
  g.reset();p.dynamics.longitudinal=10;assert(!frame().live)
  p.dynamics.longitudinal=0;for(let i=0;i<180;i++)assert(!frame().live,'do not acquire a high-speed slide while it slows')
  frame({handbrake:0});for(let i=0;i<40;i++)frame();assert(frame().live)
  assert(!frame({},()=>false).live);for(let i=0;i<180;i++)assert(!frame().live)
  g.reset();for(let i=0;i<100;i++)assert(!frame({},allow,0).live,'Gas lock is not physical throttle')
  for(const invalid of [{airborne:true},{tumbleRoll:1.2},{reverse:true},{gear:2},{alive:false},{prototype:1}]){
    const s=staged();Object.assign(s.p,invalid);for(let i=0;i<60;i++)assert(!s.frame().live)
  }
})
function ride(place,id,mode){
  const city=place==='City',g=city?new City(8274,id,mode):new Arcade(8274,id)
  if(city)assert(g.travel('drift',0,{x:-480,z:190,azimuth:0}));else assert(chooseDrive(g,mode))
  setWeather(g,'clear');return g
}
function drive(g,sign,assist,frameTicks,tape=[]){
  const p=g.player,gesture=new DonutGesture(),driver=()=>p,permission=()=>burnoutRide(g,!g.city)
  const x=p.x,z=p.z??p.s;let turn=0,reach=0,cmd
  for(let i=0;i<1440;i++){
    if(i%frameTicks===0){
      cmd={...chord,steer:sign*chord.steer}
      if(assist)gesture.apply(cmd,driver,false,cmd.throttle,dt*frameTicks,permission)
      tape.push(cmd)
    }
    const old=g.city?p.azimuth:p.yaw;g.step(dt,cmd)
    const delta=(g.city?p.azimuth:p.yaw)-old
    turn+=Math.atan2(Math.sin(delta),Math.cos(delta))
    reach=Math.max(reach,Math.hypot(p.x-x,(p.z??p.s)-z))
  }
  return {degrees:turn*sign*180/Math.PI,reach}
}
for(const [place,mode,id,ticks] of [['City','sport',0,4],['City','adrenaline',3,2],['City','downhill',7,4],['Highway','noobies',3,4],['Highway','pro',16,1]]){
  test(`${place} ${mode}: held analogue intent carves a real turn, with both directions and stock collision`,()=>{
    for(const sign of [-1,1]){
      const g=ride(place,id,mode),tape=[],out=drive(g,sign,true,ticks,tape)
      assert(out.degrees>360&&out.reach>1&&out.reach<15,JSON.stringify(out));assert.equal(g.hits,0)
      const decoded=ride(place,id,mode)
      for(const cmd of tape)for(let k=0;k<ticks;k++)decoded.step(dt,cmd)
      assert.deepEqual(decoded.player,g.player,'only ordinary delivered commands are needed to reproduce the result')
    }
  })
}
test('paired failing gesture on stock City Sport, same field, car and duration',()=>{
  const baseline=drive(ride('City',0,'sport'),1,false,4),fixed=drive(ride('City',0,'sport'),1,true,4)
  assert(baseline.degrees<10&&baseline.reach<.2,JSON.stringify(baseline));assert(fixed.degrees>720)
})
