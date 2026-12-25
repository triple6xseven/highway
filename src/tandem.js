import {startRecovery,stepRecovery} from './recovery-pulse.js'
import {contact,applyContact,resetPassCar} from './ride-contact.js'
import { Drift } from './drift.js'
import { setupPass } from './touge-run.js'
import { tougeVersion } from './touge-track.js'
import { ruleset,stepSeconds as dt } from './physics/version.js'

export const descentVersion='d5-'+tougeVersion+'-'+ruleset
export const tandemProtocol='t3-'+tougeVersion+'-'+ruleset
export const tandemBuffer=360
const batch=60
const runLimit=6*60*120
const clamp=(x,low,high)=>Math.min(high,Math.max(low,x))
const unit=x=>Number.isFinite(x)?clamp(x,0,1):0

// 30 meaningful bits. The local car consumes the decoded command too.
export function packDrive(input) {
  const turn=Number.isFinite(input.steer)?clamp(input.steer,-1,1):0
  return (127+Math.round(turn*127)) | Math.round(unit(input.throttle)*127)<<8 |
    Math.round(unit(input.brake)*127)<<15 | Math.round(unit(input.handbrake)*127)<<22 |
    Number(!!input.nitro)<<29
}
export function unpackDrive(bits,out) {
  out.steer=((bits&255)-127)/127
  out.throttle=((bits>>>8)&127)/127
  out.brake=((bits>>>15)&127)/127
  out.handbrake=((bits>>>22)&127)/127
  out.nitro=(bits&0x20000000)!==0
  return out
}
// A reserved 31st-bit command brakes and disables formation credit on
// precisely the same tick for both seats. Two further neutral ticks are
// reserved for lane recovery and restart in non-competitive pass practice.
const awayBrake=0x4000007f|(127<<15)
const valid=bits=>bits===awayBrake||Number.isInteger(bits)&&bits>=0&&bits<0x40000000&&(bits&255)!==255

const returnToLane=0x4000007f,returnToStart=0x4000017f
function passStep(g,input,cmd,lane){
  if(input===returnToLane||input===returnToStart){
    resetPassCar(g,input===returnToStart,lane?-1.8:1.8)
    input=127
  }
  g.step(dt,unpackDrive(input,cmd))
}

export function carSample(race,out) {
  const p=race.player
  out.s=p.s
  out.x=p.x
  out.v=p.v
  out.vx=p.vx
  out.slip=p.slip
  out.heading=p.heading
  out.drifting=race.drifting && race.judge.held>0
  out.impact=race.cooldown>0 || p.dynamics.recovering || race.judge.lockout>0
  out.transition=race.judge.transitionAt
  return out
}

export class Formation {
  points=0
  score=0
  chain=0
  peak=0
  duration=0
  streak=0
  transitions=0
  grace=0
  transitionAt=-1
  gap=8
  quality=0
  reason='Launch together'
  constructor(practice){this.practice=practice}

