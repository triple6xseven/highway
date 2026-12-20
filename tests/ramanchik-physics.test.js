import test from 'node:test'
import assert from 'node:assert/strict'
import {ramanchikId} from '../src/collection.js'
import {City} from '../src/city/drive.js'
import {measureCar} from '../src/physics/bench.js'
import {getSetup,profiles,selectPreset} from '../src/physics/profiles.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const gas={throttle:1},brake={brake:1}
const between=(n,min,max)=>n>=min&&n<=max
function taxi(preset='sport'){
  const game=new City(8274,ramanchikId,preset)
  assert.equal(game.setup,profiles[ramanchikId])
  assert(game.travel('drift',0,{x:-480,z:220,azimuth:0}))
  return game
}
function reach(game,velocity){
  const p=game.player
  let tick=0
  for(;tick<1200&&p.v<velocity;tick++){
    game.step(dt,gas)
    assert(!p.airborne)
  }
  assert(p.v>=velocity)
  return tick*dt
}
function noContact(game){
  assert.equal(game.hits,0)
  assert.equal(game.player.ridge,0)
  assert.equal(game.player.prototype,0)
}

test('RAMANCHIK appends a separately tuned naturally aspirated fleet sedan',()=>{
  assert.equal(ramanchikId,32)
  assert.equal(profiles[31].name,'ZXC mobile')
  const stock=getSetup(ramanchikId)
  assert.equal(stock.name,'RAMANCHIK')
  assert.equal(stock.drive,'RWD')
  assert.equal(stock.driveFront,0)
  assert.equal(stock.turbo,0)
  assert.equal(stock.hp,244)
  assert.equal(stock.mass,1640)
  assert.equal(stock.torque,327)
  assert.equal(stock.gears.length,6)
  assert(Object.isFrozen(stock.curve)&&stock.curve.every(Object.isFrozen))
  const touring=getSetup(ramanchikId,selectPreset(null,'highway'))
  assert(touring.finalDrive<stock.finalDrive)
  assert.equal(getSetup(ramanchikId),stock)
  assert(!profiles.slice(0,ramanchikId).some(p=>p.name===stock.name))
})

test('the production Street bench gives the taxi useful but non-supercar pace',()=>{
  const measured=measureCar(ramanchikId)
  assert.equal(measured.name,'RAMANCHIK')
  assert(between(measured.secondsTo100,6.8,8.2))
  assert(between(measured.peakKmh,225,247))
  assert(between(measured.stopMetres,38,43))
  assert(measured.secondsTo100>measureCar(21).secondsTo100+2)
})

test('the same taxi drives three City setups and stops straight with no contact',()=>{
  for(const [preset,lo,hi] of [['sport',5.4,6.3],['pro',6.3,7.3],['downhill',6.9,7.9]]){
    const game=taxi(preset),p=game.player
    assert.equal(game.handling,preset)
    assert(between(reach(game,100/3.6),lo,hi))
    const z=p.z
    let ticks=0
    for(;ticks<600&&p.v>.28;ticks++){
      game.step(dt,brake)
      assert(!p.airborne)
    }
    assert(p.v<=.28)
    assert(between(z-p.z,38,43))
    assert.equal(p.x,-480)
    assert.equal(p.azimuth,0)
    noContact(game)
  }
})

test('the taxi settles a gentle mirrored City steering correction',()=>{
  const trail=sign=>{
    const game=taxi(),p=game.player
    reach(game,42/3.6)
    let slip=0
    for(const [ticks,cmd] of [[30,{throttle:.4,steer:.42*sign}],[20,{throttle:.22,steer:-.32*sign}],[100,{brake:.32}]]){
      for(let tick=0;tick<ticks;tick++){
        game.step(dt,cmd)
        slip=Math.max(slip,Math.abs(p.slip))
        assert(!p.airborne)
      }
    }
    noContact(game)
    assert(slip<.035)
    assert(between((p.x+480)*sign,.5,1.3))
    assert(Math.abs(p.azimuth)<.08)
    return {x:p.x,z:p.z,v:p.v}
  }
  const left=trail(-1),right=trail(1)
  assert.equal(left.x+right.x,-960)
  assert.equal(left.z,right.z)
  assert.equal(left.v,right.v)
})
