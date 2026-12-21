import {extendedLog} from './ride-trace.js'
import {rideDevice} from '../diagnostics/device.js'

// Sample one completed submission at most four times per second while
// recording. A zero-timeout fence only says whether the previous work
// had finished at the next callback. It is never a GPU duration.
// If a supposedly nonblocking sample takes more than a frame budget,
// keep that evidence but do not ask that graphics driver to repeat it.
const slowProbeMs=12
class QueueProbe {
  next=0
  checks=0
  busy=0
  reset(){
    this.release()
    this.next=this.checks=this.busy=0
    this.off=false
  }
  release(){
    if(!this.fence)return
    if(!this.gl.isContextLost())this.gl.deleteSync(this.fence)
    this.fence=null
  }
  submit(now,renderer){
    if(this.off||now<this.next||this.fence||!renderer)return
    const gl=this.gl=renderer.getContext()
    this.next=now+250
    if(!gl.fenceSync||!gl.clientWaitSync||gl.isContextLost()){this.off=true;return}
    this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!this.fence)this.off=true
  }
  poll(){
    if(!this.fence||this.off)return
    const gl=this.gl
    if(gl.isContextLost()){this.fence=null;return}
    const result=gl.clientWaitSync(this.fence,0,0)
    if(result===gl.WAIT_FAILED)this.off=true
    else{
      this.checks++
      if(result===gl.TIMEOUT_EXPIRED)this.busy++
    }
    this.release()
    if(!this.off)return result===gl.TIMEOUT_EXPIRED
  }
}

// Ranks are small, fixed bins in milliseconds. There is no per-frame array
// growth and percentile walks only run when the driver copies the report.
class DrawTimes {
  bins=new Uint32Array(501)
  count=0
  ms=0
  peak=0
  long=0
  add(ms){
    this.count++
    this.ms+=ms
    this.peak=Math.max(this.peak,ms)
    if(ms>=50)this.long++
    this.bins[Math.min(500,Math.round(ms))]++
  }
  percentile(q){
    const target=Math.ceil(this.count*q)
    let n=0
    for(let i=0;i<500;i++)if((n+=this.bins[i])>=target)return i
    return '500+'
  }
  report(){
    if(!this.count)return
    return {intervals:this.count,ms:Math.round(this.ms),fps:Math.round(10000*this.count/this.ms)/10,
      p50:this.percentile(.5),p95:this.percentile(.95),p99:this.percentile(.99),peak:Math.round(this.peak),long50:this.long}
  }
}

function proximity(game,now){
  const m=game.match
  if(!m)return 0
  let nearest=Infinity
  const group=m.drivers
  for(let i=0;i<(group?.length??1);i++){
    const d=group?group[i]:m
    if(!d.lastReceived||now-d.lastReceived>1700)continue
    const gap=game.city?d.gap:Math.abs(d.remoteDistance-game.player.s)
    if(Number.isFinite(gap))nearest=Math.min(nearest,Math.abs(gap))
  }
  return nearest===Infinity?0:nearest<=40?1:2
}

function drivingLog(){
  const all=new DrawTimes(),peers=[new DrawTimes(),new DrawTimes(),new DrawTimes()]
  const settings=[]
  let revision=-1,pacedMs=0
  let firstBytes,live=0,peakBytes=0,totalBytes=0,priorBytes=0,maxUpload=0,sourceBytes=0
  const kib=n=>Math.round(n/1024)
  return {
    add(gap,game,world,time){
      if(gap>0){
        all.add(gap)
        peers[proximity(game,time)].add(gap)
        if(world.target===30)pacedMs+=gap
      }
    },
    changed(world,seconds){
      // These counters track just the static street tiles. Read the
      // existing numbers while logging, without querying the GL driver.
      const tiles=world.cityBuffers
      if(tiles){
        live=tiles.liveBytes+tiles.spareBytes
        if(firstBytes===undefined){
          firstBytes=live
          priorBytes=tiles.uploadedBytes
          sourceBytes=tiles.staticBytes
        }
        peakBytes=Math.max(peakBytes,live)
        const sent=tiles.uploadedBytes-priorBytes
        totalBytes+=Math.max(0,sent)
        maxUpload=Math.max(maxUpload,sent)
        priorBytes=tiles.uploadedBytes
      }
      if(revision===world.adaptationVersion)return
      const {adaptation,loadLevel,relief,targetFps,resolution}=world.report()
      revision=adaptation.revision
      if(settings.length===12)settings.splice(1,1)
      settings.push([seconds,settings.length?adaptation.reason:'start',settings.length?adaptation.fps:null,
        loadLevel,relief,targetFps,...resolution])
    },
    summary(){
      const cityTilesKiB=firstBytes===undefined?undefined:{
        source:kib(sourceBytes),start:kib(firstBytes),peak:kib(peakBytes),end:kib(live),
        uploaded:kib(totalBytes),maxUpload:kib(maxUpload)
      }
      return {all:all.report(),alone:peers[0].report(),near40:peers[1].report(),far:peers[2].report(),cityTilesKiB,
        paced30Ms:Math.round(pacedMs),changes:'s,reason,fps,level,reserve,target,width,height',settings}
    }
  }
}

