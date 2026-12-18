import {CityContact} from './contact.js'
import {Excursion} from './excursion.js'
import {alignWeather} from '../conditions.js'
import {cityVersion,angle,wrap,clamp,half,elevation,distance} from './atlas.js'
import {floorAt} from './drive.js'
import {insideSolid} from './blocks.js'

export const cityProtocol='cg'+cityVersion+'-a13'
const bounded=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max
const flags=['brake','nitro','impact','afterglow']
const poseKeys=['x','z','altitude','azimuth','mx','mz','slip','steer','pitch','roll','airPitch','airY','strut','airV',...flags]
const unit=()=>Object.fromEntries(poseKeys.map(name=>[name,0]))
// Millimetres and milliradians. Keep quantization symmetrical so
// forwarding a pose never needs another conversion or copies extra keys.
function readPose(words){
  if(!Array.isArray(words)||words.length!==poseKeys.length+1||words[0]!==0&&words[0]!==1)return null
  const data={adrenaline:words[0]===1}
  for(let i=0;i<poseKeys.length;i++){
    const n=words[i+1]
    if(!Number.isSafeInteger(n))return null
    data[poseKeys[i]]=n/1000
  }
  if(!bounded(data.airV,-110,110)||!bounded(data.x,-half,half)||!bounded(data.z,-half,half)||
     !bounded(data.altitude,-15,205)||!bounded(data.azimuth,-3.15,3.15)||
     !bounded(data.mx,-145,145)||!bounded(data.mz,-145,145)||!bounded(data.airY,0,140)||!bounded(data.strut,-.14,.09)||
     !bounded(data.slip,-3.15,3.15)||!bounded(data.steer,-1,1)||
     !bounded(data.pitch,-.8,.8)||!bounded(data.roll,-.8,.8)||!bounded(data.airPitch,-1,1)||
     !flags.every(k=>bounded(data[k],0,1)))return null
  return data
}
function snapshot(p,parked=false){
  const out=[p.adrenaline===true?1:0]
  for(const key of poseKeys){
    const val=parked&&(key==='mx'||key==='mz'||key==='airV'||key==='nitro'||key==='afterglow')?0:p[key]??0
    out.push(Math.round(val*1000))
  }
  return out
}
export function introduction(id,race){
  return {type:'live',id,version:cityProtocol,car:snapshot(race.player),time:race.time+(race.trafficOffset||0),spot:race.lastStop,street:race.streets?.snapshot(race.time)}
}
export const cityAdmission=(m,id)=>m.id===id&&m.version===cityProtocol&&bounded(m.time,0,1e7)&&!!readPose(m.car)

function driver(who,seat){
  const remote={...unit(),s:0,v:0,alive:true}
  return {friend:who,remoteSeat:seat,remote,previous:null,lastReceived:-1e8,remoteDistance:0,gap:Infinity}
}

// Put newcomers near the host on a drivable surface. Never use a remote
// altitude as an instruction to place the local player in mid-air.
export function rendezvous(leader,others=[]){
  const {x,z,azimuth,altitude}=leader
  if(!bounded(x,-half,half)||!bounded(z,-half,half)||!bounded(azimuth,-3.15,3.15)||!bounded(altitude,-15,205))return
  const sn=Math.sin(azimuth),cs=Math.cos(azimuth),contact={}
  for(const back of [6,12,17,25,32,40])for(const offset of [0,4,-4,8,-8,12,-12]){
    const a=wrap(x-back*sn+offset*cs),b=wrap(z+back*cs+offset*sn)
    floorAt(a,b,altitude,contact)
    if(contact.ramp||insideSolid(a,contact.y+.68,b,2.4)||Math.abs(contact.y-elevation(a,b))>26||
      others.some(p=>distance(p.x,p.z,a,b)<5))continue
    return {x:a,z:b,altitude:contact.y,azimuth}
  }
}

