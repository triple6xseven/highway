// Reserve the switch itself for a deliberate vertical swipe. Near the upper HUD
// edge there may be less than 42 CSS pixels of screen above it. Neither pedal
// taps nor Safari's delayed compatibility click can latch the throttle.
export function gasLock(button,enabled,toggle){
  let grip=null
  function reset(){
    grip=null
    button.classList.remove('arming')
    button.style.removeProperty('--progress')
  }
  button.addEventListener('pointerdown',e=>{
    if(grip||e.button!==0)return
    e.preventDefault()
    if(enabled()){toggle();return}
    grip={id:e.pointerId,x:e.clientX,y:e.clientY}
    button.classList.add('arming')
    try{button.setPointerCapture(e.pointerId)}catch{reset()}
  })
  button.addEventListener('pointermove',e=>{
    if(grip?.id!==e.pointerId)return
    button.style.setProperty('--progress',Math.min(1,Math.abs(grip.y-e.clientY)/42))
  })
  window.addEventListener('pointerup',e=>{
    if(grip?.id!==e.pointerId)return
    const swipe=Math.abs(grip.y-e.clientY)>=42&&Math.abs(grip.x-e.clientX)<44
    reset()
    if(swipe&&!enabled())toggle()
  },true)
  for(const name of ['pointercancel','lostpointercapture'])button.addEventListener(name,e=>{
    if(grip?.id===e.pointerId)reset()
  })
  for(const name of ['blur','pagehide','orientationchange','resize'])window.addEventListener(name,reset)
  document.addEventListener('visibilitychange',reset)
  button.addEventListener('click',e=>e.preventDefault())
  return reset
}
