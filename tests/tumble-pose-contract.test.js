import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {City} from '../src/city/drive.js'
import {Duel,pose} from '../src/duel.js'
import {startPass} from '../src/touge-run.js'
import {Drift} from '../src/drift.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {configureDrive} from '../src/physics/session.js'
import {tuneRuleset,ruleset} from '../src/physics/version.js'
import {snapshot,readPose} from '../src/city/session.js'
import {ReplayTape} from '../src/replay/tape.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {resetRoadCar} from '../src/ride-contact.js'
import {storePose} from '../src/world-ghost.js'

test('full turns belong only to Drive3 checkpoints, are bounded, and recover clears them',()=>{
  for(const version of [ruleset,tuneRuleset]){
    const g=new Arcade(17,7);assert(configureDrive(g,'pro',null,{},version))
    assert.equal('tumbleRoll' in g.player,version===ruleset)
    if(version===ruleset){
      g.player.tumbleRoll=3.12
      const copy=restoreCheckpoint(checkpoint(g)).race
      assert.equal(copy.player.tumbleRoll,3.12)
      resetRoadCar(copy);assert.equal(copy.player.tumbleRoll,0)
    }
    const save=JSON.parse(checkpoint(g));save.state.player.tumbleRoll=version===ruleset?Math.PI+.001:.7
    assert.equal(restoreCheckpoint(JSON.stringify(save)),null)
  }
})

test('City omits steady-state overhead; a one-word extension carries wrapped roll, never on a prototype',()=>{
  const g=new City(1),p=g.player,flat=snapshot(p)
  assert.equal(flat[0],0);assert.equal(readPose(flat).tumbleRoll,0)
  p.tumbleRoll=Math.PI
  const body=snapshot(p)
  assert.equal(body.length,flat.length+1);assert.equal(body[0],2);assert.equal(body.at(-1),3142)
  assert.equal(readPose(body).tumbleRoll,Math.PI)
  for(const word of [3143,NaN,2.5,'18'])assert.equal(readPose([...body.slice(0,-1),word]),null)
  assert.equal(readPose(body.slice(0,-1)),null)
  const flag=body.slice();flag[0]=8;assert.equal(readPose(flag),null)
  const proto={...p,prototype:1,bank:.9}
  assert.equal(snapshot(proto)[0],0)
  assert.equal(readPose(snapshot(proto)).bank,.9)
  const tagged=snapshot(proto);tagged[0]=2;tagged.push(1000)
  assert.equal(readPose(tagged),null)
})

test('road online, replay film and rewind interpolate across the roof instead of snapping upright',()=>{
  const m=new Duel(2,{length:-2},true,{variant:2},0,()=>true,()=>{})
  const g=new Arcade(12,2);assert(configureDrive(g,'pro'))
  const update=value=>m.receive({id:2,type:'state',time:1,alive:true,car:pose({...g.player,tumbleRoll:value},true)})
  m.remote.tumbleRoll=3.11;update(-3.11);m.animateRemote(g,1/60,m.lastReceived)
  assert(Math.abs(m.remote.tumbleRoll)>3.10)
  const run=new Drift(8,2);assert(startPass(run,'practice',1))
  const p=run.player,film=new ReplayTape(),rewind=new DriveRewind()
  function frame(tumble){p.tumbleRoll=tumble;for(let i=0;i<6;i++)film.tick(run,{})}
  frame(3.12);frame(-3.12)
  assert(Math.abs(film.read(.025).player.tumbleRoll)>3.13)
  p.tumbleRoll=3.12;rewind.record(run)
  p.tumbleRoll=-3.12;for(let i=0;i<4;i++)rewind.record(run)
  assert(rewind.begin(run));rewind.step(run,1/129)
  assert(Math.abs(p.tumbleRoll)>3.13)
})

test('world ghosts retain HWG1 tilt units rather than wrapping at the signed byte boundary',()=>{
  const v=new DataView(new ArrayBuffer(16)),p={roll:.15,bank:0,v:42,steer:0,nitro:0,brake:0}
  const angle=value=>{p.tumbleRoll=value;storePose(v,0,3,4,0,0,0,p);return v.getInt8(13)}
  assert.equal(angle(0),14);assert.equal(angle(.25),38)
  assert.equal(angle(3.1),127);assert.equal(angle(-3.1),-127)
})

test('all four reverse/airborne combinations retain their sampled film state alongside full roll',()=>{
  const game=new City(1),film=new ReplayTape()
  const snapshots=[[false,false],[false,true],[true,false],[true,true]]
  for(const [reverse,airborne] of snapshots){
    Object.assign(game.player,{reverse,airborne,tumbleRoll:airborne?-2.8:.35})
    for(let i=0;i<6;i++)film.tick(game,{})
  }
  for(const [i,pair] of snapshots.entries()){
    const car=film.read(i*.05).player
    assert.deepEqual([car.reverse,car.airborne],pair)
    assert(Math.abs(car.tumbleRoll-(pair[1]?-2.8:.35))<1e-5)
  }
})

test('full roll in the 10-second rewind ring preserves its previous footprint and absent fields',()=>{
  const game=new Arcade(21,3);assert(configureDrive(game,'sport'))
  const history=new DriveRewind(),p=game.player
  assert(!('reverse' in p))
  for(let i=0;i<5;i++){p.airborne=true;p.tumbleRoll=-3.1;history.record(game)}
  assert.equal(history.data.byteLength,91504)
  p.airborne=false
  assert(history.begin(game));history.step(game,1/120)
  assert(p.airborne)
  assert(!('reverse' in p))
  assert(Math.abs(p.tumbleRoll+3.1)<1e-6)
})

test('reconfiguring an existing modern City for a Tune2 comparison removes the extra chassis state',()=>{
  const g=new City(1,28,'pro')
  g.player.tumbleRoll=2.3
  assert(configureDrive(g,'pro',null,{},tuneRuleset))
  assert.equal(g.surface.version,tuneRuleset)
  assert(!('tumbleRoll' in g.player))
})
