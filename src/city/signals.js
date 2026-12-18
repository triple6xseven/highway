import {size,wrap,hash} from './atlas.js'

// One city clock drives both opposing heads, brake lamps and traffic.
// North / south has the longer green. Both directions see red before the
// crossing opens. Active corridors repeat at three junctions per world.
export const period=18.6
export const red=6,amber=7,green=8
export const avenues=[[-360,120,2.1],[-240,240,8.2],[-120,-120,12.1],[240,0,1.3]]
const spacing=size/3
export const intersections=[]
for(const [x,centre,delay] of avenues){
  for(const off of [-spacing,0,spacing])intersections.push({x,z:wrap(centre+off),delay})
}
// Night shopping streets and the station approaches have no through traffic.
for(const [x,z] of [[0,120],[0,-240],[120,0],[120,240],[360,-360],[480,-120],[480,120],[720,-600],[840,-840],[960,240]]){
  intersections.push({x,z,delay:period*hash(x*11+z)})
}
export function signalAt(time,delay,across=false){
  const t=time-delay
  const phase=t-period*Math.floor(t/period)
  if(across)return phase<12.15?red:phase<16.42?green:phase<17.86?amber:red
  return phase<9.78?green:phase<11.38?amber:red
}

// A standing launch on the first beat of green is a small free-drive
// reward. Locate the junction only once the driver is actually stopped.
const junctions=new Map(intersections.map(o=>[o.x*4096+o.z,o]))
export class GreenStart{
  count=0
  stop=null
  armed=false
  until=0
  tryAt(g){
    const p=g.player,now=g.trafficFlow.clock
    if(now<this.until)return
    if(p.v>5||p.reverse||p.airborne||p.prototype||g.arena?.active||g.match?.battle?.current||
        g.daily?.status==='running'||g.events?.slalom||g.events?.score||p.tank>.996){
      this.stop=null
      return
    }
    const xx=Math.round(p.x/120)*120,zz=Math.round(p.z/120)*120
    const site=junctions.get(xx*4096+zz)
    if(!site){this.stop=null;return}
    const dx=xx-p.x,dz=zz-p.z,s=Math.sin(p.azimuth),c=Math.cos(p.azimuth)
    const across=Math.abs(dx)>Math.abs(dz)
    const ahead=across?dx*s:-dz*c
    const side=across?-dz*s:-dx*c
    if(ahead<12||ahead>25||side>10||side< -1||Math.max(Math.abs(s),Math.abs(c))<.952){
      this.stop=null
      return
    }
    const state=signalAt(now,site.delay,across)
    if(this.stop!==site||this.warp!==g.warps||this.across!==across){
      if(state!==red||p.v>.48)return
      this.stop=site
      this.warp=g.warps
      this.across=across
      this.armed=false
      this.at=now
      return
    }
    if(!this.armed){
      if(state!==red||p.v>.81){this.stop=null;return}
      if(now-this.at>.34)this.armed=true
      return
    }
    if(state===red){
      if(p.v>.81||p.boost>.35)this.stop=null
      return
    }
    this.stop=null
    if(state!==green)return
    const phase=now-site.delay-(across?12.15:0)
    const since=phase-period*Math.floor(phase/period)
    if(since>.77)return
    if(p.boost>.31&&p.brake<.28){
      p.tank=Math.min(1,p.tank+.16)
      p.empty=false
      this.count++
      this.until=now+3.5
    }else this.stop=site
  }
}

// Every slot has a time at the stop line. The first vehicle queues before
// green, then accelerates, cruises and brakes into the next queue. Others
// are phased to clear the same green on the move. Integrating a trapezoid
// analytically avoids storing bot state or simulating off-screen queues.
const lanes=[-7,-2.8,2.8,7]
const phases=[.55,5.22,7.38,9.02]
export function timetable(){
  const fleet=[],corridors=new Map()
  for(let i=0;i<avenues.length;i++){
    const [road,z,delay]=avenues[i],rows=[]
    corridors.set(road,rows)
    for(let k=0;k<4;k++){
      const lane=lanes[k],dir=lane>0?-1:1,outer=k===0||k===3
      const x=road+lane,leg=(outer?3:2)*period,groups=outer?9:6
      const cars=[]
      rows.push({x,cars})
      const n=outer?16:20
      for(let j=0;j<n;j++){
        const id=fleet.length,seed=id*599+29
        const batch=j%groups,slot=Math.floor(j/groups),queue=slot===0
        const truck=outer&&hash(seed)<.47
        const start=(outer&&slot?6.5:phases[slot])+(hash(seed+1)-.5)*(outer?.83:.44)
        const wait=queue?3.9+hash(seed+2)*1.44:0
        const launch=queue?truck?6.3:4.71:0,brake=queue?truck?5.4:4.32:0
        const length=truck?5.3:2.08
        const speed=dir*spacing/(leg-wait-.5*(launch+brake))
        const car={id,x,truck,width:truck?1.26:.96,length,speed,dir,leg,launch,brake,
          phase:delay+period*batch+start,station:z-dir*(14.5+length),end:leg-wait}
        fleet.push(car)
        cars.push(car)
      }
    }
  }
  return {fleet,corridors}
}
export function lanePosition(car,time){
  const t=time-car.phase
  const span=Math.floor(t/car.leg),within=t-span*car.leg
  let d
  if(within<car.launch)d=.5*car.speed*within*within/car.launch
  else if(within<=car.end-car.brake)d=car.speed*(within-.5*car.launch)
  else {
    const left=Math.max(0,car.end-within)
    d=car.dir*spacing-.5*car.speed*left*left/car.brake
  }
  return car.station+span*car.dir*spacing+d
}
export function laneSpeed(car,time){
  if(!car.brake)return car.speed
  const t=time-car.phase
  const within=t-car.leg*Math.floor(t/car.leg)
  return car.speed*Math.max(0,Math.min(1,within/car.launch,(car.end-within)/car.brake))
}
