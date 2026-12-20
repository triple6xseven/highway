// A slow frame can be a shader compile or an OS interruption. Only shed GPU
// work after two slow windows, and recover much more slowly to avoid cycling.
export class FrameBudget {
  constructor(){this.reset()}
  reset(target=60,minimum=.8,adaptiveQuality=true){
    this.adaptiveQuality=adaptiveQuality
    this.target=target===30?30:60
    this.reserve=0
    this.capped=false
    this.minimum=minimum
    this.level=0
    this.revision=0
    this.retry=12
    this.trial=0
    this.capWait=4.5
    this.capTrial=0
    this.resetReserveProbe()
    this.change('initial')
  }
  // A graphics edit changes the ceiling. It does not mean a device
  // struggling on the previous profile can suddenly draw ten times as
  // many pixels. Start close to the last actual surface and use the same
  // recovery path as ordinary adaptation. No cost on a healthy device.
  reconfigure(target,minimum,oldMaximum,newMaximum,adaptiveQuality=true,automatic=false){
    const safe=this.scale(oldMaximum)
    this.target=target===30?30:60
    this.minimum=minimum
    this.adaptiveQuality=adaptiveQuality
    if(!adaptiveQuality)this.level=this.reserve=0
    if(this.target===30||!adaptiveQuality&&!automatic)this.capped=false
    if(this.level&&newMaximum>oldMaximum){
      while(this.scale(newMaximum)>safe*1.10){
        if(this.level<4)this.level++
        else if(this.reserve<2)this.reserve++
        else break
      }
    }
    this.retry=12
    this.trial=0
    this.capWait=4.5
    this.capTrial=0
    this.resetReserveProbe()
    this.change('profile')
  }
  resetReserveProbe(){
    this.reserveRetry=5
    this.reserveTrial=0
  }
  addReserve(){
    this.reserve++
    if(this.reserveTrial>0)this.reserveRetry=Math.min(40,this.reserveRetry*2)
    this.reserveTrial=0
  }
  change(reason,fps){
    this.reason=reason
    this.rate=fps?Math.round(fps*10)/10:null
    this.revision++
    this.rest()
  }
  rest(){
    this.elapsed=this.frames=this.slow=this.fast=this.atFloor=this.capSlow=0
    this.cooldown=1.5
    this.pressure=this.steady=this.probeTime=this.probeFrames=0
  }
  sample(dt,automatic=false,passMaximum=0){
    // A locked quality profile only needs policy measurements for FPS Auto.
    // Fixed caps must never turn into an automatic emergency 30 FPS cap.
    const adaptive=this.adaptiveQuality
    if(!adaptive&&(!automatic||this.target===30))return false
    const mobilePass=automatic&&passMaximum>0&&this.target!==30
    if(!mobilePass)this.resetReserveProbe()
    else if(this.reserveTrial>0){
      this.reserveTrial-=dt
      if(this.reserveTrial<=0)this.resetReserveProbe()
    }
    if(!this.capped&&this.capTrial>0){
      this.capTrial=Math.max(0,this.capTrial-dt)
      if(!this.capTrial)this.capWait=4.5
    }
    if(this.trial>0){
      this.trial-=dt
      if(this.trial<=0)this.retry=12
    }
    // Detect sustained sub-22 FPS even during the post-resume cooldown.
    // Cap each contribution so a single long callback cannot trigger a resize.
    if(this.capped){
      // Probe the user's original cap again once a 30 Hz presentation is
      // sustainable. Keep the smaller surface during this probe.
      // Pacing a 60 Hz panel at 30 can alternate one and three vsyncs.
      // Judge the pair together, so occasional late callbacks cannot
      // strand a recovered device in the emergency mode.
      this.probeTime+=dt
      this.probeFrames++
      if(this.probeTime>=.47){
        const ready=this.probeFrames>=27.5*this.probeTime
        this.steady=ready?this.steady+this.probeTime:Math.max(0,this.steady-this.probeTime*2)
        this.probeTime=this.probeFrames=0
      }
      if(this.steady>=(automatic?this.capWait:4.5)-1e-6){
        this.capped=false
        this.capTrial=automatic?10:0
        this.change('uncap')
        return false
      }
    }
    if(adaptive&&(this.level<4||this.reserve<2)){
      this.pressure=dt>.045?this.pressure+Math.min(dt,.08):Math.max(0,this.pressure-2*dt)
      if(this.pressure>=1.15){
        if(this.level<4)this.level=Math.min(4,this.level+2)
        else{
          // At the last normal level even 120 FPS overrides can end up
          // below 20 FPS for minutes. Protect the simulation and HUD.
          this.addReserve()
          this.capped=this.target!==30
        }
        this.change(this.reserve?'reserve':'stall')
        return true
      }
    }
    if(this.capped)return false
    if(this.cooldown>0){this.cooldown-=dt;return false}
    this.elapsed+=dt
    this.frames++
    if(this.elapsed<1.25)return false
    const fps=this.frames/this.elapsed
    this.elapsed=this.frames=0
    const factor=this.target/60
    // A lower pixel count gets a fresh measurement first. Dropping to 30 Hz
    // on the same frame as the resize used to hide a successful recovery.
    const testFloor=automatic&&this.target!==30&&(!adaptive||this.level===4)
    this.atFloor=testFloor&&fps<38?this.atFloor+1:0
    // On phone passes, 30 Hz pacing can insert a full extra callback
    // into an already 30–38 FPS stream. Keep shedding resolution first,
    // but do not cap a sustainable marginal cadence on the last surface.
    this.capSlow=mobilePass&&testFloor&&fps<29-1e-6?this.capSlow+1:0
    // Try a materially smaller surface before pacing at 30 Hz. If this
    // size was just increased, one slow window is enough to undo the probe.
    if(adaptive&&mobilePass&&this.atFloor>=(this.reserveTrial>0?1:2)&&this.reserve<2&&
        this.scale(passMaximum,this.reserve+1)<this.scale(passMaximum)*.94){
      this.addReserve()
      this.change('reserve',fps)
      return true
    }
    if((mobilePass?this.capSlow:this.atFloor)>=2){
      // A stable 30 FPS only tells us that the lower rate is sustainable.
      // Space out failed display-rate probes on long, consistently heavy rides.
      if(this.capTrial>0)this.capWait=Math.min(18,this.capWait*2)
      this.capTrial=0
      this.capped=true
      this.change('pace30',fps)
      return false
    }
    if(!adaptive)return false
    this.slow=fps<52*factor?this.slow+1:0
    // A recovering 40–55 FPS session can afford to leave the last
    // reserve step before reaching the normal 60 FPS recovery target.
    // On a pass, avoid restoring the expensive surface as soon as the
    // reserve lifts us out of the low 30s. Demand more recovery headroom.
    const recovery=this.reserve&&mobilePass?54:
      this.reserve===2?Math.min(41,58.5*factor):this.reserve?Math.min(51,58.5*factor):58.5*factor
    this.fast=fps>recovery?this.fast+1:0
    if(this.reserve){
      if(this.fast<(mobilePass?this.reserveRetry:5))return false
      this.reserve--
      if(mobilePass)this.reserveTrial=7
      this.change('recover',fps)
    }else if(this.slow>=2&&this.level<4){
      if(this.trial>0)this.retry=Math.min(48,this.retry*2)
      this.trial=0
      this.level=Math.min(4,this.level+(fps<38*factor?2:1))
      this.change('smaller',fps)
    }else if(this.fast>=this.retry&&this.level>0){
      this.level--
      this.trial=7
      this.change('larger',fps)
    }else return false
    return true
  }
  scale(maximum,reserve=this.reserve){
    const normal=maximum*[1,.87,.74,.61,.49][this.level]
    const scale=reserve===1?Math.min(normal*.8,1.24):reserve===2?Math.min(normal*.65,1.04):normal
    return Math.max(Math.min(this.minimum,maximum),scale)
  }
}
