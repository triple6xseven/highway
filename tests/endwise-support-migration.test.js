import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {Arcade} from '../src/arcade.js'
import {arcadeHeight} from '../src/arcade-track.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {MountainMatch,packDrive} from '../src/tandem.js'
import {matchRules} from '../src/duel.js'
import {configureDrive} from '../src/physics/session.js'
import {end2Ruleset,axleRuleset,ruleset,scoreRulesetFor,stepSeconds as dt} from '../src/physics/version.js'
import {profiles} from '../src/physics/profiles.js'
import {endTouches} from '../src/physics/endwise.js'

// Captured before changing the solver, using the shipped 7565fd6 rules:
// Nightclaw approaches the first Arcade ramp obliquely without spin input.
const raw=gunzipSync(readFileSync(new URL('./fixtures/end2-nightclaw-two-axis.json.gz',import.meta.url))).toString()
test('a shipped end2 save resumes its exact remaining two-axis flight, landing and 360 recorded states',()=>{
  const g=restoreCheckpoint(raw)?.race
  assert(g);assert.equal(g.surface.version,end2Ruleset)
  assert.equal(g.player.tumblePitch,-.7002609042795553)
  assert.equal(g.player.tumbleRoll,-1.5599238510524613)
  const receipt=createHash('sha256')
  for(let n=0;n<360;n++){
    g.step(dt,{throttle:1,nitro:true})
    const state=checkpoint(g);assert(state);receipt.update(state)
  }
  assert.equal(receipt.digest('hex'),'a3d1bd4fb1ab131dc326cfc238f1636a088e7999c8b54767adc546ed2742daa1')
  assert.deepEqual([g.player.s,g.player.v,g.player.tumblePitch,g.player.tumbleRoll,g.player.landings],
    [368.23241907000664,36.89758186138497,-.2054694170085505,-.46380644434383783,1])
  assert.equal(scoreRulesetFor(g),axleRuleset)
})

// Measure actual threshold, not an exposed test-only copy of its formula.
function clearance(s,roll,end,continuous){
  const p={tumbleRoll:roll,tumblePitch:end};let a=0,b=3
  for(let n=0;n<36;n++){
    const h=(a+b)*.5
    if(endTouches(p,s,h,2,continuous))a=h;else b=h
  }
  return a
}

test('bumper/roof and sill/roof boundaries share continuous support across both axes on every garage car',()=>{
  const d=1e-6
  for(const s of profiles){
    for(const seam of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI])for(const other of [-2.7,-1.1,0,.7,2.4]){
      for(const longitudinal of [false,true]){
        const h=q=>longitudinal?clearance(s,other,seam+q,true):clearance(s,seam+q,other,true)
        const lo=h(-d),mid=h(0),hi=h(d)
        assert(Math.abs(hi-lo)<4e-6,JSON.stringify({name:s.name,seam,other,lo,hi}))
        assert(Math.abs(lo+hi-2*mid)<1e-8,'support cannot form a step or cusp between faces')
      }
    }
  }
  const s=profiles[29],a=Math.PI/2
  const old=clearance(s,0,a-d,false)-clearance(s,0,a+d,false)
  assert(Math.abs(old-.30282)<1e-8,'independent measurement of the actual published discontinuity')
})

test('real Arcade near-vertical arrival: sub-millidegree perturbation no longer delays touchdown by five steps',()=>{
  function land(sign,version){
    const g=new Arcade(195,29),p=g.player
    assert(configureDrive(g,'sport',null,{},version))
    Object.assign(p,{v:3,x:0,s:15,airborne:true,airY:.9773,airV:-2,altitude:arcadeHeight(15)+.9773,
      flight:.5,tumblePitch:Math.PI/2+sign*1e-6})
    for(let i=1;i<=180;i++){
      g.step(dt,{})
      if(!p.airborne){assert.equal(p.landings,1);return [i,p.dynamics.endRate]}
    }
    assert.fail('no contact')
  }
  assert.deepEqual([-1,1].map(s=>land(s,end2Ruleset)[0]),[1,6])
  const a=land(-1,ruleset),b=land(1,ruleset)
  assert.equal(a[0],1);assert.equal(b[0],1);assert(Math.abs(a[1]-b[1])<.00001)
})

test('current multiplayer rejects old end2 commands rather than predicting with a different contact hull',()=>{
  const m=new MountainMatch(34,matchRules({length:-3,direction:1,physics:'pro'}),true,{variant:29},0,()=>true,()=>{})
  assert(m.version.includes(ruleset))
  const packet={type:'tandem',version:m.version,id:34,from:0,ack:0,inputs:[packDrive({throttle:.8})]}
  assert.equal(m.receive({...packet,version:m.version.replace(ruleset,end2Ruleset)}),false)
  assert.equal(m.received,0);assert(m.receive(packet));assert.equal(m.received,1)
})
