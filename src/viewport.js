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

// The Home Screen web view owns its actual extent. Screen dimensions
// can lag during rotation and may include pixels the page cannot paint.
function fitPhone(){
  const root=document.documentElement
  const app=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
  const iphone=app&&(/iPhone/.test(navigator.userAgent)||navigator.platform==='iPhone')
  root.classList.toggle('installed',app)
  root.classList.toggle('iphoneStage',iphone)
  // The screen ratio is used only for the existing notch / bottom margins.
  // Never infer a rendering resolution from the physical screen.
  const short=Math.min(screen.width,screen.height),long=Math.max(screen.width,screen.height)
  root.classList.toggle('edgePhone',iphone&&short>0&&long/short>2)
  if(app&&!iphone)root.style.setProperty('--stageHeight',innerHeight+'px')
  else root.style.removeProperty('--stageHeight')
}

export function installViewport(){
  fitPhone()
  window.addEventListener('resize',fitPhone)
  window.addEventListener('pageshow',fitPhone)
  // Home Screen can settle the visual viewport after the layout resize.
  window.visualViewport?.addEventListener('resize',fitPhone)
  window.addEventListener('orientationchange',()=>setTimeout(fitPhone,320))
  matchMedia('(display-mode: standalone)').addEventListener?.('change',fitPhone)
  const options={capture:true,passive:false}
  // Avoid browser gestures steering the car or resizing a live view. A
  // menu, editor, or modal should retain native browser magnification.
  const driving=()=>!!document.querySelector('#twoUp[open][data-phase="drive"]')||
    !!document.querySelector('#hud:not([hidden]):not(.editing)')&&
    !document.querySelector('dialog[open], #veil:not([hidden])')
  for(const [name,handler] of [['gesturestart',prevent],['gesturechange',prevent],['touchend',touchEnd],
    ['dblclick',doubleClick],['wheel',wheel],['keydown',shortcut]]){
    window.addEventListener(name,event=>{
      if((name==='keydown'||name==='wheel')&&!event.ctrlKey&&!event.metaKey)return
      if(driving())handler(event)
      else if(name==='touchend')tap=null
    },options)
  }
}
