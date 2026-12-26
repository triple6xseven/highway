import {tougeLength,passIndexFromPose} from './mountain-contract.js'
import {approach,crest,ridgeOf} from './city/climbs.js'
import {drivingUp,ridgePoint,ridgeSurfaceAtPose} from './city/ridge-road.js'
import {carAt} from './city/records.js'
import {wrap} from './city/atlas.js'
import {stepSeconds} from './physics/version.js'
import {passSlide} from './pass-slide.js'

// Standalone and connected passes share two timing lines, in either direction.
// Keep the odometer, pace clock and points independent of the endless road
// coordinate. The furthest sample is a watermark, including after reversing.
const L=tougeLength
export const passEnabled=g=>g.city||!!g.course&&!g.match?.tandem&&
  (g.pass?.event==='practice'||g.match?.versus&&g.match.practice)
// Only free mountain runs own Retry. Event timers and street duels keep
// their own rules, including while a driver is passing a portal.
export function onPass(g){
  if(!passEnabled(g))return false
  if(g.city)return !!g.player.ridge&&!g.player.prototype&&!g.arena?.active&&!g.match?.battle?.current
  return !g.match?.mountain||g.match.practice===true
}
export function retryDirection(g,run){
  const gate=ridgeOf(g.player)
  if(!gate)return g.course?.direction??1
  return run?.index===gate.index?run.direction:drivingUp(g.player)?-1:1
}
export const passDivision=g=>g.handling==='adrenaline'?'adrenaline':'standard'
export const passForecast=g=>g.weather?.mode??'clear'

