// Some touch UAs hit-test their compatibility click again after the dial's
// pointerup has opened the station list. The original tap owns that click,
// not whichever station (or Close) just appeared under the finger.
export function guardRadioPopup(picker){
  let opening=null
  const clear=()=>{opening=null}
  picker.addEventListener('pointerdown',clear,true) // a new tap, including at the same spot
  picker.addEventListener('click',e=>{
    const point=opening
    clear()
    if(!point||!e.detail)return // keyboard, assistive tech and gamepad activation
    const age=e.timeStamp-point.t
    if(age<0||age>650||Math.hypot(e.clientX-point.x,e.clientY-point.y)>8)return
    if(e.cancelable)e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  return {clear,arm:e=>{opening={x:e.clientX,y:e.clientY,t:e.timeStamp}}}
}
