import {createHudCopies,hudControlAction,hudCopyAction,nextHudCopyID,duplicableHudItems} from './hud-control-instances.js'
import {controlInterfaceSize,interfaceSize} from './interface-size.js'
import {meterDock} from './fps-meter.js'
import {passReadoutDock,connectionDock,gasLockDock,quickChatDock,steeringDock,steeringPair} from './drive-docks.js'
import {stationTopDock} from './radio-dock.js'
import {applyLayoutSize,layoutSize,layoutSizeDefault,layoutSizeMinimum,layoutSizeMax,
  interfaceLayoutSize,naturalLayoutSize,resizedLayoutRect,setLayoutSize,stepLayoutSize,usableLayoutSize} from './hud-layout-scale.js'
import './hud-layout-scale.css'
import {hudLayoutControls,hudLayoutLabel,hudLayoutLayers,hudLayoutItems,layoutRowKey,
  optionalHudItems,hudItemVisible,hudLayerChoices,hasHudLayoutRow,readHudLayout,saveHudLayoutRow,fixedThumbFromLayout,fitHudCenter,overlapsHud} from './hud-layout-registry.js'

// Landscape button layout measured from the in-game reference.
const landscape={
  left:[.086,.875],right:[.192,.875],gas:[.879,.865],brake:[.767,.875],
  handbrake:[.790,.718],nitro:[.910,.715],radioGesture:[.824,.186]
}
const portraitRadio=[.89,.209]
const protectedItems='#speed,#ridePing,#spotHint,#cityCrew,#flow,#angleMeter,#angleMeter>.cleanDrift,#wheelMeter,#fps,#perfStats'
const dockObstacles='#driveStats,#hint:not(:empty),#pass:not(:empty),#cityResult,#lightBar,#academyHud,#firstCityCoach'
const siblingRows='.tools,#arrows,#pedals,#passActions,#passMeter,.stats,#academyHud,#lightBar'
const visibleRect=b=>b.width>0&&b.height>0

