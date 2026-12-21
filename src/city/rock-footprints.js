import {hash} from './atlas.js'
import {localBiome} from './biomes.js'

const profiles=new WeakMap(),q=Math.SQRT1_2
export function rockProfile(b){
  if(profiles.has(b))return profiles.get(b)
  const biome=localBiome(b.x,b.z,.16+.51*hash(b.serial+684))?.id
  let p=null
  if(biome==='fen'||(!biome&&b.area===0)){
    const fen=biome==='fen',r=fen?Math.min(b.w,b.d)*.51:b.w*.56,ratio=b.d/b.w
    // Opposing normals of the painted octagon; its axes are unchanged as the bands taper.
    const normal=(x,z)=>{const a=1/Math.hypot(x,z);return [x*a,z*a]}
    const [a,c]=normal(ratio*q,1-q),[d,e]=normal(ratio*(1-q),q)
    p={ratio,axes:[a,c,a,-c,d,e,d,-e],base:r*(fen?1.28:1.12),
      middle:r*(fen?.83:.88),end:r*(fen?.83:.62),split:fen?1:.84}
  }
  profiles.set(b,p)
  return p
}

function project(out,r,ratio,x,z,s,c,length,width,radius,nx,nz){
  const X=Math.abs(nx),Z=ratio*Math.abs(nz)
  const rock=r*Math.max(X,Z,q*(X+Z)),center=x*nx+z*nz
  const extent=length*Math.abs(s*nx-c*nz)+width*Math.abs(c*nx+s*nz)+radius
  const depth=rock+extent-Math.abs(center)
  if(depth<=0)return false
  if(depth<out.depth){
    const sign=center<0?-1:1
    out.depth=depth;out.nx=nx*sign;out.nz=nz*sign
  }
  return true
}

// The body bands taper upwards, so the bottom of the overlapping chassis slice is widest.
export function rockContact(out,p,b,bottom,x,z,s,c,length,width,radius){
  const t=Math.max(0,Math.min(1,(bottom-b.y)/b.h))
  const r=t<=p.split?p.base+(p.middle-p.base)*t/p.split:
    p.middle+(p.end-p.middle)*(t-p.split)/(1-p.split)
  out.depth=Infinity
  if(!project(out,r,p.ratio,x,z,s,c,length,width,radius,s,-c)||
    !project(out,r,p.ratio,x,z,s,c,length,width,radius,c,s))return false
  for(let i=0;i<p.axes.length;i+=2)
    if(!project(out,r,p.ratio,x,z,s,c,length,width,radius,p.axes[i],p.axes[i+1]))return false
  return true
}
