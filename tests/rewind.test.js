import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {City} from '../src/city/drive.js'
import {StreetDuel} from '../src/city/sprint.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {startPass} from '../src/touge-run.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const coast=Object.freeze({})
const brake=Object.freeze({brake:1})

function practice(){
  const game=new Drift(668,0)
  assert(startPass(game,'practice',1))
  game.player.s=30
  game.curvature=game.course.curvature(game.player.s)
  return game
}

function run(game,ticks,command,history){
  for(let i=0;i<ticks;i++){
    game.step(dt,command)
    history?.record(game)
  }
}

function rewindToFirst(game,history){
  assert(history.begin(game))
  for(let frame=0;frame<120;frame++)history.step(game,1/60)
  history.end(game)
}

test('rewinding a reversing mountain practice car to a parked frame clears the reverse state',()=>{
  const game=practice(),history=new DriveRewind(),p=game.player
  run(game,60,coast,history)
  const parked=p.s
  run(game,240,brake,history)
  assert(p.reverseSpeed>0)
  rewindToFirst(game,history)
  assert.equal(p.s,parked)
  assert.equal(p.reverseSpeed,0)
  assert.equal(p.reverseHold,0)
  game.step(dt,coast)
  assert.equal(p.s,parked)
  game.step(dt,brake)
  assert.equal(p.reverseSpeed,0)
  assert.equal(p.reverseHold,dt)
})

test('rewinding to an active reverse frame restores speed and the engaged brake hold',()=>{
  const game=practice(),history=new DriveRewind(),p=game.player
  run(game,100,brake)
  const [station,speed,hold]=[p.s,p.reverseSpeed,p.reverseHold].map(Math.fround)
  assert(speed>0&&speed<5&&hold>.38)
  history.record(game)
  run(game,120,coast,history)
  assert.equal(p.reverseSpeed,0)
  rewindToFirst(game,history)
  assert.equal(p.s,station)
  assert.equal(p.reverseSpeed,speed)
  assert.equal(p.reverseHold,hold)
  game.step(dt,brake)
  assert(p.s<station&&p.reverseSpeed>speed)
})

test('after Last Light ends, rewind records the new free ride without another map jump',()=>{
  const game=new City(1),history=new DriveRewind()
  run(game,40,coast,history)
  assert.ok(history.size>1)
  assert.ok(game.arena.enter(game,true,false))
  run(game,60,{throttle:1},history)
  assert.equal(history.size,0)
  assert.equal(history.begin(game),false)

  const warp=game.warps
  game.arena.leave(game)
  run(game,1,{throttle:1},history)
  const firstFreeS=Math.fround(game.player.s)
  assert.equal(history.begin(game),false)
  run(game,600,{throttle:1},history)
  assert.equal(game.warps,warp)
  assert.ok(game.player.s>firstFreeS+1)
  rewindToFirst(game,history)
  assert.equal(game.player.s,firstFreeS)
})

test('a rolling City duel cuts rewind history without cutting casual invites or changing the room',()=>{
  const match={city:true,host:false,seat:1,protocol:'test',id:3,drivers:[]}
  const game=new City(3,0,'sport',null,{},match),history=new DriveRewind()
  const battle=match.battle=new StreetDuel(match)
  const message={...battle.packet('state'),key:3,a:0,b:1,x:0,z:0,until:8}
  const receive=(phase,rev)=>battle.receive(game,{...message,phase,rev},{remoteSeat:0},80)
  run(game,40,coast,history)
  receive('invite',1)
  run(game,8,coast,history)
  assert.ok(battle.incoming&&history.size>2)
  receive('run',2)
  assert.ok(battle.running)
  assert.equal(history.begin(game),false)
  run(game,60,{throttle:1},history)
  assert.equal(history.size,0)
  receive('void',3)
  run(game,1,{throttle:1},history)
  const firstFreeS=Math.fround(game.player.s)
  assert.equal(history.begin(game),false)
  run(game,120,{throttle:1},history)
  rewindToFirst(game,history)
  assert.equal(game.player.s,firstFreeS)
})

test('releasing a real rewind keeps the local car visible through grace and expiry without Recover',async()=>{
  const {damageFlicker}=await import('../src/visual-grace.js')
  const {Arcade}=await import('../src/arcade.js')
  for(const game of [practice(),new Drift(77),new Arcade(77,0),new City(77)]){
    const p=game.player,h=new DriveRewind()
    run(game,44,coast,h);assert(h.begin(game));h.step(game,.05)
    assert.equal(damageFlicker(p,false),false)
    h.end(game)
    const warp=game.warps
    assert.equal(p.invulnerable,1.1)
    for(let i=0;i<151;i++){
      assert.equal(damageFlicker(p,false),false)
      game.step(dt,coast)
    }
    assert.equal(p.invulnerable,0);assert.equal(game.warps,warp)
  }
})
test('recovery grace still protects a car and real damage retains its original flash pattern',async()=>{
  const {damageFlicker}=await import('../src/visual-grace.js')
  const {resetRoadCar}=await import('../src/ride-contact.js')
  const game=practice(),p=game.player
  resetRoadCar(game);assert.equal(p.invulnerable,1.5)
  for(let i=0;i<190;i++){assert.equal(damageFlicker(p,false),false);game.step(dt,coast)}
  assert.equal(p.invulnerable,0)
  p.impact=.8;p.invulnerable=1.1
  assert.equal(damageFlicker(p,false),true)
  assert.equal(damageFlicker(p,true),false)
  p.invulnerable=1;assert.equal(damageFlicker(p,false),false)
})
