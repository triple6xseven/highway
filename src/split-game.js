import {startRecovery,stepRecovery} from './recovery-pulse.js'
import {City} from './city/drive.js'
import {CityContact} from './city/contact.js'
import {wrap} from './city/grid.js'
import {sameRoad} from './city/climbs.js'
import {rendezvous} from './city/session.js'
import {Arcade} from './arcade.js'
import {Drift} from './drift.js'
import {passes,selectPass,tougeLength} from './touge-track.js'
import {startPass,stepPass} from './touge-run.js'
import {ridgeOf} from './city/climbs.js'
import {PassRun,onPass,retryDirection} from './pass-run.js'
import {handlingFor} from './drive-profile.js'
import {chooseDrive} from './physics/session.js'
import {TickClock,stepSeconds} from './physics/version.js'
import {contact,applyContact,resetRoadCar,resetPassCar} from './ride-contact.js'
import {setWeather} from './conditions.js'

export const localModes={
  city:{name:'Chertogi Goroda',hint:'Free roam · Meet up from pause',id:-5},
  highway:{name:'Highway',hint:'Sprint · First to 1,600 m',id:-2,distance:1600},
  downhill:{name:'Downhill',hint:'Summit to valley · 2,400 m',id:-4,distance:tougeLength},
  drift:{name:'Drift',hint:'Best score in 90 seconds',id:-3,seconds:90}
}

export function createGame(mode,seed,variant,saved,i,direction=1,index){
  const preset=handlingFor(saved,localModes[mode].id),tuning=saved.tuning?.[variant],analog=saved.analog
  let g
  if(mode==='city'){
    g=new City(seed,variant,preset,tuning,analog)
    g.travel('glass',i)
  }else{
    g=mode==='highway'?new Arcade(seed,variant,{seat:i,traffic:true,plaza:true}):new Drift(seed,variant)
    if(mode==='downhill'){
      startPass(g,'practice',direction,{preset,tuning,analog,index})
      g.pass.started=true
    }else chooseDrive(g,preset,tuning,analog)
    g.player.x=i?1.9:-1.9
  }
  setWeather(g,saved.weather)
  return g
}

// A retry belongs to one seat. The road, opponent and any head-to-head
// finish clock keep advancing, while that driver's time and drift run reset.
export function restartLocalPass(g,lane,now){
  const run=g.localPass
  if(!run||!onPass(g))return false
  if(g.city){
    if(!g.startRidge(ridgeOf(g.player),retryDirection(g,run)))return false
  }else{
    resetPassCar(g,true,lane)
    g.player.invulnerable=1.5
    g.match.localSafeUntil=now+1500
  }
  g.localResult=null
  run.tick(g)
  return true
}

