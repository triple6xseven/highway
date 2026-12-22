// A hidden page may survive in Safari's tab/app switcher or back/forward
// cache. Keep its ride, not its animation loop and large drawing surfaces.
export function pageGraphics(startLoop,{shrink=false,woke=()=>{}}={}){
  let world=null,hidden=false,frozen=false,closed=false
  const awaiting=new Set()
  const inactive=()=>hidden||frozen||closed
  function notifyWaiters(value){
    for(const resolve of awaiting)resolve(value)
    awaiting.clear()
  }
  function park(recoverable=true){
    world.renderer.setAnimationLoop(null)
    world.pauseSceneryWarm?.()
    if(shrink&&recoverable)world.suspendSurface()
  }
  function sync(wasInactive,recoverable=true){
    const paused=inactive()
    if(paused===wasInactive)return
    if(!paused)notifyWaiters(true)
    if(!world)return
    if(paused)park(recoverable)
    else{
      const restored=shrink&&world.resumeSurface()
      woke(restored)
      startLoop(world)
    }
  }
  function attach(next,initiallyHidden){
    if(closed){next.dispose();return false}
    world=next
    hidden=hidden||initiallyHidden
    if(inactive())park()
    else startLoop(world)
    return true
  }
  function hide(){
    const before=inactive()
    hidden=true
    sync(before)
  }
  function show(){
    const before=inactive()
    hidden=false
    sync(before)
  }
  function freeze(recoverable){
    const before=inactive()
    frozen=true
    sync(before,recoverable)
  }
  function thaw(stillHidden){
    const before=inactive()
    hidden=!!stillHidden
    frozen=false
    sync(before)
  }
  function whenVisible(){
    if(closed||!inactive())return !closed
    return new Promise(resolve=>awaiting.add(resolve))
  }
  function close(){
    if(closed)return
    const before=inactive()
    closed=true
    notifyWaiters(false)
    const prior=world
    world=null
    if(!prior)return
    try{if(!before)prior.renderer.setAnimationLoop(null)}finally{prior.dispose()}
  }
  return {attach,hide,show,freeze,thaw,whenVisible,close,get hidden(){return inactive()},get closed(){return closed}}
}
