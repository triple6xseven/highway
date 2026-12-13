// The ribbon supports forward travel. Resolve the impact normal in road
// coordinates and dissipate yaw momentum before rejoining the lane.
export function settleImpact(p){
  const heading=Math.atan2(p.vx,Math.max(1,p.v))
  p.heading=heading
  p.slip=0
  p.yaw=heading
  p.dynamics.yawRate=0
}
export function trafficOverlap(dx,dz,c,s){
  const a=Math.abs(s),b=Math.abs(c)
  return Math.abs(dx)<.93+.94*b+2.11*a&&Math.abs(dz)<2.06+2.11*b+.94*a&&
    Math.abs(dx*c-dz*s)<.94+.93*b+2.06*a&&Math.abs(dx*s+dz*c)<2.11+2.06*b+.93*a
}
