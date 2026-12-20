import test from 'node:test'
import assert from 'node:assert/strict'
import {summarizeRides} from '../scripts/ride-summary.mjs'
import {columns,spikeColumns,summaryColumns,version} from '../diagnostics/format.js'

const pack=(names,values)=>names.map(name=>values[name]??null)
const build='abcd1234', qualified={fixedOutside:new Set([build])}
const windows=[{ms:1000,windowMs:1000},{ms:2000,windowMs:1000},{ms:3000,windowMs:1000}]
function read(peaks,options={},samples=windows){
  const entry={version,build,summary:pack(summaryColumns,{}),
    windows:samples.map(w=>pack(columns,w)),spikes:peaks.map(p=>pack(spikeColumns,p))}
  return summarizeRides(JSON.stringify(entry),options)[0]
}
const peak={ms:1280,window:1,gap10:800,skips:0,prevWork10:35,outsideFrame10:750,
  work10:9990,submit10:9880,late10:830}

test('retained gap timing compares only the earlier drawn callback and intervening wait; top does not change counts',()=>{
  const peaks=[peak,{...peak,ms:600,window:0,gap10:800,prevWork10:723,outsideFrame10:40},
    {...peak,ms:2400,window:2,gap10:990,prevWork10:320,outsideFrame10:319}]
  const report=read(peaks,{...qualified,top:1})
  assert.equal(report.largest.length,1)
  assert.deepEqual(report.largest[0].timingEvidence,{previousWorkVsOutside:'nearEqual',sampleSpan:'withinWindow'})
  assert.deepEqual(report.retainedSpikeEvidence,{
    retained:3,previousWorkVsOutside:{longerPreviousWork:1,longerOutsideWait:1,nearEqual:1,
      includesSkippedCallbacks:0,skipCountUnknown:0,timingUnknown:0},
    sampleSpan:{withinWindow:3,startsBeforeWindow:0,nearWindowStart:0,unknown:0}})
  assert.deepEqual(read(peaks,{...qualified,top:0}).retainedSpikeEvidence,report.retainedSpikeEvidence)
  assert.equal(read(peaks).retainedSpikeEvidence.previousWorkVsOutside.timingUnknown,3)
})

test('intentional skips, missing or negative measurements do not nominate a cause',()=>{
  const tag=extra=>read([{...peak,...extra}],qualified).largest[0].timingEvidence.previousWorkVsOutside
  assert.equal(tag({skips:2}),'includesSkippedCallbacks')
  for(const skips of [null,-1])assert.equal(tag({skips}),'skipCountUnknown')
  for(const extra of [{prevWork10:null},{outsideFrame10:null},{prevWork10:-1},{outsideFrame10:-1},{gap10:0}])
    assert.equal(tag(extra),'timingUnknown')
  assert.equal(read([]).retainedSpikeEvidence.retained,0)
})

test('a peak at the start of a new window can span two contexts even if the ending route is unchanged',()=>{
  const tag=(extra,rows=windows)=>read([{...peak,...extra}],qualified,rows).largest[0].timingEvidence.sampleSpan
  assert.equal(tag({ms:1015,gap10:700}),'startsBeforeWindow')
  for(const ms of [1068,1069,1070,1071,1072])assert.equal(tag({ms,gap10:700}),'nearWindowStart')
  assert.equal(tag({ms:1073,gap10:700}),'withinWindow')
  for(const extra of [{window:3},{window:null},{ms:null},{gap10:null},{window:-1},{ms:2050},{ms:970}])
    assert.equal(tag(extra),'unknown')
  assert.equal(tag({window:0,ms:20,gap10:800}),'unknown','a draw interval cannot start before recording')
  assert.equal(tag({window:0},[{ms:2000,windowMs:null}]),'unknown')
  // An excluded Orbit segment can leave a hole; do not subtract from the preceding window end.
  assert.equal(tag({ms:2660,gap10:500},[{ms:1000,windowMs:1000},{ms:3000,windowMs:350}]),'startsBeforeWindow')
})
