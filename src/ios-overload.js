// Use raw animation callback gaps, not FPS after intentional pacing skips.
// One isolated late callback is not enough to stop a drive.
export class IOSOverload {
  lastLong=-Infinity
  slowFor=0
  slowFrames=0

  reset(){
    this.lastLong=-Infinity
    this.slowFor=this.slowFrames=0
  }

  sample(now,gap){
    if(!Number.isFinite(now)||!Number.isFinite(gap)||gap<0){this.reset();return false}
    if(gap>=500){
      if(now-this.lastLong<=6000)return true
      this.lastLong=now
    }
    if(gap<120){
      this.slowFor=Math.max(0,this.slowFor-gap)
      if(this.slowFor===0)this.slowFrames=0
      return false
    }
    this.slowFrames++
    this.slowFor+=Math.min(gap,250)
    return this.slowFrames>=5&&this.slowFor>=1100
  }
}
