// Offline triage of v8/v9 extended ride logs. Emit only allowlisted fields.
import {open} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {newSpikeEvidence,recordSpikeEvidence} from './ride-spike-evidence.mjs'
import {compareVioletPair} from './violet-ride-compare.mjs'
import {areas,columns,devices,limit,links,maxSpikes,maxWindows,modes,phases,profiles,spikeColumns,summaryColumns,version,telemetryVersion,rideSchema,telemetryColumns,telemetrySpikeColumns,timingStages,layoutOrientations,screenOrientations,actualProfiles,requestedAA,effectiveAA,pcTiers,inputModes,inputEvents,effectBits,pcBits,views} from '../diagnostics/format.js'

const keys=columns=>Object.fromEntries(columns.map((name,i)=>[name,i]))
const windowKey=keys(telemetryColumns), spikeKey=keys(telemetrySpikeColumns), summaryKey=keys(summaryColumns)
const value=v=>v===null||Number.isSafeInteger(v)&&Math.abs(v)<=99999999999
const row=(values,fields)=>Array.isArray(values)&&values.length===fields.length&&values.every(value)
const table=(values,fields,min,max)=>Array.isArray(values)&&values.length>=min&&values.length<=max&&values.every(values=>row(values,fields))
const buildId=s=>typeof s==='string'&&/^(?:local|[0-9a-f]{7,12})$/.test(s)
const decode=s=>typeof s==='string'?JSON.parse(s):s
const maxBytes=6*limit+65536
const rounded=n=>Math.round(10*n)/10
const tenths=n=>n===null?null:n/10
// These are same-callback buckets, not a sum of independent window peaks.
// Leave bad or incomplete readings unknown rather than inventing a cause.
const unassigned=(total,sim,submit,hud)=>{
  if([total,sim,submit,hud].some(n=>!Number.isFinite(n)||n<0)||total<=0)return null
  const rest=total-sim-submit-hud
  return rest>=0?tenths(rest):rest>=-2?0:null
}

const hz=(n,ms)=>ms>0?rounded(1000*n/ms):null
const bad=()=>{throw new Error('Expected bounded v8/v9 ride NDJSON or a local D1 result export')}

function readRides(source){
  if(Buffer.byteLength(source)>maxBytes)bad()
  let doc
  try{doc=JSON.parse(source)}catch{
    const lines=source.trim().split(/\r?\n/)
    if(lines.length!==3)bad()
    const [meta,windows,spikes]=lines.map(decode)
    if(!Array.isArray(meta)||meta.length!==4)bad()
    return [{version:meta[0],build:meta[2],summary:meta[3],windows,spikes}]
  }
  // D1 CLI uses [{results: [...]}]; the API has an additional result wrapper.
  const entries=doc?.result??doc
  const top=Array.isArray(entries)?entries:[entries]
  if(top.length>5)bad()
  return top.flatMap(entry=>Array.isArray(entry?.results)?entry.results:[entry])
}

function checked(entry){
  const schema=rideSchema(entry?.version)
  if(!schema||!buildId(entry.build))bad()
  const summary=decode(entry.summary), windows=decode(entry.windows), spikes=decode(entry.spikes)
  if(!row(summary,schema.summaryColumns)||!table(windows,schema.columns,1,maxWindows)||!table(spikes,schema.spikeColumns,0,maxSpikes))bad()
  return {version:entry.version,build:entry.build,summary,windows,spikes}
}

const positive=n=>Number.isSafeInteger(n)&&n>0
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0?n:null
const viewport=(width,height)=>positive(width)&&positive(height)?
  {width,height,orientation:width===height?'square':width>height?'landscape':'portrait'}:null
