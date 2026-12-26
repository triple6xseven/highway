import {withGhostFinish} from './ghost-finish.js'
import {markAttitude} from './recorded-attitude.js'
import {ghostHeader,storePose,stampTape,poseSize,poseLimit} from './world-ghost.js'
import {tougeLength,mountainSampler} from './touge-track.js'
import {passTable} from './pass-standings.js'
import {angle,wrap} from './city/atlas.js'
import {approach,crest,climbByIndex} from './city/climbs.js'
import {sampleRoad,ridgePoint,ridgeSurfaceAtPose} from './city/ridge-road.js'
import {ridgeBank,ridgePitch,clearBankedRidgeSurface} from './city/ridge-surface.js'

const period=50

// A change of warp alone is not evidence that the player used Recover.
// Store exactly one optical marker per accepted event, including when
// the two-minute City window restarted on the same recovery.
function haloFlag(rec,p,consume=true){
  if(!p.recoveryFx||!p.recoveryPulse||p===rec.haloOwner&&p.recoveryPulse===rec.haloId)return 0
  if(consume){rec.haloOwner=p;rec.haloId=p.recoveryPulse}
  return 16
}

// Translate both connected passes and standalone Downhill into the same
// frame. A pass recovery cuts lateral interpolation but keeps the clock.
export class PassRecorder{
  constructor(finishSource){
    this.finishSource=finishSource
    this.road={}
    this.buffer=new Uint8Array(ghostHeader+poseLimit*poseSize)
    this.v=new DataView(this.buffer.buffer)
  }
  start(g,run){
    this.appearance=this.finishSource?.(g.player.variant)
    this.step=period
    this.count=0
    this.warp=g.warps
    this.pendingCut=false
    this.pendingHalo=0
    this.haloId=0
    this.write(g,run,0)
  }
  write(g,run,station){
    const p=g.player,offset=ghostHeader+this.count++*poseSize
    const cut=this.pendingCut||this.warp!==g.warps
    this.pendingCut=false
    this.warp=g.warps
    const halo=this.pendingHalo|haloFlag(this,p)
    this.pendingHalo=0
    if(!run.city){
      const f=storePose(this.v,offset,station,p.x,p.airY,p.yaw,p.airPitch,p,cut,true)|halo
      if(this.axes||f)(this.axes??=new Uint8Array(poseLimit))[this.count-1]=f
      return
    }
    const q=sampleRoad(climbByIndex(run.index),p.climb,this.road)
    const lane=wrap(p.z-q.z)*q.fx-wrap(p.x-q.x)*q.fz
    if(mountainSampler(run.index).banked)ridgeSurfaceAtPose(p,q)
    else clearBankedRidgeSurface(q)
    const heading=Math.atan2(q.fx,-q.fz)+(run.direction===1?Math.PI:0)
    const pitch=q.banked?ridgePitch(q,p.azimuth):Math.atan(-run.direction*q.grade)
    const f=storePose(this.v,offset,station,-run.direction*lane,p.altitude-q.y,angle(p.azimuth-heading),
      p.airPitch-pitch,p,cut,true)|halo
    if(this.axes||f)(this.axes??=new Uint8Array(poseLimit))[this.count-1]=f
  }
  tick(g,run){
    if(run.elapsed+4<this.count*this.step)return
    if(this.count===poseLimit-1){
      // Long runs never allocate another buffer. Retain the timing line
      // and every other knot on the new (still uniform) time grid.
      // A discarded odd knot may be the only indication of recovery.
      // Cut at the next retained knot, including the first future write.
      this.pendingHalo=(this.axes?.[this.count-1]??0)&16
      this.pendingCut=!!(this.buffer[ghostHeader+this.count*poseSize-1]&128)
      for(let i=1;i<this.count/2;i++){
        const from=ghostHeader+2*i*poseSize
        const cut=this.buffer[from-1]&128,to=ghostHeader+i*poseSize
        this.buffer.copyWithin(to,from,from+poseSize)
        this.buffer[to+poseSize-1]|=cut
        if(this.axes)this.axes[i]=this.axes[2*i]|(this.axes[2*i-1]&16)
      }
      this.count/=2
      this.step*=2
    }
    this.write(g,run,run.distance(g.player))
  }
  stop(g,run){
    const n=Math.ceil(run.elapsed/this.step)
    // The last 120 Hz tick can cross both a sample boundary and the line.
    if(this.count<n-1||n>=poseLimit)return null
    if(this.count===n-1)this.write(g,run,tougeLength-(run.elapsed%this.step)*g.player.v*.001)
    if(this.count>n)this.pendingHalo|=(this.axes?.[n]??0)&16
    this.count=n
    this.write(g,run,tougeLength)
    const bytes=markAttitude(this.buffer.slice(0,ghostHeader+this.count*poseSize),this.axes,this.count)
    return withGhostFinish(stampTape(bytes,{
      kind:passTable(run.direction,run.city),index:run.index,variant:run.who,duration:run.elapsed,
      step:this.step,points:run.score,weather:run.mode,handling:run.preset
    }),this.appearance)
  }
}

