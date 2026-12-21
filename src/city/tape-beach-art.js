import {elevation} from './atlas.js'
import {tapeBeachShelters,tapeShelterBays,tapeShelterBeamBase,tapeShelterRoof} from './tape-beach-shelter-plan.js'

const limestone=0xd8c6ad,aggregate=0x8c8275,fascia=0xa98d72
const wood=[0xa47960,0x966d55,0xad8065],soffit=0x65524b,metal=0x847267
const outline=[[-4.18,-4.88],[-3.72,-5.64],[-2.8,-6.05],[2.25,-6.05],[2.86,-5.48],
  [2.86,5.48],[2.25,6.05],[-2.8,6.05],[-3.72,5.64],[-4.18,4.88]]

export function paintTapeBeach(mesh,tile){
  if(Math.abs(tile.x)!==60||tile.z<420||tile.z>660)return false
  const shade=tapeBeachShelters.find(s=>s.tileX===tile.x&&s.tileZ===tile.z)
  if(!shade)return false
  const {x,y,z,side,roof,accent,posts,legs,seat}=shade
  const px=u=>x+side*u
  const p=(u,v,h)=>[px(u),y+h,z+v]
  const roofAt=([u,v],drop)=>p(u,v,tapeShelterRoof(u)-drop)
  const box=(b,color)=>mesh.box(b.x,b.y,b.z,b.w,b.h,b.d,color,4)

  // A low coastal cantilever: clipped corners, two visible fascia courses,
  // and a continuous timber soffit. The roof pitch carries every course;
  // none of the pale wall strips float across an open face.
  for(const [drop,color] of [[0,roof],[.32,soffit]])for(let i=1;i<outline.length-1;i+=2){
    mesh.quad(roofAt(outline[0],drop),roofAt(outline[i],drop),
      roofAt(outline[i+1],drop),roofAt(outline[i+2],drop),color,4)
  }
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length]
    mesh.quad(roofAt(a,0),roofAt(b,0),roofAt(b,.19),roofAt(a,.19),limestone,4)
    mesh.quad(roofAt(a,.19),roofAt(b,.19),roofAt(b,.32),roofAt(a,.32),fascia,4)
  }
  // Broad boards read at low resolution. The dark joints are the soffit
  // behind them, not an extra texture, glow, or row of tiny objects.
  for(let i=0;i<6;i++){
    const a=-4.85+i*1.62,b=a+1.548,l=-3.81,r=2.69
    mesh.quad(roofAt([l,a],.337),roofAt([r,a],.337),roofAt([r,b],.337),roofAt([l,b],.337),wood[i%wood.length],4)
  }
  for(const v of tapeShelterBays){
    // Two tapered exposed beams run over the two rear supports and carry
    // the seaward overhang. The street-facing bay stays completely open.
    const l=-3.95,r=2.62
    const beam=(u,hand,bottom)=>p(u,v+hand*(u===l?.132:.229),
      bottom?tapeShelterBeamBase(u):tapeShelterRoof(u)-.319)
    mesh.quad(beam(l,-1,true),beam(r,-1,true),beam(r,1,true),beam(l,1,true),metal,4)
    for(const s of [-1,1])mesh.quad(beam(l,s,false),beam(r,s,false),beam(r,s,true),beam(l,s,true),fascia,4)
    mesh.quad(beam(l,-1,false),beam(l,1,false),beam(l,1,true),beam(l,-1,true),metal,4)
  }
  for(const {foundation,post,capital} of posts){
    box(foundation,aggregate)
    box(post,limestone)
    box(capital,fascia)
  }
  for(const leg of legs)box(leg,aggregate)
  box(seat,0x94684e)

  // The concrete stays flush to the terrain; its muted glazed border is
  // an architectural edge, not a lane marking or a raised collision pad.
  const floor=(l,r,a,b,color)=>{
    const at=(u,v)=>[px(u),elevation(px(u),z+v)+.074,z+v]
    mesh.quad(at(l,a),at(l,b),at(r,b),at(r,a),color,4)
  }
  for(let i=-2;i<2;i++){
    const a=i*3.2,b=(i+1)*3.2
    floor(-3.2,-2.87,a,b,accent)
    floor(-2.87,1.08,a,b,i%2?0xa59a8a:0xb0a38e)
    floor(1.08,2.95,a,b,aggregate)
  }
  return true
}
