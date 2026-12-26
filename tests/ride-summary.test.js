import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {areas,columns,links,modes,phases,profiles,spikeColumns,summaryColumns,version,views} from '../diagnostics/format.js'
import {summarizeRides} from '../scripts/ride-summary.mjs'

const pack=(columns,fields)=>columns.map(name=>fields[name]??null)
const route=areas.indexOf('Last Aurora'), cityPass=modes.indexOf('cityPass')
const row=extra=>pack(columns,{
  phase:phases.indexOf('drive'),area:route,mode:cityPass,direction:1,
  view:views.indexOf('chase'),profile:profiles.indexOf('ultra'),rain:0,snow:0,fog:0,
  adaptSeq:2,level:4,reserve:2,target:30,ceiling:0,width:960,height:444,aaSamples:0,postFxAA:1,
  windowMs:1000,drawIntervals:24,driveMs:960,callbacks:48,capSkips:24,long50:5,p95:58,maxGapMs:76,
  submitMax10:175,frameWorkMax10:296,otherWorkMax10:235,outsideFrameMax10:440,callbackMax:68,
  x:9712147751,z:-3410951346,climb:43213781,yaw:-87654321,queueChecks:4,queueBusy:2, ...extra
})
const spike=extra=>pack(spikeColumns,{
  area:route,mode:cityPass,window:1,gap10:760,prevSubmit10:144,submit10:90,prevWork10:296,
  work10:135,outsideFrame10:440,skips:2,climb:43213781,x:9712147751,z:-3410951346,yaw:-87654321,...extra
})
const build='abcdfe6789', receipt='15d3852a44949a37791d91303e2bb469'
const summary=pack(summaryColumns,{platform:1,installed:1,durationMs:6000})
const windows=[
  row({phase:phases.indexOf('menu'),mode:modes.indexOf('city'),driveMs:0,drawIntervals:0}),
  row({modeTransitions:1,maxGapMs:300}),
  row({}),
  row({drawIntervals:21,driveMs:700,callbacks:40,p95:39,capSkips:19,gpu10:74}),
  row({width:1060,adaptSeq:3,drawIntervals:13,driveMs:190}),
  row({hiddenMs:90})
]
const spikes=[spike({gap10:520,window:3,skips:1}),spike({area:areas.indexOf('Asterion'),mode:modes.indexOf('city')})]
const json=JSON.stringify
const input=[json([version,receipt,build,summary]),json(windows),json(spikes)].join('\r\n')
const exportRow={seq:7834303107,receipt,version,build,summary:json(summary),windows:json(windows),spikes:json(spikes)}
const cli=fileURLToPath(new URL('../scripts/ride-summary.mjs',import.meta.url))

test('v8 retains old area ordinals and names recent mountain passes in windows and spikes',()=>{
  assert.equal(areas[0],'Highway')
  assert.equal(areas[8],'Last Aurora')
  assert.equal(areas[24],'Pearl Cathedral')
  const downhill=modes.indexOf('downhill')
  for(const [i,name] of ['Saltglass Causeway','Kestrel Shelf','Vesper Relay','Sunline FM','Lantern Rest','Black Sun','Orbital Descent'].entries()){
    const area=25+i
    assert.equal(areas[area],name)
    const w=row({mode:downhill,area}),gap=spike({mode:downhill,area,window:0})
    const [report]=summarizeRides([json([version,receipt,build,summary]),json([w]),json([gap])].join('\n'))
    assert.equal(report.groups[0].atEnd.route,name)
    assert.equal(report.largest[0].route,name)
  }
})

test('phone summary separates boundary windows, submitted cadence, callback work and skips',()=>{
  const [record]=summarizeRides(input,{fixedOutside:new Set([build]),top:1})
  assert.equal(record.platform,'ios')
  assert.equal(record.installed,true)
  assert.deepEqual(record.boundaries,[1,2,5,6])
  const steady=record.groups.find(g=>g.kind==='drive')
  assert.deepEqual(steady.atEnd,{phase:'drive',mode:'cityPass',route:'Last Aurora',direction:'downhill',
    view:'chase',profile:'ultra',level:4,reserve:2,targetFps:30,ceilingFps:0,width:960,height:444,
    msaa:0,postFxAA:1,layoutViewport:null,weather:'clear'})
  assert.equal(steady.windows,2)
  assert.equal(steady.drawFps,27.1)
  assert.equal(steady.callbackHz,44)
  assert.equal(steady.intentionalSkips,43)
  assert.equal(steady.worstWindowP95Ms,58)
  assert.equal(steady.submitPeakMs,17.5)
  assert.equal(steady.callbackWorkPeakMs,29.6)
  assert.equal(steady.otherWorkPeakMs,23.5)
  assert.equal(steady.outsideGameReportedPeakMs,44)
  assert.equal(steady.gpuSamplePeakMs,7.4)
  assert.equal(record.largest.length,1)
  const [worst]=record.largest
  assert.equal(worst.route,'Asterion','Use route at spike, not the later window-end label')
  assert.equal(worst.windowContext.atEnd.route,'Last Aurora')
  assert.equal(worst.window,2)
  assert.equal(worst.gapMs,76)
  assert.equal(worst.intentionalSkips,2)
  assert.deepEqual(worst.submitMs,[14.4,9])
  assert.deepEqual(worst.callbackWorkMs,[29.6,13.5])
  assert.deepEqual(worst.unassignedCallbackMs,[null,null],'legacy missing fields stay unknown')
  assert.equal(record.outsideAccounting,'per-callback')
})

