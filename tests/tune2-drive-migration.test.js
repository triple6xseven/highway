import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Arcade} from '../src/arcade.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {configureDrive} from '../src/physics/session.js'
import {axleRuleset,ruleset,tuneRuleset,scoreRulesetFor,stepSeconds as dt} from '../src/physics/version.js'
import {decodePass,tougeKey,verifyPass} from '../src/touge-run.js'
import {MountainMatch,packDrive} from '../src/tandem.js'
import {matchRules} from '../src/duel.js'

// Captured from the public 72fc616 before any Drive3 changes. Neither tests
// nor production regenerate the reference data with the code being checked.
const fixture=name=>gunzipSync(readFileSync(new URL('./fixtures/'+name+'.json.gz',import.meta.url))).toString()
const save=fixture('zxc-tune2-arcade-save'),original=JSON.parse(save)
const tune=original.physics.tune
const warm={steer:.22,throttle:.91}
const inputs=i=>({steer:i<100?.41:-.63,throttle:i<180?.91:1,brake:i>=100&&i<180?.83:0,handbrake:i<60||i>245?.8:0})
const pose=({s,x,v,vx,yaw,slip,dynamics:{yawRate,flightRate}})=>[s,x,v,vx,yaw,slip,yawRate,flightRate]

test('all 33 shipped Tune2 cars retain their recorded Sport and Pro trajectories with installed parts',()=>{
  const golden=JSON.parse(fixture('fleet-tune2-trajectory'))
  assert.equal(golden.length,66)
  for(let id=0;id<33;id++)for(const [j,preset] of ['sport','pro'].entries()){
    const g=new Arcade(23,id)
    assert(configureDrive(g,preset,tune,{},tuneRuleset))
    for(let i=0;i<60;i++)g.step(dt,warm)
    for(let i=0;i<360;i++)g.step(dt,inputs(i))
    assert.deepEqual(pose(g.player),golden[id*2+j],id+' '+preset)
  }
})

test('Continue keeps the published Tune2 ZXC Pro checkpoint, installed parts, dials and solver',()=>{
  const g=restoreCheckpoint(save)?.race
  assert(g)
  assert.equal(g.surface.version,tuneRuleset)
  assert.notEqual(g.surface.version,ruleset)
  assert.deepEqual(g.tune,tune)
  assert.deepEqual(tune,{version:2,preset:'drift',parts:{engine:1},advanced:{gear4:-3,rearResponse:5}})
  for(let i=0;i<360;i++)g.step(dt,inputs(i))
  assert.deepEqual(pose(g.player),JSON.parse(fixture('fleet-tune2-trajectory'))[31*2+1])
  assert.deepEqual(JSON.parse(checkpoint(g)).physics,original.physics)
  const f=new Arcade(23,31)
  assert(configureDrive(f,'pro',tune))
  assert.equal(scoreRulesetFor(f),axleRuleset)
  assert.equal(scoreRulesetFor(g),scoreRulesetFor(f))
})

test('published Tune2 Seraph: its 15,250 original attack inputs still finish on the same board',()=>{
  const text=fixture('seraph-tune2-pass8'), replay=decodePass(text,1,8)
  assert.equal(replay?.game.surface.version,tuneRuleset)
  assert.equal(replay.profile.variant,16)
  assert.equal(replay.ticks,15250)
  assert.equal(replay.expectedHits,0)
  assert(verifyPass(text,1,8))
  assert.equal(tougeKey('attack',1,8),'highway.touge.4.3.1.1.1.2.1.2.pass8.layout2.attack.1')
})

test('published Tune2 peers cannot feed their controls into a new Downhill or Tandem race',()=>{
  for(const length of [-4,-3])for(const physics of ['sport','pro']){
    const m=new MountainMatch(34,matchRules({length,direction:1,physics}),true,{variant:31},0,()=>true,()=>{})
    const packet={type:'tandem',version:m.version,id:34,from:0,ack:0,inputs:[packDrive({throttle:1})]}
    assert(m.version.includes(ruleset))
    assert.equal(m.receive({...packet,version:m.version.replace(ruleset,tuneRuleset)}),false)
    assert.equal(m.received,0)
    assert.equal(m.receive(packet),true)
  }
})

test('an unpublished personal preset cannot be retrofitted into published Tune2 data',()=>{
  for(const variant of [0,31]){
    const snapshot=structuredClone(original)
    snapshot.state.player.variant=variant
    snapshot.physics.tune={version:2,preset:'zxc-raw'}
    assert.equal(restoreCheckpoint(JSON.stringify(snapshot)),null)
  }
})

test('the published Tune2 one-sided ramp launch keeps its original air and landing trajectory',()=>{
  const g=new Arcade(23,28);assert(configureDrive(g,'pro',tune,{},tuneRuleset))
  const p=g.player,r=g.ramps[0]
  Object.assign(p,{s:r.s-r.length-2,x:r.x+1.55,v:48})
  let takeoff=-1,landing=-1
  const samples=[]
  for(let i=0;i<220;i++){
    g.step(dt,{throttle:.78,steer:i<60?.05:-.16})
    if(p.airborne&&takeoff<0)takeoff=i
    if(!p.airborne&&takeoff>=0&&landing<0)landing=i
    if(i===66||i===219)samples.push([p.s,p.x,p.v,p.roll,p.airPitch,p.airY,p.dynamics.bankRate])
  }
  assert.deepEqual([takeoff,landing,p.landings],[27,152,1])
  assert.equal('tumbleRoll' in p,false)
  assert.deepEqual(samples,[
    [130.93596341032844,-.1719854487407408,48.18564178733851,.03472096718503056,.131913751673089,2.373431175460853,.0679134057405808],
    [177.08450956442545,-4.696254432610074,28.3328433474754,-.04492642408397026,.000005061794628910859,0,.046288201762818906]
  ])
})
