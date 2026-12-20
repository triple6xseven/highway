// Test entry only. Observe application-level poses *after* admission and
// validation. Report soft queue pressure on one existing host link without
// intercepting sends, editing packets, or blocking the other socket users.
import {LanParty} from '../src/party.js'
import {CityMatch} from '../src/city/session.js'
const probe=globalThis.cityQueueProbe={attempts:[],accepted:[]}
const keep=(list,sample)=>{if(list.length===256)list.shift();list.push(sample)}
let party,restore,tick
probe.heldTicks=0
probe.hold=()=>{
  const link=party?.links.get(2)
  if(!link||restore)throw Error('Expected the second admitted host link')
  const original=Object.getOwnPropertyDescriptor(link,'dataChannel'),channel=link.dataChannel
  probe.heldTicks=0
  Object.defineProperty(link,'dataChannel',{configurable:true,get:()=>({bufferedAmount:Math.max(8192,channel?.bufferedAmount||0)})})
  restore=()=>{if(original)Object.defineProperty(link,'dataChannel',original);else delete link.dataChannel}
  return probe.attempts.at(-1)?.seq??0
}
probe.release=()=>{
  if(!restore)throw Error('No link held')
  restore();restore=null
  return probe.attempts.at(-1)?.seq??0
}
const update=CityMatch.prototype.update
CityMatch.prototype.update=function(race,dt,now){
  if(restore&&tick!==now)probe.heldTicks++
  tick=now;return update.call(this,race,dt,now)
}
const broadcast=LanParty.prototype.broadcast
LanParty.prototype.broadcast=function(packet,except){
  party=this
  const result=broadcast.call(this,packet,except)
  if(packet.type==='cityPose'&&packet.via==null&&except==null&&!packet.street)
    keep(probe.attempts,{seq:packet.seq,tick,ok:result,x:packet.car[1],z:packet.car[2]})
  return result
}
const receive=CityMatch.prototype.receiveCity
CityMatch.prototype.receiveCity=function(packet,from,race){
  const before=this.previous?.seq
  const result=receive.call(this,packet,from,race)
  if(!this.host&&packet.type==='cityPose'&&packet.via==null&&this.previous?.seq===packet.seq&&this.previous.seq!==before)
    keep(probe.accepted,{seq:packet.seq,x:this.previous.car.x,z:this.previous.car.z})
  return result
}
