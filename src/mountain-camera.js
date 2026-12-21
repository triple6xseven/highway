// Shared framing for the ribbon and the free-driving pass. Units are
// metres in the local road frame. A wider cockpit has its own eye point.
export const mountainSpan=aspect=>aspect<.94?Math.max(1.18,.715/aspect):1
export const mountainDepth=(close,portrait,high,split,comfort,boost,air)=>
  (close?(portrait?6.1:5.15):portrait?8.97:7.91)+(high?(close?1.65:1.14):0)+(split&&close?.72:0)+comfort*(boost*.58+air*.27)
// The stock Skyfin has uninterrupted wing shelves. On level ground, the
// ray to the road 15m ahead should pass above their forward, upper edge.
// Only add the missing height: tall portrait eyes need no correction.
export const stockRackLift=(depth,eye)=>Math.max(0,2.90*(15+depth)/(15+2.10)-eye)
export function mountainZoom(slip,speed,power,flow,land,comfort){
  if(!comfort)return 1.086
  // Open the lens into a committed slide, not on each tiny correction.
  // The squared chord stays smooth through countersteer and the ±π wrap.
  const chord2=2*(1-Math.cos(slip))
  const slide=.072*chord2/(.22+chord2)
  return 1.086+comfort*(slide+speed*.137+power*.116+flow*.032-land*.07)
}
export const mountainYaw=(heading,slip,bend)=>heading*.28+Math.sin(slip)*.075+bend*.57

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
const chaseDamp=(from,to,rate,dt)=>from+(to-from)*-Math.expm1(-rate*dt)
const chasePace=speed=>smooth(10,39,speed)
// No extra route query when the camera is parked or easing to rest.
export const mountainChaseDistance=speed=>speed>10?20+18*chasePace(speed):0

export const mountainChaseAllowed=(course,view,aspect,comfort,viewport,look,rear,studio,race)=>
  !!(course&&view==='chase'&&aspect>=1.15&&comfort&&!viewport&&!look&&!rear&&!studio&&
    !race.match&&!race.openLAN&&!race.localRiders?.length&&!race.cinematic)

// A second, slower aim for the wide Chase only. The existing camera owns
// body yaw and glance; this offset predicts the road, not the driver's
// steering. It never follows a broadside skid as if it were the new road.
export class MountainChaseLead {
  yaw=0
  shoulder=0
  opening=0
  reset(){this.yaw=this.shoulder=this.opening=0}
  update(heading,station,headingNow,nearBend,speed,slip,dt,reset){
    if(reset){this.reset();return}
    const ahead=mountainChaseDistance(speed)
    const beyond=ahead?heading(station+ahead)-headingNow-nearBend:0
    this.preview(beyond,speed,slip,dt)
  }
  preview(beyond,speed,slip,dt){
    dt=clamp(dt,0,.1)
    const pace=chasePace(speed)
    const slide=1-.70*smooth(.28,1.31,Math.abs(slip))
    const aim=clamp(beyond*.43,-.151,.151)*pace*slide
    this.yaw=chaseDamp(this.yaw,aim,8.2,dt)
    this.shoulder=chaseDamp(this.shoulder,-2.14*aim,5.25,dt)
    this.opening=chaseDamp(this.opening,pace,4.1,dt)
  }
}

// Keep most of the world horizon stable even when the ride deck rolls much
// farther under the tyres. View switches/warps cannot retain an old lean.
export class OrbitalHorizonLean {
  roll=0
  reset(){this.roll=0}
  update(bank,dt,reset,seated,rear,reduced,look=0){
    if(reduced){this.reset();return 0}
    const facing=rear?-1:Math.cos(look)
    const cap=seated?.145:.105
    const target=clamp(bank*facing*(seated?.39:.30),-cap,cap)
    if(reset)this.roll=target
    else this.roll=chaseDamp(this.roll,target,5.3,clamp(dt,0,.1))
    return this.roll
  }
}
