import {areas,columns,devices,modes,phases,summaryColumns} from '../diagnostics/format.js'

const indices=names=>Object.fromEntries(names.map((name,i)=>[name,i]))
const W=indices(columns), S=indices(summaryColumns)
const fixed='view handling car network profile level reserve target ceiling width height aaSamples shake passLens weatherFx screenH screenW lightFx reflections shadowM scale autoTarget postFxAA ghostCars ghostMask'.split(' ')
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

function cohorts({windows}){
  const groups=new Map()
  let previous=null
  for(const row of windows){
    const w=name=>get(row,name)
    const shape=fixed.map(w), conditions=weather.map(w)
    const observed=w('phase')===drive&&w('mode')===cityPass&&w('area')===violet&&w('direction')===1&&
      w('peers')===0&&w('screenW')>w('screenH')&&w('screenH')>0&&w('width')>0&&w('height')>0&&
      w('drawIntervals')>0&&w('callbacks')>0&&w('driveMs')>0&&w('windowMs')>0&&w('hiddenMs')===0&&
      shape.every(valid)&&conditions.every(n=>valid(n)&&n<=100)
    // Settings at sample end only. Exclude the first, dirty or changed
    // window rather than assuming it used the photographed end state.
    const key=observed?JSON.stringify([shape,conditions.map(n=>Math.floor(n/10))]):null
    const steady=key&&previous?.key===key&&previous.seq===w('adaptSeq')&&valid(w('adaptSeq'))&&w('modeTransitions')===0
    previous={key,seq:w('adaptSeq')}
    if(!steady||!valid(w('climb'))||!valid(w('kmh'))||w('kmh')<30)continue
    if(!groups.has(key))groups.set(key,{shape,weatherDeciles:conditions.map(n=>Math.floor(n/10)),bins:new Map()})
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

export function compareVioletPair(rides,fixedOutside=new Set()){
  if(rides.length!==2)throw new Error('Provide exactly two v8 recordings for --compare-violet')
  const [a,b]=rides, meta=r=>['platform','installed','dpr100'].map(k=>r.summary[S[k]])
  const ma=meta(a),mb=meta(b),builds=[a.build,b.build]
  if(ma[0]!==iOS||ma[1]!==1||!valid(ma[2])||ma[2]===0||ma.some((n,i)=>n!==mb[i]))
    return {builds,status:'different-or-unverified-iOS-stage',matches:[]}
  const before=cohorts(a),after=cohorts(b),matches=[]
  for(const [k,left] of before){
    const right=after.get(k)
    if(!right)continue
    const paired=[...left.bins.keys()].filter(bin=>right.bins.has(bin))
    if(!paired.length)continue
    const [oldRows,nextRows]=[left,right].map(side=>paired.flatMap(bin=>side.bins.get(bin)))
    const duration=r=>r.reduce((n,w)=>n+get(w,'driveMs'),0)
    const [old,next]=[metrics(oldRows,fixedOutside.has(a.build)),metrics(nextRows,fixedOutside.has(b.build))]
    const sufficient=paired.length>=3&&Math.min(duration(oldRows),duration(nextRows))>=floorMs
    const diffs=paired.map(bin=>{
      const aa=metrics(left.bins.get(bin),false),bb=metrics(right.bins.get(bin),false)
      return [bb.drawFps-aa.drawFps,bb.callbackHz-aa.callbackHz]
    })
    matches.push({settings:Object.fromEntries(fixed.map((name,i)=>[name,left.shape[i]])),weatherDeciles:left.weatherDeciles,
      stationSpeedBins:paired.length,status:sufficient?'descriptive-match':'insufficient-overlap',before:old,after:next,
      medianPairedBinDelta:sufficient?{drawFps:median(diffs.map(x=>x[0])),callbackHz:median(diffs.map(x=>x[1]))}:null})
  }
  matches.sort((x,y)=>Math.min(y.before.driveSeconds,y.after.driveSeconds)-Math.min(x.before.driveSeconds,x.after.driveSeconds))
  return {builds,status:matches.some(x=>x.status==='descriptive-match')?'descriptive-match':'insufficient-overlap',
    note:'Fixed surface only. Matched bins do not control thermal state. Outside is not GPU time; missing timer or zero busy fences do not rule out GPU/compositor work.',
    matches}
}
