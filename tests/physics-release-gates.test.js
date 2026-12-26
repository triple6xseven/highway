import test from 'node:test'
import assert from 'node:assert/strict'
import * as v from '../src/physics/version.js'

// The order here is the published compatibility contract, not queried from
// the production registry: release-specific behaviors never flow backwards.
test('all released physics inputs retain their original cumulative capabilities',()=>{
  const releases=['axle','air','zxc','tune','drive3','end2','support','sport','contact','body','crest','pivot','taxi','rejoin']
    .map(name=>v[name+'Ruleset']).concat(v.ruleset)
  const gates=['hasAxleRules','hasAirRules',null,'hasWorkshopRules','hasDrive3Rules','hasEndRules',
    'continuousSupport','hasDriverSport','hasContactRules','hasBodyContactRules','hasCrestRules',
    'hasPivotRules','hasTaxiTuneRules','hasRollingRecoveryRules','hasCatchRules']
  const earlier=[v.firstRuleset,v.previousRuleset,undefined,null,0,'toString',{},new String(v.ruleset),
    v.ruleset+'-future',v.axleRuleset+'junk',v.rejoinRuleset.slice(0,-2)]
  for(let i=0;i<gates.length;i++){
    if(!gates[i])continue
    for(const id of earlier)assert.equal(v[gates[i]](id),false)
    for(const [j,id] of releases.entries())assert.equal(v[gates[i]](id),j>=i,gates[i]+' for '+id)
  }
})
