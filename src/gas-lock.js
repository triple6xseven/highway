// Reserve the switch itself for a deliberate vertical swipe. Near the upper HUD
// edge there may be less than 42 CSS pixels of screen above it. Neither pedal
// taps nor Safari's delayed compatibility click can latch the throttle.
export function gasLock(button,enabled,toggle){
  let grip=null
  const bound=new WeakSet()
  function reset(){
    if(!grip)return
    const owner=grip.button
    grip=null
    owner.classList.remove('arming')
    owner.style.removeProperty('--progress')
  }
  function bind(owner){
    if(bound.has(owner))return
    bound.add(owner)
    owner.addEventListener('pointerdown',e=>{
      if(grip||e.button!==0)return
      e.preventDefault()
      if(enabled()){toggle();return}
      grip={button:owner,id:e.pointerId,x:e.clientX,y:e.clientY,type:e.pointerType}
      owner.classList.add('arming')
      try{owner.setPointerCapture(e.pointerId)}catch{reset()}
    })
    owner.addEventListener('pointermove',e=>{
      if(grip?.id!==e.pointerId||grip.button!==owner)return
      owner.style.setProperty('--progress',Math.min(1,Math.abs(grip.y-e.clientY)/42))
    })
    for(const name of ['pointercancel','lostpointercapture'])owner.addEventListener(name,e=>{
      if(grip?.id===e.pointerId&&grip.button===owner)reset()
    })
    owner.addEventListener('click',e=>e.preventDefault())
  }
  bind(button)
  const hud=button.closest('#hud')
  hud?.addEventListener('hudcontroladded',({detail})=>{
    if(detail.action==='autoDrive')bind(detail.button)
  })
  hud?.addEventListener('hudcontrolremoved',({detail})=>{
    if(grip?.button===detail.button)reset()
  })
  window.addEventListener('pointerup',e=>{
    if(grip?.id!==e.pointerId)return
    const swipe=Math.abs(grip.y-e.clientY)>=42&&Math.abs(grip.x-e.clientX)<44
    reset()
    if(swipe&&!enabled())toggle()
  },true)
  window.addEventListener('pointercancel',e=>{if(grip?.id===e.pointerId)reset()},true)
  window.addEventListener('pointerdown',e=>{
    if(grip?.type==='touch'&&e.pointerType==='touch'&&e.isPrimary===true)reset()
  },true)
  for(const name of ['blur','pagehide','orientationchange','resize'])window.addEventListener(name,reset)
  document.addEventListener('visibilitychange',reset)
  return reset
}