const mask=(keys,n)=>Number.isSafeInteger(n)&&n>=0?keys.filter((_,i)=>Math.floor(n/2**i)%2===1):null
const flag=n=>n===1?true:n===0?false:null
const extraContext=w=>({
  orientation:layoutOrientations[w('layoutOrientation')]??null,screenOrientation:screenOrientations[w('screenOrientation')]??null,
  renderViewport:viewport(w('renderViewportW'),w('renderViewportH')),visualViewport:viewport(w('visualViewportW'),w('visualViewportH')),
  visualScale:w('visualScale100')==null?null:w('visualScale100')/100,dpr:w('dprNow100')==null?null:w('dprNow100')/100,
  adaptiveQuality:flag(w('adaptiveEnabled')),actualProfile:actualProfiles[w('actualProfile')]??null,
  requestedAA:requestedAA[w('requestedAA')]??null,effectiveAA:effectiveAA[w('effectiveAA')]??null,
  requestedResolutionPct:w('requestedScale100')??null,pcTier:pcTiers[w('pcTier')]??null,
  activePcFeatures:mask(pcBits,w('pcBits')),activeEffects:mask(effectBits,w('effectBits')),gpuProbes:flag(w('gpuProbes')),
  cameraFov:tenths(w('cameraFov10')??null),inputMode:inputModes[w('inputMode')]??null
})
const context=w=>({
  phase:phases[w('phase')]??null, mode:modes[w('mode')]??null, route:areas[w('area')]??null,
  direction:w('direction')===1?'downhill':w('direction')===-1?'uphill':null,
  view:views[w('view')]??null, profile:profiles[w('profile')]??null,
  level:w('level'), reserve:w('reserve'), targetFps:w('target'), ceilingFps:w('ceiling'),
  width:w('width'), height:w('height'), msaa:w('aaSamples'), postFxAA:w('postFxAA'),
  // Despite their legacy names, these two fields store innerWidth/innerHeight.
  // The actual drawing buffer can stay fixed independently of the layout.
  layoutViewport:viewport(w('screenW'),w('screenH')),
  weather:[['rain',w('rain')],['fog',w('fog')],['snow',w('snow')],['storm',w('storm')]]
    .filter(([,n])=>n>0).map(([name])=>name).join('+')||(w('rain')===null?null:'clear'),
  ...(w('layoutOrientation')!==undefined?{telemetry:extraContext(w)}:{})
})
const totals={
  windowMs:'windowMs',driveMs:'driveMs',drawIntervals:'drawIntervals',callbacks:'callbacks',
  intentionalSkips:'capSkips',gaps50Plus:'long50',queueChecks:'queueChecks',queueBusy:'queueBusy',
  hiddenMs:'hiddenMs',paced30Ms:'capMs'
}
const peaks={
  maxDrawGapMs:'maxGapMs',worstWindowP95Ms:'p95',callbackGapMaxMs:'callbackMax',callbackLateMaxMs:'lateMax',
  submitPeakMs:'submitMax10',simulationPeakMs:'simMax10',hudPeakMs:'hudMax10',
  callbackWorkPeakMs:'frameWorkMax10',otherWorkPeakMs:'otherWorkMax10',
  outsideGameReportedPeakMs:'outsideFrameMax10',gpuSamplePeakMs:'gpu10'
}

// There is no field in v8 for the old ping's source. Neither Global mode
// nor a recent pose can prove that a legacy value came from a player.
function windowCoverage(w){
  if(w('hiddenMs')>0)return 'includes-hidden-time'
  if(w('drawIntervals')>0)return 'draw-intervals'
  if(w('rendered')>0)return 'draw-without-interval'
  if(w('callbacks')>0)return 'callbacks-without-draw'
  if(w('callbacks')===0&&w('drawIntervals')===0)return 'no-callbacks'
  return 'unknown'
}
function takeRtt(samples,ping,fresh){
  if(Number.isSafeInteger(ping)&&ping>0){
    if(fresh){
      samples.fresh++
      samples.minMs=Math.min(samples.minMs??ping,ping)
      samples.maxMs=Math.max(samples.maxMs??ping,ping)
    }else samples.legacyAmbiguous++
  }else samples.missing++
}

// A partially observed sum is not a measured zero or a complete total.
const addCounter=(sum,n)=>sum!==null&&Number.isSafeInteger(n)&&n>=0?sum+n:null
function takeTransport(buckets,w){
  // "peers" counts drivers with a recent usable pose at the window end.
  // It is not a roster or the number of packet recipients.
  const n=w('peers'), peers=Number.isSafeInteger(n)&&n>=0?n:null
  if(!buckets.has(peers))buckets.set(peers,{
    recentPeersAtEnd:peers,windows:0,windowMs:0,transportSent:0,movementQueueSkips:0
  })
  const b=buckets.get(peers)
  b.windows++
  b.windowMs=addCounter(b.windowMs,w('windowMs'))
  b.transportSent=addCounter(b.transportSent,w('sent'))
  b.movementQueueSkips=addCounter(b.movementQueueSkips,w('skipped'))
}

function takeCadence(c,w){
  c.ms=addCounter(c.ms,w('windowMs'))
  c.callbacks=addCounter(c.callbacks,w('callbacks'))
  c.submitted=addCounter(c.submitted,w('rendered'))
  c.skips=addCounter(c.skips,w('capSkips'))
}

