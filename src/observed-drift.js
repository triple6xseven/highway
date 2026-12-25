// A reverse trajectory is not a drift by itself. Compare independently
// observed motion direction and chassis yaw on the shortest circular arc.
export function foldSlip(angle){
  return Math.abs(angle)>Math.PI*.5?angle-Math.sign(angle)*Math.PI:angle
}
export function directionSlip(yaw,heading){
  const delta=yaw-heading
  return foldSlip(Math.abs(delta)<=Math.PI?delta:Math.atan2(Math.sin(delta),Math.cos(delta)))
}
