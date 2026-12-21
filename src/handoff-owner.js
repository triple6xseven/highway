// An asynchronous handoff may commit only for the intent that still owns
// it. Release that intent's UI/callbacks exactly once, including on cancel.
export function createHandoffOwner(){
  let current=null
  function owns(ticket){return !!ticket&&current?.ticket===ticket}
  function finish(ticket){
    if(!owns(ticket))return false
    const {release}=current
    current=null
    release()
    return true
  }
  return {
    begin(release=()=>{}){
      if(current)return null
      const ticket=Object.freeze({})
      current={ticket,release}
      return ticket
    },
    owns,finish,
    cancel(){return finish(current?.ticket)}
  }
}