function cadenceOf(group){
  const {ms,callbacks,submitted,skips}=group.cadence
  // A transition, hidden time, or missing counter cannot establish that
  // the browser supplied a callback that the game's pacer could have used.
  if(group.kind!=='drive'||group.coverage==='includes-hidden-time'||
    !(ms>0&&callbacks>0))return null
  const accounted=submitted!==null&&skips!==null&&submitted+skips<=callbacks
  return {
    browserHz:hz(callbacks,ms),
    submittedHz:submitted===null?null:hz(submitted,ms),
    pacerSkipsPerSecond:accounted?hz(skips,ms):null,
    pacerSkipSharePct:accounted?rounded(100*skips/callbacks):null,
    otherUndrawnPerSecond:accounted?hz(callbacks-submitted-skips,ms):null
  }
}

function triage({version:wireVersion,build,summary,windows,spikes},fixedOutside,freshPeerBuilds,top){
  let prior
  const s=name=>summary[summaryKey[name]]
  const layoutViewportAtStart=viewport(s('viewportW'),s('viewportH'))
  const trustedOutside=fixedOutside.has(build),fresh=freshPeerBuilds.has(build)
  const groups=new Map(), boundaries=[]
  const states=windows.map((values,index)=>{
    const w=name=>values[windowKey[name]]
    const info=context(w), network=links[w('network')]??null, coverage=windowCoverage(w)
    const emergencyCap=w('autoCap')===1?true:w('autoCap')===0?false:null
    // Chase FOV is a continuous presentation signal (speed/drift), not
    // a change in the renderer's settings. Keep it in the emitted evidence.
    const {cameraFov,...settings}=info.telemetry??{}
    const stable=info.telemetry?{...info,telemetry:settings}:info
    const id=JSON.stringify([stable,network,emergencyCap])
    const adaptSeq=w('adaptSeq')
    const boundary=!prior||prior.id!==id||prior.adaptSeq!==adaptSeq||w('modeTransitions')>0||w('hiddenMs')>0
    const layoutViewportAtPriorSample=prior?prior.layoutViewport:layoutViewportAtStart
    const layoutChangedSincePriorSample=layoutViewportAtPriorSample&&info.layoutViewport?
      layoutViewportAtPriorSample.width!==info.layoutViewport.width||layoutViewportAtPriorSample.height!==info.layoutViewport.height:null
    prior={id,adaptSeq,layoutViewport:info.layoutViewport}
    if(boundary)boundaries.push(index+1)
    const kind=boundary?'boundary':info.phase==='drive'?'drive':'non-drive'
    const key=kind+'|'+coverage+'|'+id
    if(!groups.has(key))groups.set(key,{kind,atEnd:info,network,coverage,emergencyCap,windows:0,
      cadence:{ms:0,callbacks:0,submitted:0,skips:0},transportByRecentPeers:new Map(),
      outsidePerCallbackPeakMs:null,peerRttMs:{fresh:0,missing:0,legacyAmbiguous:0,minMs:null,maxMs:null}})
    const group=groups.get(key)
    group.windows++
    if(info.telemetry){
      group.atEnd=info
      group.cameraFovRange??=null
      if(Number.isFinite(cameraFov)){
        const range=group.cameraFovRange
        group.cameraFovRange={min:Math.min(range?.min??cameraFov,cameraFov),max:Math.max(range?.max??cameraFov,cameraFov)}
      }
    }
    takeCadence(group.cadence,w)
    takeRtt(group.peerRttMs,w('ping'),fresh)
    takeTransport(group.transportByRecentPeers,w)
    const outside=w('outsideFrameMax10')
    if(trustedOutside&&w('drawIntervals')>0&&outside!==null&&outside>=0)
      group.outsidePerCallbackPeakMs=Math.max(group.outsidePerCallbackPeakMs??0,tenths(outside))
    for(const [label,field] of Object.entries(totals))group[label]=(group[label]??0)+(w(field)??0)
    for(const [label,field] of Object.entries(peaks)){
      const n=w(field)
      if(n!==null&&(field!=='outsideFrameMax10'||w('drawIntervals')>0)){
        group[label]=Math.max(group[label]??0,field.endsWith('10')?tenths(n):n)
      }else group[label]??=null
    }
    return {kind,atEnd:info,network,coverage,layoutViewportAtPriorSample,layoutChangedSincePriorSample}
  })
  const extra=wireVersion===telemetryVersion?(()=>{
    const stages=Object.fromEntries(timingStages.map(k=>[k,{totalMs:null,maxMs:null}]))
    const counts={draws:0,skips:0,other:0,orientationChanges:0,resizeEvents:0}
    const events=Object.fromEntries(inputEvents.map(k=>[k,0]))
    const input={peakHeld:null,peakTouchContacts:null,windowsWithManualDrive:0,windowsWithGasLock:0}
    const external={hud:{count:0,totalMs:0,maxMs:0},resize:{count:0,totalMs:0,maxMs:0}}
    for(const values of windows){
      const w=k=>values[windowKey[k]]
      for(const [key,field] of [['draws','timedDraws'],['skips','timedSkips'],['other','timedOther'],['orientationChanges','orientationChanges'],['resizeEvents','resizeEvents']])counts[key]=addCounter(counts[key],w(field))
      for(const k of inputEvents)events[k]=addCounter(events[k],w(k))
      for(const [name,field] of [['peakHeld','heldInputs'],['peakTouchContacts','touchContacts']])if(Number.isFinite(w(field)))input[name]=Math.max(input[name]??0,w(field))
      input.windowsWithManualDrive+=+(w('manualDrive')===1);input.windowsWithGasLock+=+(w('gasLock')===1)
      for(const k of timingStages){const total=w(k+'Total10'),peak=w(k+'Max10'),out=stages[k]
        if(Number.isFinite(total)&&total>=0)out.totalMs=(out.totalMs??0)+total/10
        if(Number.isFinite(peak)&&peak>=0)out.maxMs=Math.max(out.maxMs??0,peak/10)
      }
      for(const [name,prefix] of [['hud','externalHud'],['resize','externalResize']]){const e=external[name];e.count=addCounter(e.count,w(prefix+'Count'));e.totalMs=w(prefix+'Total10')==null||e.totalMs===null?null:e.totalMs+w(prefix+'Total10')/10;e.maxMs=w(prefix+'Max10')==null||e.maxMs===null?null:Math.max(e.maxMs,w(prefix+'Max10')/10)}
    }
    for(const a of Object.values(stages))if(a.totalMs!==null)a.totalMs=rounded(a.totalMs)
    return {counts,stages,external,events,input,note:'Wall-clock checkpoints; no GPU duration inferred from submission or external wait. Aggregates include only callbacks observed by the recorder.'}
  })():undefined
  const retainedSpikeEvidence=newSpikeEvidence()
  const largest=spikes.map(values=>{
    const p=name=>values[spikeKey[name]], i=p('window')
    const sample=Number.isSafeInteger(i)&&i>=0&&i<windows.length?windows[i]:null
    const timingEvidence=recordSpikeEvidence(retainedSpikeEvidence,p,sample?name=>sample[windowKey[name]]:null,trustedOutside)
    const buckets=use=>['work10','sim10','submit10','hud10'].map(name=>
      p(use?'prev'+name[0].toUpperCase()+name.slice(1):name))
    const [before,after]=[buckets(true),buckets(false)]

    return {
      window:Number.isSafeInteger(i)&&i>=0&&i<states.length?i+1:null,
      atMsFromStart:nonnegative(p('ms')),timingEvidence,
      windowContext:states[i]??null, mode:modes[p('mode')]??null, route:areas[p('area')]??null,
      level:p('level'), targetFps:p('target'), gapMs:tenths(p('gap10')), intentionalSkips:p('skips'),
      drawCalls:nonnegative(p('draws')), triangles:nonnegative(p('triangles')),
      outsideGameReportedMs:tenths(p('outsideFrame10')),
      outsidePerCallbackMs:trustedOutside?tenths(p('outsideFrame10')):null, callbackLateMs:tenths(p('late10')),
      submitMs:[tenths(before[2]),tenths(after[2])],
      simulationMs:[tenths(before[1]),tenths(after[1])],
      hudMs:[tenths(before[3]),tenths(after[3])],
      callbackWorkMs:[tenths(before[0]),tenths(after[0])],
      unassignedCallbackMs:[unassigned(...before),unassigned(...after)],
      ...(wireVersion===telemetryVersion?{drawTelemetry:{orientation:layoutOrientations[p('layoutOrientation')]??null,
        renderViewport:viewport(p('renderViewportW'),p('renderViewportH')),dpr:p('dprNow100')==null?null:p('dprNow100')/100,
        adaptiveQuality:flag(p('adaptiveEnabled')),actualProfile:actualProfiles[p('actualProfile')]??null,effectiveAA:effectiveAA[p('effectiveAA')]??null,
        activePcFeatures:mask(pcBits,p('pcBits')),stages:Object.fromEntries(['previous','skipped','current'].map(prefix=>[prefix,
          Object.fromEntries(timingStages.map(k=>[k,tenths(p(prefix+'_'+k+'10')??null)]))]))}}:{})
    }
  }).sort((a,b)=>(b.gapMs??-1)-(a.gapMs??-1)).slice(0,top)
  return {
    ...(extra?{telemetry:extra}:{}),
    build, platform:devices[s('platform')]??null, installed:s('installed')===null?null:s('installed')===1, durationMs:s('durationMs'),
    layoutViewportAtStart,dprAtStart:positive(s('dpr100'))?s('dpr100')/100:null,
    layoutViewportAccounting:wireVersion===telemetryVersion?'CSS layout, visual and render viewports at window ends; spike orientation sampled at its draw':"CSS layout viewport at start and window ends; each spike's orientation was not recorded",
    outsideAccounting:trustedOutside?'per-callback':'unverified; capped outside values may include skipped callback work',
    latencyAccounting:fresh?'fresh peer RTT only':'unverified; v8 ping may be a room-server heartbeat, a stale RTT or absent',
    boundaries,
    groups:[...groups.values()].map(g=>({...g,cadence:cadenceOf(g),transportByRecentPeers:[...g.transportByRecentPeers.values()],drawFps:hz(g.drawIntervals,g.driveMs),
      callbackHz:g.callbacks>0&&g.coverage!=='includes-hidden-time'?hz(g.callbacks,g.windowMs):null})),
    retainedSpikeEvidence,largest
  }
}

