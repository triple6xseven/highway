// An input-only test driver. It follows the upcoming bend by steering and
// operating the pedals. It cannot change the car pose, velocity or grip.
export function followRoad(race,curvature,target=16) {
  const p=race.player,d=p.dynamics
  const pro=race.handling==='pro'
  const k=curvature(p.s+5)
  const turn=k*p.v*p.v-.92*p.x-2.9*p.vx
  const angle=turn*race.setup.wheelbase/Math.max(100,p.v**2)
  const scale=(pro?.965:.86)*(1-(pro?.74:.91)*p.v**2/(135+p.v**2))
  const steering=(angle+(p.slip+.13*d.yawRate)*(pro?.1:.65))/(race.setup.lock*scale)
  return {
    steer:Math.min(1,Math.max(-1,steering)),
    throttle:Math.min(1,Math.max(0,.13+.5*(target-p.v))),
    brake:Math.min(.5,Math.max(0,.3*(p.v-target-.25)))
  }
}
