// Fixed foreground beats for the authored passes. Grouped around sightlines
// and each route's engineering, not scattered at a common interval. They
// join the existing 120 m opaque/halo batches, including the City copies of
// the first three courses; no new material or change to the driving ribbon.
const chapters={
  salt:[
    [59,1,'evaporator',21],[103,-1,'windPump',25],[215,1,'saltFan',22],[349,-1,'evaporator',27],
    [503,-1,'windPump',22],[581,1,'saltFan',22],[767,-1,'evaporator',28],[920,1,'navigation',25],
    [1085,1,'saltFan',23],[1251,-1,'windPump',27],[1456,1,'navigation',28],[1659,-1,'evaporator',26],
    [1853,1,'windPump',26],[2059,-1,'navigation',25],[2245,-1,'saltFan',23],[2341,1,'evaporator',25]
  ],
  kestrel:[
    [56,-1,'serac',22],[92,1,'avalanche',20],[207,-1,'serac',22],[351,1,'shelter',22],
    [472,1,'avalanche',22],[641,-1,'shelter',22],[860,-1,'avalanche',23],[1046,1,'shelter',26],
    [1129,-1,'serac',25],[1212,1,'avalanche',23],[1348,-1,'shelter',24],[1509,1,'serac',25],
    [1689,-1,'avalanche',27],[1776,1,'shelter',23],[1984,-1,'serac',27],[2144,1,'avalanche',24],
    [2286,1,'serac',24]
  ],
  vesper:[
    [56,1,'receiver',22],[104,-1,'dipole',25],[213,1,'phase',23],[309,-1,'receiver',23],
    [529,-1,'dipole',27],[552,1,'receiver',23],[746,-1,'phase',23],[864,1,'dipole',26],
    [1016,-1,'phase',25],[1425,1,'dipole',32],[1517,1,'receiver',26],[1606,-1,'phase',23],
    [1779,1,'receiver',24],[1996,-1,'dipole',24],[2140,1,'phase',23],[2313,-1,'receiver',26]
  ],
  sunline:[
    [1107,-1,'cassette',23],[1199,-1,'spectrum',27],[1328,1,'spectrum',29],[1409,-1,'cassette',24],
    [1463,1,'spectrum',31],[1912,-1,'cassette',25],[2113,1,'spectrum',23]
  ],
  lanternRest:[
    [71,-1,'cypress',17],[151,1,'cypress',20],[266,-1,'deadwood',20],[316,1,'cypress',17],
    [509,-1,'footwalk',20],[580,1,'deadwood',19],[680,1,'cypress',19],[781,1,'deadwood',18],
    [982,1,'cypress',20],[1105,-1,'footwalk',20],[1247,1,'deadwood',22],[1419,-1,'cypress',19],
    [1520,1,'deadwood',20],[1710,-1,'cypress',19],[1816,1,'footwalk',22],[1956,-1,'cypress',20],
    [2089,1,'cypress',18],[2259,-1,'footwalk',20],[2343,1,'deadwood',18]
  ]
}

