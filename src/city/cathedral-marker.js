import {block,elevation} from './atlas.js'
import {cathedralGate} from './cathedral-gate.js'

const {markerX:x,z,ink}=cathedralGate
const stone=0x291e36,bronze=0x997047,glass=0xa66692
export function paintCathedralMarker(mesh,tile){
  if(x<tile.x-block/2||x>=tile.x+block/2||z<tile.z-block/2||z>=tile.z+block/2)return
  const y=elevation(x,z)
  // Two lancet ribs frame a dark suspended disc and a thin corona. Fixed
  // tile geometry: no runtime lights, animated materials or colliders.
  mesh.box(x,y-.22,z,5.6,.64,4,stone,4)
  mesh.box(x,y+.42,z,4.4,.34,2.4,bronze,4)
  for(const s of [-1,1]){
    mesh.box(x+s*1.83,y+.62,z,.58,4.2,.72,stone,4)
    mesh.quad([x+s*2.12,y+4.82,z+.36],[x+s*1.54,y+4.82,z+.36],
      [x,y+7.82,z+.36],[x,y+7.1,z+.36],bronze,4)
  }
  const tau=Math.PI*2,center=y+4.88
  const p=(a,r)=>[x+r*Math.cos(a),center+r*Math.sin(a),z]
  for(let i=0;i<24;i++){
    const a=tau*i/24,b=tau*(i+1)/24
    mesh.quad(p(a,1.56),p(b,1.56),p(b,1.72),p(a,1.72),ink,2)
    mesh.quad(p(a,0),p(a,1.53),p(b,1.53),p(b,0),0x0d0915,4)
    if(i%3===0)mesh.quad(p(a,1.79),p(a+.045,1.79),p(a+.04,2.13),p(a+.005,2.13),glass,2)
  }
  mesh.glow(x,center,z,ink,3.8)
}
