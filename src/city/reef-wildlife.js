// Fixed open-water pockets inside the reef blocks. Each centre is halfway
// between both the north/south and east/west streets. The swim loop, tail
// stroke and body fit inside that block, not just the creature's origin.
const tau=2*Math.PI
const paths=rows=>Object.freeze(rows.map(([x,z,y,scale,rx,rz,phase,period])=>
  Object.freeze({x,z,y,scale,rx,rz,phase,period})))

export const whalePockets=paths([
  [-180,-1140,30,2.38,11,9,.25,82],
  [  60, -900,24,2.40,12,10,1.4,78],
  [ -60, -780,30,2.32,11,10,2.8,87],
  [ 180, -660,29,1.75,13,11,1.1,62],
  [-300, -540,23,2.28,12,10,4.7,79],
  [ 180, -420,25,1.85,13,10,3.8,72]
])

export const mantaPockets=paths([
  [  60,-1020,19,3,11,10,1.6,46],
  [-60,-1020,28,1.86,12,11,3.9,39],
  [ 180,-1020,18,1.26,13,12,2.8,40],
  [-180, -780,27,1.86,12,10,.5,39],
  [  60, -780,27,1.55,11,10,4.9,43],
  [ -60, -540,31,1.26,13,10,1.3,40],
  [ 180, -780,26,2.82,11,10,5.6,48]
])

export function reefSwim(pocket,time,out){
  const turn=pocket.phase+tau*(time%pocket.period)/pocket.period
  const c=Math.cos(turn),s=Math.sin(turn)
  out.x=pocket.x+pocket.rx*c
  out.y=pocket.y+1.25*Math.sin(2*turn)
  out.z=pocket.z+pocket.rz*s
  // The whale faces +X. The Blender manta instead faces -Z.
  out.yaw=Math.atan2(-pocket.rz*c,-pocket.rx*s)
  out.roll=.058*c
  out.pitch=.052*s
  return out
}