// Local views share the same live poses, clock and physical obstacles. There
// is no remote interpolation, network transport, matchmaking or score post.
export class SplitGame{
  clock=new TickClock()
  ticks=0
  finished=[0,0]
  endAt=Infinity
  done=false
  roadHitAfter=0
  constructor(mode,index,profiles,saved,seed){
    this.mode=mode
    this.rules=localModes[mode]
    this.seed=seed
    this.profiles=profiles
    if(mode==='downhill')selectPass(index)
    this.road=mode==='downhill'?passes[index][0]:this.rules.name
    this.games=profiles.map(({variant},seat)=>createGame(mode,seed,variant,saved,seat))
    const [a,b]=this.games
    if(mode==='city'){
      b.streets.active=a.streets.active
      for(const field of ['parkedUntil','hiddenUntil','bursts'])b.trafficFlow[field]=a.trafficFlow[field]
    }
    for(let i=0;i<2;i++){
      const g=this.games[i],other=this.games[1-i]
      const peer=g.match={seat:i,remoteSeat:1-i,host:!i,city:g.city,arcade:!!g.duel,local:true,
        rules:{length:this.rules.distance||0,traffic:true,physics:g.handling||'classic'},
        gap:0,lastReceived:0,extras:[],friend:profiles[1-i],remote:other.player,
        previous:{car:other.player,warp:other.warps||0}}
      peer.drivers=[peer]
      if(g.city){
        peer.contact=new CityContact((seat,packet)=>{
          const dst=this.games[seat]
          dst.match.contact.receive(packet,dst.match,dst,this.now)
        })
      }
      if(g.city||g.course){
        g.localPass=new PassRun(result=>{g.localResult=result})
        g.localPass.bind(g,g.city?-1:index)
      }
    }
    if(this.rules.seconds)this.endAt=120*this.rules.seconds
    this.sync(performance.now())
  }
  sync(now){
    this.now=now
    const [a,b]=this.games,p=a.player,q=b.player
    const gap=a.city?sameRoad(p,q)?Math.hypot(wrap(q.x-p.x),wrap(q.z-p.z)):Infinity:Math.abs(q.s-p.s)
    a.match.gap=b.match.gap=gap
    a.match.lastReceived=b.match.lastReceived=now
    a.match.previous.warp=b.warps
    b.match.previous.warp=a.warps
    a.match.safeUntil=b.match.localSafeUntil
    b.match.safeUntil=a.match.localSafeUntil
  }
  recover(i){
    const g=this.games[i]
    if(this.finished[i])return
    if(g.city&&!g.player.ridge){
      const spot=g.recoveryPoint()
      if(!spot||!g.travel(g.lastStop,i,spot))return
    }else if(g.localPass){
      if(!g.localPass.recover(g,resetRoadCar))return
    }else resetRoadCar(g)
    startRecovery(g.player)
    g.player.invulnerable=1.5
    g.match.localSafeUntil=this.now+1500
  }
  join(i){
    if(this.mode!=='city')return false
    const g=this.games[i],leader=this.games[1-i],spot=rendezvous(leader.player,[],leader.trafficFlow.clock)
    if(!spot||!g.travel(leader.lastStop,i,spot))return false
    g.player.invulnerable=1.25
    g.match.localSafeUntil=this.now+1250
    return true
  }
  advance(dt,states,now){
    const count=this.clock.add(dt)
    if(count<0)return false
    const [a,b]=this.games
    for(let n=0;n<count&&!this.done;n++){
      ++this.ticks
      const t=now-(count-n-1)*1000*stepSeconds
      for(let i=0;i<2;i++){
        const g=this.games[i]
        if(this.finished[i])continue
        const before=g.player.s
        g.lookBack=states[i].rear
        g.step(stepSeconds,states[i])
        stepRecovery(g.player,stepSeconds)
        if(g.pass)stepPass(g)
        g.localPass?.tick(g)
        const finish=this.rules.distance
        if(finish&&g.player.s>=finish){
          // Interpolate the actual line crossing. A same-tick finish is
          // resolved by distance, never by seat or array iteration order.
          const f=(finish-before)/Math.max(.000001,g.player.s-before)
          this.finished[i]=Math.round((this.ticks-1+f)*1000*stepSeconds)
          this.endAt=Math.min(this.endAt,this.ticks+15*120)
          this.games[1-i].match.away=true
        }
      }
      this.sync(t)
      if(a.city){
        a.match.contact.step(a,a.match,t)
        b.match.contact.step(b,b.match,t)
      }else if(!this.finished[0]&&!this.finished[1]&&this.ticks>=this.roadHitAfter&&
        !(a.match.localSafeUntil>t||b.match.localSafeUntil>t)){
        const hit=contact(a.player,b.player)
        if(hit){
          applyContact(a,hit.host)
          applyContact(b,hit.guest)
          this.roadHitAfter=this.ticks+9
        }
      }
      this.done=this.ticks>=this.endAt||!!(this.finished[0]&&this.finished[1])
    }
    return true
  }
  get winner(){
    if(!this.done)return null
    const [a,b]=this.games
    const diff=this.rules.seconds?a.score-b.score:(this.finished[1]||Infinity)-(this.finished[0]||Infinity)
    return diff===0?-1:diff>0?0:1
  }
}