export class CityMatch {
  trip=new Excursion(this)
  protocol=cityProtocol
  city=true
  paused=false
  finished=false
  lastSend=-1e8
  seq=0
  constructor(id,rules,host,friend,goAt,peer,members,open=false,latency=()=>0){
    this.latency=latency
    this.contact=new CityContact((seat,packet)=>peer.multi?peer.sendTo(seat,packet):peer.send(packet))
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
    if(distance(p.x,p.z,pose.x,pose.z)<4.6&&Math.abs(p.altitude-pose.altitude)<1.2&&p.v<.1&&!p.airborne){
      const dest=rendezvous(pose)
      if(dest)race.travel(race.lastStop,this.seat,dest)
    }
  }
  pair(race,m){
    const pose=readPose(m.car)
    const dest=rendezvous(pose)
    if(dest)race.travel(race.lastStop,this.seat,dest)
    race.time=m.time
    race.streets?.join(m.street,m.time)
    Object.assign(this.remote,pose)
  }
  receiveCity(m,from,race){
    if(m.type==='passRequest'||m.type==='passLeg'||m.type==='passPose')return this.trip.receive(m,from)
    if(this.trip.direction||m.id!==this.id||m.version!==cityProtocol)return
    const seat=this.host?from:m.via??0
    const link=this.drivers.find(d=>d.remoteSeat===seat)
    if(!link)return
    const now=performance.now()
    if(m.type==='cityHit')return this.contact.receive(m,this,race,now)
    if(m.type==='cityEvent'){
      if(link.away)return
      race.events?.receive?.(link,m,now,this)
      return
    }
    if(m.type!=='cityPose'||!Number.isSafeInteger(m.seq)||m.seq<=0||m.seq<=(link.previous?.seq??0)||
       !Number.isSafeInteger(m.warp)||!bounded(m.warp,0,1e8))return
    const car=readPose(m.car)
    if(!car)return
    const packet={type:'cityPose',version:cityProtocol,id:this.id,car,seq:m.seq,warp:m.warp}
    if(!link.away&&m.street)packet.street=race.streets?.receive(m.street,car,race.time,link)
    if(!this.host&&seat===0&&bounded(m.clock,0,1e10))packet.clock=m.clock
    const o=link.remote
    if(!link.previous||link.previous.warp!==m.warp||distance(o.x,o.z,car.x,car.z)>48)Object.assign(o,car)
    link.lead=clamp(this.latency(seat)*.0005,0,.085)
    link.previous=packet
    link.lastReceived=now
    if(this.host&&this.extras.length)this.send({...packet,car:m.car,via:seat},seat)
  }
  update(race,dt,now){
    if(this.paused)return
    if(this.trip.direction)return this.trip.update(race,dt,now)
    const p=race.player
    // Parked cars stay visible without flooding the room. Movement, a
    // launch or a warp always restores the fast cadence immediately.
    if(!this.rest||Math.hypot(p.mx,p.mz)>.08||p.airY>.01||p.impact>.02||this.lastWarp!==race.warps)this.rest=now
    this.lastWarp=race.warps
    if(now-this.lastSend>=(this.localAway||now-this.rest>1350?240:48)&&this.send({type:'cityPose',version:cityProtocol,id:this.id,
      street:this.localAway?undefined:race.streets?.outgoing(race.time),
      seq:++this.seq,clock:this.host?Math.round((race.time+(race.trafficOffset||0))*1000):undefined,warp:race.warps,car:snapshot(p,this.localAway)}))this.lastSend=now
    if(!this.host&&this.previous?.clock!=null)alignWeather(race,this.previous.clock*.001,(now-this.lastReceived)*.001,dt)
    if(!this.host&&this.previous?.clock!=null){
      const age=Math.min(.28,Math.max(0,(now-this.lastReceived)*.001)+(this.lead||0))
      const error=this.previous.clock*.001+age-race.time-race.trafficOffset
      if(Math.abs(error)<1)race.trafficOffset+=clamp(error*.55,-.25,.25)*dt
    }
    const mix=1-Math.exp(-Math.min(.1,dt)*21)
    for(const entry of this.drivers){
      if(!entry.previous)continue
      const o=entry.remote,b=entry.previous.car,age=.001*(now-entry.lastReceived)
      const t=clamp(age+(entry.lead||0),0,.145)
      // Integrate between corrections instead of chasing a moving target
      // from rest. Stop extrapolating if a tab or route is suspended.
      const advance=age<.13?Math.min(dt,.065):0
      for(const key of poseKeys){
        if(key==='x'||key==='z'){
          const u=key==='x'?b.mx:b.mz
          const predicted=o[key]+advance*(key==='x'?o.mx:o.mz)
          o[key]=wrap(predicted+mix*wrap(b[key]+t*u-predicted))
        }else if(key==='azimuth'||key==='slip')o[key]=angle(o[key]+mix*angle(b[key]-o[key]))
        else o[key]+=mix*(b[key]-o[key])
      }
      o.adrenaline=b.adrenaline
      o.v=Math.hypot(o.mx,o.mz)
      o.yaw=o.azimuth
      o.s+=o.v*dt
      entry.remoteDistance=o.s
      entry.gap=distance(o.x,o.z,p.x,p.z)
    }
  }
}
