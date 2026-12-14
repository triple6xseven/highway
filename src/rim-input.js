import {analogAxis} from './analog.js'

// The dashboard owns the projection. Input sees its ellipse in CSS pixels
// with the same width, offset and squash as the painted rim. A touch takes
// a snapshot so suspension movement cannot feed back into the steering.
const lock=1.19
const clamp=(x,low=0,high=1)=>Math.min(high,Math.max(low,x))
export class RimInput {
  side='left'
  enabled=false
  clean=false
  visible=false
  id=null
  angle=0
  steer=0
  pedal=0
  handbrake=0
  burn=false
  push=0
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
    this.steer=this.pedal=this.handbrake=0
    this.burn=false
    this.push=0
    this.inHub=false
  }
  begin(id,x,y,options,drift){
    if(!this.enabled||!this.visible||this.id!==null)return false
    const f=this.frame
    if(f.rx<2||f.ry<2)return false
    const a=(x-f.x)/f.rx,b=(y-f.y)/f.ry
    const r=Math.hypot(a,b)
    if(r>1+clamp(29/f.ry,.18,.45))return false
    // With Thumb selected, only the visible rim steals a pad gesture.
    if(!this.clean){
      const side=a*Math.cos(this.angle)+b*Math.sin(this.angle)
      const height=b*Math.cos(this.angle)-a*Math.sin(this.angle)
      if(r<.66||f.emerald&&height<-.52&&Math.abs(side)<.73)return false
    }
    Object.assign(this.grab,f)
    this.id=id
    this.last=Math.atan2(b,a)
    this.inHub=r<.46
    this.startRadius=clamp(r,.82,1.65)
    // Set boost travel in screen pixels. Starting near the outer edge
    // must not trigger nitro. A new grip resets the whole gesture.
    this.travel=clamp(f.ry*.195,14,24)
    this.boostOrigin=Math.max(.96,r)
    this.move(id,x,y,options,drift)
    return true
  }
  move(id,x,y,options,drift){
    if(id!==this.id||!Number.isFinite(x)||!Number.isFinite(y))return
    const f=this.grab
    const a=(x-f.x)/f.rx,b=(y-f.y)/f.ry
    const r=Math.hypot(a,b)
    if(r<.43)this.inHub=true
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
    const reach=r/Math.min(1.05,this.startRadius)
    const gas=clamp((reach-.65)/.24),brake=clamp((.58-reach)/.29)
    this.pedal=analogAxis(gas-brake,this.pedal,.025,gas>0?options.throttleSensitivity:options.brakeSensitivity)
    const outward=(r-this.boostOrigin)*Math.min(f.rx,f.ry)
    this.push=clamp(outward/this.travel)
    this.burn=this.burn?outward>this.travel*.37:outward>=this.travel
    this.handbrake=drift&&options.driftPull&&Math.abs(this.steer)>.15?clamp((.35-reach)/.14):0
  }
  report(){
    return this.visible?{...this.frame,side:this.side,angle:this.angle,held:this.id!==null,steer:this.steer,
      pedal:this.pedal,handbrake:this.handbrake,nitro:this.burn,push:this.push}:null
  }
}
