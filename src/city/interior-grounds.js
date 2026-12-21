import {cell,elevation} from './atlas.js'
import {chunkIndex} from './blocks.js'
import {fieldSites} from './offroad-discovery.js'

// Quiet spaces are part of the rhythm of the city. Dress selected empty
// interiors rather than spreading a uniform prop grid across every lot.
const orchid=[0x302941,0x423253,0x734d7b,0xc27ca9,0x88af9c]
const asterion=[0x453747,0x725649,0xb08b69,0xe4b883,0x84a597]
const glass=[0x293348,0x3e536a,0x618b92,0x94d6ce,0xb0a0cc]
const orrery=[0x302b43,0x4f4b52,0x7d7156,0xc2aa76,0x92b7ac]
const basilica=[0x29233e,0x39314f,0x6a587b,0xae90bc,0xc7ab85]

const court=(id,x,z,motif,palette)=>({id,x,z,kind:'court',motif,palette})
const passage=(id,x,z,palette,center)=>({id,x,z,kind:'passage',palette,center:Object.freeze(center)})
export const interiorGrounds=Object.freeze([
  court('orchid-weave',-645,-645,'weave',orchid),
  court('asterion-fan',-525,-45,'fan',asterion),
  court('glassline-circuit',555,45,'circuit',glass),
  court('basilica-moon-inlay',645,645,'moon',basilica),
  passage('basilica-cloister-cut',327,660,basilica, [327,327,327,327,327,327,324,318,312,315,315]),
  passage('orrery-service-cut',906,540,orrery, [906,906,906,906,906,906,906,906,906,906,906])
].map(Object.freeze))

const byTile=new Map(interiorGrounds.map(s=>[chunkIndex(s.x,s.z),s]))
const pullIns=new Map(fieldSites.map(s=>[chunkIndex(s.x,s.z),s]))

// Align to the terrain's triangle grid, including its diagonal. A long
// quad would float above a hillside or disappear into it as the LOD settles.
function stone(mesh,x,z,ink,mode=4){
  const at=(u,v)=>[u,elevation(u,v)+.085,v]
  mesh.quad(at(x,z+cell),at(x+cell,z+cell),at(x+cell,z),at(x,z),ink,mode)
}

function motifAt(motif,u,v){
  const U=Math.abs(u),V=Math.abs(v)
  if(U===3&&V>3||U+V>7)return -1
  if(U===3||V===5)return 0
  if(motif==='weave')return (u-v+9)%4===0?3:(u+v+9)%4===0?4:(u+v+9)%2?1:2
  if(motif==='fan')return U===0?4:V===U||V===U+2?3:V%2===0?2:1
  if(motif==='moon'){
    const band=u*u+v*v
    return band>=7&&band<=13?3:U===0&&V<2?4:band<7?2:1
  }
  return U===2&&V<=3||V===3&&U<2?3:U===0&&V<=2?4:(u+v+9)%2?2:1
}

export function paintInteriorGrounds(mesh,tile){
  const site=byTile.get(chunkIndex(tile.x,tile.z))
  if(!site)return false
  const {x,z,kind,palette,motif}=site
  if(kind==='court'){
    // One cloth-like ground inlay per court, using larger, low-frequency
    // patterns rather than marks that shimmer while driving past at night.
    for(let v=-5;v<=5;v++)for(let u=-3;u<=3;u++){
      const ink=motifAt(motif,u,v)
      if(ink>=0)stone(mesh,x+(u-1)*cell,z+(v-1)*cell,palette[ink])
    }
  }else{
    // An unranked shortcut across the block. The worn center stays open;
    // edge stones frame the corridor, never intruding into the avenues.
    for(let v=-15;v<15;v++){
      const mouth=v===-15||v===14,end=v<-11||v>=11
      const at=(v+15)/3,i=Math.floor(at),mix=at-i
      const center=Math.round((site.center[i]+((site.center[i+1]??site.center[i])-site.center[i])*mix)/cell)*cell
      if(mouth||!end||v%2===0)stone(mesh,center-cell,z+v*cell,palette[mouth?4:v%5===0?2:0])
      stone(mesh,center,z+v*cell,palette[1])
      if(mouth||!end||v%2===0)stone(mesh,center+cell,z+v*cell,palette[mouth?4:v%5===0?3:2])
    }
  }
  return true
}


// The same coordinates drive the receipt, the map pin and these four
// painted corners. Small raised kerbs would block the very place to stop.
export function paintFieldPullIn(mesh,tile){
  const site=pullIns.get(chunkIndex(tile.x,tile.z))
  if(!site)return false
  const p=(u,v)=>{
    const x=site.x+u,z=site.z+v
    return [x,elevation(x,z)+.107,z]
  }
  for(const a of [-1,1])for(const b of [-1,1]){
    const slab=(u0,v0,u1,v1)=>mesh.quad(p(a*u0,b*v0),p(a*u0,b*v1),p(a*u1,b*v1),p(a*u1,b*v0),0xe2bc79,2)
    slab(1.48,2.52,2.76,2.77)
    slab(2.51,1.52,2.76,2.52)
  }
  return true
}
