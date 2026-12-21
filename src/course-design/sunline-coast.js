// The Sunline FM coast is an original station-authored landscape, not a
// procedural decoration pass. Six chapters alternate land, pier and open
// water; all pieces write into the existing opaque 120 m chunk.
const C={
  ink:0x191436,basalt:0x30214a,blueHour:0x453261,purple:0x53336e,
  vine:0x344452,lagoon:0x276677,seafoam:0x5ca7a7,cyan:0x85e7ed,
  mauve:0x875478,lilac:0xa27aa0,dusk:0xb96c91,rose:0xe37c9c,
  blush:0xffa39e,cream:0xffd5b9,orange:0xf3a175,gold:0xffc193,
  lilacGlass:0x78628c,glass:0x38708a,driftwood:0x7f506e
}
export const sunlineScenes=Object.freeze([
  {station:35,label:'Broadcast Hotel',identity:'terraced Art Deco hotel and palm seawall'},
  {station:260,label:'Cassette Cliffs',identity:'corrugated rose escarpment and shadow cut'},
  {station:532,label:'Mirage Canal Locks',identity:'stepped canal terraces and lattice footbridge'},
  {station:845,label:'Glasswater Drive-In',identity:'ocean screen deck, striped canopy and marina'},
  {station:1612,label:'Pink Meridian',identity:'stepped sculpture park and monument on the sun axis'},
  {station:2120,label:'Sunlock Marina',identity:'a marina district with stepped resort towers'}
].map(x=>Object.freeze(x)))

// start/end, side, coastal setback, shelf rise, slope/pigment.
// The cutout intervals are actual water breaks between ground shelves.
const shore=[
  [0,212,-1,59,1.8,C.blueHour,C.mauve], [0,174,1,39,1.0,C.vine,C.seafoam],
  [192,526,1,77,8.7,C.dusk,C.mauve], [272,453,-1,39,-.9,C.purple,C.rose],
  [492,756,-1,83,1.5,C.glass,C.seafoam], [548,811,1,56,-.1,C.purple,C.mauve],
  [752,865,-1,46,.65,C.blueHour,C.mauve], [812,1100,1,49,-2.0,C.lagoon,C.glass],
  [958,1178,-1,59,1.4,C.mauve,C.blush], [1130,1486,1,64,3.8,C.mauve,C.purple],
  [1210,1390,-1,46,-.7,C.glass,C.seafoam], [1448,1716,-1,70,2.2,C.blush,C.mauve],
  [1536,1858,1,74,.45,C.purple,C.dusk], [1846,2076,-1,60,1.65,C.purple,C.lilac],
  [1928,2154,1,42,.35,C.glass,C.seafoam], [2116,2400,-1,71,1.9,C.mauve,C.blush],
  [2178,2400,1,66,.64,C.glass,C.seafoam]
]
const hotels=[
  // markers are centres; widths/depths deliberately change with lookout distance.
  [52,-26,19,15,22,0],[64,27,17,14,24,0],[113,-35,26,22,32,1],[147,-72,23,37,29,1],[98,66,21,18,38,0],
  [586,-52,17,14,24,0],[697,-51,21,18,23,0],[769,34,11,15,12,0],
  [921,-30,31,20,19,0],[971,-59,18,25,30,1],[1021,-79,21,32,22,1],[1079,-41,18,19,17,0],
  [1311,44,18,21,25,0],[1393,59,14,17,22,0],[1487,56,24,24,20,1],
  [1567,-69,20,12,29,0],[1669,59,16,19,32,1],[1766,68,31,13,24,0],
  [1971,-52,24,24,25,0],[2078,57,20,26,21,1],[2155,-37,32,18,26,1],
  [2208,-77,23,41,33,1],[2251,46,22,18,29,0],[2318,-40,24,15,24,0],[2359,69,32,26,30,1]
]
const palmRuns=[
  [26,164,1,13.8,25],[62,203,-1,14.4,29],[264,452,-1,15.2,46],[505,741,1,14.0,34],
  [573,739,-1,18.3,36],[832,1054,-1,15.4,28],[944,1137,1,14.6,32],[1140,1427,-1,15.3,43],
  [1435,1606,-1,14.3,28],[1651,1830,1,15.6,37],[1867,2100,-1,15.1,34],
  [2007,2188,1,14.7,30],[2120,2361,-1,14.0,27],[2212,2378,1,15.2,35]
]
const stageDecks=[
  [9,181,-1,C.lilac,C.cream,C.rose],[13,162,1,C.glass,C.seafoam,C.cyan],[342,420,-1,C.mauve,C.blush,C.rose],
  [542,758,-1,C.lagoon,C.seafoam,C.lilac],[623,741,1,C.purple,C.blush,C.gold],
  [856,1034,-1,C.mauve,C.cream,C.cyan],[914,1084,1,C.glass,C.seafoam,C.cream],
  [1202,1443,1,C.lilacGlass,C.mauve,C.blush],[1516,1659,-1,C.purple,C.blush,C.cyan],
  [1674,1842,1,C.blueHour,C.lilac,C.cyan],[1938,2093,-1,C.purple,C.rose,C.blush],
  [2130,2374,-1,C.driftwood,C.blush,C.gold],[2221,2350,1,C.lagoon,C.seafoam,C.cream]
]
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const turn=(s,a,b)=>clamp((s-a)/62,0,1)*clamp((b-s)/62,0,1)
const TAU=Math.PI*2