  // Both samples belong to the same physics tick. Remote interpolation and
  // wall-clock delay have no role in the score.
  step(lead,chase,time) {
    const easy=this.practice
    const gap=this.gap=lead.s-chase.s
    const side=Math.abs(lead.x-chase.x)
    const pace=Math.min(lead.v,chase.v)
    const diff=Math.abs(lead.v-chase.v)
    const angle=Math.abs(lead.slip-chase.slip)
    const heading=Math.abs(lead.heading-chase.heading)
    const sync=lead.slip*chase.slip>0
    const crash=lead.impact || chase.impact
    const bad=crash?'Recover cleanly':
      pace<10?'Build speed':
      gap<4.4?'Leave space':
      gap>(easy?24:16)?'Close the gap':
      side>(easy?4.6:3.2)||heading>(easy?.46:.30)?'Match the line':
      diff>(easy?8:5)?'Match speed':
      !lead.drifting||!chase.drifting?'Slide together':
      !sync||angle>(easy?.41:.27)?'Match angle':''
    if(bad) {
      this.reason=bad
      this.quality=this.streak=0
      this.grace-=dt
      if(crash || gap<2 || this.grace<=0)this.chain=0
      return
    }
    const distance=1-clamp(Math.abs(7.5-gap)/(easy?18:10),0,1)
    const similarity=1-clamp(angle/(easy?.42:.28),0,1)
    const line=1-clamp((side+.32*Math.abs(lead.vx-chase.vx))/5,0,1)
    const speed=1-clamp(diff/8,0,1)
    this.quality=.32*distance+.28*similarity+.2*speed+.2*line
    this.streak+=dt
    this.reason='Hold formation'
    if(this.streak<(easy?.06:.10))return
    this.duration+=dt
    this.grace=easy?1.8:1.35
    const last=Math.max(lead.transition,chase.transition)
    const link=lead.transition>0 && chase.transition>0 && last>this.transitionAt &&
      time-last<.64 && Math.abs(lead.transition-chase.transition)<(easy?.55:.35)
    if(link){
      this.transitions++
      this.transitionAt=last
    }
    this.reason=time-this.transitionAt<.6?'Sync switch':this.quality>.77?'In sync':'Tandem'
    this.points+=(link?160:0)+dt*Math.min(42,pace)*(4+14*this.quality)*(1+Math.min(this.streak,3)*.33)
    const total=Math.floor(this.points)
    this.chain+=total-this.score
    this.peak=Math.max(this.peak,this.chain)
    this.score=total
  }
}

function place(race,direction,lead,versus,preset){
  if(!setupPass(race,direction,{preset}))throw Error('Tandem requires a fresh mountain run')
  if(versus)race.player.x=lead?-1.8:1.8
  else race.player.s=race.judge.s=lead?8:0
  race.curvature=race.course.curvature(race.player.s)
}
const displayFields=['s','x','v','vx','yaw','steer','slip','roll','pitch','brake','nitro','impact','heading','airY','airPitch']
const resultState=()=>({value:0,time:0,alive:true,done:false})

// The player feels input immediately. Only matching input ticks can
// authorize an impact or score. Replay the bounded tail after contact.
function reconcile(game,verified){
  for(const key in verified)if(typeof verified[key]!=='object')game[key]=verified[key]
  Object.assign(game.judge,verified.judge)
  Object.assign(game.surface,verified.surface)
  const state=game.player.dynamics
  Object.assign(game.player,verified.player)
  game.player.dynamics=Object.assign(state,verified.player.dynamics)
}

// Downhill and Tandem run the same input-replicated mountain stage.
export class MountainMatch {
  mountain=true
  contact={count:0}
  nextBump=0
  verifiedCmd={}
  arcade=false
  drift=true
  finished=false
  paused=false
  mine=resultState()
  theirs=resultState()
  sent=0
  received=0
  confirmed=0
  acknowledged=0
  peerFinal=0
  consumed=0
  local=0
  lastSend=-1e6
  lastReceived=0
  waiting=false
  inputs=new Uint32Array(tandemBuffer)
  pending=new Uint32Array(tandemBuffer)
  history=Array.from({length:tandemBuffer},()=>({}))
  peerSample={}
  cmd={}
  peerCmd={}

  constructor(id,rules,host,friend,goAt,send,onFinish,latency=()=>0){
    this.id=id
    this.rules=rules
    this.host=host
    this.friend=friend
    this.goAt=goAt
    this.send=send
    this.onFinish=onFinish
    this.latency=latency
    this.versus=rules.length===-4
    this.tandem=!this.versus
    this.version=(this.versus?descentVersion:tandemProtocol)+(rules.physics==='pro'||rules.physics==='noobies'?'-'+rules.physics:'')
    this.lead=this.versus?host:host===rules.hostLead
    this.practice=!rules.challenge
    this.team=new Formation(this.practice)
    this.peer=new Drift(id,friend.variant)
    place(this.peer,rules.direction,!this.lead,this.versus,rules.physics)
    const {dynamics,...remote}=this.peer.player
    this.remote={...remote,strut:0}
    this.previous={car:this.peer.player}
    this.remoteDistance=remote.s
  }
  setup(race){
    place(race,this.rules.direction,this.lead,this.versus,this.rules.physics)
    this.verified=new Drift(this.id,race.player.variant)
    place(this.verified,this.rules.direction,this.lead,this.versus,this.rules.physics)
    race.match=this
  }
  ended(race,tick) {
    return !this.practice && (race.player.s>=race.course.length || tick>=runLimit)
  }

