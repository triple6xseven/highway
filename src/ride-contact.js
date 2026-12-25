import {repositionGrace} from './visual-grace.js'
import {hasEndRules} from './physics/version.js'
import {createJudge} from './physics/drift-score.js'
import {resetContact} from './physics/vehicle.js'
import {overlap,resolve} from './physics/body-contact.js'
import {profiles} from './physics/profiles.js'
import { predictLift } from './arcade-track.js'
import {protectedSelf,protectedDriver} from './online-pause.js'

// Road coordinates are metres. n points from the host to the guest.
// The four face normals cover corner strikes as well as rear-end hits.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const hit={}
// Contact and the Arcade pilot must agree on when an old or parked seat
// stops occupying a lane. A fresh packet only refreshes its own driver.
export const unavailableRoadDriver=(driver,now)=>protectedDriver(driver,now)||now-driver.lastReceived>230

export function contact(a,b,lead=0){
  const ds=b.s+b.v*lead-a.s
  if(Math.abs(ds)>4.69)return null
  const dx=b.x+b.vx*lead-a.x
  if(Math.abs(a.airY-predictLift(b,lead))>1.18||!overlap(dx,ds,a.yaw,b.yaw,hit)||
     !resolve(hit,a.vx-b.vx,a.v-b.v,profiles[a.variant]?.mass||1450,profiles[b.variant]?.mass||1450))return null
  // The receiving car can only gain 12 m/s. Absorb the rest in the
  // striking car, instead of letting it overtake through the bumper.
  const dv=hit.s
  const transfer=Math.min(dv*hit.b,12,dv+12)
  const lateral=hit.x+hit.nx*Math.min(2.4,hit.depth*7)
  const shift=hit.nx*Math.min(.58,.018+hit.depth*.55)
  return {
    host:{dv:clamp(transfer-dv,-140,12),dvx:clamp(-lateral*hit.a,-14,14),dx:-shift,yaw:hit.yaw*hit.a},
    guest:{dv:clamp(transfer,-140,12),dvx:clamp(lateral*hit.b,-14,14),dx:shift,yaw:hit.yaw*hit.b}
  }
}

export function applyContact(race,hit){
  const p=race.player,v=p.v,vx=p.vx
  const speed=Math.hypot(hit.dv,hit.dvx)
  // Repeated rubbing still affects velocity. Only a distinct impact
  // interrupts a chain, plays a sound and loads the suspension.
  if(speed>1.45){
    if(race.impact)race.impact(Math.sign(hit.dvx),'rival')
    else if(!(race.cooldown>0)&&!(p.impact>.18)){
      p.impactSpeed=speed
      p.impact=Math.min(1,.26+speed*.04)
      if(race.resetChain){
        race.resetChain()
        race.impactPeak=p.impact
        race.cooldown=.32
      }
    }
  }
  p.v=clamp(v+hit.dv,0,Math.max(84,v))
  p.vx=clamp(vx+hit.dvx,-Math.max(12,Math.abs(vx)),Math.max(12,Math.abs(vx)))
  const w=race.course?.halfWidth??(race.impact?15.98:8.4)
  const edge=w-.94-2.11*Math.abs(Math.sin(p.yaw))
  if(race.course?.divided){
    const {min,max}=race.course.corridorBounds(p.s,p.x)
    const extent=.94+2.11*Math.abs(Math.sin(p.yaw))
    p.x=clamp(p.x+hit.dx,min+extent,max-extent)
  }else p.x=clamp(p.x+hit.dx,-edge,edge)
  if(p.dynamics)p.dynamics.yawRate=clamp(p.dynamics.yawRate+(hit.yaw||0),-4,4)
  p.rollRate=clamp((p.rollRate||0)+hit.dvx*.061,-1.2,1.2)
  p.pitchRate=clamp((p.pitchRate||0)+hit.dv*.043,-.79,.52)
}

export function resetRoadCar(g,lane){
  const p=g.player
  p.yaw=p.heading=p.slip=p.steer=p.vx=p.pitch=p.roll=p.pitchRate=p.rollRate=0
  if('tumbleRoll' in p)p.tumbleRoll=0
  if('tumblePitch' in p)p.tumblePitch=0
  p.slipRate=p.wheel=p.impact=p.nitro=0
  p.v=!g.handling&&'bestChain' in g?12:0
  p.reverseSpeed=p.reverseHold=0
  p.reverse=false
  p.gear=1
  p.rpm=925
  // Reposition a stationary car, not a loaded clutch. The input controller
  // is untouched; a still-held pedal is sampled normally on the next tick.
  if(hasEndRules(g.surface?.version))p.boost=p.brake=p.handbrake=p.shift=0
  if(g.course?.divided&&lane===undefined){
    const {min,max}=g.course.corridorBounds(p.s,p.x)
    p.x=max-min<g.course.halfWidth*2?(min+max)*.5:Math.sign(p.x||1)*1.55
  }else p.x=lane??Math.sign(p.x||1)*(g.updateRamps?1.9:1.55)
  g.settleRecoveryDeck?.()
  // A road recovery moves across the bank, so end any old flight above
  // another lane and let the normal renderer sample the new tyre contact.
  if(g.course?.banked){
    p.airY=p.airPitch=p.airV=0
    p.airborne=false
    p.bank=g.course.bank(p.s)
  }
  repositionGrace(p,1.5)
  g.warps=(g.warps||0)+1
  if(p.dynamics)for(const key in p.dynamics)p.dynamics[key]=0
  g.resetChain?.()
  if(g.updateRamps){g.combo=g.comboTime=g.collectedInSet=0;g.multiplier=1}
}

