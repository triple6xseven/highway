// One owner per renderer, not per document. The shared lazy import can finish
// after a split renderer leaves; only a live owner may build or warm a scene.
const textures=['heightField','bendField','gardens','passes','adverts','stores','cityInk','tideMap']
// Only these eight maps are made for this owner's City. Three reconstructs
// their GPU storage from the original Source on next use. Never shrink a
// recoverable canvas: its authored text, lights and mip chain must return.
export function releaseCityMaps(uniforms,terminal=false){
  for(const name of textures){
    const uniform=uniforms[name],map=uniform?.value
    if(!map?.isTexture)continue
    map.dispose()
    if(!terminal)continue
    const image=map.image
    uniform.value=null
    map.image=null
    // A CanvasTexture can hold a native 2D backing store until GC, even
    // after renderer disposal. No code can draw this owner's City again.
    if(map.isCanvasTexture&&image)image.width=image.height=0
  }
}
const now=()=>performance.now()
export function cityScenePreparation({assets,build,compile,parallel,hasProgram,upload,contextLost,failed,clock=now}){
  const programs=new Set()
  let stages,owner,ready,closed=false,broken=false,paused=false
  let warmShell=false,nextLink,relink=false,linkedThisSlice=false,until=0,texture=textures.length
  const state=()=>closed||broken?'failed':paused?'pending':assets.state
  const request=()=>closed||broken||paused?state():assets.request()
  function clearGPU(){
    programs.clear()
    nextLink=null
    until=0
    texture=textures.length
  }
  function suspend(){
    paused=true
    clearGPU()
  }
  function restore(){
    if(closed||broken)return
    paused=false
    clearGPU()
    relink=!!ready
    ready?.render.restoreGPU?.()
  }
  function discardStages(){
    const abandoned=stages
    stages=null
    owner=null
    abandoned?.return?.()
  }
  function close(){
    if(closed)return
    closed=true
    clearGPU()
    discardStages()
    ready?.dispose?.()
    ready=null
  }
  function link(scene){
    if(contextLost()){suspend();return}
    // Link without a background poll. Only the current warmup owns program
    // reflection, and a normal first draw remains a safe fallback.
    try{compile(scene,programs,ready?.render.effectMeshes)}catch{programs.clear()}
  }
  function prepare(deadline=0,prewarm=!!deadline){
    if(closed||broken||paused)return false
    if(!prewarm)nextLink=null
    if(ready)return true
    if(contextLost()){suspend();return false}
    if(request()!=='ready')return false
    // A drive can take over a partial shell in CPU slices without
    // starting optional lobby shader compilation on the visible path.
    warmShell=prewarm
    try{
      if(!stages){
        const token=owner={}
        stages=build(assets.value,!!deadline,scene=>{
          if(owner===token&&warmShell&&!paused&&parallel())nextLink=scene
        })
      }
      do{
        const stage=stages.next()
        if(!stage.done){
          if(paused||nextLink)return false
          continue
        }
        if(typeof stage.value?.render!=='function')throw Error('City preparation did not produce a renderer')
        ready=stage.value
        stages=null
        owner=null
        if(warmShell&&!paused)nextLink=ready.scene
        return !paused
      }while(!deadline||clock()<deadline)
    }catch(error){
      discardStages()
      clearGPU()
      if(contextLost())suspend()
      else{broken=true;failed(error)}
    }
    return false
  }
  function requestDrive(sliceMs=0){
    const loading=request()
    if(loading!=='ready')return loading
    // Peer entry can bypass the menu prewarm. Poll only while the current
    // ride still wants the scene; yielding does not launch a background
    // continuation. Stop between stages, not inside an indivisible stage.
    const deadline=!ready&&sliceMs>0&&Number.isFinite(sliceMs)?clock()+sliceMs:0
    return prepare(deadline,false)?'ready':state()==='failed'?'failed':'pending'
  }
  function warm(deadline){
    linkedThisSlice=false
    if(closed||broken||paused)return false
    if(contextLost()){suspend();return false}
    if(clock()>=deadline)return false
    // Compilation is an indivisible driver call. Give it its own slice
    // instead of stacking it after CPU construction or before reflection.
    if(nextLink||relink){
      const scene=relink?ready.scene:nextLink
      nextLink=null
      relink=false
      linkedThisSlice=true
      link(scene)
      if(ready&&!paused)until=clock()+1500
      return false
    }
    if(!prepare(deadline)||nextLink)return false
    // Bad or unavailable parallel-completion reports must not hold the
    // driver's input forever. An invalidated GL generation never polls.
    if(clock()>until)programs.clear()
    for(const program of programs){
      if(clock()>=deadline)return false
      if(!hasProgram(program)){programs.delete(program);continue}
      try{
        if(!program.isReady())continue
        program.getUniforms()
      }catch{if(contextLost()){suspend();return false}}
      programs.delete(program)
    }
    if(texture){
      if(clock()>=deadline)return false
      try{
        if(upload(textures[texture-1])===false){
          if(contextLost())suspend()
          return false
        }
      }catch{if(contextLost()){suspend();return false}}
      texture--
    }
    return !texture&&!programs.size
  }
  return {requestDrive,prepare,warm,suspend,restore,close,get linkedThisSlice(){return linkedThisSlice},
    get state(){return state()},get render(){return ready?.render}}
}
