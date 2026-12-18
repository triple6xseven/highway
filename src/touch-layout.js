// Landscape button layout measured from the in-game reference.
const landscape={
  left:[.086,.875],right:[.192,.875],gas:[.879,.865],brake:[.767,.875],
  handbrake:[.790,.718],nitro:[.910,.715],autoDrive:[.205,.062],radioGesture:[.824,.186]
}

// Store centers as viewport fractions. Keep orientation and input modes
// independent, and only override the controls the player actually moved.
export function installLayout(saved,save){
  const get=id=>document.getElementById(id)
  const hud=get('hud'),veil=get('veil'),pad=get('thumbGuide')
  const ids=['thumbGuide','left','right','gas','brake','nitro','handbrake','autoDrive','radioGesture']
  const controls=ids.map(get)
  const button=get('arrangeTouch')
  const toolbar=document.createElement('div')
  toolbar.id='layoutBar'
  toolbar.hidden=true
  toolbar.innerHTML='<button aria-pressed="true">Snap</button><button>Reset</button><button>Cancel</button><button class="primary">Save</button><small hidden role="status">Leave room for the other HUD controls</small>'
  document.body.append(toolbar)
  const [snap,reset,back,done]=toolbar.querySelectorAll('button')
  const warning=toolbar.querySelector('small')
  const guides=['x','y'].map(axis=>{
    const line=document.createElement('i')
    line.className='snapGuide '+axis
    line.hidden=true
    document.body.append(line)
    return line
  })
  const hideLines=()=>{for(const line of guides)line.hidden=true}
  snap.setAttribute('aria-pressed',saved.snapControls!==false)
  snap.onclick=()=>{
    saved.snapControls=snap.getAttribute('aria-pressed')!=='true'
    snap.setAttribute('aria-pressed',saved.snapControls)
    hideLines()
    save()
  }
  function align(n,axis,size){
    const line=guides[axis]
    line.hidden=true
    if(saved.snapControls===false)return n
    let best=9,result=n,mark=0
    for(const [target,edge] of drag.stops[axis]){
      const delta=target-n-edge*size/2
      if(Math.abs(delta)<best){
        best=Math.abs(delta)
        result=n+delta
        mark=target
      }
    }
    if(best<9){
      line.style[axis?'top':'left']=mark+'px'
      line.hidden=false
    }
    return result
  }
  const safe=document.createElement('i')
  safe.id='touchBounds'
  hud.append(safe)
  if(!saved.touchLayouts||typeof saved.touchLayouts!=='object'||Array.isArray(saved.touchLayouts))saved.touchLayouts={}
  let draft=null,key,drag=null,mode,wasPinned
  const layoutKey=()=>hud.dataset.control+'-'+(innerWidth>innerHeight?'wide':'tall')
  function place(node,pos,frame){
    if(!Array.isArray(pos)||!pos.every(Number.isFinite)||pos.length!==2)return
    const box=frame?.box??node.getBoundingClientRect()
    if(!box.width||!box.height)return
    const limit=frame?.limit??safe.getBoundingClientRect()
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
    let left=limit.left
    if(node.id==='autoDrive'&&pos===landscape.autoDrive&&hud.classList.contains('city')){
      // The district tab grows with the name and the notch inset.
      left=Math.max(left,get('cityStop').getBoundingClientRect().right+8)
    }
    const x=clamp(pos[0]*innerWidth,left+box.width/2,limit.right-box.width/2)
    const y=clamp(pos[1]*innerHeight,limit.top+box.height/2,limit.bottom-box.height/2)
    node.classList.add('placed')
    node.style.setProperty('--control-x',x-box.width/2+'px')
    node.style.setProperty('--control-y',y-box.height/2+'px')
  }
  function apply(){
    button.hidden=hud.dataset.control==='gamepad'||!!document.querySelector('.desktop #hud')
    if(hud.hidden)return
    const activeKey=layoutKey()
    const defaults=activeKey==='touch-wide'?landscape:null
    const positions={...defaults,...(draft||saved.touchLayouts[activeKey])}
    for(const node of controls)node.classList.remove('placed')
    for(const node of controls)if(node!==pad||hud.classList.contains('fixedPad'))place(node,positions[node.id])
  }
  function cancel(){
    if(!draft)return
    hideLines()
    clearDrag()
    drag=draft=null
    hud.hidden=true
    hud.dataset.control=mode
    hud.classList.remove('editing')
    hud.classList.toggle('fixedPad',wasPinned)
    toolbar.hidden=true
    veil.hidden=false
  }
  function clearDrag(){
    drag?.node.classList.remove('moving','overlap')
    drag=null
    warning.hidden=true
  }
  button.onclick=()=>{
    mode=hud.dataset.control
    wasPinned=hud.classList.contains('fixedPad')
    key=layoutKey()
    draft={...saved.touchLayouts[key]}
    hud.classList.add('editing','fixedPad')
    hud.hidden=false
    veil.hidden=true
    toolbar.hidden=false
    apply()
  }
  reset.onclick=()=>{draft={};apply()}
  back.onclick=cancel
  done.onclick=()=>{
    if(draft.thumbGuide&&draft.thumbGuide!==saved.touchLayouts[key]?.thumbGuide){
      wasPinned=saved.analog.fixedPad=true
      get('fixedPad').setAttribute('aria-pressed','true')
      get('anyPad').setAttribute('aria-pressed','false')
      get('padPosition').hidden=false
    }
    saved.touchLayouts[key]=draft
    save()
    cancel()
  }
  hud.addEventListener('pointerdown',e=>{
    if(!draft)return
    e.stopImmediatePropagation()
    const node=e.target.closest('button,#thumbGuide')
    if(!controls.includes(node)||drag)return
    e.preventDefault()
    const b=node.getBoundingClientRect()
    const protectedHud=[...hud.querySelectorAll('.tools button,#cityStop,#speed,#ridePing,#cityRadar,#spotHint,#warp,.stats')]
    const occupied=[...controls,...protectedHud,toolbar].filter(other=>other!==node)
      .map(other=>other.getBoundingClientRect()).filter(rect=>rect.width&&rect.height)
    drag={node,box:b,limit:safe.getBoundingClientRect(),id:e.pointerId,occupied,
      x:e.clientX-b.left-b.width/2,y:e.clientY-b.top-b.height/2}
    node.classList.add('moving')
    const r=drag.limit
    const stops=drag.stops=[[[innerWidth/2,0],[r.left,-1],[r.right,1]],[[innerHeight/2,0],[r.top,-1],[r.bottom,1]]]
    for(const other of controls){
      if(other===node)continue
      const rect=other.getBoundingClientRect()
      if(!rect.width||!rect.height)continue
      stops[0].push([rect.left+rect.width/2,0],[rect.left,-1],[rect.right,1])
      stops[1].push([rect.top+rect.height/2,0],[rect.top,-1],[rect.bottom,1])
    }
    hud.setPointerCapture(e.pointerId)
  },true)
  hud.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const pos=[align(e.clientX-drag.x,0,drag.box.width)/innerWidth,align(e.clientY-drag.y,1,drag.box.height)/innerHeight]
    place(drag.node,pos,drag)
    const rect=drag.node.getBoundingClientRect()
    const overlap=drag.occupied.some(other=>rect.left<other.right&&rect.right>other.left&&rect.top<other.bottom&&rect.bottom>other.top)
    drag.node.classList.toggle('overlap',overlap)
    warning.hidden=!overlap
    drag.position=overlap?null:pos
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(name,e=>{
    if(drag?.id!==e.pointerId)return
    if(e.type==='pointerup'&&drag.position)draft[drag.node.id]=drag.position
    clearDrag()
    hideLines()
    apply()
  })
  hud.addEventListener('click',e=>{if(draft)e.stopImmediatePropagation()},true)
  window.addEventListener('keydown',e=>{
    if(draft&&e.key==='Escape'){e.stopImmediatePropagation();cancel()}
  },true)
  window.addEventListener('resize',()=>{
    if(draft&&key!==layoutKey())cancel()
    apply()
  })
  return {apply,cancel}
}