  resetPass(restart){
    if(!this.versus||!this.practice||this.localAway||this.finished||this.paused)return false
    this.resetInput=restart?returnToStart:returnToLane
    return true
  }
  advance(race,command) {
    if(this.paused || this.mine.done || this.finished || this.atLine)return
    const n=this.local
    // Stop at the boundary before overwriting an unsent or unmatched sample.
    this.waiting=n-this.sent>=tandemBuffer-1 || (!this.theirs.done && n-this.consumed>=tandemBuffer-1)
    if(this.waiting)return
    const slot=n%tandemBuffer
    this.inputs[slot]=this.localAway?awayBrake:this.resetInput||packDrive(command)
    this.resetInput=0
    if(this.inputs[slot]===returnToLane)startRecovery(race.player)
    passStep(race,this.inputs[slot],this.cmd,this.lead)
    this.local++
    this.mine.value=race.score
    this.mine.time=Math.round(race.time*1000)
    this.atLine=this.ended(race,this.local)
    if(this.theirs.done)this.mine.done=this.atLine
  }

  receive(m) {
    if(this.finished || m?.type!=='tandem' || m.id!==this.id || m.version!==this.version ||
      m.from!==this.received || !Number.isInteger(m.ack) || m.ack<this.confirmed || m.ack>this.sent ||
      !Array.isArray(m.inputs) || (!m.inputs.length && m.ack===this.confirmed) ||
      m.inputs.length>batch || !m.inputs.every(bits=>valid(bits)||this.versus&&this.practice&&
        (bits===returnToLane||bits===returnToStart)) ||
      this.received-this.consumed+m.inputs.length>tandemBuffer)return false
    this.confirmed=m.ack
    for(const input of m.inputs)this.pending[this.received++%tandemBuffer]=input
    if(m.end===true && m.inputs.length && !this.practice)this.peerFinal=this.received
    this.lastReceived=performance.now()
    return true
  }
  flush(now){
    if(!this.mine.done && !this.waiting && now-this.lastSend<40)return
    const n=Math.min(batch,this.local-this.sent,tandemBuffer-(this.sent-this.confirmed))
    if(!n && this.consumed===this.acknowledged)return
    const inputs=new Array(n)
    for(let i=0;i<n;i++)inputs[i]=this.inputs[(this.sent+i)%tandemBuffer]
    if(this.send({type:'tandem',version:this.version,id:this.id,from:this.sent,ack:this.consumed,inputs,end:this.mine.done&&this.sent+n===this.local})){
      this.acknowledged=this.consumed
      this.sent+=n
      this.lastSend=now
    }
  }