function readChecked(text){
  let reads
  try{
    reads=readRides(text)
    if(!reads.length||reads.length>5)bad()
    reads=reads.map(checked)
  }catch{bad()}
  return reads
}
export function summarizeRides(text,{fixedOutside=new Set(),freshPeerBuilds=new Set(),top=8}={}){
  return readChecked(text).map(ride=>triage(ride,fixedOutside,freshPeerBuilds,top))
}

const help='Usage: node scripts/ride-summary.mjs [--outside-fixed-build BUILD] [--fresh-peer-build BUILD] [--top 0..256] [--compare-violet | --compare-violet-policy [--confirmed-matching-graphics]] INPUT...'
async function main(args){
  const paths=[],fixedOutside=new Set(),freshPeerBuilds=new Set()
  let top=8,compareViolet=null,confirmedSettings=false
  for(let i=0;i<args.length;i++){
    const arg=args[i]
    if(arg==='--help'){console.log(help);return}
    if(arg==='--outside-fixed-build'||arg==='--fresh-peer-build'){
      const id=args[++i]
      if(!buildId(id)||id==='local')throw new Error('Use an exact published build ID')
      const builds=arg==='--outside-fixed-build'?fixedOutside:freshPeerBuilds
      builds.add(id)
    }else if(arg==='--top'){
      const n=args[++i]
      if(!/^[0-9]{1,3}$/.test(n)||Number(n)>maxSpikes)throw new Error('Expected --top from 0 to 256')
      top=Number(n)
    }else if(arg==='--compare-violet'||arg==='--compare-violet-policy'){
      if(compareViolet)throw new Error('Choose one Violet comparison mode')
      compareViolet=arg
    }else if(arg==='--confirmed-matching-graphics')confirmedSettings=true
    else if(arg.startsWith('--'))throw new Error(help)
    else paths.push(arg)
  }
  if(!paths.length||(confirmedSettings&&compareViolet!=='--compare-violet-policy'))throw new Error(help)
  const result=[]
  for(const [i,path] of paths.entries()){
    try{
      const f=await open(path,'r')
      try{
        const info=await f.stat()
        if(!info.isFile()||info.size>maxBytes)bad()
        const input=await f.readFile('utf8')
        result.push(...(compareViolet?readChecked(input):summarizeRides(input,{fixedOutside,freshPeerBuilds,top})))
      }finally{await f.close()}
    }catch{throw new Error('Input '+(i+1)+' could not be read as a bounded v8/v9 ride export')}
  }
  console.log(JSON.stringify(compareViolet?compareVioletPair(result,fixedOutside,compareViolet==='--compare-violet-policy',confirmedSettings):result,null,2))
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
}
