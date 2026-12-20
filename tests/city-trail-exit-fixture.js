import {City} from '../src/city/drive.js'
import {angle,clamp,eventById,street,wrap} from '../src/city/atlas.js'
import {lineX} from '../src/city/trails.js'
import {CityChallenges} from '../src/city/challenges.js'
import {localBook} from '../src/city/records.js'

const step=1/120
function pilot(trail){
  const end=trail.z-trail.length
  // Look ahead through the winding crests. On the final approach brake
  // before the crest, then follow a 7 m turn radius onto the cross street.
  const exit=[]
  for(let n=13;n>=7;n-=.5)exit.push([trail.x,end+n])
  for(let n=1;n<=24;n++){
    const a=n*Math.PI/48
    exit.push([trail.x+7*(1-Math.cos(a)),end+7-7*Math.sin(a)])
  }
  for(let n=7.5;n<=58;n+=.5)exit.push([trail.x+n,end])
  let nearest=0
  return p=>{
    const d=wrap(p.z-end),z=end+d
    if(d>11&&!nearest){
      const look=clamp(p.v*.83,12,37)
      const curve=trail.x+(lineX(trail,z-look)-trail.x)*.5
      const x=d>35?curve:trail.x+(curve-trail.x)*clamp((d-11)/24,0,1)
      const bearing=Math.atan2(x-p.x,look)
      const steer=clamp((angle(bearing-p.azimuth)+.22*p.slip)*.985,-.46,.46)
      const cap=trail.id==='orchid'?27:31
      if(d>155)return {throttle:p.v<cap?1:.05,steer,nitro:p.v<19,brake:p.v>34?.33:0}
      const goal=d>34?clamp(Math.sqrt(15.7**2+2*4.8*Math.max(0,d-82)),15.7,cap):
        clamp(Math.sqrt(24+2*5*Math.max(0,d-8)),4.9,15.7)
      return {throttle:p.v<goal?.6:.06,steer,brake:clamp((p.v-goal)*.185,0,.8),nitro:false}
    }
    let distance=Infinity
    for(let i=nearest;i<Math.min(exit.length,nearest+55);i++){
      const d=(exit[i][0]-p.x)**2+(exit[i][1]-z)**2
      if(d<distance){nearest=i;distance=d}
    }
    let j=nearest,arc=0
    const look=clamp(p.v*.5,2.1,4.7)
    for(;j+1<exit.length&&arc<look;j++)
      arc+=Math.hypot(exit[j+1][0]-exit[j][0],exit[j+1][1]-exit[j][1])
    const [tx,tz]=exit[j]
    const bearing=Math.atan2(tx-p.x,z-tz)
    const steer=clamp(angle(bearing-p.azimuth)*1.8+p.slip*.35,-.95,.95)
    const goal=nearest>=57?12:5.25
    return {steer,throttle:clamp((goal-p.v)*.17+.12,.02,.46),brake:clamp((p.v-goal)*.17,0,.75),nitro:false}
  }
}

// Use the same authored stop, body and inputs as the game. Do not assign
// pose, fuel, tyres, collisions or result state to make the replay pass.
export function driveTrailExit(id,{seed=1,variant=28,preset='sport'}={}){
  const stop=eventById[id]
  if(!stop?.trail)throw new Error('Unknown City trail: '+id)
  const {trail}=stop
  const city=new City(seed,variant,preset),p=city.player,book=localBook(null)
  city.events=new CityChallenges(book,'Trail acceptance',true,()=>{})
  if(!city.travel(id))throw new Error('Could not travel to '+id)
  const start={x:p.x,z:p.z,azimuth:p.azimuth,speed:p.v},drive=pilot(trail)
  const end=trail.z-trail.length
  let peakAir=0,flightStarts=0,dirtDistance=0,dirtGripSum=0,dirtTicks=0,
    pavedDistance=0,pavedGripSum=0,pavedTicks=0,maxTurnOffset=0,
    wasAirborne=false,onExit=false,steps=0,reached=false
  for(;steps<62/step&&!city.hits;steps++){
    const previous=p.s
    city.step(step,drive(p))
    const offset=Math.abs(wrap(p.z-end))
    if(p.loose>.9&&!p.airborne){
      dirtDistance+=p.s-previous
      dirtGripSum+=city.surface.grip
      dirtTicks++
    }
    if(!onExit&&offset<=9&&!p.loose&&!p.airborne)onExit=true
    if(onExit)maxTurnOffset=Math.max(maxTurnOffset,offset)
    if(onExit&&p.x>trail.x+15&&offset<3&&!p.loose&&!p.airborne){
      pavedDistance+=p.s-previous
      pavedGripSum+=city.surface.grip
      pavedTicks++
    }
    if(p.airborne&&!wasAirborne)flightStarts++
    wasAirborne=p.airborne
    peakAir=Math.max(peakAir,p.airY)
    if(p.x>trail.x+40&&offset<2&&p.v>7){reached=true;break}
  }
  return {start,reached,found:book.found.has(id),hits:city.hits,steps,peakAir,flightStarts,
    dirtDistance,dirtGrip:dirtGripSum/Math.max(1,dirtTicks),pavedDistance,
    pavedGrip:pavedGripSum/Math.max(1,pavedTicks),maxTurnOffset,
    exit:{x:p.x,z:p.z,roadOffset:street(p.x,p.z),loose:p.loose,airborne:p.airborne,speed:p.v}}
}
