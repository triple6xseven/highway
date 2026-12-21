import {elevation} from '../src/city/atlas.js'
import {curb,paved} from '../src/city/curbs.js'
import {trailAt} from '../src/city/trails.js'

// Independent per-face sampler, with no row reuse. Keep the precise
// positions, alternate finishes, grate faces and gaps at both gate types.
export function faceByFace(m,tile,gate){
  if(!paved(tile.x,tile.z))return
  const p=(axis,side,s,d,h)=>{
    const x=tile.x+(axis?d*side:s)
    const z=tile.z+(axis?s:d*side)
    return [x,elevation(x,z)+h,z]
  }
  for(const axis of [0,1])for(const side of [-1,1])for(let i=0;i<16;i++){
    if(!axis&&i>=6&&i<10&&(gate&&side===-gate.dir||trailAt(tile.x,tile.z)))continue
    const a=-curb.end+i*curb.end/8,b=a+curb.end/8
    const liftA=i===0?curb.low:curb.rise,liftB=i===15?curb.low:curb.rise
    m.quad(p(axis,side,a,curb.edge,.013),p(axis,side,b,curb.edge,.013),
      p(axis,side,b,curb.face,liftB),p(axis,side,a,curb.face,liftA),0x55476b)
    m.quad(p(axis,side,a,curb.face,liftA),p(axis,side,b,curb.face,liftB),
      p(axis,side,b,curb.lip,liftB-.012),p(axis,side,a,curb.lip,liftA-.012),i%4===0?0x927887:0x735f82)
    m.quad(p(axis,side,a,curb.lip,liftA-.012),p(axis,side,b,curb.lip,liftB-.012),
      p(axis,side,b,curb.back,liftB*.42),p(axis,side,a,curb.back,liftA*.42),i%2?0x423652:0x493856,4)
    if(i%4===2){
      const x=tile.x+(axis?side*49.11:a+2),z=tile.z+(axis?a+2:side*49.11)
      const w=axis?.21:.335,d=axis?.335:.21,y=elevation(x,z)+.245
      m.quad([x-w,y,z-d],[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],0x717185,8)
    }
  }
}
