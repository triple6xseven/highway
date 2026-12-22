import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {Race} from '../src/race.js'
import {Drift} from '../src/drift.js'
import {conditionKey} from '../src/conditions.js'
import {configureDrive,readArcadeBest,recordStore} from '../src/physics/session.js'
import {scoreRulesetFor} from '../src/physics/version.js'
import {highwaySnapshot} from '../src/highway-snapshot.js'

const freeze=value=>{
  if(value&&typeof value==='object')for(const v of Object.values(Object.freeze(value)))freeze(v)
  return value
}
test('legacy diagnostics and runtime record scores are identical without read-side migration',()=>{
  const modern=new Drift(66)
  assert.ok(configureDrive(modern,'sport',null))
  for(const race of [new Race(33),modern]){
    const group=scoreRulesetFor(race)+'-'+(race.handling||'classic')
    for(const input of [
      {},
      {records:[]},
      {arcadeBest:52,records:{[group+conditionKey('mist')]:{arcadeBest:115}}},
      {best:1,driftBest:2,arcadeBest:45,mergedForecasts:true,records:{[group+'-combined']:
        {best:6,driftBest:8,arcadeBest:56,mergedForecasts:true},[group+conditionKey('rain')]:{arcadeBest:90}}},
      {mergedForecasts:true,best:1,driftBest:null,arcadeBest:54,records:{[group+conditionKey('mist')]:{arcadeBest:90}}}
    ]){
      const backup=structuredClone(input)
      const wanted=recordStore(structuredClone(input),race).arcadeBest
      assert.equal(readArcadeBest(freeze(input),race),wanted)
      assert.deepEqual(input,backup)
    }
  }
})
test('diagnostic snapshots preserve counters and detach mutable data from City and the save',()=>{
  const race=new City(70)
  race.events={result:{kind:'flow',value:400}}
  const saved=freeze({variant:0,quickMode:'solo',tunes:[{coat:{paint:12}}],records:{}})
  const context={build:'sample',renderer:{report:()=>({draws:7})},stats:{report:()=>({fps:56})},
    phase:'drive',race,view:'chase',motion:false,lost:false,replay:{report:()=>({active:false})},
    saved,room:{path:'-',ping:0},clock:{ticks:120,interruptions:0},flow:1,control:'touch',
    underwater:false,meeting:false,standings:{run:{elapsed:500,result:{valid:true}}},
    cityMap:{visible:true,book:{found:new Set(['glass']),flight:40}},arcade:false,assisted:false,
    look:{yaw:0,pitch:0},drift:false,rewind:{active:false},transportStats:{sent:0},streams:{diagnostics:()=>({})}}
  const snapshot=highwaySnapshot(context)
  assert.deepEqual([snapshot.build,snapshot.draws,snapshot.fps,snapshot.phase,snapshot.ticks],
    ['sample',7,56,'drive',120])
  assert.deepEqual(snapshot.city.discovered,['glass'])
  assert.deepEqual(snapshot.city.result,{kind:'flow',value:400})
  snapshot.city.discovered.push('astral')
  snapshot.city.result.value=0
  snapshot.descent.result.valid=false
  snapshot.tune.coat.paint=33
  assert.deepEqual([...context.cityMap.book.found],['glass'])
  assert.equal(race.events.result.value,400)
  assert.equal(context.standings.run.result.valid,true)
  assert.equal(saved.tunes[0].coat.paint,12)
  assert.deepEqual(saved.records,{})
})
