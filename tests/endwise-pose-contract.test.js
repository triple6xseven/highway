import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {Arcade} from '../src/arcade.js'
import {snapshot,readPose,cityProtocol} from '../src/city/session.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {Duel,pose} from '../src/duel.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {ReplayTape} from '../src/replay/tape.js'
import {configureDrive} from '../src/physics/session.js'
import {resetRoadCar} from '../src/ride-contact.js'
import {storePose} from '../src/world-ghost.js'

test('City accepts each independent tumble axis and exact old ordinary/ridge poses, never a prototype extension',()=>{
  const g=new City(1),p=g.player
  assert.equal(cityProtocol,'cg4-a38')
  for(const onRidge of [false,true]){
    if(onRidge)assert(g.travel(climbs[1].id,0,ridgePoint(climbs[1],crest-80)))
    const ordinary=snapshot(p)
    for(const [roll,pitch] of [[0,0],[Math.PI,0],[0,-Math.PI],[3.1,-3.11]]){
      const car={...p,tumbleRoll:roll,tumblePitch:pitch,adrenaline:true},wire=snapshot(car),decoded=readPose(wire)
      assert.equal(wire.length,ordinary.length+Number(!!roll)+Number(!!pitch))
      assert.equal(wire[0],1+(roll?2:0)+(pitch?4:0))
      assert.deepEqual(wire.slice(1,ordinary.length),ordinary.slice(1))
      assert.equal(decoded.tumbleRoll,roll);assert.equal(decoded.tumblePitch,pitch)
      assert.equal(decoded.ridge,p.ridge);assert.equal(decoded.climb,p.ridge?Math.round(p.climb*1000)/1000:0)
      if(pitch)for(const bad of [3143,-3143,.1,null,String(pitch)])assert.equal(readPose([...wire.slice(0,-1),bad]),null)
    }
  }
  const q={...p,ridge:0,prototype:1,bank:.3,tumblePitch:.7}
  assert.equal(snapshot(q)[0]&4,0)
  const bad=snapshot(q);bad[0]|=4;bad.push(500);assert.equal(readPose(bad),null)
})

test('shortest-arc endwise pitch survives live road display, local film and rewind alongside velocity',()=>{
  const m=new Duel(2,{length:-2},true,{variant:2},0,()=>true,()=>{}),g=new Arcade(21,3)
  assert(configureDrive(g,'sport'));const p=g.player
  m.remote.tumblePitch=3.10
  m.receive({id:2,type:'state',time:1,alive:true,car:pose({...p,tumblePitch:-3.11},true)})
  m.animateRemote(g,1/60,m.lastReceived)
  assert(Math.abs(m.remote.tumblePitch)>3.10)
  const film=new ReplayTape(),history=new DriveRewind()
  p.tumblePitch=3.12;p.tumbleRoll=0;p.dynamics.endRate=4.2
  for(let i=0;i<6;i++)film.tick(g,{})
  history.record(g)
  p.tumblePitch=-3.12;p.dynamics.endRate=6.2
  for(let i=0;i<6;i++)film.tick(g,{})
  for(let i=0;i<4;i++)history.record(g)
  assert(Math.abs(film.read(.025).player.tumblePitch)>3.13)
  assert(history.begin(g));history.step(g,1/129)
  assert(Math.abs(p.tumblePitch)>3.13)
  assert(Math.abs(p.dynamics.endRate-5.2)<.01)
  assert.equal(history.data.byteLength,91504)
  resetRoadCar(g);assert.equal(p.tumblePitch,0);assert.equal(p.dynamics.endRate,0)
})

test('held flags on a film and road ids across a rewind keep their own slots',()=>{
  const game=new City(2),p=game.player,film=new ReplayTape(),rewind=new DriveRewind()
  const sampled=[]
  for(let bits=0;bits<8;bits++){
    sampled.push(film.size) // dead frames are sampled every tick
    Object.assign(p,{airborne:!!(bits&1),reverse:!!(bits&2),alive:!!(bits&4),tumblePitch:.2*bits})
    for(let i=0;i<6;i++)film.tick(game,{})
  }
  for(let bits=0;bits<8;bits++){
    const car=film.read((sampled[bits]+.1)*.05).player
    assert.deepEqual([car.airborne,car.reverse,car.alive],[!!(bits&1),!!(bits&2),!!(bits&4)])
  }
  game.retrace=undefined // isolate the history seam instead of projecting onto synthetic roads
  Object.assign(p,{x:10,ridge:3,gear:2,alive:true,tumblePitch:-3.13})
  rewind.record(game)
  Object.assign(p,{x:80,ridge:8,gear:6,tumblePitch:2.8})
  for(let i=0;i<4;i++)rewind.record(game)
  assert(rewind.begin(game));rewind.step(game,1/129)
  assert.deepEqual([p.x,p.ridge,p.gear],[80,8,6])
  rewind.step(game,.15)
  assert.deepEqual([p.x,p.ridge,p.gear],[10,3,2])
})

test('unextended HWG1 bytes remain identical for endwise rotations',()=>{
  const p={roll:.10,bank:0,v:42,steer:0,nitro:0,brake:0,tumbleRoll:.1}
  const frame=v=>{const a=new Uint8Array(16);storePose(new DataView(a.buffer),0,1.3,1,.4,.1,.3,v);return a}
  assert.deepEqual(frame({...p,tumblePitch:3}),frame(p))
})
