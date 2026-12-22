import {repositionGrace} from './visual-grace.js'
import {angle,wrap} from './city/atlas.js'
import {freePause} from './online-pause.js'

// The film tape is read-only and also contains traffic. This much smaller
// branchable history only owns the local car and tyre integrators. World
// clocks, other seats, consumables, purchases and discoveries never rewind.
const rate=30,slots=rate*10+1
const body='s x z altitude azimuth yaw heading slip v vx mx mz steer brake handbrake boost nitro rpm roll tumbleRoll tumblePitch rollRate pitch pitchRate bank airY airV airPitch grade strut strutRate airborne crestLoad shift flight slipRate recovery flightLength climb wheel rearGrip backTimer kerbLift reverseSpeed reverseHold'.split(' ')
const wheel='longitudinal lateral yawRate wheelAngle ax ay frontSlip rearSlip frontLongSlip rearLongSlip frontWheel rearWheel transfer turbo torque preLanding landing recovering deflection heaveRate airTime flightGravity flightAngle flightRate bankRate endRate frontFlex rearFlex frontSlide rearSlide support'.split(' ')
const width=body.length+wheel.length
const turn=new Set(['yaw','heading','azimuth','slip','tumbleRoll','tumblePitch'])
const flags=body.indexOf('airborne')
const from=(index,back)=>((index-back+slots)%slots)*width

export const allowsRewind=g=>!!(g?.player?.alive&&!g.player.prototype&&!g.arena?.active&&!g.trial&&!g.lesson&&
  (!g.pass||g.pass.event==='practice')&&(!g.match||freePause(g.match)&&!g.match.mountain&&!g.match.tandem)&&
  (g.city||g.updateRamps||g.resetChain))

// Rolling duels disable the rewind button without changing the City match or
// teleporting the car. Their samples must stay out of subsequent free rides.
const canRecord=g=>allowsRewind(g)&&!g.match?.battle?.running

export class DriveRewind{
  constructor(){this.clear()}
  clear(){
    this.owner=this.match=this.preset=null
    this.size=this.ticks=this.index=0
    this.active=false
    this.seconds=0
  }
  release(){
    this.clear()
    this.data=null
  }
  record(g){
    if(this.active)return
    const eligible=canRecord(g)
    if(this.owner!==g||this.warp!==(g.warps||0)||this.match!==g.match||this.preset!==g.handling||this.eligible!==eligible){
      this.clear()
      this.owner=g
      this.warp=g.warps||0
      this.match=g.match
      this.preset=g.handling
      this.eligible=eligible
    }
    if(!this.eligible||this.ticks++%4)return
    const a=this.data??=new Float32Array(slots*width),p=g.player
    this.index=(this.index+1)%slots
    let j=this.index*width
    for(const k of body)a[j++]=p[k]||0
    // Gear (1..6), City road id (0..11) and held booleans are discrete.
    // Reuse two words for the continuous pitch and its angular velocity.
    a[this.index*width+flags]=(p.airborne?1:0)|(p.reverse?2:0)|((p.gear||0)<<2)|((p.ridge||0)<<5)
    if(p.dynamics)for(const k of wheel)a[j++]=p.dynamics[k]||0
    this.size=Math.min(slots,this.size+1)
  }
  begin(g){
    if(!canRecord(g)||g!==this.owner||g.match!==this.match||this.warp!==(g.warps||0)||this.size<2)return false
    this.active=true
    this.seconds=0
    g.daily?.fail(g.time,'Rewind')
    g.events?.reset(g)
    g.line?.reset(g.player)
    g.resetChain?.()
    if(g.updateRamps){
      g.replayedTo=Math.max(g.replayedTo||0,g.player.s)
      g.collectedInSet=g.combo=g.comboTime=0
      g.multiplier=1
    }
    return true
  }
  step(g,dt){
    if(!this.active||this.owner!==g)return
    this.seconds=Math.min((this.size-1)/rate,this.seconds+dt*(2.15+Math.min(2,this.seconds*.5)))
    const f=this.seconds*rate,n=Math.min(this.size-1,Math.floor(f))
    const a=this.data,i=from(this.index,n),j=from(this.index,Math.min(this.size-1,n+1))
    // A portal is a seam between two coordinate spaces. Do not mix them.
    const blend=(a[i+flags]>>>5)===(a[j+flags]>>>5)?f-n:0
    const p=g.player
    for(let k=0;k<body.length;k++){
      const name=body[k]
      if(k===flags){
        const bits=a[i+k]
        if('airborne' in p)p.airborne=!!(bits&1)
        if('reverse' in p)p.reverse=!!(bits&2)
        if('gear' in p)p.gear=(bits>>2)&7
        if('ridge' in p)p.ridge=bits>>>5
        continue
      }
      if(!(name in p))continue
      const u=a[i+k],v=a[j+k],d=v-u
      if(turn.has(name))p[name]=angle(u+angle(d)*blend)
      else if(g.city&&(name==='x'||name==='z'))p[name]=wrap(u+wrap(d)*blend)
      else p[name]=u+d*blend
    }
    if(p.dynamics){
      const offset=body.length
      for(let k=0;k<wheel.length;k++){
        if(!(wheel[k] in p.dynamics))continue
        const base=a[i+offset+k]
        p.dynamics[wheel[k]]=base+(a[j+offset+k]-base)*blend
      }
    }
    p.impact=p.impactSpeed=0
    repositionGrace(p,1)
    g.retrace?.(false)
  }
  end(g){
    if(this.owner!==g){this.release();return}
    if(!this.active){this.clear();return}
    const cut=Math.min(this.size-1,Math.ceil(this.seconds*rate))
    this.index=(this.index-cut+slots)%slots
    this.size-=cut
    this.active=false
    this.ticks=0
    // Also cut interpolation on remote screens and in instant replay.
    this.warp=g.warps=(g.warps||0)+1
    const p=g.player
    repositionGrace(p,1.1)
    p.roadSound=false
    if(p.dynamics)p.dynamics.touchSpeed=0
    g.events?.reset(g)
    g.line?.reset(p)
    g.resetChain?.()
    g.retrace?.(true)
    if(g.course)g.curvature=g.course.curvature(p.s)
  }
}
