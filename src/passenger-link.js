import {putRecovery,takeRecovery} from './recovery-pulse.js'
import {encodeTread,readTread} from './city/tyre-cue.js'
import {Duel,profile,pose} from './duel.js'
import {driver,snapshot,readPose,moveCityDriver} from './city/session.js'
import {CrewContact} from './ride-contact.js'
import {distance} from './city/atlas.js'

// Quick rides have two browser peers. Their second seats are 2 (host)
// and 3 (guest). Only the authoritative host sends collision impulses.
// A pose travels with an existing update, never on a second connection.
export class PassengerLink {
  seq=0
  nextWho=0
  moving=false
  constructor(match,race,vinyl){
    this.match=match
    this.race=race
    this.vinyl=vinyl
    this.seat=match.host?3:2
  }
  // The City scheduler can skip constructing a replaceable pose under
  // pressure, but a due or not-yet-accepted introduction must still retry.
  needsIntroduction(g,now){
    return !!g.companion&&(!!this.pendingWho||this.local!==g.companion||now>=this.nextWho)
  }
  packet(g,now){
    const b=g.companion
    if(!b)return
    const m=this.match,p=b.player,stopped=!!m.localAway
    // A replacement may use the very same name/finish and reset its warp
    // counter. The usual first seat costs no bytes; subsequent lifetimes use
    // their first sequence as an epoch, even if an introduction was lost.
    if(this.local!==b)this.seatRun=this.seq?this.seq+1:0
    if(now>=this.nextWho||this.local!==b){
      this.local=b
      this.nextWho=now+(this.seq<4?180:1900)
      this.pendingWho=g.sideDriver.friend
      this.vinyl.second(this.pendingWho)
    }
    const car=g.city?snapshot(p,stopped):pose(p,m.arcade)
    if(stopped&&!g.city)car.v=car.vx=car.nitro=0
    const packet={seq:++this.seq,car,who:this.pendingWho,warp:b.warps||0,safe:now<b.match.localSafeUntil||undefined}
    if(!stopped)putRecovery(packet,p)
    if(this.seatRun)packet.seatRun=this.seatRun
    const tread=g.city&&encodeTread(p,stopped)
    if(tread)packet.tread=tread
    return packet
  }
  // The receiving peer cannot display an unknown seat from motion alone.
  // Keep the introduction, not a stale pose, until the transport accepts it.
  accepted(seq){
    if(seq===this.seq)this.pendingWho=undefined
  }
  receive(data,now,carrier){
    const m=this.match
    const g=this.race()
    if(g.match!==m||!m.previous)return
    let d=this.peer
    // Every authored primary snapshot includes its own passenger when present.
    // Its first accepted omission is therefore a departure, not a 3.2 s wait.
    // City sequences and road timestamps are already ordered at the decoder.
    // Don't let a late equal-time road copy attach a retired passenger.
    if(carrier!==undefined){
      const last=this.lastCarrier??-1
      if(carrier<last||carrier===last&&(this.absent||data===undefined))return
      this.lastCarrier=carrier
      if(data===undefined){
        this.absent=true
        if(d)this.removePeer()
        return
      }
    }
    if(!data||!Number.isSafeInteger(data.seq)||data.seq<=(this.receivedSeq||0)||
       !data.car||!Number.isInteger(data.warp)||data.warp<0||data.warp>1e8)return
    const car=m.city?readPose(data.car):data.car
    if(!car||!m.city&&(!Number.isFinite(car.s)||!Number.isFinite(car.x)||!Number.isFinite(car.v)))return
    const run=data.seatRun??0
    if(!Number.isSafeInteger(run)||run<(this.receivedRun??0)||run>data.seq)return
    if(d&&run!==(this.receivedRun??0)){this.removePeer();d=null}
    this.receivedRun=run
    const friend=data.who?profile(data.who):null
    // A detach/rejoin can fit between two accepted carrier packets. Only
    // compare sanitized profile fields on periodic introductions, never poses.
    if(d&&friend&&JSON.stringify(d.friend)!==JSON.stringify(friend)){
      this.removePeer()
      d=null
    }
    if(!d){
      if(!friend)return
      if(m.city)d=driver(friend,this.seat)
      else{
        // Reuse ordinary road interpolation without a second clock owner.
        d=new Duel(m.id,m.rules,true,friend,0,()=>false,()=>{})
        d.openLAN=true
        d.remoteSeat=this.seat
      }
      this.peer=d
      this.vinyl.driver(this.seat,friend,m.remoteSeat)
      Object.defineProperty(g,'secondGuest',{value:d,configurable:true})
      if(!g.companion)Object.defineProperty(g,'localRiders',{value:[m,d],configurable:true,writable:true})
    }
    if(m.city){
      const o=d.remote
      if(!d.previous||o.prototype!==car.prototype||o.ridge!==car.ridge||
         d.previous.warp!==data.warp||distance(o.x,o.z,car.x,car.z)>48)Object.assign(o,car)
      d.previous={car,warp:data.warp}
      if(!m.away)takeRecovery(d,data.halo,now)
      const tread=!m.away&&readTread(data.tread,car)
      if(tread)d.previous.tread=tread
      d.lead=m.lead
      d.motionLead=m.motionLead
    }else{
      const initial=!d.previous||data.warp!==d.previous.warps
      d.receive({type:'state',id:m.id,time:m.previous.time,car,alive:true,warps:data.warp,halo:!m.away?data.halo:undefined})
      if(initial)Object.assign(d.remote,d.previous.car)
    }
    this.absent=false
    this.receivedSeq=d.sequence=data.seq
    d.lastReceived=now
    d.protection=data.safe===true?now+310:0
    d.safeUntil=Math.max(m.safeUntil||0,d.protection)
    d.away=!!m.away
  }
  receiveHit(hit){
    const m=this.match,g=this.race(),b=g.companion
    if(!hit||!b||g.match!==m||m.host||m.localAway||hit.id!==m.id)return
    this.apply(b,hit)
  }
  apply(b,hit){
    if(b.city&&hit.type==='cityHit')b.match.contact.receive(hit,b.match,b,performance.now())
    else if(!b.city&&hit.type==='bump')b.match.contact.receive(hit)
  }
  deliver(seat,hit){
    const m=this.match
    if(seat===1)return m.send(hit)
    if(seat===3)return m.send({type:'passengerHit',id:m.id,hit})
    const b=this.race().companion
    if(seat!==2||!b||m.localAway)return false
    this.apply(b,hit)
    return true
  }
  update(g,dt,now){
    const m=this.match,d=this.peer,b=g.companion
    if(!b){
      // Leaving split view must not keep the primary car on moving cadence
      // or keep the departing passenger's game and artwork alive.
      if(this.local||this.moving)this.clearLocal()
      if(!d)return
    }
    if(m.host&&!this.routed){
      this.routed=true
      const send=(seat,hit)=>this.deliver(seat,hit)
      if(m.city)m.contact.sendTo=send
      else{
        const crew=new CrewContact(send)
        crew.sequence[1]=m.contact.count
        m.contact=crew
      }
    }
    if(b){
      const p=b.player
      this.moving=!!(p.v>.08||p.airY>.01||b.warps!==this.lastWarp)
      this.lastWarp=b.warps
    }
    if(!d)return
    if(now-d.lastReceived>3200)return this.removePeer()
    d.safeUntil=Math.max(m.safeUntil||0,d.protection)
    d.away=!!m.away
    if(m.city)moveCityDriver(d,g.player,dt,now)
    else d.animateRemote(g,dt,now)
  }
  removePeer(){
    const g=this.race()
    if(this.peer&&g.secondGuest===this.peer){
      delete g.secondGuest
      if(!g.companion)delete g.localRiders
    }
    this.vinyl.driver(this.seat,null)
    this.peer=null
  }
  clearLocal(){
    this.local=null
    this.pendingWho=undefined
    this.moving=false
    this.lastWarp=undefined
    this.vinyl.second(null)
  }
  clear(){
    this.removePeer()
    this.clearLocal()
  }
}
