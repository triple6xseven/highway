import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {City} from '../src/city/drive.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {loadDriveProfile,selectHandling,handlingFor} from '../src/drive-profile.js'
import {setupPass,startPass} from '../src/touge-run.js'
import {chooseDrive,configureDrive,recordStore,driveConfig} from '../src/physics/session.js'
import {supportRuleset,stepSeconds as dt,ruleset,continuousSupport} from '../src/physics/version.js'
import {matchRules,driveLabel} from '../src/duel.js'
import {MountainMatch} from '../src/tandem.js'
import {dailyBook} from '../src/city/daily.js'
import {CityChallenges} from '../src/city/challenges.js'
import {localBook} from '../src/city/records.js'
import {validFinish} from '../src/pass-standings.js'

test('fresh Sport is driver-led; saved Noobies is explicit across launch, Classic fallback and paused switching',()=>{
  const saved={}
  loadDriveProfile(saved)
  assert.equal(saved.handling,'sport')
  const ride=new Arcade(17,31)
  chooseDrive(ride,saved.handling)
  assert.equal(ride.surface.driverSport,true)
  const chassis=ride.player.dynamics
  selectHandling(saved,'noobies')
  const roundtrip=JSON.parse(JSON.stringify(saved))
  loadDriveProfile(roundtrip)
  assert.equal(roundtrip.handling,'noobies')
  selectHandling(roundtrip,'classic')
  assert.equal(handlingFor(roundtrip,-4),'noobies')
  assert.equal(driveLabel('noobies'),'Noobies')
  assert(chooseDrive(ride,'noobies',null,{},true))
  assert.equal(ride.player.dynamics,chassis)
  assert(ride.mixed)
  assert.equal(ride.surface.driverSport,false)
  assert.equal(driveConfig(ride).preset,'noobies')
  chooseDrive(ride,'sport')
  assert.equal(ride.surface.driverSport,true)
})

test('Noobies consumes the same steering, handbrake, pedal overlap and nitro commands as released Sport',()=>{
  for(const Game of [Arcade,Drift])for(const variant of [0,5,31]){
    const old=new Game(17,variant),easy=new Game(17,variant)
    assert(configureDrive(old,'sport',null,{},supportRuleset))
    assert(configureDrive(easy,'noobies'))
    for(let i=0;i<1000;i++){
      const cmd={steer:i<110?0:.44*Math.sin(i/64),throttle:i%160<137?.92:.22,brake:i%376<30?.5:0,
        handbrake:i%251>183?.83:0,nitro:i%500>440}
      old.step(dt,cmd);easy.step(dt,cmd)
      if(i%100===0)assert.deepEqual(easy.player,old.player)
    }
    assert.deepEqual(easy.player,old.player)
    const prefix=checkpoint(old),restored=restoreCheckpoint(prefix)
    assert(restored)
    assert.equal(checkpoint(restored.race),prefix)
    assert.equal(restored.race.surface.driverSport,false)
    const copy=restoreCheckpoint(checkpoint(easy))
    assert.equal(copy.race.handling,'noobies')
    assert.equal(copy.race.surface.driverSport,false)
    const fake=JSON.parse(prefix);fake.physics.preset='noobies'
    assert.equal(restoreCheckpoint(JSON.stringify(fake)),null)
    assert.notEqual(recordStore(savedBooks,easy),recordStore(savedBooks,old))
  }
})
const savedBooks={}

test('City, free Downhill and shared rules retain Noobies, fixed ranked solo events retain Sport',()=>{
  const g=new City(1,31,'noobies');g.step(dt,{throttle:1})
  assert.equal(g.handling,'noobies');assert.equal(g.surface.driverSport,false)
  const old=new City(1,31,'sport');old.surface.driverSport=false;old.step(dt,{throttle:1})
  assert.deepEqual(g.player,old.player)
  assert.equal(g.surface.citySport,old.surface.citySport)
  const practice=new Drift()
  assert(setupPass(practice,1,{preset:'noobies'}))
  assert.equal(practice.handling,'noobies')
  for(const event of ['slide','attack']){
    const race=new Drift()
    assert(startPass(race,event,1,{preset:'noobies'}))
    assert.equal(race.handling,'sport')
    assert(race.surface.driverSport)
  }
  for(const length of [-3,-4,-5,-2,1000])assert.equal(matchRules({length,physics:'noobies'}).physics,'noobies')
  const mountain=preset=>new MountainMatch(41,matchRules({length:-4,physics:preset}),true,{variant:2},0,()=>true,()=>{})
  assert.equal(mountain('noobies').peer.handling,'noobies')
  assert.notEqual(mountain('sport').version,mountain('noobies').version)
  assert(continuousSupport(ruleset)&&continuousSupport(supportRuleset))
})

test('Noobies City records and daily times stay local and separate while discoveries still carry over',()=>{
  const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)}
  const novice=localBook(storage,()=>{},'clear',false,true)
  const events=new CityChallenges(novice,'Yuki',true,()=>{})
  events.now=0
  events.submitGlobal=()=>assert.fail('Public board write')
  events.post({player:{variant:0},match:{city:true,send:()=>assert.fail('Unlabelled LAN score')}},'radar',1300)
  assert.equal(novice.rank('radar')[0].value,1300)
  novice.discover('glass')
  const standard=localBook(storage)
  assert.equal(standard.rank('radar').length,0)
  assert(standard.found.has('glass'))
  dailyBook(storage,true).record(22000,18000)
  assert.equal(dailyBook(storage,true).best(22000),18000)
  assert.equal(dailyBook(storage).best(22000),null)
  assert.equal(validFinish({name:'Yuki',time:15000,drift:0,car:novice.rank('radar')[0].car,handling:'noobies'},'standard'),null)
})
