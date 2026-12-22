import {trailAt,ripple} from './trails.js'
import {gateTile} from './climbs.js'
import {block,clamp,wrap} from './atlas.js'

// Metres from a 120 m tile centre. Rendering and the four contact patches
// must share both the bevel and the dropped ends beside the crosswalk.
export const curb={edge:49.57,face:49.38,lip:48.55,back:45.04,end:47,rise:.224,low:.032}
export const paved=(x,z)=>!(x< -300&&z>250)
export function curbHeight(x,z){
  const u=Math.floor(x/block)*block+block*.5,v=Math.floor(z/block)*block+block*.5
  const dx=Math.abs(x-u),dz=Math.abs(z-v)
  const d=Math.max(dx,dz),s=Math.min(dx,dz)
  if(d>curb.edge||d<curb.back-1||s>curb.end||!paved(wrap(u),wrap(v)))return 0
  if(dx<curb.end/4&&(trailAt(wrap(u),wrap(v))||gateTile(wrap(u),wrap(v))?.dir===Math.sign(v-z)))return 0
  const high=curb.low+(curb.rise-curb.low)*Math.min(1,(curb.end-s)*8/curb.end)
  if(d>curb.face)return high*(curb.edge-d)/(curb.edge-curb.face)
  if(d>curb.lip)return high-.012*(curb.face-d)/(curb.face-curb.lip)
  if(d>curb.back)return high*.42+(high*.58-.012)*(d-curb.back)/(curb.lip-curb.back)
  return high*.42*(d-curb.back+1)
}

// In every block the raised ring occupies a fixed band measured from the
// nearest grid street. That distance changes by at most the wheel's reach
// under any rotation, including when a patch crosses a block/world edge.
export function tyresNearCurb(x,z,wheelbase,track,frontWeight){
  const reach=track*.5+wheelbase*Math.max(frontWeight,1-frontWeight)+1e-8
  const path=Math.min(Math.abs(x-block*Math.round(x/block)),Math.abs(z-block*Math.round(z/block)))
  return path+reach>=block*.5-curb.edge&&path-reach<=block*.5-curb.back+1
}

export function roadPulse(p,kick,side,sound=false){
  p.roadPulse=(p.roadPulse||0)+1
  p.roadKick=kick
  p.roadSide=side
  p.roadSound=sound
}

export class WheelContact {
  patches=new Float32Array(4)
  clear(){
    this.ready=false
    this.quiet=0
  }
  update(game,ground,dt){
    const p=game.player,d=p.dynamics
    if(p.airborne||ground.structure||ground.ramp){this.clear();return}
    const {wheelbase,track,frontWeight}=game.setup
    const q=this.patches
    // A previous nonzero patch still needs its falling-edge impulse. Loose
    // ground has its own ripple even when every wheel is clear of the curb.
    if(!p.loose&&Object.is(q[0],0)&&Object.is(q[1],0)&&Object.is(q[2],0)&&Object.is(q[3],0)&&
       !tyresNearCurb(p.x,p.z,wheelbase,track,frontWeight)){
      this.ready=true
      p.kerbLift=0
      p.altitude+=p.kerbLift
      return
    }
    const f=Math.sin(p.azimuth),c=Math.cos(p.azimuth)
    let up=0,tilt=0,bank=0,energy=0,height=0
    for(let i=0;i<4;i++){
      const side=i&1?1:-1,end=i<2?1:-1
      const x=side*track*.5,z=wheelbase*((end>0?1:0)-frontWeight)
      const wx=p.x+c*x+f*z,wz=p.z+f*x-c*z
      const h=curbHeight(wx,wz)+(p.loose?ripple(wx,wz)*p.loose:0)
      const delta=this.ready?h-this.patches[i]:0
      this.patches[i]=h
      height+=h*.25
      if(Math.abs(delta)<.00015)continue
      // Suspension takes the slow rise. A fast edge compresses the spring
      // first, then rebounds. Never treat a sidewalk as a launch ramp.
      const shock=delta*Math.min(1,Math.abs(delta)/dt*.4)
      up+=shock
      tilt+=shock*end
      bank+=shock*side
      energy+=Math.abs(shock)
    }
    this.ready=true
    p.kerbLift=height
    p.altitude+=height
    if(!energy)return
    d.heaveRate=clamp(d.heaveRate-up*1.72,-3.4,3.4)
    d.deflection=clamp(d.deflection-up*.169,-.131,.081)
    p.strut=d.deflection
    p.strutRate=d.heaveRate
    p.pitchRate+=tilt*.78
    p.rollRate+=bank*1.17
    const loss=Math.min(.026,energy*(p.loose?.01:.042))
    p.mx*=1-loss
    p.mz*=1-loss
    p.v*=1-loss
    p.vx*=1-loss
    if(energy>.027&&game.time>=this.quiet){
      roadPulse(p,clamp(up*2.85,-1.34,1.34),bank*1.43,true)
      this.quiet=game.time+.058
    }
  }
}
