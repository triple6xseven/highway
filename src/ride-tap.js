// A second finger can drive a HUD control without generating a click on
// iOS. Only the opted-in button owns it; pedals and other UI stay native.
export function bindRideTap(button,activate,enabled=()=>true,{secondaryOnly=false}={}){
  const doc=button.ownerDocument,win=doc?.defaultView
  let touch=null,touchClickUntil=0
  const available=()=>!button.disabled&&!button.hidden&&enabled()
  const inside=e=>{
    const r=button.getBoundingClientRect()
    return e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom
  }
  const moved=(e,c,r)=>Math.hypot(e.clientX-c.x,e.clientY-c.y)>r
  const prevent=e=>{if(e.cancelable)e.preventDefault()}
  button.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    if(e.pointerType==='mouse'){
      // A real mouse had a pointerdown of its own. Safari may label the
      // touch's compatibility click as mouse without such a down.
      touchClickUntil=0
      return
    }
    if(e.pointerType!=='touch'&&e.pointerType!=='pen')return
    // A normal first finger already gets the browser's real click. Do not
    // intercept it or open/close a panel before that native activation.
    if(secondaryOnly&&e.isPrimary!==false){
      if(!touch)touchClickUntil=0
      return
    }
    if(touch||!available()||!inside(e))return
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,type:e.pointerType}
    prevent(e)
    e.stopPropagation()
    try{button.setPointerCapture(e.pointerId)}catch{}
  })
  function drift(e){
    if(touch&&touch.id===e.pointerId&&(moved(e,touch,16)||!inside(e)))touch.moved=true
  }
  function finish(e,completed){
    if(!touch||touch.id!==e.pointerId)return
    const contact=touch
    touch=null
    touchClickUntil=performance.now()+650
    if(!completed)return
    prevent(e)
    if(!contact.moved&&!moved(e,contact,16)&&inside(e)&&available())activate()
  }
  button.addEventListener('pointermove',drift)
  button.addEventListener('pointerup',e=>finish(e,true))
  button.addEventListener('pointercancel',e=>finish(e,false))
  button.addEventListener('lostpointercapture',e=>{
    // Touch implicitly captures the hit element, often the SVG inside
    // Pause. Moving the capture to this button can dispatch a bubbling
    // loss on that child before our release; the contact is still ours.
    if(e.target!==button&&button.hasPointerCapture?.(e.pointerId))return
    finish(e,false)
  })
  button.addEventListener('pointerleave',e=>{
    if(!button.hasPointerCapture?.(e.pointerId))finish(e,false)
  })
  // If capture was unavailable, an off-button release still ends the
  // physical contact. Unrelated steering fingers cannot end this one.
  win?.addEventListener('pointerup',e=>{
    const target=e.target
    if(touch?.id===e.pointerId&&target!==button&&!(target?.nodeType&&button.contains(target)))finish(e,false)
  },true)
  win?.addEventListener('pointercancel',e=>finish(e,false),true)
  const cancel=()=>{if(touch)finish({pointerId:touch.id},false)}
  // A fresh primary touch is proof that the previous touch sequence ended
  // even when a stalled tab missed its pointerup/cancel (no timeout guess).
  win?.addEventListener('pointerdown',e=>{
    if(touch?.type==='touch'&&e.pointerType==='touch'&&e.isPrimary===true)cancel()
  },true)
  win?.addEventListener('touchcancel',e=>{
    if(touch?.type==='touch'&&!e.touches?.length)cancel()
  },{capture:true,passive:true})
  for(const name of ['blur','pagehide','orientationchange'])win?.addEventListener(name,cancel)
  doc?.addEventListener('visibilitychange',()=>{if(doc.hidden)cancel()})
  button.addEventListener('click',e=>{
    if(!available())return
    // A mobile click synthesized after pointer capture can report detail=0.
    // It still names its touch/pen; keyboard and programmatic clicks do not.
    if((e.detail||e.pointerType==='touch'||e.pointerType==='pen')&&performance.now()<touchClickUntil){
      prevent(e)
      return
    }
    // Detail zero includes accessibility, keyboard and programmatic gamepad
    // actions. A pointer that never entered the touch path stays native too.
    activate()
  })
}
