import './viewport.css'

const editable='input, textarea, select, [contenteditable]'
const interactive=editable+', button, label, a[href], [role="button"]'
function prevent(event){
  if(event.cancelable)event.preventDefault()
}

function doubleClick(event){
  if(!event.target.closest?.(editable))prevent(event)
}

// WebKit can recognise a second tap before it sends a dblclick. Only cancel
// the default on non-interactive surfaces. Real controls need both clicks.
let tap=null
function touchEnd(event){
  if(event.touches.length||event.changedTouches.length!==1||event.target.closest?.(interactive)){
    tap=null
    return
  }
  const {clientX:x,clientY:y}=event.changedTouches[0]
  const time=event.timeStamp
  if(tap&&time-tap.time<350&&Math.hypot(x-tap.x,y-tap.y)<32)prevent(event)
  tap={x,y,time}
}

function wheel(event){
  // Trackpad pinch arrives as a modified wheel in Chromium.
  if(event.ctrlKey||event.metaKey)prevent(event)
}

function shortcut(event){
  if(event.isComposing||event.altKey||(!event.ctrlKey&&!event.metaKey))return
  // Keep the browser's reset shortcut available if the user was already zoomed.
  if(['+','=','-','_'].includes(event.key)||['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(event.code))prevent(event)
}

export function installViewport(){
  const options={capture:true,passive:false}
  window.addEventListener('gesturestart',prevent,options)
  window.addEventListener('gesturechange',prevent,options)
  window.addEventListener('touchend',touchEnd,options)
  window.addEventListener('dblclick',doubleClick,options)
  window.addEventListener('wheel',wheel,options)
  window.addEventListener('keydown',shortcut,options)
}
