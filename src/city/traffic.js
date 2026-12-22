import {roadPulse} from './curbs.js'
import {slots,parked,parkedWidth,parkedLength,parkedHidden} from './parked.js'
import {elevation,wrap} from './atlas.js'
import {lanePosition,laneSpeed,timetable} from './signals.js'

const {fleet,corridors}=timetable()
const playerWidth=.88,playerLength=1.88
function parkedOverlap(x,z,c,s,a,b,width,length,crossWidth,crossLength){
  return Math.abs(x*b-z*a)<=width&&Math.abs(x*a+z*b)<=length&&
    Math.abs(c*x+s*z)<=crossWidth&&Math.abs(s*x-c*z)<=crossLength
}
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

// A car never leaves its lane or exceeds its timetable's cruise speed. Keep
// a conservative list for a short sweep, then evaluate the exact position and
// speed in timetable order at the caller's current time. Rendering and contact
// each own a window; neither borrows the other's radius, clock or player.
const windowTravel=12,windowSeconds=.4
const fastest=Math.max(...fleet.map(car=>Math.abs(car.speed)))
const sweep=windowTravel+windowSeconds*fastest+.001
export class TrafficWindow{
  cars=[]
  time=-Infinity
  collect=car=>this.cars.push(car)
  within(p,time,range,visit){
    if(range>this.range||Math.abs(time-this.time)>windowSeconds||
       Math.abs(wrap(p.x-this.x))>windowTravel||Math.abs(wrap(p.z-this.z))>windowTravel){
      this.time=time
      this.range=range
      this.x=p.x
      this.z=p.z
      this.cars.length=0
      visitTraffic(p,time,range+sweep,this.collect)
    }
    for(const car of this.cars){
      if(Math.abs(wrap(car.x-p.x))>range)continue
      const gap=wrap(lanePosition(car,time)-p.z)
      if(Math.abs(gap)<=range)visit(car,p.z+gap,gap,laneSpeed(car,time))
    }
  }
}

export class TrafficContactWindow extends TrafficWindow{
  visit(p,time,visit){this.within(p,time,16,visit)}
}

export class TrafficPasses{
  contacts=new TrafficContactWindow()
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
    const halfX=playerWidth*Math.abs(c)+playerLength*Math.abs(s)
    const halfZ=playerLength*Math.abs(c)+playerWidth*Math.abs(s)
    const stepX=wrap(p.x-x),stepZ=wrap(p.z-z)
    const moving=stepX*stepX+stepZ*stepZ>.25*dt*dt
    for(const {m,cars} of slots){
      if(Math.abs(wrap(p.x-m.x))>28||Math.abs(wrap(p.z-m.z))>42)continue
      for(const car of cars){
        if(parkedHidden(this,car.id)||Math.abs(p.altitude-car.y)>1.45)continue
        const dx=wrap(car.x-p.x),dz=wrap(car.z-p.z)
        if(Math.abs(dx)>5||Math.abs(dz)>5)continue
        const a=Math.sin(car.angle),b=Math.cos(car.angle)
        const dot=Math.abs(c*b-s*a),cross=Math.abs(s*b+c*a)
        const width=parkedWidth+playerWidth*dot+playerLength*cross
        const length=parkedLength+playerWidth*cross+playerLength*dot
        const crossWidth=playerWidth+parkedWidth*dot+parkedLength*cross
        const crossLength=playerLength+parkedWidth*cross+parkedLength*dot
        if(!parkedOverlap(dx,dz,c,s,a,b,width,length,crossWidth,crossLength))continue
        if(parkedOverlap(dx+stepX,dz+stepZ,c,s,a,b,width,length,crossWidth,crossLength)){
          // A parked/teleported driver cannot trigger a new explosion.
          // If this bay was hit already, wait for the occupying driver.
          if(this.parkedUntil[car.id])this.parkedUntil[car.id]=t+.25
          continue
        }
        if(!moving)continue
        this.parkedUntil[car.id]=t+7
        this.explode(fleet.length+car.id,car.x,car.y,car.z,0)
        this.jolt(p,c*dx+s*dz,Math.hypot(p.mx,p.mz),false)
      }
    }
    this.contacts.visit(p,t,(car,at,dz,speed)=>{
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
