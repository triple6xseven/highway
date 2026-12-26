import {areas,changes,controls,links,modes,phases,profiles,views,columns,summaryColumns,spikeColumns,
  version,telemetryVersion,rideSchema,timingStages,layoutOrientations,screenOrientations,actualProfiles,requestedAA,effectiveAA,pcTiers,inputModes,inputEvents,effectBits,pcBits,endpoint,maxWindows,maxSpikes,limit} from '../diagnostics/format.js'
import {RideStages} from './ride-stages.js'
import {rideDevice,deviceCode,deviceLabel} from '../diagnostics/device.js'

const tenths=x=>Number.isFinite(x)?Math.round(10*x):null
const percent=x=>Math.round((x||0)*100)
const ordinal=(keys,value)=>{const n=keys.indexOf(value);return n<0?null:n}
const layoutOrientation=(w,h)=>w>0&&h>0?ordinal(layoutOrientations,w===h?'square':w>h?'landscape':'portrait'):null
const bitset=(keys,source)=>source&&keys.every(k=>typeof source[k]==='boolean')?keys.reduce((bits,k,i)=>bits+(source[k]?2**i:0),0):null
const bool=x=>typeof x==='boolean'?+x:null
const aaMode=report=>report.effectiveAA??(report.aa==='none'?'none':report.samples>0?'msaa+fxaa':report.aa?'fxaa':null)
const size100=x=>Number.isFinite(x)?Math.round(x*100):null
function liveRenderState(report={},settings={}){
  const [w,h]=report.renderViewport??[]
  return [layoutOrientation(innerWidth,innerHeight),w,h,size100(devicePixelRatio),bool(report.adaptiveQuality),
    ordinal(actualProfiles,settings.graphics?.saver?'saver':report.graphicsPreset),ordinal(effectiveAA,aaMode(report)),bitset(pcBits,report)]
}
const code=x=>x==='display'?0:x
const integer=n=>n==='500+'?500:Number.isFinite(n)?Math.min(99999999999,Math.max(-99999999999,Math.round(n))):null
const packet=(keys,values)=>{
  if(keys.length!==values.length)throw Error('Ride format mismatch')
  return JSON.stringify(values.map(integer))
}
function reset(signal){
  signal.chunks=signal.faces=signal.deck=signal.lights=signal.sky=0
  signal.ghosts=signal.mask=signal.buildMs=signal.peakBuild=signal.ghostMs=signal.ghostPrep=signal.carMs=0
}
function mode(g,slide=false){
  return g.city?g.player.ridge?'cityPass':'city':g.course?'downhill':slide?'drift':'highway'
}

