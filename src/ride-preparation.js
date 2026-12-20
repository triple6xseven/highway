// One local launch owns each pending animation slice. The caller still
// defines mode eligibility and the renderer retains its reusable assets.
const unchanged=()=>true
const nothing=()=>{}
export function createRidePreparation(
  schedule=callback=>requestAnimationFrame(callback),
  unschedule=id=>cancelAnimationFrame(id)){
  let pending=null
  function finish(attempt,launch=false){
    if(pending!==attempt)return
    pending=null
    if(attempt.frame!=null)unschedule(attempt.frame)
    if(!attempt.active())return
    attempt.settled()
    if(launch&&!pending)attempt.launch()
  }
  function cancel(){
    if(pending)finish(pending)
  }
  function start({active=unchanged,valid,warm,waiting=nothing,settled=nothing,launch}){
    cancel()
    const attempt=pending={active,settled,launch,frame:null}
    function step(){
      if(pending!==attempt)return
      attempt.frame=null
      if(!active()){pending=null;return}
      const ready=valid()
      if(!ready){finish(attempt);return}
      if(pending!==attempt)return
      if(warm()){finish(attempt,true);return}
      if(pending!==attempt)return
      waiting()
      if(pending===attempt)attempt.frame=schedule(step)
    }
    // Preserve a ready launch in the input task, without waiting a frame.
    step()
  }
  return {start,cancel}
}
