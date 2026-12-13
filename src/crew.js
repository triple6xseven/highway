import { Duel,profile } from './duel.js'
import { CrewContact } from './ride-contact.js'

const positions=[-1.9,1.9,-5.7,5.7]

// The host owns the roster. A guest knows the other guests only by seat
// and in-game appearance. Pair histories and IDs stay on a direct link.
export class Crew {
  members=new Map()
  approved=new Set()
  ack=new Set()
  constructor(records){
    this.records=records
  }
  clear(){
    for(const entry of this.members.values())entry.book?.reset()
    this.members.clear()
    this.primary=null
    this.reset()
  }
  reset(){
    this.approved.clear()
    this.ack.clear()
    for(const entry of this.members.values())entry.book?.leaveRide()
  }
  add(seat,data,primary){
    const who=profile(data)
    if(!this.members.has(seat))this.members.set(seat,{seat,book:seat===primary?this.records:this.records.fork()})
    this.members.get(seat).who=who
    this.primary=primary
  }
  write(peer){
    if(!peer?.multi||!peer.host)return
    peer.broadcast({type:'crew',list:[...this.members.values()].map(({seat,who})=>
      ({seat,who,ready:this.approved.has(seat)}))})
  }
  read(list){
    if(!Array.isArray(list)||list.length>3)return
    this.clear()
    for(const item of list){
      if(!Number.isInteger(item?.seat)||item.seat<1||item.seat>3)continue
      this.members.set(item.seat,{seat:item.seat,who:profile(item.who)})
      if(item.ready===true)this.approved.add(item.seat)
    }
  }
  paint(node){
    node.hidden=this.members.size<2
    if(node.hidden)return
    const tags=[]
    for(const {seat,who} of this.members.values()){
      const tag=document.createElement('span')
      const ready=this.approved.has(seat)
      tag.className=ready?'live':''
      tag.textContent=(ready?'✓ ':'○ ')+who.nick
      tags.push(tag)
    }
    node.replaceChildren(...tags)
  }
  attach(match,peer){
    const seat=match.host?0:(peer.seat||1)
    const primary=match.host?(peer.primary||1):0
    match.seat=seat
    match.remoteSeat=primary
    match.remote.x=positions[primary]
    match.extras=[]
    match.drivers=[match]
    for(const entry of this.members.values()){
      if(entry.seat===seat||entry.seat===primary)continue
      const extra=new Duel(match.id,match.rules,true,entry.who,match.goAt,()=>false,()=>{})
      extra.remote.x=positions[entry.seat]
      extra.remoteSeat=entry.seat
      if(match.host&&entry.book){
        extra.records=entry.book
        extra.records.startRide()
      }
      match.extras.push(extra)
      match.drivers.push(extra)
    }
    if(match.host&&match.extras.length&&match.contact){
      match.contact=new CrewContact((seat,packet)=>peer.sendTo(seat,packet))
    }
  }
  route(peer,match,m,seat){
    if(m.type!=='state'||!match.arcade)return false
    const source=match.host?seat:(m.via??0)
    const driver=match.drivers.find(d=>d.remoteSeat===source)
    if(!driver)return true
    const before=driver.previous
    driver.receive(m)
    if(match.host&&match.extras.length&&driver.previous!==before){
      // Relay sanitized fields only, using the authenticated channel seat.
      peer.broadcast({type:'state',id:match.id,via:source,...driver.previous},source)
    }
    return true
  }
}
