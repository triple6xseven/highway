import {areas,columns,devices,modes,phases,summaryColumns} from '../diagnostics/format.js'

const indices=names=>Object.fromEntries(names.map((name,i)=>[name,i]))
const W=indices(columns), S=indices(summaryColumns)
const fixed='view handling car network profile level reserve target ceiling width height aaSamples shake passLens weatherFx screenH screenW lightFx reflections shadowM scale autoTarget postFxAA ghostCars ghostMask'.split(' ')
// At maximum pressure, hold all other recorded visual settings fixed.
const controls=fixed.filter(k=>!['reserve','target','width','height'].includes(k)).concat('valleyM','roadM','cityM')
const weather='rain fog snow storm'.split(' ')
const floorMs=8000
const get=(row,name)=>row[W[name]]
const iOS=devices.indexOf('ios'), drive=phases.indexOf('drive'), cityPass=modes.indexOf('cityPass'), violet=areas.indexOf('Violet Fang')
const rounded=n=>Math.round(n*10)/10
const median=values=>{
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y), n=a.length
  return n?rounded((a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2):null
}
const meanRate=(n,ms)=>ms>0?rounded(1000*n/ms):null
const valid=n=>Number.isSafeInteger(n)&&n>=0

function cohorts({windows},policy){
  const groups=new Map()
  let previous=null
  for(const row of windows){
    const w=name=>get(row,name)
    const shape=fixed.map(w), conditions=weather.map(w)
    const inputs=policy?controls.map(w):shape
    const end=w('ms'),cap=w('capMs')
    const eligiblePolicy=!policy||w('autoTarget')===1&&w('ceiling')===0&&w('level')===4&&
      w('screenW')>=730&&w('screenW')/w('screenH')>=1.55&&[0,30].includes(w('target'))&&
      w('autoCap')===+(w('target')===30)&&valid(end)&&valid(cap)&&cap<=w('driveMs')&&inputs.every(valid)
    const observed=eligiblePolicy&&w('phase')===drive&&w('mode')===cityPass&&w('area')===violet&&w('direction')===1&&
      w('peers')===0&&w('screenW')>w('screenH')&&w('screenH')>0&&w('width')>0&&w('height')>0&&
      w('drawIntervals')>0&&w('callbacks')>0&&w('driveMs')>0&&w('windowMs')>0&&w('hiddenMs')===0&&
      shape.every(valid)&&conditions.every(n=>valid(n)&&n<=100)
    // Settings at sample end only. Exclude the first, dirty or changed
    // window rather than assuming it used the photographed end state.
    const weatherDeciles=conditions.map(n=>Math.floor(n/10))
    const sample=observed?JSON.stringify(policy?[shape,inputs,weatherDeciles]:[shape,weatherDeciles]):null
    // ms and windowMs are both rounded integers. An Orbit/capture gap
    // or a viewport/quality transition cannot label a full steady window.
    const continuous=!policy||valid(previous?.end)&&Math.abs(end-w('windowMs')-previous.end)<=2
    const steady=sample&&previous?.sample===sample&&previous.seq===w('adaptSeq')&&continuous&&valid(w('adaptSeq'))&&w('modeTransitions')===0
    previous={sample,seq:w('adaptSeq'),end}
    if(!steady||!valid(w('climb'))||!valid(w('kmh'))||w('kmh')<30)continue
    const key=policy?JSON.stringify([inputs,weatherDeciles]):sample
    if(!groups.has(key))groups.set(key,{inputs,weatherDeciles,bins:new Map()})
    const {bins}=groups.get(key)
    const bin=Math.floor(w('climb')/150)+'/'+Math.floor(w('kmh')/20)
    if(!bins.has(bin))bins.set(bin,[])
    bins.get(bin).push(row)
  }
  return groups
}
function metrics(rows,outsideKnown){
  const sum=name=>rows.reduce((n,r)=>n+(get(r,name)??0),0)
  const sumMeasured=name=>rows.every(r=>valid(get(r,name)))?sum(name):null
  const med=name=>median(rows.map(r=>get(r,name)).filter(valid))
  const medMs=name=>{const n=med(name);return n===null?null:rounded(n/10)}
  const driveMs=sum('driveMs'),windowMs=sum('windowMs')
  const gpu=rows.map(r=>get(r,'gpu10')).filter(n=>n>0).map(n=>n/10)
  return {windows:rows.length,driveSeconds:rounded(driveMs/1000),
    drawFps:meanRate(sum('drawIntervals'),driveMs),callbackHz:meanRate(sum('callbacks'),windowMs),
    intentionalSkips:sumMeasured('capSkips'),longGaps50Plus:sumMeasured('long50'),medianWindowP95Ms:med('p95'),
    medianWindowPeakCallbackWorkMs:medMs('frameWorkMax10'),medianWindowPeakSubmissionMs:medMs('submitMax10'),
    medianWindowPeakOutsideMs:outsideKnown?medMs('outsideFrameMax10'):null,
    latestGpuTimerWindows:gpu.length,medianLatestGpuTimerMs:median(gpu),
    fenceChecks:sumMeasured('queueChecks'),fenceBusy:sumMeasured('queueBusy')}
}

