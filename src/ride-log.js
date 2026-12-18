// Sample one completed submission at most four times per second while
// recording. A zero-timeout fence only says whether the previous work
// had finished at the next callback. It is never a GPU duration.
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
    if(!this.fence)return
    const gl=this.gl
    if(gl.isContextLost()){this.fence=null;return}
    const result=gl.clientWaitSync(this.fence,0,0)
    if(result===gl.WAIT_FAILED)this.off=true
    else{
      this.checks++
      if(result===gl.TIMEOUT_EXPIRED)this.busy++
    }
    this.release()
  }
}

export function installRideLog(button,copy,status,read){
  const probe=new QueueProbe()
  let maxHud=0,renderAt=0,maxGap=0,slow=null,slowScore=0
  let intervals=0,driveMs=0,longGaps=0
  const capacity=64, rows=new Array(capacity)
  let active=false, copying=false, start=0, last=0, sampleAt=0, count=0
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
    slow=null
    rows.fill(undefined)
    state(message)
  }
  button.onclick=()=>{
    if(copying)return
    if(active){stop('Recording discarded.');return}
    active=true
    probe.reset()
    slow=null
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
    const {state,details}=read()
    const row=rows[count++%capacity]=[Math.round((now-start)/1000),frames,Math.round(worst),long,...state,
      rendered,Math.round(maxSim),Math.round(maxDraw),Math.round(maxLate),
      ms,Math.round(maxGap),Math.round(maxHud),probe.checks,probe.checks?probe.busy:null,...details,
      intervals,Math.round(driveMs),longGaps]
    // Keep a single rough interval even if it rolls out of the ring.
    const score=driveMs>=1500&&intervals?driveMs/intervals:0
    if(score>slowScore){slowScore=score;slow=row}
    intervals=driveMs=longGaps=0
    probe.checks=probe.busy=maxHud=maxGap=0
    rendered=maxSim=maxDraw=maxLate=0
    frames=worst=long=0
    sampleAt=now
  }
  copy.onclick=async()=>{
    if(!active||copying)return
    const now=performance.now()
    sample(now)
    const recent=Array.from({length:Math.min(count,capacity)},(_,i)=>rows[(Math.max(0,count-capacity)+i)%capacity])
    const log='Highway ride log v6\n'+JSON.stringify({
      seconds:Math.round((now-start)/1000),samples:count,longFrames50ms:totalLong,peakFrameMs:Math.round(peak),
      columns:'s,frames,maxMs,long50,phase,area,x,z,water%,kmh,ping,geometries,textures,blocks,draws,contextLost,jsHeapMiB,level,target,width,height,cityCold,cityWarm,cityEvicted,riderPrep,triangles,ceiling,reserve,gpuMs,rendered,simMaxMs,submitMaxMs,callbackLateMaxMs,windowMs,drawGapMaxMs,hudMaxMs,queueChecks,queueBusy,yaw,view,peers,nearestM,profile,samples,climb,passResident,passBuilt,drawIntervals,driveMs,drawLong50',
      earlySlow:slow&&!recent.includes(slow)?slow:undefined,recent
    })
    copying=true
    state('Copying…')
    try{
      await navigator.clipboard.writeText(log)
      stop('Copied. Paste the ride log into chat.')
    }catch{state('Copy failed. Tap Copy again.')}
    finally{copying=false;copy.disabled=!active}
  }
  document.getElementById('canvas').addEventListener('webglcontextlost',()=>{
    if(active)queueMicrotask(()=>{if(active)sample(performance.now())})
  })
  addEventListener('pagehide',()=>stop('Recording off.'))
  document.addEventListener('visibilitychange',()=>{last=renderAt=0;probe.release()})
  function frame(now,sim,draw){
    if(sim!==undefined){
      if(active&&!copying){
        maxSim=Math.max(maxSim,sim)
        if(draw!==undefined){
          if(renderAt){
            const gap=now-renderAt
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
    if(!active||copying||document.hidden)return
    probe.poll()
    maxLate=Math.max(maxLate,performance.now()-now)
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
  frame.idle=()=>{renderAt=0;probe.release()}
  frame.hud=(now,ms,renderer)=>{
    if(!active||copying)return
    maxHud=Math.max(maxHud,ms)
    probe.submit(now,renderer)
  }
  Object.defineProperty(frame,'active',{get:()=>active&&!copying})
  return frame
}
