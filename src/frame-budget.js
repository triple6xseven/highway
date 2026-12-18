// A slow frame can be a shader compile or an OS interruption. Only shed GPU
// work after two slow windows, and recover much more slowly to avoid cycling.
export class FrameBudget {
  constructor(){this.reset()}
  reset(target=60,minimum=.8){
    this.target=target===30?30:60
    this.reserve=0
    this.capped=false
    this.minimum=minimum
    this.level=0
    this.rest()
  }
  rest(){
    this.elapsed=this.frames=this.slow=this.fast=0
    this.cooldown=1.5
    this.pressure=this.steady=0
  }
  sample(dt){
    // Detect sustained sub-22 FPS even during the post-resume cooldown.
    // Cap each contribution so a single long callback cannot trigger a resize.
    if(this.capped){
      // Probe the user's original cap again once a 30 Hz presentation is
      // sustainable. Keep the smaller surface during this probe.
      this.steady=dt<=.038?this.steady+dt:Math.max(0,this.steady-5*dt)
      if(this.steady>=4.5){
        this.capped=false
        this.rest()
        return false
      }
    }
    if(this.level<4||this.reserve<2){
      this.pressure=dt>.045?this.pressure+Math.min(dt,.08):Math.max(0,this.pressure-2*dt)
      if(this.pressure>=1.15){
        if(this.level<4)this.level=Math.min(4,this.level+2)
        else{
          // At the last normal level even 120 FPS overrides can end up
          // below 20 FPS for minutes. Protect the simulation and HUD.
          this.reserve++
          this.capped=this.target!==30
        }
        this.rest()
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
    this.slow=fps<52*factor?this.slow+1:0
    this.fast=fps>58.5*factor?this.fast+1:0
    if(this.reserve){
      if(this.fast<5)return false
      this.reserve--
    }else if(this.slow>=2&&this.level<4)this.level=Math.min(4,this.level+(fps<38*factor?2:1))
    else if(this.fast>=12&&this.level>0)this.level--
    else return false
    this.rest()
    return true
  }
  scale(maximum){
    const normal=maximum*[1,.87,.74,.61,.49][this.level]
    const scale=this.reserve===1?Math.min(normal*.8,1.24):this.reserve===2?Math.min(normal*.65,1.04):normal
    return Math.max(Math.min(this.minimum,maximum),scale)
  }
}
