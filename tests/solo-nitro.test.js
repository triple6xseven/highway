import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs} from '../src/city/climbs.js'
import {getSetup} from '../src/physics/profiles.js'
import {stepVehicle,initVehicle} from '../src/physics/vehicle.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {activeSoloNitro,soloDriveShare,soloNitroBoost} from '../src/physics/nitro.js'

const gas={throttle:1},boost={nitro:true,throttle:1}
const gate=climbs.find(g=>g.name==='Last Aurora')
const taxiway={x:-480,z:220,azimuth:0}
function city(rule,mode='sport'){
  const game=new City(1,0,mode,null,{},null,null,rule)
  assert(game.travel('drift',0,taxiway))
  return game
}
function pair(mode,speed=0){
  const stock=city(undefined,mode),enhanced=city(soloNitroBoost,mode)
  for(let i=0;stock.player.v*3.6<speed&&i<1200;i++){
    stock.step(dt,gas)
    enhanced.step(dt,gas)
  }
  assert(stock.player.v*3.6>=speed)
  assert.deepEqual(enhanced.player,stock.player)
  return [stock,enhanced]
}
function burn(g,ticks=180){
  for(let i=0;i<ticks;i++){
    g.step(dt,boost)
    assert.equal(g.hits,0)
    assert(g.player.alive&&!g.player.airborne)
  }
  return g.player
}

test('strong Nitro is an explicit immutable solo City session rule only',()=>{
  for(const [match,open,rule] of [[null,null,'future-rule'],[null,{id:5},soloNitroBoost],[{seat:0},null,soloNitroBoost]]){
    const game=new City(1,0,'sport',null,{},match,open,rule)
    assert.equal(game.nitroRule,undefined)
  }
  const game=city(soloNitroBoost)
  assert.equal(game.nitroRule,soloNitroBoost)
  assert.throws(()=>{game.nitroRule=undefined},TypeError)
  // The runtime boundary is checked too if a peer acquires the session.
  game.localRiders=[]
  game.step(dt,boost)
  assert.equal(game.surface.nitroRule,null)
})

test('Street Nitro adds real launch and moving speed, with the same burn on both rules',()=>{
  for(const [mode,initial,gain] of [['sport',0,10],['sport',80,3],['sport',145,4],['sport',185,1],['adrenaline',0,4],['adrenaline',145,7]]){
    const [stock,enhanced]=pair(mode,initial)
    const old=burn(stock),next=burn(enhanced)
    assert((next.v-old.v)*3.6>gain,mode+' '+initial+' km/h')
    for(const key of ['tank','nitro','empty'])assert.equal(next[key],old[key],key)
  }
})

test('dry Nitro still commands full throttle without restoring a fuel pulse',()=>{
  const [stock,enhanced]=pair('sport')
  for(const g of [stock,enhanced]){
    g.player.tank=0
    g.player.empty=true
  }
  const dry={nitro:true,throttle:0}
  const [gasOnly]=pair('sport')
  for(let i=0;i<120;i++){
    stock.step(dt,dry)
    enhanced.step(dt,dry)
    gasOnly.step(dt,gas)
    assert.deepEqual(enhanced.player,stock.player)
    const p=enhanced.player
    assert.equal(p.v,gasOnly.player.v)
    assert.equal(p.boost,gasOnly.player.boost)
    assert.equal(p.tank,0)
    assert.equal(p.nitro,0)
  }
  enhanced.step(dt,{})
  assert.equal(enhanced.player.empty,false)
  assert.equal(enhanced.player.tank,dt/15)
  enhanced.step(dt,dry)
  assert.equal(enhanced.player.tank,0)
  assert.equal(enhanced.player.empty,true)
})

test('the stronger rule does not alter a City mountain drive',()=>{
  const [stock,enhanced]=pair('sport')
  for(const g of [stock,enhanced])assert(g.startRidge(gate,1))
  assert.deepEqual(burn(enhanced,48),burn(stock,48))
  assert.equal(enhanced.surface.nitroRule,null)
})

test('unused front share vanishes with steering, sideslip or no active fuel',()=>{
  const road={nitroRule:soloNitroBoost}
  const p={nitro:1,tank:.5,steer:0,slip:0,brake:0,handbrake:0}
  const d={longitudinal:0,frontLoad:4100,rearLoad:5900},setup=getSetup(0)
  const pushed=activeSoloNitro(road,p)
  const first=soloDriveShare(p,d,setup,pushed)
  assert(first>.15&&first<d.frontLoad/(d.frontLoad+d.rearLoad))
  assert(soloDriveShare(p,{...d,longitudinal:35},setup,pushed)<first)
  for(const override of [{steer:1},{slip:.25},{brake:.6},{handbrake:.4}]){
    assert.equal(soloDriveShare({...p,...override},d,setup,pushed),setup.driveFront)
  }
  assert.equal(activeSoloNitro(road,{...p,tank:.02}),.5)
  for(const override of [{airborne:true},{empty:true},{tank:0},{nitro:0}])assert.equal(activeSoloNitro(road,{...p,...override}),0)
  assert.equal(activeSoloNitro({...road,reverse:true},p),0)
})

test('a worn wet surface retains its grip circles under stronger launch and steering',()=>{
  const p=initVehicle({}),setup=getSetup(0),road={preset:'sport',grip:.53,free:true,citySport:true,streetClutch:true,nitroRule:soloNitroBoost}
  const control=initVehicle({})
  let peak=0
  for(let tick=0;tick<285;tick++){
    const cmd=tick<100?boost:tick<190?{...boost,steer:.35}:{brake:.7,steer:-.18}
    stepVehicle(p,dt,cmd,setup,road)
    stepVehicle(control,dt,cmd,setup,{...road,nitroRule:null})
    const d=p.dynamics
    assert(Number.isFinite(p.v)&&Number.isFinite(d.yawRate))
    assert(Math.hypot(d.frontFx,d.frontFy)<=d.frontLimit+1e-8)
    assert(Math.hypot(d.rearFx,d.rearFy)<=d.rearLimit+1e-8)
    peak=Math.max(peak,Math.abs(d.yawRate))
  }
  assert(peak<1.6)
  assert.equal(p.tank,control.tank)
  assert.equal(p.nitro,control.nitro)
})
