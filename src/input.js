const clamp=x=>Math.min(1,Math.max(-1,x))
const rad=Math.PI/180
const bindings={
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

export function createInput(playing,notify,onMotion){
  const buttons=['left','right','brake','gas'].map(id=>document.getElementById(id))
  const held=new Map()
  let center=null, tilt=0, filtered=0, enabled=false, serial=0, timeout
  let lastReading=0
  function press(id,action){
    if(action)held.set(id,action)
    else held.delete(id)
    for(const button of buttons)button.classList.toggle('active',down(button.id))
  }
  function down(action){
    for(const value of held.values())if(value===action)return true
    return false
  }
  function clear(){
    held.clear()
    filtered=0
    for(const button of buttons)button.classList.remove('active')
  }
  for(const button of buttons){
    button.onpointerdown=e=>{
      if(!playing()||e.button!==0)return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      press(e.pointerId,button.id)
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>press(e.pointerId)
    button.oncontextmenu=e=>e.preventDefault()
  }
  window.addEventListener('keydown',e=>{
    if(!playing()||!bindings[e.code]||e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault()
    if(!e.repeat)press(e.code,bindings[e.code])
  })
  window.addEventListener('keyup',e=>press(e.code))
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
  window.addEventListener('orientationchange',()=>{clear();recenter()})
  screen.orientation?.addEventListener('change',()=>{clear();recenter()})
  const state={steer:0,brake:false,boost:false}
  function sample(dt,sensitivity){
    let target=0
    if(enabled&&performance.now()-lastReading<800){
      target=clamp(Math.sign(tilt)*Math.max(0,Math.abs(tilt)-1.75)*sensitivity/1950)
    }
    filtered+=(target-filtered)*(1-Math.exp(-dt*17))
    const manual=Number(down('right'))-Number(down('left'))
    state.steer=manual||filtered
    state.brake=down('brake')
    state.boost=down('gas')
    return state
  }
  return {clear,motion,recenter,sample}
}
