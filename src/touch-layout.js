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
  toolbar.innerHTML='<small>Drag controls</small><button>Reset</button><button>Cancel</button><button class="primary">Save</button>'
  document.body.append(toolbar)
  const [reset,back,done]=toolbar.querySelectorAll('button')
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
    if(draft.thumbGuide){
      wasPinned=saved.analog.fixedPad=true
      get('fixedPad').setAttribute('aria-pressed','true')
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
    hud.setPointerCapture(e.pointerId)
  },true)
  hud.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const pos=[(e.clientX-drag.x)/innerWidth,(e.clientY-drag.y)/innerHeight]
    draft[drag.node.id]=pos
    place(drag.node,pos,drag)
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(name,e=>{
    if(drag?.id===e.pointerId)drag=null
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
