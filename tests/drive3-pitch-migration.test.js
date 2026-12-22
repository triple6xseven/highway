import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Arcade} from '../src/arcade.js'
import {City,floorAt} from '../src/city/drive.js'
import {ramps,rampLevel} from '../src/city/atlas.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {configureDrive} from '../src/physics/session.js'
import {drive3Ruleset,scoreRulesetFor,axleRuleset,ruleset,stepSeconds as dt} from '../src/physics/version.js'
import {getSetup,selectPreset,ZXC_RAW_PRESET} from '../src/physics/profiles.js'
import {MountainMatch,packDrive} from '../src/tandem.js'
import {matchRules} from '../src/duel.js'

// Actual shipping d993c852dd / 120 Hz, not snapshots built with this verifier.
const archive=gunzipSync(readFileSync(new URL('./fixtures/zxc-drive3-roll-save.json.gz',import.meta.url))).toString()
test('the installed Drive3 ZXC engine and 4th gear resume their exact airborne/landing path',()=>{
  const g=restoreCheckpoint(archive)?.race
  assert(g);assert.equal(g.surface.version,drive3Ruleset)
  assert.deepEqual(g.tune,{version:2,preset:'drift',parts:{engine:2},advanced:{gear4:-3,rearResponse:5}})
  const p=g.player;assert.equal(p.tumbleRoll,-.48634262046034976);assert(!('tumblePitch' in p));assert(!('endRate' in p.dynamics))
  const run=[]
  for(let i=0;i<210;i++){
    g.step(dt,{throttle:.75})
    if(i===19||i===49||i===89||i===209)run.push([p.s,p.x,p.v,p.airY,p.airPitch,p.tumbleRoll,p.dynamics.bankRate,p.landings])
  }
  assert.deepEqual(run,[
    [134.08507209976167,-.2799999999999998,60.0233634958709,1.2300575148620627,.11895161426132132,-1.008633435666958,-3.08083726438263,0],
    [149.0536028146606,-.2799999999999998,59.72537606464546,.13649372652321023,.09607664267810165,-1.757983881842217,-2.9209248289273777,0],
    [168.37152805125584,-.2799999999999998,56.88808051134009,0,.0003640246160816015,-1.508194855539223,.12206021460726131,1],
    [209.18371647353905,2.4356199245232966,28.72133619621833,0,6.260316845754416e-8,-1.59757213390849,.11470905916639457,1]])
  assert.deepEqual(JSON.parse(checkpoint(g)).physics,JSON.parse(archive).physics)
  assert.equal(scoreRulesetFor(g),axleRuleset)
})

test('Drive3 replays the complete City Skyglass barrel roll, the two-pedal tyre response and the Raw setup',()=>{
  const g=new City(101,0,'sport')
  assert(configureDrive(g,'sport',null,{},drive3Ruleset))
  g.surface.free=true // City constructor attaches its free XZ frame after installing the solver.
  const p=g.player,r=ramps[0],x=r.x+6.99,z=r.z+.26
  Object.assign(p,{x,z,altitude:rampLevel(r,z),azimuth:0,v:42,mx:0,mz:-42})
  floorAt(x,z,p.altitude,g.ground)
  let turn=0,last=0,steps=0
  for(let i=0;i<420;i++){
    g.step(dt,{})
    const a=p.tumbleRoll;turn+=Math.atan2(Math.sin(a-last),Math.cos(a-last));last=a
    if(!p.airborne&&steps)break
    if(p.airborne)steps++
  }
  assert.deepEqual([steps,turn,p.s,p.x,p.z,p.altitude,p.tumbleRoll,p.v],
    [198,-8.30235755971248,30.866565785279647,486.99,37.19120770949098,0,-2.0191722525328974,6.024839665747867])
  const burn=new Arcade(23,0)
  assert(configureDrive(burn,'sport',null,{},drive3Ruleset))
  const q=burn.player
  for(let n=0;n<360;n++)burn.step(dt,{brake:1,throttle:1,steer:n<180?0:.93})
  assert.deepEqual([q.s,q.x,q.v,q.slip,q.dynamics.yawRate,q.dynamics.rearWheel],
    [.0006167905692224401,-1.9306949585423525,.000622459945408537,1.5707814589997395,.02036087473409494,25.32024092160838])
  const raw=new Arcade(23,31)
  assert(configureDrive(raw,'pro',selectPreset(null,ZXC_RAW_PRESET),{},drive3Ruleset))
  assert.equal(raw.setup,getSetup(31,null,false,false,true))
})

test('new mountain rooms reject Drive3 inputs, without changing record identity',()=>{
  for(const length of [-4,-3]){
    const m=new MountainMatch(34,matchRules({length,direction:1,physics:'pro'}),true,{variant:31},0,()=>true,()=>{})
    const packet={type:'tandem',version:m.version,id:34,from:0,ack:0,inputs:[packDrive({throttle:.8})]}
    assert(m.version.includes(ruleset))
    assert.equal(m.receive({...packet,version:packet.version.replace(ruleset,drive3Ruleset)}),false)
    assert.equal(m.received,0)
    assert(m.receive(packet))
  }
})

test('new checkpoints round-trip two independent axes and reject out-of-contract pitch or spin speed',()=>{
  const g=new Arcade(23,31);assert(configureDrive(g,'pro'))
  const p=g.player;Object.assign(p,{tumbleRoll:1.9,tumblePitch:-2.5});p.dynamics.endRate=6.9
  const json=checkpoint(g),res=restoreCheckpoint(json)?.race
  assert.equal(res?.player.tumblePitch,-2.5);assert.equal(res.player.tumbleRoll,1.9)
  assert.equal(res.player.dynamics.endRate,6.9)
  for(const [angle,rate] of [[Math.PI+.001,0],[0,-7.001],['0',0],[null,0]]){
    const s=JSON.parse(json);s.state.player.tumblePitch=angle;s.state.player.dynamics.endRate=rate
    assert.equal(restoreCheckpoint(JSON.stringify(s)),null)
  }
  const old=JSON.parse(archive);old.state.player.tumblePitch=0;old.state.player.dynamics.endRate=0
  assert.equal(restoreCheckpoint(JSON.stringify(old)),null)
})