function surfaceExposure(rows){
  const surfaces=new Map()
  for(const row of rows){
    const [width,height,reserve,target]=['width','height','reserve','target'].map(k=>get(row,k))
    const key=JSON.stringify([width,height,reserve,target])
    if(!surfaces.has(key))surfaces.set(key,{width,height,reserve,target,windows:0,driveMs:0,pacedMs:0})
    const s=surfaces.get(key)
    s.windows++
    s.driveMs+=get(row,'driveMs')
    s.pacedMs+=get(row,'capMs')
  }
  return [...surfaces.values()].sort((a,b)=>b.driveMs-a.driveMs).map(({driveMs,pacedMs,...s})=>({
    ...s,pixels:s.width*s.height,driveSeconds:rounded(driveMs/1000),paced30Seconds:rounded(pacedMs/1000)
  }))
}

export function compareVioletPair(rides,fixedOutside=new Set(),policy=false,confirmedSettings=false){
  if(rides.length!==2)throw new Error('Provide exactly two v8 recordings for a Violet comparison')
  const [a,b]=rides, meta=r=>['platform','installed','dpr100'].map(k=>r.summary[S[k]])
  const ma=meta(a),mb=meta(b),builds=[a.build,b.build]
  if(ma[0]!==iOS||ma[1]!==1||!valid(ma[2])||ma[2]===0||ma.some((n,i)=>n!==mb[i]))
    return {builds,status:'different-or-unverified-iOS-stage',matches:[]}
  const before=cohorts(a,policy),after=cohorts(b,policy),matches=[]
  for(const [k,left] of before){
    const right=after.get(k)
    if(!right)continue
    const paired=[...left.bins.keys()].filter(bin=>right.bins.has(bin))
    if(!paired.length)continue
    const [oldRows,nextRows]=[left,right].map(side=>paired.flatMap(bin=>side.bins.get(bin)))
    const duration=r=>r.reduce((n,w)=>n+get(w,'driveMs'),0)
    const [old,next]=[metrics(oldRows,fixedOutside.has(a.build)),metrics(nextRows,fixedOutside.has(b.build))]
    const sufficient=paired.length>=3&&Math.min(duration(oldRows),duration(nextRows))>=floorMs
    if(policy){
      old.surfaceExposure=surfaceExposure(oldRows)
      next.surfaceExposure=surfaceExposure(nextRows)
    }
    const diffs=paired.map(bin=>{
      const aa=metrics(left.bins.get(bin),false),bb=metrics(right.bins.get(bin),false)
      return [bb.drawFps-aa.drawFps,bb.callbackHz-aa.callbackHz]
    })
    matches.push({settings:Object.fromEntries((policy?controls:fixed).map((name,i)=>[name,left.inputs[i]])),weatherDeciles:left.weatherDeciles,
      stationSpeedBins:paired.length,status:sufficient?'descriptive-match':'insufficient-overlap',before:old,after:next,
      medianPairedBinDelta:sufficient&&(!policy||confirmedSettings)?{drawFps:median(diffs.map(x=>x[0])),callbackHz:median(diffs.map(x=>x[1]))}:null})
  }
  matches.sort((x,y)=>Math.min(y.before.driveSeconds,y.after.driveSeconds)-Math.min(x.before.driveSeconds,x.after.driveSeconds))
  return {builds,status:matches.some(x=>x.status==='descriptive-match')?'descriptive-match':'insufficient-overlap',
    ...(policy?{selectedGraphicsEvidence:confirmedSettings?
      'operator confirmed the same device, Adaptive Quality on and unchanged selected graphics':
      'Adaptive Quality and all custom options are not recorded; equality is unverified and paired deltas are withheld'}:{}),
    note:(policy?'Auto at maximum pressure; actual surface and pace are outcomes. This is observational, not proof of a policy change. ':
      'Fixed surface only. ')+'Matched bins do not control thermal state. Outside is not GPU time; missing timer or zero busy fences do not rule out GPU/compositor work.',
    matches}
}
