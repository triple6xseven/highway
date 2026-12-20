import {cell,elevation} from './atlas.js'

// Only the four blocks beyond Solstice Square share this weathered palette.
// Clad the avenue-facing surface of existing solids in flutes instead
// of inventing new invisible crash walls or putting a sculpture in the road.
const paleSlate=0x9eaead,edgeSlate=0x698685,deepSlate=0x46656b
const mineral=[0x547477,0x829b97,0x687d81]
const zinc=0x718d8d,verdigris=0x64948a,oxidized=0xbaa68a

function flutes(m,b,side,heights){
  const front=b.x+side*b.w*.5
  const gap=b.d*.145
  for(let i=0;i<heights.length;i++){
    const center=b.z+(i-(heights.length-1)*.5)*gap
    const radius=gap*.462
    const pt=(a,t,d)=>{
      const z=center+a*radius+.39*t*t-.22*t
      const x=front+side*d
      return [x,elevation(x,z)+.12+t*heights[i],z]
    }
    const skirt=(a,d)=>pt(a,0,d)
    const rim=(a,d)=>pt(a*.78,1,d*.61+.21)
    // An angled lintel lets light on one wall and leaves the next in shade.
    // These are broad folded planes, not micro-lines or bright glass cuts.
    for(const [a,d,c,e,col] of [
      [-1,.29,-.61,.91,edgeSlate],[-.61,.91,.39,.61,paleSlate],[.39,.61,1,.29,deepSlate]
    ])m.quad(skirt(a,d),skirt(c,e),rim(c,e),rim(a,d),col)
    m.quad(rim(-1,.29),rim(-.61,.91),rim(.39,.61),rim(1,.29),zinc)
  }
}

function bed(m,x,z,turn){
  const pt=(a,b)=>[a,elevation(a,b)+.031,b]
  for(let j=0;j<4;j++){
    const a=x+(j===0||j===3?cell:0),b=z+j*cell
    const width=j===0||j===3?1:3
    for(let i=0;i<width;i++){
      const u=a+i*cell
      m.quad(pt(u+cell,b),pt(u+cell,b+cell),pt(u,b+cell),pt(u,b),mineral[turn?2-i:i])
    }
  }
}

function fin(m,b,offset,span,height,main){
  // The roof already has its central crown. Fit the wind survey instrument
  // on the exposed western ledge and aim every fin upwind (toward -Z).
  const x=b.x-b.w*.416,y=b.top-.035,z=b.z+offset
  const at=(u,t)=>{
    const tip=u===0?1:u<0?.85:.56
    return [x+.11*u+(.35-.51*Math.abs(u))*t,y+.39+height*tip*t,z+span*u*.5-.78*t]
  }
  m.box(x,y,z,.41,.42,span*.92,zinc)
  for(const s of [-1,0]){
    const trim=.83
    m.quad(at(s,0),at(s+1,0),at(s+1,trim),at(s,trim),s<0?main?paleSlate:zinc:verdigris)
    m.quad(at(s,trim),at(s+1,trim),at(s+1,1),at(s,1),s<0?oxidized:edgeSlate)
  }
}

export function paintWindglass(m,c){
  const {x,z}=c
  if(x!==780&&x!==900||z!==-900&&z!==-1020)return false
  const side=x===780?1:-1,north=z===-1020
  const building=c.solids.find(b=>b.kind==='tower'&&(b.x-x)*side>16&&b.z-z>16)
  if(!building)return false
  if(side>0){
    flutes(m,building,side,north?[3.5,5.95,5.15,3.8]:[4.2,5.7,4.8])
    bed(m,813,north?-1026:-909,north)
  }else{
    flutes(m,building,side,north?[3.85,5.55,5.9,4.1]:[3.15,4.7,5.15,3.6])
    if(north){
      fin(m,building,-3.45,5.1,6.55,true)
      fin(m,building,3.4,4.55,4.8,false)
    }else fin(m,building,-.64,5.58,5.75,true)
  }
  return true
}


// Ground-level survey port behind the three north-frontage rails. The
// rooftop fins and their facades are unchanged. Put the planted plinth
// in the protected strip between the existing rails and the low tower,
// leaving the cross street's sidewalk and the avenue completely open.
export function paintWindglassStation(m,c){
  if(c.x!==900||c.z!==-1020)return false
  const tower=c.solids.find(b=>b.kind==='tower'&&b.x<c.x-16&&b.z>c.z+16)
  if(!tower)return false
  // Keep both wings visible around the original kiosk and lamp.
  const x=tower.x-tower.w*.5+14.05,z=tower.z+tower.d*.5+.58
  const y=elevation(x+5,z+1.25)
  const slab=0x535f61,post=0x425c5e,dark=0x4b7678,green=0x729e97,light=0xaac0b1
  const box=(u,h,v,w,H,d,paint)=>m.box(x+u,y+h,z+v,w,H,d,paint)
  box(5.2,-.055,1.26,10.4,.41,2.52,slab)
  box(1.05,.34,1.62,.28,2.53,.39,post)
  box(4.98,.34,1.85,.30,2.59,.41,post)
  box(9.49,.34,1.03,.30,2.04,.41,post)
  // Two unequal banks of tilted baffles, with the longer wing raised
  // into the wind. Real gaps let the background show between the plates.
  const wing=(u,v,U,V,h,H,slats,inks)=>{
    const point=(t,k,lip=0)=>{
      const lift=h+(H-h)*t+.22*Math.sin(Math.PI*t)
      return [x+u+(U-u)*t,y+.43+lift*k,z+v+(V-v)*t-.32*k+lip]
    }
    for(let i=0;i<slats.length;i++){
      const [a,b]=slats[i]
      m.quad(point(0,a,.07),point(1,a,.07),point(1,b),point(0,b),inks[i])
    }
    m.quad(point(0,1),point(1,1),point(1,1,.36),point(0,1,.36),light)
    m.quad(point(0,.29),point(0,.39),point(0,.39,.39),point(0,.29,.39),post)
  }
  wing(.76,1.72,5.04,2.08,2.49,2.88,[[.12,.28],[.35,.49],[.57,.71],[.79,.98]],
    [dark,green,0x67938d,0x8fad9e])
  wing(5.87,1.08,9.78,.74,2.18,1.68,[[.18,.37],[.46,.63],[.72,.97]],
    [0x476c6f,0x658e87,0x88a598])
  // A low wind instrument in the opening, not an illuminated sign.
  box(5.55,.365,1.36,.41,1.40,.43,0x6d807a)
  const a=[x+5.25,y+1.73,z+1.41],b=[x+5.77,y+1.74,z+1.37]
  m.quad(a,b,[x+5.94,y+1.93,z+1.17],[x+5.40,y+1.88,z+1.03],0x7ca8a3)
  m.quad(a,[x+5.40,y+1.88,z+1.03],[x+5.44,y+1.95,z+1.44],[x+5.26,y+1.84,z+1.61],oxidized)
  return true
}
