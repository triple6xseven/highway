const labels={auto:'Auto',eco:'Eco',high:'High',ultra:'Ultra',custom:'Custom',saver:'Saver'}

// Old saves stored just a boolean; their enabled meter already showed a cap.
export const savedMeterMode=saved=>saved.meter===true?(saved.meterMode==='number'?'number':'detail'):'off'

export function meterPace({profile,target,requested,peer}){
  if(peer>0&&(!target||peer<target))return ['shared','Shared · '+peer+' cap']
  if(target===30&&requested!==30)return ['adaptive','Adaptive · 30 cap']
  return ['profile',(labels[profile]??'Auto')+' · '+(target?target+' cap':'Display pace')]
}

// Choose the nearest clear point; controls always keep their positions.
export function meterDock(box,safe,occupied,wide=true,gap=5){
  const minX=wide?Math.max(safe.left,(safe.left+safe.right)/2-box.width*.15):safe.left
  const maxX=safe.right-box.width,minY=safe.top,maxY=safe.bottom-box.height
  if(maxX<minX||maxY<minY)return null
  const fit=(n,min,max)=>Math.max(min,Math.min(max,n))
  const px=fit(box.left,minX,maxX),py=fit(box.top,minY,maxY)
  // The clamped requested anchor has the unique minimum distance. If it
  // is clear, avoid constructing either grid (most untouched HUD controls).
  if(!occupied.some(b=>px<b.right+gap&&px+box.width>b.left-gap&&
    py<b.bottom+gap&&py+box.height>b.top-gap))return [px,py]
  const xs=new Set([px,minX,maxX,...occupied.flatMap(b=>[b.left-box.width-gap,b.right+gap])].map(x=>fit(x,minX,maxX)))
  const ys=new Set([py,minY,maxY,...occupied.flatMap(b=>[b.top-box.height-gap,b.bottom+gap])].map(y=>fit(y,minY,maxY)))
  const bands=[],minDy=Math.abs(py-box.top)
  let best=null,score=Infinity
  for(const x of xs){
    const dx=Math.abs(x-box.left)
    if(dx+minDy>=score)continue
    // Only obstacles overlapping this column can block its vertical
    // candidates. Preserve the original scan/tie order, even at subpixels.
    bands.length=0
    for(const b of occupied)if(x<b.right+gap&&x+box.width>b.left-gap)bands.push(b)
    for(const y of ys){
      const cost=dx+Math.abs(y-box.top)
      if(cost>=score||bands.some(b=>y<b.bottom+gap&&y+box.height>b.top-gap))continue
      score=cost
      best=[x,y]
    }
  }
  return best
}

export function fpsMeter(output,readPace){
  const value=output.firstElementChild,pace=output.lastElementChild
  let mode='off',started=null,frames=0
  const text=(node,label)=>{if(node.textContent!==label)node.textContent=label}
  function reset(){
    started=null
    frames=0
    if(output.hidden)return
    text(value,'— FPS')
    pace.hidden=true
  }
  function show(next){
    if(mode===next)return
    mode=next
    output.hidden=mode==='off'
    if(output.hidden)delete output.dataset.mode
    else output.dataset.mode=mode
    if(mode!=='detail'){
      pace.hidden=true
      text(pace,'')
      delete output.dataset.pace
    }
    reset()
  }
  function draw(now){
    if(output.hidden)return
    if(started===null||now<started){started=now;frames=0;return}
    frames++
    // Measure submitted draws over real clock time. The simulation clamps
    // its delta, so its time would hide the worst stalls from the counter.
    const elapsed=now-started
    if(elapsed<600)return
    const rate=frames*1000/elapsed
    text(value,(rate<1?'<1':Math.round(rate))+' FPS')
    if(mode==='detail'){
      const [style,label]=meterPace(readPace())
      if(output.dataset.pace!==style)output.dataset.pace=style
      text(pace,label)
      if(pace.hidden)pace.hidden=false
    }
    started=now
    frames=0
  }
  return {show,draw,reset}
}
