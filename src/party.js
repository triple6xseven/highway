// The host owns the seat map. An incoming message gets its sender from
// the admitted channel, never from a field supplied by another driver.
export const maxDrivers=4

// Discard replaceable movement before it enters the reliable queue.
// Results, taps, collisions and world changes keep priority and ordering.
export const transportStats={sent:0,skipped:0,peakQueued:0,lastChars:0}
export const controlBlocked=(queue,bytes)=>queue>16||bytes>65536
// Both transports reserve queue space for clocks, ordered input, events and finishes.
export const movementBlocked=(queue,bytes,message)=>(queue>2||bytes>4096)&&
  (message?.type==='cityPose'&&!message.street||message?.type==='state'&&message.done===false)
function writable(c,message){
  if(!c?.open)return false
  const queue=c.bufferSize||0,bytes=c.dataChannel?.bufferedAmount||0
  transportStats.peakQueued=Math.max(transportStats.peakQueued,bytes)
  // A missed artwork slice is retried by the receiver. Movement and
  // control messages get the link first.
  if(message.type==='print'&&(queue>0||bytes>1536))return false
  if(movementBlocked(queue,bytes,message)){
    transportStats.skipped++
    return false
  }
  return !controlBlocked(queue,bytes)
}
function encode(message){
  try{
    const raw=JSON.stringify(message)
    return raw&&raw.length<=8192?raw:null
  }catch{return null}
}
function transmit(c,payload){
  if(!payload||!c.open)return false
  try{
    c.send(payload)
    // PeerJS may close synchronously without throwing on a refused write.
    if(!c.open)return false
    transportStats.sent++
    transportStats.lastChars=payload.length
    return true
  }catch{return false}
}

export function sendPacket(c,message){return writable(c,message)&&transmit(c,encode(message))}

export class LanParty {
  links=new Map()
  get seats(){return [...this.links.keys()]}
  get primary(){return this.links.keys().next().value}
  get size(){return this.links.size+1}
  free(){
    for(let i=1;i<maxDrivers;i++)if(!this.links.has(i))return i
  }
  sendTo(seat,message){return sendPacket(this.links.get(seat),message)}
  round(message,payload,exceptSeat){
    const peers=[]
    for(const [seat,c] of this.links){
      if(seat===exceptSeat)continue
      if(!c.open)return false
      const bytes=c.dataChannel?.bufferedAmount||0
      transportStats.peakQueued=Math.max(transportStats.peakQueued,bytes)
      // A round transition must be deliverable to every seat. Leave room
      // for one ordered undo if another channel fails during the send.
      if(controlBlocked((c.bufferSize||0)+1,bytes+payload.length))return false
      peers.push([seat,c])
    }
    const owns=([seat,c])=>c.open&&this.links.get(seat)===c
    let prepared=0
    for(;prepared<peers.length;prepared++){
      const target=peers[prepared],c=target[1]
      // PeerJS may close synchronously while handling a failed native
      // send without throwing. Leaving can also re-enter room callbacks.
      if(!owns(target)||!writable(c,message)||!transmit(c,payload)||!owns(target))break
    }
    if(prepared===peers.length&&peers.every(owns))return true
    const undo={type:message.type==='start'?'lobby':'cancel',id:message.id}
    const rollback=JSON.stringify(undo)
    for(let i=0;i<prepared;i++){
      const target=peers[i],c=target[1]
      if(!owns(target))continue
      const queued=writable(c,undo)&&transmit(c,rollback)
      // A guest that cannot be returned to the lobby must not keep an
      // orphaned match. Never act on a seat that the send replaced.
      if(owns(target)&&!queued)c.close()
    }
    return false
  }
  broadcast(message,exceptSeat){
    if(message.type==='prepare'||message.type==='start'){
      const payload=encode(message)
      return !!payload&&this.round(message,payload,exceptSeat)
    }
    let delivered=true,payload
    for(const [seat,c] of this.links){
      if(seat===exceptSeat)continue
      if(!writable(c,message)){delivered=false;continue}
      // A host can be forwarding a pose only to congested seats. Encode on
      // the first eligible recipient, then reuse those exact bytes.
      payload??=encode(message)
      if(!payload)return false
      if(!transmit(c,payload))delivered=false
    }
    return delivered
  }
}
