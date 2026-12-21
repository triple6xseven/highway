// Canonical ownership of a scheduled round's lobby → drive handoff.
// A wire ID is not a local identity: the same ID can recur after leaving.
export function roomAttempt({
  later=(fn,ms)=>setTimeout(fn,ms), clear=handle=>clearTimeout(handle),
  next=fn=>requestAnimationFrame(fn), stop=handle=>cancelAnimationFrame(handle)
}={}){
  let active=null,generation=0
  const owns=ticket=>!!ticket&&active?.ticket===ticket
  function cancel(){
    const attempt=active
    active=null
    generation++
    if(!attempt)return
    if(attempt.timer!==null)clear(attempt.timer)
    if(attempt.frame!==null)stop(attempt.frame)
  }
  function reserve(id,ms,expire,{link,host,revision}){
    if(active)return null
    const ticket=Object.freeze({id,link,host,revision})
    const attempt=active={ticket,phase:'reserved',timer:null,frame:null}
    generation++
    attempt.timer=later(()=>{
      if(!owns(ticket))return
      attempt.timer=null
      attempt.phase='expired'
      expire(ticket)
    },ms)
    return ticket
  }
  function warm(ticket,step,complete){
    if(!owns(ticket)||active.phase!=='reserved')return false
    const attempt=active
    attempt.phase='warming'
    function prepare(){
      if(!owns(ticket)||attempt.phase!=='warming')return
      attempt.frame=null
      const ready=step()
      // The warm step can cancel the room before returning.
      if(!owns(ticket)||attempt.phase!=='warming')return
      if(!ready){attempt.frame=next(prepare);return}
      attempt.phase='ready'
      complete(ticket)
    }
    prepare()
    return true
  }
  function acknowledge(ticket,send){
    if(!owns(ticket)||ticket.host||active.phase!=='ready')return false
    active.phase='acknowledging'
    const sent=send()===true
    if(!owns(ticket)||active.phase!=='acknowledging')return false
    // A guest may start only if its own prepared ACK was admitted.
    active.phase=sent?'awaiting-start':'ready'
    return sent
  }
  function claimStart(ticket){
    if(!owns(ticket)||active.phase!==(ticket.host?'ready':'awaiting-start'))return false
    active.phase='starting'
    return true
  }
  return {
    get current(){return active?.ticket??null},
    get id(){return active?.ticket.id??null},
    get phase(){return active?.phase??'idle'},
    get ready(){return active?.phase==='ready'||active?.phase==='acknowledging'||
      active?.phase==='awaiting-start'||active?.phase==='starting'},
    get generation(){return generation},
    owns,cancel,reserve,warm,acknowledge,claimStart
  }
}
