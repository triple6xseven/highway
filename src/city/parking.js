// Switchback decks in the flat block west of Skyglass. Rectangles are
// shared by the floor solver, the facade batch and the camera.
export const parkingTile=c=>c.x===420&&c.z===180
const decks=[
  [394,462,140,220,7],[378,394,140,164,7],
  [394,446,140,220,14],[446,462,198,220,14]
]
const climbs=[
  {x:386,start:220,end:164,base:0},
  {x:454,start:162,end:198,base:7}
]
const fascia=Object.freeze({kind:'sceneProp',x:400,y:7,z:220,w:6,h:6,d:.45})
// Appended after the existing city solids so this facade doesn't renumber
// parking decks, rooftops or the seeded buildings that come after them.
export const parkingFasciaSolid=add=>add({...fascia})

export function parkingSolids(add){
  for(const [a,b,c,d,top] of decks)add({kind:'deck',x:(a+b)/2,z:(c+d)/2,w:b-a,d:d-c,y:top-.46,h:.46})
  for(const [x,z,y] of [[386,140,7],[454,220,14]])
    add({kind:'rail',x,z,y,w:16,h:.56,d:.25})
  for(const x of [396,444])for(const z of [143,180,217])
    add({kind:'support',x,z,w:1.35,d:1.35,y:0,h:14})
}
export function parkingFloor(x,z,altitude,out){
  if(x<378||x>462||z<140||z>220)return
  for(const r of climbs){
    if(Math.abs(x-r.x)>8)continue
    const t=(z-r.start)/(r.end-r.start)
    if(t<0||t>1)continue
    const y=r.base+7*t
    if(y<out.y||y>altitude+.65)continue
    out.y=y
    out.structure=r
    out.gx=0
    out.gz=7/(r.end-r.start)
  }
}
const cyan=0x5fffea,pink=0xff579c
export function paintParking(m,tile){
  for(const b of tile.solids){
    if(b.kind==='rail'||b.kind==='sceneProp')continue
    const tint=b.top===7?cyan:pink
    m.box(b.x,b.y,b.z,b.w,b.h,b.d,0x443957,4)
    if(b.kind==='support'){
      for(const h of [1,8])m.box(b.x,h,b.z,1.39,.35,1.39,h===1?cyan:pink,2)
      continue
    }
    for(const s of [-1,1]){
      m.box(b.x,b.top-.24,b.z+s*b.d/2,b.w,.09,.08,tint,2)
      m.box(b.x+s*b.w/2,b.top-.24,b.z,.08,.09,b.d,tint,2)
    }
    for(let i=0;i< b.w-6;i+=9)
      m.box(b.x-b.w/2+i+3,b.y-.07,b.z,.23,.09,b.d*.89,0xb7d6ff,2)
  }
  for(const r of climbs){
    const {x,start,end,base}=r,tint=base?pink:cyan
    const point=(dx,t,h=0)=>[x+dx,base+7*t+h,start+(end-start)*t]
    m.quad(point(-8,0),point(8,0),point(8,1),point(-8,1),0x554569,4)
    for(const s of [-1,1]){
      const a=s*8
      m.quad(point(a,0),point(a,1),point(a,1,-.38),point(a,0,-.38),tint,2)
      m.quad(point(a,0,.03),point(a,1,.03),point(a*.95,1,.03),point(a*.95,0,.03),tint,2)
      for(let i=0;i<6;i++){
        const t=.04+i*.154
        m.quad(point(0,t+.05,.045),point(s*3,t,.045),point(s*3,t+.018,.045),point(0,t+.068,.045),tint,2)
      }
    }
  }
  for(const y of [0,7,14]){
    for(const z of [147,213])for(let i=-5;i<=5;i++)
      m.box(420+i*3.5,y+.022,z,.09,.024,6,0xdfcadf,2)
    for(let i=0;i<64;i++){
      const p=(j,r)=>[420+Math.cos(j*Math.PI/32)*r,y+.035,180+Math.sin(j*Math.PI/32)*r]
      m.quad(p(i,15),p(i+1,15),p(i+1,15.2),p(i,15.2),i%8<4?pink:cyan,2)
    }
  }
  // Paint a turning line through the open aisle between the parked cars.
  for(let i=0;i<8;i++){
    const x=388+i*8
    for(const s of [-1,1]){
      const z=155+s*2.6
      m.quad([x,7.045,z],[x+.8,7.045,z],[x+2.55,7.045,155],[x+1.75,7.045,155],pink,2)
    }
  }
  for(const [x,z,y,color] of [[386,140,7,pink],[454,220,14,cyan]]){
    m.box(x,y,z,16,.47,.23,0x231e40)
    for(let i=-3;i<=3;i++)m.box(x+2*i,y+.46,z,1.43,.1,.25,color,2)
  }
  // Lit P on the street-facing fascia above the first ascent.
  m.box(fascia.x,fascia.y,fascia.z,fascia.w,fascia.h,fascia.d,0x211432)
  for(const [x,y,w,h] of [[399,10,.53,4],[400,11.8,2.4,.48],[400,10,2.4,.48],[401,11,.5,2]])
    m.box(x,y,220.3,w,h,.14,cyan,2)
}
