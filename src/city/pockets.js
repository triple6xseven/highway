import {wrap} from './grid.js'

// Scenic City biomes, deliberately not the legacy 4-channel biome atlas,
// challenge gates, collision plan, board IDs or protocol. A Vista arrives
// on an existing street and reuses an existing non-pocket parking ID.
export const cityPockets=Object.freeze([
  Object.freeze({id:'windglass',title:'Windglass Reach',x:840,z:-960,rx:150,rz:105,zone:2,anchor:'solstice',
    palette:[0x28384e,0x59818d,0xc0f4eb,0x537884],soil:[.15,.22,.24],help:'Follow the pale survey fins along the open avenue.',
    entry:Object.freeze({x:846,z:-921,azimuth:0})}),
  Object.freeze({id:'copper',title:'Copper Canopy',x:840,z:240,rx:115,rz:125,zone:5,anchor:'giant',
    palette:[0x2a2332,0xa16a4e,0xffcb76,0x6a513e],soil:[.26,.17,.10],help:'Copper leaves frame a shaded, terraced roadside grove.',
    entry:Object.freeze({x:837,z:256,azimuth:Math.PI})}),
  Object.freeze({id:'moonchalk',title:'Moonchalk Basin',x:720,z:720,rx:110,rz:195,zone:8,anchor:'astral',
    palette:[0x21243c,0x61718f,0xcdc6ff,0x767d94],soil:[.29,.29,.37],help:'Look for pale mineral terraces on the dry side of the basin.',
    entry:Object.freeze({x:717,z:743,azimuth:Math.PI})})
])

export function pocketWeight(x,z,b){
  const dx=wrap(x-b.x),dz=wrap(z-b.z)
  if(Math.abs(dx)>=b.rx||Math.abs(dz)>=b.rz)return 0
  const u=dx/b.rx,v=dz/b.rz
  const t=Math.max(0,Math.min(1,(1-u*u-v*v)*1.24))
  return t*t*(3-2*t)
}
// Keep all four seats on the same road, separated along its heading.
export function pocketEntry(pocket,seat=0){
  const {x,z,azimuth}=pocket.entry,behind=[0,7,14,21][seat]??0
  return {x:wrap(x-behind*Math.sin(azimuth)),z:wrap(z+behind*Math.cos(azimuth)),azimuth}
}
export function savedVista(anchor,id){
  return id?cityPockets.find(p=>p.anchor===anchor&&p.id===id):undefined
}
export function localPocket(x,z,threshold=.49){
  for(const b of cityPockets)if(pocketWeight(x,z,b)>threshold)return b
}

// Same compact ellipse as the atmosphere, evaluated only in the east strip.
// Use wrapped ground coordinates, not terrain vertices: flat LOD tiles are
// 60 m quads and vertex interpolation would imprint their diagonals.
export const pocketShader=`
  vec3 pocketGround(vec2 p){
    vec3 outInk=vec3(0.);
    if(p.x<${Math.min(...cityPockets.map(b=>b.x-b.rx))}.||p.x>${Math.max(...cityPockets.map(b=>b.x+b.rx))}.)return outInk;
    ${cityPockets.map((b,i)=>`if(abs(p.x-${b.x}.)<${b.rx}.&&abs(p.y-(${b.z}.))<${b.rz}.){
      vec2 uv=(p-vec2(${b.x}.,${b.z}.))/vec2(${b.rx}.,${b.rz}.);
      float t=clamp((1.-dot(uv,uv))*1.24,0.,1.);
      outInk[${i}]=t*t*(3.-2.*t);
    }`).join('\n')}
    return outInk;
  }
`
