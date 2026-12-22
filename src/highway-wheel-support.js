import {hasCrestRules} from './physics/version.js'

// The sidewall mesh uses a 338 mm outer-radius tread and 118 mm shoulder
// (cars.js). A 1.5 mm allowance covers the 36-facet tread and adjacent road
// triangles without visibly hovering above the asphalt.
const radius=.338,shoulder=.118,pad=.0015,clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

export function nearHighwaySupport(version,p,clearance){
  return hasCrestRules(version)&&!p.tumbleRoll&&!p.tumblePitch&&Math.abs(p.x)<13.4&&
    clearance<.37&&Math.abs(p.airPitch)>.009&&
    (p.airborne?p.dynamics?.flightGravity>9.81:p.airY===0&&p.recovery>0)
}

// Place the two rendered axles against the drawn near-field ribbon, not
// against the projected centre of the car. Free flight, manually aimed
// cameras, real ramps, rigid tumbles and signed replay paths are untouched.
// Sampling the high side at each axle is a conservative two-wheel bound
// even when the car has some yaw. Steering doesn't change the wheel centres.
function axle(w,pitch,sy,cy,slope,x,y,road,out){
  const c=Math.cos(pitch),s=Math.sin(pitch)
  const z=w.z*c+w.y*s
  const d=-z*cy+Math.sign(slope)*Math.abs(sy*w.x)
  const floor=road(d,x+sy*z,out).y
  const bottom=y+w.y*c-w.z*s-radius*Math.hypot(1,slope)-shoulder*Math.abs(sy*slope)
  return bottom-floor
}

export function supportHighwayWheels(model,road,out,grade){
  const w=model.userData.wheels
  if(w?.length!==4)return false
  const f=w[0].position,b=w[2].position,pose=model.rotation
  const pitch=pose.x,sy=Math.sin(pose.y),cy=Math.cos(pose.y),slope=Math.tan(grade),x=model.position.x,y=model.position.y
  let front=axle(f,pitch,sy,cy,slope,x,y,road,out)
  let rear=axle(b,pitch,sy,cy,slope,x,y,road,out)
  if(Math.min(front,rear)>=-pad)return false

  // Relative to the current pose, raise the touching axle by normal
  // rotation first. The opposite tyre can keep its real separation. Lift
  // the root only by any small amount actual two-axle support still needs.
  const lo=(pad-front)/-f.z,hi=(rear-pad)/b.z
  const delta=lo<=hi?clamp(0,lo,hi):.5*(lo+hi)
  const support=clamp(pitch+delta,Math.min(pitch,grade),Math.max(pitch,grade))
  pose.x=support
  if(support!==pitch){
    front=axle(f,support,sy,cy,slope,x,y,road,out)
    rear=axle(b,support,sy,cy,slope,x,y,road,out)
  }
  model.position.y+=clamp(pad-Math.min(front,rear),0,.024)
  return model.position.y!==y||support!==pitch
}
