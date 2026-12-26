// Preparation belongs to a driver-requested City loading gate, never an
// active ride. A bounded optional task shifts first-use GPU calls out of
// the recovery frame, one operation per existing loading callback.
export function createRecoveryWarm({prepare,uploadTexture,uploadGeometry,link,owns,lost,clock=()=>performance.now()}){
  let stage=0,sprite=null,programs=[],until=0
  function reset(){stage=0;sprite=null;programs=[];until=0}
  function done(){stage=5;sprite=null;programs=[];return true}
  function step(scene,deadline){
    if(stage===5)return true
    if(!scene||lost())return done()
    if(until&&clock()>=until)return done()
    if(clock()>=deadline)return false
    try{
      if(stage===0){
        sprite=prepare()
        if(!sprite)return done()
        until=clock()+750
        stage=1
      }else if(stage===1){
        uploadTexture(sprite.material.map);stage=2
      }else if(stage===2){
        if(!uploadGeometry(sprite.geometry))return done()
        stage=3
      }else if(stage===3){
        programs=[...link(sprite,scene)];stage=4
        if(!programs.length)return done()
      }else{
        const p=programs[0]
        if(!owns(p))programs.shift()
        else if(p.isReady()){p.getUniforms();programs.shift()}
        if(!programs.length)return done()
      }
      return false
    }catch{return done()}
  }
  return {step,reset}
}