// Detailed capture is opt-in. The hot path writes into counters and one
// high-water mark. Serialize one short numeric line per second. Reserving
// room for the worst frames keeps the upload below a single D1 row.
export class RideTrace{
  rows=[]
  spikes=[]
  graphicsTransitions=[]
  sawPc=false
  bytes=0
  capSkips=0
  losses=0
  underruns=0
  signal={}
  worst=new Float64Array(spikeColumns.length)
  last=0
  drawAt=0
  priorWork=0
  between=0
  outside=0
  hiddenAt=0
  priorSim=0
  priorDraw=0
  priorHud=0
  currentSim=0
  constructor(now,read,session,times,device,probeGpu=false,wireVersion=version){
    this.begin=this.at=now
    this.schema=rideSchema(wireVersion)
    if(!this.schema)throw Error('Unsupported ride wire version')
    this.telemetry=wireVersion===telemetryVersion
    this.timing=new RideStages(now,this.telemetry)
    this.lastOrientation=this.telemetry?layoutOrientation(innerWidth,innerHeight):null
    this.orientationChanges=this.resizeEvents=0
    if(this.telemetry)this.events=new Uint32Array(inputEvents.length)
    // Reuse existing geometry stopwatch, now also available in v9 aggregates.
    this.signal.timing=this.timing
    this.read=read
    this.session=session
    this.times=times
    this.device=device
    this.probeGpu=probeGpu
    reset(this.signal)
    const {transport,audio,extra}=read(now,true)
    this.site=extra.area
    this.slide=extra.slide
    this.upload=extra.report?.cityStream?.uploadedBytes||0
    this.sent=transport.sent
    this.skipped=transport.skipped
    this.previousUnderruns=audio?.underruns||0
    this.clearWindow()
  }
  clearWindow(){
    this.times.bins.fill(0)
    this.times.count=this.times.long=this.times.ms=this.times.peak=0
    this.checks=this.busy=this.frames=this.maxCallback=this.maxLate=0
    this.peakSim=this.peakDraw=this.peakHud=this.draws=this.skips=this.capped=0
    this.totalTicks=this.peakTicks=this.peakCalls=this.peakFaces=this.peakAt=0
    this.work=this.otherWork=this.free=this.hiddenMs=0
    this.chunks=this.faces=this.lights=this.deck=this.sky=this.ghostCars=this.mask=0
    this.carMs=this.ghostMs=this.ghostPrep=this.buildMs=this.peakBuild=this.transitions=0
  }
  noteOrientation(){
    if(!this.telemetry)return
    const next=layoutOrientation(innerWidth,innerHeight)
    if(next!==this.lastOrientation){this.orientationChanges++;this.lastOrientation=next}
  }
  viewportEvent(){if(this.telemetry){this.resizeEvents++;this.noteOrientation()}}
  countEvent(index){if(this.events&&index>=0&&index<this.events.length)this.events[index]++}
  visibility(now,hidden){
    this.countEvent(6)
    if(this.hiddenAt)this.hiddenMs+=now-this.hiddenAt
    this.hiddenAt=hidden?now:0
    this.last=0
    this.breakDraw()
  }
  breakDraw(){
    this.timing.breakDraw()
    this.exit=this.outside=this.drawAt=this.priorWork=this.between=this.priorSim=this.priorDraw=this.priorHud=0
    reset(this.signal)
  }
  callback(now,late,queue){
    this.enter=now+late
    // A draw gap may span several callbacks. Keep the longest individual
    // wait, not wall time since the last draw (which includes skipped work).
    if(this.drawAt)this.outside=Math.max(this.outside,this.enter-this.exit)
    this.frames++
    if(this.last)this.maxCallback=Math.max(this.maxCallback,now-this.last)
    this.last=now
    this.maxLate=Math.max(this.maxLate,late)
    this.late=late
    this.currentSim=0
    if(queue!==undefined){this.checks++;if(queue)this.busy++}
  }
  simulation(ms,ticks){
    this.currentSim=ms
    this.peakSim=Math.max(this.peakSim,ms)
    this.totalTicks+=ticks
    this.peakTicks=Math.max(this.peakTicks,ticks)
  }
  skip(){
    this.skips++;this.between++;this.capSkips++
    this.exit=performance.now()
    const work=this.exit-this.enter
    this.work=Math.max(this.work,work)
    this.otherWork=Math.max(this.otherWork,work-this.currentSim)
  }
  // Called after the HUD. A late presentation can be the result of the
  // *previous* frame. Capture both contributions for the worst gap.
  draw(now,submit,hud,g,world){
    const gap=this.drawAt?now-this.drawAt:0
    const render=world.renderer.info.render,s=this.signal,p=g.player
    // Extended capture samples renderer state for its v8 rows; the
    // per-draw settings/tile history belongs only to the compact clipboard.
    const work=performance.now()-this.enter,free=gap?this.outside:0
    this.work=Math.max(this.work,work)
    this.otherWork=Math.max(this.otherWork,work-this.currentSim-submit-hud)
    this.free=Math.max(this.free,free)
    const current=mode(g,this.slide())
    if(gap>this.times.peak){
      this.peakAt=now-this.begin
      const a=this.worst
      a[0]=this.peakAt;a[1]=tenths(gap);a[2]=tenths(this.currentSim);a[3]=tenths(submit);a[4]=tenths(hud);a[5]=tenths(this.late)
      a[6]=tenths(this.priorSim);a[7]=tenths(this.priorDraw);a[8]=tenths(this.priorHud)
      a[9]=render.calls;a[10]=render.triangles;a[11]=world.passBuilt;a[12]=s.ghosts;a[13]=s.mask
      a[14]=g.warps||0;a[15]=world.load;a[16]=world.target||0;a[17]=modes.indexOf(current)
      if(gap>33)a[18]=ordinal(areas,this.site())??NaN
      a[19]=p.x;a[20]=g.city?p.z:p.s;a[21]=g.city&&p.ridge?p.climb:NaN;a[22]=p.v*3.6
      a[23]=(p.azimuth??p.heading??0)*180/Math.PI;a[24]=this.rows.length
      a[25]=tenths(work);a[26]=tenths(this.priorWork);a[27]=tenths(free);a[28]=this.between
      if(this.telemetry)this.worstExtra=liveRenderState(world.rideRenderState??{})
    }
    this.exit=this.enter+work
    this.priorWork=work
    this.between=this.outside=0
    if(this.mode&&current!==this.mode)this.transitions++
    this.mode=current
    if(gap>0){
      this.session.add(gap,g,world,now)
      this.times.add(gap)
      if(world.target===30)this.capped+=gap
    }
    this.drawAt=now
    this.draws++
    this.peakCalls=Math.max(this.peakCalls,render.calls)
    this.peakFaces=Math.max(this.peakFaces,render.triangles)
    this.peakDraw=Math.max(this.peakDraw,submit)
    this.peakHud=Math.max(this.peakHud,hud)
    this.chunks=Math.max(this.chunks,s.chunks)
    this.faces=Math.max(this.faces,s.faces)
    this.deck=Math.max(this.deck,s.deck)
    this.lights=Math.max(this.lights,s.lights)
    this.sky=Math.max(this.sky,s.sky)
    this.ghostCars=Math.max(this.ghostCars,s.ghosts)
    this.mask|=s.mask
    this.ghostPrep+=s.ghostPrep
    this.carMs+=s.carMs
    this.ghostMs+=s.ghostMs
    this.buildMs+=s.buildMs
    this.peakBuild=Math.max(this.peakBuild,s.peakBuild)
    reset(s)
    this.priorSim=this.currentSim
    this.priorDraw=submit
    this.priorHud=hud
  }
  // Compact clipboard history remains available even for legacy v8. The
  // v9 wire separately stores effective settings at each sample.
  recordGraphics(now,report){
    const preset=report?.graphicsPreset
    if(typeof preset!=='string'||!Array.isArray(report.resolution)||report.resolution.length!==2)return
    if(preset==='pc')this.sawPc=true
    const values=[preset,!!report.pcEffects,!!report.pcHeavyEffects,report.loadLevel,...report.resolution,report.samples,!!report.pcFullEffects,!!report.pcAmbientOcclusion,!!report.pcReflectionReady,!!report.pcIlluminatedSmoke,!!report.pcFacadeDetail,!!report.pcFleetMotion,Math.round((report.pcSunShadowStrength||0)*10)/10]
    const rows=this.graphicsTransitions,previous=rows.at(-1)
    if(previous&&values.every((v,i)=>v===previous[i+1]))return
    if(rows.length===12)rows.splice(1,1)
    rows.push([Math.round(now-this.begin),...values])
  }
  graphicsDetail(){
    return this.sawPc?{columns:'ms,preset,materialFx,heavyFx,loadLevel,width,height,samples,fullFx,ambientOcclusion,reflectionReady,litSmoke,facadeDetail,fleetMotion,sunShadow',transitions:this.graphicsTransitions.map(row=>row.slice())}:undefined
  }
  sample(now){
    const {state:v,details:d,audio,transport,extra}=this.read(now,true)
    const {g,report={},settings,pad,pair,slide,run}=extra
    this.recordGraphics(now,report)
    const p=g.player,w=g.weather,t=this.times,area=ordinal(areas,v[1])
    const sent=Math.max(0,transport.sent-this.sent),dropped=Math.max(0,transport.skipped-this.skipped)
    this.sent=transport.sent;this.skipped=transport.skipped
    const audioCount=audio?.underruns||0
    const underruns=Math.max(0,audioCount-this.previousUnderruns)
    this.underruns+=underruns
    this.previousUnderruns=audioCount
    const tiles=report.cityStream
    const upload=tiles?.uploadedBytes||0
    this.noteOrientation()
    const vals=[
      now-this.begin,now-this.at,ordinal(phases,v[0]),ordinal(modes,mode(g,slide())),area,v[2],v[3],d[6],v[5],d[0],ordinal(views,d[1]),
      ordinal(controls,g.handling||'classic'),p.variant,ordinal(links,settings.quickMode),d[2],d[3],v[6],g.warps||0,
      this.frames,this.draws,t.count,t.ms,this.skips,t.peak,t.count?t.percentile(.5):null,t.count?t.percentile(.95):null,
      t.long,this.maxCallback,this.maxLate,tenths(this.peakSim),tenths(this.peakDraw),tenths(this.peakHud),this.probeGpu?tenths(v[24]):null,this.checks,this.busy,
      ordinal(profiles,d[4]),v[13],v[23],code(v[14]),code(v[22]),v[15],v[16],d[5],report.adaptation?.revision,
      ordinal(changes,report.adaptation?.reason),report.shaders,v[7],v[8],v[10],v[21],this.peakCalls,this.peakFaces,
      d[7],d[8],tenths(this.buildMs),tenths(this.peakBuild),this.chunks,this.faces,this.lights,this.ghostCars,this.mask,tenths(this.ghostMs),
      v[9],v[17],v[18],v[19],v[20],tiles?((tiles.liveBytes||0)+(tiles.spareBytes||0))/1024:null,
      Math.max(0,upload-(this.upload??upload))/1024,v[4],v[12],v[11],audio?.aheadMs,underruns,sent,dropped,
      this.totalTicks,this.peakTicks,percent(w?.rain),percent(w?.fog),percent(p.nitro),percent(Math.abs(p.slip)),+pair,tenths(this.carMs),+pad,
      +(settings.cityCameraShake!==false&&!settings.smooth),this.peakAt||null,this.deck,this.sky,this.capped,this.transitions,this.ghostPrep,
      percent(w?.snow),percent(w?.thunder),+(settings.passCamera===true),+(settings.rainFX!==false),innerHeight,innerWidth,
      g.course?.direction??(p.ridge?run?.direction:null),run?.active?run.elapsed:null,+report.adaptive30,
      this.frames*1000/(now-this.at),report.drawDistance?.valley,report.drawDistance?.road,report.drawDistance?.city,
      +report.lightFx,+report.reflections,report.shadows,report.visibleVehicles,tenths(this.work),tenths(this.otherWork),tenths(this.free),
      this.hiddenMs,percent(report.renderScale),+(settings.graphics.target==='auto'),+(report.aa!=='none')]
    if(this.telemetry){
      const [orientation,rw,rh,dpr,adaptive,profile,actualAA,pc]=liveRenderState(report,settings)
      const visual=globalThis.visualViewport,orientationType=globalThis.screen?.orientation?.type
      vals.push(orientation,ordinal(screenOrientations,orientationType),rw,rh,visual?.width,visual?.height,size100(visual?.scale),dpr,
        adaptive,profile,ordinal(requestedAA,settings.graphics?.aa),actualAA,settings.graphics?.resolution,ordinal(pcTiers,report.pcTier),pc,
        bitset(effectBits,report.pcExperimental),+this.probeGpu,tenths(report.cameraFov),this.orientationChanges,this.resizeEvents,ordinal(inputModes,extra.inputMode),extra.inputState?.held,extra.inputState?.touches,bool(extra.inputState?.drag),bool(extra.inputState?.wheel),bool(extra.inputState?.manual),bool(extra.gasLock),size100(typeof p.throttle==='boolean'?+p.throttle:p.throttle),size100(typeof p.brake==='boolean'?+p.brake:p.brake),...this.events,...this.timing.drainWindow())
      this.events.fill(0)
      this.orientationChanges=this.resizeEvents=0
    }
    const row=packet(this.schema.columns,vals)
    this.upload=upload
    this.rows.push(row)
    this.bytes+=row.length+1
    if(t.peak>33){
      const a=this.worst
      const spike={ms:t.peak,line:packet(spikeColumns,Array.from(a)),...(this.telemetry?{extra:this.worstExtra}:null)}
      if(this.spikes.length<maxSpikes)this.spikes.push(spike)
      else{
        let min=0
        for(let i=1;i<maxSpikes;i++)if(this.spikes[i].ms<this.spikes[min].ms)min=i
        if(t.peak>this.spikes[min].ms)this.spikes[min]=spike
      }
    }
    this.at=now
    this.clearWindow()
    const reserve=this.telemetry?maxSpikes*(this.schema.spikeColumns.length*13+2)+4096:102000
    return this.rows.length>=maxWindows||this.bytes>limit-reserve
  }
  finish(now,receipt,build){
    if(!this.rows.length||(now-this.at>20||this.draws)&&this.rows.length<maxWindows)this.sample(now)
    const {all:a,near40:n,far:f,paced30Ms}=this.session.summary()
    const summary=packet(summaryColumns,[...this.device,this.at-this.begin,a?.intervals||0,a?.ms||0,tenths(a?.fps),
      a?.p50,a?.p95,a?.p99,a?.peak,a?.long50||0,paced30Ms,n?.intervals||0,n?.ms||0,f?.intervals||0,f?.ms||0,
      this.underruns,this.losses,this.capSkips])
    const metadata=JSON.stringify([this.schema.version,receipt,build,JSON.parse(summary)])
    const rows='['+this.rows.join(',')+']'
    const spans=this.telemetry?this.timing.wireSpans():null
    const spikes='['+this.spikes.map(x=>{
      if(!spans)return x.line
      const row=JSON.parse(x.line)
      return packet(this.schema.spikeColumns,[...row,...(x.extra??Array(8).fill(null)),...(spans.get(row[0])??Array(3*timingStages.length).fill(null))])
    }).join(',')+']'
    return [metadata,rows,spikes].join('\n')
  }
}

