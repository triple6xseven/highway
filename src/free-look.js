// The camera consumes its own pointer and the right stick. No camera
// operation writes to the driver, physics inputs or a remote pose.
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high))
const tau=Math.PI*2
const wrap=x=>x-tau*Math.floor((x+Math.PI)/tau)
const ease=t=>t*t*(3-2*t)
const axis=x=>x*(.58+.42*Math.abs(x))
const valid=(value,low,high,initial)=>Number.isFinite(value)&&value>=low&&value<=high?value:initial

export function lookSettings(saved){
  saved.lookRate=valid(saved.lookRate,40,180,100)
  saved.dragRate=valid(saved.dragRate,40,180,100)
  saved.lookDelay=valid(saved.lookDelay,0,5,.4)
  saved.lookReturn=saved.lookReturn!==false
  saved.padLook=saved.padLook!==false
  saved.padLookDead=valid(saved.padLookDead,0,45,16)
  return saved
}

export class FreeLook{
  constructor(saved={}){
    this.settings=lookSettings(saved)
    this.clear()
  }
  clear(){
    this.id=null
    this.yaw=this.pitch=this.horizontal=this.vertical=this.hold=0
    this.driven=this.home=false
    this.limit=Math.PI
  }
  center(){
    this.horizontal=this.vertical=this.hold=0
    this.home=true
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
    this.home=false
    return true
  }
  turn(dx,dy){
    // Use the short arc across the rear seam, without accumulating turns.
    // On the highway the target stops at the shoulder, so the first
    // motion in the other direction works immediately even after a hold.
    const dest=this.horizontal+dx
    this.horizontal=this.limit===Math.PI?wrap(dest):clamp(dest,-this.limit,this.limit)
    this.vertical=clamp(this.vertical+dy,-.17,.54)
    this.driven=true
    this.home=false
    this.hold=this.settings.lookDelay
  }
  move(id,x,y){
    if(this.id!==id)return
    const scale=this.settings.dragRate*.01
    this.turn((this.x-x)*6.45*scale/this.scale,(this.y-y)*1.46*scale/this.height)
    this.x=x
    this.y=y
  }
  stick(x,y,dt){
    if(this.id!==null||(!x&&!y))return
    const step=Math.min(.06,dt)*this.settings.lookRate*.01
    if(!this.driven&&this.home){
      this.horizontal=this.yaw
      this.vertical=this.pitch
    }
    this.turn(axis(x)*6.32*step,-axis(y)*1.74*step)
  }
  release(id){
    if(this.id!==id)return
    this.id=null
    this.hold=this.settings.lookDelay
  }
  tick(dt,quiet=false,speed=0,interior=false){
    // External cameras can orbit below 43 km/h. Blend the travel envelope
    // to 84 degrees either side by 97 km/h. Interior views stay in the seat.
    const fullOrbit=this.limit===Math.PI
    const t=ease(clamp((Math.abs(speed)-12)/15,0,1))
    this.limit=interior?1.82:Math.PI-(Math.PI-1.465)*t
    if(!this.yaw&&!this.pitch&&!this.horizontal&&!this.vertical){
      this.driven=false
      return null
    }
    if(this.id===null&&!this.driven&&this.settings.lookReturn&&(this.hold-=dt)<=0)this.center()
    this.driven=false
    // If acceleration catches the very frame that crosses the seam,
    // start the return on the current shoulder, never whip through 360°.
    if(fullOrbit&&this.limit<Math.PI&&Math.abs(this.horizontal-this.yaw)>Math.PI)this.horizontal=this.yaw
    this.horizontal=clamp(this.horizontal,-this.limit,this.limit)
    const gain=-Math.expm1(-dt*(this.home?(quiet?6.6:10.4):(quiet?19:31)))
    const delta=this.horizontal-this.yaw
    // A clipped view must return through the windscreen. Only a full
    // orbit can cross the back seam without switching to the other side.
    this.yaw=wrap(this.yaw+(this.limit===Math.PI?wrap(delta):delta)*gain)
    this.pitch+=(this.vertical-this.pitch)*gain
    if(this.home&&Math.abs(this.yaw)+Math.abs(this.pitch)<.0008){this.clear();return null}
    return this
  }
}
