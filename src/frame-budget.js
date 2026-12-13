// A slow frame can be a shader compile or an OS interruption. Only shed GPU
// work after two slow windows, and recover much more slowly to avoid cycling.
export class FrameBudget {
  constructor(){this.reset()}
  reset(){
    this.level=0
    this.rest()
  }
  rest(){
    this.elapsed=this.frames=this.slow=this.fast=0
    this.cooldown=1.5
  }
  sample(dt){
    if(this.cooldown>0){this.cooldown-=dt;return false}
    this.elapsed+=dt
    this.frames++
    if(this.elapsed<1.25)return false
    const fps=this.frames/this.elapsed
    this.elapsed=this.frames=0
    this.slow=fps<52?this.slow+1:0
    this.fast=fps>58.5?this.fast+1:0
    if(this.slow>=2&&this.level<4)this.level=Math.min(4,this.level+(fps<38?2:1))
    else if(this.fast>=12&&this.level>0)this.level--
    else return false
    this.rest()
    return true
  }
  scale(maximum){
    return Math.max(.8,maximum*[1,.87,.74,.61,.49][this.level])
  }
}
