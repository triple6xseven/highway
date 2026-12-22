import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {configureDrive,chooseDrive,readArcadeBest} from '../src/physics/session.js'
import {airRuleset,axleRuleset,zxcRuleset,ruleset,scoreRulesetFor,stepSeconds as dt} from '../src/physics/version.js'
import {decodePass,verifyPass,tougeKey,startPass} from '../src/touge-run.js'
import {MountainMatch,packDrive} from '../src/tandem.js'
import {matchRules} from '../src/duel.js'
import {carAt} from '../src/city/record-identity.js'

// Captured on shipping main 2364360 (Air2) and 78172cd (ZXC2). Never generate
// these from the verifier under test; that would validate the same mistake twice.
const fixture=name=>gunzipSync(readFileSync(new URL('./fixtures/'+name+'.json.gz',import.meta.url))).toString()

test('a saved ZXC downhill ghost verifies on its real Air2 inputs without changing the board key',()=>{
  // Drift seed 668, pass 8 downhill, followRoad at 19 m/s every sixth tick
  // on the old stock tune: 15191 ticks, 0 contacts, 2400.056815321619 m.
  const text=fixture('zxc-air2-pass8'),tape=decodePass(text,1,8)
  assert(tape)
  assert.equal(tape.game.surface.version,airRuleset)
  assert.equal(tape.profile.variant,31)
  assert.equal(tape.ticks,15191)
  assert.equal(tape.expectedHits,0)
  assert.equal(verifyPass(text,1,8),true)
  assert.equal(tougeKey('attack',1,8),'highway.touge.4.3.1.1.1.2.1.2.pass8.layout2.attack.1')
  assert.equal(carAt(31),'ZXC mobile')
})

test('an Air2 checkpoint resumes the original ZXC dynamics and tuning, not newer Street defaults',()=>{
  // Arcade seed 23, ZXC, Pro + Drift tune. Original game saved at tick 36.
  const g=restoreCheckpoint(fixture('zxc-air2-arcade-save'))?.race
  assert(g)
  assert.equal(g.surface.version,airRuleset)
  assert.equal(g.handling,'pro')
  assert.equal(g.tune.preset,'drift')
  assert.equal(g.setup.torque,743)
  assert.equal(g.player.dynamics.wheelImpulse,0)
  for(let i=0;i<145;i++)g.step(dt,{throttle:.84,steer:i<40?.21:-.10})
  const p=g.player
  for(const [key,value] of Object.entries({s:3.928665763220675,x:-1.9550775955572754,
    v:5.432655524928156,slip:.035519738619845455,yaw:-.053739891054604284})){
    assert(Math.abs(p[key]-value)<1e-8,key+' diverged from shipping Air2')
  }
  const fresh=new Arcade(23,31)
  assert(configureDrive(fresh,'pro'))
  assert.notEqual(fresh.surface.version,g.surface.version)
  const saved={records:{[axleRuleset+'-pro-combined']:{arcadeBest:91,best:84,driftBest:91,mergedForecasts:true}}}
  for(const race of [fresh,g]){
    assert.equal(readArcadeBest(saved,race),91)
    assert.equal(scoreRulesetFor({surface:race.surface,course:{id:'touge',version:4}}),axleRuleset+'-touge4')
  }
})

test('Air2 still has modern Bingo; pre-Air2 replays alone select its original Skyfin setup',()=>{
  for(const [version,name] of [[axleRuleset,'Skyfin'],[airRuleset,'Bingo'],[zxcRuleset,'Bingo'],[ruleset,'Bingo']]){
    const g=new Drift(668,28)
    assert(configureDrive(g,'sport',null,{},version))
    assert.equal(g.setup.name,name)
    assert.equal('wheelImpulse' in g.player.dynamics,version!==axleRuleset)
  }
})

test('Downhill and Tandem reject the prior input protocol before consuming any old ZXC commands',()=>{
  for(const length of [-4,-3]){
    const g=new MountainMatch(34,matchRules({length,direction:1}),true,{variant:31},0,()=>true,()=>{})
    const packet={type:'tandem',version:g.version,id:34,from:0,ack:0,inputs:[packDrive({throttle:1})]}
    assert(g.version.includes(ruleset))
    for(const old of [airRuleset,zxcRuleset]){
      assert.equal(g.receive({...packet,version:packet.version.replace(ruleset,old)}),false)
    }
    assert.equal(g.received,0)
    assert.equal(g.receive(packet),true)
  }
})


