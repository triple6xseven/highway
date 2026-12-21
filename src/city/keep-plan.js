import {galleryLamp,galleryLampSolid} from './gallery-lamps.js'

// The gate, galleries and crossing share a single footprint with the collision
// grid. The southern and northern processional ways meet in an open rotunda.
export const bells=[648,606,554,480,391,329,264]
export const keep=[]
export const statues=[]
for(const side of [-1,1]){
  // The outer pair frames the last Seven Bells gate without taking up the
  // Glassline boundary cross street or either of its shoulders.
  for(const z of [667,623,541,409,255]){
    statues.push({x:480+side*(z===541?20:17),z,side})
  }
}
const side=[-1,1]
const add=(model,x,z,scale,turn=0,rise=0)=>keep.push({model,x:480+x,z,scale,turn,rise})
for(const s of side){
  const pair=(type,x,z,k,r=0,a=0)=>add(type,x*s,z,k,-s*a,r)
  // Two choir wings frame the east-west cross street north of the Bell
  // gate. Keep the central gate where it is; set back the whole wing
  // (stone and collision footprint), not just its wall boxes.
  pair('tower',19,614,1.58,0,.24)
  pair('nave',37,625,1.62,0,.13)
  // These towers also clear the old Silverwater meet bollards, whose
  // stable street IDs are part of saved replays and LAN impacts.
  pair('tower',32,581,2.4,1)
  pair('nave',77,575,1.45,.84,.28)
  pair('tower',99,576,2.91,1,.46)
  // Leave the two grid avenues (x=360 and x=600) open alongside
  // the estate. Both the scenery and its solids use these setbacks.
  pair('nave',156,563,2.24,1,.4)
  pair('tower',17,650,.89)
  pair('nave',32,550,1.53,.1,1.26)
  pair('tower',60,539,1.82,.83)
  pair('tower',148,519,2.34,1)
  pair('nave',91,423,1.94,.76,.92)
  pair('tower',63,400,2.44,1,.21)
  pair('tower',20,392,2.04)
  pair('nave',41,386,1.76,0,.07)
  pair('nave',69,346,2.49,.94,1.2)
  pair('tower',20,264,1.57)
  pair('nave',43,269,1.82,.8,.55)
  // Opposite the guardians, recess the entire tower footprint past the
  // outside lane (both the visible stone and the shared collision solid).
  pair('tower',54,219,2.62,1,.14)
  pair('tower',143,319,2.38,1)
  for(const z of [288,320,352])pair('tower',29,z,1.3+.38*Math.cos(z),.34)
  for(let n=0;n<6;n++)pair('spire',149+15*Math.sin(n*33),n===4?581:268+80*n,1.6+.7*Math.sin(n*3.4),1,.23*n)
  // High, inverted chapels are suspended above the approach.
  for(const z of [265,443,606])pair('inverted',85+29*Math.cos(z),z,1.72,.87,.7)
}
add('gate',0,606,1)
add('gate',0,392,1.07)
add('gate',0,264,1,Math.PI)
for(const z of [648,576,554])add('arch',0,z,.97)
for(let i=0;i<8;i++)add('vault',0,272+i*16,1)
// Keep the side entrances on the cross street, beyond the through lanes.
for(const s of side)add('arch',s*105,480,1.24,Math.PI*s*.5)

// Append after the established solids to keep their stable serial numbers.
export const galleryLampSolids=keep.filter(s=>s.model==='vault').flatMap(({x,z,scale})=>
  side.map(s=>galleryLampSolid(x+s*galleryLamp.offset*scale,z,scale)))

export function sanctumWalls(put){
  function wall(x,z,w,d,h,y=0){put({kind:'keep',x,z,w,d,h,y})}
  for(const {x,z} of statues)wall(x,z,3.8,3.8,8.5)
  for(const {model,x,z,scale,turn} of keep){
    if(model==='inverted')continue
    if(model==='arch'||model==='gate'||model==='vault'){
      const step=model==='vault'?13.6:13
      const dx=Math.cos(turn)*step*scale,dz=Math.sin(turn)*step*scale
      for(const s of side)wall(x+dx*s,z+dz*s,2.9*scale,model==='vault'?16:3*scale,14*scale)
      if(model==='gate'||model==='vault')wall(x,z,24*scale,model==='gate'?7:16,9,model==='gate'?20*scale:18)
    }else{
      const k=model==='nave'?12.5:5.7
      wall(x,z,k*scale,k*scale,(model==='nave'?16:20)*scale)
    }
  }
}
