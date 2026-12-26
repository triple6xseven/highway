import {putRecovery,takeRecovery,sampleRecovery} from '../recovery-pulse.js'
import {encodeTread,readTread} from './tyre-cue.js'
import {localFront,acceptFront,validLayers,validFront} from './climate.js'
import {routeFromPose} from '../mountain-contract.js'
import {rideValid} from './test-rides.js'
import {StreetDuel} from './sprint.js'
import {CityContact} from './contact.js'
import {validLocation,stopOnRoad,sampleRoad,ridgeSurfaceAtPose,roadFloor} from './ridge-road.js'
import {eclipseRidgePoseTolerance} from './eclipse-ridge-topology.js'
import {ridgeBank} from './ridge-surface.js'
import {mountainSampler} from '../touge-track.js'
import {ridgeOf,sameRoad,mapPoint,sideAt,crest,end} from './climbs.js'
import {alignWeather} from '../conditions.js'
import {cityVersion,angle,wrap,clamp,half,elevation,distance} from './atlas.js'
import {floorAt} from './drive.js'
import {insideSolid} from './blocks.js'
import {rampBlocksStop} from './ramp-walls.js'
import {visitTraffic} from './traffic.js'
import {parked} from './parked.js'

// A room must agree on the playable City geometry and contact rules as
// well as the pose fields. Bump this separately from City scores, local
// saves and replay IDs when walls, drivable surfaces or contact change.
const cityWorldRevision=41 // Native divided Cathedral after Bassline and banked Orbital.
export const cityProtocol='cg'+cityVersion+'-a'+cityWorldRevision
const bounded=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max
const flags=['brake','nitro','impact','afterglow']
const poseKeys=['x','z','altitude','azimuth','mx','mz','slip','steer','pitch','roll','airPitch','airY','strut','airV',...flags]
const bankContact={},branchAnchor={},branchContact={},branchBounds={},branchPrior={}
const unit=()=>Object.fromEntries(poseKeys.map(name=>[name,0]))
// Millimetres and milliradians. Keep quantization symmetrical so
// forwarding a pose never needs another conversion or copies extra keys.
export function readPose(words){
  const size=poseKeys.length+1
  if(!Array.isArray(words)||!Number.isInteger(words[0])||words[0]<0||words[0]>7)return null
  const rolling=!!(words[0]&2),pitching=!!(words[0]&4),length=words.length-Number(rolling)-Number(pitching)
  if(length!==size&&length!==size+2&&length!==size+3)return null
  const testRide=length===size+3
  const word=rolling?words[length]:0,pitchWord=pitching?words[length+Number(rolling)]:0
  if((rolling||pitching)&&testRide||!Number.isInteger(word)||Math.abs(word)>3142||
      !Number.isInteger(pitchWord)||Math.abs(pitchWord)>3142)return null
  const data={adrenaline:!!(words[0]&1),ridge:0,climb:0,prototype:0,bank:0,
    tumbleRoll:clamp(word/1000,-Math.PI,Math.PI),tumblePitch:clamp(pitchWord/1000,-Math.PI,Math.PI)}
  if(testRide){
    if(words[size]!==0||!rideValid(words[size+1])||!Number.isInteger(words[size+2])||Math.abs(words[size+2])>3142)return null
    data.prototype=words[size+1]
    data.bank=words[size+2]/1000
  }
  for(let i=0;i<poseKeys.length;i++){
    const n=words[i+1]
    if(!Number.isSafeInteger(n))return null
    data[poseKeys[i]]=n/1000
  }
  if(!bounded(data.airV,-110,110)||!bounded(data.x,-half,half)||!bounded(data.z,-half,half)||
     !bounded(data.altitude,-15,205)||!bounded(data.azimuth,-3.15,3.15)||
     !bounded(data.mx,-145,145)||!bounded(data.mz,-145,145)||!bounded(data.airY,0,140)||!bounded(data.strut,-.14,.09)||
     !bounded(data.slip,-3.15,3.15)||!bounded(data.steer,-1,1)||
     !bounded(data.pitch,-.8,.8)||Math.abs(data.roll)>(testRide?1.06:.8)||!bounded(data.airPitch,-1,1)||
     !flags.every(k=>bounded(data[k],0,1)))return null
  if(!testRide&&length>size){
    const ridge=words[size],mm=words[size+1],route=routeFromPose(ridge)
    if(!route||!Number.isSafeInteger(mm))return null
    data.ridge=ridge
    data.climb=mm/1000
    if(!validLocation(data,eclipseRidgePoseTolerance))return null
    // Grounded bank orientation is derived from the agreed route and pose,
    // not a new untrusted angle on the wire. Airborne peers retain the
    // limited City attitude codec; do not claim exact independent roll.
    if(mountainSampler(route.index).banked){
      const contact=ridgeSurfaceAtPose(data,bankContact)
      if(contact?.banked){data.banked=true;data.bank=ridgeBank(contact,data.azimuth)}
    }
  }
  return data
}
export function snapshot(p,parked=false){
  const tumble=!p.prototype&&Number.isFinite(p.tumbleRoll)?Math.round(clamp(p.tumbleRoll,-Math.PI,Math.PI)*1000):0
  const pitch=!p.prototype&&Number.isFinite(p.tumblePitch)?Math.round(clamp(p.tumblePitch,-Math.PI,Math.PI)*1000):0
  const out=[(p.adrenaline===true?1:0)|(tumble?2:0)|(pitch?4:0)]
  for(const key of poseKeys){
    const val=parked&&(key==='mx'||key==='mz'||key==='airV'||key==='nitro'||key==='afterglow')?0:p[key]??0
    out.push(Math.round(val*1000))
  }
  if(p.ridge)out.push(p.ridge,Math.round(p.climb*1000))
  else if(p.prototype)out.push(0,p.prototype,Math.round(p.bank*1000))
  if(tumble)out.push(tumble)
  if(pitch)out.push(pitch)
  return out
}
export function introduction(id,race){
  return {type:'live',id,version:cityProtocol,car:snapshot(race.player),front:race.front,time:race.time+(race.trafficOffset||0),spot:race.lastStop,street:race.streets?.snapshot(race.time)}
}
export const cityAdmission=(m,id)=>m.id===id&&m.version===cityProtocol&&bounded(m.time,0,1e7)&&(m.front===undefined||validFront(m.front,m.time))&&!!readPose(m.car)

