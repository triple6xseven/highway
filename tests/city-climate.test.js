import test from 'node:test'
import assert from 'node:assert/strict'
import {stepWeather,setWeather} from '../src/conditions.js'
import {CityMatch,introduction,cityAdmission} from '../src/city/session.js'
import {climateTarget,acceptFront,localFront} from '../src/city/climate.js'
import {City} from '../src/city/drive.js'
import {ReplayTape} from '../src/replay/tape.js'

test('Guest edits, rejected stale and malformed updates, shared lightning and a late join',()=>{
  const send=[]
  const match=seat=>new CityMatch(49,{},seat===0,{},0,{seat,send:p=>send.push(p)},new Map(),true)
  const host=new City(49,0,'sport',null,{},match(0))
  const guest=new City(49,1,'pro',null,{},match(1))
  host.time=12
  guest.time=30
  guest.trafficOffset=-18
  setWeather(host,'cycle')
  setWeather(guest,'cycle')
  const target=[42,70,88,91]
  assert(guest.match.setSky(guest,target))
  const req=send.shift()
  host.match.receiveCity({...req,target:[0,0,0,112]},1,host)
  assert.equal(host.front,undefined)
  host.match.receiveCity(req,1,host)
  assert.equal(host.front.rev,1)
  const packet=send.shift()
  assert.equal(guest.match.receiveCity(packet,0,guest),true)
  assert.equal(guest.match.receiveCity(packet,0,guest),false)
  const late=new City(49,2,'sport',null,{},match(2))
  for(let i=1;i<=180;i++){
    host.time=12+i/30
    stepWeather(host)
    for(let n=0;n<4;n++){
      guest.time=30+(i-1)/30+(n+1)/120
      stepWeather(guest)
    }
    assert(Math.abs(host.weather.grip-guest.weather.grip)<1e-8)
    assert(Math.abs(host.weather.flash-guest.weather.flash)<1e-8)
    if(i===41){
      const intro=introduction(49,host)
      assert(cityAdmission(intro,49))
      assert(!cityAdmission({...intro,front:{...intro.front,at:1e9}},49))
      assert(!cityAdmission({...intro,front:{...intro.front,from:[null]}},49))
      late.match.pair(late,intro)
    }
    if(i>=41){
      late.time=host.time
      stepWeather(late)
      assert.equal(late.weather.bolt,host.weather.bolt)
      assert.equal(late.weather.flash,host.weather.flash)
    }
  }
  assert(host.weather.grip<.8)
  const grip=host.weather.grip
  assert(host.match.setSky(host,[]))
  assert(Math.abs(host.weather.grip-grip)<.0002)
  guest.match.receiveCity(send.shift(),0,guest)
  assert.deepEqual(climateTarget(guest),[])
  assert(!acceptFront(guest,packet.front))
  assert.equal(guest.weather.mode,'cycle')
})

test('Clear weather fades in, replay preserves the previous mix and uses the existing tape budget',()=>{
  const g=new City(72),tape=new ReplayTape()
  for(const mix of [[-1,0,0,0],[1,1.3,1,1],[0,0,0],{},null,[0,0,0,NaN]])assert(!localFront(g,mix))
  assert(localFront(g,[100,50,100,75]))
  for(let i=0;i<720;i++){
    g.time+=1/120
    stepWeather(g)
    tape.tick(g,{})
  }
  const pos=tape.duration
  assert(localFront(g,[0,0,0,0]))
  for(let i=0;i<640;i++){
    g.time+=1/120
    stepWeather(g)
    tape.tick(g,{})
  }
  assert.equal(g.weather.grip,1)
  const replay=tape.read(pos)
  assert.equal(replay.weather.snow,.5)
  assert.equal(replay.weather.fog,.75)
  assert.equal(replay.weather.rain,1)
  assert.equal(g.weather.rain,0)
  assert.equal(tape.read(tape.duration).weather.snow,0)
  assert(tape.bytes<2*1024*1024)
})
