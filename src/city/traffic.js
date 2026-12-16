import {slots,parked} from './parked.js'
import {elevation,hash,size,wrap} from './atlas.js'

// Global, periodic lane schedules. Joining a room mid-ride produces the
// same vehicles without updating, transmitting or saving a fleet of bots.
const roads=[-360,-240,-120,240]
const lanes=[-7,-2.8,2.8,7]
const fleet=[]
const corridors=new Map(roads.map(road=>[road,lanes.map(lane=>({x:road+lane,cars:[]}))]))
for(const road of roads)for(let l=0;l<lanes.length;l++){
  const lane=lanes[l],dir=lane>0?-1:1
  const base=l===0||l===3?11:13,space=1440/base
  const count=Math.round(size/space)
  const offset=roads.indexOf(road)*48+[0,11,24,37][l]
  const speed=dir*(l===0||l===3?12.5:19)
  for(let i=0;i<count;i++){
    const id=fleet.length
    const seed=i<base?offset+i:192+id
    const truck=(l===0||l===3)&&hash(seed*81+29)<.47
    // Preserve the inner loop schedule and fill the added 720 metres.
    const raw=i*space+hash(seed*37+28)*space*.61+(l%2?54:0)+(road===240?14:road*.31)
    const phase=i<base?raw-1440*Math.floor((raw+720)/1440):
      720+(i-base+.35+.3*hash(seed*37+28))*(size-1440)/(count-base)
    const car={id,x:road+lane,phase,speed,truck,width:truck?1.26:.96,length:truck?5.3:2.08}
    fleet.push(car)
    corridors.get(road)[l].cars.push(car)
  }
}
export function visitTraffic(p,time,range,visit){
  for(const [road,rows] of corridors){
    if(Math.abs(wrap(road-p.x))>range+7)continue
    for(const {x,cars} of rows){
      if(Math.abs(wrap(x-p.x))>range)continue
      for(const car of cars){
        const gap=wrap(car.phase+car.speed*time-p.z)
        if(Math.abs(gap)<=range)visit(car,p.z+gap,gap)
      }
    }
  }
}

export class TrafficPasses{
  combo=0
  until=0
  reward=0
  serial=0
  last=new Float64Array(fleet.length).fill(-100)
  clock=0
  bursts=[]
  destroyed=0
  hiddenUntil=new Float64Array(fleet.length)
  parkedUntil=new Float64Array(parked.length)
  explode(id,x,y,z,speed){
    this.combo=0
    this.destroyed++
    if(this.bursts.length===6)this.bursts.shift()
    this.bursts.push({id,x,y,z,at:this.clock,speed})
  }
  update(game,x,z,dt){
    const p=game.player,t=this.clock
    if(t>=this.until)this.combo=0
    while(this.bursts.length&&t-this.bursts[0].at>1.3)this.bursts.shift()
    const heading=p.azimuth,c=Math.cos(heading),s=Math.sin(heading)
    const halfX=.88*Math.abs(c)+1.88*Math.abs(s)
    const halfZ=1.88*Math.abs(c)+.88*Math.abs(s)
    for(const {m,cars} of slots){
      if(Math.abs(p.x-m.x)>28||Math.abs(p.z-m.z)>42)continue
      for(const car of cars){
        if(t<this.parkedUntil[car.id]||Math.abs(p.altitude-car.y)>1.45)continue
        const x=car.x-p.x,z=car.z-p.z
        if(Math.abs(x)>5||Math.abs(z)>5)continue
        const a=Math.sin(car.angle),b=Math.cos(car.angle)
        const dot=Math.abs(c*b-s*a),cross=Math.abs(s*b+c*a)
        if(Math.abs(x*b-z*a)>1+.88*dot+1.88*cross||Math.abs(x*a+z*b)>2.1+.88*cross+1.88*dot||
           Math.abs(c*x+s*z)>.88+dot+2.1*cross||Math.abs(s*x-c*z)>1.88+cross+2.1*dot)continue
        if(this.parkedUntil[car.id]&&t-this.parkedUntil[car.id]<.05){
          // Keep the wreck hidden until the player clears the parking bay.
          this.parkedUntil[car.id]=t+.25
          continue
        }
        this.parkedUntil[car.id]=t+7
        this.explode(fleet.length+car.id,car.x,car.y,car.z,0)
      }
    }
    visitTraffic(p,t,16,(car,at,dz)=>{
      if(t<this.hiddenUntil[car.id])return
      const dx=wrap(car.x-p.x),ground=elevation(car.x,at)
      if(p.altitude>ground+(car.truck?3.4:1.55)||p.altitude+.9<ground)return
      const clearance=Math.abs(dx)-car.width-halfX
      const overlap=car.length+halfZ-Math.abs(dz)
      if(clearance<0&&overlap>0){
        // Keep the clean-pass reward separate from breaking traffic.
        this.combo=0
        this.last[car.id]=t
        this.hiddenUntil[car.id]=t+7
        this.explode(car.id,car.x,ground,at,car.speed)
        return
      }
      const before=wrap(at-car.speed*dt-z)
      const sameDirection=p.mz*car.speed>0
      const limit=sameDirection?1.12:.60
      if(before*dz>0||before===dz||clearance<.03||clearance>limit||
        p.v<16||Math.abs(p.mz-car.speed)<6||p.invulnerable>0||t-this.last[car.id]<9)return
      this.last[car.id]=t
      this.combo=Math.min(20,this.combo+1)
      this.until=t+6.5
      this.reward=Math.min(26,11+3*this.combo)
      this.serial++
      p.closePasses++
      p.tank=Math.min(1,p.tank+this.reward/100)
      if(p.tank>=.14)p.empty=false
    })
  }
}
