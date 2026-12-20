import {activities,block,elevation,gates,street} from './atlas.js'
import {chunks,chunkIndex} from './blocks.js'
import {climbs} from './climbs.js'
import {relics} from './relics.js'
import {cityPockets} from './pockets.js'
import {streetsAt} from './street-plan.js'

const stone=0x392946,shadow=0x241c35,slate=0x675273,opal=0xa98bac
const chalk=0xd7d1c5,green=0x83a988,rose=0xff87c0,amber=0xffc88d,iris=0xb99bff,ice=0x92e4d9
// Diagrams indexed west to east, 120 m per square. Don't infill the shrine,
// Drowned Court, Violet Vigil, or the two dressed portions of Moonchalk.
const rows=[
  '..eeso',
  '..lsol',
  'l..oec',
  'll.gos',
  'scegco',
  'leocsl'
]
// a = half extent along the frontage; d = half extent perpendicular to it.
// Keep all decorative geometry behind the shoulder, not on a drive surface.
const bounds={
  l:[4.8,1.8], e:[4.5,2], s:[5.6,2.7], o:[4,2.3], c:[6.5,3], g:[8.5,4]
}
const pocket=cityPockets.find(p=>p.id==='moonchalk')
const stopList=activities.filter(a=>a.zone===8)
export const sceneryRoadClearance=14
function keepClear(x,z,hw,hd){
  const meets=(X,Z,w,d)=>Math.abs(x-X)<hw+w&&Math.abs(z-Z)<hd+d
  // The axis-aligned envelope (not just the centre) must stay off road,
  // outside all established objects, and clear of playable landmarks.
  for(const a of [-hw,hw])for(const b of [-hd,hd])
    if(street(x+a,z+b)<sceneryRoadClearance)return false
  if(chunks[chunkIndex(x,z)].nearby.some(b=>meets(b.x,b.z,b.w*.5+2,b.d*.5+2)))return false
  if(streetsAt(x,z).some(b=>meets(b.x,b.z,b.radius+1,b.radius+1)))return false
  if(stopList.some(a=>meets(a.x,a.z,a.id==='violet'?21:8,a.id==='violet'?19:9)))return false
  if(gates.some(g=>meets(g.x,g.z,g.width*.5+5,9)))return false
  if(relics.some(r=>meets(r.x,r.z,5.5,5.5)))return false
  if(climbs.some(g=>meets(g.x,g.z+g.dir*46,12,56)))return false
  if(meets(pocket.entry.x,pocket.entry.z,10,9))return false
  // Chalk pools and cut planes span these lots; leave their silhouettes at
  // road level intact. Avoid existing Moonchalk beds and Orrery walkways.
  if((z>=635&&z<=825&&x>=671&&x<=775)||(z>=848&&z<=897&&x>=667&&x<=709))return false
  return true
}
// Empty southern approaches used to exceed 300 m. Interleave views on
// alternate sides instead of stacking all the new silhouettes in one vista.
const frontages=[
  [true,360,[[739,1,'l'],[806,1,'e'],[870,1,'s'],[926,1,'c'],[985,1,'l'],[1047,1,'o']]],
  [true,480,[[747,-1,'l'],[805,1,'c'],[866,-1,'e'],[927,1,'s'],[984,1,'l'],[1045,-1,'o']]],
  [true,600,[[751,1,'e'],[805,-1,'l'],[871,1,'s'],[924,-1,'c'],[988,1,'o'],[1049,-1,'l']]],
  [false,720,[[401,1,'s'],[447,-1,'l'],[573,1,'c'],[648,1,'o']]],
  [false,840,[[398,-1,'c'],[445,1,'s'],[513,-1,'l'],[568,1,'e'],[646,1,'o']]],
  [false,960,[[407,1,'l'],[445,-1,'o'],[522,1,'s'],[563,-1,'e'],[651,-1,'c']]],
  // Drowned Court's center is already dense; frame its outside avenues.
  [true,360,[[409,1,'l'],[532,1,'e'],[618,1,'l']]],
  [true,600,[[409,-1,'e'],[535,1,'c'],[632,1,'l']]]
]
function assign(){
  const sites=new Map()
  function place(form,x,z,vertical,turn,variant){
    const [span,depth]=bounds[form],hw=vertical?depth:span,hd=vertical?span:depth
    const id=chunkIndex(x,z),c=chunks[id],list=sites.get(id)??[]
    if(list.length===4||Math.abs(x-c.x)+hw>block/2||Math.abs(z-c.z)+hd>block/2)return false
    if(!keepClear(x,z,hw,hd))return false
    if(list.some(q=>Math.abs(q.x-x)<q.hw+hw+4&&Math.abs(q.z-z)<q.hd+hd+4))return false
    list.push(Object.freeze({form,x,z,hw,hd,vertical,turn,variant,cell:id}))
    sites.set(id,list)
    return true
  }
  for(const [vertical,road,features] of frontages)
    for(const [station,side,form] of features){
      tryFeature:for(const cross of [18.75,22.5,26,32])for(const shift of [0,5,-5,9,-9]){
        const x=vertical?road+side*cross:station+shift,z=vertical?station+shift:road+side*cross
        if(place(form,x,z,vertical,side,Math.floor(station/9)%3))break tryFeature
      }
    }
  for(let row=0;row<rows.length;row++)for(let col=0;col<rows[row].length;col++){
    const form=rows[row][col]
    if(!bounds[form])continue
    const cx=420+block*col,cz=420+block*row
    const id=chunkIndex(cx,cz),direction=(col+row)%2?1:-1
    if(sites.has(id)&&cx<720)continue
    // Prefer the district's north/south approaches, then its interlinks.
    const facing=col<=1||col===4||col===5
    candidate:for(const vertical of [facing,!facing])for(const sign of [direction,-direction])
      for(const longitudinal of [0,18,-18,32,-32]){
        const side=sign*(form==='g'?40:42)
        const x=cx+(vertical?side:longitudinal),z=cz+(vertical?longitudinal:side)
        if(place(form,x,z,vertical,sign,(row*3+col)%3))break candidate
      }
  }
  return sites
}
const lots=assign()
export const basilicaScenery=Object.freeze(Array.from(lots.values()).flat())

