// A Rules revision is authoritative lobby state, not a one-shot event.
// Reliable ordered channels can still refuse admission to a full queue.
export function lobbyRules(currentRoom,{
  later=(fn,ms)=>setTimeout(fn,ms),clear=handle=>clearTimeout(handle)
}={}){
  let active=null,timer=null
  const owns=job=>!!job&&job===active&&job.room===currentRoom()
  function cancel(){
    active=null
    if(timer){clear(timer.handle);timer=null}
  }
  function deliver(job){
    const {room,packet,pending}=job
    for(const seat of pending){
      // A send may synchronously remove/promote a seat or close the lobby.
      if(!owns(job))return
      if(room.multi&&!room.seats.includes(seat)){pending.delete(seat);continue}
      const sent=room.multi?room.sendTo(seat,packet):room.send(packet)
      if(sent===true)pending.delete(seat)
    }
    if(!owns(job)||!pending.size||timer)return
    const attempt=timer={}
    attempt.handle=later(()=>{
      if(timer!==attempt)return
      timer=null
      if(owns(job))deliver(job)
      else if(active===job)cancel()
    },250)
  }
  return {
    cancel,
    send(packet){
      const room=currentRoom()
      if(!room)return cancel()
      // Never send an accepted revision again: older guests clear Ready on
      // any equal snapshot, including one crossed by an old Ready response.
      if(active?.room===room&&active.packet.revision>=packet.revision)return
      cancel()
      const job=active={room,packet,pending:new Set(room.multi?room.seats:[1])}
      deliver(job)
    },
    waiting(seat){
      return owns(active)&&(seat===undefined?active.pending.size>0:active.pending.has(seat))
    }
  }
}
