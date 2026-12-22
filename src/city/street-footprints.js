// Lower, load-bearing surfaces only. Canopies, reeds, and urn handles
// are decorative above/around these shapes. The catalogue still controls
// placement and stable IDs; these dimensions describe contact after layout.
export const fountainRim=2.3,potRim=.69,urnBelly=.579
export const tableRim=.68,chairSeatX=1.07,chairSeatRim=.283
export const chairContactX=1.153,chairContactRim=.287

const bumper=Math.sqrt(.88)
const discs={fountain:fountainRim,pot:potRim,urn:urnBelly}
function roundContact(dx,dz,f,c,reach,radius){
  const along=Math.max(-reach,Math.min(1.4,dx*f-dz*c))
  const x=dx-f*along,z=dz+c*along,r=radius+bumper
  return x*x+z*z<=r*r
}

// Only the long breakaway rails exceed the normal 5 m query: longest
// swept half-spine (2.06) + round bumper + farthest rail corner < 5.31.
export const fenceQueryRange=5.31
const isFence=kind=>kind==='railing'||kind==='timber'
export const streetQueryRange=kind=>isFence(kind)?fenceQueryRange:5
function endMeetsBox(x,z,w,d){
  const u=Math.max(0,Math.abs(x)-w),v=Math.max(0,Math.abs(z)-d)
  return u*u+v*v<=.88
}
function cornerMeetsSpine(x,z,f,g,h){
  return Math.abs(x*f+z*g)<=h&&Math.abs(x*g-z*f)<=bumper
}
// The single spine sample nearest a prop's centre is not necessarily
// nearest the end of a long fence approached on a diagonal. Handle the
// segment/rectangle crossing and all endpoint/edge pairs in rail space.
function fenceTouches(o,dx,dz,f,c,reach){
  const F=f*o.cs+c*o.sn,G=f*o.sn-c*o.cs
  const mid=(1.4-reach)*.5,h=(1.4+reach)*.5
  const x=dx*o.cs-dz*o.sn-mid*F,z=dx*o.sn+dz*o.cs-mid*G
  const w=o.w,d=o.d,ax=Math.abs(x),az=Math.abs(z),hx=h*F,hz=h*G
  const X=w+Math.abs(hx),Z=d+Math.abs(hz)
  if(ax>X+bumper||az>Z+bumper)return false
  const normal=Math.abs(x*G-z*F),span=w*Math.abs(G)+d*Math.abs(F)
  if(normal>span+bumper)return false
  if(ax<=X&&az<=Z&&normal<=span)return true
  return endMeetsBox(x-hx,z-hz,w,d)||endMeetsBox(x+hx,z+hz,w,d)||
    cornerMeetsSpine(x-w,z-d,F,G,h)||cornerMeetsSpine(x-w,z+d,F,G,h)||
    cornerMeetsSpine(x+w,z-d,F,G,h)||cornerMeetsSpine(x+w,z+d,F,G,h)
}

export function streetTouches(o,dx,dz,f,c,reach){
  if(isFence(o.kind))return fenceTouches(o,dx,dz,f,c,reach)
  const circle=discs[o.kind]
  if(circle)return roundContact(dx,dz,f,c,reach,circle)
  if(o.kind==='table'){
    // The stools are two distinct circles. The contact centres sit a
    // little outboard of the seats to catch the backrests at bumper height.
    if(roundContact(dx,dz,f,c,reach,tableRim))return true
    const a=chairContactX*o.cs,b=chairContactX*o.sn
    return roundContact(dx+a,dz-b,f,c,reach,chairContactRim)||
      roundContact(dx-a,dz+b,f,c,reach,chairContactRim)
  }
  const along=Math.max(-reach,Math.min(1.4,dx*f-dz*c))
  const x=dx-f*along,z=dz+c*along
  const u=Math.max(0,Math.abs(x*o.cs-z*o.sn)-o.w)
  const v=Math.max(0,Math.abs(x*o.sn+z*o.cs)-o.d)
  return u*u+v*v<=.88
}
