import {elevation,hairpin} from './atlas.js'
import {chunkIndex} from './blocks.js'

// Three visible turn-side silhouettes punctuate the existing Lantern Run.
// These are scenic roadside structures, not gates, triggers or collision bodies.
const stations=[
  [632,1,1.08],  // high cut, rose brass
  [517,1,.90],   // first reveal of the valley
  [438,-1,1]     // opposite verge below the switchback
].map(([z,side,scale],i)=>Object.freeze({x:-480+hairpin(z)+22*side,z,side,scale,i}))
export const lyraLookouts=Object.freeze(stations)
const byTile=new Map(stations.map(site=>[chunkIndex(site.x,site.z),site]))
const baseStone=[0x675367,0x64517a,0x594970]
const brightStone=[0xcc9785,0xa6a0c4,0xaa81a8]
const lamp=[0xffbd8a,0x99dbf0,0xff8cae]

export function paintLyraSwitchback(mesh,tile){
  const site=byTile.get(chunkIndex(tile.x,tile.z))
  if(!site)return false
  const {x,z,side,scale,i}=site,slate=baseStone[i],rim=brightStone[i],ink=lamp[i]
  // Grade is deliberately local: all footings touch the actual mountain
  // surface, including where the ground falls fast below the western bank.
  const at=(u,v,d,h)=>[x+u,elevation(x+u,z+d)+v*scale+h,z+d]
  for(const [u,z0,w,ht] of [[-.64,-1.48,1.06,2.77],[.45,0,1.12,4.24],[-.65,1.47,.87,3.35]]){
    const y=elevation(x+u,z+z0)
    mesh.box(x+u,y-.29,z+z0,w*1.48,.67,1.2,slate,4)
    // Tapered mineral strata with dramatically angled caps, no microtrim.
    const bottom=[at(u-w/2,0,z0-.43,-.11),at(u+w/2,0,z0-.43,-.11),
      at(u+w/2,0,z0+.43,-.11),at(u-w/2,0,z0+.43,-.11)]
    const top=[at(u-side*.26,ht,z0-.29,0),at(u-side*.26+w*.64,ht-.44,z0-.29,0),
      at(u-side*.26+w*.58,ht-.66,z0+.24,0),at(u-side*.26,ht-.16,z0+.24,0)]
    for(let j=0;j<4;j++){
      const n=(j+1)%4
      mesh.quad(bottom[j],bottom[n],top[n],top[j],j%2?rim:slate,4)
    }
    mesh.quad(top[0],top[1],top[2],top[3],rim)
    const v=-side*w*.25,a=z0-.37,b=z0+.37
    // One warm strip catches the turn without spawning a point light.
    mesh.quad(at(u+v,1.14,a,0),at(u+v,1.14,b,0),
      at(u+v,1.28,b,0),at(u+v,1.28,a,0),ink,2)
  }
  return true
}
