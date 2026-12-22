import './viewport.css'

const editable='input, textarea, select, [contenteditable]'
const interactive=editable+', button, label, a[href], [role="button"]'
// Read live owners synchronously: dialogs (including ones attached after boot)
// can open or close in the same event turn. Do not query the entire scene's
// SVG/HUD tree or rely on delayed mutation/resize notifications during a drag.
function drivingSurface(){
  const get=id=>document.getElementById(id)
  const dialogs=document.getElementsByTagName('dialog')
  const visible=id=>{const el=get(id);return el&&!el.hidden}
  return ()=>{
    const hud=get('hud'),split=get('twoUp')
    const splitDriving=split?.open&&split.dataset.phase==='drive'
    if(!splitDriving&&(!hud||hud.hidden||hud.classList.contains('editing')))return false
    if(visible('veil')||visible('ridePanel')||visible('radioPicker')||visible('quickPhrases'))return false
    for(let i=0;i<dialogs.length;i++){
      const dialog=dialogs[i]
      if(dialog.open&&!(dialog===split&&splitDriving))return false
    }
    return true
  }
}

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

// Some iOS builds can claim a pinch before the proprietary GestureEvent.
// Cancel only the browser's multi-touch default; leave each pointer to
// its own steering/pedal handler and preserve ordinary control taps.
function touchPinch(event){
  if(event.touches.length<2||event.target.closest?.(editable))return
  // On WebKit, blocking TouchStart can swallow a native button's click.
  // Leave the down event on controls alone; actual pinch movement and
  // GestureEvents remain guarded while the HUD owns the road.
  if(event.type==='touchstart'&&event.target.closest?.(interactive))return
  tap=null
  prevent(event)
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

// Pinch is native in menus. If the driver enters a ride with pre-existing
// page magnification, suppressing the next gesture is too late: the browser
// still crops the fixed canvas and pedals. Ask the visual viewport to fit
// once, leaving the author viewport (and menu accessibility) otherwise alone.
function releaseMenuZoom(driving){
  const view=window.visualViewport
  const meta=document.querySelector('meta[name="viewport"]')
  if(!view||!meta)return
  let observer=null,original=null,attempted=false
  const restore=()=>{
    if(original===null)return
    meta.content=original
    original=null
  }
  function sync(){
    if(view.scale<=1.01){
      restore()
      observer?.disconnect()
      observer=null
      attempted=false
      return
    }
    // Watch only while zoomed. Split attaches its dialog lazily, so watch
    // body insertions as well as mode changes on the existing owners.
    observer??=new MutationObserver(sync)
    observer.observe(document.body,{childList:true})
    for(const node of document.querySelectorAll('#hud,#twoUp,#veil,#ridePanel,#radioPicker,#quickPhrases,dialog')){
      observer.observe(node,{attributeFilter:['class','hidden','open','data-phase']})
    }
    if(!driving()){restore();attempted=false;return}
    if(attempted)return
    attempted=true
    // Reapplying initial-scale=1 or just adding maximum-scale leaves a
    // pre-existing pinch unchanged. Change the initial scale for one paint,
    // then restore the exact author policy; never leave zoom disabled.
    original=meta.content
    meta.content=original.replace(/initial-scale\s*=\s*1(?=\s*(?:,|$))/i,'initial-scale=0.99')+',maximum-scale=0.99'
    const temporary=meta.content
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(original!==null&&meta.content===temporary)restore()
    }))
  }
  view.addEventListener('resize',sync)
  window.addEventListener('pageshow',sync)
  sync()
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
  const driving=drivingSurface()
  releaseMenuZoom(driving)
  const resetTap=()=>{tap=null}
  window.addEventListener('touchcancel',resetTap,options)
  for(const [name,handler] of [['gesturestart',prevent],['gesturechange',prevent],
    ['touchstart',touchPinch],['touchmove',touchPinch],['touchend',touchEnd],
    ['dblclick',doubleClick],['wheel',wheel],['keydown',shortcut]]){
    window.addEventListener(name,event=>{
      if((name==='keydown'||name==='wheel')&&!event.ctrlKey&&!event.metaKey)return
      // One finger cannot pinch. A preceding surface tap still needs its
      // original cross-screen reset before it could count as a double tap.
      if(!tap&&(name==='touchmove'||name==='touchstart')&&event.touches.length<2)return
      if(driving())handler(event)
      else if(name.startsWith('touch'))resetTap()
    },options)
  }
}
