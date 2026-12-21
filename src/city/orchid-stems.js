import {block,elevation,gates,half,hash,oceanDepth,region,street} from './atlas.js'
import {lineX,trailAt} from './trails.js'
import {columnShape,columnContact,columnBoom,inColumn} from './column-profile.js'

// Only the painted stalk is load-bearing. From ground level the leaves and
// hanging lights can span an entire lane; do not make that air a wall or roof.
const shape=columnShape(7)
const tileKey=(x,z)=>Math.floor((x+half)/block)+2*half/block*Math.floor((z+half)/block)
const tiles=new Map()
// Reef flowers share the open-water fauna volume. Keep those thirteen as
// flexible vegetation rather than introducing an underwater stone forest.
export const rootedOrchids=[]
function site(x,z,height,color,turn,gate){
  const key=tileKey(x,z)
  let tile=tiles.get(key)
  if(!tile){tile={gate:[],wild:[]};tiles.set(key,tile)}
  const plant={x,z,height,color,turn,y:elevation(x,z)-1,h:height+1,base:.065*height,tip:.037*height}
  tile[gate?'gate':'wild'].push(plant)
  if(oceanDepth(x,z)===0)rootedOrchids.push(plant)
}
for(const g of gates)if(g.event==='seeds')for(const s of [-1,1]){
  const x=g.x+s*(18+3*g.order),oldZ=g.z+6*s
  // Three gate lilies originally stood in the drivable cross street. Keep
  // their overhang, but plant the newly solid roots outside the shoulder.
  const cross=Math.round(oldZ/block)*block,offset=oldZ-cross
  const z=cross+Math.sign(offset)*Math.max(14,Math.abs(offset))
  site(x,z,(s>0?32:22)+g.order*3,[0xff75da,0xc17bff,0x72ffff][g.order],g.order+s,true)
}
for(let cz=-half+block/2;cz<half;cz+=block)for(let cx=-half+block/2;cx<half;cx+=block){
  if(region(cx,cz)!==0)continue
  for(let i=0;i<3;i++){
    let x=cx+(hash(cx+63*cz+17*i)-.5)*101
    const z=cz+(hash(73*cx+i+cz)-.5)*113
    if(street(x,z)<16)continue
    const h=6+hash(i+751*cz+cx)*14,margin=.065*h+2.6
    // Keep roots off the existing dirt line without removing its flowers.
    const trail=trailAt(x,z,margin+1)
    if(trail){
      const middle=lineX(trail,z),delta=x-middle
      if(Math.abs(delta)<10+margin)x=middle+(Math.sign(delta)||1)*(10+margin)
    }
    site(x,z,h,i===1?0x9fe5ff:0xff9bfa,cx*.35,false)
  }
}
export const orchidsIn=(x,z)=>tiles.get(tileKey(x,z))
export function orchidSolid(p){
  return {x:p.x,z:p.z,y:p.y,h:p.h,w:2*p.base,d:2*p.base,kind:'sceneProp',orchidStem:p}
}
export const inOrchid=(b,x,y,z,margin)=>inColumn(shape,b.h,b.orchidStem.base,b.orchidStem.tip,x,y-b.y,z,margin)
export const orchidBoom=(b,x,y,z,dx,dy,dz,limit,pad)=>
  columnBoom(shape,b.h,b.orchidStem.base,b.orchidStem.tip,x,y-b.y,z,dx,dy,dz,limit,pad)
export const orchidContact=(out,b,bottom,x,z,s,c,length,width,radius)=>
  columnContact(out,shape,b.h,b.orchidStem.base,b.orchidStem.tip,bottom-b.y,x,z,s,c,length,width,radius)