test('the 2-second launch ZXC2 generation retains its own saved pass and Pro custom forces',()=>{
  const text=fixture('zxc-zxc2-pass8'),tape=decodePass(text,1,8)
  assert.equal(tape?.game.surface.version,zxcRuleset)
  assert.equal(tape.ticks,15076)
  assert.equal(tape.expectedHits,0)
  assert.equal(verifyPass(text,1,8),true)
  // Same inputs at 120 Hz, different car: a mistaken fallback will fail.
  assert.equal(verifyPass(text.replace(zxcRuleset,airRuleset),1,8),false)
  const save=fixture('zxc-zxc2-arcade-save'),g=restoreCheckpoint(save)?.race
  assert(g)
  assert.equal(g.surface.version,zxcRuleset)
  assert.equal(g.handling,'pro')
  assert.equal(g.tune.version,1)
  assert.deepEqual(g.tune,JSON.parse(save).physics.tune)
  for(let i=0;i<145;i++)g.step(dt,{throttle:.84,steer:i<40?.21:-.10})
  for(const [key,value] of Object.entries({s:10.361740591751923,x:-1.4403854065174067,
    v:14.401003321588567,slip:.0041909208244244565,yaw:-.014760934555339913})){
    assert(Math.abs(g.player[key]-value)<1e-8,key+' diverged from shipping ZXC2')
  }
  assert.equal(JSON.parse(checkpoint(g)).physics.version,zxcRuleset)
})

test('old checkpoints cannot acquire new tune-schema forces under an older ruleset',()=>{
  for(const name of ['zxc-air2-arcade-save','zxc-zxc2-arcade-save']){
    const save=JSON.parse(fixture(name))
    save.physics.tune={...save.physics.tune,version:2}
    assert.equal(restoreCheckpoint(JSON.stringify(save)),null)
  }
})

test('Sport to Pro changes mode in place without dropping the actual tune or resetting inertia',()=>{
  const g=new Arcade(23,31),tune=JSON.parse(fixture('zxc-zxc2-arcade-save')).physics.tune
  assert(configureDrive(g,'sport',tune))
  for(let i=0;i<180;i++)g.step(dt,{steer:.12,throttle:.86})
  const drive=g.player.dynamics,setup=g.setup,equipped=g.tune
  const pose=structuredClone(g.player)
  assert(chooseDrive(g,'pro',null,{},true))
  assert.equal(g.surface.version,ruleset)
  assert.equal(g.surface.preset,'pro')
  assert.equal(g.setup,setup)
  assert.equal(g.tune,equipped)
  assert.equal(g.player.dynamics,drive)
  assert.deepEqual(g.player,pose)
  assert.equal(g.mixed,true)
  assert(chooseDrive(g,'sport',null,{},true))
  assert.equal(g.surface.preset,'sport')
  assert.equal(g.setup,setup)
  assert.deepEqual(g.player,pose)
})

test('personal tune options cannot enter verified Attack, Drift Challenge or mountain peer physics',()=>{
  const tune={version:2,preset:'drift',parts:{engine:1},advanced:{gear4:-3,rearResponse:5}}
  // Exercise an actually equipped setup; an invalid preset falling back to
  // stock everywhere would otherwise also pass the competitive checks.
  const practice=new Drift(668,31)
  assert(startPass(practice,'practice',1,{tuning:tune}))
  assert.deepEqual(practice.tune,tune)
  const arcade=new Arcade(23,31)
  assert(configureDrive(arcade,'pro',tune))
  for(let i=0;i<60;i++)arcade.step(dt,{throttle:.67,steer:.12})
  const resumed=restoreCheckpoint(checkpoint(arcade))?.race
  assert(resumed)
  assert.equal(resumed.surface.version,ruleset)
  assert.deepEqual(resumed.tune,tune)
  assert.deepEqual(resumed.setup,arcade.setup)
  for(const event of ['attack','slide']){
    const g=new Drift(668,31)
    assert(startPass(g,event,1,{preset:'pro',tuning:tune,analog:{counterAssist:0}}))
    assert.equal(g.handling,'sport')
    assert.equal(g.surface.counterAssist,1)
    assert.equal(g.tune,null)
    assert(practice.setup.torque>g.setup.torque)
    assert(practice.setup.gears[3]<g.setup.gears[3])
  }
  const g=new Drift(668,31),match=new MountainMatch(34,matchRules({length:-4,direction:1}),true,{variant:31},0,()=>true,()=>{})
  match.setup(g)
  assert.equal(g.tune,null)
  assert.equal(match.peer.tune,null)
  assert.equal(match.verified.tune,null)
  assert(!chooseDrive(g,'pro',tune,{},true))
})
