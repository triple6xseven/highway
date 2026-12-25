import {startRecovery,stepRecovery} from './recovery-pulse.js'
import {passIndexFromPose} from './mountain-contract.js'
import {createGame,localModes} from './split-game.js'
import {stepSeconds} from './physics/version.js'
import {resetRoadCar,contact,applyContact,RideContact} from './ride-contact.js'
import {CityContact} from './city/contact.js'
import {rendezvous} from './city/session.js'
import {wrap} from './city/grid.js'
import {sameRoad} from './city/climbs.js'
import {CityChallenges} from './city/challenges.js'
import {localBook} from './city/records.js'
import {stepPass} from './touge-run.js'
import {PassRun} from './pass-run.js'

// A second local driver joins the existing ride. The primary game owns its
// seed, clock, connected lobby, traffic and weather for the whole session.
function link(g,seat,other,remoteSeat,friend){
  const peer={seat,remoteSeat,host:seat===0,local:true,city:g.city,arcade:!!g.duel,
    friend,remote:other.player,previous:{car:other.player,warp:other.warps||0},gap:0,
    send:()=>false,rules:{length:0,traffic:true,physics:g.handling||'classic'}}
  peer.drivers=[peer]
  peer.extras=[]
  return peer
}
function regroup(g,leader,i){
  if(!g.city||g.arena?.active||leader.arena?.active)return false
  const spot=rendezvous(leader.player,leader.match?.drivers?.map(d=>d.remote)??[],leader.trafficFlow.clock)
  if(!spot||!g.travel(leader.lastStop,i,spot))return false
  g.player.invulnerable=1.25
  if(g.match){g.match.localSafeUntil=performance.now()+1250;g.match.onMove?.()}
  return true
}
export class CoDrive{
  finished=[0,0]
  rules={}
  lastHit=-Infinity
  constructor(a,mode,profiles,saved){
    this.mode=mode
    this.road=localModes[mode].name
    this.profiles=profiles
    const b=createGame(mode,a.seed,profiles[1].variant,saved,1,a.course?.direction,a.course?.index)
    this.games=[a,b]
    b.time=a.time
    Object.defineProperties(b,{
      weather:{configurable:true,get:()=>a.weather},
      front:{configurable:true,get:()=>a.front}
    })
    const primary=this.primary=link(a,0,b,2,profiles[1])
    const other=b.match=link(b,2,a,0,profiles[0])
    if(a.city){
      regroup(b,a,1)
      b.events=new CityChallenges(localBook(undefined,undefined,'clear',b.handling==='adrenaline',b.handling==='noobies'),
        profiles[1].nick,saved.cityChallenges!==false,()=>{})
      b.streets.active=a.streets.active
      b.streets.shelterState=a.streets.shelterState
      for(const field of ['parkedUntil','hiddenUntil','bursts'])b.trafficFlow[field]=a.trafficFlow[field]
    }else{
      const p=a.player,q=b.player
      q.s=p.s
      if(Math.abs(p.x)<.1)p.x=-1.9
      q.x=p.x<0?1.9:-1.9
      if(a.duel&&a.time>0)b.joinRide(p,a.time)
      // Leave both middle lanes free for the regular quick-ride pair.
      if(a.openLAN&&p.s<45)q.x=a.openLAN.host?-5.7:5.7
      if(b.judge){b.judge.s=q.s;b.judge.x=q.x}
    }
    this.#connect()
    if(a.city){
      primary.contact=new CityContact((_,hit)=>other.contact.receive(hit,other,b,this.now))
      other.contact=new CityContact(()=>false)
    }
    else other.contact=new RideContact()
    if(a.city||a.course){
      b.localPass=new PassRun(result=>{b.localResult=result})
      b.localPass.bind(b,b.city?passIndexFromPose(b.player.ridge):b.course.index)
    }
    this.sync(performance.now())
  }
  #connect(){
    const [a,b]=this.games
    // Do not put either the other player or render references into a save.
    Object.defineProperties(a,{
      companion:{value:b,configurable:true},
      sideDriver:{value:this.primary,configurable:true},
      localRiders:{value:[this.primary],configurable:true,writable:true}
    })
    b.localRiders=[b.match]
    this.network=null
    this.shared=null
  }
  #ownsRide(){
    const [a,b]=this.games
    return a.companion===b&&a.sideDriver===this.primary
  }
  disconnect(){
    const [a,b]=this.games
    delete b.localRiders
    // A replacement may already own the same live road and network match.
    if(!this.#ownsRide())return
    delete a.companion
    delete a.sideDriver
    // We owned one local camera, not the online passenger on the other
    // machine. Restore the same single-screen roster as a normal introduction.
    const m=a.match,guest=a.secondGuest
    if(guest&&m?.passenger?.peer===guest)a.localRiders=[...(m.drivers??[m]),guest]
    else delete a.localRiders
  }
  sync(now){
    if(!this.#ownsRide())return
    this.now=now
    const [a,b]=this.games,p=a.player,q=b.player
    const side=this.primary,other=b.match
    if(this.network!==a.match||this.shared!==a.secondGuest){
      if(this.network!==a.match&&other.contact)other.contact=a.city?new CityContact(()=>false):new RideContact()
      this.network=a.match
      this.shared=a.secondGuest
      a.localRiders.length=b.localRiders.length=1
      if(a.match){
        side.seat=other.remoteSeat=a.match.seat
        side.remoteSeat=other.seat=a.match.host?2:3
        for(const peer of a.match.drivers??[a.match]){
          if(a.localRiders.length>=3)break
          a.localRiders.push(peer)
          b.localRiders.push(a.city?Object.create(peer):peer)
        }
        if(a.secondGuest&&a.localRiders.length<3){
          a.localRiders.push(a.secondGuest)
          b.localRiders.push(a.city?Object.create(a.secondGuest):a.secondGuest)
        }
      }else{
        side.seat=other.remoteSeat=0
        side.remoteSeat=other.seat=2
      }
    }
    side.gap=other.gap=a.city?sameRoad(p,q)?Math.hypot(wrap(q.x-p.x),wrap(q.z-p.z)):Infinity:Math.abs(q.s-p.s)
    side.lastReceived=other.lastReceived=now
    side.remote=q
    other.remote=p
    side.previous.car=q
    other.previous.car=p
    side.previous.time=other.previous.time=Math.round(a.time*1000)
    side.previous.warp=b.warps
    other.previous.warp=a.warps
    side.safeUntil=other.localSafeUntil
    other.safeUntil=side.localSafeUntil=a.match?.localSafeUntil
    if(a.city){
      // Visibility and name tags are relative to each camera.
      for(let i=1;i<b.localRiders.length;i++){
        const d=b.localRiders[i],c=d.remote
        d.gap=sameRoad(q,c)?Math.hypot(wrap(q.x-c.x),wrap(q.z-c.z)):Infinity
      }
      b.trafficOffset=a.trafficOffset
      if(b.streets.active!==a.streets.active)b.streets.active=a.streets.active
      if(b.streets.shelterState!==a.streets.shelterState)b.streets.shelterState=a.streets.shelterState
    }
  }
  step(state,now){
    if(!this.#ownsRide())return
    const [a,b]=this.games
    b.time=Math.max(0,a.time-stepSeconds)
    if(b.duel)b.updateRear(state.rear)
    else b.lookBack=state.rear
    b.step(stepSeconds,state)
    stepRecovery(b.player,stepSeconds)
    if(b.pass)stepPass(b)
    b.localPass?.tick(b)
    this.sync(now)
    if(a.city){
      if(!a.match)this.primary.contact.step(a,this.primary,now)
      b.match.contact.step(b,b.match,now)
    }else if(a.match)b.match.contact.step(b,b.match,now)
    else if(a.time-this.lastHit>=.09&&now>=(b.match.localSafeUntil||0)){
      const hit=contact(a.player,b.player)
      if(hit){
        applyContact(a,hit.host)
        applyContact(b,hit.guest)
        this.lastHit=a.time
      }
    }
  }
  recover(){
    if(!this.#ownsRide())return false
    const b=this.games[1]
    if(b.city&&!b.player.ridge){
      const spot=b.recoveryPoint()
      if(!spot||!b.travel(b.lastStop,1,spot))return false
    }else if(b.localPass){
      if(!b.localPass.recover(b,resetRoadCar))return false
    }else resetRoadCar(b)
    startRecovery(b.player)
    b.player.invulnerable=1.5
    b.match.localSafeUntil=performance.now()+1500
    return true
  }
  join(i){
    return this.#ownsRide()&&regroup(this.games[i],this.games[1-i],i)
  }
}
