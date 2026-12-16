// Store centers as viewport fractions. Keep orientation and input modes
// independent, and only override the controls the player actually moved.
export function installLayout(saved,save){
  const get=id=>document.getElementById(id)
  const hud=get('hud'),veil=get('veil'),pad=get('thumbGuide')
  const ids=['thumbGuide','left','right','gas','brake','nitro','handbrake','autoDrive']
  const controls=ids.map(get)
  const button=get('arrangeTouch')
  const toolbar=document.createElement('div')
  toolbar.id='layoutBar'
  toolbar.hidden=true
  toolbar.innerHTML='<button aria-pressed="true">Snap</button><button>Reset</button><button>Cancel</button><button class="primary">Save</button>'
  document.body.append(toolbar)
  const [snap,reset,back,done]=toolbar.querySelectorAll('button')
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
    const x=clamp(pos[0]*innerWidth,limit.left+box.width/2,limit.right-box.width/2)
    const y=clamp(pos[1]*innerHeight,limit.top+box.height/2,limit.bottom-box.height/2)
    node.classList.add('placed')
    node.style.setProperty('--control-x',x-box.width/2+'px')
    node.style.setProperty('--control-y',y-box.height/2+'px')
  }
  function apply(){
    button.hidden=hud.dataset.control==='gamepad'||!!document.querySelector('.desktop #hud')
    if(hud.hidden)return
    const positions=draft||saved.touchLayouts[layoutKey()]
    for(const node of controls)node.classList.remove('placed')
    if(!positions)return
    for(const node of controls)if(node!==pad||hud.classList.contains('fixedPad'))place(node,positions[node.id])
  }
  function cancel(){
    if(!draft)return
    hideLines()
    drag=draft=null
    hud.hidden=true
    hud.dataset.control=mode
    hud.classList.remove('editing')
    hud.classList.toggle('fixedPad',wasPinned)
    toolbar.hidden=true
    veil.hidden=false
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
    const node=e.target.closest('button,#thumbGuide')
    if(!controls.includes(node)||drag)return
    e.preventDefault()
    e.stopImmediatePropagation()
    const b=node.getBoundingClientRect()
    drag={node,box:b,limit:safe.getBoundingClientRect(),id:e.pointerId,x:e.clientX-b.left-b.width/2,y:e.clientY-b.top-b.height/2}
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
    draft[drag.node.id]=pos
    place(drag.node,pos,drag)
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(name,e=>{
    if(drag?.id===e.pointerId){drag=null;hideLines()}
  })
  window.addEventListener('keydown',e=>{
    if(draft&&e.key==='Escape'){e.stopImmediatePropagation();cancel()}
  },true)
  window.addEventListener('resize',()=>{
    if(draft&&key!==layoutKey())cancel()
    apply()
  })
  return {apply,cancel}
}