export function* paintSunlineCoastSteps(first,end,width,api,pause){
  const {anchor,v,tri,box,glow,routePoint,tougeGrade}=api
  const p=(x,y,z,c,m=1)=>v(x/width,y,z,c,m)
  const b=(x,y,z,w,h,d,c)=>box(x/width,y,z,w/width,h,d,c)
  const lit=(x,y,z,c,r)=>glow(x/width,y,z,c,r)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const here={}
  const sea=-49,edge=12.35
  const at=s=>{anchor(s);routePoint(s,0,here)}
  const px=(s,x,y,paint,shade)=>{at(s);return p(x,y,0,paint,shade)}
  // Avoid thin discontinuous bars floating in the water. Land cross-sections
  // have a continuous near deck, a terraced shelf and a face down to sea.
  // Palettes belong to a continuous strip; chunk boundaries sample the same
  // section, elevation and pigments independently.
  for(const [a,d,k,reach,rise,bed,cap] of shore){
    const from=Math.max(first,a),to=Math.min(end,d)
    if(from>=to)continue
    if(pause?.())yield
    for(let s=from,left;s<=to;){
      at(s)
      const g=turn(s,a,d),tide=sea-here.y
      const far=edge+(reach-edge)*(.60+.40*g)+2.4*g*Math.sin(s*.024)
      const bank=Math.max(tide+1.25,-1.85+g*(rise+.64*Math.sin(s*.030)))
      const foot=Math.min(-2.2,tide+.3)
      const row=[
        p(k*edge,-1.72,0,C.basalt,.90),
        p(k*(edge+4.4),-1.10,0,bed,1.08),
        p(k*(edge+9.0),bank*.57,0,cap,.92),
        p(k*(far*.72),bank,0,cap,.81+.13*Math.cos(s*.019)),
        p(k*far,Math.max(foot+.6,bank-1.20),0,bed,1.22),
        p(k*(far+2.6),foot-.26,0,bed,.64),
        p(k*(far+4.7),tide+.20,0,C.seafoam,.72),
        p(k*(far+5.9),tide+.07,0,C.lagoon,.52)
      ]
      if(left)for(let i=0;i<row.length-1;i++)q(left[i],row[i],row[i+1],left[i+1])
      if(s===to)break
      left=row
      s=Math.min(to,(Math.floor(s/12)+1)*12)
    }
  }

  // Distinct stepped and pointed shapes of the Cassette Cliffs, visible
  // through the first sweep. Each rock uses layered polygon faces, not a
  // box or a billboard. Lengthened warm seams give it a geological grain.
  function cliff(s,x,h,w,d,i){
    at(s)
    const y=-11.2,lean=i%2?7.2:3.6,k=Math.sign(x)
    const ring=(level,sweep,paint)=>[
      p(x-w*.53+lean*sweep*k,y+h*level,d*.39,paint,.69),
      p(x-w*.57+lean*sweep*k,y+h*(level+.016),-d*.27,paint,.84),
      p(x-w*.15+lean*sweep*k,y+h*(level-.040),-d*.49,paint,1.07),
      p(x+w*.39+lean*sweep*k,y+h*(level+.040),-d*.33,paint,.96),
      p(x+w*.57+lean*sweep*k,y+h*(level-.018),d*.39,paint,.73),
      p(x+w*.07+lean*sweep*k,y+h*(level+.035),d*.52,paint,.81)
    ]
    let lower=ring(0,0,C.ink)
    for(const [level,sweep,col] of [[.42,-.11,C.mauve],[.48,.02,C.blush],[.59,.18,C.dusk],[.86,.52,C.rose],[1,.87,C.gold]]){
      const upper=ring(level,sweep,col)
      for(let j=0;j<6;j++){const k=(j+1)%6;q(lower[j],upper[j],upper[k],lower[k])}
      lower=upper
    }
    for(let j=1;j<5;j++)tri(lower[0],lower[j],lower[j+1])
  }
  for(const [s,k,x,h,w,d] of [
    [217,1,45,19,21,27],[243,1,33,25,20,31],[272,1,42,29,31,43],
    [304,1,35,27,19,33],[312,1,65,41,29,46],[344,1,39,33,31,33],[383,1,36,24,26,38],
    [404,1,68,29,25,50],[432,1,35,21,20,28],[475,1,42,24,27,37],
    [1170,1,42,17,19,27],[1207,1,54,23,24,29],[1242,1,38,18,24,36],
    [1390,1,47,19,31,43],[2044,-1,47,16,22,28]
  ])if(s>=first&&s<end)cliff(s,k*x,h,w,d,s%3)

  function hotel(s,x,w,h,d,tall){
    at(s)
    const k=Math.sign(x),z=x*.085,ground=-1.52,n=tall?3:2
    const base=ground-Math.max(2.2,here.y-sea)*.36
    const corner=(x,y,z,w,h,d)=>b(x,y,z,w,h,d,C.ink)
    corner(x,base,z,w+7,3.4,d+6.6)
    b(x,ground-.72,z,w+5.8,2,d+4.9,C.blueHour)
    b(x,ground+.23,z,w+6,.45,d+5.12,C.blush)
    for(let i=0;i<n;i++){
      const W=w*(1-.19*i), D=d*(1-.14*i), xx=x+k*w*.09*i
      const vv=ground+.58+h*i/n,H=h/n
      b(xx,vv+H*.47,z,W,H,D,i%2?C.lilac:C.mauve)
      const nightGlaze=tall?0x2a2449:0x263954
      b(xx,vv+H*.36,z,W+.13,H*.30,D+.15,nightGlaze)
      b(xx,vv+H*.72,z,W+.66,.28,D+.63,C.cream)
      b(xx,vv+H*.79,z,W+.52,.085,D+.48,i===0?C.cyan:C.rose)
      // Glazed opening, dark pilasters and alternate lit bays. These
      // wrap both faces and the road side, so they read while passing.
      function bay(a,b,c,d,lit,alt){
        const dye=lit?(alt?C.gold:0x82c9c7):(alt?C.lilacGlass:0x3a516c)
        q(p(...a,dye,.79),p(...b,dye,.90),p(...c,dye),p(...d,dye,.94))
      }
      const Y=vv+H*.23,Y2=vv+H*.48
      for(const m of [-1,1]){
        const face=z+m*(D*.5+.106),count=tall?6:5,stride=W*.90/count
        for(let j=0;j<count;j++){
          const a=xx-W*.45+stride*(j+.16),d=a+stride*.61
          const lit=(j+2*i+Math.round(s/36))%4!==1
          bay([a,Y,face],[d,Y,face],[d,Y2,face],[a,Y2,face],lit,j%3===0)
          if(j%2===0)b(d+.11,vv+H*.349,face,.12,H*.31,.076,C.ink)
        }
      }
      const side=xx-k*(W*.5+.10),count=tall?5:6,stride=D*.87/count
      for(let j=0;j<count;j++){
        const a=z-D*.435+stride*(j+.15),d=a+stride*.64
        const lit=(j+Math.round(s/47)+i)%4!==2
        bay([side,Y,a],[side,Y,d],[side,Y2,d],[side,Y2,a],lit,(j+i)%2===0)
      }
      if(i===0){
        // A raised terrace with shaded veranda on wide podiums.
        const patio=xx-k*(W*.49+.89),P=D*.82
        b(patio,vv+H*.095,z,1.93,.31,P,C.lilac)
        b(patio,vv+H*.125,z,1.96,.069,P+.08,C.cream)
        const A=xx-k*(W*.49+1.00)
        for(const m of [-1,1])b(A,vv+H*.29,z+m*P*.43,.21,H*.40,.22,C.basalt)
      }
    }
    const crown=ground+h
    if(tall){
      b(x+k*w*.19,crown+1.3,z,.67,3.8,.67,C.blush)
      b(x+k*w*.19,crown+3.1,z,3.5,.20,1.2,C.gold)
      lit(x+k*w*.19,crown+3.6,z,C.blush,3.1)
    }else{
      b(x,crown+.64,z,w*.54,.76,d*.31,C.ink)
      lit(x-k*w*.21,crown+.28,z,C.cyan,2.1)
    }
  }
  for(const mark of hotels)if(mark[0]>=first&&mark[0]<end){if(pause?.())yield;hotel(...mark)}

  // Angular original palm silhouette expressed as five trunk sides, six
  // two-tone leaf blades and six single back triangles; no per-tree meshes.
  function palm(s,x,H,turn){
    at(s)
    const y=-1.0,k=Math.sign(x),bend=.9*k
    let ring
    for(let layer=0;layer<=3;layer++){
      const t=layer/3,rr=.35-.23*t,u=x+bend*t*t
      const next=[]
      for(let i=0;i<5;i++){
        const a=i/5*TAU
        next.push(p(u+rr*Math.cos(a),y+H*t,rr*Math.sin(a),C.driftwood,.78+.26*Math.cos(a+.6)))
      }
      if(ring)for(let i=0;i<5;i++){const j=(i+1)%5;q(ring[i],next[i],next[j],ring[j])}
      ring=next
    }
    const a=turn*.74,top=y+H,u=x+bend
    const knot=p(u,top,0,C.vine,.84)
    for(let i=0;i<6;i++){
      const a2=a+TAU*i/6,dx=Math.sin(a2),dz=Math.cos(a2),len=H*(.44+.09*(i%3))
      const neck=p(u+dx*len*.44,top+.51,dz*len*.44,C.seafoam,.87+.08*(i%3))
      const l=p(u+dx*len*.58+dz*.46,top+.09,dz*len*.58-dx*.46,C.lagoon,.91)
      const r=p(u+dx*len*.66-dz*.53,top-.10,dz*len*.66+dx*.53,C.vine,.82)
      const tip=p(u+dx*len,top-len*.41,dz*len,C.vine,.64)
      tri(knot,l,neck);tri(knot,neck,r);tri(neck,l,tip);tri(neck,tip,r)
    }
  }
  for(const [from,to,k,x,step] of palmRuns)for(let s=from,i=0;s<to;s+=step,i++)if(s>=first&&s<end){
    if(pause?.())yield
    palm(s,k*(x+(i%3)*1.1),5.5+(i%4)*.68,i+s*.1)
    if(i%4===0)palm(Math.min(end,s+2),k*(x+6.2),7.2,i*.7)
  }

  // Coastal boardwalks and tile plazas. A slight height fall and linked
  // side rail return them to the shore; the asphalt isn't in this layer.
  for(const [a,d,k,ink,tread=C.blush,rail] of stageDecks){
    const from=Math.max(first,a),to=Math.min(end,d)
    if(from>=to)continue
    if(pause?.())yield
    const half=14.1,outer=20.9
    for(let s=from,prev;s<=to;){
      at(s)
      const x=half+1.6*Math.sin(a*.02),z=0
      const row=[
        p(k*x,-.29,z,C.ink,.89),p(k*(x+.27),-.06,z,rail),p(k*(x+.42),-.13,z,tread),
        p(k*(x+2.08),-.12,z,ink),p(k*outer,-.18,z,ink,.88),p(k*(outer+.36),-.35,z,C.basalt),
        p(k*(outer+.36),-1.43,z,C.ink)
      ]
      if(prev)for(let i=0;i<row.length-1;i++)q(prev[i],row[i],row[i+1],prev[i+1])
      if(s===to)break
      prev=row;s=Math.min(to,(Math.floor(s/10)+1)*10)
    }
    const step=18
    for(let s=a+7;s<d-4;s+=step)if(s>=first&&s<end){
      at(s)
      const x=k*(outer+.17),su=k*(outer-2.7),n=(s-a-7)/step
      b(x,.46,0,.22,1.34,.25,C.ink)
      b(x,1.16,0,.48,.15,.61,n%2?rail:tread)
      if(n%2)b(su,.04,0,2.1,.20,3.4,tread)
      if(n%3===0)lit(x,1.31,0,rail,1.2)
    }
  }

  function canopy(s,x,w,h,depth,tint){
    at(s)
    const k=Math.sign(x),y=-.7
    b(x,-.78,0,w+3,.46,depth+1.4,C.ink)
    for(const t of [-1,1])for(const a of [-1,1]){
      const arm=x+t*(w*.44)
      b(arm,y+h*.51,a*depth*.46,.47,h,.43,C.lilacGlass)
      b(arm,y+h*.80,a*depth*.46,.69,.14,.67,tint)
    }
    // Mixed low roof tiers and a narrow sun shade over the water.
    b(x,y+h,0,w,.49,depth,C.lagoon)
    b(x-k*.82,y+h+.42,0,w*.78,.21,depth*.84,tint)
    for(let i=0;i<6;i++){
      const f=(i+.5)/6-.5,z=f*depth*.97
      b(x-k*.48,y+h+.53,z,w-1.3,.064,depth*.072,i%2?C.cream:tint)
    }
    b(x-k*w*.50,y+h-.24,0,.22,.11,depth*.94,C.cyan)
    for(const s of [-1,1])lit(x-k*w*.48,y+h-.36,s*depth*.34,tint,2.4)
  }
  for(const [s,x,w,h,d,tint] of [
    [38,19.5,11,4.6,12,C.cyan],[154,29,13,4.7,16,C.rose],[555,-27,15,4.9,14,C.cyan],[704,32,13,4.8,16,C.cyan],
    [868,-30,18,5.7,19,C.blush],[960,28,11,4.4,16,C.cream],[1018,32,16,5.3,16,C.cream],
    [1361,30,16,4.4,15,C.rose],[1538,35,21,4.8,18,C.blush],
    [1798,35,24,5.4,23,C.lilac],[2002,-29,16,4.8,18,C.blush],
    [2187,-30,18,5.4,18,C.rose],[2300,35,22,5.4,21,C.cream]
  ])if(s>=first&&s<end){if(pause?.())yield;canopy(s,x,w,h,d,tint)}

  // Three transverse bulkheads and two evaporation tanks actually break
  // the shoreline rhythm before the broad viaduct. All run outward from
  // canal beds, not across the timed road.
  function lock(s,k){
    at(s)
    const floor=sea-here.y+.17
    for(let i=0;i<3;i++){
      const x=k*(25.8+i*12.2),z=(i-1)*3.1,h=2.1+i*.7
      b(x,floor+h*.50,z,10.4,h,23.2-i*.6,C.lagoon)
      b(x,floor+h,z,10.4,.18,21.8,C.seafoam)
      b(x+k*5.4,floor+h*.61,z,.58,h+.88,26.8,C.lilacGlass)
      b(x+k*5.4,floor+h*1.10,z,.77,.13,26.8,C.cream)
      b(x,floor+h+.98,z+9,9.3,.29,1.6,C.ink)
      lit(x+k*5.4,floor+h*1.12+.32,z+9.3,C.cyan,1.9)
    }
  }
  for(const [s,k] of [[600,1],[663,-1],[716,1],[1234,-1],[1871,1]])if(s>=first&&s<end){if(pause?.())yield;lock(s,k)}

  // Lattice footbridges cross the actual side canals, never the main
  // road. Thin rising diagonals lace the warm cream deck above the locks.
  function canalWalk(s,k,L){
    at(s)
    const x=k*(16+L*.50),y=2.3,d=4.5
    b(x,y,0,L,.40,d,C.ink)
    b(x,y+.22,0,L+.6,.12,d-.14,C.cream)
    const step=L/7
    for(const z of [-2.15,2.15]){
      b(x,y+1.90,z,L+.86,.14,.12,C.cyan)
      b(x,y+1.82,z+.13,L+.68,.073,.085,C.seafoam)
      for(let i=0;i<7;i++){
        const a=x-L*.50+i*step,c=a+step
        const f=(i%2===0?1:-1)*.70
        q(p(a,y+1.09-f,z,C.lagoon),p(c,y+1.09+f,z,C.cyan),
          p(c,y+1.22+f,z,C.cyan),p(a,y+1.22-f,z,C.lagoon))
      }
    }
    const floor=sea-here.y
    for(const t of [-1,1]){
      const arm=x+t*(L*.46)
      b(arm,(floor+y)/2,0,1.09,y-floor,1.33,C.lilacGlass)
      b(arm,y+1.2,0,.26,2.12,d+.19,C.purple)
      lit(arm,y+2.28,-2.14,C.cyan,2.05)
    }
  }
  for(const [s,k,L] of [[560,-1,30],[719,1,29],[2234,1,26]])if(s>=first&&s<end){if(pause?.())yield;canalWalk(s,k,L)}

  // Ground-scale patio benches and planters before the first gate, in the
  // art precinct and at the marina. They break up the road-size plazas.
  for(const [s,k] of [[21,-1],[32,1],[58,-1],[103,1],[131,-1],[842,-1],[1548,-1],[1600,-1],
    [1635,-1],[2175,-1],[2220,1],[2304,1]])if(s>=first&&s<end){
    at(s)
    const x=k*17.98
    b(x,.11,0,1.32,.43,3.8,C.dusk)
    b(x,.37,0,1.47,.15,3.87,C.cream)
    for(const t of [-1,1])b(x+k*1.63,.19,t*1.16,.60,.36,1.32,C.ink)
    b(x+k*1.63,.42,0,.69,.19,4.27,C.driftwood)
  }

  // Two moored catamarans use pointed cut hulls, cabins and signal masts.
  // Their silhouettes rise above the low road only near the final basin.
  function yacht(s,k,x,tall){
    at(s)
    const y=sea-here.y+.38
    for(const t of [-1,1]){
      const xx=k*x+t*2.35
      const rings=[
        [[-.64,-8.6],[.64,-8.6],[.66,6.6],[0,9.7],[-.66,6.6]],
        [[-1.10,-8.8],[1.10,-8.8],[1.23,6.4],[0,10.7],[-1.23,6.4]],
        [[-.91,-8.7],[.91,-8.7],[1.10,6.3],[0,10.1],[-1.10,6.3]]
      ]
      let row
      for(let i=0;i<3;i++){
        const next=rings[i].map(([x,z])=>p(xx+x,y+i*.74-tougeGrade(s)*z,z,i===0?C.ink:i===1?C.rose:C.cream))
        if(row)for(let j=0;j<5;j++){const a=(j+1)%5;q(row[j],next[j],next[a],row[a])}
        row=next
      }
      for(let i=1;i<4;i++)tri(row[0],row[i],row[i+1])
    }
    const u=k*x
    b(u,y+1.42,0,5.1,.22,14.7,C.cream)
    b(u,y+2.23,-1.7,4.21,1.34,6.5,C.ink)
    b(u,y+2.98,-1.7,4.62,.24,7.2,C.cream)
    for(const side of [-1,1])b(u+2.15*side,y+2.32,-1.7,.14,.61,4.94,C.glass)
    b(u,y+5.23,tall?1:-1,.23,5.35,.23,C.cream)
    if(tall){
      q(p(u,y+3.46,1,C.cream),p(u,y+7.82,1,C.gold),p(u-2.95,y+4.0,1,C.blush),p(u-2.69,y+3.45,1,C.blush))
      b(u,y+4.44,1,.12,.12,3.41,C.blush)
    }
    lit(u,y+8.08,tall?1:-1,C.blush,1.72)
  }
  for(const [s,k,x,tall] of [[2152,1,42,false],[2180,1,53,true],[2296,1,58,true]])if(s>=first&&s<end){if(pause?.())yield;yacht(s,k,x,tall)}

  // Pink Meridian sculpture park: a solid bent blade, a sky-facing
  // half-ring rib set and two prismatic glass sails. They are intentionally
  // grouped with gaps that preserve long sight lines toward the sun.
  function rib(s,x,R,angle,i){
    at(s)
    const cc=Math.cos(angle),ss=Math.sin(angle)
    const art=(a,y,z,t)=>p(x+a*cc+z*ss,y,z*cc-a*ss,t)
    let back
    for(let j=0;j<=12;j++){
      const a=(-.76+1.54*j/12)*Math.PI,rx=Math.cos(a)*R,ry=Math.sin(a)*R
      const x2=rx*.79,y2=ry*.87,H=4.8-R*.15
      const col=i%2?C.rose:C.cyan,row=[
        art(rx,H+ry,-.65,C.lilac),art(x2,H+y2,-.65,col),
        art(x2,H+y2,.65,C.blush),art(rx,H+ry,.65,C.purple)
      ]
      if(back)for(let k=0;k<4;k++){const n=(k+1)%4;q(back[k],row[k],row[n],back[n])}
      back=row
    }
    b(x,-1.2,0,R*1.11,1.85,4.2,C.basalt)
    b(x,-.20,0,R*1.15,.18,4.55,C.blush)
  }
  for(const [s,x,R,a,i] of [[1494,-25,8.4,.23,0],[1531,-30,9.0,.38,1],[1599,27,7.8,-.4,1],[1651,-27,8.9,.55,1],
    [1648,30,9.4,-.23,0],[1815,31,8.0,-.52,0]])if(s>=first&&s<end)rib(s,x,R,a,i)

  // A low grid of paving in perspective, used only inside four plazas.
  // Marks occupy the same streamed opaque batch and use broad lines that
  // don't flicker like fine screen-space grids.
  for(const [a,d,k,paint] of [[123,184,-1,C.rose],[878,926,-1,C.cyan],[1554,1644,-1,C.cyan],[2199,2250,-1,C.gold]]){
    const from=Math.max(first,a),to=Math.min(end,d)
    if(from>=to)continue
    if(pause?.())yield
    for(let s=a+2;s<d;s+=5)if(s>=from&&s<to){
      at(s)
      const x1=k*14.1,x2=k*20.8
      q(p(x1,-.101,-.12,paint,.74),p(x2,-.133,-.12,paint,.87),p(x2,-.133,.12,paint,.90),p(x1,-.101,.12,paint,.72))
    }
    for(let i=1;i<4;i++){
      const x=k*(14.2+i*1.58),y=-.085-i*.014
      q(px(from,x,y,paint,.75),px(from,x+.10,y,paint,.75),
        px(to,x+.10,y,paint,.69),px(to,x,y,paint,.72))
    }
  }
}