// Only the most recent two minutes in a Global city. Speed traps and
// jumps get a short approach, timed courses start at their first gate.
const capacity=120000/period+2
export class StreetRecorder{
  constructor(finishSource){
    this.finishSource=finishSource
    this.ring=new Uint8Array(capacity*poseSize)
    this.v=new DataView(this.ring.buffer)
    this.count=0
  }
  tick(g){
    const p=g.player,now=g.time*1000
    if(!this.count||this.warp!==g.warps||now<this.last||now-this.last>65||
      this.variant!==p.variant||this.handling!==g.handling||this.revision!==g.weather?.revision){
      this.count=0
      this.warp=g.warps
      this.appearance=this.finishSource?.(p.variant)
      this.variant=p.variant
      this.handling=g.handling
      this.revision=g.weather?.revision
      this.origin=now
    }
    if(now+.01<this.origin+this.count*period)return
    const slot=this.count++%capacity
    const f=storePose(this.v,slot*poseSize,p.x,p.z,p.altitude,p.azimuth,p.airPitch,p,false,true)|haloFlag(this,p)
    if(this.axes||f)(this.axes??=new Uint8Array(capacity))[slot]=f
    this.last=now
  }
  finish(g,kind,value){
    const p=g.player
    if(!this.count||g.warps!==this.warp||p.ridge||p.prototype||this.variant!==p.variant||g.arena?.active)return
    const timed=kind==='pulse'||kind==='slalom'||kind==='daily'
    const duration=timed?value:Math.min(kind==='flow'?30000:kind==='drift'?18000:9500,
      Math.round(g.time*1000-this.origin))
    const n=Math.ceil(duration/period)
    if(duration<500||n>this.count||n>capacity-1)return
    const tape=new Uint8Array(ghostHeader+(n+1)*poseSize)
    // Align the head to the first gate, within half a sample.
    const delta=Math.round((g.time*1000-this.origin-duration)/period)
    const firstSample=Math.min(this.count-n,Math.max(0,delta)),from=firstSample%capacity
    const first=Math.min(n,capacity-from)
    tape.set(this.ring.subarray(from*poseSize,(from+first)*poseSize),ghostHeader)
    if(first<n)tape.set(this.ring.subarray(0,(n-first)*poseSize),ghostHeader+first*poseSize)
    const end=storePose(new DataView(tape.buffer),ghostHeader+poseSize*n,p.x,p.z,p.altitude,p.azimuth,p.airPitch,p,false,true)|haloFlag(this,p,false)
    // The actual final pose replaces the regular knot at that instant.
    // Keep an event already consumed by tick() rather than losing it.
    const omitted=firstSample+n===this.count-1?(this.axes?.[(this.count-1)%capacity]??0)&16:0
    markAttitude(tape,this.axes,n+1,from,end|omitted)
    return withGhostFinish(stampTape(tape,{kind,variant:p.variant,duration,step:period,points:value,
      weather:g.weather?.mode??'clear',handling:g.handling}),this.appearance)
  }
}

// Decode into a private render pose. Nothing writes into the live vehicle.
export function cityPose(tape,ms,out,station,reach){
  if(!tape.sample(ms,out,station,reach))return
  if(tape.mountain){
    const d=tape.direction
    ridgePoint(climbByIndex(tape.index),d===1?crest-out.a:approach+out.a,-d*out.b,out)
    out.azimuth=angle(out.azimuth+(d===1?Math.PI:0)+out.yaw)
    out.airPitch+=out.banked?ridgePitch(out,out.azimuth):Math.atan(-d*out.grade)
    if(out.banked){
      out.bank=ridgeBank(out,out.azimuth)
      // HWG already stores roll + bank. The renderer now carries the bank
      // on the whole chassis; keep the remainder on the suspension only.
      out.roll=(out.roll||0)-out.bank
    }
    out.altitude+=out.height
    out.airY=Math.max(0,out.height)
  }else{
    clearBankedRidgeSurface(out)
    out.x=out.a;out.z=out.b;out.altitude=out.height;out.azimuth=out.yaw
    out.ridge=0
  }
  return out
}
