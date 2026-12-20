import {angle,wrap} from '../src/city/atlas.js'
import {ridgeOf} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {followRoad} from './pilot.js'

const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(x,high))
// Deterministic controls only; no pose, speed, terrain, or finish mutation.
export function downhillPilot(g,target=14){
  const p=g.player
  if(g.course)return followRoad(g,g.course.curvature,target)
  const gate=ridgeOf(p)
  if(!gate)return {steer:0,throttle:.25,brake:0}
  const look=5+.28*p.v
  const q=ridgePoint(gate,Math.max(-15,p.climb-look),-2.15)
  const dx=wrap(q.x-p.x),dz=wrap(q.z-p.z)
  const e=angle(Math.atan2(dx,-dz)-p.azimuth),v=p.v
  const wheel=Math.atan2(2*g.setup.wheelbase*Math.sin(e),Math.max(1.7,Math.hypot(dx,dz)))
  const scale=.86*(1-.91*v*v/(135+v*v))
  return {steer:clamp((wheel+.51*p.slip+.02*p.dynamics.yawRate)/(g.setup.lock*scale),-1,1),
    throttle:clamp(.19+.44*(target-p.v)),brake:clamp(.45*(p.v-target-.35),0,.55)}
}