const recoveryRoad={}
export class PassRun{
  constructor(finish,capture){
    this.capture=capture
    this.finish=finish
    this.index=-1
    this.displayUntil=-1
    this.active=false
    this.score=0
    this.elapsed=0
    this.slideState=passSlide.ready
  }
  resetSlide(){
    this.side=this.hold=this.lastSide=this.links=this.until=0
    this.clean=this.wallUntil=0
    this.multiplier=1
  }
  distance(p){
    return this.city?(this.direction===-1?p.climb-approach:crest-p.climb):p.s-this.lap*L
  }
  bind(g,index){
    this.owner=g
    const p=g.player
    this.result=null
    this.warp=g.warps||0
    this.index=index
    this.city=!!g.city
    this.lap=this.city?0:Math.floor(p.s/L)
    this.direction=this.city?(index>=0&&drivingUp(p)?-1:1):g.course?.direction===-1?-1:1
    const s=this.distance(p)
    this.active=!this.city&&s<=.2||this.city&&s<=0&&index>=0
    this.armed=index>=0&&this.active
    this.valid=false
    this.waiting=true
    this.displayUntil=-1
    this.reset(g,s)
  }
  reset(g,s){
    this.previous=s
    this.high=Math.max(0,s)
    this.score=this.points=this.elapsed=0
    this.hits=g.hits
    this.slip=g.player.slip
    this.who=g.player.variant
    this.preset=g.handling
    this.mode=passForecast(g)
    this.revision=g.weather?.revision??0
    this.slideState=passSlide.ready
    this.resetSlide()
  }
  // A road reset can move across lanes, never along the timed road. The
  // warp still cuts pose interpolation and rewind history for all peers.
  recover(g,resetOnRoad){
    const p=g.player,gate=ridgeOf(p)
    if(this.city!==!!g.city||this.index<0||this.city&&gate?.index!==this.index)return false
    const here=this.distance(p)
    const same=(g.warps||0)===this.warp&&Math.abs(here-this.previous)<.025
    if(this.city){
      const up=this.active&&!this.waiting?this.direction===-1:drivingUp(p)
      const first=up?1:-1
      let place
      const side=gate.branch?ridgeSurfaceAtPose(p,recoveryRoad).side:0
      for(const lane of [1.65,-1.65,4.35,-4.35,0]){
        const offset=gate.branch?gate.branch.safeOffset(p.climb,side,first*lane):first*lane
        if(offset===undefined)continue
        const q=ridgePoint(gate,p.climb,offset)
        if((g.localRiders??g.match?.drivers)?.some(peer=>{
          const car=peer.previous?.car
          return car?.ridge===p.ridge&&Math.abs(car.climb-p.climb)<6&&
            Math.hypot(wrap(car.x-q.x),wrap(car.z-q.z))<5.35
        }))continue
        place=q
        break
      }
      if(!place)return false
      if(!up)place.azimuth=Math.atan2(-place.fx,place.fz)
      const {climbing,summit}=g
      if(!g.travel(gate.id,0,place))return false
      g.climbing=climbing
      g.summit=summit
      g.recovery=place
      p.invulnerable=1.5
      if(g.match){
        g.match.lastSend=-Infinity
        g.match.localSafeUntil=performance.now()+1500
      }
    }else resetOnRoad(g)
    if(same&&Math.abs(this.distance(p)-here)<.025&&g.warps===this.warp+1){
      this.warp=g.warps
      this.slip=p.slip
      this.hits=g.hits
      this.resetSlide()
    }
    return true
  }
  tick(g){
    const p=g.player
    const index=this.city?passIndexFromPose(p.ridge):this.index
    const warp=g.warps||0
    if(this.owner!==g||index!==this.index||this.warp!==warp){
      // Paired mountain practice replicates an exact reset tick to both
      // simulations. A recovery cannot move the car along the course.
      if(this.owner===g&&!this.city&&g.recoveredWarp===g.warps&&Math.abs(this.distance(p)-this.previous)<.025){
        this.warp=g.warps
        this.slip=p.slip
        this.hits=g.hits
        this.resetSlide()
      }else{
        // A natural City exit ends the course, not its receipt. Keep the
        // finished row only, never the active index, clock or armed state.
        const carry=this.owner===g&&this.city&&g.city&&index<0&&!p.ridge&&warp===this.warp&&
          this.displayUntil>g.time?this.result:null
        const until=this.displayUntil
        this.bind(g,index)
        if(carry){this.result=carry;this.displayUntil=until}
        if(!this.city&&g.restartWarp!==g.warps)this.armed=false
      }
    }
    if(index<0){
      if(this.result&&this.displayUntil<=g.time){this.result=null;this.displayUntil=-1}
      return
    }
    let s=this.distance(p)
    // A finish is not a new start. Preserve the result through the exit
    // tunnel. Re-arm only on a real turn beyond the line or a crossing
    // back over it, including a tight U-turn on the line itself.
    if(this.city&&this.waiting&&!this.armed&&(s>=L||this.previous>=L)){
      if(drivingUp(p)===(this.direction===-1)){this.previous=s;this.active=false;return}
      const prior=L-this.previous
      this.bind(g,index)
      s=this.distance(p)
      if(prior<=0&&s>0&&s-prior<=2.1){
        this.previous=prior
        this.armed=true
      }
    }
    if(this.city&&s<=0){
      if(!this.waiting||!this.armed){
        this.reset(g,s)
        this.valid=false
      }
      this.active=this.armed=this.waiting=true
      this.previous=s
      return
    }
    if(s<0){this.valid=false;this.armed=false;return}
    if(this.waiting){
      if(this.city&&s>=L){this.active=false;return}
      this.active=true
      if(s<=.001||s<=this.previous+.000001){this.previous=s;return}
      this.valid=g.handling!=='noobies'&&this.armed&&s<2&&this.previous<=.21
      this.started=g.time-stepSeconds*Math.min(1,s/(s-this.previous))
      this.reset(g,this.valid?0:s)
      this.waiting=false
      if(this.valid)this.capture?.start(g,this)
    }
    const ds=s-this.previous
    this.previous=s
    if(!Number.isFinite(s)||Math.abs(ds)>2.1||g.player.variant!==this.who||g.handling!==this.preset||
        this.mode!==passForecast(g)||this.revision!==(g.weather?.revision??0))this.valid=false
    const distance=Math.max(0,Math.min(L,s)-this.high)
    this.high+=distance
    const now=g.time
    this.elapsed=Math.max(0,Math.round((now-this.started)*1000))
    if(this.elapsed>1800000)this.valid=false
    const angle=Math.abs(p.slip),side=Math.sign(p.slip),d=p.dynamics
    const stable=Math.abs(p.slip-this.slip)<.08
    this.slip=p.slip
    const hit=this.hits!==g.hits
    this.hits=g.hits
    const contact=hit||p.railGap<=.01||p.impact>.02
    const reversing=p.reverse||p.reverseSpeed>0||ds<-.02
    const unsettled=!stable||!d||d.recovering||Math.abs(d.yawRate)>3.6
    const bad=contact||p.airborne||reversing||angle>1.12||unsettled
    const advancing=distance>.062&&ds<=2.1
    const speed=p.v>10&&d?.longitudinal>6
    const grip=d?.rearLoad>0&&-side*d.rearSlip>.067
    const wide=angle>=1.04
    const sliding=angle>.145&&angle<1.04
    // A non-zero deadline is set on the first qualifying slide tick. Once
    // cleared, a straight or sustained contact has no chain left to reset.
    if(this.until&&(bad||now>this.until))this.resetSlide()
    if(!bad&&advancing&&speed&&grip&&sliding){
      this.slideState=passSlide.hold
      if(this.side!==side){this.side=side;this.hold=0}
      this.hold+=stepSeconds
      this.until=now+1.24
      if(this.hold>=.13){
        this.slideState=passSlide.clean
        if(this.lastSide&&this.lastSide!==side&&this.high-this.linkAt>=9){
          this.links=Math.min(6,this.links+1)
          this.points+=52+18*this.links
        }
        if(this.lastSide!==side)this.linkAt=this.high
        this.lastSide=side
        const quality=Math.min(angle,.7)*Math.max(.15,1-Math.max(0,angle-.7)*2.65)
        // Credit forward progress only. A light scrape breaks the streak
        // even during impact protection. The HUD uses the same multiplier.
        this.clean+=distance
        this.multiplier=1+.31*this.links+.15*Math.min(6,Math.floor(this.clean/50))
        const wall=p.railGap>.01&&p.railGap<.83
        if(wall)this.wallUntil=now+.25
        this.points+=distance*(2+16*quality)*this.multiplier*(.82+Math.min(.6,p.v/82))*(wall?1.2:1)
        this.score=Math.min(999999,Math.floor(this.points))
      }
    }else{
      this.hold=0
      this.slideState=contact?passSlide.contact:p.airborne?passSlide.air:wide?passSlide.spin:
        reversing?passSlide.progress:p.v<=10?passSlide.speed:!advancing?passSlide.progress:
        angle<=.145?passSlide.angle:passSlide.grip
    }
    if(s<L){
      if(this.valid)this.capture?.tick(g,this)
      return
    }
    this.elapsed=Math.round(1000*(now-this.started-stepSeconds*Math.max(0,Math.min(1,(s-L)/Math.max(ds,.00001)))))
    this.valid=this.valid&&this.elapsed>=14500&&this.elapsed<=1800000
    this.result={index:this.index,direction:this.direction,time:this.elapsed,drift:this.score,valid:this.valid,
      handling:this.preset,car:carAt(this.who),forecast:this.mode}
    this.displayUntil=now+4.5
    this.finish?.(this.result,this.valid?this.capture?.stop(g,this):null)
    this.active=this.armed=false
    this.waiting=true
    if(!this.city){
      this.lap++
      this.active=this.armed=true
      this.valid=false
      this.reset(g,0)
      g.score=g.points=g.bestChain=0
      g.resetChain()
      if(g.judge)Object.assign(g.judge,{sideDistance:0,held:0,sectorDrift:0,clean:0,neutral:false})
    }else this.resetSlide()
  }
}
