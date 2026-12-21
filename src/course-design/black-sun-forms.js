import {tougeLength} from '../mountain-contract.js'

// Original volcanic landforms, cut lining and reflectors. All paint is
// indexed into the existing 120 m opaque chunk with no extra mesh passes.
export const blackSunStyle=Object.freeze({
  theme:'blackSun',accent:0xe9bf83,shelf:[0x383052,0x262243],cliff:[0x423764,0x2d2448,0x1b1532],
  bridge:[0x443650,0x211b37,0xf5c489],bank:-3,
  standaloneShoulders:true
})

const {shelf,cliff}=blackSunStyle
const stone=0x24213d,shade=0x16132a,clinker=0x44345d,iron=0x5b4980
const chalk=0xe6d4ba,amber=0xf5b574,ash=0x4e3a72,rift=0x292243
const roof=0x201931,liner=0x413456,rail=0x605179
const smooth=(a,b,s)=>{const t=Math.max(0,Math.min(1,(s-a)/(b-a)));return t*t*(3-2*t)}
const ashBowl=s=>smooth(1176,1312,s)*(1-smooth(1700,1880,s))
const mass=(s,c,w)=>1-smooth(w*.14,w,Math.abs(s-c))
const sideTint=(side,i)=>side<0?[rift,ash,clinker][i%3]:[ash,clinker,rift][i%3]
const rows=[5.62,7.2,10.8,15.7,21.5,29.4,38.2]
const angular=2*Math.PI/tougeLength
const phase=s=>angular*(s%tougeLength)

// Dedicated terrains make the rim and throat opaque in close view, while
// the dry ash floor keeps long sightlines. Keep all offsets inside the
// tighter bend's osculating radius (54 m).
export function blackSunGround(s,side,x) {
  const opening=mass(s,600,194)+mass(s,845,103)
  const cut=mass(s,1050,121)
  const rim=mass(s,164,154)*(side===-1?.79:.22)
  const terrain=opening*(side===-1?1.9:3.1)+cut*4+.9*rim
  const lip=smooth(7.5,26,x)
  const talus=smooth(13,40,x)
  const q=phase(s)
  const wave=Math.sin(q*18+side*.9)*.54+.74*Math.cos(q*8+side*.63)
  return -.27-2.6*lip+(terrain+wave)*lip-(5.8+10.2*ashBowl(s))*talus
}