  update(race,elapsed,now) {
    if(this.paused || this.finished)return
    stepRecovery(this.remote,elapsed)
    this.flush(now)
    let corrected=false
    const warps=this.peer.warps
    const until=Math.min(this.received,this.consumed+batch,this.mine.done?Infinity:this.local)
    while(this.consumed<until){
      const i=this.consumed++%tandemBuffer
      if(this.theirs.done)continue
      if(this.pending[i]===returnToLane){
        startRecovery(this.remote)
        stepRecovery(this.remote,(until-this.consumed)*dt)
      }
      passStep(this.peer,this.pending[i],this.peerCmd,!this.lead)
      if(this.consumed<=this.local){
        const self=this.verified,other=this.peer
        passStep(self,this.inputs[i],this.verifiedCmd,this.lead)
        if(this.consumed>=this.nextBump&&this.inputs[i]<0x40000000&&this.pending[i]<0x40000000){
          const a=this.host?self:other,b=this.host?other:self
          const hit=contact(a.player,b.player)
          if(hit){
            applyContact(a,hit.host)
            applyContact(b,hit.guest)
            this.nextBump=this.consumed+4
            this.contact.count++
            corrected=true
          }
        }
      }
      this.remoteDistance=this.peer.player.s
      this.theirs.value=this.peer.score
      this.theirs.time=Math.round(this.peer.time*1000)
      this.theirs.done=this.ended(this.peer,this.consumed) ||
        (this.peerFinal===this.consumed&&this.remoteDistance>=this.peer.course.length-.05)
      if(this.tandem && this.consumed<=this.local){
        const local=carSample(this.verified,this.history[i]),remote=carSample(this.peer,this.peerSample)
        if(this.inputs[i]===awayBrake)local.drifting=false
        if(this.pending[i]===awayBrake)remote.drifting=false
        this.team.step(this.lead?local:remote,this.lead?remote:local,this.consumed*dt)
      }
    }
    if(corrected){
      reconcile(race,this.verified)
      for(let j=this.consumed;j<this.local;j++)passStep(race,this.inputs[j%tandemBuffer],this.cmd,this.lead)
      this.mine.value=race.score
      this.atLine=this.ended(race,this.local)
    }
    if(this.atLine&&(this.consumed>=this.local||this.theirs.done))this.mine.done=true
    const ahead=this.theirs.done?0:Math.min(.10,Math.max(0,(this.local-this.consumed)*dt))
    const weight=warps!==this.peer.warps?1:1-Math.exp(-elapsed*29)
    const actual=this.peer.player
    this.remote.strut+=(actual.dynamics.deflection-this.remote.strut)*weight
    for(const k of displayFields){
      let target=actual[k]+(k==='s'?actual.v*ahead:k==='x'?actual.vx*ahead:0)
      if(k==='x')target=clamp(target,-4.18,4.18)
      if((k==='yaw'||k==='slip')&&Math.abs(target-this.remote[k])>Math.PI)this.remote[k]=target
      this.remote[k]+=(target-this.remote[k])*weight
    }
    const body=this.remote.tumbleRoll||0
    if(body||actual.tumbleRoll){
      const diff=(actual.tumbleRoll||0)-body,next=body+weight*Math.atan2(Math.sin(diff),Math.cos(diff))
      this.remote.tumbleRoll=Math.atan2(Math.sin(next),Math.cos(next))
    }
    const pitch=this.remote.tumblePitch||0
    if(pitch||actual.tumblePitch){
      const diff=(actual.tumblePitch||0)-pitch,next=pitch+weight*Math.atan2(Math.sin(diff),Math.cos(diff))
      this.remote.tumblePitch=Math.atan2(Math.sin(next),Math.cos(next))
    }
    // Keep the channel open through the acknowledgement of both final inputs.
    // An early return to the lobby must not strand the other car at the line.
    if(this.mine.done && this.theirs.done && this.confirmed===this.local &&
       this.sent===this.local && this.acknowledged===this.received){
      this.finished=true
      if(this.versus){
        const result=(run,ticks)=>({
          finished:run.player.s>=run.course.length-.05,
          position:Math.floor(run.player.s),penalty:run.hits*2,ticks:ticks+run.hits*240
        })
        const a=result(race,this.local),b=result(this.peer,Math.round(this.peer.time/dt))
        const delta=a.finished&&b.finished?b.ticks-a.ticks:a.position-b.position
        const winner=a.finished!==b.finished?(a.finished?0:1):delta===0?-1:delta>0?0:1
        this.result={winner,local:a,remote:b}
      }
      this.onFinish(this)
    }
  }
}

export { MountainMatch as Tandem }
