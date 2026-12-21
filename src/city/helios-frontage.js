// The east row of Asterion temples faces the Helios approach. The touch
// renderer intentionally skips the desktop facade shader. Build the near
// side as real, broad travertine coffers in its original static tile.
const stone=0xf5caaa,light=0xffdeb1,shade=0xba8978,plinth=0x9f7672
const bronze=0xaf7951,patina=0x6d7773
export function heliosTempleBody(m,b,mode){
  const {kind,area,x,z,w,d,y,h}=b
  if(kind!=='marble'||area!==3||x<=-300||x>=-240||Math.abs(z)>=240)return false
  const l=x-w*.5,r=x+w*.5,a=z-d*.5,c=z+d*.5,t=y+h
  // Leave the two colonnaded end faces and their original full-face UV
  // layout alone. Only replace the previously flat east side of the box.
  const base=[[l,y,a],[l,y,c],[r,y,c],[r,y,a]],top=base.map(([x,_,z])=>[x,t,z])
  for(const i of [0,1,3]){
    const j=(i+1)%4
    m.quad(base[i],base[j],top[j],top[i],stone,mode)
  }
  m.quad(...top,stone,mode)
  m.quad(...base,stone,mode)
  const p=(u,v,inset=0)=>[r-inset,v,c-u*d]
  const rect=(u,v,U,V,k)=>[p(u,v,k),p(U,v,k),p(U,V,k),p(u,V,k)]
  const ring=(outer,inner,colors)=>{
    for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(outer[i],outer[j],inner[j],inner[i],colors[i],4)}
  }
  // The seeded footing is 6 m below grade. Put the dark dado and the
  // lighter frieze above the street, even on the shortest single storey.
  const sill=y+6.85,head=t-.95
  m.quad(...rect(0,y,1,sill),plinth,4)
  m.quad(...rect(0,head,1,t),light,4)
  const bayHeight=head-sill
  for(let i=0;i<3;i++){
    const u=i/3,U=(i+1)/3
    const outer=rect(u,sill,U,head)
    const frame=rect(u+.031,sill+.11*bayHeight,U-.031,head-.11*bayHeight)
    const back=rect(u+.047,sill+.16*bayHeight,U-.047,head-.16*bayHeight,.12)
    ring(outer,frame,[stone,stone,stone,stone])
    ring(frame,back,[light,shade,plinth,light])
    if(i!==1){m.quad(...back,shade,4);continue}
    // Hammered bronze sun: four broad facets instead of another light,
    // a texture or an overlapping decal (no depth flicker at a distance).
    const v=(sill+head)*.5,du=Math.min(.09,.24*bayHeight/d),dv=du*d
    const sun=[p(.5,v-dv,.12),p(.5+du,v,.12),p(.5,v+dv,.12),p(.5-du,v,.12)]
    ring(back,sun,[patina,patina,patina,patina])
    const center=p(.5,v,.04)
    for(let j=0;j<4;j++)m.quad(sun[j],sun[(j+1)%4],center,center,[bronze,light,bronze,shade][j],4)
  }
  return true
}
