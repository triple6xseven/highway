import stampings from './tidal-aero.json' with {type:'json'}
import {stampHalfMesh} from './coachwork-stampings.js'

// Millimetre registration of the stock bumper, not the furthest decorative
// point (tow hooks, exhaust pipes and lamps often extend beyond the shell).
// Indices 7–27 share the atelier floorpan; 32 is the distinct taxi shell.
const frontMount=[2270,2260,2260,2270,2270,2260,2270,2230,2230,2230,2230,2230,2230,2300,2230,2230,
  2230,2230,2230,2230,2230,2230,2230,2300,2230,2230,2230,2230,2310,2250,2130,2230,2280]
const rearMount=[2190,2210,2210,2210,2210,2230,2230,2230,2230,2230,2230,2230,2230,2230,2230,2230,
  2230,2230,2230,2230,2230,2230,2230,2300,2230,2230,2230,2230,2240,2210,2130,2240,2290]
export const workshopNames=['Tideknife',null,null,'Pelagic',null]

export function stampTidalAero(p,slot,variant,dimensions,f){
  const front=slot===0,rod=variant===30
  const sx=rod?(front?.72:.90):Math.min(1.04,(front?dimensions.front:dimensions.rear)-.045)
  const dz=.001*(front?-frontMount[variant]:rearMount[variant]),first=p.count
  stampHalfMesh(p,stampings[front?0:1],[f.body,f.edge,f.silver,f.stripe,f.carbon,f.black])
  // One setup-time transform, not another mesh/material or per-frame work.
  const {positions,normals}=p.data
  for(let i=3*first;i<3*p.count;i+=3){
    positions[i]*=sx;positions[i+2]+=dz
    const x=normals[i]/sx,y=normals[i+1],z=normals[i+2],len=32767/Math.hypot(x,y,z)
    normals[i]=Math.round(x*len);normals[i+1]=Math.round(y*len);normals[i+2]=Math.round(z*len)
  }
  // An open-wheel hot rod has no full-width front valance. Its inboard
  // bracket carries the splitter from the front chassis ahead of the axle.
  if(rod&&front)for(const s of [-1,1]){
    const rail=x=>[[s*x,.126,-2.253],[s*x,.149,-2.26],[s*x,.274,-1.489],[s*x,.246,-1.47],[s*x,.126,-2.253]]
    p.sweep([rail(.118),rail(.144)],[f.carbon,f.silver,f.black,f.carbon])
    for(const x of [.118,.144])p.quad(f.carbon,...rail(x).slice(0,4))
  }
}
