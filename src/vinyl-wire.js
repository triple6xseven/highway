import {prints,isPrint,maxPrintBytes,localPrint,readDesignRevision} from './vinyl-book.js'

// A receiver asks for the next slice only after the previous one arrives.
// The room owner serves other seats from the same small cache. No artwork
// in discovery adverts, connection offers, physics snapshots or ratings.
const chunk=2304,slotMs=85
export class PrintLink {
  seats=new Map()
  pulls=new Map()
  sent=new Map()
  constructor(send,cache=prints){
    this.send=send
    this.cache=cache
  }
  stopClock(){
    clearTimeout(this.timer)
    this.timer=this.nextSlot=null
  }
  park(hidden){
    if(!!this.parked===hidden)return
    this.parked=hidden
    if(hidden)this.stopClock()
    else this.plan()
  }
  clear(){
    this.stopClock()
    this.seats.clear()
    this.pulls.clear()
    this.sent.clear()
    this.self=this.passenger=null
  }
  second(car){
    if(car?.ink===this.passenger?.id)return
    this.passenger=isPrint(car?.ink)?{id:car.ink,variant:car.variant}:null
  }
  local(driver){
    if(driver.ink===this.self?.id)return
    this.self=isPrint(driver.ink)?{id:driver.ink,variant:driver.variant}:null
  }
  driver(seat,driver,via=seat){
    if(!Number.isInteger(seat)||seat<0||seat>3||!Number.isInteger(via)||via<0||via>3)return
    const id=isPrint(driver?.ink)?driver.ink:null,old=this.seats.get(seat)
    if(id===old?.id&&via===old.via)return
    if(id)this.seats.set(seat,{id,via})
    else this.seats.delete(seat)
    const previous=old&&this.pulls.get(old.id)
    if(previous&&!this.advertised(old.id,previous.via)){
      const owner=this.advertised(old.id)
      // Never splice two senders' partial artwork. Ignore late slices from
      // the departed route, then restart at offset zero on a surviving seat.
      if(owner)this.pulls.set(old.id,{via:owner.via,size:0,text:'',next:0,tries:0})
      else this.pulls.delete(old.id)
      this.plan()
    }
    if(!id||this.cache.records.has(id)||this.pulls.has(id)||id===this.self?.id)return
    this.pulls.set(id,{via,size:0,text:'',next:0,tries:0})
    this.plan()
  }
  advertised(id,via){
    for(const seat of this.seats.values())if(seat.id===id&&(via===undefined||seat.via===via))return seat
    return false
  }
  plan(){
    if(this.parked||!this.pulls.size){this.stopClock();return}
    const now=performance.now(),first=this.nextSlot??(now+slotMs)
    let due=Infinity
    for(const [id,p] of this.pulls){
      due=Math.min(due,this.cache.records.has(id)||p.tries>=12?0:p.next)
    }
    // Same 85ms send slots and 720ms retry floor, but sleep through slots
    // where no seat could possibly send. A fresh slice can wake us earlier.
    const at=first+slotMs*Math.ceil(Math.max(0,now-first,due-first)/slotMs)
    if(this.timer!=null&&this.wakeAt<=at)return
    clearTimeout(this.timer)
    this.wakeAt=at
    const handle=this.timer=setTimeout(()=>{if(this.timer===handle)this.tick()},Math.max(0,at-now))
  }
  tick(){
    this.timer=null
    if(this.parked)return
    const now=performance.now()
    this.nextSlot=now+slotMs
    for(const [id,p] of this.pulls){
      if(this.cache.records.has(id)||p.tries>=12){this.pulls.delete(id);continue}
      if(now<p.next)continue
      p.next=now+720
      p.tries++
      this.send(p.via,{type:'print',id,at:p.text.length})
      break
    }
    this.plan()
  }
  receive(m,from,host,now=performance.now()){
    if(!isPrint(m.id)||!Number.isInteger(m.at)||m.at<0||m.at>=maxPrintBytes||m.at%chunk)return
    if(!Number.isInteger(from)||from<0||from>3)return
    if(m.data===undefined){
      if(now<(this.sent.get(from)||0))return
      this.sent.set(from,now+45)
      let data
      const self=m.id===this.self?.id?this.self:this.passenger
      if(m.id===self?.id){
        self.raw??=this.cache.records.get(m.id)??localPrint(readDesignRevision(self.variant,self.id))
        data=self.raw
      }else if(host&&this.advertised(m.id))data=this.cache.records.get(m.id)
      if(!data||m.at>=data.length)return
      this.send(from,{type:'print',id:m.id,at:m.at,size:data.length,data:data.slice(m.at,m.at+chunk)})
      return
    }
    const p=this.pulls.get(m.id)
    if(!p||from!==p.via||m.at!==p.text.length||typeof m.data!=='string'||
      !Number.isInteger(m.size)||m.size<1||m.size>maxPrintBytes||(p.size&&p.size!==m.size)||
      m.data.length!==Math.min(chunk,m.size-m.at))return
    p.text+=m.data
    p.size=m.size
    p.tries=p.next=0
    if(p.text.length===p.size){
      this.pulls.delete(m.id)
      this.cache.put(m.id,p.text)
    }
    this.plan()
  }
}