const detailText=capture=>'Highway frame timing v1\n'+JSON.stringify(capture,null,2)

export function extendedLog(read,measure,session,DrawTimes,wireVersion=version){
  const get=id=>document.getElementById(id)
  const panel=get('serverRide'),action=get('serverRecord'),label=get('serverRecordLabel')
  const status=get('serverRideStatus'),size=get('serverRideSize'),discard=get('serverDiscard')
  const probe=get('serverGpuProbes')
  let platform,live=null,ready=null,request=null,detail=null,copyDetail=null,detailBox=null,detailStatus=null
  // The recorder is visible by default; neither capture nor upload persists
  // a consent flag or starts until its own explicit activation.
  function update(message){
    const stage=request?'sending':live?'recording':ready?'ready':'idle'
    action.setAttribute('data-stage',stage)
    action.setAttribute('aria-busy',String(!!request))
    label.textContent=request?'Sending…':live?'Stop recording':ready?'Send ride log':'Record extended log'
    action.disabled=!!request
    probe.disabled=stage!=='idle'
    discard.hidden=!ready||!!request
    status.textContent=message
  }
  function clearDetail(){
    detail=null
    copyDetail?.remove()
    detailBox?.remove()
    detailStatus?.remove()
    copyDetail=detailBox=detailStatus=null
  }
  function copyMessage(message){
    detailStatus.hidden=false
    detailStatus.textContent=message
  }
  function showDetail(capture){
    detail=capture
    const button=copyDetail=document.createElement('button')
    button.type='button'
    button.textContent='Copy frame timing detail'
    button.id='serverRideDetail'
    button.className='rideSecondary'
    detailStatus=document.createElement('p')
    detailStatus.id='serverRideDetailStatus'
    detailStatus.setAttribute('role','status')
    detailStatus.hidden=true
    panel.append(button,detailStatus)
    button.onclick=async()=>{
      if(button!==copyDetail||button.disabled)return
      const snapshot=detail
      button.disabled=true
      try{
        await navigator.clipboard.writeText(detailText(snapshot))
        if(button!==copyDetail)return
        if(detailBox)detailBox.hidden=true
        copyMessage(snapshot===detail?'Frame timing copied. Paste it into chat.':
          'Frame timing copied before the inbox replied. Copy again to include Log #'+detail.log+'.')
      }catch{
        if(button!==copyDetail)return
        if(!detailBox){
          detailBox=document.createElement('textarea')
          detailBox.id='serverRideDetailText'
          detailBox.setAttribute('aria-label','Frame timing detail to copy')
          detailBox.style.width='100%'
          detailBox.rows=6
          detailBox.readOnly=true
          panel.append(detailBox)
        }
        detailBox.value=detailText(detail)
        detailBox.hidden=false
        detailBox.focus()
        detailBox.select()
        copyMessage('Select and copy the frame timing below.')
      }finally{
        if(button===copyDetail)button.disabled=false
      }
    }
  }
  function stop(full=false){
    if(!live)return
    const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
    const data=live.finish(full?live.at:performance.now(),token,__RIDE_BUILD__)
    showDetail({...live.timing.report(__RIDE_BUILD__),platform,gpuProbes:live.probeGpu,pcGraphics:live.graphicsDetail()})
    live=null
    probe.checked=false
    measure(null)
    ready=data
    size.textContent=Math.ceil(data.length/1024)+' KiB'
    update((full?'Log full. ':'')+'Ready to send · '+deviceLabel(platform)+'. Stored in this tab only.')
  }
  function reset(){
    request?.abort()
    request=live=ready=null
    probe.checked=false
    clearDetail()
    measure(null)
    size.textContent=''
    update('Off · Nothing will be sent automatically.')
  }
  // Reusing the focused button must not let one held key run through
  // multiple states. A double-click that stopped a recording is not Send.
  action.addEventListener('keydown',event=>{
    if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault()
  })
  action.onclick=event=>{
    if(request)return
    if(live)return stop()
    if(ready){if(!(event?.detail>1))return upload();return}
    clearDetail()
    platform=rideDevice(navigator)
    const device=[deviceCode(platform),
      +(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches),innerWidth,innerHeight,devicePixelRatio*100]
    // GPU fences and timer queries can perturb the very frame gaps we are measuring.
    live=new RideTrace(performance.now(),read,session(),new DrawTimes(),device,probe.checked===true,wireVersion)
    measure(live.signal,live.timing)
    size.textContent='0 s'
    update(live.probeGpu?'Recording locally · GPU checks on when supported.':'Recording locally · GPU checks off.')
  }
  discard.onclick=reset
  async function upload(){
    if(!navigator.onLine){update('Offline. Your log is ready to retry.');return}
    const controller=request=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),30000)
    update('Sending one ride to the private inbox…')
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-ndjson'},
        credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',body:ready,signal:controller.signal})
      const receipt=response.ok&&await response.json()
      if(!receipt?.stored||!Number.isSafeInteger(receipt.serial))throw Error()
      if(request!==controller)return
      request=ready=null
      size.textContent=''
      if(detail){
        detail={...detail,log:receipt.serial}
        // Never rewrite the clipboard or an active manual selection on
        // acknowledgement: only another explicit Copy can include the ID.
        if(!detailStatus.hidden)copyMessage('Copy again to include Log #'+receipt.serial+'.')
      }
      update('Log #'+receipt.serial+' saved · '+deviceLabel(platform)+' · Recording off.')
    }catch{
      if(request!==controller)return
      request=null
      update('Upload failed. Your recording is safe in this tab. Try again.')
    }finally{clearTimeout(timeout)}
  }
  probe.checked=false
  addEventListener('pagehide',reset)
  if(wireVersion===telemetryVersion){
    addEventListener('resize',()=>live?.viewportEvent())
    // These are numeric event counts, never keys, coordinates or targets.
    // Count only while recording; do not capture pointermove or change input.
    for(const [i,name] of ['pointerdown','pointerup','pointercancel','lostpointercapture'].entries())
      document.addEventListener(name,()=>live?.countEvent(i),{capture:true,passive:true})
    addEventListener('focus',()=>live?.countEvent(4));addEventListener('blur',()=>live?.countEvent(5))
    globalThis.visualViewport?.addEventListener?.('resize',()=>live?.countEvent(7),{passive:true})
  }
  update('Off · Nothing will be sent automatically.')
  return {
    get current(){return live},
    sample(now){
      if(!live||now-live.at<1000)return
      const trace=live,t=performance.now()
      const full=trace.sample(now)
      if(!full)size.textContent=Math.round((now-trace.begin)/1000)+' s · '+Math.ceil(trace.bytes/1024)+' KiB'
      trace.timing.sample(performance.now()-t)
      if(full)stop(true)
    }
  }
}
