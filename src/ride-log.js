export function installRideLog(button,copy,status,read){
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
    rows.fill(undefined)
    state(message)
  }
  button.onclick=()=>{
    if(copying)return
    if(active){stop('Recording discarded.');return}
    active=true
    rendered=maxSim=maxDraw=maxLate=0
    start=performance.now()
    last=sampleAt=0
    count=frames=worst=long=totalLong=peak=0
    state('Recording on this device. Return here to copy.')
  }
  function sample(now){
    rows[count++%capacity]=[Math.round((now-start)/1000),frames,Math.round(worst),long,...read(),rendered,Math.round(maxSim),Math.round(maxDraw),Math.round(maxLate)]
    rendered=maxSim=maxDraw=maxLate=0
    frames=worst=long=0
    sampleAt=now
  }
  copy.onclick=async()=>{
    if(!active||copying)return
    const now=performance.now()
    sample(now)
    const recent=Array.from({length:Math.min(count,capacity)},(_,i)=>rows[(Math.max(0,count-capacity)+i)%capacity])
    const log='Highway ride log v4\n'+JSON.stringify({
      seconds:Math.round((now-start)/1000),samples:count,longFrames50ms:totalLong,peakFrameMs:Math.round(peak),
      columns:'s,frames,maxMs,long50,phase,area,x,z,water%,kmh,ping,geometries,textures,blocks,draws,contextLost,jsHeapMiB,level,target,width,height,cityCold,cityWarm,cityEvicted,riderPrep,triangles,ceiling,reserve,gpuMs,rendered,simMaxMs,submitMaxMs,callbackLateMaxMs',
      recent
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
  document.addEventListener('visibilitychange',()=>{last=0})
  function frame(now,sim,draw){
    if(sim!==undefined){
      if(active&&!copying){
        maxSim=Math.max(maxSim,sim)
        if(draw!==undefined){
          rendered++
          maxDraw=Math.max(maxDraw,draw)
        }
      }
      return
    }
    if(!active||copying||document.hidden)return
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
  Object.defineProperty(frame,'active',{get:()=>active&&!copying})
  return frame
}
