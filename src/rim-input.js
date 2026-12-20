import {analogAxis} from './analog.js'

// The dashboard owns the projection. Input sees its ellipse in CSS pixels
// with the same width, offset and squash as the painted rim. A touch takes
// a snapshot so suspension movement cannot feed back into the steering.
const lock=1.48
const clamp=(x,low=0,high=1)=>Math.min(high,Math.max(low,x))
export class RimInput {
  side='left'
  enabled=false
  visible=false
  id=null
  angle=0
  steer=0
  pedal=0
  feedback=0
  boosting=false
  sliding=false
  returnAt=0
  frame={x:0,y:0,rx:0,ry:0,emerald:false}
  grab={}
  project(x,y,rx,ry,emerald,physical){
    this.visible=true
    const f=this.frame
    f.x=x;f.y=y;f.rx=rx;f.ry=ry;f.emerald=emerald
    if(this.id===null){
      const merge=clamp((performance.now()-this.returnAt)/180)
      this.angle=physical+(this.releaseAngle-physical)*(1-merge)**3
    }
    return this.angle
  }
  releaseAngle=0
  cancel(){
    if(this.id!==null){
      this.returnAt=performance.now()
      this.releaseAngle=this.angle
    }
    this.id=null
    this.steer=this.pedal=0
    this.feedback=0
    this.boosting=this.sliding=false
    this.inHub=false
  }
  begin(id,x,y,options,drift){
    if(!this.enabled||!this.visible||this.id!==null)return false
    const f=this.frame
    if(f.rx<2||f.ry<2)return false
    const a=(x-f.x)/f.rx,b=(y-f.y)/f.ry
    const r=Math.hypot(a,b)
    if(r>1+clamp(34/f.ry,.21,.46))return false
    // A hub grip is a linear rack. It never flips across the centre.
    this.relative=!options.wheelArc
    this.linear=this.relative||r<.46
    this.origin=x
    this.originY=y
    // Every grip starts neutral laterally, even on a side spoke. The
    // signed pedal has room to coast between the gas and brake ranges.
    this.span=clamp(f.rx*.8,49,94)
    // Clip the pedal throw, not the turn, on a low grip. The usual minimum
    // would put brake below the screen; the smaller floor filters edge jitter.
    const room=(globalThis.innerHeight??900)-y-6
    this.travel=Math.min(clamp(f.ry*.81,42,74),Math.max(20,room))
    this.angle=0
    Object.assign(this.grab,f)
    this.id=id
    this.last=Math.atan2(b,a)
    this.inHub=false
    this.previousX=a
    this.previousY=b
    this.startRadius=Math.min(1,r)
    this.move(id,x,y,options,drift)
    return true
  }
  move(id,x,y,options,drift){
    if(id!==this.id||!Number.isFinite(x)||!Number.isFinite(y))return
    const f=this.grab
    const a=(x-f.x)/f.rx,b=(y-f.y)/f.ry
    const r=Math.hypot(a,b)
    if(this.relative){
      const offset=clamp(x-this.origin,-this.span,this.span)
      this.origin=x-offset
      this.angle=lock*offset/this.span
      this.steer=analogAxis(offset/this.span,this.steer,Math.min(.086,options.deadZone),options.steerSensitivity,options.steerCurve)
      const depth=clamp((y-this.originY)/this.travel)
      // Stay on the same pedal through small diagonal corrections. On a
      // full brake pull, moving back up always releases it immediately.
      if(y-this.originY>this.travel)this.originY=y-this.travel
      const demand=depth<.48?clamp((.48-depth)/.33):-clamp((depth-.64)/.36)
      this.feedback=this.pedal=options.gripGas?analogAxis(demand,this.pedal,.025,
        demand>0?options.throttleSensitivity:options.brakeSensitivity):0
      return
    }
    if(this.linear){
      this.angle=lock*clamp((x-this.origin)/clamp(f.rx*.83,56,110),-1,1)
      this.steer=analogAxis(this.angle/lock,this.steer,Math.min(.08,options.deadZone),options.steerSensitivity,options.steerCurve)
      this.feedback=this.pedal=options.gripGas?1:0
      return
    }
    // A fast chord across the hub has no meaningful rotation.
    const chord=Math.hypot(a-this.previousX,b-this.previousY)
    const crossing=a*this.previousX+b*this.previousY<0
    this.previousX=a
    this.previousY=b
    if(r<.46||chord>1.18&&crossing)this.inHub=true
    else if(r>.52||!this.inHub){
      const theta=Math.atan2(b,a)
      const change=theta-this.last
      // Unwrap across the seam at nine o'clock. Rebase at either stop so
      // reversing direction is immediate, even after turning past the lock.
      if(!this.inHub)this.angle=clamp(this.angle+Math.atan2(Math.sin(change),Math.cos(change)),-lock,lock)
      this.inHub=false
      this.last=theta
    }
    this.steer=analogAxis(this.angle/lock,this.steer,Math.min(.08,options.deadZone),options.steerSensitivity,options.steerCurve)
    // Ease off by moving inward without twisting. Hold the last setting
    // through the hub where the angular direction is ambiguous.
    if(!this.inHub)this.feedback=this.pedal=options.gripGas?clamp(1-(this.startRadius-r-.08)/clamp(this.startRadius-.59,.09,.33)):0
  }
  report(){
    return this.visible?{...this.frame,side:this.side,angle:this.angle,held:this.id!==null,steer:this.steer,
      pedal:this.feedback,relative:this.relative,handbrake:Number(this.sliding),nitro:this.boosting,push:0}:null
  }
}
