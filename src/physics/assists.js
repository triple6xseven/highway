// Assists act through the steering rack and engine. Neither writes the
// vehicle's pose, velocity, yaw rate or slip.
export const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x))
const unit = x => Number.isFinite(x) ? clamp(x,0,1) : 0
const mix = (x,target,rate,dt) => x + (target-x)*(1-Math.exp(-rate*dt))

export function controls(p,d,command,setup,road,dt) {
  const pro = road.preset==='pro'
  const hot = road.preset==='adrenaline'
  const steer = clamp(Number.isFinite(command.steer)?command.steer:0,-1,1)
  const speed = unit(road.speedAssist??1)*(pro?.74:hot?.953:.91)
  const lock = unit(road.lockAssist??1)*(pro?.035:.14)
  const counter = unit(road.counterAssist??1)*(pro?.12:hot?.94:.74)
  const travel = p.v*p.v
  const limit = setup.lock*(1-lock)*(1-speed*travel/(travel+(hot?208:135)))
  // Retain full opposite lock during a slide even at high speed.
  const catchAngle = steer*p.slip<0 ? unit(Math.abs(p.slip)*2.5) : 0
  const request = steer*(limit + (setup.lock-limit)*catchAngle)
  // On thumb release in Sport, unwind the turn using a small rack input.
  // This can still run wide at the limit and never targets a lane.
  const unwind = pro?0:clamp(.42*p.heading,-.075,.075)*unit(1-4*Math.abs(steer))
  const reaction = (p.slip+.13*d.yawRate+unwind)*counter*unit((p.v-2)/6)
  const target = clamp(request-reaction*(1-.65*Math.abs(steer)),-setup.lock,setup.lock)
  const step = setup.steeringRate*dt*(hot?1.55:1)
  d.wheelAngle += clamp((target-d.wheelAngle)*Math.min(1,dt*(hot?44:29)),-step,step)
  p.steer = d.wheelAngle/setup.lock
  const brake = unit(command.brake)
  const gas = command.nitro && !brake ? 1 : unit(command.throttle)
  p.boost = mix(p.boost,gas*(1-brake),hot?51:22,dt)
  p.brake = mix(p.brake,brake,32,dt)
  p.handbrake = mix(p.handbrake,unit(command.handbrake),26,dt)
  if (!command.nitro || brake) {
    p.empty=false
    p.tank=Math.min(1,p.tank+dt/(hot?6.6:15))
  }
  const burn = command.nitro && !brake && !p.empty && p.tank>0
  if (burn) {
    p.tank=Math.max(0,p.tank-dt/(hot?3.7:3.3))
    if (p.tank<1e-8) { p.tank=0; p.empty=true }
  }
  p.nitro=mix(p.nitro,burn?1:0,hot?37:18,dt)
}
