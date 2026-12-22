import {prints,isPrint,maxPrintBytes,localPrint,readDesignRevision} from './vinyl-book.js'

// A receiver asks for the next slice only after the previous one arrives.
// The room owner serves other seats from the same small cache. No artwork
// in discovery adverts, connection offers, physics snapshots or ratings.
const chunk=2304
export class PrintLink {
  seats=new Map()
  pulls=new Map()
  sent=new Map()
  constructor(send,cache=prints){
    this.send=send
    this.cache=cache
  }
  clear(){
    clearTimeout(this.timer)
    this.timer=null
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
    if(!Number.isInteger(seat)||seat<0||seat>3)return
    const id=driver?.ink
    const old=this.seats.get(seat)
    if(id===old)return
    this.seats.delete(seat)
    if(old&&!this.advertised(old))this.pulls.delete(old)
    if(!isPrint(id))return
    this.seats.set(seat,id)
    if(this.cache.records.has(id)||this.pulls.has(id)||id===this.self?.id)return
    this.pulls.set(id,{via,size:0,text:'',next:0,tries:0})
    this.plan()
  }
  advertised(id){
    for(const key of this.seats.values())if(key===id)return true
    return false
  }
  plan(){
    if(this.pulls.size&&!this.timer)this.timer=setTimeout(()=>this.tick(),85)
  }
  tick(){
    this.timer=null
    const now=performance.now()
    for(const [id,p] of this.pulls){
      if(this.cache.records.has(id)||p.tries>=12){this.pulls.delete(id);continue}
      if(now<p.next)continue
      this.send(p.via,{type:'print',id,at:p.text.length})
      p.next=now+720
      p.tries++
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
  }
}
