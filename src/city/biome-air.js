// One particle layer can span a seam. Blend both contributors rather
// than changing its entire colour and velocity when the weights cross.
export class BiomeAir {
  color=[0,0,0]
  phase=0
  clock=null
  begin(){
    this.weight=this.fade=this.drift=this.flicker=0
    this.color.fill(0)
  }
  add(weight,r,g,b,drift,flicker){
    if(weight<=0)return
    this.weight+=weight
    this.fade=Math.max(this.fade,weight)
    this.color[0]+=r*weight
    this.color[1]+=g*weight
    this.color[2]+=b*weight
    this.drift+=drift*weight
    this.flicker+=flicker*weight
  }
  update(clock){
    const was=this.clock
    this.clock=clock
    if(!this.weight)return
    const scale=1/this.weight
    for(let i=0;i<3;i++)this.color[i]*=scale
    this.drift*=scale
    this.flicker*=scale
    // Integrate distance, not time × current speed: changing from falling
    // snow to drifting spores must not teleport the existing particles.
    const delta=was===null?clock:Math.max(0,Math.min(.1,clock-was))
    this.phase=((this.phase+delta*this.drift)%24+24)%24
  }
}
