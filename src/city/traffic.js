import {roadPulse} from './curbs.js'
import {slots,parked} from './parked.js'
import {elevation,wrap} from './atlas.js'
import {lanePosition,laneSpeed,timetable} from './signals.js'

const {fleet,corridors}=timetable()
export function visitTraffic(p,time,range,visit){
  for(const [road,rows] of corridors){
    if(Math.abs(wrap(road-p.x))>range+7)continue
    for(const {x,cars} of rows){
      if(Math.abs(wrap(x-p.x))>range)continue
      for(const car of cars){
        const gap=wrap(lanePosition(car,time)-p.z)
        if(Math.abs(gap)<=range)visit(car,p.z+gap,gap,laneSpeed(car,time))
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
  // Debris buffets the suspension. A front corner hit rolls to the
  // opposite side. Parked cars and slow overtakes produce smaller knocks.
  jolt(p,side,relative,truck){
    if(relative<2.5||p.airborne||!p.dynamics)return
    const force=Math.min(1,relative/43)*(truck?1.32:.89)
    const bias=Math.max(-1,Math.min(1,side*.71))
    p.pitchRate-=.12*force
    p.rollRate+=.26*force*bias
    p.dynamics.heaveRate-=.31*force
    roadPulse(p,-1.28*force,-1.13*force*bias)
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
        this.jolt(p,c*x+s*z,Math.hypot(p.mx,p.mz),false)
      }
    }
    visitTraffic(p,t,16,(car,at,dz,speed)=>{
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
        this.explode(car.id,car.x,ground,at,speed)
        this.jolt(p,c*dx+s*dz,Math.hypot(p.mx,p.mz-speed),car.truck)
        return
      }
      const before=wrap(at-speed*dt-z)
      const sameDirection=p.mz*car.dir>0
      const limit=sameDirection?1.12:.60
      if(before*dz>0||before===dz||clearance<.03||clearance>limit||
        p.v<16||Math.abs(p.mz-speed)<6||p.invulnerable>0||t-this.last[car.id]<9)return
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
