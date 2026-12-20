import {block,elevation} from './atlas.js'
import {orbitGate} from './orbit-gate.js'

const {markerX:x,z,ink}=orbitGate
const stone=0x34284c,violet=0xbb89ff,warm=0xffc393
export function paintOrbitalMarker(mesh,tile){
  // A freestanding instrument behind the shoulder, not a lane portal or
  // a collider. The opposite edge of the road stays completely open.
  if(x<tile.x-block/2||x>=tile.x+block/2||z<tile.z-block/2||z>=tile.z+block/2)return
  const y=elevation(x,z)
  mesh.box(x,y-.22,z,5.1,.69,4.7,stone,4)
  mesh.box(x,y+.43,z,2.4,.36,2.1,0x51436a)
  for(const s of [-1,1])mesh.box(x+s*1.48,y+.67,z+s*.24,.3,2.22,.51,stone,4)
  const center=y+4.62,tau=2*Math.PI
  function loop(r,wide,tilt,accent,a=0,len=tau){
    const p=(angle,edge)=>{
      const u=(r+edge)*Math.cos(angle),v=(r+edge)*Math.sin(angle)
      return [x+u*Math.cos(tilt),center+v,z+u*Math.sin(tilt)]
    }
    for(let i=0;i<14;i++){
      const lo=a+i*len/14,hi=a+(i+1)*len/14
      mesh.quad(p(lo,-wide),p(hi,-wide),p(hi,wide),p(lo,wide),accent,2)
    }
  }
  loop(2.42,.16,.29,ink)
  loop(2.14,.097,-.68,violet,.83,tau*.85)
  loop(1.43,.052,.47,warm,Math.PI*.87,Math.PI*.76)
  // Suspended four-point prism gives the silhouette an unmistakable centre.
  for(let i=0;i<4;i++){
    const a=tau*i/4,b=tau*(i+1)/4
    const l=[x+Math.cos(a)*.59,center,z+Math.sin(a)*.59]
    const r=[x+Math.cos(b)*.59,center,z+Math.sin(b)*.59]
    mesh.quad(l,r,[x,center+.89,z],[x,center+.89,z],i%2?ink:warm,2)
    mesh.quad(r,l,[x,center-.89,z],[x,center-.89,z],i%2?violet:stone,2)
  }
  mesh.glow(x,center,z,ink,5.2)
}