export function driver(who,seat){
  const remote={...unit(),tumbleRoll:0,tumblePitch:0,s:0,v:0,alive:true}
  return {friend:who,remoteSeat:seat,remote,previous:null,lastReceived:-1e8,remoteDistance:0,gap:Infinity}
}

// Put newcomers near the host on a drivable surface. Never use a remote
// altitude as an instruction to place the local player in mid-air.
export function rendezvous(leader,others=[],clock=0){
  if(!leader)return
  const {x,z,azimuth,altitude}=leader
  if(!bounded(x,-half,half)||!bounded(z,-half,half)||!bounded(azimuth,-3.15,3.15)||!bounded(altitude,-15,205))return
  if(leader.ridge)return stopOnRoad(leader,others)
  const sn=Math.sin(azimuth),cs=Math.cos(azimuth),contact={}
  for(const back of [6,12,17,25,32,40])for(const offset of [0,4,-4,8,-8,12,-12]){
    const a=wrap(x-back*sn+offset*cs),b=wrap(z+back*cs+offset*sn)
    floorAt(a,b,altitude,contact)
    // The tyre sampler can see the street through an unmountable ramp.
    // Never reserve a slot that travel() would redirect away from the party.
    if(contact.ramp||rampBlocksStop(a,b,contact.y)||insideSolid(a,contact.y+.68,b,2.4)||Math.abs(contact.y-elevation(a,b))>26||
      others.some(p=>distance(p.x,p.z,a,b)<5))continue
    if(parked.some(p=>Math.abs(p.y-contact.y)<2&&distance(p.x,p.z,a,b)<5))continue
    let blocked=false
    visitTraffic({x:a,z:b},clock,18,(car,z,dz,speed)=>{
      if(Math.abs(wrap(car.x-a))>car.width+2.25||Math.abs(contact.y-elevation(car.x,z))>3.5)return
      if(Math.abs(dz)<car.length+2.8||Math.abs(dz+speed*.4)<car.length+2.8)blocked=true
    })
    if(!blocked)return {x:a,z:b,altitude:contact.y,azimuth}
  }
}

