// A slow frame can be a shader compile or an OS interruption. Only shed GPU
// work after two slow windows, and recover much more slowly to avoid cycling.
export class FrameBudget {
  constructor(){this.reset()}
  reset(target=60,minimum=.8){
    this.target=target===30?30:60
    this.minimum=minimum
    this.level=0
    this.rest()
  }
  rest(){
    this.elapsed=this.frames=this.slow=this.fast=0
    this.cooldown=1.5
    this.pressure=0
  }
  sample(dt){
    // Detect sustained sub-22 FPS even during the post-resume cooldown.
    // Cap each contribution so a single long callback cannot trigger a resize.
    if(this.level<4){
      this.pressure=dt>.045?this.pressure+Math.min(dt,.08):Math.max(0,this.pressure-2*dt)
      if(this.pressure>=1.15){
        this.level=Math.min(4,this.level+2)
        this.rest()
        return true
      }
    }
    if(this.cooldown>0){this.cooldown-=dt;return false}
    this.elapsed+=dt
    this.frames++
    if(this.elapsed<1.25)return false
    const fps=this.frames/this.elapsed
    this.elapsed=this.frames=0
    const factor=this.target/60
    this.slow=fps<52*factor?this.slow+1:0
    this.fast=fps>58.5*factor?this.fast+1:0
    if(this.slow>=2&&this.level<4)this.level=Math.min(4,this.level+(fps<38*factor?2:1))
    else if(this.fast>=12&&this.level>0)this.level--
    else return false
    this.rest()
    return true
  }
  scale(maximum){
    return Math.max(Math.min(this.minimum,maximum),maximum*[1,.87,.74,.61,.49][this.level])
  }
}