test('the offline CLI reads phone wire and D1 export, omitting raw positions, receipt and DB row ID',t=>{
  const dir=mkdtempSync(join(tmpdir(),'ride-summary-fixture-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const local=join(dir,'private.log'), exported=join(dir,'private.json')
  writeFileSync(local,input)
  writeFileSync(exported,json({result:[{results:[exportRow]}],success:true}))
  const stdout=execFileSync(process.execPath,[cli,local,exported],{encoding:'utf8'})
  assert.doesNotMatch(stdout,new RegExp([receipt,'9712147751','3410951346','43213781','87654321','7834303107','private.log','private.json'].join('|')))
  const [wire,stored]=JSON.parse(stdout)
  assert.deepEqual(wire,stored)
  assert.match(wire.outsideAccounting,/unverified/)
  assert.equal(wire.groups.find(g=>g.kind==='drive').atEnd.width,960)
  assert.deepEqual(summarizeRides(json([{results:[exportRow]}])),[stored])
})

test('unsupported versions and malformed rows fail closed instead of echoing source',()=>{
  assert.throws(()=>summarizeRides(json({...exportRow,version:version-1})),/bounded v8/)
  assert.throws(()=>summarizeRides(json({...exportRow,windows:json([['private-note']])})),/bounded v8/)
  assert.throws(()=>summarizeRides(json({...exportRow,build:'private-note'})),/bounded v8/)
  assert.throws(()=>summarizeRides(json(Array(6).fill(exportRow))),/bounded v8/)
})

test('the hitch breakdown subtracts only measurements from the same callback',()=>{
  const exemplar=spike({gap10:7090,prevWork10:6800,prevSim10:0,prevSubmit10:260,prevHud10:0,
    work10:70,sim10:10,submit10:60,hud10:1,outsideFrame10:290})
  const inconsistent=spike({gap10:540,prevWork10:10,prevSim10:5,prevSubmit10:20,prevHud10:2})
  const heading=json([version,receipt,build,summary])
  const [record]=summarizeRides([heading,json(windows),json([exemplar,inconsistent])].join('\n'))
  const [worst,next]=record.largest
  assert.deepEqual(worst.callbackWorkMs,[680,7])
  assert.deepEqual(worst.simulationMs,[0,1])
  assert.deepEqual(worst.submitMs,[26,6])
  assert.deepEqual(worst.hudMs,[0,.1])
  assert.deepEqual(worst.unassignedCallbackMs,[654,0])
  assert.equal(worst.outsideGameReportedMs,29)
  assert.equal(next.unassignedCallbackMs[0],null)
})

test('same v8 width: only a qualified build may label a positive ping as fresh peer RTT',t=>{
  const legacy='651752e4c9',qualified='4e251863c6',global=links.indexOf('global'),lan=links.indexOf('lan')
  const rows=[
    row({network:global,ping:18,peers:0}),
    // Presence has a shorter deadline than a valid RTT. Do not infer the
    // source of an old ping by assuming either rule from the pose count.
    row({network:global,ping:73,peers:0}),
    row({network:global,ping:41,peers:2}),
    row({network:global,ping:null,peers:0}),
    row({network:global,ping:0,peers:0}),
    row({network:lan,ping:29,peers:1})
  ]
  const ride=build=>({...exportRow,build,windows:json(rows),spikes:json([])})
  const serialized=json({result:[{results:[ride(legacy),ride(qualified)]}]})
  const [before,after]=summarizeRides(serialized,{freshPeerBuilds:new Set([qualified])})
  const steady=report=>report.groups.find(g=>g.kind==='drive'&&g.network==='global')
  assert.match(before.latencyAccounting,/unverified.+heartbeat/)
  assert.equal(after.latencyAccounting,'fresh peer RTT only')
  assert.deepEqual(steady(before).peerRttMs,{fresh:0,missing:2,legacyAmbiguous:2,minMs:null,maxMs:null})
  assert.deepEqual(steady(after).peerRttMs,{fresh:2,missing:2,legacyAmbiguous:0,minMs:41,maxMs:73})
  assert.deepEqual(after.boundaries,[1,6], 'Do not pool LAN and Global samples')
  assert.deepEqual(after.groups.find(g=>g.network==='lan').peerRttMs,
    {fresh:1,missing:0,legacyAmbiguous:0,minMs:29,maxMs:29})
  const dir=mkdtempSync(join(tmpdir(),'ride-scope-fixture-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const local=join(dir,'private.json')
  writeFileSync(local,serialized)
  assert.deepEqual(JSON.parse(execFileSync(process.execPath,[cli,'--fresh-peer-build',qualified,local],{encoding:'utf8'})),[before,after])
})

test('no callbacks, capped callbacks without a draw, single draw and hidden time are not pooled with steady driving',()=>{
  const ready=row({network:2,callbacks:48,rendered:24,drawIntervals:23,capMs:960})
  const none=row({network:2,callbacks:0,rendered:0,drawIntervals:0,driveMs:0,capSkips:0,
    capMs:0,p95:null,outsideFrameMax10:0})
  const capped=row({network:2,callbacks:9,rendered:0,drawIntervals:0,driveMs:0,capSkips:9,
    capMs:0,p95:null,outsideFrameMax10:0})
  const first=row({network:2,callbacks:3,rendered:1,drawIntervals:0,driveMs:0,capSkips:2,
    capMs:0,p95:null,outsideFrameMax10:0})
  const hidden=row({network:2,hiddenMs:400,callbacks:15,rendered:7,drawIntervals:6,driveMs:193,capMs:193})
  const raw={...exportRow,windows:json([ready,none,capped,first,ready,hidden]),spikes:json([spike({window:4})])}
  const [record]=summarizeRides(json(raw),{fixedOutside:new Set([build])})
  const each=coverage=>record.groups.find(g=>g.coverage===coverage&&
    (coverage!=='draw-intervals'||g.kind==='drive'))
  assert.equal(each('no-callbacks').callbackHz,null,'Do not interpret no observation as 0 Hz performance')
  assert.equal(each('no-callbacks').drawFps,null)
  assert.equal(each('callbacks-without-draw').callbackHz,9)
  assert.equal(each('callbacks-without-draw').drawFps,null)
  assert.equal(each('callbacks-without-draw').intentionalSkips,9)
  assert.equal(each('draw-without-interval').callbackHz,3)
  assert.equal(each('draw-without-interval').drawFps,null)
  assert.equal(each('includes-hidden-time').callbackHz,null,'Do not divide foreground callbacks by hidden wall time')
  assert.equal(each('includes-hidden-time').hiddenMs,400)
  assert.equal(each('draw-intervals').callbackHz,48)
  assert.equal(each('draw-intervals').paced30Ms,960)
  assert.equal(each('draw-intervals').outsidePerCallbackPeakMs,44)
  assert.equal(record.largest[0].outsidePerCallbackMs,44)
  const [old]=summarizeRides(json(raw))
  assert.equal(old.groups.find(g=>g.kind==='drive'&&g.coverage==='draw-intervals').outsidePerCallbackPeakMs,null)
  assert.equal(old.largest[0].outsideGameReportedMs,44)
  assert.equal(old.largest[0].outsidePerCallbackMs,null)
})

test('offline transport separates recent-peer contexts without changing existing draw/RTT groups',t=>{
  const global=links.indexOf('global'),sample=(peers,sent,skipped,extra={})=>row({network:global,peers,sent,skipped,...extra})
  const rows=[
    sample(1,90,9), // initial boundary, not part of the steady group
    sample(1,61,4),sample(2,7,0),sample(1,34,8),
    sample(null,22,1),sample(0,0,0),
    sample(1,5,0,{hiddenMs:300}), // hidden time must not dilute steady counters
  ]
  const dir=mkdtempSync(join(tmpdir(),'ride-network-fixture-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const local=join(dir,'private.ndjson')
  writeFileSync(local,[json([version,receipt,build,summary]),json(rows),json([])].join('\n'))
  const stdout=execFileSync(process.execPath,[cli,local],{encoding:'utf8'})
  const [record]=JSON.parse(stdout),steady=record.groups.find(g=>g.kind==='drive')
  assert.deepEqual(record.boundaries,[1,7])
  assert.equal(steady.windows,5)
  assert.equal(steady.intentionalSkips,120)
  assert.equal(steady.queueBusy,10)
  assert.deepEqual(steady.transportByRecentPeers,[
    {recentPeersAtEnd:1,windows:2,windowMs:2000,transportSent:95,movementQueueSkips:12},
    {recentPeersAtEnd:2,windows:1,windowMs:1000,transportSent:7,movementQueueSkips:0},
    {recentPeersAtEnd:null,windows:1,windowMs:1000,transportSent:22,movementQueueSkips:1},
    {recentPeersAtEnd:0,windows:1,windowMs:1000,transportSent:0,movementQueueSkips:0},
  ])
  assert.equal(record.groups.find(g=>g.coverage==='includes-hidden-time').transportByRecentPeers[0].transportSent,5)
  assert.doesNotMatch(stdout,new RegExp([receipt,'private.ndjson','9712147751','3410951346'].join('|')))
})

test('incomplete per-peer-bucket transport totals stay unknown in either input order, independently of other counters',()=>{
  const header=json([version,receipt,build,summary])
  const valid=row({peers:1,sent:7,skipped:2,windowMs:40})
  for(const [field,reading,expected] of [
    ['sent',null,[null,4,80]],['skipped',null,[14,null,80]],['sent',-1,[null,4,80]],
    ['skipped',-1,[14,null,80]],['windowMs',null,[14,4,null]],
  ])for(const reverse of [false,true]){
    const partial=row({peers:1,sent:7,skipped:2,windowMs:40,[field]:reading})
    const steady=reverse?[valid,partial]:[partial,valid]
    const rows=[valid,...steady,row({peers:2,sent:0,skipped:0,windowMs:40})]
    const [report]=summarizeRides([header,json(rows),json([])].join('\n'))
    const [one,two]=report.groups.find(g=>g.kind==='drive').transportByRecentPeers
    assert.deepEqual([one.transportSent,one.movementQueueSkips,one.windowMs],expected)
    assert.deepEqual([two.transportSent,two.movementQueueSkips,two.windowMs],[0,0,40])
  }
})

test('layout orientation separates steady portrait and landscape with the same framebuffer',()=>{
  const header=pack(summaryColumns,{platform:1,installed:1,viewportW:414,viewportH:896,dpr100:300,durationMs:6000})
  const portrait={screenW:414,screenH:896,drawIntervals:48,driveMs:800,p95:19,maxGapMs:22}
  const landscape={screenW:896,screenH:414,drawIntervals:24,driveMs:800,p95:42,maxGapMs:90}
  const resize={...landscape,screenH:390,drawIntervals:16,driveMs:800}
  const rows=[portrait,portrait,landscape,landscape,resize,resize].map(row)
  const gaps=[spike({ms:2200,gap10:900,window:2,draws:30,triangles:19005}),spike({ms:3600,gap10:550,window:3})]
  const [report]=summarizeRides([json([version,receipt,build,header]),json(rows),json(gaps)].join('\n'))

  assert.deepEqual(report.layoutViewportAtStart,{width:414,height:896,orientation:'portrait'})
  assert.equal(report.dprAtStart,3)
  assert.deepEqual(report.boundaries,[1,3,5])
  const steady=report.groups.filter(g=>g.kind==='drive')
  assert.deepEqual(steady.map(g=>[
    g.atEnd.layoutViewport.orientation,g.atEnd.layoutViewport.height,g.drawFps,g.worstWindowP95Ms,g.atEnd.width,g.atEnd.height
  ]),[['portrait',896,60,19,960,444],['landscape',414,30,42,960,444],['landscape',390,20,42,960,444]])
  const [transition,steadyGap]=report.largest
  assert.equal(transition.atMsFromStart,2200)
  assert.deepEqual([transition.drawCalls,transition.triangles],[30,19005])
  assert.equal(transition.windowContext.atEnd.layoutViewport.orientation,'landscape')
  assert.equal(transition.windowContext.layoutViewportAtPriorSample.orientation,'portrait')
  assert.equal(transition.windowContext.layoutChangedSincePriorSample,true)
  assert.equal(steadyGap.windowContext.layoutChangedSincePriorSample,false)
  assert.match(report.layoutViewportAccounting,/spike's orientation was not recorded/)
})

test('orientation and spike timestamps remain unknown when the legacy fields are missing or invalid',()=>{
  const header=pack(summaryColumns,{viewportW:0,viewportH:896,dpr100:-1})
  const rows=[row({screenW:null,screenH:414}),row({screenW:-896,screenH:414})]
  const [report]=summarizeRides([json([version,receipt,build,header]),json(rows),json([spike({ms:-1})])].join('\n'))
  assert.equal(report.layoutViewportAtStart,null)
  assert.equal(report.dprAtStart,null)
  assert.deepEqual(report.boundaries,[1])
  assert.equal(report.groups[0].atEnd.layoutViewport,null,'Framebuffer dimensions do not identify orientation')
  assert.equal(report.largest[0].atMsFromStart,null)
  assert.equal(report.largest[0].windowContext.layoutViewportAtPriorSample,null)
  assert.equal(report.largest[0].windowContext.layoutChangedSincePriorSample,null)
})

test('landscape cadence separates browser delivery, submissions and intentional skips at the same target',()=>{
  const base={screenW:1195,screenH:552,callbacks:30,rendered:26,drawIntervals:26,driveMs:1000,capSkips:3}
  const windows=[
    row({...base,autoCap:1}), // boundary is excluded
    row({...base,autoCap:1}),
    row({...base,autoCap:0,rendered:28,capSkips:2}), // same nominal 30, new pacing context
    row({...base,autoCap:0,rendered:28,capSkips:2}),
    row({...base,autoCap:0,hiddenMs:200})
  ]
  const [rec]=summarizeRides(json({...exportRow,windows,spikes:[]}))
  assert.deepEqual(rec.boundaries,[1,3,5])
  const [emergency,normal]=rec.groups.filter(g=>g.kind==='drive')
  assert.equal(emergency.emergencyCap,true)
  assert.equal(normal.emergencyCap,false)
  assert.deepEqual(emergency.cadence,{
    browserHz:30,submittedHz:26,pacerSkipsPerSecond:3,pacerSkipSharePct:10,otherUndrawnPerSecond:1
  })
  assert.equal(normal.cadence.submittedHz,28)
  assert.equal(normal.cadence.otherUndrawnPerSecond,0)
  assert(rec.groups.filter(g=>g.kind==='boundary').every(g=>g.cadence===null))
})

test('incomplete or inconsistent pacer counters do not falsely assign undrawn callbacks',()=>{
  const base={callbacks:22,rendered:20,capSkips:2}
  const windows=[row(base),row(base),row({...base,capSkips:null})]
  const [unobserved]=summarizeRides(json({...exportRow,windows,spikes:[]}))
  assert.deepEqual(unobserved.groups.find(g=>g.kind==='drive').cadence,{
    browserHz:22,submittedHz:20,pacerSkipsPerSecond:null,pacerSkipSharePct:null,otherUndrawnPerSecond:null
  })
  const broken=[row(base),row({...base,capSkips:10})]
  const [wrong]=summarizeRides(json({...exportRow,windows:broken,spikes:[]}))
  assert.equal(wrong.groups.find(g=>g.kind==='drive').cadence.pacerSkipsPerSecond,null)
})

test('v9 Chase FOV is presentation evidence, not a graphics setting boundary',async()=>{
  const {telemetryColumns,telemetrySpikeColumns,telemetryVersion,effectiveAA}=await import('../diagnostics/format.js')
  const template=Object.fromEntries(columns.map((k,i)=>[k,row({})[i]]))
  const fov=[630,634,641,649,650,652,661,667,668]
  const rows=fov.map((cameraFov10,i)=>pack(telemetryColumns,{
    ...template,cameraFov10,width:i<5?3014:2111,height:i<5?1393:975,renderViewportW:1194,renderViewportH:552,
    effectiveAA:effectiveAA.indexOf(i<7?'fxaa':'msaa+fxaa'),aaSamples:i<7?0:2,rendered:24,drawIntervals:24
  }))
  const spikeFields=Object.fromEntries(spikeColumns.map((k,i)=>[k,spike({window:3})[i]]))
  const body=[json([telemetryVersion,receipt,build,summary]),json(rows),json([pack(telemetrySpikeColumns,spikeFields)])].join('\n')
  const [report]=summarizeRides(body)
  assert.deepEqual(report.boundaries,[1,6,8])
  const steady=report.groups.find(g=>g.kind==='drive'&&g.atEnd.width===3014)
  assert.equal(steady.windows,4)
  assert.deepEqual(steady.cameraFovRange,{min:63.4,max:65})
  assert.equal(steady.atEnd.telemetry.cameraFov,65)
  assert.equal(report.largest[0].windowContext.atEnd.telemetry.cameraFov,64.9)
})
