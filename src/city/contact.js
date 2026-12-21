import {sameRoad} from './climbs.js'
import {clamp,wrap} from './atlas.js'
import {insideSolid} from './blocks.js'
import {profiles} from '../physics/profiles.js'
import {overlap,resolve} from '../physics/body-contact.js'
import {protectedSelf,protectedDriver} from '../online-pause.js'

const bounded=(n,cap)=>Number.isFinite(n)&&Math.abs(n)<=cap
const masses=[0,267,1250,890]
const mass=link=>masses[link.previous.car.prototype]||profiles[link.friend?.variant]?.mass||1450
function push(p,dx,dz,shelters){
  const x=wrap(p.x+dx),z=wrap(p.z+dz)
  if(p.ridge||!insideSolid(x,p.altitude+.67,z,.94,false,shelters)){p.x=x;p.z=z}
}

function apply(game,fx,fz,yaw,speed){
  const p=game.player,a=p.azimuth
  p.mx+=fx
  p.mz+=fz
  const v=Math.hypot(p.mx,p.mz)
  if(v>136){p.mx*=136/v;p.mz*=136/v}
  p.v=Math.min(136,v)
  p.vx=p.mx*Math.cos(a)+p.mz*Math.sin(a)
  p.dynamics.yawRate=clamp(p.dynamics.yawRate+yaw,-4,4)
  const side=fx*Math.cos(a)+fz*Math.sin(a)
  p.rollRate=clamp(p.rollRate+side*.047,-1.34,1.34)
  p.pitchRate=clamp(p.pitchRate+.036*(fx*Math.sin(a)-fz*Math.cos(a)),-1,1)
  if(speed>2.6&&p.invulnerable<=0){
    p.impactSpeed=speed
    p.hitArm=Math.sign(yaw)
    p.hitSide=-Math.sign(side)
    p.impact=clamp(speed/17,.22,1)
    p.invulnerable=.29
    p.hits++
    game.hits++
    game.bump=p.s
    game.trafficFlow.combo=0
    game.line.reset(p)
  }
}

// A seat samples its own contacts every physics tick. Only the room
// owner applies impulses to pairs, including two guests. The clients can
// separate overlapping shapes locally but cannot report arbitrary hits.
export class CityContact{
  count=0
  seq=0
  ack=0
  next=new Float64Array(16)
  bodies=Array.from({length:4},()=>({}))
  manifold={}
  constructor(sendTo){this.sendTo=sendTo}
  receive(m,match,game,now){
    if(match.host||!game.city||!Number.isSafeInteger(m.seq)||m.seq<=this.ack||
      m.warp!==game.warps||!bounded(m.fx,155)||!bounded(m.fz,155)||!bounded(m.yaw,2.4)||
      !bounded(m.speed,285)||m.speed<0||Math.hypot(m.fx,m.fz)>m.speed*1.25+.01)return
    this.ack=m.seq
    if(protectedSelf(match,now))return
    apply(game,m.fx,m.fz,m.yaw,m.speed)
    if(m.speed>2.6)this.count++
  }
  impulse(game,match,d,ratio,sign){
    const h=this.manifold
    const fx=clamp(sign*h.x*ratio,-155,155),fz=clamp(-sign*h.s*ratio,-155,155)
    const yaw=h.yaw*ratio
    if(!d){
      apply(game,fx,fz,yaw,h.speed)
      if(h.speed>2.6)this.count++
      return
    }
    const packet={type:'cityHit',version:match.protocol,id:match.id,seq:++this.seq,
      warp:d.previous.warp,fx,fz,yaw,speed:h.speed}
    this.sendTo(d.remoteSeat,packet)
  }
  step(game,match,now){
    if(!game.city||match.paused||match.finished)return
    const h=this.manifold,list=this.bodies
    let n=0
    if(!protectedSelf(match,now)){
      const a=list[n++],p=game.player
      a.road=p
      a.link=null
      a.seat=match.seat
      a.mass=masses[p.prototype]||game.setup.mass
      a.x=p.x;a.z=p.z;a.y=p.altitude;a.mx=p.mx;a.mz=p.mz;a.yaw=p.azimuth
    }
    for(const d of game.localRiders??match.drivers){
      if(!d.previous||protectedDriver(d,now)||now-d.lastReceived>245)continue
      const p=d.previous.car,b=list[n++]
      const dt=clamp((now-d.lastReceived)*.001+(d.lead||0),0,.145)
      b.road=p
      b.link=d
      b.seat=d.remoteSeat
      b.mass=mass(d)
      b.x=wrap(p.x+p.mx*dt)
      b.z=wrap(p.z+p.mz*dt)
      b.y=p.altitude+(p.airY>.05?p.airV*dt:0)
      b.mx=p.mx;b.mz=p.mz;b.yaw=p.azimuth
    }
    for(let i=0;i<n-1;i++){
      const a=list[i]
      if(a.link&&!match.host)break
      for(let j=i+1;j<n;j++){
        const b=list[j]
        if(!sameRoad(a.road,b.road)||Math.abs(a.y-b.y)>1.21||!overlap(wrap(b.x-a.x),wrap(a.z-b.z),a.yaw,b.yaw,h))continue
        if(!a.link&&h.depth>.012){
          const correction=Math.min(.29,(h.depth-.012)*.38)
          push(game.player,-correction*h.nx,correction*h.ns,game.streets?.shelters)
        }
        if(!match.host||!resolve(h,a.mx-b.mx,b.mz-a.mz,a.mass,b.mass))continue
        const pair=a.seat*4+b.seat
        // Do not repeatedly pay out the same energy while an old pose
        // is in flight. Resting contact above is never rate limited.
        if(now<this.next[pair])continue
        this.next[pair]=now+clamp(54+2000*Math.max(a.link?.lead||0,b.link?.lead||0),72,220)
        this.impulse(game,match,b.link,h.b,1)
        this.impulse(game,match,a.link,h.a,-1)
      }
    }
  }
}
