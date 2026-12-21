import {hash} from './atlas.js'
import {columnShape,columnContact,columnBoom} from './column-profile.js'
import {localBiome} from './biomes.js'

const profiles=new WeakMap(),q=Math.SQRT1_2,spurShape=columnShape(5)
export function rockProfile(b){
  if(profiles.has(b))return profiles.get(b)
  const biome=localBiome(b.x,b.z,.16+.51*hash(b.serial+684))?.id
  let p=null
  if(biome==='fen'||(!biome&&(b.area===0||b.area===6))){
    const fen=biome==='fen',r=fen?Math.min(b.w,b.d)*.51:b.w*.56,ratio=b.d/b.w
    // Opposing normals of the painted octagon; its axes are unchanged as the bands taper.
    const normal=(x,z)=>{const a=1/Math.hypot(x,z);return [x*a,z*a]}
    const [a,c]=normal(ratio*q,1-q),[d,e]=normal(ratio*(1-q),q)
    p={ratio,axes:[a,c,a,-c,d,e,d,-e],base:r*(fen?1.28:1.12),
      middle:r*(fen?.83:.88),end:r*(fen?.83:.62),split:fen?1:.84}
    if(!biome&&b.area===6)p.spurs=lyraRockSpurs(b)
  }
  profiles.set(b,p)
  return p
}

// Shared with truncatedRock: the four smaller stone flanks are not an enclosing box.
export function lyraRockSpurs(b){
  return Array.from({length:4},(_,i)=>{
    const a=Math.PI*.5*i+.4
    return {x:Math.sin(a)*.37*b.w,z:Math.cos(a)*.37*b.d,r:b.w*.56*.49,h:(.31+hash(b.serial*9+i)*.76)*b.h}
  })
}

function octagonSupport(ratio,nx,nz){
  const X=Math.abs(nx),Z=ratio*Math.abs(nz)
  return Math.max(X,Z,q*(X+Z))
}

function project(out,r,ratio,x,z,s,c,length,width,radius,nx,nz){
  const rock=r*octagonSupport(ratio,nx,nz),center=x*nx+z*nz
  const extent=length*Math.abs(s*nx-c*nz)+width*Math.abs(c*nx+s*nz)+radius
  const depth=rock+extent-Math.abs(center)
  if(depth<=0)return false
  if(depth<out.depth){
    const sign=center<0?-1:1
    out.depth=depth;out.nx=nx*sign;out.nz=nz*sign
  }
  return true
}

// At the nominal top, only the actual load-bearing crown can catch a
// descending axle. Hanging lanterns, petals and the sides remain scenery.
export function rockTopContains(b,x,z){
  const p=rockProfile(b)
  if(!p)return null
  for(let i=0;i<p.axes.length;i+=2){
    const nx=p.axes[i],nz=p.axes[i+1]
    if(Math.abs(x*nx+z*nz)>p.end*octagonSupport(p.ratio,nx,nz))return false
  }
  return true
}

function clipBand(p,x,y,z,dx,dy,dz,bottom,top,r0,r1,limit,pad){
  // Clip the view arm to the tapered frustum's half spaces. Near-plane
  // clearance is applied to the faces, not a box around the whole rock.
  const vertical=.28,slope=(r1-r0)/(top-bottom)
  let first=0,last=limit
  if(Math.abs(dy)<1e-8){
    if(y<bottom-vertical||y>top+vertical)return limit
  }else{
    const t0=(bottom-vertical-y)/dy,t1=(top+vertical-y)/dy
    first=Math.max(first,Math.min(t0,t1));last=Math.min(last,Math.max(t0,t1))
    if(first>=last)return limit
  }
  for(let i=0;i<p.axes.length;i+=2){
    const nx=p.axes[i],nz=p.axes[i+1],scale=octagonSupport(p.ratio,nx,nz)
    const support=scale*(r0+slope*(y-bottom)+Math.abs(slope)*vertical)+pad
    const point=x*nx+z*nz,delta=dx*nx+dz*nz,grade=scale*slope*dy
    for(let side=-1;side<=1;side+=2){
      const gap=support-side*point,speed=side*delta-grade
      if(Math.abs(speed)<1e-8){if(gap<0)return limit}
      else if(speed>0)last=Math.min(last,gap/speed)
      else first=Math.max(first,gap/speed)
      if(first>=last)return limit
    }
  }
  return first
}

export function rockBoom(p,b,x,y,z,dx,dy,dz,limit,pad){
  const split=b.y+b.h*p.split
  const first=clipBand(p,x,y,z,dx,dy,dz,b.y,split,p.base,p.middle,limit,pad)
  let hit=p.split<1?clipBand(p,x,y,z,dx,dy,dz,split,b.top,p.middle,p.end,first,pad):first
  if(p.spurs)for(const v of p.spurs)hit=columnBoom(spurShape,v.h,v.r,0,x-v.x,y-b.y,z-v.z,dx,dy,dz,hit,pad)
  return hit
}

// The body bands taper upwards, so the bottom of the overlapping chassis slice is widest.
function coreContact(out,p,b,bottom,x,z,s,c,length,width,radius){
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

export function rockContact(out,p,b,bottom,x,z,s,c,length,width,radius){
  if(bottom<b.top-.035&&coreContact(out,p,b,bottom,x,z,s,c,length,width,radius))return true
  if(p.spurs)for(const v of p.spurs){
    if(columnContact(out,spurShape,v.h,v.r,0,bottom-b.y,x-v.x,z-v.z,s,c,length,width,radius))return true
  }
  return false
}