// A foreground support shelf belongs to the terrain of that landmark,
// not to its mesh's local origin. These three passes began as open
// silhouettes and need visible ground/footings before the old horizon.
// The coastal shelf is low and broad, the alpine shelf has a blue snow
// lip, and the radio ridge uses darker terraced equipment aprons.
const foundations={
  salt:[
    [0,191,-1,50,0],[0,177,1,44,0],[188,428,1,55,0],[430,658,-1,48,0],
    [506,693,1,38,0],[721,810,-1,42,-2.8],[860,1025,1,43,-3.3],
    [1049,1232,1,40,.35],[1175,1396,-1,56,.74],[1390,1700,1,52,.35],
    [1536,1858,-1,51,-.50],[1815,2045,1,45,-.98],[1966,2144,-1,42,-1.2],
    [2176,2400,-1,52,.60],[2241,2400,1,49,.16]
  ],
  kestrel:[
    [0,150,-1,42,.4],[0,190,1,42,1.3],[169,339,-1,42,-.50],[310,465,1,44,1.18],
    [439,583,1,42,-.37],[566,743,-1,39,.2],[810,970,-1,39,-.2],
    [996,1165,1,43,1.0],[1049,1171,-1,36,-.4],[1168,1260,1,37,-3.2],
    [1260,1410,-1,43,-.5],[1444,1591,1,43,-.60],[1650,1788,-1,46,.2],
    [1898,2108,-1,43,.62],[2078,2234,1,43,.3],[2250,2400,1,40,.99]
  ],
  vesper:[
    [0,171,1,43,-.2],[0,174,-1,40,.5],[178,372,1,44,1.2],[264,468,-1,40,0],
    [430,557,-1,39,.13],[544,711,1,42,-2.1],[667,783,-1,39,-2.22],
    [800,970,1,42,.65],[937,1108,-1,42,-.14],[1370,1600,1,44,-2.20],
    [1531,1682,-1,42,.2],[1711,1842,1,44,.53],[1930,2061,-1,42,.11],
    [2092,2265,1,44,.58],[2220,2400,-1,42,.25]
  ]
}
const earthTint={
  salt:[0x829487,0xaab5a5,0xa1ad9f,0x528085,0x3c596a,0x2f4d62],
  kestrel:[0x4e5e6b,0x667b8b,0x8c9da6,0x5d748b,0x445470,0x343d58],
  vesper:[0x313a57,0x4f5c7b,0x555f7b,0x3d4768,0x2b3257,0x252a4c]
}
const saturated=(x)=>Math.max(0,Math.min(1,x))

// One pair per entry: visible feature was selected to enter the iOS
// chase frame inside the existing ~213 m nearest drawing radius.
export const nearAnchorViews=Object.freeze({
  salt:Object.freeze([[20,'Wind Pump Pier'],[451,'Evaporator Weir'],[850,'Navigation Beacon']]),
  kestrel:Object.freeze([[15,'Glacial Outcrop'],[404,'Talus Lookout'],[1096,'Glacier Span']]),
  vesper:Object.freeze([[17,'First Receiver'],[471,'Array Bridge'],[1369,'Dish Exit']]),
  sunline:Object.freeze([[1074,'Afterimage Sculpture'],[1301,'Spectrum Gallery'],[1880,'Chromatic Narrows']]),
  lanternRest:Object.freeze([[17,'Lamplight Cypress'],[274,'Listening Bank'],[1489,'Mirror Tarn']])
})

const ink=0x20243c,stone=0x6d8b8b,cream=0xeed4b4,tide=0x548889,coral=0xce7f62
const frost=0xd4e7e9,glacier=0x5d849f,slate=0x465269,safety=0xd27d56
const alloy=0x4e6287,blue=0x6a89b9,cyan=0x94dafe,violet=0x4b396a,signal=0xd54175
const ash=0x2d353d,bark=0x343743,moss=0x465755,root=0x44434a,amber=0xbf8e57
const turn=Math.PI*2

