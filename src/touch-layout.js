import {meterDock} from './fps-meter.js'

// Landscape button layout measured from the in-game reference.
const landscape={
  left:[.086,.875],right:[.192,.875],gas:[.879,.865],brake:[.767,.875],
  handbrake:[.790,.718],nitro:[.910,.715],autoDrive:[.205,.062],radioGesture:[.824,.186]
}

// Store centers as viewport fractions. Keep orientation and input modes
// independent, and only override the controls the player actually moved.
export function installLayout(saved,save){
  const get=id=>document.getElementById(id)
  const hud=get('hud'),veil=get('veil'),pad=get('thumbGuide'),meter=get('fps')
  const ids=['thumbGuide','left','right','gas','brake','nitro','handbrake','autoDrive','driveHorn','driveRewind','radioGesture']
  const touch=ids.map(get)
  const desktopNames={
    relic:'Instruments',driveRewind:'Rewind',tune:'Music',radioGesture:'Station dial',recoverCity:'Recover car',
    rear:'Rear view',switchView:'Camera',pause:'Pause',cityStop:'Map / Distance',
    cityRadar:'Radar',rideSocial:'Connection',quickChat:'Quick chat'
  }
  const touchNames={driveRewind:'Rewind',driveHorn:'Horn',thumbGuide:'Thumb',left:'Left',right:'Right',gas:'Gas',brake:'Brake',nitro:'Nitro',handbrake:'E-brake',autoDrive:'Gas lock',radioGesture:'Station dial'}
  const desktopMode=()=>document.documentElement.classList.contains('desktop')
  let controls=touch,editingPC=false,selected=null,previousTime=0,stick=null
  const mobileButton=get('editMobileLayout')
  const button=get('arrangeTouch')
  const toolbar=document.createElement('div')
  toolbar.id='layoutBar'
  toolbar.hidden=true
  toolbar.innerHTML='<button aria-pressed="true">Snap</button><button>Reset</button><button>Cancel</button><button class="primary">Save</button><small hidden role="status">Leave room for the other HUD controls</small>'
  document.body.append(toolbar)
  const [snap,reset,back,done]=toolbar.querySelectorAll('button')
  const warning=toolbar.querySelector('small')
  const label=document.createElement('button')
  label.id='layoutSelection'
  label.title='Next item'
  toolbar.prepend(label)
  const guide=document.createElement('span')
  guide.id='layoutHelp'
  toolbar.append(guide)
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
  let draft=null,key,drag=null,mode,wasPinned,pending=null
  const portrait={radioGesture:[.89,.209]}
  const pinned='.tools button,#cityStop,#speed,#rideSocial,#ridePing,#cityRadar,#spotHint,#warp,#quickChat,.stats,#descentChip,#meet'
  const meterPosition=['top','left','right','bottom','transform']
  const dimensions=()=>({w:hud.clientWidth||innerWidth,h:hud.clientHeight||innerHeight})
  const current=()=>hud.clientWidth>hud.clientHeight?'wide':'tall'
  const isPC=()=>draft?editingPC:desktopMode()
  const layoutKey=()=>(isPC()?'desktop':hud.dataset.control)+'-'+(hud.hidden?(innerWidth>innerHeight?'wide':'tall'):current())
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
    const {w,h}=frame?.area??dimensions()
    const x=clamp(pos[0]*w,left+box.width/2,limit.right-box.width/2)
    const y=clamp(pos[1]*h,limit.top+box.height/2,limit.bottom-box.height/2)
    node.classList.add('placed')
    node.style.setProperty('--control-x',x-box.width/2+'px')
    node.style.setProperty('--control-y',y-box.height/2+'px')
  }
  function clearMeterDock(){
    if(!meter.classList.contains('meterPlaced'))return
    meter.classList.remove('meterPlaced')
    for(const side of meterPosition)meter.style.removeProperty(side)
  }
  function placeMeter(wide,limit){
    if(meter.hidden)return
    clearMeterDock()
    if(!hud.classList.contains('city'))return
    // This runs with touch layout changes, not in the frame-rate sampler.
    // Sample after every control, including the radio, has its own dock.
    const placed=[...controls,...hud.querySelectorAll(pinned+',#passMeter,#angleMeter')]
      .map(node=>node.getBoundingClientRect()).filter(b=>b.width&&b.height)
    const box=meter.getBoundingClientRect(),point=meterDock(box,limit,placed,wide)
    if(!point)return
    const [x,y]=point
    if(x===box.left&&y===box.top)return
    // Override the usual portrait online bottom-center anchor only if it
    // collides. Clear these values before measuring the next layout.
    meter.style.setProperty('top',y+'px','important')
    meter.style.left=x+'px'
    meter.style.right=meter.style.bottom='auto'
    meter.style.transform='none'
    meter.classList.add('meterPlaced')
  }
  function apply(){
    const pc=isPC()
    mobileButton.hidden=!desktopMode()
    const title=desktopMode()?'Arrange desktop HUD':'Move driving controls'
    if(button.textContent!==title)button.textContent=title
    if(hud.hidden)return
    const area=dimensions(),wide=area.w>area.h
    const desktop=Object.keys(desktopNames).map(get).filter(Boolean)
    controls=pc?desktop:touch
    for(const node of [...desktop,...touch,get('driveStats'),get('ridePing')])node.classList.remove('placed')
    const activeKey=layoutKey()
    if(draft&&key!==activeKey){
      clearDrag()
      hideLines()
      key=activeKey
      draft=pending[key]??={...saved.touchLayouts[key]}
    }
    const alternateKey=hud.dataset.control+'-'+(wide?'tall':'wide')
    const inheritedControls=(pending?.[alternateKey]??saved.touchLayouts[alternateKey])
    const custom=draft||saved.touchLayouts[activeKey]||{}
    if(pc){
      clearMeterDock()
      placeDesktop(custom,area)
      return
    }
    const defaults=wide&&hud.dataset.control==='touch'&&area.w>=730?landscape:{}
    const positions={...defaults,...custom}
    // Avoid inheriting right-handed defaults over the mirrored CSS layout.
    if(hud.classList.contains('leftHanded'))for(const id in defaults)if(!(id in custom))delete positions[id]
    const limit=safe.getBoundingClientRect()
    const boxes=controls.map(node=>node.getBoundingClientRect())
    for(const [i,node] of controls.entries()){
      if(node.id==='radioGesture'||node===pad&&!hud.classList.contains('fixedPad'))continue
      place(node,positions[node.id],{box:boxes[i],area,limit})
    }
    // Finger-size minimums outrank the reference fractions on a shorter
    // display. Anchor the pedal row, then lift the second row to fit.
    if(positions.handbrake===landscape.handbrake&&positions.nitro===landscape.nitro){
      const hand=get('handbrake'),boost=get('nitro')
      const a=hand.getBoundingClientRect(),b=boost.getBoundingClientRect()
      const ceiling=Math.min(...['gas','brake'].map(id=>get(id).getBoundingClientRect().top).filter(y=>y>0))-8
      const top=Math.min(a.top,b.top,ceiling-Math.max(a.height,b.height))
      const x=Math.min(a.left,b.left-a.width-8)
      if(b.width){
        boost.style.setProperty('--control-y',top+'px')
        if(a.width){
          hand.style.setProperty('--control-x',x+'px')
          hand.style.setProperty('--control-y',top+'px')
        }
      }
    }
    // Until the other orientation has its own layout, carry over edits
    // wherever they fit. An occupied destination keeps the native anchor.
    if(inheritedControls&&!Object.hasOwn(saved.touchLayouts,activeKey)){
      const targets=[...controls,...hud.querySelectorAll(pinned)]
      const occupied=new Map(targets.map(node=>[node,node.getBoundingClientRect()]))
      for(const node of controls){
        const id=node.id,box=occupied.get(node),pos=inheritedControls[id]
        if(!pos||custom[id]||id==='radioGesture'||!box.width||node===pad&&!hud.classList.contains('fixedPad'))continue
        const anchored=node.classList.contains('placed'),x=node.style.getPropertyValue('--control-x'),y=node.style.getPropertyValue('--control-y')
        place(node,pos,{box,area,limit})
        const b=node.getBoundingClientRect()
        let conflict=false
        for(const [other,t] of occupied){
          if(other===node||!t.width||!t.height)continue
          if(b.left<t.right+5&&b.right>t.left-5&&b.top<t.bottom+5&&b.bottom>t.top-5){conflict=true;break}
        }
        if(conflict){
          node.classList.toggle('placed',anchored)
          node.style.setProperty('--control-x',x)
          node.style.setProperty('--control-y',y)
        }else occupied.set(node,b)
      }
    }
    // Radio is shared between control modes. In a new orientation prefer
    // the same edge, then find a clear opening outside the driving line.
    const radio=get('radioGesture'),box=boxes[ids.indexOf('radioGesture')]
    if(!box.width||!box.height)return placeMeter(wide,limit)
    const side=wide?'wide':'tall',alternate=wide?'tall':'wide'
    const inherited=saved.radioDock?.[side]??Object.entries(saved.touchLayouts)
      .find(([k,v])=>k.endsWith('-'+side)&&Array.isArray(v?.radioGesture))?.[1].radioGesture
    const own=custom.radioGesture??(draft?null:inherited)
    if(own){place(radio,own,{box,area,limit});return placeMeter(wide,limit)}
    const reserved=[...controls,...hud.querySelectorAll(pinned)].filter(n=>n!==radio).map(n=>n.getBoundingClientRect())
      .filter(b=>b.width&&b.height)
    const right=!((saved.radioDock?.[alternate]??inheritedControls?.radioGesture)?.[0]<.5)
    const base=wide?landscape.radioGesture:portrait.radioGesture
    const options=[base,[.94,.26],[.94,.37],[.94,.46],[.82,.33],[.82,.44],[.08,.32],[.11,.45],[.12,.52]]
    for(const [x,y] of options){
      place(radio,[right?x:1-x,y],{box,area,limit})
      const b=radio.getBoundingClientRect()
      if(!reserved.some(a=>b.left<a.right+5&&b.right>a.left-5&&b.top<a.bottom+5&&b.bottom>a.top-5))break
    }
    placeMeter(wide,limit)
  }
  function placeDesktop(custom,area){
    // Freeze original row positions before removing any icon from flex flow.
    const limit=safe.getBoundingClientRect()
    const nodes=[...controls,get('driveStats')]
    const ping=get('ridePing')
    if(ping.parentNode===hud)nodes.push(ping)
    const boxes=nodes.map(node=>node.getBoundingClientRect())
    const floated=nodes.some(n=>n.parentElement.matches('.tools')&&custom[n.id])
    for(const [i,node] of nodes.entries()){
      const box=boxes[i]
      if(!box.width||!box.height)continue
      const id=node.id==='driveStats'?'cityStop':node.id==='ridePing'?'rideSocial':node.id
      let pos=custom[id]
      if(!pos&&floated&&node.parentElement.matches('.tools')){
        pos=[(box.left+box.width*.5)/area.w,(box.top+box.height*.5)/area.h]
      }
      if(pos)place(node,pos,{box,area,limit})
    }
  }
  function select(node){
    selected?.classList.remove('selectedControl','overlap')
    selected=node
    selected?.classList.add('selectedControl')
    label.textContent=selected?(editingPC?desktopNames:touchNames)[selected.id]:'HUD'
  }
  function cycle(step){
    finishStick()
    const visible=controls.filter(n=>n.offsetWidth||n.getBoundingClientRect().width)
    const i=visible.indexOf(selected)
    select(visible[i<0?0:(i+step+visible.length)%visible.length])
  }
  label.onclick=()=>cycle(1)
  function cancel(){
    if(!draft)return
    hideLines()
    clearDrag()
    drag=draft=pending=stick=null
    select(null)
    for(const [node,hidden] of previewHidden)node.hidden=hidden
    previewHidden.clear()
    editingPC=false
    hud.classList.remove('pcEditor','touchPreview')
    toolbar.classList.remove('expanded')
    hud.hidden=true
    hud.dataset.control=mode
    hud.classList.remove('editing')
    hud.classList.toggle('fixedPad',wasPinned)
    toolbar.hidden=true
    veil.hidden=false
    button.focus({preventScroll:true})
  }
  function clearDrag(){
    drag?.node.classList.remove('moving','overlap')
    drag=null
    warning.hidden=true
  }
  const previewHidden=new Map()
  function start(desktop){
    if(draft)return
    editingPC=desktop
    mode=hud.dataset.control
    hud.classList.toggle('pcEditor',desktop)
    hud.classList.toggle('touchPreview',!desktop&&desktopMode())
    toolbar.classList.toggle('expanded',desktop||desktopMode())
    guide.textContent=document.documentElement.classList.contains('gamepad')
      ?'D-pad selects · Stick moves · Confirm saves · Back cancels'
      :'Drag or use arrows · Tab selects · Enter saves · Esc cancels'
    previewHidden.set(get('driveRewind'),get('driveRewind').hidden)
    get('driveRewind').hidden=false
    if(!desktop&&desktopMode()){
      hud.dataset.control=saved.useMotion?'motion':saved.control
      for(const [id,hidden] of Object.entries({arrows:hud.dataset.control!=='touch',pedals:hud.dataset.control==='thumb',thumbGuide:hud.dataset.control!=='thumb'})){
        const node=get(id)
        previewHidden.set(node,node.hidden)
        node.hidden=hidden
      }
    }
    wasPinned=hud.classList.contains('fixedPad')
    key=layoutKey()
    pending={}
    draft=pending[key]={...saved.touchLayouts[key]}
    hud.classList.add('editing','fixedPad')
    hud.hidden=false
    veil.hidden=true
    toolbar.hidden=false
    apply()
    cycle(1)
  }
  button.onclick=()=>start(desktopMode())
  mobileButton.onclick=()=>start(false)
  reset.onclick=()=>{clearDrag();stick=null;selected?.classList.remove('overlap');draft=pending[key]={};apply()}
  back.onclick=cancel
  done.onclick=()=>{
    if(!draft||drag)return
    if(stick?.blocked){warning.hidden=false;return}
    finishStick()
    for(const [layout,row] of Object.entries(pending)){
      if(row.thumbGuide&&row.thumbGuide!==saved.touchLayouts[layout]?.thumbGuide){
        wasPinned=saved.analog.fixedPad=true
        get('fixedPad').setAttribute('aria-pressed','true')
        get('anyPad').setAttribute('aria-pressed','false')
        get('padPosition').hidden=false
      }
      if(layout.startsWith('desktop-')){
        saved.touchLayouts[layout]=row
        continue
      }
      const suffix=layout.endsWith('-wide')?'wide':'tall'
      if(!saved.radioDock||typeof saved.radioDock!=='object')saved.radioDock={}
      if(row.radioGesture)saved.radioDock[suffix]=row.radioGesture
      else if(saved.touchLayouts[layout]?.radioGesture)delete saved.radioDock[suffix]
      saved.touchLayouts[layout]=row
    }
    save()
    cancel()
  }
  hud.addEventListener('pointerdown',e=>{
    if(!draft)return
    e.stopImmediatePropagation()
    const node=e.target.closest('button,#thumbGuide,#relic,#cityRadar')
    if(!controls.includes(node)||drag)return
    e.preventDefault()
    finishStick()
    select(node)
    const b=node.getBoundingClientRect()
    const protectedHud=editingPC?[]:[...hud.querySelectorAll(pinned)]
    const occupied=[...controls,...protectedHud,...(editingPC?[]:[toolbar])].filter(other=>other!==node)
      .map(other=>other.getBoundingClientRect()).filter(rect=>rect.width&&rect.height)
    drag={node,box:b,area:dimensions(),limit:safe.getBoundingClientRect(),id:e.pointerId,occupied,
      x:e.clientX-b.left-b.width/2,y:e.clientY-b.top-b.height/2}
    node.classList.add('moving')
    const r=drag.limit
    const stops=drag.stops=[[[drag.area.w/2,0],[r.left,-1],[r.right,1]],[[drag.area.h/2,0],[r.top,-1],[r.bottom,1]]]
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
    const pos=[align(e.clientX-drag.x,0,drag.box.width)/drag.area.w,align(e.clientY-drag.y,1,drag.box.height)/drag.area.h]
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
  // A stick can travel through occupied space without sticking to a snap line.
  // Commit only a free landing. Switching items rolls back an unfinished move.
  function finishStick(){
    if(!stick)return
    stick=null
    warning.hidden=true
    selected?.classList.remove('overlap')
    apply()
  }
  function nudge(dx,dy){
    if(drag||!selected)return
    if(!stick){
      const box=selected.getBoundingClientRect()
      if(!box.width){cycle(1);return}
      const occupied=controls.filter(n=>n!==selected).map(n=>n.getBoundingClientRect()).filter(b=>b.width&&b.height)
      stick={box,area:dimensions(),limit:safe.getBoundingClientRect(),occupied,
        x:box.left+box.width*.5,y:box.top+box.height*.5}
    }
    const {box,area,limit,occupied}=stick
    stick.x=Math.max(limit.left+box.width*.5,Math.min(limit.right-box.width*.5,stick.x+dx))
    stick.y=Math.max(limit.top+box.height*.5,Math.min(limit.bottom-box.height*.5,stick.y+dy))
    const pos=[stick.x/area.w,stick.y/area.h]
    place(selected,pos,stick)
    const b=selected.getBoundingClientRect()
    const blocked=occupied.some(r=>b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top)
    selected.classList.toggle('overlap',blocked)
    stick.blocked=blocked
    warning.hidden=!blocked
    if(!blocked)draft[selected.id]=pos
  }
  function usePad(device,pressed,now){
    const dt=Math.max(.001,Math.min(.04,(now-previousTime)/1000))
    previousTime=now
    if(pressed(1)||pressed(9)){cancel();return}
    if(pressed(0)){done.click();return}
    if(pressed(3)){reset.click();return}
    if(pressed(2))snap.click()
    if(pressed(14)||pressed(12)||pressed(4))cycle(-1)
    if(pressed(15)||pressed(13)||pressed(5))cycle(1)
    const axis=n=>Math.sign(n)*Math.pow(Math.max(0,Math.abs(n)-.18)/.82,1.7)
    const x=axis(device.axes[0]||0),y=axis(device.axes[1]||0)
    const scale=dt*Math.min(1250,Math.max(385,innerWidth*.58))
    if(x||y)nudge(x*scale,y*scale)
  }
  window.addEventListener('keydown',e=>{
    if(!draft)return
    e.stopImmediatePropagation()
    e.preventDefault()
    if(e.key==='Escape')cancel()
    if(e.key==='Enter')done.click()
    if(e.key==='Tab')cycle(e.shiftKey?-1:1)
    const step=e.shiftKey?10:1
    if(e.key.startsWith('Arrow'))nudge(step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),step*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
  },true)
  let scheduled=0,settle=0
  function reflow(){
    if(scheduled)return
    scheduled=requestAnimationFrame(()=>{
      scheduled=0
      if(!draft||key!==layoutKey()){
        stick=null
        selected?.classList.remove('overlap')
        apply()
        if(draft)cycle(0)
      }else if(!drag&&!stick)apply()
    })
  }
  hud.addEventListener('hudmode',()=>{if(!draft)reflow()})
  window.addEventListener('resize',reflow)
  window.visualViewport?.addEventListener('resize',reflow)
  window.addEventListener('orientationchange',()=>{
    clearDrag()
    hideLines()
    reflow()
    clearTimeout(settle)
    settle=setTimeout(reflow,380)
  })
  // Installed WebKit may change the inset without another window resize.
  // Observe only the safe area, never a button moved by apply().
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(reflow)
    observer.observe(safe)
    for(const id of ['quickChat','rideSocial','cityStop'])if(get(id))observer.observe(get(id))
  }
  return {apply,cancel,pad:usePad,get editing(){return !!draft}}
}