// A fresh pass resets the local car and score, never the room's clock,
// weather or other drivers. Recover keeps the longitudinal position.
export function resetPassCar(g,restart,lane=0){
  resetRoadCar(g)
  const p=g.player
  if(!restart){
    g.recoveredWarp=g.warps
    return
  }
  g.restartWarp=g.warps
  Object.assign(p,{s:0,x:lane,v:0,boost:0,brake:0,handbrake:0,shift:0,rpm:900,empty:false,tank:1,
    airY:0,airPitch:0,airV:0,airborne:false,flight:0,impactSpeed:0,hitTime:0,landAt:-12})
  if(p.dynamics)resetContact(p.dynamics)
  if(g.course.banked)p.bank=g.course.bank(0)
  if(g.judge)Object.assign(g.judge,createJudge(p))
  g.curvature=g.course.curvature(0)
  g.score=g.bestChain=g.points=g.cooldown=g.impactPeak=g.switches=0
  g.drifting=false
  if(g.pass){
    g.pass.started=!!(g.match||g.openLAN)
    g.pass.ticks=0
  }
}

// Only the host resolves contact. Both ends apply one velocity change per
// sequence number, never a network position correction or an elimination.
export class RideContact {
  count=0
  pending=null
  last=-Infinity

  receive(packet){
    const {seq,time,dv,dvx,dx,yaw=0}=packet
    if(!Number.isSafeInteger(seq)||seq<=this.count||this.pending||
      !Number.isFinite(time)||!Number.isFinite(dv)||!Number.isFinite(dvx)||!Number.isFinite(dx)||
      !Number.isFinite(yaw)||Math.abs(yaw)>2.35||dv< -140||dv>12||Math.abs(dvx)>14||Math.abs(dx)>.58)return
    this.pending={seq,time,dv,dvx,dx,yaw}
  }

  step(race,match,now){
    const p=race.player
    if(protectedSelf(match,now)){this.pending=null;return}
    if(!match.host){
      const packet=this.pending
      if(!packet)return
      this.pending=null
      if(Math.abs(packet.time-race.time*1000)>450)return
      this.count=packet.seq
      // An old-lane hit can arrive after this guest caught up or recovered.
      // Retire it without moving the car through the Arcade contact shield.
      if(match.arcade&&p.invulnerable>1.48)return
      applyContact(race,packet)
      this.last=race.time
      return
    }
    const other=match.previous
    if(!other||unavailableRoadDriver(match,now))return
    const b=other.car
    const lag=race.time-other.time*.001
    if(Math.abs(lag)>.33)return
    const lead=clamp(lag,0,.115)
    if(other.done||other.alive===false||match.mine?.done||p.invulnerable>1.48||b.invulnerable>1.48||
       race.time-this.last<.085)return
    b.variant=match.friend?.variant
    const hit=contact(p,b,lead)
    if(!hit)return
    if(!match.send({type:'bump',id:match.id,seq:this.count+1,time:Math.round(race.time*1000),...hit.guest}))return
    this.count++
    this.last=race.time
    applyContact(race,hit.host)
  }
}

// Resolve every pair once in a 3â€“4 driver free ride. The sequence for each
// guest is independent, so two simultaneous hits cannot overwrite one another.
export class CrewContact {
  count=0
  sequence=[0,0,0,0]
  last=[-Infinity,-Infinity,-Infinity,-Infinity]
  constructor(sendTo){this.sendTo=sendTo}
  step(race,match,now){
    const time=race.time
    const drivers=race.localRiders??match.drivers
    for(let i=-1;i<drivers.length-1;i++){
      const left=drivers[i]
      if(left?unavailableRoadDriver(left,now):protectedSelf(match,now))continue
      const a=i<0?race.player:left.previous?.car
      const sa=i<0?0:left.remoteSeat
      if(!a||a.invulnerable>1.48||time-this.last[sa]<.085)continue
      if(left&&Math.abs(time-left.previous.time*.001)>.33)continue
      for(let j=i+1;j<drivers.length;j++){
        const right=drivers[j],b=right.previous?.car,sb=right.remoteSeat
        if(!b||unavailableRoadDriver(right,now)||b.invulnerable>1.48||time-this.last[sb]<.085)continue
        const lag=time-right.previous.time*.001
        if(Math.abs(lag)>.33)continue
        const dt=left?clamp(time-left.previous.time*.001,0,.115):0
        if(Math.abs(a.s+a.v*dt-b.s-b.v*clamp(lag,0,.115))>5)continue
        const pose=dt?{...a,s:a.s+a.v*dt,x:a.x+a.vx*dt,airY:predictLift(a,dt)}:a
        if(left)pose.variant=left.friend?.variant
        b.variant=right.friend?.variant
        const hit=contact(pose,b,clamp(lag,0,.115))
        if(!hit)continue
        const send=(seat,impulse)=>this.sendTo(seat,{type:'bump',id:match.id,
          time:Math.round(time*1000),seq:++this.sequence[seat],...impulse})
        if(!send(sb,hit.guest))continue
        if(sa)send(sa,hit.host)
        else {applyContact(race,hit.host);this.count++}
        this.last[sa]=this.last[sb]=time
        break
      }
    }
  }
}