export function moveCityDriver(entry,p,dt,now,mix=1-Math.exp(-Math.min(.1,dt)*21)){
  sampleRecovery(entry,now)
  const o=entry.remote,b=entry.previous.car,age=.001*(now-entry.lastReceived)
  const t=clamp(age+(entry.motionLead??entry.lead??0),0,.145)
  // Integrate between corrections instead of chasing a moving target
  // from rest. Stop extrapolating if a tab or route is suspended.
  const advance=age<.13?Math.min(dt,.065):0
  // The wire codec is table-driven. Interpolation runs for every remote seat
  // on every fixed tick: keep numeric field access monomorphic here instead
  // of dispatching on field names. Advance with the PRE-correction velocity.
  const x=o.x+advance*o.mx,z=o.z+advance*o.mz
  o.x=wrap(x+mix*wrap(b.x+t*b.mx-x))
  o.z=wrap(z+mix*wrap(b.z+t*b.mz-z))
  o.azimuth=angle(o.azimuth+mix*angle(b.azimuth-o.azimuth))
  o.slip=angle(o.slip+mix*angle(b.slip-o.slip))
  o.altitude+=mix*(b.altitude-o.altitude)
  o.mx+=mix*(b.mx-o.mx);o.mz+=mix*(b.mz-o.mz)
  o.steer+=mix*(b.steer-o.steer);o.pitch+=mix*(b.pitch-o.pitch);o.roll+=mix*(b.roll-o.roll)
  o.airPitch+=mix*(b.airPitch-o.airPitch);o.airY+=mix*(b.airY-o.airY)
  o.strut+=mix*(b.strut-o.strut);o.airV+=mix*(b.airV-o.airV)
  o.brake+=mix*(b.brake-o.brake);o.nitro+=mix*(b.nitro-o.nitro)
  o.impact+=mix*(b.impact-o.impact);o.afterglow+=mix*(b.afterglow-o.afterglow)
  if(o.tumbleRoll||b.tumbleRoll)o.tumbleRoll=angle((o.tumbleRoll||0)+mix*angle((b.tumbleRoll||0)-(o.tumbleRoll||0)))
  if(o.tumblePitch||b.tumblePitch)o.tumblePitch=angle((o.tumblePitch||0)+mix*angle((b.tumblePitch||0)-(o.tumblePitch||0)))
  o.prototype=b.prototype
  if(b.prototype){
    o.bank=angle(o.bank+mix*angle(b.bank-o.bank))
    if(b.prototype>1)o.altitude+=mix*clamp(t*b.airV,-4,4)
  }else if(b.banked)o.bank=angle((o.bank||0)+mix*angle(b.bank-(o.bank||0)))
  else o.bank=0
  o.adrenaline=b.adrenaline
  o.ridge=b.ridge
  o.climb=b.climb
  const gate=o.ridge&&ridgeOf(o)
  if(gate?.branch){
    const received=ridgeSurfaceAtPose(b,branchAnchor),projected=roadFloor(o,branchContact)
    const lane=gate.branch.motionBounds(b.climb,received.side,o.climb,branchBounds)
    if(lane){
      // A render-only extrapolation is not an authoritative car pose.
      // Follow the most recent validated corridor; don't draw through a void.
      const target=clamp(projected.side,lane.min,lane.max),delta=(target-projected.side)/(projected.fx**2+projected.fz**2)
      o.x=wrap(o.x-projected.fz*delta);o.z=wrap(o.z+projected.fx*delta)
    }
  }
  o.v=Math.hypot(o.mx,o.mz)
  o.yaw=o.azimuth
  o.s+=o.v*dt
  entry.remoteDistance=o.s
  if(sameRoad(o,p))entry.gap=distance(o.x,o.z,p.x,p.z)
  else{
    const a=mapPoint(o),b=mapPoint(p)
    entry.gap=distance(a.x,a.z,b.x,b.z)+(p.climb||0)+(o.climb||0)
  }
}

