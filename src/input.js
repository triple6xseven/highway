import {burnoutContact,DonutGesture} from './burnout-control.js'
import {axis} from './pad-controls.js'
import { FreeLook } from './free-look.js'
import { drivingPad } from './gamepad.js'
import { analogAxis, movePad, normalizeAnalog, startPad, touchRack } from './analog.js'

const clamp=x=>Math.min(1,Math.max(-1,x))
const rad=Math.PI/180
const bindings={
  KeyE:'burnout',ShiftLeft:'nitro',ShiftRight:'nitro',KeyN:'nitro',
  KeyI:'panUp',KeyK:'panDown',KeyJ:'panLeft',KeyL:'panRight',
  ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
  ArrowDown:'brake',KeyS:'brake',Space:'brake',ArrowUp:'gas',KeyW:'gas'
}

// Project gravity onto the screen's horizontal axis. A slight dead zone
// around a user-selected neutral pose removes hand tremor.
export function horizontalTilt(beta,gamma,angle){
  const x=Math.sin(gamma*rad)*Math.cos(beta*rad)
  const y=Math.sin(beta*rad)
  return Math.asin(clamp(x*Math.cos(angle*rad)+y*Math.sin(angle*rad)))/rad
}

export function targetLane(x){
  return Math.max(-1.5,Math.min(1.5,Math.round(x/3.8+1.5)-1.5))*3.8
}
export function thumbSteer(target,car){
  return clamp((target-car.x-car.vx*.15)*.65)
}

