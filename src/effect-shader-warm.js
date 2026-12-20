// Optional reflection during an already open menu. Never use this as a
// readiness gate for entering a scene, driving, or drawing the effect.
export function createEffectShaderWarm({enabled,lost,link,owns,clock=()=>performance.now()}){
  let attempted=new WeakSet(),reflected=new WeakSet(),pending=null
  function reset(){
    attempted=new WeakSet()
    reflected=new WeakSet()
    pending=null
  }
  function step(meshes,scene){
    if(lost()){
      reset()
      return false
    }
    if(!enabled())return false
    if(pending&&!meshes.includes(pending.mesh))pending=null
    if(pending){
      const {programs,until}=pending
      if(clock()>=until){pending=null;return false}
      const program=programs[0]
      try{
        if(owns(program)&&!reflected.has(program)){
          if(!program.isReady())return false
          if(lost()){reset();return false}
          program.getUniforms()
          reflected.add(program)
        }
      }catch{if(lost())reset()}
      programs.shift()
      if(!programs.length)pending=null
      return true
    }
    const mesh=meshes.find(mesh=>!attempted.has(mesh))
    if(!mesh)return false
    attempted.add(mesh)
    try{
      const programs=[...link(mesh,scene)]
      if(lost())reset()
      else if(programs.length)pending={mesh,programs,until:clock()+1500}
    }catch{if(lost())reset()}
    return true
  }
  return {step,reset}
}
