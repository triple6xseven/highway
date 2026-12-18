// The host owns the seat map. An incoming message gets its sender from
// the admitted channel, never from a field supplied by another driver.
export const maxDrivers=4

// Discard replaceable movement before it enters the reliable queue.
// Results, taps, collisions and world changes keep priority and ordering.
export const transportStats={sent:0,skipped:0,peakQueued:0,lastChars:0}
function transmit(c,message,payload){
  if(!c?.open)return false
  const queue=c.bufferSize||0,bytes=c.dataChannel?.bufferedAmount||0
  transportStats.peakQueued=Math.max(transportStats.peakQueued,bytes)
  // A missed artwork slice is retried by the receiver. Movement and
  // control messages get the link first.
  if(message.type==='print'&&(queue>0||bytes>1536))return false
  if((queue>2||bytes>4096)&&(message.type==='cityPose'&&!message.street||message.type==='state'&&message.done===false)){
    transportStats.skipped++
    return false
  }
  if(queue>16||bytes>65536)return false
  try{
    payload??=JSON.stringify(message)
    if(!payload||payload.length>8192)return false
    c.send(payload)
    transportStats.sent++
    transportStats.lastChars=payload.length
    return true
  }catch{return false}
}

export function sendPacket(c,message){return transmit(c,message)}

export class LanParty {
  links=new Map()
  get seats(){return [...this.links.keys()]}
  get primary(){return this.links.keys().next().value}
  get size(){return this.links.size+1}
  free(){
    for(let i=1;i<maxDrivers;i++)if(!this.links.has(i))return i
  }
  sendTo(seat,message){return sendPacket(this.links.get(seat),message)}
  broadcast(message,exceptSeat){
    let delivered=true,payload
    try{payload=JSON.stringify(message)}catch{return false}
    for(const [seat,c] of this.links){
      if(seat!==exceptSeat&&!transmit(c,message,payload))delivered=false
    }
    return delivered
  }
}
