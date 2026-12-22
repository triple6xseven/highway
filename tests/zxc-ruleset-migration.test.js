import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {restoreCheckpoint} from '../src/checkpoint.js'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {configureDrive,readArcadeBest} from '../src/physics/session.js'
import {airRuleset,axleRuleset,ruleset,scoreRulesetFor,stepSeconds as dt} from '../src/physics/version.js'
import {decodePass,verifyPass,tougeKey} from '../src/touge-run.js'
import {MountainMatch,packDrive} from '../src/tandem.js'
import {matchRules} from '../src/duel.js'
import {carAt} from '../src/city/record-identity.js'

// Captured on shipping main 2364360, before the ZXC rebuild. Never generate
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
  for(const [version,name] of [[axleRuleset,'Skyfin'],[airRuleset,'Bingo'],[ruleset,'Bingo']]){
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
    assert.equal(g.receive({...packet,version:packet.version.replace(ruleset,airRuleset)}),false)
    assert.equal(g.received,0)
    assert.equal(g.receive(packet),true)
  }
})
