import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs,entryGate,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {CityMatch,rendezvous} from '../src/city/session.js'
import {Exploration} from '../src/city/exploration.js'
import {cityPockets,pocketEntry} from '../src/city/pockets.js'
import {districtName,elevation} from '../src/city/atlas.js'
import {orbitGate} from '../src/city/orbit-gate.js'
import {soloNitroBoost} from '../src/physics/nitro.js'
import {stepSeconds} from '../src/physics/version.js'
import {SplitGame} from '../src/split-game.js'

const key='highway.city.explore1'
const input={throttle:.68}
function storage(initial=[]){
  const entries=new Map(initial),writes=[]
  return {getItem:k=>entries.get(k),setItem(k,v){entries.set(k,v);writes.push(k)},writes}
}
function attach(game,store=storage()){
  const book=new Exploration().load(store,[])
  return {book,session:game.exploration=book.follow(game),store}
}
function approach(game,gate,speed=29){
  const x=gate.x,z=gate.z-gate.dir*2.7
  assert.ok(game.travel(gate.id,0,{x,z,altitude:elevation(x,z),azimuth:gate.dir>0?Math.PI:0}))
  const p=game.player
  p.v=speed;p.mz=speed*gate.dir
  p.dynamics.longitudinal=p.dynamics.frontWheel=p.dynamics.rearWheel=speed
}
function driveToRidge(game,gate){
  approach(game,gate)
  let ticks=0
  while(game.player.climb<10&&ticks++<150)game.step(stepSeconds,input)
  assert.equal(game.player.ridge,gate.pose)
  assert(game.player.climb>=10&&game.player.climb<11)
  assert(game.player.v>20)
  assert.equal(game.hits,0)
  return ticks
}

test('A fast qualifying pass is recorded on the threshold tick with no render or HUD',()=>{
  const gate=climbs[10],game=new City(1,0,'sport')
  const {book,session,store}=attach(game,storage([[key,'Helios Plaza|canyon|ridge5']]))
  const ticks=driveToRidge(game,gate)
  assert(ticks<80)
  assert(book.passes.has(gate.id))
  assert(store.getItem(key).split('|').includes(gate.id))
  // The next view might see only the following street, not the threshold.
  game.travel('glass')
  game.step(stepSeconds)
  assert.deepEqual(session.take(),{gate,count:3})
  assert.equal(session.take(),undefined)
  driveToRidge(game,gate)
  assert.equal(session.take(),undefined)
  assert.deepEqual([...new Exploration().load(store,[]).passes],['canyon','ridge5',gate.id])
})

test('A real City friend arrival on a ridge never counts as its physical entrance',()=>{
  const gate=climbs[10],match=new CityMatch(7,{},false,{},0,{send(){}},new Map(),true)
  const game=new City(7,0,'sport',null,{},match)
  const {book,session}=attach(game)
  const target=rendezvous(ridgePoint(gate,122,1))
  assert(target?.ridge===gate.pose&&target.climb>10)
  assert(match.arrive(game,target))
  for(let i=0;i<60;i++)game.step(stepSeconds,input)
  assert.equal(game.player.ridge,gate.pose)
  assert(!book.passes.has(gate.id))
  assert.equal(session.take(),undefined)
  driveToRidge(game,gate)
  assert.deepEqual(session.take(),{gate,count:1})
})

test('A rolled-through physical summit portal can publish from the completed tick',()=>{
  const gate=climbs[10],game=new City(1)
  const {book,session}=attach(game)
  game.travel(gate.id,0,ridgePoint(gate,entryGate.d-.05,entryGate.side))
  game.player.mz=31*gate.dir
  assert.equal(session.take(),undefined)
  game.step(stepSeconds)
  assert(game.portalStart&&game.player.climb>crest)
  assert(book.passes.has(gate.id))
  assert.deepEqual(session.take(),{gate,count:1})
})

test('District and scenic pocket save on the simulation tick, not on camera or UI changes',()=>{
  const game=new City(1),pocket=cityPockets[2]
  const {book,session,store}=attach(game)
  const site=pocketEntry(pocket)
  assert(game.travel(pocket.anchor,0,site))
  assert.equal(store.getItem(key),undefined)
  game.step(stepSeconds)
  const place=districtName(site.x,site.z)
  assert(book.places.has(place)&&book.places.has(pocket.title))
  assert.deepEqual(store.getItem(key).split('|'),[place,pocket.title])
  for(let i=0;i<30;i++)game.step(stepSeconds)
  assert.deepEqual(store.writes,[key])
  assert.equal(session.take(),undefined)
})

test('Split seats, replay, parked remote driver and Nitro Practice cannot change exploration',()=>{
  const store=storage(),book=new Exploration().load(store,[])
  const gate=climbs[10]
  const practice=new City(1,0,'sport',null,{},null,null,soloNitroBoost)
  assert.equal(book.follow(practice),null)
  driveToRidge(practice,gate)
  const replay=new City(1);replay.cinematic=true
  assert.equal(book.follow(replay),null)
  const split=new SplitGame('city',0,[{variant:0,nick:'One'},{variant:0,nick:'Two'}],{},12)
  for(const game of split.games){
    assert.equal(game.exploration,undefined)
    assert.equal(book.follow(game),null)
    approach(game,gate)
  }
  for(let i=0;i<95;i++)split.advance(stepSeconds,[input,input],100*i)
  assert(split.games.some(g=>g.player.ridge===gate.pose))
  const host=new City(9);host.match={localAway:true}
  host.exploration=book.follow(host)
  driveToRidge(host,gate)
  assert(!book.passes.has(gate.id))
  assert.equal(host.exploration.take(),undefined)
  assert.deepEqual(store.writes,[])
  host.match.localAway=false
  host.localRiders=[{}] // The primary profile can still drive with a companion.
  host.step(stepSeconds)
  assert.deepEqual(host.exploration.take(),{gate,count:1})
})

test('A sequential stale tab merges saved pass and separate Orbit keys without a second receipt',()=>{
  const store=storage(),first=new City(1),stale=new City(2)
  const a=attach(first,store),b=attach(stale,store)
  const gate=climbs[10]
  driveToRidge(first,gate)
  driveToRidge(stale,gate)
  assert.deepEqual(a.session.take(),{gate,count:1})
  assert(b.book.passes.has(gate.id))
  assert.equal(b.session.take(),undefined)
  for(const game of [first,stale]){
    game.travel('orbital',0,{x:orbitGate.x,z:orbitGate.z+4,azimuth:0})
    for(let i=0;i<80;i++)game.step(stepSeconds,input)
  }
  assert.deepEqual(a.session.take(),{gate:orbitGate,count:2})
  assert.equal(b.session.take(),undefined)
  assert(b.book.passes.has(orbitGate.id))
  assert.equal(store.getItem('highway.city.orbit1'),'1')
  assert(!store.getItem(key).includes(orbitGate.id))
  assert.equal(store.writes.filter(k=>k==='highway.city.orbit1').length,1)
})
