import { predictLift } from './arcade-track.js'
import {protectedSelf,protectedDriver} from './online-pause.js'

// Road coordinates are metres. n points from the host to the guest.
// The four face normals cover corner strikes as well as rear-end hits.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const width=.94, length=2.14
export function contact(a,b,lead=0){
  const ds=b.s+b.v*lead-a.s
  if(Math.abs(ds)>4.8)return null
  const dx=b.x+b.vx*lead-a.x
  if(Math.abs(dx)>4.8||Math.abs(a.airY-predictLift(b,lead))>1.18)return null
  const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw)
  const cb=Math.cos(b.yaw),sb=Math.sin(b.yaw)
  let depth=Infinity,nx=0,ns=0
  for(let i=0;i<4;i++){
    const c=i<2?ca:cb,s=i<2?sa:sb
    const x=i%2?s:c,z=i%2?c:-s
    const span=width*(Math.abs(x*ca-z*sa)+Math.abs(x*cb-z*sb))
      +length*(Math.abs(x*sa+z*ca)+Math.abs(x*sb+z*cb))
    const offset=dx*x+ds*z
    const overlap=span-Math.abs(offset)
    if(overlap<=0)return null
    if(overlap<depth){
      depth=overlap
      const dir=offset>=0?1:-1
      nx=x*dir
      ns=z*dir
    }
  }
  const closing=(a.vx-b.vx)*nx+(a.v-b.v)*ns
  if(closing<=.22)return null
  // Equal mass cars with a small restitution. Cap the push so a parked
  // driver can hold the brake. The striking car absorbs the excess energy.
  const push=.59*closing
  const lateral=clamp(nx*(push+Math.min(3,depth*8)),-10,10)
  const forward=ns*push
  const separation=nx*Math.min(.58,.11+depth*.55)
  return {
    host:{dv:Math.min(12,-forward),dvx:-lateral,dx:-separation},
    guest:{dv:Math.min(12,forward),dvx:lateral,dx:separation}
  }
}

function apply(race,hit){
  const p=race.player
  const v=p.v, vx=p.vx
  // Use the ordinary chain break, sound, spark and recovery path.
  race.impact(Math.sign(hit.dvx),'rival')
  p.v=clamp(v+hit.dv,0,84)
  p.vx=clamp(vx+hit.dvx,-12,12)
  const edge=15.04-2.11*Math.abs(Math.sin(p.yaw))
  p.x=clamp(p.x+hit.dx,-edge,edge)
  p.rollRate+=hit.dvx*.061
  p.pitchRate=clamp(hit.dv*.043,-.79,.52)
}

// Only the host resolves contact. Both ends apply one velocity change per
// sequence number, never a network position correction or an elimination.
export class RideContact {
  count=0
  separated=true
  pending=null
  last=-Infinity

  receive(packet){
    const {seq,time,dv,dvx,dx}=packet
    if(!Number.isSafeInteger(seq)||seq<=this.count||this.pending||
      !Number.isFinite(time)||!Number.isFinite(dv)||!Number.isFinite(dvx)||!Number.isFinite(dx)||
      dv< -55||dv>12||Math.abs(dvx)>10||Math.abs(dx)>.58)return
    this.pending={seq,time,dv,dvx,dx}
  }

  step(race,match,now){
    const p=race.player
    if(protectedSelf(match,now)){this.pending=null;return}
    if(!match.host){
      const packet=this.pending
      if(!packet)return
      this.pending=null
      if(Math.abs(packet.time-race.time*1000)>450||race.time-this.last<1)return
      this.count=packet.seq
      apply(race,packet)
      this.last=race.time
      return
    }
    const other=match.previous
    if(!other||protectedDriver(match,now)||now-match.lastReceived>230)return
    const b=other.car
    const lag=race.time-other.time*.001
    if(Math.abs(lag)>.33)return
    const lead=clamp(lag,0,.115)
    if(!this.separated){
      if(Math.abs(p.s-b.s-b.v*lead)>5||Math.abs(p.x-b.x-b.vx*lead)>2.65)this.separated=true
      return
    }
    if(p.invulnerable>0||b.invulnerable>0||race.time-this.last<1.48)return
    const hit=contact(p,b,lead)
    if(!hit)return
    if(!match.send({type:'bump',id:match.id,seq:this.count+1,time:Math.round(race.time*1000),...hit.guest}))return
    this.count++
    this.separated=false
    this.last=race.time
    apply(race,hit.host)
  }
}

// Resolve every pair once in a 3–4 driver free ride. The sequence for each
// guest is independent, so two simultaneous hits cannot overwrite one another.
export class CrewContact {
  count=0
  sequence=[0,0,0,0]
  last=[-Infinity,-Infinity,-Infinity,-Infinity]
  constructor(sendTo){this.sendTo=sendTo}
  step(race,match,now){
    const time=race.time
    const drivers=match.drivers
    for(let i=-1;i<drivers.length-1;i++){
      const left=drivers[i]
      if(left?protectedDriver(left,now):protectedSelf(match,now))continue
      const a=i<0?race.player:left.previous?.car
      const sa=i<0?0:left.remoteSeat
      if(!a||a.invulnerable||time-this.last[sa]<1.48)continue
      if(left&&(now-left.lastReceived>230||Math.abs(time-left.previous.time*.001)>.33))continue
      for(let j=i+1;j<drivers.length;j++){
        const right=drivers[j],b=right.previous?.car,sb=right.remoteSeat
        if(!b||protectedDriver(right,now)||b.invulnerable||time-this.last[sb]<1.48||now-right.lastReceived>230)continue
        const lag=time-right.previous.time*.001
        if(Math.abs(lag)>.33)continue
        const dt=left?clamp(time-left.previous.time*.001,0,.115):0
        if(Math.abs(a.s+a.v*dt-b.s-b.v*clamp(lag,0,.115))>5)continue
        const pose=dt?{...a,s:a.s+a.v*dt,x:a.x+a.vx*dt,airY:predictLift(a,dt)}:a
        const hit=contact(pose,b,clamp(lag,0,.115))
        if(!hit)continue
        const send=(seat,impulse)=>this.sendTo(seat,{type:'bump',id:match.id,
          time:Math.round(time*1000),seq:++this.sequence[seat],...impulse})
        if(!send(sb,hit.guest))continue
        if(sa)send(sa,hit.host)
        else {apply(race,hit.host);this.count++}
        this.last[sa]=this.last[sb]=time
        break
      }
    }
  }
}
