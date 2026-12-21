import {elevation} from './atlas.js'
import {tapeShelterBays,tapeShelterBeamBase,tapeShelterRoof} from './tape-beach-shelter-plan.js'
import {shelterKind,shelterTile} from './tape-beach-shelter-render.js'

const limestone=0xd8c6ad,aggregate=0x8c8275
const wood=[0xa47960,0x966d55,0xad8065],soffit=0x65524b,metal=0x847267
const outline=[[-4.18,-4.88],[-3.72,-5.64],[-2.8,-6.05],[2.25,-6.05],[2.86,-5.48],
  [2.86,5.48],[2.25,6.05],[-2.8,6.05],[-3.72,5.64],[-4.18,4.88]]

export function paintTapeBeach(mesh,tile){
  if(Math.abs(tile.x)!==60||tile.z<420||tile.z>660)return false
  return paintCityShelter(mesh,tile)
}

export function paintCityShelter(mesh,tile){
  const shade=shelterTile(tile)
  if(!shade)return false
  const {x,y,z,side,roof,accent,fascia,seatColor,posts,legs,seat}=shade
  const px=u=>x+side*u
  const p=(u,v,h)=>[px(u),y+h,z+v]
  const roofAt=([u,v],drop)=>p(u,v,tapeShelterRoof(u)-drop)
  const slab=shelterKind(shade.id,0),bench=shelterKind(shade.id,3)
  const box=(b,color,kind)=>mesh.box(b.x,b.y,b.z,b.w,b.h,b.d,color,kind)

  // A low coastal cantilever: clipped corners, two visible fascia courses,
  // and a continuous timber soffit. The roof pitch carries every course;
  // none of the pale wall strips float across an open face.
  for(const [drop,color] of [[0,roof],[.32,soffit]])for(let i=1;i<outline.length-1;i+=2){
    mesh.quad(roofAt(outline[0],drop),roofAt(outline[i],drop),
      roofAt(outline[i+1],drop),roofAt(outline[i+2],drop),color,slab)
  }
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length]
    mesh.quad(roofAt(a,0),roofAt(b,0),roofAt(b,.19),roofAt(a,.19),limestone,slab)
    mesh.quad(roofAt(a,.19),roofAt(b,.19),roofAt(b,.32),roofAt(a,.32),fascia,slab)
  }
  // Broad boards read at low resolution. The dark joints are the soffit
  // behind them, not an extra texture, glow, or row of tiny objects.
  for(let i=0;i<6;i++){
    const a=-4.85+i*1.62,b=a+1.548,l=-3.81,r=2.69
    mesh.quad(roofAt([l,a],.337),roofAt([r,a],.337),roofAt([r,b],.337),roofAt([l,b],.337),wood[i%wood.length],slab)
  }
  for(const v of tapeShelterBays){
    // Two tapered exposed beams run over the two rear supports and carry
    // the seaward overhang. The street-facing bay stays completely open.
    const l=-3.95,r=2.62
    const beam=(u,hand,bottom)=>p(u,v+hand*(u===l?.132:.229),
      bottom?tapeShelterBeamBase(u):tapeShelterRoof(u)-.319)
    mesh.quad(beam(l,-1,true),beam(r,-1,true),beam(r,1,true),beam(l,1,true),metal,slab)
    for(const s of [-1,1])mesh.quad(beam(l,s,false),beam(r,s,false),beam(r,s,true),beam(l,s,true),fascia,slab)
    mesh.quad(beam(l,-1,false),beam(l,1,false),beam(l,1,true),beam(l,-1,true),metal,slab)
  }
  for(let i=0;i<posts.length;i++){
    const {foundation,post,capital}=posts[i],kind=shelterKind(shade.id,i+1)
    box(foundation,aggregate,kind)
    box(post,limestone,kind)
    box(capital,fascia,kind)
  }
  for(const leg of legs)box(leg,aggregate,bench)
  box(seat,seatColor,bench)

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