export function* paintBlackSunSteps(first,end,width,api,pause){
  const {anchor,band,box,v,tri,glow,isTunnel,tougeGrade}=api
  const at=s=>anchor(s)
  const p=(x,y,z,c,m=1)=>v(x/width,y,z,c,m)
  const block=(x,y,z,w,h,d,c)=>box(x/width,y,z,w/width,h,d,c)
  const lamp=(x,y,z,c,r)=>glow(x/width,y,z,c,r)
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const ribbon=(s,e,x,y,X,Y,c,C=c)=>band(s,e,x/width,y,X/width,Y,c,C)
  const within=s=>s>=first&&s<end

  for(const side of [-1,1]){
    if(pause?.())yield
    const edge=5.2*width
    // Broad pale safety marker on the solid shoulder, not an additional
    // lane. At speed the two subtle pulses distinguish near and far edge.
    ribbon(first,end,side*(edge-.02),-.105,side*(edge+.37),-.151,shelf[0],shelf[1])
    ribbon(first,end,side*(edge+.36),-.145,side*(edge+.452),-.158,side<0?chalk:0xd4976d)
    ribbon(first,end,side*(edge+.45),-.157,side*rows[0],-.27,shelf[1],shelf[0])
    let previous
    const dye=[shelf[0],shelf[1],cliff[0],cliff[1],cliff[1],cliff[2],cliff[2]]
    for(let s=first;s<=end;s+=8){
      at(s)
      const row=rows.map((x,i)=>p(side*x,blackSunGround(s,side,x),0,dye[i],i===0?1:.86+.14*Math.cos(phase(s)*12+i*.78+side)))
      if(previous)for(let k=0;k<row.length-1;k++)quad(previous[k],row[k],row[k+1],previous[k+1])
      previous=row
    }
    for(let s=first+4;s<end;s+=8){
      if(isTunnel(s))continue
      const danger=s<240||s>=448&&s<936||s>=1672&&s<1872
      if(s%(danger?24:40)!==4)continue
      at(s)
      const x=side*(edge+.86)
      block(x,.17,0,.24,.91,.38,stone)
      block(x,.64,0,.32,.11,.44,side===-1?chalk:amber)
    }
  }

  // Naturally offset, broken hexagonal crowns. True 3D silhouettes
  // (not stacked generic cubes) with an oxidized band on the lighter face.
  function column(s,side,x,r,h,seed){
    at(s)
    const inset=blackSunGround(s,side,Math.abs(x))-1.0
    const tilt=(.78+1.6*Math.sin(seed*1.67))*side
    const twist=.26*Math.sin(seed*.84)
    const start=seed*.61
    function ring(level,i,tone,value){
      const theta=start+i*Math.PI/3+twist*level
      const scale=(1.03-.22*level)*r*(.94+.14*Math.cos(seed+i*2.7))
      const cut=(.039*Math.sin(seed*.7+i*2.42)+.026*Math.cos(i*1.83+seed))
      return p(x+tilt*level+Math.cos(theta)*scale,inset+h*(level+cut*level),Math.sin(theta)*scale*.86,tone,value)
    }
    const crown=Array.from({length:6},(_,i)=>ring(1,i,clinker,.91))
    const center=p(x+tilt,inset+h*.96,0,iron,.78)
    const colors=[shade,stone,clinker,iron,stone,shade]
    for(let i=0;i<6;i++){
      const n=(i+1)%6,tone=colors[(i+seed)%colors.length]
      const a=ring(0,i,tone,.69),b=ring(0,n,tone,.78)
      const c=ring(.69,n,tone,.85),d=ring(.69,i,tone,.84)
      const e=ring(.73,n,clinker,.94),f=ring(.73,i,clinker,.84)
      quad(a,b,c,d);quad(d,c,e,f);quad(f,e,crown[n],crown[i])
      tri(crown[i],crown[n],center)
    }
  }

  // Cut blades flank Totality Rim. Their lean and split triangular
  // facets are born from an unequal fracture profile. Near rocks reflect
  // only violet ambient and a narrow glimpse of the corona on one edge.
  const shatter=[[-.84,-.51],[-.64,-.91],[.41,-.79],[.94,-.09],[.51,.65],[-.13,.91],[-.82,.35]]
  function blade(s,side,x,r,h,seed){
    at(s)
    const base=blackSunGround(s,side,x)-1.9
    const lean=r*(.48+.38*Math.sin(seed*1.17))
    const angle=Math.sin(.68*seed)*.72
    const twist=Math.cos(seed*.86)*.17
    function point(t,i,ink,light){
      const [u,v]=shatter[i]
      const theta=angle+t*twist,scale=1-.62*t
      const x0=side*(x+lean*t+(u*Math.cos(theta)-v*Math.sin(theta))*r*scale)
      const z=(v*Math.cos(theta)+u*Math.sin(theta))*r*(1-.54*t)-t*.55*r
      const fracture=.12*Math.sin(seed+i*2.7)+.09*Math.cos(i*1.58-seed)
      return p(x0,base+h*t*(1.+fracture*t),z,ink,light)
    }
    const hue=[shade,0x292344,0x493572,shade,0x312a52,0x3d2c61,0x211a40]
    const crown=p(side*(x+lean+.38*r),base+h*1.01,-r*.64,0x65508f,.78)
    const top=.81+.06*Math.sin(seed*.35)
    for(let i=0;i<shatter.length;i++){
      const n=(i+1)%shatter.length,tone=hue[(i+seed)%hue.length]
      const a=point(0,i,tone,.59),b=point(0,n,tone,.69)
      const c=point(.36,n,tone,.94),d=point(.36,i,tone,.80)
      const e=point(top,n,tone,1.08),f=point(top,i,tone,.93)
      const chip=p(side*(x+lean*.59),base+h*.57,-.39*r,0x6d52a2,.81)
      quad(a,b,c,d)
      if((i+seed)%4===1){tri(d,c,chip);tri(chip,c,e);tri(chip,e,f);tri(d,chip,f)}
      else quad(d,c,e,f)
      tri(f,e,crown)
    }
  }
  for(const [s,k,x,r,h,n] of [
    [38,-1,18.6,6.7,8.4,8],[54,1,16.9,6.4,7.8,11],
    [64,-1,23.1,7.1,15.2,21],[79,-1,28.8,9.3,25.9,18],[95,-1,35.9,10.1,29.3,7],
    [106,1,25.8,7.9,18.2,29],[123,1,33.8,8.8,26.4,13],[156,1,37.3,7.1,13.7,16],
    [162,-1,30.2,8.8,17.1,26],
    [1434,-1,34,10.3,21.5,23],[1503,1,33.3,9.4,19.5,15],[1541,1,41.9,11.3,23.3,10],
    [2070,-1,29.7,7.2,12.9,27],[2112,-1,46.9,10.7,18.2,9]
  ])if(within(s)){if(pause?.())yield;blade(s,k,x,r,h,n)}

  // Layered basalt teeth pinch the dogleg, then the lower caldera
  // deliberately opens for the planetary horizon and the radio dish.
  const teeth=[
    [248,1,27,6.3,12,8],[286,1,24,7.0,15,12],[329,-1,27,7.4,15,13],
    [450,-1,16,4.7,9,10],[472,-1,17.4,6.2,20,12],[484,-1,22.9,6.7,27,14],
    [500,-1,24.5,7.9,30,15],[518,-1,30,10.1,36,17],[542,-1,23,7.4,26,18],
    [571,1,17,5.4,14,24],[584,1,20,5.8,19,25],[598,1,25,6.8,27,26],
    [613,1,27,7.7,32,28],[629,1,24,7.2,24,29],[666,1,18.3,5.5,12,30],
    [716,-1,31,9.4,16,31],[736,-1,25.2,7.8,17,32],
    [782,1,18,5.5,11,33],[817,1,24,7.4,22,34],[853,1,26,7.0,29,36],
    [872,-1,16.9,5.4,11,39],[908,-1,21,5.9,15,40],[933,-1,27,7.5,22,41],
    [959,1,17.1,6.3,20,43],[964,-1,16.5,6.3,18,44],
    [1116,-1,18.7,7.8,12,46],[1128,1,21.3,7.8,16,45],[1162,-1,36.4,9.8,18,49],
    [1660,-1,33,8,7.2,47],[1710,-1,27,8.7,13,48],[1757,1,25,6.0,14,50],
    [1803,1,23,6.1,12,51],[1928,-1,27,6.8,14,53],[2288,-1,25,5.7,11,55]
  ]
  for(const [s,k,x,r,h,n] of teeth)if(within(s)){if(pause?.())yield;column(s,k,k*x,r,h,n)}

  // Eroded horizontal lava shelves across the ash floor are read as
  // long broken silhouettes, not another wall of upright columns.
  // They are anchored on the nearly straight traverse (and beyond its
  // low shoulders) so neither side of the road horizon closes in.
  function mesa(s,side,x,r,d,h,phase){
    at(s)
    const base=blackSunGround(s,side,x)-2.4
    const plan=[[-.84,-.53],[-.44,-1],[.51,-.85],[.92,-.27],[.78,.53],[.22,.91],[-.59,.66],[-1,.32]]
    const level=(t,ink)=>plan.map(([a,b],i)=>{
      const x0=side*(x+r*(a*(1-.38*t)+.18*t))
      const z=d*(b*(1-.22*t)+.104*t)
      const y=base+h*(t+(Math.cos(phase+i*1.6)*.07+.039*Math.sin(i*2.9+phase))*t)
      return p(x0,y,z,ink,.88+.17*Math.cos(phase+i*1.42))
    })
    let low=level(0,shade)
    for(const [t,ink] of [[.27,clinker],[.34,rift],[.57,0x503f70],[.63,stone],[1,clinker]]){
      const high=level(t,ink)
      for(let i=0;i<plan.length;i++){
        const j=(i+1)%plan.length
        quad(low[i],low[j],high[j],high[i])
      }
      low=high
    }
    const crown=p(side*(x+.13*r),base+h*.97,0,ash,1.05)
    for(let i=0;i<low.length;i++)tri(crown,low[i],low[(i+1)%low.length])
  }
  for(const [s,k,x,r,d,h,a] of [
    [182,-1,50,21,29,25.0,1.4],[228,-1,72,25,32,31.0,2.1],
    [1272,1,55,18,26,22.0,.73],[1324,1,62,20,36,23.5,2.51],
    [1390,-1,42,15,32,15.8,1.23],[1438,-1,52,22,32,26.8,3.21],
    [1544,1,52,20,33,25.7,3.6],[1608,1,43,16,24,16.9,4.2],
    [1951,-1,47,19,25,18.3,1.94]
  ])if(within(s)){if(pause?.())yield;mesa(s,k,x,r,d,h,a)}

  // Chips from the eroded flow at shoulder scale. A few dark tails
  // under the higher profile make the first field and the ash traverse
  // read as solid ground without turning either stretch into a rock wall.
  for(const [s,k,x,r,d,h,a] of [
    [24,-1,12.7,4.7,8.0,4.6,2.4],[1336,-1,17,5.7,8.8,4.7,4.1],
    [1416,1,14.4,5.9,11.7,4.9,1.8],[1452,-1,15.2,6.8,10.1,4.8,3.1],
    [1495,-1,24.3,9.3,15.9,6.2,5.1],[1532,1,18.3,5.8,13.4,5.6,3.5],
    [1638,-1,16.4,8.1,9.9,4.4,4.9]
  ])if(within(s)){if(pause?.())yield;mesa(s,k,x,r,d,h,a)}

  // Seam is dug into the two stone shoulders but has an unobstructed
  // crown >5 m high and inner faces beyond the route's actual width.
  // Continuous lower white cues and irregular amber crown fittings do
  // not flare across the scene or run into the racing view.
  for(let s=first;s<end;s+=8){
    if(!isTunnel(s))continue
    if(pause?.())yield
    for(const k of [-1,1]){
      ribbon(s,s+8,k*6.28,-.38,k*6.28,3.8,shade,liner)
      ribbon(s,s+8,k*6.28,3.8,k*3.93,5.43,liner,roof)
      ribbon(s,s+8,k*6.26,.48,k*6.26,.565,rail,chalk)
      if(s%24===0){
        at(s+2)
        block(k*5.96,2.1,0,.32,4.53,.39,stone)
        block(k*6.08,2.66,-.16,.11,.08,.56,rail)
        block(k*3.56,5.32,0,.20,.14,2.3,chalk)
        if(k<0)lamp(k*3.52,5.33,0,amber,1.58)
      }
    }
    ribbon(s,s+8,-3.93,5.43,3.93,5.43,roof)
  }
  for(const s of [976,1120])if(within(s)){
    at(s)
    const portal=s===976?-.25:.25
    for(const k of [-1,1]){
      block(k*7.44,2.55,0,1.79,6.45,3.12,liner)
      block(k*8.81,1.70,0,1.16,4.82,3.72,stone)
      block(k*6.68,2.38,portal,.13,4.72,3.56,k<0?chalk:amber)
    }
    block(0,5.74,0,13.3,.52,3.52,liner)
    block(0,5.48,0,12.25,.092,2.65,chalk)
  }

  // A dry bed of glassy ash, not water. Low ground contrasts keep a clear
  // road silhouette, with sparse irregular wind bands beyond the shoulders.
  for(let s=1220,i=0;s<1700;s+=23,i++)if(within(s)){
    at(s)
    const grade=tougeGrade(s)
    for(const side of [-1,1]){
      const x=side*(22+4.4*Math.sin(s*.053+side)),z=(i%3-1)*3.9
      const len=2.3+3.1*(.5+.5*Math.sin(i*.48+side))
      const tint=sideTint(side,i)
      const pat=(x,z,l)=>p(x,blackSunGround(s,side,Math.abs(x))+.18-grade*z,z,tint,l)
      quad(pat(x-side*len,z+1.5,.9),pat(x+side*len*1.42,z,.77),
        pat(x+side*(len*.74),z+2.7,.74),pat(x-side*len*.7,z+2.15,1.19))
    }
  }
}
