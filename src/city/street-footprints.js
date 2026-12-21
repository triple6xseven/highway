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

export function streetTouches(o,dx,dz,f,c,reach){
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
