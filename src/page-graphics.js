// A hidden page may survive in Safari's tab/app switcher or back/forward
// cache. Keep its ride, not its animation loop and large drawing surfaces.
export function pageGraphics(startLoop,{shrink=false,woke=()=>{}}={}){
  let world=null,hidden=false,closed=false
  function park(){
    world.renderer.setAnimationLoop(null)
    if(shrink)world.suspendSurface()
  }
  function attach(next,initiallyHidden){
    if(closed){next.dispose();return false}
    world=next
    hidden=hidden||initiallyHidden
    if(hidden)park()
    else startLoop(world)
    return true
  }
  function hide(){
    if(hidden||closed)return
    hidden=true
    if(world)park()
  }
  function show(){
    if(!hidden||closed)return
    hidden=false
    if(!world)return
    const restored=shrink&&world.resumeSurface()
    woke(restored)
    startLoop(world)
  }
  function close(){
    if(closed)return
    closed=true
    const prior=world
    world=null
    if(!prior)return
    try{if(!hidden)prior.renderer.setAnimationLoop(null)}finally{prior.dispose()}
  }
  return {attach,hide,show,close,get hidden(){return hidden},get closed(){return closed}}
}
