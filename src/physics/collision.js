// The ribbon supports forward travel. Resolve the impact normal in road
// coordinates and dissipate yaw momentum before rejoining the lane.
export function settleImpact(p){
  const heading=Math.atan2(p.vx,Math.max(1,p.v))
  p.heading=heading
  p.slip=0
  p.yaw=heading
  p.dynamics.yawRate=0
  if(p.dynamics.deflection!=null)p.dynamics.frontFlex=p.dynamics.rearFlex=0
}
export function trafficOverlap(dx,dz,c,s){
  const a=Math.abs(s),b=Math.abs(c)
  return Math.abs(dx)<.93+.94*b+2.11*a&&Math.abs(dz)<2.06+2.11*b+.94*a&&
    Math.abs(dx*c-dz*s)<.94+.93*b+2.06*a&&Math.abs(dx*s+dz*c)<2.11+2.06*b+.93*a
}

// The same rounded footprint protects every kit, including a turned
// splitter, rear fins and the wide front arches. Cosmetic parts do not
// change either handling or the distance used for the wall bonus.
const radius=.36,width=.90,length=2.17
export const railReach=(c,s)=>radius+width*Math.abs(c)+length*Math.abs(s)

// A rounded body meets the mountain rail at a bumper or along the sill.
// Resolve normal and friction impulses at the point of contact. The centre
// velocity and yaw momentum change together. Never assign a new body angle.
const corridor={min:0,max:0,lane:0}
export function railContact(race,fromX=race.player.x){
  const p=race.player,d=p.dynamics
  let side=Math.sign(p.x)
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  const extent=railReach(c,s)
  let depth=Math.abs(p.x)+extent-race.course.halfWidth
  if(race.course.divided){
    // Use the corridor occupied immediately before integration. A large
    // lateral velocity cannot cross a median by selecting a different lane
    // at the end of the same step. At the pointed fork the previous side
    // selects the nearer corridor, consistently in both travel directions.
    const {min,max}=race.course.corridorBounds(p.s,fromX,corridor)
    const left=min+extent-p.x,right=p.x+extent-max
    side=left>right?-1:1
    depth=Math.max(left,right)
  }
  p.railGap=Math.max(0,-depth)
  if(depth<0)return false
  const {mass,inertia}=race.setup
  const inv=1/mass
  // At parallel contact the patch spans the whole sill. Move the centre
  // of pressure continuously toward the arriving corner as the car turns.
  const forward=length*side*s/Math.sqrt(s*s+.0019)
  const across=width*side*c/Math.sqrt(c*c+.0019)
  const arm=forward*c-across*s
  const reach=side*extent
  const omega=d.yawRate-race.curvature*p.v/Math.max(.5,1-race.curvature*p.x)
  const approach=Math.max(0,side*(p.vx+arm*omega))
  const bounce=.055+.19*approach/(approach+7)
  const j=(1+bounce)*approach/(inv+arm*arm/inertia)
  p.vx-=side*j*inv
  d.yawRate-=side*arm*j/inertia
  const glide=p.v-reach*d.yawRate
  const limit=j*.22
  const drag=Math.max(-limit,Math.min(limit,glide/(inv+reach*reach/inertia)))
  p.v=Math.max(0,p.v-drag*inv)
  d.yawRate+=reach*drag/inertia
  // Penetration correction is purely geometric. Do not bounce again during
  // a sustained scrape or kick the car a fixed distance away from the rail.
  p.x-=side*depth
  p.heading=Math.atan2(p.vx,p.v)
  p.slip=Math.atan2(Math.sin(p.yaw-p.heading),Math.cos(p.yaw-p.heading))
  d.longitudinal=p.v*c+p.vx*s
  d.lateral=p.vx*c-p.v*s
  if(race.cooldown<=0){
    race.hits++
    p.impactSpeed=approach
    p.impact=race.impactPeak=Math.min(1,.08+approach*.074)
    race.resetChain()
  }
  p.rollRate+=side*Math.min(.92,j*inv*.072)
  p.pitchRate-=Math.max(-.62,Math.min(.62,drag*inv*.11))
  race.cooldown=.62
  return true
}
