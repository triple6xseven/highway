import { belowDeck } from './arcade-track.js'
import { thumbSteer } from './input.js'
import { unavailableRoadDriver } from './ride-contact.js'

// An assist remembers one lane per live race, never a reference to a past
// session or a traffic object recycled by the procedural road.
const pilots=new WeakMap()
const centre=i=>(i-3.5)*3.8
const lane=x=>Math.max(0,Math.min(7,Math.round(x/3.8+3.5)))
const cruise=47

function obstacle(race,index,now){
  if(index>=0){
    const car=race.traffic[index]
    return race.ramps&&race.player.crestLoad!==undefined&&belowDeck(car)?null:car
  }
  const match=race.match
  const driver=index===-1?match:match.extras[-index-2]
  return unavailableRoadDriver(driver,now)?null:driver.previous?.car
}

function plan(race,memory,first,now){
  const p=race.player
  const from=lane(p.x)
  const speed=p.v
  // Check all streams before a lane change. Look farther ahead in the
  // destination lane than on the short crossing through the next lane.
  let score=-Infinity,choice=from
  for(let dest=Math.max(0,from-2);dest<=Math.min(7,from+2);dest++){
    const target=centre(dest)
    const min=Math.min(p.x,target)-2.15,max=Math.max(p.x,target)+2.15
    const length=Math.abs(target-p.x)
    const span=length/6.6+.24
    let clear=4
    for(let i=first;i<race.traffic.length;i++){
      const car=obstacle(race,i,now)
      if(!car||car.alive===false)continue
      if(car.x<min||car.x>max)continue
      const d=car.s-p.s
      const closing=speed-car.v
      const distance=Math.abs(car.x-p.x)
      const enter=distance<2.15?0:Math.max(.09,(distance-2.15)/8+.15)
      const crossing=d-enter*closing
      if(Math.abs(car.x-target)<2.15){
        // A vehicle further back may catch the car while it merges.
        if(crossing<0){
          if(crossing>-6||crossing-Math.min(0,closing)*(span+.36)>-6)clear=-5
          continue
        }
        const reserve=(crossing-7)/Math.max(1,closing+Math.max(0,Math.min(7,cruise-speed)))
        clear=Math.min(clear,reserve+enter)
        if(crossing<5.4)clear=-5
      }else{
        const leave=(distance+2.15)/7.6+.24
        const departure=d-leave*closing
        if(Math.max(crossing,departure)>-5.8&&Math.min(crossing,departure)<5.8)clear=-5
      }
    }
    const preference=clear-length*.195+(dest===memory.lane?.52:0)-Math.abs(dest-3.5)*.084
    if(preference>score){score=preference;choice=dest}
  }
  memory.lane=choice
}

// The driver keeps steering authority over lane choice. In the two other
// modes Auto only holds the throttle. A real brake command always wins.
export function assist(race,state,arcade,slide){
  if(state.brake)return
  state.boost=true
  if(!arcade||slide)return
  const p=race.player
  let memory=pilots.get(race)
  if(!memory){
    memory={lane:lane(p.x),planAt:0,last:race.time}
    pilots.set(race,memory)
  }
  const time=race.time
  if(Math.abs(state.steer)>.012||time-memory.last>.28||time<memory.last){
    memory.lane=lane(p.x+.16*p.vx)
    memory.planAt=time
    memory.last=time
    if(Math.abs(state.steer)>.012)return
  }
  memory.last=time
  // Include a waiting driver in gap checks only when the cars can touch.
  // Never add a remote vehicle to the shared traffic pool.
  const first=race.match?.contact?-1-(race.match.extras?.length??0):0
  const now=first<0?performance.now():0
  if(time>=memory.planAt&&!p.airborne){
    plan(race,memory,first,now)
    memory.planAt=time+.125
  }
  const target=centre(memory.lane)
  state.steer=thumbSteer(target,p)
  if(state.nitro)return
  // Don't pin the accelerator against a pack. Ease off first and brake
  // only if the closing distance is shorter than the stopping margin.
  let gas=p.v<cruise
  for(let i=first;i<race.traffic.length;i++){
    const car=obstacle(race,i,now)
    if(!car||car.alive===false)continue
    const d=car.s-p.s
    if(d<0||d>100)continue
    if(Math.abs(car.x-target)>2.15&&Math.abs(car.x-p.x)>2.15)continue
    const closing=Math.max(0,p.v-car.v)
    const safety=7+closing*.28+closing*closing/34
    if(d<safety+5)gas=false
    if(d<safety&&closing>.4&&!p.airborne)state.brake=true
  }
  state.boost=gas
}
