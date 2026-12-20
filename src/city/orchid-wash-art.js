import {cell,elevation,hash,oceanDepth,region} from './atlas.js'

// One pale seam of exposed shingle draining down the eastern side of the
// Orchid crest. This is footprint art, not a second track or a new surface.
const wash=[
  [-516,-789,0],[-519,-786,0],[-516,-786,1],[-519,-783,0],[-516,-783,1],
  [-516,-780,1],[-513,-780,0],[-513,-777,1],[-513,-774,0]
]
const shingle=[0x695a82,0x8795a7]
const reeds=[
  [-518.5,-787.1,2.1,0x809e91,0x496c73],
  [-518.6,-782.2,3.35,0x9caea3,0x65768e],
  [-515.4,-778.5,2.55,0x87a5a4,0x4e7585],
  [-512.4,-773.4,1.8,0xb19cb8,0x6b6d91]
]
const ground=(x,z)=>[x,elevation(x,z)+.027,z]
function fold(m,x,z,h,face,edge){
  const y=elevation(x,z),root=(a,b)=>[a,elevation(a,b)-.07,b]
  const a=root(x-.18,z-.24),b=root(x+.26,z+.16),c=root(x+.19,z-.36)
  const tip=[x+.52*h,y+h,z-.21*h]
  // Broad and folded enough to read as soft foliage from either approach;
  // no emissive threads or subpixel cross sections along the route.
  m.quad(a,b,[x+.22*h,y+h*.75,z+.18*h],tip,face)
  m.quad(c,a,tip,[x+.31*h,y+h*.63,z-.29*h],edge)
}
export function paintOrchidWash(m,c){
  const {x,z,seed}=c
  if(x!==-540||z!==-780||region(x,z)!==0||oceanDepth(x,z)>.5||hash(seed*83+11)<.39)return false
  for(const [a,b,color] of wash){
    // Use the terrain lattice spacing and anti-diagonal, not an elevated
    // slab or flattened water; this preserves every change in the bank.
    m.quad(ground(a+cell,b),ground(a+cell,b+cell),ground(a,b+cell),ground(a,b),shingle[color])
  }
  for(const reed of reeds)fold(m,...reed)
  return true
}