// Store centers as viewport fractions. Keep input, orientation and driving
// roads independent of connection. Old layout rows are a read-only fallback.
export function installLayout(saved,save,{getLayer=()=>hudLayoutLayers[0]}={}){
  const get=id=>document.getElementById(id)
  const hud=get('hud'),veil=get('veil'),pad=get('thumbGuide'),meter=get('fps')
  const desktopMode=()=>document.documentElement.classList.contains('desktop')
  const button=get('arrangeTouch'),mobileButton=get('editMobileLayout')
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
  reset.title='Reset positions and sizes for this layout'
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
  const safe=document.createElement('i')
  safe.id='touchBounds'
  hud.append(safe)

  let controls=[],editingPC=false,selected=null,previousTime=0,stick=null,actionTap=null,actionFallback=0
  let visibility=null,contextLayer
  let draft=null,key,drag=null,mode,wasPinned,pending=null,edited,thumbMoves,layer,opener,previousHidden
  const angle=get('angleMeter'),copies=createHudCopies(hud,get)
  const scales=new Map(),slots=new Map(),previewHidden=new Map(),previewClass=new Map(),previewNodes=new Set()
  const meterPosition=['top','left','right','bottom','transform']
  const activeLayer=()=>draft?layer:getLayer()
  const device=()=>((draft?editingPC:desktopMode())?'desktop':hud.dataset.control||'touch')
  const dimensions=()=>{
    const b=hud.getBoundingClientRect()
    return {w:b.width||innerWidth,h:b.height||innerHeight,x:b.left,y:b.top}
  }
  const orientation=({w,h})=>w>h?'wide':'tall'
  const context=(area=dimensions())=>[activeLayer(),device(),orientation(area)]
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
  function clearSlot(node){
    slots.get(node)?.remove()
    slots.delete(node)
  }
  function setSize(node,percent){
    if(percent===layoutSizeDefault)scales.delete(node)
    else scales.set(node,percent)
    applyLayoutSize(node,percent)
  }
  const scaleOf=node=>scales.get(node)??layoutSizeDefault
  const touchFloor=()=>device()==='desktop'?0:44
  function unplace(node){
    if(!node.classList.contains('placed'))return
    clearSlot(node)
    node.classList.remove('placed')
    for(const p of ['--control-x','--control-y'])node.style.removeProperty(p)
  }
  function slot(node,box){
    // Leave the original gap in tool, pedal and pass rows while one button
    // is out of flow. An inert span cannot turn into a second live button.
    if(slots.has(node)||!node.parentElement.matches(siblingRows))return
    const ghost=document.createElement('span'),style=getComputedStyle(node)
    ghost.className='hudLayoutSlot'
    ghost.setAttribute('aria-hidden','true')
    Object.assign(ghost.style,{width:box.width+'px',height:box.height+'px',
      gridArea:style.gridArea,margin:style.margin,alignSelf:style.alignSelf,order:style.order})
    node.before(ghost)
    slots.set(node,ghost)
  }
  function place(node,pos,frame,keepSlot=true){
    if(!Array.isArray(pos)||pos.length!==2||!pos.every(Number.isFinite))return
    const {box,area,limit}=frame
    if(!visibleRect(box))return
    const [x,y]=fitHudCenter(area.x+pos[0]*area.w,area.y+pos[1]*area.h,box,limit)
    const natural=naturalLayoutSize(box,scaleOf(node))
    // Classic Thumb already grows the original Nitro via a CSS transform.
    // Bounds still use its visible box, but fixed left/top use the CSS box.
    if(hudControlAction(node)==='nitro'&&!hud.classList.contains('analog')&&hud.dataset.control==='thumb'){
      natural.width=node.offsetWidth||natural.width
      natural.height=node.offsetHeight||natural.height
    }
    if(keepSlot&&!hudCopyAction(node.id))slot(node,natural)
    // The Join button is inside Last Light's translated card, so CSS fixed
    // positioning uses that card's padding origin, not the viewport.
    const parent=hudControlAction(node)==='lightJoin'?node.parentElement:null
    const local=parent?.getBoundingClientRect()
    node.classList.add('placed')
    node.style.setProperty('--control-x',x-natural.width/2-(local?local.left+parent.clientLeft:0)+'px')
    node.style.setProperty('--control-y',y-natural.height/2-(local?local.top+parent.clientTop:0)+'px')
    return [(x-area.x)/area.w,(y-area.y)/area.h]
  }
  function clearMeterDock(){
    if(!meter.classList.contains('meterPlaced'))return
    meter.classList.remove('meterPlaced')
    for(const side of meterPosition)meter.style.removeProperty(side)
  }
  function reserved(except,editing=false){
    const nodes=new Set([...controls,...hud.querySelectorAll(protectedItems),meter])
    if(editing)nodes.add(toolbar)
    nodes.delete(except)
    // A ping nested in Connection and text inside a movable card are one hitbox.
    return [...nodes].filter(n=>n&&!except?.contains(n)&&!n.contains(except))
  }
  function rects(nodes){
    return [...nodes].map(n=>n.getBoundingClientRect()).filter(visibleRect)
  }
  function placeMeter(wide,limit){
    clearMeterDock()
    if(meter.hidden)return
    const box=meter.getBoundingClientRect()
    if(!visibleRect(box))return
    const placed=rects(new Set([...reserved(meter),...hud.querySelectorAll(dockObstacles)]))
    const fits=box.left>=limit.left&&box.right<=limit.right&&box.top>=limit.top&&box.bottom<=limit.bottom
    if(!hud.classList.contains('city')&&fits&&!placed.some(a=>overlapsHud(a,box,2)))return
    const radio=get('radioGesture').getBoundingClientRect()
    const target=wide&&visibleRect(radio)&&overlapsHud(radio,box,5)?
      {left:box.left,top:radio.bottom+6,width:box.width,height:box.height}:box
    const point=meterDock(target,limit,placed,wide)
    if(!point)return
    const [x,y]=point
    if(x===box.left&&y===box.top)return
    meter.style.setProperty('top',y+'px','important')
    meter.style.left=x+'px'
    meter.style.right=meter.style.bottom='auto'
    meter.style.transform='none'
    meter.classList.add('meterPlaced')
  }
  function anchorQuickChat(limit){
    const button=get('quickChat'),panel=get('quickPhrases')
    if(!panel||panel.hidden)return
    const dock=button?.classList.contains('placed')
    panel.classList.toggle('hudPopupPlaced',dock)
    if(!dock)return
    const b=button.getBoundingClientRect(),gap=7
    const width=Math.min(panel.getBoundingClientRect().width,limit.right-limit.left)
    const below=limit.bottom-b.bottom-gap,above=b.top-limit.top-gap
    const lower=below>=above
    panel.style.setProperty('--hud-popup-x',Math.max(limit.left,Math.min(limit.right-width,b.right-width))+'px')
    panel.style.setProperty('--hud-popup-y',(lower?b.bottom+gap:b.top-gap)+'px')
    panel.style.setProperty('--hud-popup-height',Math.max(0,lower?below:above)+'px')
    panel.style.setProperty('--hud-popup-shift',lower?'none':'translateY(-100%)')
  }
  function nextDraft(id,profile,side){
    key=layoutRowKey(id,profile,side)
    draft=pending[key]??=readHudLayout(saved,id,profile,side)
  }
  function applyVisibility(){
    for(const id of optionalHudItems){
      const node=get(id)
      if(node)node.classList.toggle('userHudHidden',!hudItemVisible(visibility??saved.hudVisibility,id))
    }
  }
  function toggleVisibility(){
    if(!draft||drag||!selected||!optionalHudItems.includes(selected.id))return
    const id=selected.id
    visibility[id]=!hudItemVisible(visibility,id)
    applyVisibility()
    showSize()
  }
  function retireCopy(node){
    if(selected===node)select(null)
    unplace(node)
    setSize(node,layoutSizeDefault)
  }
  function apply(){
    mobileButton.hidden=!desktopMode()
    const title=desktopMode()?'Arrange desktop HUD':'Move driving controls'
    if(button.textContent!==title)button.textContent=title
    applyVisibility()
    // Restore the authored position before measuring a different pass or orientation.
    if(angle?.style.translate)angle.style.removeProperty('translate')
    if(hud.hidden)return
    const area=dimensions(),[id,profile,side]=context(area),wide=side==='wide'
    const limit=safe.getBoundingClientRect()
    if(draft&&key!==layoutRowKey(id,profile,side)){
      clearDrag()
      stick=null
      hideLines()
      nextDraft(id,profile,side)
    }
    for(const controlId of hudLayoutControls){
      const node=get(controlId)
      if(node)unplace(node)
    }
    const custom=draft??readHudLayout(saved,id,profile,side)
    const aliases=copies.sync(custom,retireCopy)
    controls=[...hudLayoutItems(id,profile).map(get).filter(n=>n&&hud.contains(n)),...aliases]
    for(const node of aliases){
      if(draft){node.dataset.layoutItem='';node.dataset.layoutPreview=''}
      else{delete node.dataset.layoutItem;delete node.dataset.layoutPreview}
    }
    const other=wide?'tall':'wide',otherKey=layoutRowKey(id,profile,other)
    const activeKey=layoutRowKey(id,profile,side)
    const alternate=pending?.[otherKey]??readHudLayout(saved,id,profile,other)
    const ownRow=hasHudLayoutRow(saved,id,profile,side)||
      Object.hasOwn(saved.touchLayouts??{},profile+'-'+side)||edited?.has(activeKey)
    const defaults=wide&&profile==='touch'&&area.w>=730?landscape:{}
    const positions={...defaults,...custom}
    // Avoid inheriting right-handed defaults over the mirrored CSS layout.
    if(hud.classList.contains('leftHanded'))for(const id in defaults)if(!(id in custom))delete positions[id]
    const inherit=!ownRow&&profile!=='desktop',fixedPad=hud.classList.contains('fixedPad')
    const radio=get('radioGesture'),boxes=new Map(),ui=interfaceSize(saved.interfaceScale)
    radio.classList.remove('compactDock')
    for(const node of controls){
      const id=node.id
      // An untouched flow control needs no initial rectangle. Collision
      // scans still read all reserved live controls when a dock needs them.
      const placeable=(node!==pad||fixedPad)&&(positions[id]||inherit&&alternate[id])
      if(ui!==100||placeable||node===radio||scales.has(node)||layoutSize(custom,id)!==layoutSizeDefault)
        boxes.set(node,node.getBoundingClientRect())
    }
    // Measure again only for the user's rescaled controls. Untouched HUD
    // nodes never pick up a CSS scale or an extra frame/layout measurement.
    for(const node of scales.keys())if(!boxes.has(node)){
      setSize(node,layoutSizeDefault)
    }
    const floor=touchFloor()
    for(const [node,box] of boxes){
      const previous=scaleOf(node)
      if(ui===100&&previous===layoutSizeDefault&&layoutSize(custom,node.id)===layoutSizeDefault)continue
      const natural=naturalLayoutSize(box,previous),base=interfaceLayoutSize(natural,controlInterfaceSize(hudControlAction(node),ui),floor)
      const next=base.percent*usableLayoutSize(custom,node.id,base,floor)/100
      if(next!==previous){
        setSize(node,next)
        boxes.set(node,node.getBoundingClientRect())
      }
    }
    for(const [node,box] of boxes){
      if(node===pad&&!fixedPad||node===radio)continue
      const pos=positions[node.id]
      place(node,pos,{box,area,limit},pos!==defaults[node.id])
    }
    // Notch clamping can move the outer arrow into the second arrow.
    // Keep the reference positions when they already leave a usable gap.
    const left=get('left'),rightArrow=get('right')
    if(positions.left===landscape.left&&positions.right===landscape.right){
      const a=left.getBoundingClientRect(),b=rightArrow.getBoundingClientRect()
      const pair=visibleRect(a)&&visibleRect(b)&&steeringPair(a,b,limit)
      if(pair){
        left.style.setProperty('--control-x',pair[0]+'px')
        rightArrow.style.setProperty('--control-x',pair[1]+'px')
      }
    }
    // Finger-size minimums outrank the reference fractions on a shorter display.
    if(positions.handbrake===landscape.handbrake&&positions.nitro===landscape.nitro&&positions.nitro){
      const hand=get('handbrake'),boost=get('nitro')
      const a=hand.getBoundingClientRect(),b=boost.getBoundingClientRect()
      const ceiling=Math.min(...['gas','brake'].map(id=>get(id).getBoundingClientRect().top).filter(y=>y>0))-8
      const top=Math.max(limit.top,Math.min(a.width?a.top:b.top,b.top,ceiling-Math.max(a.height,b.height)))
      const x=Math.max(limit.left,Math.min(a.left,b.left-a.width-8))
      if(b.width){
        boost.style.setProperty('--control-y',top+'px')
        if(a.width){
          hand.style.setProperty('--control-x',x+'px')
          hand.style.setProperty('--control-y',top+'px')
        }
      }
    }
    // Till the other orientation has its own layout, inherit only positions
    // which do not collide with a button or a read-only HUD element there.
    const inherited=new Set()
    if(inherit){
      let occupied
      for(const [node,box] of boxes){
        const id=node.id,pos=alternate[id]
        if(!pos||custom[id]||node===radio||!visibleRect(box)||node===pad&&!fixedPad)continue
        // Most layouts have no eligible fallback controls. Measure the live
        // HUD only before placing the first candidate from the other orientation.
        occupied??=new Map(reserved(null,!!draft).map(n=>[n,n.getBoundingClientRect()]))
        const anchored=node.classList.contains('placed')
        place(node,pos,{box,area,limit})
        const b=node.getBoundingClientRect()
        const conflict=[...occupied].some(([n,r])=>n!==node&&!node.contains(n)&&visibleRect(r)&&overlapsHud(b,r,5))
        if(conflict){
          unplace(node)
          if(anchored)place(node,positions[id],{box,area,limit},positions[id]!==defaults[id])
        }else{
          inherited.add(node)
          occupied.set(node,b)
        }
      }
    }
    const box=boxes.get(radio),recover=get('recoverCity'),hostNode=get('rideSocial'),gasLock=get('autoDrive'),
      coach=get('firstCityCoach'),chat=get('quickChat')
    // Unspecified stock controls follow the safe-area layout. Never re-dock
    // an explicit (or inherited) position and never write one to the save.
    const stock=node=>profile!=='desktop'&&controls.includes(node)&&!custom[node.id]&&!inherited.has(node)
    const mirrored=hud.classList.contains('leftHanded')
    const anchor=profile==='touch'?(mirrored?rightArrow:left):profile==='thumb'&&fixedPad?pad:null
    const recoverBox=anchor&&stock(recover)&&!recover.hidden&&recover.getBoundingClientRect()
    const stockRecover=recoverBox&&visibleRect(recoverBox)
    const stockHost=stock(hostNode)&&!hostNode.hidden
    const stockGasLock=stock(gasLock)&&!gasLock.hidden&&!gasLock.classList.contains('userHudHidden')
    const stockChat=chat&&stock(chat)&&!chat.hidden
    if(coach)unplace(coach)
    if(stockRecover)place(recover,[.08,.64],{box:recoverBox,area,limit},false) // release its old toolbar slot before measuring neighbours
    if(box&&visibleRect(box)&&custom.radioGesture)place(radio,custom.radioGesture,{box,area,limit})
    // Share one geometry snapshot across the docks. Move the least
    // important touch control (radio) last; the read-only FPS counter
    // moves out of these controls' way afterwards. Treat ping as part of Connection.
    let geometry
    function parked(except,ignore){
      if(!geometry){
        const nodes=new Set([...reserved(null,!!draft),...hud.querySelectorAll(dockObstacles)])
        geometry=new Map([...nodes].map(n=>[n,n.getBoundingClientRect()]))
      }
      return [...geometry].filter(([n,b])=>visibleRect(b)&&n!==meter&&n!==except&&!ignore?.has(n)&&!n.contains(except)&&!except.contains(n)&&
        (n!==radio||!!custom.radioGesture)&&!(n.id==='ridePing'&&hostNode?.contains(n))).map(([,b])=>b)
    }
    function dock(node,box,point){
      if(!point)return false
      place(node,[(point[0]+box.width/2-area.x)/area.w,(point[1]+box.height/2-area.y)/area.h],{box,area,limit},false)
      geometry.set(node,node.getBoundingClientRect())
      return true
    }
    // A scaled/custom horn can extend into the stock rewind hitbox (or
    // vice versa). Prefer moving the stock item. If *both* saved hitboxes
    // actually intersect on this viewport, separate them only for this ride;
    // never rewrite their saved centers or move a merely close custom pair.
    const horn=get('driveHorn'),rewind=get('driveRewind')
    if(!draft&&wide&&profile!=='desktop'&&!horn.hidden&&!rewind.hidden){
      const hb=horn.getBoundingClientRect(),rb=rewind.getBoundingClientRect()
      if(visibleRect(hb)&&visibleRect(rb)&&overlapsHud(hb,rb,6)){
        const move=stock(rewind)?rewind:stock(horn)?horn:overlapsHud(hb,rb)?rewind:null
        if(move){
          const box=move===horn?hb:rb,occupied=parked(move)
          dock(move,box,meterDock(box,limit,occupied,false,6))
        }
      }
    }
    // Keep the new two-finger manoeuvre clear of the existing pedals,
    // steering, tools and readouts. Only stock placement can move.
    const burn=get('burnout')
    if(burn&&stock(burn)&&!burn.hidden&&!burn.classList.contains('userHudHidden')){
      const occupied=parked(burn),b=geometry.get(burn)
      if(b&&visibleRect(b)&&occupied.some(o=>overlapsHud(o,b,4)))
        dock(burn,b,meterDock(b,limit,occupied,false,4))
    }
    // A very short preview displays mutually exclusive actions together.
    // Keep its existing docks if packing the extra readouts can displace the radio onto pedals.
    const crampedPreview=draft&&wide&&area.w<620&&area.h<350
    if((id==='city-pass'||id==='downhill')&&profile!=='desktop'&&!crampedPreview){
      // On a pass the timer and its three commands form one fixed rail. City
      // invitations and radar normally live on those same rows; unlike a
      // flat top offset, measured free space works with a notch, real
      // invite text, an expanded timer and the editor's toolbar.
      const radar=get('cityRadar'),badge=angle?.querySelector('.cleanDrift')
      const pendingReadouts=new Set([angle,badge])
      if(radar&&stock(radar))pendingReadouts.add(radar)
      for(const node of [get('streetDuel'),radar]){
        if(!node||!stock(node)||node.hidden)continue
        pendingReadouts.delete(node)
        const occupied=parked(node,pendingReadouts),b=geometry.get(node)
        if(b&&visibleRect(b)&&occupied.some(o=>overlapsHud(o,b,1))){
          dock(node,b,meterDock(b,limit,occupied,false,4)??meterDock(b,limit,occupied,false,1))
        }
      }
      if(angle&&!angle.hidden){
        const occupied=parked(angle)
        const shift=passReadoutDock(geometry.get(angle),geometry.get(badge),limit,occupied)
        if(shift){
          angle.style.translate=shift[0]+'px '+shift[1]+'px'
          geometry.set(angle,angle.getBoundingClientRect())
          if(badge)geometry.set(badge,badge.getBoundingClientRect())
        }
      }
    }
    if(stockGasLock){
      const occupied=parked(gasLock),bounds=geometry.get(gasLock)
      const district=get('cityStop').getBoundingClientRect()
      const card=visibleRect(district)?district:get('driveStats').getBoundingClientRect()
      if(bounds&&visibleRect(bounds))dock(gasLock,bounds,gasLockDock(bounds,limit,occupied,card,area.x+area.w*.205-bounds.width/2))
    }
    if(profile==='thumb'&&fixedPad&&coach&&!coach.hidden){
      const occupied=parked(coach),bounds=geometry.get(coach)
      if(bounds&&visibleRect(bounds)&&occupied.some(a=>overlapsHud(a,bounds,5))){
        dock(coach,bounds,meterDock(bounds,limit,occupied,false,5))
      }
    }
    if(stockRecover){
      const occupied=parked(recover),anchorBox=geometry.get(anchor)
      const indicator=anchor===pad?28:0 // room for the active NITRO / E-brake badge
      if(!dock(recover,recoverBox,steeringDock(recoverBox,limit,occupied,anchorBox,{indicator}))){
        unplace(recover)
        geometry=null // the toolbar takes its old width again
      }
    }
    if(stockHost){
      const occupied=parked(hostNode),bounds=geometry.get(hostNode)
      if(bounds&&visibleRect(bounds))dock(hostNode,bounds,connectionDock(bounds,limit,occupied,hud.querySelector('.tools').getBoundingClientRect()))
    }
    if(stockChat){
      const occupied=parked(chat),bounds=geometry.get(chat)
      if(bounds&&visibleRect(bounds)&&occupied.some(a=>overlapsHud(a,bounds,5))){
        dock(chat,bounds,quickChatDock(bounds,limit,occupied))
      }
    }
    function dockRadio(box,obstacles,sideOnly){
      const preferred=wide?landscape.radioGesture:portraitRadio
      const right=!(alternate.radioGesture?.[0]<.5)
      const mid=(limit.left+limit.right)/2
      const lane=!sideOnly?limit:right?
        {left:mid-box.width/2,right:limit.right,top:limit.top,bottom:limit.bottom}:
        {left:limit.left,right:mid+box.width/2,top:limit.top,bottom:limit.bottom}
      const centered=(x,y)=>[(x-area.x)/area.w,(y-area.y)/area.h]
      const options=[preferred,[.94,.26],[.94,.37],[.94,.46],[.82,.33],[.82,.44],[.08,.32],[.11,.45],[.12,.52]]
        .map(([x,y])=>[right?x:1-x,y])
      const host=get('rideSocial')?.getBoundingClientRect()
      let alignedTop=null
      if(wide||radio.classList.contains('withStation')){
        const top=stationTopDock(box,limit,obstacles,{height:area.h,right,host,belowTools:wide,
          toolbar:hud.querySelector('.tools').getBoundingClientRect()})
        if(top){
          alignedTop=centered(...top)
          options.unshift(alignedTop)
        }
      }
      function tryDock(pos,gap){
        place(radio,pos,{box,area,limit})
        const b=radio.getBoundingClientRect()
        return b.left>=lane.left-.5&&b.right<=lane.right+.5&&b.top>=lane.top-.5&&b.bottom<=lane.bottom+.5&&
          !obstacles.some(a=>overlapsHud(b,a,gap))
      }
      // The top-band solver can use tighter spacing on a short phone.
      for(const pos of options)if(tryDock(pos,pos===alignedTop?1:5))return true
      const [x,y]=options[0]
      const fit=meterDock({left:area.x+x*area.w-box.width/2,top:area.y+y*area.h-box.height/2,width:box.width,height:box.height},
        lane,obstacles,false)
      if(fit&&tryDock(centered(fit[0]+box.width/2,fit[1]+box.height/2),4.5))return true
      unplace(radio)
      return false
    }
    if(box&&visibleRect(box)&&!custom.radioGesture&&profile!=='desktop'){
      const obstacles=parked(radio)
      if(!dockRadio(box,obstacles,true)){
        // On a very crowded driving layer preserve the reachable side even
        // if its free slot fits the button but not the station title.
        const hasTitle=radio.classList.contains('withStation')
        function compact(sideOnly){
          if(!hasTitle)return false
          radio.classList.add('compactDock')
          if(dockRadio(radio.getBoundingClientRect(),obstacles,sideOnly))return true
          radio.classList.remove('compactDock')
          return false
        }
        if(!compact(true)&&!dockRadio(box,obstacles,false))compact(false)
      }
    }
    if(profile==='desktop')clearMeterDock()
    else placeMeter(wide,limit)
    anchorQuickChat(limit)
  }
  function select(node){
    selected?.classList.remove('selectedControl','overlap')
    selected=node
    selected?.classList.add('selectedControl')
    label.textContent=selected?hudLayoutLabel(selected.id):'HUD'
    showSize()
  }
  function showSize(){
    const box=selected?.getBoundingClientRect()
    const enabled=!!(draft&&selected&&visibleRect(box))
    const natural=enabled?interfaceLayoutSize(naturalLayoutSize(box,scaleOf(selected)),controlInterfaceSize(hudControlAction(selected),interfaceSize(saved.interfaceScale)),touchFloor()):null
    const value=enabled?usableLayoutSize(draft,selected.id,natural,touchFloor()):layoutSizeDefault
    hud.dispatchEvent(new CustomEvent('hudlayoutsize',{detail:{value,
      min:layoutSizeMinimum(natural,touchFloor()),max:layoutSizeMax,enabled,name:label.textContent,
      optional:!!draft&&!!selected&&!hudCopyAction(selected.id)&&optionalHudItems.includes(selected.id),visible:hudItemVisible(visibility,selected?.id),
      removable:!!draft&&!!hudCopyAction(selected?.id),copyable:!!draft&&selected?.tagName==='BUTTON'&&
        duplicableHudItems.includes(selected.id)&&!!nextHudCopyID(draft,selected.id)}}))
  }
  function copySelected(){
    if(!draft||drag||selected?.tagName!=='BUTTON')return false
    finishStick()
    const source=selected,control=source.id,id=nextHudCopyID(draft,control)
    if(!id)return false
    const box=source.getBoundingClientRect(),area=dimensions(),limit=safe.getBoundingClientRect()
    if(!visibleRect(box))return false
    // Keep the entire hitbox and the existing item scale. A crowded HUD
    // refuses the copy rather than shrinking or covering the original.
    const occupied=rects(reserved(null,true)),landing=meterDock(box,limit,occupied,false,4)
    if(!landing){warning.hidden=false;return false}
    const [x,y]=landing
    draft[id]=[(x+box.width/2-area.x)/area.w,(y+box.height/2-area.y)/area.h]
    setLayoutSize(draft,id,layoutSize(draft,control))
    const previouslyEdited=edited.has(key)
    edited.add(key)
    apply()
    const duplicate=get(id)
    if(!duplicate||blockedRect(duplicate.getBoundingClientRect(),{limit,occupied})){
      delete draft[id];setLayoutSize(draft,id,layoutSizeDefault)
      if(!previouslyEdited)edited.delete(key)
      apply();warning.hidden=false
      return false
    }
    warning.hidden=true
    select(duplicate)
    return true
  }
  function removeSelected(){
    if(!draft||drag||!hudCopyAction(selected?.id))return false
    finishStick()
    const id=selected.id,action=hudCopyAction(id)
    select(null)
    delete draft[id]
    setLayoutSize(draft,id,layoutSizeDefault)
    edited.add(key)
    apply()
    select(get(action))
    return true
  }
  function resizeSelected(delta){
    if(!draft||drag||!selected)return false
    finishStick()
    const node=selected,frame=beginMove(node),{box,area,limit}=frame
    if(!visibleRect(box))return false
    const x=box.left+box.width/2,y=box.top+box.height/2
    const natural=interfaceLayoutSize(naturalLayoutSize(box,scaleOf(node)),controlInterfaceSize(hudControlAction(node),interfaceSize(saved.interfaceScale)),touchFloor())
    const current=usableLayoutSize(draft,node.id,natural,touchFloor())
    const next=stepLayoutSize(draft,node.id,delta,natural,touchFloor())
    if(next===current)return false
    const preview=resizedLayoutRect({...natural,left:x-natural.width/2,top:y-natural.height/2},next)
    const [centerX,centerY]=fitHudCenter(x,y,preview,limit)
    const exact={left:centerX-preview.width/2,right:centerX+preview.width/2,
      top:centerY-preview.height/2,bottom:centerY+preview.height/2}
    if(blockedRect(exact,frame)){
      warning.hidden=false
      return false
    }
    warning.hidden=true
    setLayoutSize(draft,node.id,next)
    commitMove(node,[(centerX-area.x)/area.w,(centerY-area.y)/area.h],false)
    apply()
    showSize()
    return true
  }
  function cycle(step){
    finishStick()
    const visible=controls.filter(n=>visibleRect(n.getBoundingClientRect()))
    const i=visible.indexOf(selected)
    select(visible[i<0?0:(i+step+visible.length)%visible.length])
  }
  label.onclick=()=>cycle(1)

  function setPreviewHidden(node,hidden){
    if(!node)return
    if(!previewHidden.has(node))previewHidden.set(node,node.hidden)
    node.hidden=hidden
  }
  function setPreviewClass(name,on){
    if(!previewClass.has(name))previewClass.set(name,hud.classList.contains(name))
    hud.classList.toggle(name,on)
  }
  function updatePreview(){
    const road=layer
    const city=road.startsWith('city')
    const mountain=road==='city-pass'||road==='downhill'
    const editDevice=device()
    const ids=new Set(hudLayoutItems(layer,editDevice))
    hud.dataset.layoutLayer=layer
    setPreviewClass('city',city)
    setPreviewClass('passDash',mountain)
    setPreviewClass('passRoad',road==='downhill')
    setPreviewClass('arcade',road==='highway')
    setPreviewClass('practice',road==='academy')
    setPreviewClass('duel',false)
    setPreviewClass('analog',road!=='highway'||saved.handling!=='classic')
    if(!hud.classList.contains('analog')){ids.delete('handbrake');ids.delete('burnout')}
    setPreviewClass('inLight',road==='city-light')
    for(const n of previewNodes){
      delete n.dataset.layoutPreview
      delete n.dataset.layoutItem
    }
    previewNodes.clear()
    const mark=n=>{n.dataset.layoutPreview='';previewNodes.add(n)}
    for(const id of hudLayoutControls){
      const node=get(id)
      if(!node||!hud.contains(node))continue
      setPreviewHidden(node,!ids.has(id))
      if(!ids.has(id))continue
      node.dataset.layoutItem=''
      for(let el=node;el!==hud;el=el.parentElement){
        mark(el)
        if(el!==node)setPreviewHidden(el,false)
      }
    }
    for(const node of [safe,...hud.querySelectorAll(protectedItems)])mark(node)
    for(const button of get('streetDuel')?.querySelectorAll('button')??[])
      setPreviewHidden(button,!ids.has('streetDuel'))
    // No standings/quick messages/radio dialogs or live actions in preview.
    setPreviewHidden(get('roster'),true)
    setPreviewHidden(get('radioPicker'),true)
    setPreviewHidden(get('quickPhrases'),true)
    hud.dispatchEvent(new CustomEvent('hudlayoutlayer',{detail:{layer,choices:hudLayerChoices(contextLayer)}}))
  }
  function clearDrag(){
    const move=drag
    drag=null
    if(move){
      move.node.classList.remove('moving','overlap')
      try{if(hud.hasPointerCapture(move.id))hud.releasePointerCapture(move.id)}catch{}
    }
    warning.hidden=true
  }
  function selectLayer(next){
    if(!draft||!hudLayoutLayers.includes(next)||layer===next)return false
    clearDrag()
    hideLines()
    stick=null
    select(null)
    layer=next
    nextDraft(...context())
    updatePreview()
    apply()
    cycle(1)
    return true
  }
  function cancel(){
    clearActionTap()
    if(!draft)return
    hideLines()
    clearDrag()
    drag=draft=pending=stick=null
    edited=thumbMoves=visibility=null
    applyVisibility()
    select(null)
    for(const [node,hidden] of previewHidden)node.hidden=hidden
    previewHidden.clear()
    for(const [name,on] of previewClass)hud.classList.toggle(name,on)
    previewClass.clear()
    for(const n of previewNodes){
      delete n.dataset.layoutPreview
      delete n.dataset.layoutItem
    }
    previewNodes.clear()
    delete hud.dataset.layoutLayer
    editingPC=false
    hud.classList.remove('pcEditor','touchPreview')
    toolbar.classList.remove('expanded')
    hud.hidden=true
    if(mode===undefined)delete hud.dataset.control
    else hud.dataset.control=mode
    hud.classList.remove('editing')
    hud.classList.toggle('fixedPad',wasPinned)
    toolbar.hidden=true
    veil.hidden=previousHidden
    for(const id of hudLayoutControls){const n=get(id);if(n)unplace(n)}
    copies.sync({},retireCopy)
    for(const node of scales.keys())setSize(node,layoutSizeDefault)
    opener?.focus({preventScroll:true})
  }
  function open({desktop=desktopMode(),source=button,layer:requested}={}){
    if(draft)return false
    editingPC=desktop
    opener=source
    previousHidden=veil.hidden
    mode=hud.dataset.control
    layer=hudLayoutLayers.includes(requested)?requested:getLayer()
    if(!hudLayoutLayers.includes(layer))layer=hudLayoutLayers[0]
    contextLayer=layer
    visibility=Object.fromEntries(optionalHudItems.filter(id=>typeof saved.hudVisibility?.[id]==='boolean').map(id=>[id,saved.hudVisibility[id]]))
    hud.classList.toggle('pcEditor',desktop)
    hud.classList.toggle('touchPreview',!desktop&&desktopMode())
    toolbar.classList.toggle('expanded',desktop||desktopMode())
    guide.textContent=document.documentElement.classList.contains('gamepad')
      ?'D-pad selects · Stick moves · R3 shows/hides · L2/R2 previews · A/B saves/cancels'
      :'Drag or use arrows · Tab selects · Enter saves · Esc cancels'
    if(!desktop&&desktopMode())hud.dataset.control=saved.useMotion?'motion':saved.control
    wasPinned=hud.classList.contains('fixedPad')
    const viewport={w:innerWidth,h:innerHeight}
    pending={}
    edited=new Set()
    thumbMoves=new Set()
    // Opening from paused Settings unhides the HUD only after this snapshot.
    nextDraft(layer,desktop?'desktop':hud.dataset.control||'touch',orientation(viewport))
    hud.classList.add('editing','fixedPad')
    hud.hidden=false
    veil.hidden=true
    toolbar.hidden=false
    updatePreview()
    apply()
    cycle(1)
    return true
  }
  button.onclick=()=>open()
  mobileButton.onclick=()=>open({desktop:false,source:mobileButton})
  reset.onclick=()=>{
    if(!draft)return
    clearDrag()
    stick=null
    selected?.classList.remove('overlap')
    draft=pending[key]={}
    edited.add(key)
    thumbMoves.delete(key)
    apply()
    if(selected)showSize();else cycle(1)
  }
  back.onclick=cancel
  function clearActionTap(){
    actionTap=null
    clearTimeout(actionFallback)
    actionFallback=0
  }
  done.onclick=()=>{
    clearActionTap()
    if(!draft||drag)return
    if(stick?.blocked){warning.hidden=false;return}
    finishStick()
    for(const layout of edited){
      const row=pending[layout]
      const [layer,kind]=layout.split('/')
      const separator=kind.lastIndexOf('-')
      const before=readHudLayout(saved,layer,kind.slice(0,separator),kind.slice(separator+1))
      if(thumbMoves.has(layout)&&row.thumbGuide&&row.thumbGuide.some((n,i)=>n!==before.thumbGuide?.[i])){
        fixedThumbFromLayout(saved.analog)
        wasPinned=true
        for(const id of ['fixedPad','anyPad','anywherePad'])get(id)?.setAttribute('aria-pressed',String(id==='fixedPad'))
        get('padPosition').hidden=false
      }
      saveHudLayoutRow(saved,layout,row)
    }
    if(Object.keys(visibility).length)saved.hudVisibility=visibility
    save()
    cancel()
  }

  // Browsers can drop the compatibility click immediately after dragging
  // a HUD item or rotating. Keep native buttons and keyboard behavior. If
  // a trusted, stationary tap still has no click, activate exactly once.
  let fallbackButton=null
  const inside=(e,button)=>button.contains(document.elementFromPoint(e.clientX,e.clientY))
  const moved=(e,tap)=>Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>12
  toolbar.addEventListener('pointerdown',e=>{
    if(!e.isTrusted)return
    fallbackButton=null
    const action=e.target.closest('button')
    if(!action||action.disabled||e.pointerType!=='touch'||!e.isPrimary||e.button!==0||!draft||drag||!inside(e,action))return
    clearActionTap()
    actionTap={id:e.pointerId,x:e.clientX,y:e.clientY,draft,action,time:e.timeStamp}
  })
  toolbar.addEventListener('pointermove',e=>{
    if(actionTap?.id===e.pointerId&&moved(e,actionTap))clearActionTap()
  })
  for(const name of ['pointercancel','lostpointercapture'])toolbar.addEventListener(name,e=>{
    if(actionTap?.id===e.pointerId)clearActionTap()
  })
  toolbar.addEventListener('pointerup',e=>{
    const tap=actionTap
    if(!tap||tap.id!==e.pointerId)return
    clearActionTap()
    if(!e.isTrusted||e.pointerType!=='touch'||draft!==tap.draft||drag||moved(e,tap)||!inside(e,tap.action)||e.timeStamp-tap.time>750)return
    actionFallback=setTimeout(()=>{
      if(draft!==tap.draft||drag||toolbar.hidden||!tap.action.isConnected||tap.action.disabled||!tap.action.getClientRects().length)return
      fallbackButton=tap.action
      tap.action.click()
    },350)
  })
  toolbar.addEventListener('click',e=>{
    const action=e.target.closest('button')
    if(fallbackButton&&action===fallbackButton&&e.isTrusted&&e.detail>0){
      // A late compatibility click from that same contact. Fresh presses
      // clear this guard on pointerdown; keyboard clicks have detail 0.
      fallbackButton=null
      e.preventDefault()
      e.stopImmediatePropagation()
      return
    }
    clearActionTap()
  },true)
  function abandonEditorDrag(){
    if(!drag)return
    clearDrag()
    hideLines()
    if(document.hidden)reflow()
    else apply()
  }
  window.addEventListener('blur',()=>{clearActionTap();abandonEditorDrag()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearActionTap();abandonEditorDrag()}})
  window.addEventListener('pointerdown',e=>{
    // A new primary touch cannot coexist with an earlier touch drag. A
    // missed terminal event must not permanently block every toolbar action.
    if(drag?.type==='touch'&&e.pointerType==='touch'&&e.isPrimary===true)abandonEditorDrag()
  },true)

  function beginMove(node){
    const box=node.getBoundingClientRect()
    const occupied=rects(reserved(node,true))
    return {box,area:dimensions(),limit:safe.getBoundingClientRect(),occupied}
  }
  function blockedRect(b,{limit:r,occupied}){
    return b.left<r.left-.5||b.right>r.right+.5||b.top<r.top-.5||b.bottom>r.bottom+.5||
      occupied.some(other=>overlapsHud(b,other))
  }
  const landing=(node,frame)=>blockedRect(node.getBoundingClientRect(),frame)
  function commitMove(node,pos,move=true){
    draft[node.id]=pos
    edited.add(key)
    if(move&&node===pad)thumbMoves.add(key)
  }
  hud.addEventListener('pointerdown',e=>{
    if(!draft)return
    e.stopImmediatePropagation()
    const node=e.target.closest('[data-layout-item]')
    if(!controls.includes(node)||drag)return
    e.preventDefault()
    finishStick()
    select(node)
    const frame=beginMove(node),{box,area,limit:r}=frame
    if(!visibleRect(box))return
    drag={...frame,node,id:e.pointerId,type:e.pointerType,x:e.clientX-box.left-box.width/2,y:e.clientY-box.top-box.height/2}
    node.classList.add('moving')
    const stops=drag.stops=[[[area.x+area.w/2,0],[r.left,-1],[r.right,1]],[[area.y+area.h/2,0],[r.top,-1],[r.bottom,1]]]
    for(const rect of rects(reserved(node))){
      stops[0].push([rect.left+rect.width/2,0],[rect.left,-1],[rect.right,1])
      stops[1].push([rect.top+rect.height/2,0],[rect.top,-1],[rect.bottom,1])
    }
    try{hud.setPointerCapture(e.pointerId)}catch{}
  },true)
  hud.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const {area,box,node}=drag
    const point=[(align(e.clientX-drag.x,0,box.width)-area.x)/area.w,(align(e.clientY-drag.y,1,box.height)-area.y)/area.h]
    const pos=place(node,point,drag)
    const overlap=landing(node,drag)
    node.classList.toggle('overlap',overlap)
    warning.hidden=!overlap
    drag.position=overlap?null:pos
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(name,e=>{
    if(drag?.id!==e.pointerId)return
    if(e.type==='pointerup'&&drag.position)commitMove(drag.node,drag.position)
    clearDrag()
    hideLines()
    apply()
  })
  // A capture failure can send the terminal event to another element.
  // Never commit a position just because that contact later ended elsewhere.
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>{
    if(drag?.id===e.pointerId&&(!e.target?.nodeType||!hud.contains(e.target)))abandonEditorDrag()
  },true)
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
      const frame=beginMove(selected),{box}=frame
      if(!visibleRect(box)){cycle(1);return}
      stick={...frame,x:box.left+box.width*.5,y:box.top+box.height*.5}
    }
    const {box,area,limit}=stick
    const [x,y]=fitHudCenter(stick.x+dx,stick.y+dy,box,limit)
    stick.x=x;stick.y=y
    const point=place(selected,[(x-area.x)/area.w,(y-area.y)/area.h],stick)
    const blocked=landing(selected,stick)
    selected.classList.toggle('overlap',blocked)
    stick.blocked=blocked
    warning.hidden=!blocked
    if(!blocked&&point)commitMove(selected,point)
  }
  function usePad(device,pressed,now){
    const dt=Math.max(.001,Math.min(.04,(now-previousTime)/1000))
    previousTime=now
    if(pressed(1)||pressed(9)){cancel();return}
    if(pressed(0)){done.click();return}
    if(pressed(3)){reset.click();return}
    if(pressed(2))snap.click()
    if(pressed(11))toggleVisibility()
    const previousLayer=pressed(6),nextLayer=pressed(7)
    const choices=hudLayerChoices(contextLayer)
    if(previousLayer||nextLayer)selectLayer(choices[(choices.indexOf(layer)+(nextLayer?1:-1)+choices.length)%choices.length])
    if(pressed(14)||pressed(12)||pressed(4))cycle(-1)
    if(pressed(15)||pressed(13)||pressed(5))cycle(1)
    const axis=n=>Math.sign(n)*Math.pow(Math.max(0,Math.abs(n)-.18)/.82,1.7)
    const x=axis(device.axes[0]||0),y=axis(device.axes[1]||0)
    const scale=dt*Math.min(1250,Math.max(385,innerWidth*.58))
    if(x||y)nudge(x*scale,y*scale)
  }
  window.addEventListener('keydown',e=>{
    if(!draft)return
    if(e.key==='Escape'&&get('hudLayoutLayer')?.getAttribute('aria-expanded')==='true'){
      e.preventDefault();e.stopImmediatePropagation();get('hudLayoutLayer').click();get('hudLayoutLayer').focus();return
    }
    if(e.target?.closest?.('#layoutBar button')&&['Tab','Enter',' '].includes(e.key))return
    e.stopImmediatePropagation()
    e.preventDefault()
    if(e.key==='Escape')cancel()
    if(e.key==='Enter')done.click()
    if(e.key==='Tab')cycle(e.shiftKey?-1:1)
    const step=e.shiftKey?10:1
    if(e.key.startsWith('Arrow'))nudge(step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),step*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
  },true)
  let scheduled=0,settle=0,rideTiming=null
  function reflow(){
    if(scheduled)return
    scheduled=requestAnimationFrame(()=>{
      scheduled=0
      const trace=rideTiming?.betweenFrames?rideTiming:null
      const started=trace?performance.now():0
      if(!draft||key!==layoutRowKey(...context())){
        stick=null
        selected?.classList.remove('overlap')
        apply()
        if(draft)cycle(0)
      }else if(!drag&&!stick){
        apply()
        if(draft)showSize()
      }
      if(trace)trace.hudReflow(performance.now()-started)
    })
  }
  hud.addEventListener('hudmode',()=>{if(!draft)reflow()})
  window.addEventListener('resize',reflow)
  window.visualViewport?.addEventListener('resize',reflow)
  window.addEventListener('orientationchange',()=>{
    clearActionTap()
    clearDrag()
    hideLines()
    reflow()
    clearTimeout(settle)
    settle=setTimeout(reflow,380)
  })
  // Installed WebKit may change the inset without another window resize.
  // Watch only size changes; moving a control must not schedule its own apply.
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(()=>{if(!draft)reflow()})
    observer.observe(safe)
    requestAnimationFrame(()=>{
      for(const id of ['quickChat','rideSocial','cityStop','ridePing','radioGesture','descentChip','streetDuel','fps'])if(get(id))observer.observe(get(id))
      // The pill sits outside the gauge rect. Observe its initial showing
      // or hiding, but its fixed dimensions stay unchanged as labels switch.
      const driftStatus=hud.querySelector('#angleMeter>.cleanDrift')
      if(driftStatus)observer.observe(driftStatus)
    })
  }
  if(typeof MutationObserver==='function'){
    const observer=new MutationObserver(records=>{
      if(!draft&&!hud.hidden&&records.some(({target,oldValue})=>(oldValue!==null)!==target.hidden))reflow()
    })
    requestAnimationFrame(()=>{
      for(const id of [...hudLayoutControls,'lightBar','academyHud','quickPhrases','firstCityCoach']){
        const node=get(id)
        if(node)observer.observe(node,{attributeFilter:['hidden'],attributeOldValue:true})
      }
    })
  }
  return {apply,reflow,open,selectLayer,resizeSelected,copySelected,removeSelected,toggleVisibility,cancel,pad:usePad,measureRide(timing){rideTiming=timing},get editing(){return !!draft}}
}