export function createInput(playing,notify,onMotion,getPlayer,getMode,drift=()=>false,arcade=()=>false,
  getHandling=()=>'classic',saved={},wheel=null,keys=null,allowBurnout=()=>false){
  const analog=()=>{
    const preset=getHandling()
    return preset==='sport'||preset==='noobies'||preset==='pro'||preset==='adrenaline'||preset==='downhill'
  }
  saved.analog=normalizeAnalog(saved.analog)
  const guide=document.getElementById('thumbGuide')
  const hud=document.getElementById('hud')
  const stick=document.getElementById('stick')
  const look=new FreeLook(saved)
  let drag=null, target=null, filteredTouch=0
  // Cancel native press-and-hold actions on drive surfaces only. Text
  // inputs, chat, menu buttons, the map and photo sharing stay native.
  const surfaces='#arrows,#pedals,#nitro,#autoDrive,#handbrake,#driveHorn,#driveRewind,#burnout'
  function driveContact(e){
    return playing()&&(e.target===hud||e.target.closest?.(surfaces))
  }
  for(const name of ['touchstart','selectstart','contextmenu','dragstart']){
    hud.addEventListener(name,e=>{
      if(e.cancelable&&driveContact(e))e.preventDefault()
    },{passive:false,capture:true})
  }
  // TouchEvent identifiers aren't PointerEvent IDs. If Safari reports that
  // all touches have ended, retire only pointer IDs we observed as touch.
  const touchContacts=new Set()
  const capture=(surface,e)=>{
    if(e.pointerType==='touch')touchContacts.add(e.pointerId)
    else touchContacts.delete(e.pointerId)
    try{surface.setPointerCapture(e.pointerId)}catch{}
  }
  function move(e){
    if(look.id===e.pointerId)return look.move(e.pointerId,e.clientX,e.clientY)
    if(wheel?.id===e.pointerId)return wheel.move(e.pointerId,e.clientX,e.clientY,saved.analog,drift())
    if(!drag||drag.id!==e.pointerId)return
    if(analog())return movePad(drag,e.clientX,e.clientY,saved.analog,stick,drift())
    const dx=e.clientX-drag.x, up=drag.y-e.clientY
    if(drift()||arcade()){
      // Classic also keeps a stable origin.
      const offset=clamp(dx/60)
      drag.steer=Math.sign(offset)*Math.max(0,(Math.abs(offset)-.045)/.955)
    }else{
      // Rebase at the outer lanes so reversing the swipe always works.
      const dest=drag.start+dx*.084
      target=Math.max(-5.7,Math.min(5.7,dest))
      drag.start+=target-dest
    }
    drag.up=up
    stick.style.setProperty('--dx',clamp(dx/46)*32+'px')
    stick.style.setProperty('--dy',clamp(-up/46)*32+'px')
    stick.classList.toggle('hot',drag.burn||(drift()?saved.analog.driftPull&&up< -32:up>=44&&saved.analog.pushNitro))
  }
  hud.addEventListener('pointerdown',e=>{
    const mouse=e.pointerType==='mouse'&&e.target===hud
    if(!playing()||e.button!==0&&!(mouse&&e.button===2)||e.target.closest('.tools, #roster, #radioPicker, #quickChat, #quickPhrases, #driveHorn, #driveRewind, #streetDuel'))return
    // The projected rim always wins over a glance, including at the top
    // of the wheel on a landscape phone or a zoomed cockpit.
    if(e.button===0&&!drag&&!e.target.closest('button')&&wheel?.begin(e.pointerId,e.clientX,e.clientY,saved.analog,drift())){
      e.preventDefault()
      target=null
      filteredTouch=0
      stick.hidden=true
      hud.classList.add('gripping')
      capture(hud,e)
      return
    }
    // Reserve the upper glass for free look. A second finger can orbit
    // without stealing an active pedal, floating stick or rim gesture.
    const thumb=getMode()==='thumb'
    const anywhere=thumb&&saved.analog.anywherePad&&!drag&&wheel?.id==null&&e.pointerType!=='mouse'
    const ceiling=thumb&&!drag?0.38:wheel?.enabled?0.43:0.60
    if(e.target===hud&&look.id===null&&(mouse||!anywhere&&e.clientY<window.innerHeight*ceiling)&&
      look.begin(e.pointerId,e.clientX,e.clientY,window.innerWidth,window.innerHeight)){
      e.preventDefault()
      capture(hud,e)
      return
    }
    if(drag||wheel?.id!=null)return
    if(!thumb)return
    const burn=!!e.target.closest('#nitro')
    if(!burn&&e.target.closest('button'))return
    e.preventDefault()
    capture(hud,e)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,up:0,start:target??getPlayer().x,burn}
    if(analog()||saved.analog.fixedPad)startPad(drag,saved,guide)
    stick.style.setProperty('--originX',drag.x+'px')
    stick.style.setProperty('--originY',drag.y+'px')
    stick.hidden=false
    move(e)
  })
  hud.addEventListener('pointermove',move)
  function endGesture(id,completion){
    if(look.id===id){look.release(id);return}
    if(wheel?.id===id){
      wheel.cancel()
      filteredTouch=0
      hud.classList.remove('gripping')
      return
    }
    if(drag?.id!==id)return
    // Only an active driver's completed swipe may commit a lane. An OS
    // cancellation, lost capture or late release behind a panel must
    // discard the provisional target instead of steering after release.
    if(completion)move(completion)
    target=completion&&!analog()&&!drift()&&!arcade()?targetLane(target):null
    drag=null
    filteredTouch=0
    stick.hidden=true
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(event,e=>{
    // Implicit capture can move from a child to the HUD during pointerdown.
    if(event==='lostpointercapture'&&e.target!==hud&&hud.hasPointerCapture?.(e.pointerId))return
    endGesture(e.pointerId,event==='pointerup'&&playing()?e:null)
  })
  const driveActions=['left','right','brake','gas','nitro','handbrake','burnout']
  const buttons=driveActions.map(id=>document.getElementById(id)).filter(Boolean)
  const held=new Map()
  const donut=new DonutGesture()
  let burnoutHeld=false,manualGas=0,sampleTime=0
  // A deliberately paused mountain run may be immediately restarted without
  // lifting the accelerator. A parked contact is not live input: only the
  // successful, synchronous restart transaction may restore it.
  let pausedPedals=null,restartingPedals=null
  // Retain a complete steering or pedal tap from touch or keyboard. A cancel,
  // pause or lost capture must never create a new command.
  const taps=new Map()
  const slidePedals=new Set(['gas','brake','nitro','handbrake'])
  function release(id,completed){
    pausedPedals?.delete(id)
    restartingPedals?.delete(id)
    const key=held.get(id)
    if(!key)return
    const a=key.action
    if(completed&&playing()&&!key.sampled&&(a==='left'||a==='right'||a==='gas'||a==='brake')){
      if(key.action==='left'||key.action==='right')taps.delete(key.action==='left'?'right':'left')
      taps.set(key.action,key.level)
    }
    press(id)
  }
  let center=null, tilt=0, filtered=0, enabled=false, serial=0, timeout
  let lastReading=0
  function press(id,action,startY){
    if(action==='burnout'){
      if(!allowBurnout())return
      if(!burnoutContact(getPlayer())){notify('Burnout · Slow to a crawl first');return}
    }
    const previous=held.get(id)?.action
    if(action)held.set(id,{action,startY,level:1,sampled:false})
    else held.delete(id)
    if(action==='burnout'||previous==='burnout')burnoutHeld=down('burnout')
    for(const button of buttons)if(button.id===action||button.id===previous)
      button.classList.toggle('active',down(button.id))
    for(const button of buttons)if(button.id==='gas')
      button.classList.toggle('active',down('gas')||touchNitro()&&!down('brake'))
  }
  function pressure(action){
    let level=0
    for(const value of held.values())if(value.action===action)level=Math.max(level,value.level)
    return level
  }
  function down(action){return pressure(action)>0}
  function touchNitro(){
    for(const [id,key] of held)if(typeof id==='number'&&key.action==='nitro')return true
    return !!drag?.burn
  }
  function hotReset(gas){
    // The browser will not dispatch a second down for a finger or key
    // already pressed. Keep the actual contact and pedal pressure, not
    // buffered taps, camera/drag ownership, braking or nitro.
    const keep=[]
    for(const [id,key] of held){
      if(key.action==='left'||key.action==='right'||gas&&key.action==='gas')
        keep.push([id,key,touchContacts.has(id)])
    }
    clear()
    for(const [id,key,touch] of keep){
      key.sampled=true // ending a pre-reset contact is not a new tap
      held.set(id,key)
      if(touch)touchContacts.add(id)
    }
    for(const button of buttons)button.classList.toggle('active',down(button.id))
  }
  function restart(){hotReset(true)}
  function recover(){hotReset(false)}
  function clear(){
    pausedPedals=null
    resetInput(false)
  }
  function forgetPedals(){
    pausedPedals=restartingPedals=null
  }
  function pauseHeldPedals(){
    let contacts=null
    if(!document.hidden)for(const [id,key] of held){
      if(key.action==='gas')(contacts??=new Map()).set(id,{key,touch:touchContacts.has(id)})
    }
    forgetPedals()
    resetInput(false)
    pausedPedals=contacts
  }
  function withHeldPedalRestart(reset){
    // Detach the paused value so normal input.clear() calls inside Resume
    // and Retry can never restore it on their own or on another ride.
    if(restartingPedals)return false
    const contacts=pausedPedals
    pausedPedals=null
    restartingPedals=contacts
    try{
      const changed=reset()
      if(changed===true&&contacts&&restartingPedals===contacts&&playing()&&!document.hidden){
        for(const [id,{key,touch}] of contacts){
          key.sampled=true
          held.set(id,key)
          if(touch)touchContacts.add(id)
        }
        for(const button of buttons)if(button.id==='gas')
          button.classList.toggle('active',down('gas')||touchNitro()&&!down('brake'))
      }
      return changed
    }finally{restartingPedals=null}
  }
  function resetInput(keepKeys){
    donut.reset()
    look.clear()
    if(keepKeys){
      for(const id of held.keys())if(typeof id==='number')held.delete(id)
    }else held.clear()
    burnoutHeld=keepKeys&&down('burnout')
    touchContacts.clear()
    taps.clear()
    if(wheel){wheel.cancel();hud.classList.remove('gripping')}
    drag=target=null
    stick.hidden=true
    filtered=filteredTouch=0
    for(const button of buttons)button.classList.toggle('active',keepKeys&&down(button.id))
  }
  for(const button of buttons){
    button.onpointerdown=e=>{
      if(!playing()||e.button!==0)return
      // An initial Nitro touch can still steer. A second touch is independent.
      if(button.id!=='burnout'&&getMode()==='thumb'&&!(analog()&&(button.id==='handbrake'||(button.id==='nitro'&&drag))))return
      e.preventDefault()
      capture(button,e)
      press(e.pointerId,button.id,e.clientY)
    }
    button.onpointermove=e=>{
      let key=held.get(e.pointerId)
      if(key&&slidePedals.has(key.action)&&(e.pointerType==='touch'||e.pointerType==='pen')){
        const next=document.elementFromPoint(e.clientX,e.clientY)?.closest('button')
        if(next&&next.id!==key.action&&slidePedals.has(next.id)){
          press(e.pointerId,next.id,e.clientY)
          key=held.get(e.pointerId)
        }
      }
      if(!key||!analog()||!['gas','brake','handbrake'].includes(key.action))return
      // Press for full force, then slide upwards to feather the pedal.
      key.level=Math.max(0,Math.min(1,1+(e.clientY-key.startY)/60))
      for(const pedal of buttons)if(pedal.id===key.action)pedal.classList.toggle('active',down(key.action))
    }
    button.onpointerup=e=>release(e.pointerId,true)
    button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId,false)
    button.oncontextmenu=e=>e.preventDefault()
  }
  // A system gesture or a lost capture can send the final event to a
  // different element. Release just that pointer and preserve held keys.
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>{
    release(e.pointerId,name==='pointerup')
    // Finish here even if a HUD child later stops propagation. Otherwise
    // we forget the touch ID but leave a floating stick/rim/look owner alive.
    const inside=e.target===hud||e.target?.nodeType&&hud.contains?.(e.target)
    endGesture(e.pointerId,name==='pointerup'&&playing()&&inside?e:null)
    touchContacts.delete(e.pointerId)
  },true)
  function releaseTouchOwners(completed){
    for(const contacts of [pausedPedals,restartingPedals]){
      if(contacts)for(const [id,contact] of contacts)if(contact.touch)contacts.delete(id)
    }
    for(const id of touchContacts){
      release(id,completed)
      endGesture(id,null)
    }
    touchContacts.clear()
  }
  function releaseTouches(e){
    if(!e.touches?.length)releaseTouchOwners(e.type==='touchend')
  }
  window.addEventListener('pointerdown',e=>{
    // The browser's primary touch starts a new touch sequence: no prior
    // touch contact can still be active. A missed pointerup/touchend after
    // an interruption must not block a new gesture or leave a stale pedal
    // pressed. Keep independent mouse, pen, keys and legitimate multitouch.
    if(e.pointerType==='touch'&&e.isPrimary===true)releaseTouchOwners(false)
  },true)
  const stop=()=>{forgetPedals();clear()}
  window.addEventListener('touchend',releaseTouches,{passive:true})
  window.addEventListener('touchcancel',releaseTouches,{passive:true})
  window.addEventListener('blur',stop)
  window.addEventListener('pagehide',stop)
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)stop()})
  window.addEventListener('keydown',e=>{
    if(!playing()||e.metaKey||e.ctrlKey||e.altKey||e.target?.matches?.('input,textarea,select,[contenteditable]'))return
    const code=keys?keys.code(e.code):e.code
    if(!Object.hasOwn(bindings,code)||code==='KeyE'&&!allowBurnout())return
    e.preventDefault()
    if(!e.repeat){
      const space=analog()?'handbrake':drift()?'nitro':'brake'
      press(e.code,code==='Space'?space:bindings[code])
    }
  })
  window.addEventListener('keyup',e=>{
    const completed=playing()&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target?.matches?.('input,textarea,select,[contenteditable]')
    release(e.code,completed)
  })
  function recenter(){center=null;tilt=filtered=0}
  function orient(e){
    if(!enabled||e.beta==null||e.gamma==null)return
    const a=screen.orientation?.angle ?? window.orientation ?? 0
    const current=horizontalTilt(e.beta,e.gamma,a)
    if(!Number.isFinite(current))return
    clearTimeout(timeout)
    lastReading=performance.now()
    center??=current
    tilt=current-center
  }
  function disable(){
    serial++
    clearTimeout(timeout)
    window.removeEventListener('deviceorientation',orient)
    enabled=false
    recenter()
    onMotion(false)
  }
  async function motion(want){
    if(!want){disable();return}
    const request=++serial
    const sensor=window.DeviceOrientationEvent
    try {
      if(!window.isSecureContext||!sensor)throw Error('unavailable')
      const granted=!sensor.requestPermission||await sensor.requestPermission()==='granted'
      if(request!==serial)return
      if(!granted)throw Error('permission')
      enabled=true
      recenter()
      window.addEventListener('deviceorientation',orient)
      onMotion(true)
      notify('Hold steady for center. Tilt left or right to steer.')
      clearTimeout(timeout)
      timeout=setTimeout(()=>{
        if(request===serial && center===null){disable();notify('No motion data. Touch steering is on.')}
      },3000)
    }catch{
      if(request!==serial)return
      disable()
      notify('Motion unavailable. Use touch or allow motion access in Safari.')
    }
  }
  const wide=()=>window.innerWidth>window.innerHeight
  let wasWide=wide()
  function rotate(){
    // Old pedal coordinates are no longer valid. Physical keys still are:
    // a held key will not produce another initial keydown after rotation.
    wasWide=wide()
    forgetPedals()
    resetInput(true)
    recenter()
  }
  window.addEventListener('orientationchange',rotate)
  screen.orientation?.addEventListener('change',rotate)
  const state={steer:0,brake:false,boost:false,nitro:false}
  const axes={steer:0,throttle:0,brake:0,handbrake:0,nitro:false}
  function sample(dt,sensitivity=100){
    const pad=drivingPad()
    const stickX=pad?.axes[0]||0
    const padSteer=axis(stickX,(saved.padDead??12)/100)
    const panX=+down('panRight')-down('panLeft'),panY=+down('panDown')-down('panUp')
    if(panX||panY)look.stick(panX,panY,dt)
    else if(pad&&saved.padLook){
      const dead=saved.padLookDead/100
      look.stick(axis(pad.axes[2],dead),axis(pad.axes[3],dead),dt)
    }
    const gas=pad?.buttons[7]?.value||0
    const brake=pad?.buttons[6]?.value||0
    const nitro=!!pad?.buttons[0]?.pressed
    const handbrake=!!pad?.buttons[2]?.pressed
    const modern=analog()
    let sensorTarget=0
    if(!pad&&enabled&&performance.now()-lastReading<800){
      if(modern&&!Number.isFinite(sensitivity))sensitivity=100
      sensorTarget=modern?clamp(tilt*sensitivity/1950)
        :clamp(Math.sign(tilt)*Math.max(0,Math.abs(tilt)-1.75)*sensitivity/1950)
    }
    if(pad)filtered=0
    filtered+=(sensorTarget-filtered)*(1-Math.exp(-dt*17))
    for(const key of held.values())key.sampled=true
    const tapGas=taps.get('gas')||0,tapBrake=taps.get('brake')||0
    const tapTurn=Number(taps.has('right'))-Number(taps.has('left'))
    taps.clear()
    const manual=tapTurn||Number(down('right'))-Number(down('left'))
    const rim=wheel?.id!=null?wheel:null
    if(modern){
      const options=saved.analog
      const braking=Math.max(pressure('brake'),brake,tapBrake)
      const pedal=rim?(braking||down('handbrake')||handbrake||pressure('gas')||down('nitro')||nitro?0:rim.pedal):drag?.pedal??0
      const touch=rim||drag
      if(touch)filteredTouch=touchRack(touch.steer,filteredTouch,getPlayer(),options.steady,dt)
      else filteredTouch=0
      axes.steer=manual||padSteer||(touch?filteredTouch:analogAxis(filtered,axes.steer,options.deadZone,options.steerSensitivity,options.steerCurve))
      axes.brake=Math.max(braking,-pedal)
      axes.handbrake=Math.max(Number(handbrake),pressure('handbrake'),drag?.handbrake??0)
      axes.nitro=!axes.brake&&(!!drag?.burn||!!drag?.nitro||nitro||down('nitro'))
      axes.throttle=Math.max(pressure('gas'),pedal,gas,tapGas,Number(axes.nitro&&touchNitro()))
      if(rim){
        rim.feedback=axes.throttle-axes.brake
        rim.boosting=axes.nitro
        rim.sliding=axes.handbrake>.15
      }
      manualGas=axes.throttle;sampleTime=dt
      return axes
    }
    if(manual||getMode()!=='thumb')target=null
    if(rim){
      rim.feedback=down('brake')?-1:down('gas')||down('nitro')?1:rim.pedal
      rim.boosting=!drift()&&down('nitro')
      rim.sliding=drift()&&down('nitro')
    }
    const up=rim?(down('brake')||down('gas')||down('nitro')?0:rim.pedal*26):drag?.up??0
    if(drift()){
      state.steer=manual||padSteer||(rim?.steer??drag?.steer??filtered)
      state.nitro=down('handbrake')||!!drag?.burn||nitro||down('nitro')||(saved.analog.driftPull&&up<=-32)
      state.brake=tapBrake>0||brake>.15||down('brake')||(up< -12&&!state.nitro)
      state.boost=tapGas>0||gas>.15||down('gas')||up>=14||!state.brake&&touchNitro()
      return state
    }
    const steer=arcade()?drag?.steer:target!=null?thumbSteer(target,getPlayer()):null
    state.steer=manual||padSteer||(rim?.steer??steer??filtered)
    state.brake=tapBrake>0||brake>.15||down('brake')||up<(rim?-11:-22)
    state.nitro=(nitro||down('nitro')||(up>=44&&saved.analog.pushNitro)||!!drag?.burn)&&!state.brake
    state.boost=tapGas>0||gas>.15||down('gas')||up>=14||state.nitro
    return state
  }
  // Apply after ordinary pedals and Gas lock are resolved, so the synthetic
  // brake cannot disable the driver's latch. A released hold owns no pedals.
  function releaseBurnout(){
    if(!burnoutHeld)return
    for(const [id,key] of held)if(key.action==='burnout')release(id,false)
  }
  function burnout(command){
    if(command!==axes){if(donut.side)donut.reset();return}
    if(donut.apply(command,getPlayer,burnoutHeld,manualGas,sampleTime,allowBurnout))return
    if(!burnoutHeld)return
    if(!allowBurnout()||!burnoutContact(getPlayer(),true)){
      releaseBurnout()
      return
    }
    if(!command.nitro&&command.handbrake<.08)command.throttle=command.brake=1
  }
  function manualDriveActive(){
    // Read the live owner, not a sampled command: buffered taps, tilt
    // filtering, automatic cruise and an old target are not held controls.
    if(!playing())return false
    if(drag||wheel?.id!=null)return true
    for(const {action} of held.values())if(driveActions.includes(action))return true
    const pad=drivingPad()
    return !!pad&&(axis(pad.axes[0],(saved.padDead??12)/100)!==0||
      (pad.buttons[6]?.value??0)>.05||(pad.buttons[7]?.value??0)>.05||
      !!(pad.buttons[0]?.pressed||pad.buttons[2]?.pressed))
  }
  function changeView(){
    look.clear()
    // Release just the pointer so switching the camera keeps held keys alive.
    if(wheel){wheel.cancel();hud.classList.remove('gripping')}
    drag=target=null
    filteredTouch=0
    stick.hidden=true
  }
  // Some browser/PWA resizes cross the aspect boundary without firing
  // either orientation event. A toolbar-only resize keeps its held pedals.
  window.addEventListener('resize',()=>wide()!==wasWide?rotate():changeView())
  return {clear,restart,recover,pauseHeldPedals,withHeldPedalRestart,motion,recenter,sample,burnout,releaseBurnout,manualDriveActive,changeView,look,
    // Opt-in diagnostics use counts and flags, never pointer IDs, key codes,
    // touch coordinates or typed content. No extra reads in normal play.
    diagnostics:()=>({held:held.size,touches:touchContacts.size,drag:!!drag,wheel:wheel?.id!=null,manual:manualDriveActive()})}
}
