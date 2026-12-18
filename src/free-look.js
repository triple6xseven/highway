// Render-only. The camera pointer and driving contacts have different
// owners, so lifting the camera finger never lets go of steering or gas.
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high))
export class FreeLook{
  constructor(){this.clear()}
  clear(){
    this.id=null
    this.yaw=this.pitch=this.horizontal=this.vertical=this.hold=0
  }
  begin(id,x,y,width,height){
    if(this.id!==null||width<1||height<1)return false
    this.id=id
    this.scale=Math.min(width,height*1.6)
    this.height=height
    this.x=x
    this.y=y
    this.horizontal=this.yaw
    this.vertical=this.pitch
    return true
  }
  move(id,x,y){
    if(this.id!==id)return
    this.horizontal=clamp(this.horizontal+(this.x-x)*5.35/this.scale,-Math.PI,Math.PI)
    this.vertical=clamp(this.vertical+(this.y-y)*1.3/this.height,-.17,.54)
    this.x=x
    this.y=y
  }
  stick(x,y,dt){
    if(this.id!==null||(!x&&!y))return
    const step=Math.min(.06,dt)
    this.horizontal=clamp(this.horizontal+x*Math.abs(x)*4.8*step,-Math.PI,Math.PI)
    this.vertical=clamp(this.vertical-y*Math.abs(y)*1.44*step,-.17,.54)
    this.hold=.26
  }
  release(id){
    if(this.id!==id)return
    this.id=null
    this.hold=.16
  }
  tick(dt,quiet=false){
    if(!this.yaw&&!this.pitch&&!this.horizontal&&!this.vertical)return null
    if(this.id===null&&(this.hold-=dt)<=0)this.horizontal=this.vertical=0
    const returning=this.id===null&&this.hold<=0
    const gain=1-Math.exp(-dt*(returning?(quiet?6:8.5):19))
    this.yaw+=(this.horizontal-this.yaw)*gain
    this.pitch+=(this.vertical-this.pitch)*gain
    if(returning&&Math.abs(this.yaw)+Math.abs(this.pitch)<.0008){this.clear();return null}
    return this
  }
}