export function installRideLog(button,copy,status,read,measure){
  const probe=new QueueProbe()
  const server=extendedLog(read,(signal,timing)=>{
    measure(signal,timing)
    probe.reset()
  },drivingLog,DrawTimes)
  let maxHud=0,renderAt=0,maxGap=0,slow=null,slowScore=0
  let intervals=0,driveMs=0,longGaps=0,session,hitch,hitchScore=0,baseline
  const capacity=64, rows=new Array(capacity)
  let platform, active=false, copying=false, start=0, last=0, sampleAt=0, count=0
  let inOrbit=false
  let rendered=0,maxSim=0,maxDraw=0,maxLate=0
  let frames=0,worst=0,long=0,totalLong=0,peak=0
  function state(message){
    button.setAttribute('aria-pressed',String(active))
    button.textContent=active?'Ride telemetry · On':'Ride telemetry · Off'
    copy.disabled=!active||copying
    status.textContent=message
  }
  function stop(message){
    active=false
    probe.reset()
    session=hitch=slow=baseline=null
    rows.fill(undefined)
    state(message)
  }
  button.onclick=()=>{
    if(copying)return
    if(active){stop('Recording discarded.');return}
    active=true
    probe.reset()
    slow=hitch=baseline=null
    hitchScore=0
    platform=rideDevice(navigator)
    session=drivingLog()
    intervals=driveMs=longGaps=0
    slowScore=maxHud=renderAt=maxGap=0
    rendered=maxSim=maxDraw=maxLate=0
    start=performance.now()
    last=sampleAt=0
    count=frames=worst=long=totalLong=peak=0
    state('Recording on this device. Return here to copy.')
  }
  function sample(now){
    const ms=Math.round(now-(sampleAt||start))
    const {state,details,audio,transport}=read(now)
    baseline??={sent:transport.sent,skipped:transport.skipped}
    const sent=transport.sent-baseline.sent,dropped=transport.skipped-baseline.skipped
    baseline.sent=transport.sent
    baseline.skipped=transport.skipped
    const row=rows[count++%capacity]=[Math.round((now-start)/1000),frames,Math.round(worst),long,...state,
      rendered,Math.round(maxSim),Math.round(maxDraw),Math.round(maxLate),
      ms,Math.round(maxGap),Math.round(maxHud),probe.checks,probe.checks?probe.busy:null,...details,
      intervals,Math.round(driveMs),longGaps,audio?.aheadMs??null,audio?.underruns??null,sent,dropped]
    // Keep a single rough interval even if it rolls out of the ring.
    const score=driveMs>=1500&&intervals?driveMs/intervals:0
    if(score>slowScore){slowScore=score;slow=row}
    if(maxGap>hitchScore){hitchScore=maxGap;hitch=row}
    intervals=driveMs=longGaps=0
    probe.checks=probe.busy=maxHud=maxGap=0
    rendered=maxSim=maxDraw=maxLate=0
    frames=worst=long=0
    sampleAt=now
  }
  copy.onclick=async()=>{
    if(!active||copying)return
    const now=performance.now()
    if(!inOrbit)sample(now)
    const recent=Array.from({length:Math.min(count,capacity)},(_,i)=>rows[(Math.max(0,count-capacity)+i)%capacity])
    const report={
      platform,seconds:Math.round((now-start)/1000),samples:count,longFrames50ms:totalLong,peakFrameMs:Math.round(peak),
      columns:'s,frames,maxMs,long50,phase,area,x,z,water%,kmh,ping,geometries,textures,blocks,draws,contextLost,jsHeapMiB,level,target,width,height,cityCold,cityWarm,cityEvicted,riderPrep,triangles,ceiling,reserve,gpuMs,rendered,simMaxMs,submitMaxMs,callbackLateMaxMs,windowMs,drawGapMaxMs,hudMaxMs,queueChecks,queueBusy,yaw,view,peers,nearestM,profile,samples,climb,passResident,passBuilt,drawIntervals,driveMs,drawLong50,radioMs,underruns,sent,skipped',
      driving:session.summary(),recent
    }
    // Leave room for a phone clipboard or a chat paste, even in a long ride.
    // The full-session summary and both worst windows survive trimming.
    const encode=()=>{
      report.earlySlow=slow&&!recent.includes(slow)?slow:undefined
      report.earlyHitch=hitch&&hitch!==slow&&!recent.includes(hitch)?hitch:undefined
      return 'Highway ride log v7\n'+JSON.stringify(report)
    }
    const encoder=new TextEncoder()
    let log=encode()
    for(let over=encoder.encode(log).length-16384;over>0&&recent.length>1;over=encoder.encode(log).length-16384){
      recent.splice(0,Math.min(recent.length-1,Math.ceil(over/200)))
      log=encode()
    }
    copying=true
    state('Copying…')
    try{
      await navigator.clipboard.writeText(log)
      stop('Copied. Paste the ride log into chat.')
    }catch{state('Copy failed. Tap Copy again.')}
    finally{copying=false;copy.disabled=!active}
  }
  document.getElementById('canvas').addEventListener('webglcontextlost',()=>{
    if(server.current)server.current.losses++
    if(active&&!inOrbit)queueMicrotask(()=>{if(active&&!inOrbit)sample(performance.now())})
  })
  addEventListener('pagehide',()=>stop('Recording off.'))
  document.addEventListener('visibilitychange',()=>{
    last=renderAt=0
    server.current?.visibility(performance.now(),document.hidden)
    probe.release()
  })
  function frame(now,sim,draw,game,world,ticks){
    const trace=server.current
    if(sim!==undefined){
      if(trace&&draw===undefined)trace.simulation(sim,ticks)
      if(active&&!copying){
        maxSim=Math.max(maxSim,sim)
        if(draw!==undefined){
          session.changed(world,Math.round((now-start)/100)/10)
          if(renderAt&&now>renderAt){
            const gap=now-renderAt
            session.add(gap,game,world,now)
            maxGap=Math.max(maxGap,gap)
            intervals++
            driveMs+=gap
            if(gap>=50)longGaps++
          }
          renderAt=now
          rendered++
          maxDraw=Math.max(maxDraw,draw)
        }
      }
      return
    }
    if((!active||copying)&&!trace||document.hidden)return
    const entered=performance.now(),late=entered-now,queued=trace?.probeGpu&&probe.fence&&!probe.off
    const queue=queued?probe.poll():undefined
    if(trace){
      if(queued){
        const spent=performance.now()-entered
        trace.timing.queue(spent)
        if(spent>slowProbeMs)probe.off=true
      }
      server.sample(now)
      trace.callback(now,late,queue)
    }
    if(!active||copying)return
    maxLate=Math.max(maxLate,late)
    if(last){
      const dt=now-last
      frames++
      worst=Math.max(worst,dt)
      peak=Math.max(peak,dt)
      if(dt>=50){long++;totalLong++}
    }
    last=now
    if(!sampleAt||now-sampleAt>=2000)sample(now)
  }
  // Orbit uses the renderer but does not advance this recorder. Close the
  // old City sampling window, not the capture, before handing the scene over.
  frame.orbit=inside=>{
    if(inOrbit===inside)return
    inOrbit=inside
    const compact=active&&!copying
    if(!compact&&!server.current)return
    const now=performance.now()
    if(compact){
      last=renderAt=0
      if(inside)sample(now)
      else{sampleAt=now;baseline=null}
    }
    probe.release()
    server.orbit(now,inside)
  }
  frame.idle=()=>{renderAt=0;probe.release();server.current?.breakDraw()}
  frame.skip=()=>server.current?.skip()
  frame.hud=(now,ms,world,submit,game)=>{
    const trace=server.current
    if(active&&!copying)maxHud=Math.max(maxHud,ms)
    if(trace?.probeGpu){
      const samples=now>=probe.next&&!probe.off&&!probe.fence
      const fenceStart=samples?performance.now():0
      probe.submit(now,world.renderer)
      if(samples){
        const spent=performance.now()-fenceStart
        trace.timing.queue(spent,true)
        // Keep the one pending fence until idle/stop. A second driver
        // call here could compound the stall we just measured.
        if(spent>slowProbeMs)probe.off=true
      }
    }else probe.release()
    // Include the optional WebGL fence call in this callback's work.
    // Leaving it after the exit timestamp makes a slow driver call look
    // like time the browser spent outside the game loop.
    if(trace)trace.draw(now,submit,ms,game,world)
  }
  Object.defineProperties(frame,{
    active:{get:()=>active&&!copying||!!server.current},
    wantsGpu:{get:()=>active&&!copying||!!server.current?.probeGpu&&!probe.off},
    timing:{get:()=>server.current?.timing??null}
  })
  return frame
}
