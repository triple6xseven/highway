import {size,wrap} from './grid.js'

// Satellite districts occupy one avenue and its neighbouring blocks.
// The road and old street-object seeds stay fixed underneath the art.
export const biomes=[
  {id:'fen',title:'Firefly Fen',x:-840,z:-660,zone:0,ink:0xff9f86,accent:0xb5ff8b,
    palette:[0x241241,0x596ea0,0xffab78,0x176659],night:.84,notes:[50,57,65],goal:'Wake the three hanging lanterns'},
  {id:'opal',title:'Opal Garden',x:-840,z:60,zone:3,ink:0x86fffa,accent:0xe9a1ff,
    palette:[0x160849,0x6462cb,0x96fff1,0x664a91],night:1,notes:[61,68,76],goal:'Strike the three crystal harps'},
  {id:'kiln',title:'Ember Vale',x:-840,z:780,zone:6,ink:0xff9053,accent:0xffdb92,
    palette:[0x210b39,0xf45949,0xffb665,0x933447],night:.92,notes:[44,51,60],goal:'Light the basalt crowns'},
  {id:'pearl',title:'Pearl Cathedral',x:0,z:-900,zone:1,ink:0x8feaff,accent:0xffacce,
    palette:[0x040829,0x1747a2,0xec96ff,0x136398],night:1,notes:[54,61,73],goal:'Sing through the three shells'}
]
const tau=Math.PI*2/size
export const warpX=(x,z)=>40*Math.sin(z*tau*3)+23*Math.sin((x*2+z*5)*tau)
export const warpZ=(x,z)=>51*Math.sin(x*tau*2+1.4)+14*Math.cos((z*4-x*5)*tau)
// Periodic, gently scalloped edges. Pre-test the outer boundary so most
// streets can skip both warps. Terrain, light and decoration share this falloff.
export function influence(x,z,cx,cz,rx=220,rz=286){
  let dx=wrap(x-cx),dz=wrap(z-cz)
  if(Math.abs(dx)>rx+43||Math.abs(dz)>rz+43)return 0
  dx=(dx+.53*warpX(x,z))/rx
  dz=(dz+.56*warpZ(x,z))/rz
  const t=Math.max(0,Math.min(1,(1-dx*dx-dz*dz)*1.51))
  return t*t*(3-2*t)
}
export function localBiome(x,z,threshold=.49){
  for(const area of biomes)if(influence(x,z,area.x,area.z)>threshold)return area
}