export class CityMatch {
  protocol=cityProtocol
  city=true
  paused=false
  finished=false
  lastSend=-1e8
  seq=0
  constructor(id,rules,host,friend,goAt,peer,members,open=false,latency=()=>0,horn,motionLatency){
    this.latency=latency
    this.motionLatency=motionLatency
    this.direct=(seat,packet)=>peer.multi?peer.sendTo(seat,packet):peer.send(packet)
    this.contact=new CityContact(this.direct)
    this.battle=new StreetDuel(this,horn)
    this.id=id
    this.rules=rules
    this.host=host
    this.goAt=goAt
    this.openLAN=open
    this.seat=host?0:peer.seat||1
    Object.assign(this,driver(friend,host?peer.primary||1:0))
    this.extras=[]
    if(!open)for(const {seat,who} of members.values()){
      if(seat!==this.seat&&seat!==this.remoteSeat)this.extras.push(driver(who,seat))
    }
    this.drivers=[this,...this.extras]
    this.send=(packet,except)=>host&&peer.multi?peer.broadcast(packet,except):peer.send(packet)
  }
  attachRolling(race,m){
    const pose=readPose(m.car),p=race.player
    if(!pose)return
    Object.assign(this.remote,pose)
    // Two first launches can occupy exactly the same saved start. Move
    // only a stationary newcomer. Never pull a moving driver off a route.
    if(sameRoad(p,pose)&&distance(p.x,p.z,pose.x,pose.z)<4.6&&Math.abs(p.altitude-pose.altitude)<1.2&&p.v<.1&&!p.airborne){
      const dest=rendezvous(pose,[],m.time)
      if(dest)race.travel(race.lastStop,this.seat,dest)
    }
  }
  pair(race,m){
    const pose=readPose(m.car)
    const dest=rendezvous(pose,[],m.time)
    if(dest)race.travel(race.lastStop,this.seat,dest)
    race.time=m.time
    if(m.front)acceptFront(race,m.front,true)
    race.streets?.join(m.street,m.time)
    Object.assign(this.remote,pose)
  }
  // Guests may request a safe move for their own seat. A host in an
  // admitted party can also gather the crew. A public match requires
  // mutual friendship for a move initiated by the other seat.
  get mayGather(){return this.host&&(!this.openLAN||!!this.trusted?.())}
  meet(race,target,bring=false){
    if(!race?.city||this.finished||this.localAway)return false
    const now=performance.now()
    if(now<(this.nextMeet||0)||bring&&!this.mayGather)return false
    this.nextMeet=now+800
    if(!this.host)this.askedUntil=now+3500
    if(!this.host)return this.send({type:'cityMeet',id:this.id,version:cityProtocol,target,warp:race.warps})
    const occupied=[race.player]
    for(const d of this.drivers)if(d.previous)occupied.push(d.previous.car)
    if(!bring)return this.place(race,this.seat,target,occupied,now)
    let moved=false
    for(const d of this.drivers)if(target===-1||target===d.remoteSeat){
      if(this.place(race,d.remoteSeat,this.seat,occupied,now,true))moved=true
    }
    return moved
  }
  place(race,who,target,occupied,now,summon=false){
    const find=seat=>this.drivers.find(d=>d.remoteSeat===seat&&d.previous&&now-d.lastReceived<1550)
    const driver=who===0?null:find(who)
    if(race.arena?.inSeat(who)||!this.host||who===target||who!==0&&(!driver||driver.away))return false
    const leader=target===0?race.player:find(target)?.previous.car
    if(!leader||!Number.isInteger(target))return false
    const dest=rendezvous(leader,occupied,race.time+(race.trafficOffset||0))
    if(!dest)return false
    occupied.push(dest)
    if(!driver)return this.arrive(race,dest)
    return this.direct(who,{type:'cityMove',id:this.id,version:cityProtocol,warp:driver.previous.warp,
      seq:this.moveSeq=(this.moveSeq||0)+1,dest,summon})
  }
  arrive(race,dest){
    if(race.arena?.active||!dest||!bounded(dest.x,-half,half)||!bounded(dest.z,-half,half)||
      !bounded(dest.altitude,-15,205)||!bounded(dest.azimuth,-3.15,3.15))return false
    if(dest.ridge){
      if(!validLocation(dest)||dest.climb<8||dest.climb>end-5)return false
      const q=sampleRoad(ridgeOf(dest),dest.climb,{})
      const side=wrap(dest.z-q.z)*q.fx-wrap(dest.x-q.x)*q.fz
      const gate=ridgeOf(dest)
      if(Math.abs(dest.altitude-q.y)>.4||(gate.branch?!gate.branch.contains(dest.climb,side,2.4):Math.abs(side)>sideAt(dest.climb,gate)-2.4))return false
    }else{
      const floor=floorAt(dest.x,dest.z,dest.altitude,{})
      if(floor.ramp||Math.abs(floor.y-dest.altitude)>.35||rampBlocksStop(dest.x,dest.z,floor.y)||insideSolid(dest.x,floor.y+.68,dest.z,2.4))return false
    }
    race.daily?.fail(race.time,'Regrouped')
    race.travel(race.lastStop,this.seat,dest)
    this.lastSend=-Infinity
    this.onMove?.()
    return true
  }
  setSky(race,target){
    if(this.finished||this.localAway||!validLayers(target))return false
    const now=performance.now()
    if(now<(this.nextSky??0))return false
    this.nextSky=now+580
    if(!this.host)return this.send({type:'skyRequest',id:this.id,version:cityProtocol,
      target,base:race.front?.rev??0})
    if(!localFront(race,target))return false
    this.publishSky(race,now)
    return true
  }
  publishSky(race,now){
    this.send({type:'citySky',id:this.id,version:cityProtocol,front:race.front})
    this.repeatSky=now+4500
  }
  receiveCity(m,from,race){
    if(!m||m.id!==this.id||m.version!==cityProtocol)return
    const seat=this.host?from:m.via??0
    const link=this.drivers.find(d=>d.remoteSeat===seat)
    if(!link)return
    const now=performance.now()
    if(m.type==='skyRequest'&&this.host&&race.city&&!link.away&&validLayers(m.target)&&
       Number.isSafeInteger(m.base)&&m.base===(race.front?.rev??0)&&now>=(link.nextSkyRequest??0)){
      link.nextSkyRequest=now+800
      if(localFront(race,m.target))this.publishSky(race,now)
      return
    }
    if(m.type==='citySky'&&!this.host&&seat===0)return acceptFront(race,m.front)
    if(m.type==='cityMeet'&&this.host&&race.city&&link.previous&&!link.away&&
      m.warp===link.previous.warp&&now>=(link.nextRequest||0)){
      link.nextRequest=now+800
      const occupied=[race.player]
      for(const d of this.drivers)if(d.previous)occupied.push(d.previous.car)
      return this.place(race,seat,m.target,occupied,now)
    }
    if(m.type==='cityMove'&&!this.host&&seat===0&&race.city&&!this.localAway&&
       Number.isSafeInteger(m.seq)&&m.seq>(this.lastMove||0)&&m.warp===race.warps&&
       (m.summon===true?(!this.openLAN||this.trusted?.()):now<(this.askedUntil||0))){
      this.lastMove=m.seq
      this.askedUntil=0
      return this.arrive(race,m.dest)
    }
    if(m.type==='cityLight')return race.arena?.receive(race,m,link,now)
    if(m.type==='cityDuel')return this.battle.receive(race,m,link,now)
    if(m.type==='cityHit')return this.contact.receive(m,this,race,now)
    if(m.type==='cityEvent'){
      if(link.away||m.sky!==race.front?.rev)return
      race.events?.receive?.(link,m,now,this)
      return
    }
    if(m.type!=='cityPose'||!Number.isSafeInteger(m.seq)||m.seq<=0||m.seq<=(link.previous?.seq??0)||
       !Number.isSafeInteger(m.warp)||!bounded(m.warp,0,1e8))return
    const car=readPose(m.car)
    if(!car)return
    const gate=car.ridge&&ridgeOf(car),prior=link.previous?.car
    if(gate?.branch&&prior?.ridge===car.ridge&&link.previous.warp===m.warp){
      const from=ridgeSurfaceAtPose(prior,branchPrior),to=ridgeSurfaceAtPose(car,branchAnchor)
      const old=gate.branch.bounds(prior.climb,from.side,branchBounds)
      const next=gate.branch.bounds(car.climb,to.side,branchContact)
      // Both endpoints in one divided span must belong to the same lane.
      // A real shared plaza or an explicit recovery warp permits a change.
      if(old.splitId>=0&&old.splitId===next.splitId&&old.lane!==next.lane)return
    }
    const packet={type:'cityPose',version:cityProtocol,id:this.id,car,seq:m.seq,warp:m.warp}
    if(!link.away)takeRecovery(link,m.halo,now,packet)
    const tread=!link.away&&readTread(m.tread,car)
    if(tread)packet.tread=tread
    if(!link.away&&!car.ridge&&m.street)packet.street=race.streets?.receive(m.street,car,race.time,link)
    if(!this.host&&seat===0&&bounded(m.clock,0,1e10))packet.clock=m.clock
    const o=link.remote
    if(link.previous&&link.previous.warp!==m.warp&&o.ridge&&car.ridge===o.ridge&&((o.climb>=crest&&car.climb<55)||(o.climb<26&&car.climb>=crest-4)))
      link.safeUntil=Math.max(now+680,link.safeUntil||0)
    if(!link.previous||o.prototype!==car.prototype||o.ridge!==car.ridge||link.previous.warp!==m.warp||distance(o.x,o.z,car.x,car.z)>48)Object.assign(o,car)
    // Keep host traffic clocks, contacts and competitive timing on their
    // original RTT. Only the displayed remote car uses the motion estimate.
    link.lead=clamp(this.latency(seat,now)*.0005,0,.085)
    if(this.motionLatency)link.motionLead=clamp(this.motionLatency(seat,now)*.0005,0,.085)
    link.previous=packet
    link.lastReceived=now
    // A relay from another seat is its driver's pose, never an update (or
    // absence announcement) for the primary remote browser's passenger.
    if(link===this)this.passenger?.receive(m.mate,now,m.seq)
    if(this.host&&this.extras.length)this.send({...packet,car:m.car,via:seat},seat)
  }
  sendPose(race,p,now,interval){
    if(now-this.lastSend<interval)return
    const street=this.localAway||p.ridge?undefined:race.streets?.outgoing(race.time)
    const parked=!!(this.localAway||race.inspecting&&p.prototype>1)
    // Pace ordinary companion movement just like the primary driver's.
    // Do not build either snapshot until it's due. A flat-road introduction
    // (also its periodic repair) or a street event still retries immediately.
    const replaceable=!street&&(p.ridge||!this.passenger||this.passenger.needsIntroduction?.(race,now)===false)
    if(replaceable){
      const b=this.passenger&&!p.ridge&&race.companion
      const mateWarp=b?b.warps||0:undefined,mateSafe=b?now<b.match.localSafeUntil:undefined
      if(this.poseAttemptRidge===p.ridge&&this.poseAttemptWarp===race.warps&&
         this.poseAttemptRide===p.prototype&&this.poseAttemptParked===parked&&
         this.poseAttemptMateWarp===mateWarp&&this.poseAttemptMateSafe===mateSafe&&
         this.poseAttemptInterval===interval&&now-this.poseAttemptAt<interval)return
      this.poseAttemptRidge=p.ridge
      this.poseAttemptWarp=race.warps
      this.poseAttemptRide=p.prototype
      this.poseAttemptParked=parked
      this.poseAttemptMateWarp=mateWarp
      this.poseAttemptMateSafe=mateSafe
      this.poseAttemptInterval=interval
      this.poseAttemptAt=now
    }else this.poseAttemptAt=-Infinity
    const mate=this.passenger?.packet(race,now)
    const packet={type:'cityPose',version:cityProtocol,id:this.id,mate,street,
      seq:++this.seq,clock:this.host?Math.round((race.time+(race.trafficOffset||0))*1000):undefined,
      warp:race.warps,car:snapshot(p,parked)}
    if(!parked)putRecovery(packet,p)
    const tread=encodeTread(p,parked)
    if(tread)packet.tread=tread
    if(this.send(packet)){
      this.lastSend=now
      if(mate?.who)this.passenger?.accepted?.(mate.seq)
    }
  }
  update(race,dt,now){
    if(this.paused)return
    const p=race.player
    this.battle.tick(race,now)
    if(race.arena?.phase)race.arena.update(race,now)
    // Also repair a dropped change on an unordered link. No messages for
    // empty rooms, the default forecast or unconnected drivers.
    if(this.host&&race.front&&now>=(this.repeatSky||0))this.publishSky(race,now)
    // Parked cars stay visible without flooding the room. Movement, a
    // launch or a warp always restores the fast cadence immediately.
    this.passenger?.update(race,dt,now)
    if(this.passenger?.moving||!this.rest||Math.hypot(p.mx,p.mz)>.08||p.airY>.01||p.impact>.02||this.lastWarp!==race.warps)this.rest=now
    this.lastWarp=race.warps
    const poseInterval=this.localAway||now-this.rest>1350?240:48
    this.sendPose(race,p,now,poseInterval)
    if(!this.host&&this.previous?.clock!=null)alignWeather(race,this.previous.clock*.001,(now-this.lastReceived)*.001,dt)
    if(!this.host&&this.previous?.clock!=null){
      const age=Math.min(.28,Math.max(0,(now-this.lastReceived)*.001)+(this.lead||0))
      const error=this.previous.clock*.001+age-race.time-race.trafficOffset
      if(Math.abs(error)<1)race.trafficOffset+=clamp(error*.55,-.25,.25)*dt
    }
    const mix=1-Math.exp(-Math.min(.1,dt)*21)
    for(const entry of this.drivers){
      if(!entry.previous)continue
      moveCityDriver(entry,p,dt,now,mix)
    }
  }
}
