import {contactLift} from './tumble-support.js'

// The model origin sits between the tyre contact patches. For a changing
// roll a, hold the vector to its CG fixed in WORLD coordinates. The root
// uses YXZ: R_y(yaw) R_x(pitch) R_z(bank + a). This includes the projected
// forward component when pitching on a slope; it isn't a screen-space nudge.
const pivotRise=(a,cg,pitch,bank)=>cg*Math.cos(pitch)*(Math.cos(bank)-Math.cos(bank+a))
export function centerRollXZ(model,a,cg=.51,end=0){
  if(!a&&!end)return
  const {x:pitch,y:yaw,z:full}=model.rotation,bank=full-a
  const across=cg*(Math.sin(full)-Math.sin(bank))
  const forward=end?cg*(Math.sin(pitch-end)*Math.cos(bank)-Math.sin(pitch)*Math.cos(full)):
    cg*Math.sin(pitch)*(Math.cos(bank)-Math.cos(full))
  const c=Math.cos(yaw),s=Math.sin(yaw)
  model.position.x+=c*across+s*forward
  model.position.z+=c*forward-s*across
}

// Tyre contact is the model origin, not its CG. Close to a roll landing also
// honour the *equipped mesh* (a tall wagon roof isn't a speedster roof).
// One pass through an unfamiliar shell, reused for that immutable geometry.
// 8 lateral × 4 length strips bound the support face without a per-frame
// mesh scan, engine raycast, or any extra draw. Normal driving does no work.
const sections=new WeakMap()
function hull(geometry){
  let h=sections.get(geometry)
  if(h)return h
  h=new Float32Array(32*4)
  for(let i=0;i<32;i++)h[4*i+1]=Infinity
  const p=geometry.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=Math.abs(p.getZ(i))
    const b=4*(Math.min(7,(x*6)|0)+8*Math.min(3,(z*1.6)|0))
    h[b]=Math.max(h[b],x);h[b+1]=Math.min(h[b+1],y)
    h[b+2]=Math.max(h[b+2],y);h[b+3]=Math.max(h[b+3],z)
  }
  sections.set(geometry,h)
  return h
}

export function bodyRollLift(model,p,a,airY,cg=.51,pitch=0,worldPitch=pitch,bank=0,end=0){
  if(!a&&!end)return 0
  const turn=Math.max(Math.abs(a),Math.abs(end))
  const pivot=end?cg*(Math.cos(worldPitch)*Math.cos(bank)-Math.cos(worldPitch+end)*Math.cos(bank+a)):
    pivotRise(a,cg,worldPitch,bank)
  pitch+=end
  const coarse=Math.max(pivot,
    .88*Math.abs(Math.sin(a))-1.28*Math.min(0,Math.cos(a))-Math.max(0,airY||0))
  if(turn<=.10||airY>3.1)return coarse
  const geometry=model.children[0]?.children[0]?.geometry
  if(!geometry)return coarse
  const h=hull(geometry),cp=Math.cos(pitch)
  const nx=Math.sin(a)*cp,ny=Math.cos(a)*cp,nz=-Math.sin(pitch)
  const sp=Math.sin(p.pitch||0),cr=Math.cos(p.roll||0)
  const cp2=Math.cos(p.pitch||0),sr=Math.sin(p.roll||0)
  const v=ny*cp2+nz*sp
  const x=Math.abs(nx*cr+v*sr),y=-nx*sr+v*cr,z=Math.abs(-ny*sp+nz*cp2)
  const travel=p.dynamics?.deflection??p.strut??0
  const offset=(.347+travel)*ny-.347*y
  let bound=0
  for(let i=0;i<h.length;i+=4)if(h[i+1]!==Infinity){
    bound=Math.max(bound,h[i]*x-(y>=0?h[i+1]:h[i+2])*y+h[i+3]*z)
  }
  const wheels=1.025*Math.abs(nx)-Math.min(ny,0)*.68+1.72*Math.abs(nz)
  const support=Math.max(bound-offset,wheels)-Math.max(0,airY)
  return coarse+Math.max(0,support-coarse)*Math.min(1,(turn-.10)/.22)
}

// Place the full body and unsprung wheels together. Keep the composed
// orientation out of the camera and the fixed-step simulation. An existing
// mesh can also use this after computing its usual (banked) remote pose.
export function chassisPose(model,p,x,y,z,pitch,yaw,bank,relative,airY,cg=.51,roll=0,end=0,gx=0,gz=0){
  model.rotation.set(pitch+end,yaw,bank+roll,'YXZ')
  model.position.set(x,y,z)
  if(!roll&&!end)return
  centerRollXZ(model,roll,cg,end)
  if(!end&&p.tumblePitch==null){
    // Keep the published single-axis presentation for its original tapes.
    model.position.y+=bodyRollLift(model,p,roll,airY,cg,relative,pitch,bank)
    return
  }
  const pivot=cg*(Math.cos(pitch)*Math.cos(bank)-Math.cos(pitch+end)*Math.cos(bank+roll))
  model.position.y+=airY>3.1*(1+Math.abs(gx)+Math.abs(gz))?pivot:contactLift(model,airY||0,gx,gz,pivot,model.position.x-x,model.position.z-z)
}
