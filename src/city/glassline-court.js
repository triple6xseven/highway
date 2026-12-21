import {block,elevation} from './atlas.js'
import {glasslineCourt,courtPosts,courtFeet,courtWall,courtLegs,courtSeat,courtBack} from './glassline-court-plan.js'

// A quiet corner on the Glassline bypass, outside the stunt run-up and
// both carriageways. This one shelter belongs to the existing opaque tile.
export {glasslineCourt}
const slate=0x34304a,steel=0x4c5265,soffit=0x203649,edge=0xe0e3c9
const warm=0xc18a55,shadow=0x4d4358
const roofGlaze=[[0xa1c6d0,0x739bb9,0x739bb9,0xb7d2ca],[0x547184,0x547184,0x547184,0x547184]]
const floorInlay=[0x65577c,0x587282,0x467c7c,0x756474]
const sunbreak=[
  [0xb69bc7,0x575886],[0x84bccc,0x456789],[0xcabda6,0x706384],
  [0x9acfba,0x507987],[0x7d9fc6,0x555f88]
]
const interior=([x,z])=>[.9*x,.9*z,.055]
const roof=[[-8.75,5.75,-4.55,5.12,3.98],[-4.0,4.87,-5.24,5.01,4.0],
  [.15,5.18,-5.83,5.19,3.72],[5.3,6.42,-5.52,5.71,3.27],[8.95,7.53,-3.97,6.18,2.88]]
const corners=[[-8.7,-6.5],[7.6,-6.5],[9.4,-4.4],[9.4,4.8],[7.2,6.6],[-7.3,6.6],[-9.35,4.3],[-9.35,-4.5]]

export function paintGlasslineCourt(m,tile){
  const {x,z}=glasslineCourt
  if(x<tile.x-block*.5||x>=tile.x+block*.5||z<tile.z-block*.5||z>=tile.z+block*.5)return
  const y=elevation(x,z)
  const at=(u,h,v)=>[x+u,y+h,z+v]
  const box=(b,c,mode=0)=>m.box(b.x,b.y,b.z,b.w,b.h,b.d,c,mode)
  const floor=(u,v,h)=>[x+u,elevation(x+u,z+v)+h,z+v]
  // Inlaid stone apron, not a raised pad or a new driveable surface.
  for(let i=0;i<corners.length;i++){
    const [a,b]=corners[i],[c,d]=corners[(i+1)%corners.length]
    m.quad(floor(a,b,.055),floor(c,d,.055),floor(.9*c,.9*d,.055),floor(.9*a,.9*b,.055),i<3?steel:slate,4)
  }
  // Four broad stone facets continue the colors of the wing above. Pair
  // the old single-triangle sectors without submitting degenerate faces.
  for(let i=0;i<corners.length;i+=2){
    const at=j=>floor(...interior(corners[j%corners.length]))
    m.quad(at(i),at(i+1),at(i+2),floor(.84,-.92,.055),floorInlay[i/2],4)
  }
  // Two supports carry the asymmetric folded ceramic wing. All visible
  // surfaces are opaque material facets; no glow sprite or new shader.
  for(const post of courtPosts)box(post,steel)
  for(const foot of courtFeet)box(foot,slate,4)
  const lip=([u,h,v,b,w],i,depth=0)=>i===0?at(u,h-depth,v):i===1?at(u,b+.50-depth,w*.28):at(u,b-depth,w)
  for(let i=0;i<roof.length-1;i++){
    const a=roof[i],b=roof[i+1]
    for(let j=0;j<2;j++){
      m.quad(lip(a,j),lip(b,j),lip(b,j+1),lip(a,j+1),roofGlaze[j][i],4)
      m.quad(lip(a,j,.31),lip(b,j,.31),lip(b,j+1,.31),lip(a,j+1,.31),j===0?soffit:slate)
    }
    m.quad(lip(a,0),lip(b,0),lip(b,0,.31),lip(a,0,.31),edge)
    m.quad(lip(a,2),lip(b,2),lip(b,2,.31),lip(a,2,.31),steel)
  }
  for(const a of [roof[0],roof.at(-1)])for(let j=0;j<2;j++)
    m.quad(lip(a,j),lip(a,j+1),lip(a,j+1,.31),lip(a,j,.31),edge)
  // Faceted sunbreaks rise out of the original low wall. Their folded
  // silhouette reads from the south approach and from the avenue beside
  // the court, without a new prop, light source or transparent layer.
  box(courtWall,slate,4)
  for(const [i,[light,dark]] of sunbreak.entries()){
    const u=-4.4+i*1.72,v=3.0+i*.082
    const lo=at(u,.50,v+.42),fold=at(u+.64,.50,v+.035),hi=at(u+1.4,.50,v+.48)
    const shoulder=at(u-.17,2.92+i*.17,v+.44),peak=at(u+.67,3.60+i*.14,v+.03)
    const notch=at(u+1.10,2.55+i*.19,v+.47)
    m.quad(lo,fold,peak,shoulder,light,4)
    m.quad(fold,hi,notch,peak,dark,4)
  }
  for(const leg of courtLegs)box(leg,shadow)
  box(courtSeat,warm)
  box(courtBack,warm)
}
