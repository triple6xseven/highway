import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {areas,columns,summaryColumns,version} from '../diagnostics/format.js'

const pack=(keys,values)=>keys.map(k=>values[k]??null)
const buildA='bad1234567',buildB='cad1234567',route=areas.indexOf('Violet Fang')
const fixture=(build,overrides={},extras=[],meta={})=>{
  const rows=[0,1,2].flatMap(bin=>Array.from({length:4},()=>({climb:10789+bin*150}))).concat(extras)
  const summary=pack(summaryColumns,{platform:1,installed:1,dpr100:300,...meta})
  const windows=rows.map((values,index)=>pack(columns,{
    phase:0,mode:2,area:route,direction:1,peers:0,view:0,handling:1,car:16,network:2,profile:3,
    level:4,reserve:2,target:30,ceiling:0,width:960,height:444,aaSamples:0,shake:1,passLens:0,weatherFx:1,
    screenW:1195,screenH:552,lightFx:1,reflections:0,shadowM:38,scale:100,autoTarget:1,postFxAA:1,
    ghostCars:0,ghostMask:0,rain:0,fog:0,snow:0,storm:0,kmh:112,adaptSeq:9,modeTransitions:0,hiddenMs:0,
    ms:(index+1)*1000,driveMs:1000,windowMs:1000,capMs:1000,autoCap:1,valleyM:157,roadM:128,cityM:138,callbacks:23,drawIntervals:23,p95:49,capSkips:0,long50:5,
    frameWorkMax10:20,submitMax10:20,outsideFrameMax10:490,queueChecks:4,queueBusy:0,
    x:9292929292,z:-8181818181,...overrides,...values
  }))
  return [JSON.stringify([version,'private-identifier',build,summary]),JSON.stringify(windows),'[]'].join('\n')
}
const run=(t,before,after,flags=[],mode='--compare-violet')=>{
  const dir=mkdtempSync(join(tmpdir(),'highway-violet-local-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const localA=join(dir,'before.ndjson'),localB=join(dir,'after.ndjson')
  writeFileSync(localA,before);writeFileSync(localB,after)
  return execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/ride-summary.mjs',import.meta.url)),
    mode,...flags,localA,localB],{encoding:'utf8'})
}
test('fixed Violet pair separates callback scarcity from deliberate pacing and unsupported GPU',t=>{
  const excluded=[
    {climb:10950,hiddenMs:1},{climb:11100,peers:1},{climb:11100,width:805},
    {climb:11100,rain:35},{climb:11100,direction:-1},{climb:11100,modeTransitions:1},
    {climb:11100,kmh:15},{climb:11100,camera:1,view:1},{climb:11100,gpu10:999,phase:1}
  ]
  const output=run(t,fixture(buildA),fixture(buildB,{callbacks:31,drawIntervals:30,p95:38,capSkips:1,long50:1,gpu10:95,
    frameWorkMax10:30,submitMax10:10,outsideFrameMax10:410},excluded),['--outside-fixed-build',buildA])
  assert.doesNotMatch(output,/9292929292|8181818181|10789|private-identifier|before\.ndjson/)
  const {status,matches}=JSON.parse(output),[pair]=matches
  assert.equal(status,'descriptive-match')
  assert.equal(matches.length,1)
  assert.equal(pair.stationSpeedBins,3)
  assert.deepEqual(pair.medianPairedBinDelta,{drawFps:7,callbackHz:8})
  assert.deepEqual([pair.before.windows,pair.after.windows],[11,11])
  assert.deepEqual([pair.before.drawFps,pair.before.callbackHz,pair.before.intentionalSkips],[23,23,0])
  assert.deepEqual([pair.after.drawFps,pair.after.callbackHz,pair.after.intentionalSkips],[30,31,11])
  assert.deepEqual([pair.before.medianWindowPeakCallbackWorkMs,pair.before.medianWindowPeakOutsideMs,pair.after.medianWindowPeakOutsideMs],[2,49,null])
  assert.deepEqual([pair.before.latestGpuTimerWindows,pair.before.medianLatestGpuTimerMs,pair.after.latestGpuTimerWindows,pair.after.medianLatestGpuTimerMs],[0,null,11,9.5])
})
test('unmatched speed/settings and a different installed stage do not yield a speedup',t=>{
  const before=fixture(buildA)
  for(const changed of [{kmh:200},{width:805},{target:0},{rain:100},{peers:1}]){
    const r=JSON.parse(run(t,before,fixture(buildB,changed)))
    assert.equal(r.status,'insufficient-overlap')
    assert.deepEqual(r.matches,[])
  }
  const changed=JSON.parse(run(t,before,fixture(buildB,{},[],{dpr100:100})))
  assert.equal(changed.status,'different-or-unverified-iOS-stage')
})
test('a short matched cohort remains descriptive but withholds a paired delta',t=>{
  const text=fixture(buildB)
  const [header,data,spikes]=text.split('\n'),trim=[header,JSON.stringify(JSON.parse(data).slice(0,5)),spikes].join('\n')
  const r=JSON.parse(run(t,fixture(buildA),trim))
  assert.equal(r.status,'insufficient-overlap')
  assert.equal(r.matches.length,1)
  assert.equal(r.matches[0].medianPairedBinDelta,null)
})
const policy='--compare-violet-policy'
test('wide adaptive policy separates measured surface exposure from reserve label and skips transition windows',t=>{
  const before=fixture(buildA)
  const [header,data,spikes]=fixture(buildB).split('\n')
  const rows=JSON.parse(data)
  const put=(r,k,v)=>{r[columns.indexOf(k)]=v}
  for(const [i,r] of rows.entries()){
    if(i>=2&&i<9){
      put(r,'target',0);put(r,'autoCap',0);put(r,'capMs',0);put(r,'adaptSeq',10)
      put(r,'width',825);put(r,'height',382)
      put(r,'callbacks',38);put(r,'drawIntervals',38);put(r,'long50',1)
    }else if(i>=9){
      put(r,'adaptSeq',11)
      put(r,'ms',(i+6)*1000) // deliberate uncovered 5 s; not a new ride frame
    }
  }
  const after=[header,JSON.stringify(rows),spikes].join('\n')
  const report=JSON.parse(run(t,before,after,[],policy))
  assert.equal(report.status,'descriptive-match')
  assert.equal(report.matches.length,1)
  const [pair]=report.matches
  assert.equal(pair.stationSpeedBins,3)
  assert.deepEqual(pair.before.surfaceExposure.map(x=>[x.width,x.height,x.pixels,x.reserve,x.target,x.driveSeconds,x.paced30Seconds]),[[960,444,426240,2,30,11,11]])
  assert.deepEqual(pair.after.surfaceExposure.map(x=>[x.width,x.height,x.pixels,x.reserve,x.target,x.driveSeconds,x.paced30Seconds]),
    [[825,382,315150,2,0,6,0],[960,444,426240,2,30,3,3]])
  assert.equal(pair.after.driveSeconds,9)
  assert.equal(pair.after.surfaceExposure.reduce((n,r)=>n+r.driveSeconds,0),pair.after.driveSeconds)
  assert.match(report.note,/observational/)
  assert.match(report.selectedGraphicsEvidence,/unverified/)
  assert.equal(pair.medianPairedBinDelta,null)
  const confirmed=JSON.parse(run(t,before,after,['--confirmed-matching-graphics'],policy))
  assert.match(confirmed.selectedGraphicsEvidence,/operator confirmed/)
  assert(confirmed.matches[0].medianPairedBinDelta.drawFps>0)
})
test('adaptive policy comparison excludes manual controls and unknown or changed effective graphics',t=>{
  const before=fixture(buildA)
  for(const changed of [{autoTarget:0},{ceiling:60},{screenW:544},{aaSamples:2},{shadowM:0},{roadM:180},{weatherFx:0},
    {profile:2},{scale:90},{autoCap:0},{level:3},{capMs:1100}]){
    const r=JSON.parse(run(t,before,fixture(buildB,changed),[],policy))
    assert.equal(r.status,'insufficient-overlap',JSON.stringify(changed))
    assert.deepEqual(r.matches,[])
  }
})
test('a same-profile gap is unobserved, not another second at the selected surface',t=>{
  const [header,data,spikes]=fixture(buildB).split('\n'),rows=JSON.parse(data)
  const ms=columns.indexOf('ms')
  // There is no app/viewport change at either side, only a gap between
  // adjacent wire windows. The first row after it cannot be steady.
  for(const [i,row] of rows.entries())if(i>=5)row[ms]+=5000
  const report=JSON.parse(run(t,fixture(buildA),[header,JSON.stringify(rows),spikes].join('\n'),[],policy))
  assert.equal(report.status,'descriptive-match')
  assert.deepEqual(report.matches.map(({before,after})=>[before.windows,after.windows]),[[11,10]])
})
