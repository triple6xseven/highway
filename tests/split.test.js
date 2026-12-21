import test from 'node:test'
import assert from 'node:assert/strict'
import {CoDrive} from '../src/co-drive.js'
import {SplitGame,createGame,restartLocalPass} from '../src/split-game.js'
import {assignPads,splitOptions,splitKeys,selectDevice} from '../src/split-input.js'
import {createKeymap} from '../src/keyboard.js'
import {selectPass} from '../src/touge-track.js'

const drivers=[{variant:0,nick:'One'},{variant:1,nick:'Two'}]
const saved={handling:'sport',weather:'clear',analog:{}}
const gas={steer:0,brake:0,throttle:1,nitro:false,handbrake:0,boost:true}
const idle={...gas,throttle:0,boost:false}
test('local bindings cannot steer both cars with one key or one controller',()=>{
  const keys=createKeymap(null,splitKeys)
  keys.swap('KeyA','ArrowLeft')
  assert.equal(keys.code('KeyA'),'ArrowLeft')
  assert.equal(keys.code('ArrowLeft'),'KeyA')
  const pad=index=>({index,connected:true,mapping:'standard'})
  const assigned=[null,null],auto=splitOptions({split:{pads:[0,0]}}).pads
  assignPads([pad(0),pad(1)],auto,assigned)
  assert.deepEqual(assigned.map(d=>d.index),[0,1])
  assignPads([null,pad(1)],['auto','auto'],assigned)
  assert.equal(assigned[0],null)
  assert.equal(assigned[1].index,1)
  assignPads([pad(0)],[-1,0],assigned)
  assert.deepEqual(assigned,[null,pad(0)])
  const mix=splitOptions({split:{pads:[-1,0]}})
  selectDevice(mix,0,0)
  assert.deepEqual(mix.pads,[0,-1])
  selectDevice(mix,1,1)
  assert.deepEqual(mix.pads,[0,1])
})
test('both local seats share 120 Hz, separate throttle, recover in place and resolve a same-tick finish',()=>{
  const run=new SplitGame('downhill',2,drivers,saved,123)
  const [a,b]=run.games
  for(let n=0;n<60;n++)run.advance(1/60,[gas,idle],n*1000/60)
  assert.equal(run.ticks,120)
  assert.equal(a.time,b.time)
  assert.ok(a.player.s>b.player.s)
  const metres=a.player.s
  run.recover(0)
  assert.equal(a.player.s,metres)
  b.player.tank=0
  b.localPass.score=45
  assert.ok(restartLocalPass(b,1.9,1000))
  assert.equal(b.player.s,0)
  assert.equal(b.player.tank,1)
  assert.equal(b.localPass.score,0)
  assert.equal(a.player.s,metres)
  assert.equal(run.ticks,120)
  assert.equal(run.advance(1,[gas,gas],1500),false)
  for(const [g,gap] of [[a,.13],[b,.04]]){
    g.player.s=g.course.length-gap
    g.player.v=25
  }
  run.advance(1/120,[gas,gas],1600)
  assert.equal(run.winner,1)
  assert.ok(run.finished[0]>run.finished[1])
  selectPass(0)
})
test('split city uses a shared street, live contact and a safe regroup',()=>{
  const run=new SplitGame('city',0,drivers,saved,97)
  const [a,b]=run.games
  assert.equal(a.streets.active,b.streets.active)
  assert.equal(a.trafficFlow.hiddenUntil,b.trafficFlow.hiddenUntil)
  assert.equal(a.match.remote,b.player)
  assert.equal(b.match.remote,a.player)
  assert.ok(run.join(1))
  assert.ok(Math.hypot(a.player.x-b.player.x,a.player.z-b.player.z)>4)
  Object.assign(b.player,{x:a.player.x,z:a.player.z-4,mx:0,mz:0})
  Object.assign(a.player,{v:20,mz:-20})
  run.advance(1/120,[gas,idle],run.now+2000)
  assert.ok(a.player.v<20)
  assert.ok(b.player.v>0)
})

test('a second city driver uses the active world and detaches without entering the save',()=>{
  const primary=createGame('city',54,0,saved,0)
  const pair=new CoDrive(primary,'city',drivers,saved)
  const b=primary.companion
  assert.equal(primary.localRiders[0].remote,b.player)
  assert.equal(primary.streets.active,b.streets.active)
  assert.equal(primary.weather,b.weather)
  for(let n=0;n<45;n++){primary.step(1/120,idle);pair.step(gas,n*1000/120)}
  assert.ok(b.player.v>primary.player.v)
  assert.equal(Object.keys(primary).includes('localRiders'),false)
  pair.disconnect()
  assert.equal(primary.companion,undefined)
  assert.equal(primary.localRiders,undefined)
})

test('a late companion times the primary’s physical road, not the current menu selection',()=>{
  const primary=createGame('downhill',54,0,saved,0,-1,14)
  selectPass(0)
  const pair=new CoDrive(primary,'downhill',drivers,saved)
  try{
    assert.equal(primary.course.index,14)
    assert.equal(primary.companion.course.index,14)
    assert.equal(primary.companion.localPass.index,14)
    assert.equal(primary.companion.localPass.direction,-1)
  }finally{pair.disconnect()}
})
