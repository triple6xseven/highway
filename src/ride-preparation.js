// Take one slice immediately to preserve direct launches; yield only when
// the renderer needs more work. The caller owns the validity rules (mode,
// token, visibility, selection) and any cleanup or UI after cancellation.
const unchanged=()=>true
const nothing=()=>{}
export function prepareRide({active=unchanged,valid,warm,waiting=nothing,settled=nothing,launch},
  schedule=callback=>requestAnimationFrame(callback)){
  let finished=false
  function step(){
    if(finished)return
    if(!active()){finished=true;return}
    const validNow=valid()
    if(validNow&&!warm()){
      waiting()
      schedule(step)
      return
    }
    finished=true
    settled()
    if(validNow)launch()
  }
  step()
}