export function paintNearAnchors(theme,first,end,width,api){
  const marks=chapters[theme]
  if(!marks)return
  const {anchor,v,tri,box,glow,isTunnel}=api
  const p=(x,y,z,c,t=1)=>v(x/width,y,z,c,t)
  const b=(x,y,z,w,h,d,c)=>box(x/width,y,z,w/width,h,d,c)
  const l=(x,y,z,c,size)=>glow(x/width,y,z,c,size)
  const f=(a,b,c,d,paint)=>{
    a=p(...a,paint,.80);b=p(...b,paint,.92);c=p(...c,paint);d=p(...d,paint,.88)
    q(a,b,c,d)
  }
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  // Every section recomputes the same boundary row; cuts and ends taper
  // into the slope rather than jumping at a 120 m stream seam.
  for(const [a,d,k,span,rise] of foundations[theme]??[]){
    const start=Math.max(first,a),stop=Math.min(end,d)
    if(start>=stop)continue
    let previous
    const dye=earthTint[theme]
    for(let s=start;s<=stop;){
      anchor(s)
      const ease=saturated((s-a)/39)*saturated((d-s)/44)
      const wave=(.62*Math.sin(s*.023+k)+.24*Math.cos(s*.076))*ease
      const x=27+(span-27)*(.44+.56*ease)+wave*1.7,y=rise*ease
      const top=theme==='salt'? -4.8+.55*y : -4.8+1.6*y
      const row=[
        p(k*10.6,-2.19,0,dye[0],.84),
        p(k*16.7,-3.1+y*.23,0,dye[1],.78+.09*wave),
        p(k*23.4,top+wave*.58,0,dye[2],.80),
        p(k*x,top-1.6+y+wave*.71,0,dye[3],.90+.10*wave),
        p(k*(x+5.4),top-6.8+y*.32,0,dye[4],.85),
        p(k*(x+12.1),top-10.4,0,dye[5],.67)
      ]
      if(previous)for(let i=0;i<row.length-1;i++)q(previous[i],row[i],row[i+1],previous[i+1])
      if(s===stop)break
      previous=row;s=Math.min(stop,a+(Math.floor((s-a)/8)+1)*8)
    }
  }

  // Beams have two colour faces, and remain slender at a head-on camera.
  function brace(x,y,z,X,Y,Z,w,c){
    const len=Math.hypot(X-x,Y-y),a=(Y-y)*w/2/len,h=(x-X)*w/2/len
    const t=[x+a,y+h,z],m=[X+a,Y+h,Z],n=[X-a,Y-h,Z],s=[x-a,y-h,z]
    f(t,m,n,s,c)
    f([x,y,z-w*.5],[X,Y,Z-w*.5],[X,Y,Z+w*.5],[x,y,z+w*.5],c)
  }
  function strut(x,y,z,w,h,d,c){
    const a=w*.5,h2=h*.5,d2=d*.5
    b(x,y,z,w,h,d,c)
    b(x,y+h2,z-.01,w+.14,.12,d+.19,c)
    f([x-a,y-h2,z-d2-.01],[x+a,y-h2,z-d2-.01],[x+a,y+h2,z-d2-.01],[x-a,y+h2,z-d2-.01],c)
  }
  function evaporator(x,k){
    // Slanted salt clarifier sails, and walking deck on the landward edge.
    const bottom=-4.5
    b(x,-.75,0,9,.48,12.6,stone)
    for(const z of [-4.6,1.9,5.1])b(x+k*2.7,bottom*.5,z,.68,bottom*-1,1.09,tide)
    for(let i=0;i<3;i++){
      const X=x+k*(i*2.1-.8),z=-4.9+i*3.1,h=3.5+i*.53
      brace(X-k*1.6,-.53,z,X+k*.91,h,z,.29,stone)
      f([X-k*1.59,.48,z-.18],[X+k*.83,h-.22,z-.18],[X+k*.83,h-.22,z+3.1],[X-k*1.61,.48,z+3.1],i%2?tide:cream)
      b(X+k*.93,h,z+1.55,.18,.18,3.55,coral)
    }
    b(x-k*3.8,.26,0,.13,.16,12.6,cream)
  }
  function saltFan(x,k){
    // Curved piles left as positive relief over the pale tidal flats.
    for(let i=0;i<3;i++){
      const X=x+k*(i*4.4-3.1), z=(i-1)*3.1,w=4.4+i*2.0,h=1.1+i*.7,d=3.0+i*.6
      const rim=[[-.54,-d*.63],[-.21,-d],[.48,-d*.69],[.61,d*.29],[.21,d*.84],[-.51,d*.64]]
      const A=p(X+k*.9,h,z,cream)
      for(let j=0;j<rim.length;j++){
        const [u,a]=rim[j],[v,b]=rim[(j+1)%rim.length]
        const col=j%3===0?0xc2b5a4:j%3===1?tide:cream
        tri(A,p(X+u*w,-1.7,z+a,col),p(X+v*w,-1.7,z+b,col))
      }
      b(X+k*.8,-1.19,z+d+.22,w*.6,.37,.31,stone)
    }
  }
  function windPump(x,k){
    const h=7.65,z=-.6,w=7.4
    b(x,-.78,z,5.5,.42,5.6,stone)
    for(const off of [-1,1]){
      brace(x+off*1.52,-.65,z-1.6,x+off*.45,h,z-.28,.35,tide)
      brace(x+off*1.52,-.65,z+1.6,x+off*.45,h,z+.28,.35,stone)
      brace(x+off*1.42,.84,z-1.48,x-off*.42,h*.66,z-1.48,.21,cream)
    }
    b(x,h,z,w*.23,1.02,1.12,coral)
    b(x+k*1.95,h-.12,z,.13,.69,3.15,tide)
    for(let i=0;i<5;i++){
      const a=i/5*turn,rx=Math.cos(a),ry=Math.sin(a)
      const point=(r,w)=>[x+rx*r-ry*w,h+ry*r+rx*w,z-1.02]
      f(point(.55,-.13),point(3.38,-.24),point(3.27,.33),point(.44,.15),i%2?stone:cream)
    }
  }
  function navigation(x,k){
    b(x,-.75,0,8.35,.76,9.3,stone)
    // The beacons sit on a stilt platform above the viaduct shelf.
    for(const a of [-2.7,2.7])for(const z of [-3.1,3.1])
      b(x+a,-6.10,z,.68,10.48,.78,tide)
    strut(x,2.95,0,2.28,7.2,2.31,tide)
    for(const y of [2.4,4.7,6.6])b(x,y,0,2.42,.45,2.48,cream)
    b(x,7.2,0,3.02,.37,2.95,coral)
    b(x,7.67,0,1.86,.42,1.92,cream)
    // Tidal barrier arms angled away from the driving ribbon.
    brace(x-k*2.75,.65,-3.9,x+k*2.17,4.3,-3.9,.45,tide)
    brace(x-k*2.75,.65,3.9,x+k*2.17,4.3,3.9,.45,stone)
  }

  function serac(x,k){
    // Layered ice face casts a proper silhouette on a shallow approach.
    for(const [offset,w,d,H] of [[-2.7,6.5,9.5,9.6],[3.3,8.2,10.6,13.4],[8.5,10,12.5,17.4]]){
      const X=x+k*offset, z=offset*.69
      const ring=(y,a,c)=>{
        const shift=k*y*.19
        return [[-.51,-.47],[.39,-.55],[.58,.22],[.20,.53],[-.47,.40]].map(([u,t],i)=>
          p(X+u*w*a+shift,y-5.8+(i%2?.54:0),z+t*d*a,c,.77+i*.057))
      }
      let low=ring(0,1,slate)
      for(const [y,a,c] of [[H*.48,.86,glacier],[H*.61,.83,0x98b9ce],[H,.42,frost]]){
        const high=ring(y,a,c)
        for(let i=0;i<low.length;i++){const j=(i+1)%low.length;q(low[i],high[i],high[j],low[j])}
        low=high
      }
      for(let i=1;i<low.length-1;i++)tri(low[0],low[i],low[i+1])
    }
  }
  function avalanche(x,k){
    // Two tall frames carry a perforated avalanche baffle on the exposed
    // side, leaving the opposite valley open rather than walling the road.
    for(const z of [-5.4,5.6]){
      b(x,-1.4,z,2.4,3.2,2.5,slate)
      brace(x-k*3.12,-.75,z,x+k*2.62,9.2,z,.49,slate)
      brace(x+k*3.30,-.75,z,x+k*2.62,9.2,z,.49,glacier)
      b(x+k*2.61,8.77,z,.72,.26,1.21,safety)
    }
    b(x+k*2.14,8.76,.10,1.86,.56,12.2,slate)
    for(let i=0;i<4;i++){
      const y=5.1+i*.86
      b(x+k*.93,y,0,3.06,.22,10.92,i===3?frost:slate)
    }
  }
  function shelter(x,k){
    b(x,-1.1,0,9.8,2.45,7.6,slate)
    b(x,1.45,.30,7.1,3.2,5.95,glacier)
    f([x-4.3,3.15,-3.58],[x+k*1.15,5.38,-3.58],[x+k*1.15,5.38,4.2],[x-4.3,3.15,4.2],frost)
    f([x+k*1.15,5.38,-3.58],[x+4.31,3.15,-3.58],[x+4.31,3.15,4.2],[x+k*1.15,5.38,4.2],slate)
    for(const side of [-1,1]){
      const z=side*3.31+.3
      b(x,.78,z,7.11,.16,.41,safety)
      b(x,1.68,z,4.57,1.31,.53,ink)
      for(let j=-1;j<=1;j++)b(x+j*1.44,1.71,z+side*.31,.94,.75,.074,j%2?glacier:cream)
    }
  }

  function receiver(x,k){
    // An angled Yagi-style receiver before the panorama; the main dish
    // on the next vista still dominates. Built as conductive slats.
    const y=7.9,z=0
    b(x,-1.3,0,5.67,3.2,4.54,alloy)
    for(const t of [-1,1])brace(x+t*2.16,-.21,z,x+t*.53,y,z,.49,alloy)
    const X=x+k*2.34
    brace(X-k*6.02,y-1.28,-.43,X+k*5.98,y+3.3,.51,.46,blue)
    for(let j=0;j<7;j++){
      const d=j-3,a=X+k*1.59*d,h=y+.91+.65*d,span=1.01+(6-j)*.46
      brace(a,h-span,-.14,a,h+span,.21,.23,j%3===0?cyan:alloy)
      b(a,h,.53,.21,.20,span*1.28,blue)
    }
    b(x,2.91,0,5.31,.21,.31,cyan)
    l(X+k*4.9,y+3,.23,cyan,1.42)
  }
  function dipole(x,k){
    const Y=8.5
    b(x,-1.13,0,4.6,2.7,5.1,alloy)
    // Anchor the equipment into the shelf even where the active bridge
    // rises above it. At lower sites the slender feet simply enter rock.
    for(const a of [-1.4,1.4])b(x+a,-7.77,0,.81,12.41,1.34,ink)
    const hub=p(x,Y,-.50,blue),rim=[]
    for(let j=0;j<12;j++){
      const a=j/12*turn
      rim.push([x+Math.cos(a)*3.82,Y+Math.sin(a)*3.60,-.1+Math.sin(a)*.67])
    }
    for(let j=0;j<rim.length;j++){
      const a=rim[j],n=rim[(j+1)%rim.length]
      const middle=([X,y,z])=>[x+(X-x)*.84,Y+(y-Y)*.83,z+.15]
      f(a,n,middle(n),middle(a),j%3===0?cyan:blue)
      if(j%3===0)tri(hub,p(...middle(a),alloy),p(...middle(n),cyan))
    }
    for(const side of [-1,1])brace(x+side*2.3,-.08,.38,x+side*1.1,Y-.5,.82,.59,alloy)
    b(x,Y,0,.44,.47,1.88,cyan)
    l(x,Y,-1.22,cyan,1.64)
  }
  function phase(x,k){
    // Raised calibration consoles and coherent hardware shape. Cool
    // lit edges, not a row of floating lamps mistaken for a driving line.
    b(x,-.69,0,10.62,1.23,9.4,ink)
    for(const d of [-3.02,.4,3.85]){
      b(x,.61,d,5.98,2.2,1.59,alloy)
      f([x-2.93,1.69,d-1.1],[x+2.93,1.69,d-1.1],[x+2.93,3.08,d+.88],[x-2.93,3.08,d+.88],blue)
      b(x,1.7,d-1.12,6.11,.10,.13,cyan)
    }
    brace(x+k*4.3,.35,2.7,x+k*3.8,7.11,2.7,.31,alloy)
    b(x+k*3.83,7.22,2.7,1.15,.42,1.27,cyan)
    l(x+k*3.86,7.35,2.61,cyan,1.28)
  }

  function cassette(x,k){
    // Afterimage's monumental bent stereo baffles hint at an outdoor
    // venue; silhouette and mint/rose lighting are readable in a glance.
    b(x,-.78,0,10.18,.53,12.18,violet)
    for(let i=0;i<3;i++){
      const X=x+k*(i-1)*2.65,z=i*.92-1.55,y=7.8+i*1.7
      f([X-k*2.75,-.43,z-4.23],[X+k*.07,y,z-3.63],[X+k*1.02,y,z+3.39],[X-k*1.55,-.43,z+4.66],i%2?signal:violet)
      f([X-k*2.75,-.42,z-4.21],[X+k*.015,y-.12,z-3.65],[X+k*.135,y-.09,z-3.65],
        [X-k*2.56,-.40,z-4.16],i%2?0xffaf9d:cyan)
    }
  }
  function spectrum(x,k){
    const R=5.6,Y=5.3
    b(x,-1.16,0,9.9,1.21,6.16,violet)
    for(let n=0;n<3;n++){
      const z=n*1.95-1.28,r=R+n*.78
      let old
      for(let i=0;i<=6;i++){
        const a=(-.15+1.16*i/6)*Math.PI
        const u=Math.cos(a),w=Math.sin(a)
        const v=[p(x+u*r,Y+w*r,z,n%2?signal:cyan),p(x+u*(r-.48),Y+w*(r-.48),z+.29,0xffab9b)]
        if(old)q(old[0],v[0],v[1],old[1])
        old=v
      }
      brace(x-k*r,0,z,x-k*r*.76,Y+r*.51,z,.37,violet)
    }
    l(x,Y+R,0,0xffb98a,1.19)
  }

  // Lantern's new forms are unlit dark silhouettes. No light is added to
  // the existing dark shoulder or water; the beam still reveals the near
  // trunks and footbridge, and space behind them remains a wetland.
  function cypress(x,k,seed,dead=false){
    const h=dead?9.8:10.1+Math.cos(seed*.12)*1.44,y=-4.5
    const crown=dead?ash:moss
    const x2=x+k*.91
    const t=[
      [x-k*.71,y,0,.82],[x,y+3.31,.17,.48],
      [x2,y+h*.73,.47,.29],[x2-k*.45,y+h,.94,.12]
    ]
    let old
    for(const [X,Y,Z,r] of t){
      const row=[]
      for(let j=0;j<5;j++){
        const a=j/5*turn
        row.push(p(X+Math.cos(a)*r,Y,Z+Math.sin(a)*r,j%2?bark:root,.68+.071*j))
      }
      if(old)for(let j=0;j<5;j++){const v=(j+1)%5;q(old[j],row[j],row[v],old[v])}
      old=row
    }
    for(const i of [-1,1]){
      const a=i===1?.83:-.69
      brace(x,y+h*.57,0,x+i*h*.35,y+h*.94,a*2,.25,bark)
      brace(x2,y+h*.73,.4,x2+i*h*.42,y+h*.82,-a,.21,ash)
      if(!dead){
        f([x2+i*.14,y+h*.86,.53],[x2+i*h*.24,y+h*1.06,1.3],
          [x2+i*h*.62,y+h*.77,2.01],[x2+i*h*.25,y+h*.70,-1.7],crown)
        f([x2+i*.14,y+h*.85,.53],[x2+i*h*.58,y+h*.75,-2.16],
          [x2+i*h*.40,y+h*.63,-1.12],[x2+i*h*.1,y+h*.67,.83],ash)
      }
      f([x+i*.12,y+4.23,.22],[x+i*1.64,y+.99,i*1.1],[x+i*3.8,y+.22,-i*.85],[x+i*.42,y-.29,.86],ash)
    }
  }
  function footwalk(x,k){
    b(x,-1.05,0,5.62,.31,15.77,bark)
    for(const z of [-6.9,-1.3,4.77]){
      for(const side of [-1,1]){
        const a=x+side*2.43
        b(a,-2.1,z,.35,4.4,.34,ash)
        b(a,.05,z,.26,.33,.32,root)
      }
      brace(x-2.45,-1.2,z,x+2.46,-3.33,z,.18,bark)
    }
    for(const side of [-1,1]){
      const a=x+side*2.42
      b(a,.22,0,.19,.15,15.66,root)
      b(a,-.42,0,.12,.17,15.66,bark)
    }
    // A dull reflective end-square, not a new lamp or a light source.
    b(x-k*2.45,.18,-6.76,.20,.27,.68,amber)
  }

  const shapes={evaporator,saltFan,windPump,navigation,serac,avalanche,shelter,receiver,dipole,phase,
    cassette,spectrum,cypress,deadwood:(x,k,s)=>cypress(x,k,s,true),footwalk}
  for(const [s,k,type,x] of marks){
    if(s<first||s>=end||isTunnel?.(s))continue
    anchor(s)
    shapes[type](k*x,k,s)
  }
}
