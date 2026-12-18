// Two 1.88 x 4.28 m oriented footprints. X is right and S is forward.
// The separating axis with the smallest penetration gives the contact
// normal. A blocked wheel or a wall can cancel position correction without
// changing the impulse. Resting contact never adds energy.
const halfWidth=.94, halfLength=2.14
const limit=(v,a,b)=>Math.max(a,Math.min(v,b))
export function overlap(x,s,yawA,yawB,out){
  if(Math.abs(x)>4.69||Math.abs(s)>4.69)return false
  const ca=Math.cos(yawA),sa=Math.sin(yawA)
  const cb=Math.cos(yawB),sb=Math.sin(yawB)
  let depth=Infinity,nx=0,ns=0
  for(let i=0;i<4;i++){
    const c=i<2?ca:cb,sn=i<2?sa:sb
    const u=i%2?sn:c,v=i%2?c:-sn
    const span=halfWidth*(Math.abs(u*ca-v*sa)+Math.abs(u*cb-v*sb))+
      halfLength*(Math.abs(u*sa+v*ca)+Math.abs(u*sb+v*cb))
    const offset=x*u+s*v,d=span-Math.abs(offset)
    if(d<=0)return false
    if(d<depth){
      depth=d
      const dir=offset>=0?1:-1
      nx=u*dir
      ns=v*dir
    }
  }
  out.depth=depth
  out.nx=nx
  out.ns=ns
  out.arm=limit((s*nx-x*ns)*.5,-1.7,1.7)
  return true
}

// Relative velocity, effective mass and a small amount of tangential
// friction. Milder low-speed contacts let drivers push a stopped car.
export function resolve(hit,vx,vs,massA,massB){
  const {nx,ns,arm}=hit
  const speed=vx*nx+vs*ns
  hit.speed=speed
  if(speed<=.035)return false
  const bounce=.035+Math.min(.18,speed*.014)
  const force=speed*(1+bounce)/(1+arm*arm*.24)
  const scrub=limit((vx*ns-vs*nx)*.15,-force*.13,force*.13)
  hit.x=nx*force+ns*scrub
  hit.s=ns*force-nx*scrub
  hit.a=massB/(massA+massB)
  hit.b=1-hit.a
  hit.yaw=limit(-arm*force*.165,-2.35,2.35)
  return true
}