// Six silhouettes share the existing compact city mesh, facade shader and
// glow pool. No textures, per-frame animation, props, physics or LOD batches.
export function paintBasilicaPerimeter(mesh,tile){
  // A fast rejection avoids allocating anything in the rest of the city.
  if(tile.x<420||tile.z<420)return
  const sites=lots.get(chunkIndex(tile.x,tile.z))
  if(sites)for(const site of sites)paintSite(mesh,site)
}

function paintSite(mesh,site){
  const {form,x,z,vertical,turn,variant}=site
  const tx=(u,v)=>x+(vertical?v:u)*turn,tz=(u,v)=>z+(vertical?u:v)*turn
  const ground=elevation(x,z)
  const p=(u,y,v)=>[tx(u,v),ground+y,tz(u,v)]
  const at=(u,y,v)=>{const a=tx(u,v),b=tz(u,v);return [a,elevation(a,b)+y,b]}
  const box=(u,y,v,w,h,d,color,mode=0)=>mesh.box(tx(u,v),ground+y,tz(u,v),vertical?d:w,h,vertical?w:d,color,mode)
  const quad=(a,b,c,d,ink,mode=0)=>mesh.quad(p(...a),p(...b),p(...c),p(...d),ink,mode)
  const glow=(u,y,v,color,r)=>mesh.glow(tx(u,v),ground+y,tz(u,v),color,r)
  const tileAt=(u,v,w,d,ink,y=.048,mode=4)=>{
    mesh.quad(at(u-w/2,y,v-d/2),at(u+w/2,y,v-d/2),at(u+w/2,y,v+d/2),at(u-w/2,y,v+d/2),ink,mode)
  }
  function gem(u,y,v,w,h,ink){
    const l=[u-w,y,v],r=[u+w,y,v],hi=[u,y+h,v],lo=[u,y-h*.55,v],tip=[u,y,v-.25]
    quad(l,tip,hi,hi,ink,2);quad(tip,r,hi,hi,chalk)
    quad(l,lo,tip,tip,slate);quad(lo,r,tip,tip,ink,2)
  }
  function ring(u,y,v,a,b,ink,w,st=0,end=2*Math.PI,n=12){
    // Bow the light plane toward traffic so the outline can be read
    // well before reaching it, without extending across the shoulder.
    const point=(t,k)=>{
      const width=(a+k)*Math.cos(t)
      return [u+width*.917,y+(b+k)*Math.sin(t),v+width*(variant===1?-.399:.399)]
    }
    for(let i=0;i<n;i++){
      const A=st+(end-st)*i/n,B=st+(end-st)*(i+1)/n
      quad(point(A,-w),point(B,-w),point(B,w),point(A,w),ink,2)
    }
  }
  switch(form){
    case 'l':{ // Violet Vigil: narrow lancets with a warm floating bell.
      const h=7.8+1.15*variant
      tileAt(0,0,9.3,3.3,shadow)
      for(const s of [-1,1]){
        box(2.85*s,-.17,0,1.1,.98,2.5,stone,4)
        const side=[2.92*s,h*.64,0],head=[0,h+.25,0],near=[.20*s,h-1.09,-.42]
        quad([3.16*s,.7,.62],[3.16*s,h*.62,.62],head,[2.55*s,h*.61,-.61],s>0?slate:stone,4)
        quad([2.57*s,.70,-.34],[2.57*s,h*.628,-.37],near,[2.42*s,h*.61,-.46],iris,2)
        quad(side,[3.17*s,h*.69,.61],[.20*s,h+.3,.2],head,opal)
      }
      gem(0,h*.65,0,1.13,1.39,amber)
      ring(0,h*.65,-.31,1.56,1.93,rose,.045,.30,Math.PI*1.57,9)
      glow(0,h*.67,-.23,iris,5.0)
      break
    }
    case 'e':{ // Black Sun: light grazing a dark, almost closed crescent.
      const h=6.2+variant*.69
      box(0,-.25,0,8.35,.86,3.3,shadow,4)
      box(0,.60,0,5.9,.26,2,slate)
      for(const s of [-1,1])box(s*1.9,.75,.53,.58,3.62,.65,stone,4)
      ring(0,h,0,3.87,3.05,slate,.34,.45,Math.PI*2-.45,14)
      ring(.08,h,-.33,3.82,3.0,variant===1?amber:iris,.075,.68,Math.PI*1.55,9)
      gem(-1,h+.50,-.34,.66,.83,rose)
      glow(-.72,h+1.15,-.4,rose,4.35)
      break
    }
    case 's':{ // South wall ruins: split silhouettes in front of tall spires.
      tileAt(0,0,10.8,5,shadow,.047)
      for(const [u,v,w,h] of [[-3.85,-.44,1.12,3.25],[.03,.61,1.47,6.65],[3.65,-.62,.84,4.7]]){
        const top=h+.53*variant,tip=[u+w*.36,top,v]
        const base=[[u-w,-.3,v-.91],[u+w,-.3,v-.91],[u+w*.84,-.3,v+.89],[u-w*.83,-.3,v+.89]]
        for(let i=0;i<4;i++)quad(base[i],base[(i+1)%4],tip,tip,i%2?stone:slate,4)
        quad([u-w*.53,.32,v-.96],[u-w*.40,.32,v-.96],[u+w*.32,top-.12,v-.025],[u+w*.21,top-.13,v-.025],iris,2)
      }
      gem(.40,7.56+variant*.55,.6,.51,.95,ice)
      break
    }
    case 'o':{ // Orrery approaches: brass planes around a standing gnomon.
      const h=7.2+.63*variant
      box(0,-.30,0,6.3,.80,3.75,shadow,4)
      box(0,.48,0,4.1,.31,2.45,slate)
      box(0,.75,.49,.79,h-.3,.65,stone,4)
      ring(0,h,-.28,3.31,2.28,amber,.133,.3,Math.PI*2.15,15)
      ring(0,h+.14,.12,2.03,3.18,iris,.071,0,Math.PI*2,12)
      gem(0,h,.02,.65,1.13,chalk)
      for(const i of [-1,1])gem(2.62*i,h+.60*i,-.37,.37,.45,amber)
      glow(0,h,-.2,amber,5.4)
      break
    }
    case 'g':{ // Moonchalk outside the actual pools: chalk and sheltered reeds.
      for(let i=0;i<4;i++){
        const u=(i-1.5)*3.54
        tileAt(u,0,3.48,7.6,i%2?0x637581:slate,.05)
        for(const [j,l] of [[-1,-1],[1,1]]){
          const v=2.5*l,u0=u+j*.93,w=.86+.19*((i+variant)%3)
          const b=[at(u0-w,.06,v-.7),at(u0+w,.06,v-.7),at(u0+w,.06,v+.6),at(u0-w,.06,v+.6)]
          const tip=at(u0+w*.29,.61+.43*((i+variant)%3),v+.12)
          for(let k=0;k<4;k++)mesh.quad(b[k],b[(k+1)%4],tip,tip,k%2?chalk:opal,4)
          const a=at(u0,.04,v-1),c=at(u0+.18,.04,v-.91),d=at(u0+.31,1.22,v-1.17)
          mesh.quad(a,c,d,d,green)
        }
      }
      tileAt(0,0,14.4,.15,ice,.07,2)
      break
    }
    case 'c':{ // Small loggias at the outer streets, turned away from lanes.
      tileAt(0,0,12.8,5.6,stone)
      const h=4.2+.55*variant
      for(const s of [-1,1]){
        box(4.88*s,-.25,0,1.3,1.05,2.51,stone,4)
        box(4.88*s,.68,0,.61,h,.87,slate,4)
        box(4.88*s,h+.64,0,1.34,.35,1.63,opal)
      }
      for(let i=-3;i<3;i++){
        const a=i*1.78,b=a+1.78,t=h+1.34
        quad([a,t,-2.61],[b,t,-2.61],[b,t+1.44,.21],[a,t+1.44,.21],i%2?slate:stone,4)
        quad([a,t+1.44,.21],[b,t+1.44,.21],[b,t,-.2+2.6],[a,t,-.2+2.6],i%2?opal:stone,4)
      }
      box(0,h+1.25,-2.62,10.7,.13,.14,iris,2)
      for(let i=-1;i<=1;i++)gem(i*1.91,h+.41,.06,.36,.78,amber)
      glow(0,h+.29,-.15,amber,4.75)
    }
  }
}
