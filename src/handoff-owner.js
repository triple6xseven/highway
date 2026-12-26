// The next local launch has exactly one owner even while the menu remains
// visible. Pending work may settle or commit only for its own ticket.
export function createHandoffOwner(){
  const idle={phase:'idle'}
  let state=idle
  function owns(ticket){return !!ticket&&state.phase==='pending'&&state.ticket===ticket}
  function begin(kind,release=()=>{},restart=false){
    if(state.phase==='pending'&&state.kind===kind&&!restart)return null
    const previous=state,ticket=Object.freeze({})
    // Reserve the new intent first: even a synchronous cleanup can cancel
    // or replace it, and that newer choice must win.
    state={phase:'pending',kind,ticket,release}
    if(previous.phase==='pending')previous.release()
    return owns(ticket)?ticket:null
  }
  function finish(ticket,commit){
    if(!owns(ticket))return false
    const {release,kind}=state
    const settling=state={phase:'settling',kind,ticket}
    try{release()}catch(error){if(state===settling)state=idle;throw error}
    if(state!==settling)return false
    state=idle
    commit?.()
    return true
  }
  function cancel(kind){
    if(state===idle||kind!==undefined&&state.kind!==kind)return false
    const previous=state
    state=idle
    if(previous.phase==='pending')previous.release()
    return true
  }
  return {begin,owns,finish,cancel,get busy(){return state!==idle}}
}
