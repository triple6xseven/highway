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
    this.widePass=false
    this.wideRelief=false
    this.wideRetry=5
    this.wideTrial=0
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
    if(!adaptiveQuality||!automatic||this.target===30)this.setWidePass(false)
    if(this.target===30||!automatic)this.capped=false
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
  setWidePass(on){
    if(on===this.widePass)return false
    this.widePass=on
    if(on){
      // A capped City ride can arrive with both a partial cadence probe
      // and severe-stall pressure already accumulated. Either one could
      // spend the last smaller surface before sampling the new pass.
      if(this.capped)this.probeTime=this.probeFrames=this.pressure=0
      return false
    }
    const resize=this.wideRelief
    // No other view can collect severe pressure at the last reserve.
    if(this.reserve===2)this.pressure=0
    this.wideRelief=false
    this.wideRetry=5
    this.wideTrial=0
    if(resize)this.change('recover')
    return resize
  }
  nextPassReserve(maximum){
    const limit=this.scale(maximum)*.94
    for(let n=this.reserve+1;n<=2;n++){
      if(this.scale(maximum,n)<limit)return n
      if(!this.widePass)break
    }
    return this.reserve
  }
  useWideRelief(maximum){
    return this.widePass&&!this.wideRelief&&this.level===4&&this.nextPassReserve(maximum)===this.reserve&&
      this.scale(maximum,this.reserve,true)<this.scale(maximum)*.94
  }
  enableWideRelief(fps){
    this.wideRelief=true
    if(this.wideTrial>0)this.wideRetry=Math.min(40,this.wideRetry*2)
    this.wideTrial=0
    this.change('reserve',fps)
    return true
  }
  resetReserveProbe(){
    this.reserveRetry=5
    this.reserveTrial=0
  }
  addReserve(next=this.reserve+1){
    this.reserve=next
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
    this.pressure=this.steady=this.probeTime=this.probeFrames=this.severeFrames=0
  }
  sample(dt,automatic=false,passMaximum=0,phoneCadence=false,callbackRate=0,wideIos=false){
    // A locked quality profile only needs policy measurements for FPS Auto.
    // Fixed caps must never turn into an automatic emergency 30 FPS cap.
    const adaptive=this.adaptiveQuality
    if(!adaptive&&(!automatic||this.target===30))return false
    const phoneSurface=automatic&&passMaximum>0&&this.target!==30
    const protectCadence=automatic&&this.target!==30&&(phoneCadence||phoneSurface)
    const callbackHeadroom=automatic&&phoneCadence&&callbackRate>=32
    if(!phoneSurface)this.resetReserveProbe()
    else if(this.reserveTrial>0){
      this.reserveTrial-=dt
      if(this.reserveTrial<=0)this.resetReserveProbe()
    }
    if(!this.capped&&this.capTrial>0){
      this.capTrial=Math.max(0,this.capTrial-dt)
      if(!this.capTrial)this.capWait=4.5
    }
    if(this.wideTrial>0){
      this.wideTrial=Math.max(0,this.wideTrial-dt)
      if(!this.wideTrial)this.wideRetry=5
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
        // A 30 Hz cap can follow the player out of City while the wide pass
        // still has smaller surfaces available. If even the capped cadence
        // is not sustainable, let those surfaces be measured before pacing
        // again. No change when this is already the last useful surface.
        if(!ready&&adaptive&&phoneSurface&&this.widePass&&!this.wideRelief&&this.level===4&&
          (this.nextPassReserve(passMaximum)!==this.reserve||this.useWideRelief(passMaximum))){
          this.capped=false
          this.capWait=4.5
          this.capTrial=0
          this.change('uncap')
          return false
        }
        // A 30 Hz deadline can turn recovering, irregular phone callbacks
        // into fewer than 27.5 submissions. Do not let the cap hide the
        // evidence for its own next probe. This does not trigger a resize
        // or skip the existing wait/backoff after a failed uncapped trial.
        const usable=ready||callbackHeadroom
        this.steady=usable?this.steady+this.probeTime:Math.max(0,this.steady-this.probeTime*2)
        this.probeTime=this.probeFrames=0
      }
      if(this.steady>=(automatic?this.capWait:4.5)-1e-6){
        this.capped=false
        this.capTrial=automatic?10:0
        this.change('uncap')
        return false
      }
    }
    // At reserve 2, only an eligible wide phone pass can have a real
    // surface left. Check for that material reduction below, only after
    // collecting the same clipped multi-frame pressure as other levels.
    if(adaptive&&!this.wideRelief&&(this.level<4||this.reserve<2||phoneSurface&&this.widePass)){
      // While waiting for the probe, don't spend pixels merely because
      // the active deadline is withholding already available callbacks.
      const stall=dt>.045&&!(this.capped&&callbackHeadroom)
      this.pressure=stall?this.pressure+Math.min(dt,.08):Math.max(0,this.pressure-2*dt)
      // iOS landscape thermal/callback collapse can leave the ordinary
      // clipped pressure threshold waiting 3s for fifteen 5Hz draws.
      // Four consecutive >=100ms callbacks are independent evidence of
      // a sustained collapse, not one shader compile or an OS stall.
      // Only an explicitly adaptive ride may resize; desktop and other
      // phone paths retain their existing policy.
      this.severeFrames=wideIos&&stall&&dt>=.1?this.severeFrames+1:0
      if(this.pressure>=1.15||this.severeFrames>=4){
        if(this.level<4){
          this.level=Math.min(4,this.level+2)
          this.change('stall')
          return true
        }
        if(phoneSurface){
          const next=this.nextPassReserve(passMaximum)
          if(next!==this.reserve){
            this.addReserve(next)
            this.change('reserve')
            return true
          }
          if(this.useWideRelief(passMaximum))return this.enableWideRelief()
          // No material resize is available. Do not reset the ordinary
          // measurement window or repeatedly reallocate the same surface.
          this.pressure=this.severeFrames=0
        }else{
          // Quality can still shed pixels under an explicit FPS target,
          // but only FPS Auto can lower the selected frame-rate ceiling.
          this.addReserve()
          this.capped=automatic&&this.target!==30
          this.change('reserve')
          return true
        }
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
    // Phone callbacks can already be scarce in any driving scene. A
    // deadline can insert a full extra callback into a 30–38 Hz stream.
    // Keep measuring smaller surfaces without adding an unnecessary cap.
    this.capSlow=protectCadence&&testFloor&&fps<29-1e-6?this.capSlow+1:0
    // Try a materially smaller surface before pacing at 30 Hz. If this
    // size was just increased, one slow window is enough to undo the probe.
    if(adaptive&&phoneSurface&&this.atFloor>=(this.reserveTrial>0?1:2)&&this.reserve<2){
      const next=this.nextPassReserve(passMaximum)
      if(next!==this.reserve){
        this.addReserve(next)
        this.change('reserve',fps)
        return true
      }
    }
    // Use the same below-38 FPS evidence as the regular reserves. The
    // wide pass can still miss a refresh on most frames at 33–37 FPS,
    // even when it is already at the normal floor. Test one last smaller
    // surface without changing the separate, below-29 FPS pacing rule.
    if(adaptive&&phoneSurface&&this.atFloor>=(this.wideTrial>0?1:2)&&this.useWideRelief(passMaximum))
      return this.enableWideRelief(fps)
    if((protectCadence?this.capSlow:this.atFloor)>=2){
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
    // On phones, avoid restoring the expensive surface as soon as the
    // reserve lifts us out of the low 30s. Demand more recovery headroom.
    const recovery=this.reserve&&phoneSurface?54:
      this.reserve===2?Math.min(41,58.5*factor):this.reserve?Math.min(51,58.5*factor):58.5*factor
    this.fast=fps>recovery?this.fast+1:0
    if(this.wideRelief){
      if(this.fast<this.wideRetry)return false
      this.wideRelief=false
      this.wideTrial=7
      this.change('recover',fps)
    }else if(this.reserve){
      if(this.fast<(phoneSurface?this.reserveRetry:5))return false
      this.reserve--
      if(phoneSurface)this.reserveTrial=7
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
  scale(maximum,reserve=this.reserve,wide=this.wideRelief){
    const normal=maximum*[1,.87,.74,.61,.49][this.level]
    const scale=reserve===1?Math.min(normal*.8,1.24):reserve===2?Math.min(normal*.65,1.04):normal
    const ordinary=Math.max(Math.min(this.minimum,maximum),scale)
    return wide?Math.max(Math.min(.68,ordinary),ordinary*.86):ordinary
  }
}
