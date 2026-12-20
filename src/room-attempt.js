// A preparation owns its timeout and any queued warm-up frame. Object
// identity distinguishes even two consecutive attempts with the same wire ID.
export function roomAttempt({
  later=(fn,ms)=>setTimeout(fn,ms), clear=handle=>clearTimeout(handle),
  next=fn=>requestAnimationFrame(fn), stop=handle=>cancelAnimationFrame(handle)
}={}){
  let active=null
  function cancel(){
    const attempt=active
    active=null
    if(!attempt)return
    if(attempt.timer!==null)clear(attempt.timer)
    if(attempt.frame!==null)stop(attempt.frame)
  }
  return {
    get id(){return active?.id??null},
    get ready(){return active?.ready===true},
    cancel,
    begin(id,ms,expire){
      cancel()
      const attempt=active={id,timer:null,frame:null,ready:false}
      attempt.timer=later(()=>{
        if(active!==attempt)return
        attempt.timer=null
        expire()
      },ms)
      return (warm,complete)=>{
        function prepare(){
          if(active!==attempt)return
          attempt.frame=null
          const ready=warm()
          // The warm step can cancel the room before returning.
          if(active!==attempt)return
          if(!ready){attempt.frame=next(prepare);return}
          attempt.ready=true
          complete()
        }
        prepare()
      }
    }
  }
}
