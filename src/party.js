// The host owns the seat map. An incoming message gets its sender from
// the admitted channel, never from a field supplied by another driver.
export const maxDrivers=4

export function sendPacket(c,message){
  if(!c?.open||c.bufferSize>16||c.dataChannel?.bufferedAmount>65536)return false
  try{
    const payload=JSON.stringify(message)
    if(!payload||payload.length>8192)return false
    c.send(payload)
    return true
  }catch{return false}
}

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
    let delivered=true
    for(const [seat,c] of this.links){
      if(seat!==exceptSeat&&!sendPacket(c,message))delivered=false
    }
    return delivered
  }
}
