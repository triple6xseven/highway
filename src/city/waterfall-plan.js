import {elevation} from './atlas.js'

// These islands already carry the authored waterfall quads. Keep their
// anchors shared by scenery and local contact FX, not a second hitbox map.
export const tapeWaterIslands=Object.freeze([
  [-64,414,32,14],[79,351,46,19],[38,502,29,11],[-82,575,39,19],[118,644,32,8]
].map(Object.freeze))
export const otherWaterIslands=Object.freeze([
  [-572,36,49,22],[-419,-17,29,11],[-412,151,35,15]
].map(Object.freeze))

export function liftCurtains(x,y,z,r){
  const high=y+.06*r,rim=r*1.04
  const lip=a=>[x+rim*Math.cos(a),high,z+rim*Math.sin(a)]
  const foot=([px,,pz])=>{
    const tx=px+.09*(px-x),tz=pz+.09*(pz-z)
    return [tx,elevation(tx,tz)-1.5,tz]
  }
  return Array.from({length:3},(_,i)=>{
    const a=Math.PI*.2+i*.64,start=lip(a),end=lip(a+.37)
    return [foot(start),foot(end),end,start]
  })
}
const sites=tapeWaterIslands.map(([x,z,y,r])=>({x,z,r:r*1.14+3,quads:liftCurtains(x,y,z,r)}))

// Segment against the local chassis rectangle. The caller projects the
// actual sheet to bumper height first. No probe extends through its ends.
function trim(a,b,size,range){
  const d=b-a
  if(Math.abs(d)<1e-8)return Math.abs(a)<=size
  const t0=(-size-a)/d,t1=(size-a)/d
  range.lo=Math.max(range.lo,Math.min(t0,t1))
  range.hi=Math.min(range.hi,Math.max(t0,t1))
  return range.lo<=range.hi
}
function match(x,y,z,yaw,out,range){
  let s,c
  for(const site of sites){
    if(Math.abs(site.x-x)>site.r||Math.abs(site.z-z)>site.r)continue
    s??=Math.sin(yaw)
    c??=Math.cos(yaw)
    for(const [a,b,d,e] of site.quads){
      const h=y+.57
      if(h>e[1]||h<Math.min(a[1],b[1]))continue
      const u=(h-a[1])/(e[1]-a[1]),v=(h-b[1])/(d[1]-b[1])
      const j=u<0?(h-a[1])/(b[1]-a[1]):0,k=v<0?(h-b[1])/(a[1]-b[1]):0
      const ax=a[0]+(u>=0?u*(e[0]-a[0]):j*(b[0]-a[0])),az=a[2]+(u>=0?u*(e[2]-a[2]):j*(b[2]-a[2]))
      const bx=b[0]+(v>=0?v*(d[0]-b[0]):k*(a[0]-b[0])),bz=b[2]+(v>=0?v*(d[2]-b[2]):k*(a[2]-b[2]))
      const X=ax-x,Z=az-z,U=bx-x,V=bz-z
      range.lo=0
      range.hi=1
      if(!trim(X*c+Z*s,U*c+V*s,.98,range)||!trim(X*s-Z*c,U*s-V*c,2.18,range))continue
      const t=(range.lo+range.hi)*.5,dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
      out.x=ax+dx*t
      out.y=h
      out.z=az+dz*t
      out.tx=dx/len
      out.tz=dz/len
      return true
    }
  }
  return false
}

export function tapeWaterContact(p,prior,out,range){
  if(p.prototype||p.ridge||p.x < -115||p.x > 146||p.z<317||p.z>665)return false
  if(match(p.x,p.altitude,p.z,p.azimuth,out,range))return true
  if(!prior)return false
  const dx=p.x-prior.x,dz=p.z-prior.z,dist=Math.hypot(dx,dz)
  // Low draw rates can advance more than a bumper width. Only bridge
  // a short, continuous interval, never a warp or an entire missing ride.
  if(dist<.9||dist>13||Math.abs(p.altitude-prior.altitude)>4)return false
  const n=Math.ceil(dist/.85)
  for(let i=n-1;i>0;i--){
    const t=i/n
    if(match(prior.x+dx*t,prior.altitude+(p.altitude-prior.altitude)*t,prior.z+dz*t,p.azimuth,out,range))return true
  }
  return false
}
