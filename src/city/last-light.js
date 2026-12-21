import {LightHeat,slot,observeDriver,captain,echoNames,challenger} from './light-heat.js'
import {describe,readHeat,smoothEchoes,validSeq} from './light-wire.js'
import {distance} from './atlas.js'

const packet=(m,op,data)=>({type:'cityLight',id:m.id,version:m.protocol,op,...data})
const pending=m=>m.drivers.some(d=>d.previous&&!d.away)
const eligible=g=>!g.player.ridge&&!g.player.prototype&&!g.match?.battle?.current&&!g.match?.localAway
const online=g=>g.match&&!g.match.finished?g.match:null
const locate=(m,n)=>m?.drivers.find(d=>d.remoteSeat===n)
const validLobby=(r)=>typeof r.bots==='boolean'&&['grid','run','dash','done','closed'].includes(r.phase)&&
  Number.isInteger(r.mask)&&r.mask>0&&r.mask<16&&Number.isInteger(r.left)&&r.left>=0&&r.left<=120

// Each game owns its own session. An invitation is an offer only. A
// network message without a local Join can never move the player's car.
export class LastLight {
  phase=''
  entered=false
  seat=0
  mask=0
  serial=0
  round=0
  echoTime=0
  grid=0
  rank=0
  hold=false
  echoes=[]
  constructor(random=Math.random){this.random=random}
  get mine(){return this.self&&(this.mask&(1<<this.seat))?this.self:null}
  get active(){return this.entered&&this.phase!=='closed'&&!!this.phase}
  get driving(){return this.active&&!this.hold&&!this.mine?.place}
  get offered(){return !this.entered&&this.phase==='grid'}
  get goal(){return this.driving?this.heat?.finish??this.mine?.pair?.target:null}
  get remaining(){return Math.max(0,(this.mine?.pair?.until??this.heat?.until??140)-this.time)}
  get field(){return this.active?this.heat:null}
  inSeat(n){return !!(this.phase&&this.phase!=='done'&&this.mask&(1<<n)&&!this.heat?.cars.find(p=>p.id===n)?.place)}
  name(g,id){
    if(id===this.seat)return 'You'
    return captain(id)?locate(g.match,id)?.friend.nick??'Driver':echoNames[id-4]
  }
  clear(g){
    if(this.entered)this.release(g)
    this.echoes.length=0
    this.host=this.owner=this.guest=false
    this.joinRequest=null
    this.phase=''
    this.mask=this.seat=this.rank=this.grid=0
    this.heat=this.self=null
    this.hold=false
    this.entered=false
    this.result=null
  }
  release(g){
    // The result timer belongs to this entry, not to the subsequent city ride.
    this.result=null
    this.entered=this.hold=false
    this.rank=0
    this.self=null
    g.settle=true
    g.events?.reset(g)
    if(g.events){g.events.timer=0;g.events.goal=''}
    g.line?.reset(g.player)
  }
  park(g){
    if(this.entered)return
    this.entered=true
    this.round++
    this.joinRequest=null
    this.hold=true
    this.refills=0
    this.seat=this.owner?.seat??0
    g.daily=null
    g.travel('orbital',0,slot(this.seat))
    g.player.tank=1
    g.player.empty=false
    g.player.afterglow=0
    if(g.events){g.events.timer=0;g.events.goal=''}
    if(g.match){
      g.match.lastSend=-Infinity
      g.match.localSafeUntil=performance.now()+800
    }
    this.onStart?.()
  }
  // With no other rider the city starts the selected event immediately.
  // Local play remains offline even if somebody subsequently connects.
  enter(g,solo=false,bots=true){
    if(this.entered||!eligible(g))return false
    const m=solo?null:online(g)
    if(this.phase&&this.phase!=='grid')return false
    if(m&&!m.host){
      if(this.requested(g,m))return false
      this.joinRequest={owner:m,warp:g.warps,until:g.time+4}
      // Sending an intent does not attach this arena to a remote heat.
      // Only a received state can establish the guest role.
      const sent=!!m.send(packet(m,'join',{seq:++this.serial,bots}))
      if(!sent)this.joinRequest=null
      return sent
    }
    if(!this.phase)this.open(g,m&&pending(m)?m:null,bots)
    this.mask|=1
    this.park(g)
    if(!this.owner)this.start(g)
    else this.publish(g)
    return true
  }
  requested(g,m){
    const r=this.joinRequest
    return !!(r&&r.owner===m&&r.warp===g.warps&&r.until>g.time&&eligible(g))
  }
  open(g,m,bots){
    this.bots=bots
    this.owner=m
    this.host=true
    this.phase='grid'
    this.grid=m?9:0
    this.mask=0
    this.previous=g.time
    this.time=this.spent=this.echoTime=this.miss=0
    this.echoes.length=0
    this.heat=null
    this.result=null
  }
  start(g){
    if(!this.mask){this.clear(g);return}
    this.heat=new LightHeat(this.mask,this.random,this.bots)
    for(const d of this.owner?.drivers??[]){
      const p=this.heat.rival(d.remoteSeat)
      if(p)p.beforeGridWarp=d.lightJoinWarp
    }
    this.phase='run'
    this.time=this.grid=this.debt=0
    this.hold=false
    this.self=this.entered?this.heat.rival(this.seat):null
    this.refresh(g)
    this.publish(g)
  }
  leave(g){
    if(!this.active)return
    if(this.guest&&this.owner)this.owner.send(packet(this.owner,'leave',{seq:++this.serial}))
    else this.remove(this.seat)
    this.release(g)
    if(!this.owner)this.clear(g)
    else if(this.host)this.publish(g)
  }
  remove(id){
    if(this.phase==='grid')this.mask&=~(1<<id)
    const car=this.heat?.rival(id)
    if(car&&!car.place)this.heat.eliminate(car,'left')
  }
  honk(id){
    if(!this.host||this.phase!=='run'||!this.inSeat(id))return
    if(!this.heat.challenge(id)&&id===this.seat)this.miss=this.time+1.6
  }
  nearby(){
    if(!this.mine||!this.heat)return null
    return challenger(this.heat,this.mine)
  }
  refresh(g){
    const p=this.mine
    if(!p||!this.entered)return
    this.onProgress?.(this.round,p,this.heat.solo)
    if(p.place){
      if(!this.result){
        this.rank=0
        this.result={place:p.place,out:p.out,time:this.time,wins:p.wins,until:g.time+6.6}
      }
    }else{
      this.rank=p.rank
      if(p.pickups>this.refills){
        this.refills=p.pickups
        g.player.tank=Math.min(1,g.player.tank+.55)
        g.player.empty=false
      }
    }
  }
  publish(g,closed=false){
    const owner=this.owner
    if(!owner||!this.host||!this.phase)return
    const phase=closed?'closed':this.phase
    const msg=packet(owner,'state',{seq:++this.serial,phase,mask:this.mask||1,
      left:Math.max(0,Math.ceil(this.grid*10)),bots:this.bots,data:this.heat&&!closed?describe(this.heat):null})
    if(phase==='grid'||closed)owner.send(msg)
    else for(const d of owner.drivers){
      if(this.mask&(1<<d.remoteSeat))owner.direct(d.remoteSeat,msg)
    }
    this.echoTime=g.time
    this.sent=this.heat?.revision
  }
  receive(g,m,link,now){
    const owner=online(g)
    if(!owner||!validSeq(m.seq)||m.via!=null||this.phase&&owner!==this.owner)return
    if(owner.host){
      if(m.seq<=(link.lastLightSeq||0)||!link.previous||!['join','leave'].includes(m.op))return
      link.lastLightSeq=m.seq
      if(m.op==='leave'){
        if(!this.inSeat(link.remoteSeat))return
        this.remove(link.remoteSeat)
        this.publish(g)
        return
      }
      if(typeof m.bots!=='boolean'||now<(link.lightAt??0)||link.away||now-link.lastReceived>1500||link.previous.car.prototype||
         link.previous.car.ridge||this.phase&&this.phase!=='grid'||
         owner.battle?.pairs.some(q=>q.a===link.remoteSeat||q.b===link.remoteSeat))return
      link.lightAt=now+1200
      if(!this.phase)this.open(g,owner,m.bots)
      if(!(this.mask&(1<<link.remoteSeat)))link.lightJoinWarp=link.previous.warp
      this.mask|=1<<link.remoteSeat
      this.publish(g)
      return
    }
    if(link.remoteSeat!==0||m.op!=='state'||m.seq<=(link.lightState||0)||!validLobby(m))return
    const joined=!!(m.mask&(1<<owner.seat))
    if(m.phase==='closed'||m.phase!=='grid'&&!joined){
      link.lightState=m.seq
      this.clear(g)
      return
    }
    // The final grid acknowledgement and GO travel independently. A live
    // opening state can acknowledge the same local Join, never a new one.
    const entering=joined&&!this.entered
    if(entering&&!this.requested(g,owner)){
      this.joinRequest=null
      return
    }
    const heat=m.phase==='grid'?null:readHeat(m.mask,m.phase,m.data,g,m.bots)
    if(m.phase!=='grid'&&!heat)return
    link.lightState=m.seq
    if(entering&&heat&&(m.phase!=='run'||heat.elapsed>2.5||heat.cars.find(p=>p.id===owner.seat)?.place)){
      this.joinRequest=null
      return
    }
    this.owner=owner
    this.guest=true
    this.host=false
    this.seat=owner.seat
    this.bots=m.bots
    this.phase=m.phase
    this.mask=m.mask
    this.echoTime=this.previous=g.time
    this.grid=m.left/10
    this.time=heat?.elapsed??0
    this.heat=heat
    if(joined)this.park(g)
    else if(this.entered)this.release(g)
    this.hold=this.entered&&!heat
    this.self=heat?.cars.find(p=>p.id===this.seat)
    this.refresh(g)
  }
  update(g,now){
    if(!this.phase)return
    if(this.owner&&online(g)!==this.owner){this.clear(g);return}
    const dt=Math.max(0,Math.min(.5,g.time-this.previous))
    this.previous=g.time
    if(this.result&&g.time>=this.result.until)this.release(g)
    if(this.guest){
      const age=Math.max(0,g.time-this.echoTime)
      if(age>(this.phase==='grid'?2.8:2.2)){this.clear(g);return}
      this.time=(this.heat?.elapsed||0)+Math.min(.3,age)
      this.grid=Math.max(0,this.grid-dt)
      if(this.heat&&this.entered)smoothEchoes(this,this.heat,g,dt,age)
      return
    }
    if(this.phase==='grid'){
      this.grid=Math.max(0,this.grid-dt)
      if(!this.mask){this.publish(g,true);this.clear(g);return}
      if(!this.grid)this.start(g)
      else if(g.time-this.echoTime>.64)this.publish(g)
      return
    }
    const h=this.heat
    if(this.phase==='done'){
      if(g.time>=this.closeAt){
        this.publish(g,true)
        this.clear(g)
      }else if(this.owner&&g.time-this.echoTime>=.57)this.publish(g)
      return
    }
    // A fixed substep catches the finish line even at a 30 Hz display
    // cadence and bounds AI work after an interrupted animation frame.
    this.debt+=dt
    while(this.debt>=1/30-1e-8){
      h.advance(1/30,p=>observeDriver(g,h,p,now))
      this.debt-=1/30
    }
    if(!h.cars.some(p=>captain(p.id)&&!p.place))h.phase='done'
    this.phase=h.phase
    this.time=h.elapsed
    if(this.phase==='done')this.closeAt=g.time+6.9
    this.refresh(g)
    if(this.entered)smoothEchoes(this,h,g,dt,0)
    if(this.owner&&(this.sent!==h.revision||g.time-this.echoTime>=.198))this.publish(g)
  }
  // Priority for the compass and the HUD. A race finish takes priority,
  // except when the driver would otherwise run out of charge in the storm.
  navigation(p){
    const h=this.field
    if(!h||this.mine?.place)return null
    if(!h.finish&&distance(p.x,p.z,h.ring.x,h.ring.z)>h.ring.radius-8)return h.ring
    if(this.goal)return this.goal
    let best,d=Infinity
    for(const cell of h.cells){
      const range=distance(p.x,p.z,cell.x,cell.z)
      if(range<d){best=cell;d=range}
    }
    return best??h.ring
  }
}
