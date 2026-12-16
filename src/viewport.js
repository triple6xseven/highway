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

// Some Home Screen windows report a layout viewport ending just above the
// home indicator even with viewport-fit=cover. Extend only a matching phone
// screen, never a keyboard, split view, embedded browser or desktop window.
let phoneShort=0,phoneLong=0
function fitPhone(){
  const root=document.documentElement
  const app=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
  root.classList.toggle('installed',app)
  if(!app){
    root.classList.remove('edgePhone')
    root.style.removeProperty('--stageHeight')
    return
  }
  const portrait=innerWidth<innerHeight
  const sw=portrait?Math.min(screen.width,screen.height):Math.max(screen.width,screen.height)
  const sh=portrait?Math.max(screen.width,screen.height):Math.min(screen.width,screen.height)
  const iphone=(navigator.standalone===true||/iPhone/.test(navigator.userAgent))&&Math.abs(sw-innerWidth)<=3
  // WebKit can replace screen dimensions with the shorter viewport during
  // rotation. Keep the largest verified edges for this installed window.
  if(iphone){
    phoneShort=Math.max(phoneShort,Math.min(sw,sh))
    phoneLong=Math.max(phoneLong,Math.max(sw,sh))
  }
  let height=Math.max(sh,portrait?phoneLong:phoneShort)
  // Cold landscape starts may have no previous portrait measurement.
  if(iphone&&!portrait&&sw===896&&height>=350&&height<414)height=414
  if(iphone&&portrait&&sw===414&&height>=833&&height<896)height=896
  const full=iphone&&height>=innerHeight&&height-innerHeight<=63
  root.classList.toggle('edgePhone',full&&Math.max(sw,sh)/Math.min(sw,sh)>2)
  root.style.setProperty('--stageHeight',(full?height:innerHeight)+'px')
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
  window.addEventListener('gesturestart',prevent,options)
  window.addEventListener('gesturechange',prevent,options)
  window.addEventListener('touchend',touchEnd,options)
  window.addEventListener('dblclick',doubleClick,options)
  window.addEventListener('wheel',wheel,options)
  window.addEventListener('keydown',shortcut,options)
}
