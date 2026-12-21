import {elevation} from './atlas.js'
import {chunkIndex} from './blocks.js'

// Static landmarks beside the existing scenic arrivals, not new obstacles.
// Each is baked into the street tile and makes one pocket recognizable
// from the approach even before the district name is on screen.
export const vistaLandmarks=Object.freeze([
  Object.freeze({id:'windglass',x:858,z:-937}),
  Object.freeze({id:'copper',x:821,z:268}),
  Object.freeze({id:'moonchalk',x:702,z:754})
])
const byTile=new Map(vistaLandmarks.map(item=>[chunkIndex(item.x,item.z),item]))

export function paintVistaLandmark(mesh,tile){
  const item=byTile.get(chunkIndex(tile.x,tile.z))
  if(!item)return false
  const {id,x,z}=item,y=elevation(x,z)
  const p=(u,v,w)=>[x+u,y+v,z+w]
  const box=(u,v,w,a,b,c,ink,mode=0)=>mesh.box(x+u,y+v,z+w,a,b,c,ink,mode)
  const face=(a,b,c,d,ink,mode=0)=>{
    mesh.quad(a,b,c,d,ink,mode)
    mesh.quad(d,c,b,a,ink,mode)
  }
  if(id==='windglass'){
    // A slim three-vane weather instrument, angled across the avenue.
    box(0,-.10,0,2.4,.43,2.2,0x405e66,4)
    box(0,.29,0,.32,4.76,.36,0x597878)
    for(let i=0;i<3;i++){
      const h=2.75+i*.80
      const root=p(0,h,0),tip=p(-1.3+i*.31,h+.70,-1.47+i*.18)
      face(root,tip,p(-.49,h+.57,-.33),p(0,h+.25,0),i===2?0xa9d2c2:0x718f86)
    }
    box(0,5,0,.44,.28,.44,0xc0f4eb,2)
  }else if(id==='copper'){
    // An amber lantern trellis, with gaps between the folded copper leaves.
    box(0,-.1,0,2.55,.37,2.0,0x624449,4)
    box(0,.23,0,.36,4.30,.42,0x64414a)
    for(const s of [-1,1]){
      face(p(0,4.35,0),p(.26,4.17,s*1.72),p(-.89,3.98,s*1.12),p(-.48,4.61,s*.54),s<0?0xc47851:0xa35541)
      box(-.43,3.31+(s+1)*.18,s*1.08,.32,.78,.34,0xffcb76,2)
    }
    mesh.glow(x-.43,y+3.8,z,0xffbe6e,2.6)
  }else{
    // An open, broken moon above layered chalk; read the shape from either approach.
    box(0,-.08,0,2.75,.41,2.15,0x85819a,4)
    box(0,.31,0,1.56,.54,1.48,0xb7b2c4,4)
    box(0,.78,0,.42,1.24,.47,0x8e88a6)
    const at=(i,r)=>{const a=(-.20+i/7*.70)*Math.PI*2;return p(0,3.23+r*Math.sin(a),r*Math.cos(a))}
    // A little more than half a turn; the missing arc makes a distinct crescent.
    for(let i=0;i<7;i++)face(at(i,1.66),at(i+1,1.66),at(i+1,1.24),at(i,1.24),i%2?0xd0c8e3:0xf2e5e3)
    box(0,3.04,.36,.25,.54,.25,0xd4caff,2)
  }
  return true
}
