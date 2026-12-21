// A working route on an orbital structure: the shoulders are anodised metal
// and the negative space underneath is real sky. These are visual meshes,
// never additional walls, collision objects, materials, or streaming owners.
const C=Object.freeze({night:0x171f36,graphite:0x30374a,girder:0x42495d,
  alloy:0x6d8294,silver:0xa7bccc,bone:0xd9ded8,white:0xe9efe6,
  glass:0x293d54,cyan:0x75d9e3,ice:0xb1f2eb,steel:0x536e87,
  rust:0x906046,amber:0xe7a46d,gold:0xffdca7,navy:0x263957})
export const orbitalStyle=Object.freeze({theme:'orbital',accent:C.cyan,
  shelf:[C.girder,C.alloy],cliff:[C.night,C.graphite,C.steel],
  bridge:[C.alloy,C.night,C.amber],bank:-3,standaloneShoulders:true})

// The close silhouettes are drawn through the driver-facing aperture, not
// randomly scattered. Earthrise has a deliberate stretch with no tall prop.
export const orbitalScenes=Object.freeze([
  [54,'Departure Lock'],[88,'Customs observatory'],[118,'Departure approach'],[226,'Service Monorail'],
  [428,'Habitation Arc'],[554,'Habitat radiator'],[704,'Eclipse Transfer'],
  [1060,'Earthrise survey pod'],[1286,'Terminator Gantries'],[1428,'Transfer wing'],
  [1590,'Far-side Relay'],[1743,'Relay auxiliary mast'],[1872,'Reentry Sweep'],
  [2112,'Return Port berth'],[2242,'Return Port'],[2344,'Airlock beacons']
].map(([s,name])=>Object.freeze({s,name})))

const plus=(a,b)=>a.map((v,i)=>v+b[i]),minus=(a,b)=>a.map((v,i)=>v-b[i])
const mul=(a,m)=>a.map(v=>v*m),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>mul(a,1/Math.hypot(...a)),tau=Math.PI*2
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const glyph={
  O:[[.23,.08,.77,.08],[.77,.08,.9,.20],[.9,.20,.9,.80],[.9,.8,.77,.92],[.77,.92,.23,.92],[.23,.92,.1,.8],[.1,.8,.1,.2],[.1,.2,.23,.08]],
  R:[[.10,.08,.10,.92],[.10,.92,.68,.92],[.68,.92,.88,.72],[.88,.72,.68,.52],[.68,.52,.10,.52],[.49,.52,.90,.08]],
  B:[[.10,.08,.10,.92],[.10,.92,.73,.92],[.73,.92,.86,.72],[.86,.72,.70,.54],[.70,.54,.10,.54],[.70,.54,.90,.32],[.90,.32,.73,.08],[.73,.08,.10,.08]],
  I:[[.19,.92,.81,.92],[.5,.92,.5,.08],[.19,.08,.81,.08]],
  T:[[.06,.92,.94,.92],[.50,.92,.50,.08]],A:[[.08,.08,.50,.92],[.50,.92,.92,.08],[.25,.42,.75,.42]],
  L:[[.15,.92,.15,.08],[.15,.08,.92,.08]],
  E:[[.13,.08,.13,.92],[.13,.92,.91,.92],[.13,.51,.73,.51],[.13,.08,.91,.08]],
  U:[[.12,.92,.12,.23],[.12,.23,.28,.08],[.28,.08,.72,.08],[.72,.08,.88,.23],[.88,.23,.88,.92]],
  N:[[.12,.08,.12,.92],[.12,.92,.88,.08],[.88,.08,.88,.92]],
  P:[[.12,.08,.12,.92],[.12,.92,.70,.92],[.70,.92,.88,.72],[.88,.72,.70,.53],[.70,.53,.12,.53]],
  1:[[.29,.70,.50,.92],[.50,.92,.50,.08],[.27,.08,.76,.08]],
  4:[[.70,.08,.70,.92],[.70,.92,.09,.34],[.09,.34,.92,.34]]
}

export function paintOrbital(first,end,width,api){
  const {anchor,v,tri,glow,tougeGrade}=api
  const edge=5.2*width
  let grade=0
  const at=s=>{anchor(s);grade=tougeGrade(s)}
  const p=(a,c,b=1)=>v(a[0]/width,a[1]-grade*a[2],a[2],c,b)
  const g=(a,c,r)=>glow(a[0]/width,a[1]-grade*a[2],a[2],c,r)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const face=(a,b,c,d,ink)=>q(p(a,ink,.88),p(b,ink,1.05),p(c,ink),p(d,ink,.96))
  function edges(a,b){
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;q(a[i],a[j],b[j],b[i])}
  }
  function fan(a){for(let i=1;i<a.length-1;i++)tri(a[0],a[i],a[i+1])}
  function extrude(curve,z0,z1,front,side,back=side){
    const A=curve.map(([x,y])=>p([x,y,z0],front)),B=curve.map(([x,y])=>p([x,y,z1],back,.86))
    fan(A);fan(B)
    const walls=curve.map(([x,y],i)=>p([x,y,z0],side,.69+.16*(i%4)))
    edges(walls,B)
  }
  function chamfer(x,y,w,h,cut){
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2
    return [[a+cut,l],[b-cut,l],[b,l+cut],[b,t-cut],[b-cut,t],[a+cut,t],[a,t-cut],[a,l+cut]]
  }
  const housing=(x,y,z,w,h,d,cut,a,b)=>extrude(chamfer(x,y,w,h,cut),z-d*.5,z+d*.5,a,b)
  function rod(a,b,w,c,highlight=c,cap=true){
    const f=unit(minus(b,a)),u=mul(unit(cross(f,Math.abs(f[1])>.9?[1,0,0]:[0,1,0])),w*.5)
    const t=mul(unit(cross(f,u)),w*.5),ring=[plus(u,t),minus(t,u),mul(plus(u,t),-1),minus(u,t)]
    const A=ring.map((r,i)=>p(plus(a,r),i<2?highlight:c,.74+.1*i)),B=ring.map((r,i)=>p(plus(b,r),i<2?highlight:c,.82+.075*i))
    edges(A,B);if(cap){q(...A);q(...B)}
  }
  function strip(from,to,interval,profile){
    const start=Math.max(first,from),stop=Math.min(end,to)
    if(stop<=start)return
    let prev
    for(let s=start;;){
      at(s)
      const a=profile(s).map(([x,y,c])=>p([x,y,0],c))
      if(prev)for(let i=0;i<a.length-1;i++)q(prev[i],a[i],a[i+1],prev[i+1])
      if(s===stop)break
      prev=a;s=Math.min(stop,(Math.floor(s/interval)+1)*interval)
    }
  }
  const station=(s,draw)=>{if(s>=first&&s<end){at(s);draw(s)}}
  function horizontal(a,b,y,z,c){face([a,y,z],[b,y,z],[b,y+.12,z],[a,y+.12,z],c)}
  function bar(x,y,u,t,w,z,c){
    const k=w*.50/Math.hypot(u-x,t-y),dx=(y-t)*k,dy=(u-x)*k
    face([x+dx,y+dy,z],[x-dx,y-dy,z],[u-dx,t-dy,z],[u+dx,t+dy,z],c)
  }
  function letters(word,x,y,cap,z,back){
    const glyphW=cap*.61,step=glyphW+cap*.19
    let left=x-(word.length*step-cap*.19)*.5
    for(let i=0;i<word.length;i++){
      const ch=word[i]
      if(glyph[ch])for(const [a,b,c,d] of glyph[ch]){
        const X=t=>back?2*x-left-t*glyphW:left+t*glyphW
        bar(X(a),y+b*cap,X(c),y+d*cap,cap*.108,z,C.bone)
      }
      left+=step
    }
  }
  function board(word,x,y,z,w,cap){
    housing(x,y,z,w,cap*1.68,.43,.22,C.graphite,C.night)
    for(const k of [-1,1]){
      const zf=z+k*.23
      letters(word,x,y-cap*.46,cap,zf,k>0)
      horizontal(x-w*.48,x-w*.43,y-cap*.56,zf,C.amber)
      horizontal(x+w*.43,x+w*.48,y-cap*.56,zf,C.cyan)
    }
  }

  // One continuous composite edge: close precision at the road lip, then
  // a broader visible-silver lower chord. Nothing closes the view below.
  for(const k of [-1,1]){
    strip(first,end,4,()=>[[k*(edge-.046),-.075,C.graphite],[k*(edge+.47),-.075,C.steel],
      [k*(edge+1.23),-.20,C.silver],[k*(edge+1.13),-.61,C.girder],
      [k*(edge+.66),-1.17,C.graphite],[k*(edge-.42),-1.25,C.night]])
    // Only the thin open handrail rises above the deck. Lower at Earthrise.
    const railHeight=s=>.67-.16*clamp((s-780)/90,0,1)*clamp((1160-s)/90,0,1)
    strip(first,end,8,s=>{const h=railHeight(s);return [[k*(edge+.99),h-.059,C.navy],
      [k*(edge+1.03),h,C.silver],[k*(edge+1.14),h,C.alloy],[k*(edge+1.19),h-.055,C.steel]]})
    for(let s=Math.ceil(first/20)*20;s<end;s+=20){
      at(s)
      const x=k*(edge+1.05),y=railHeight(s)
      // A paired folded plate instead of bulky repeating columns.
      face([x,-.19,-.29],[x,y,-.09],[x,y,.11],[x,-.19,.21],C.alloy)
      face([x,-.19,.21],[x,y,.11],[x+k*.15,y,.11],[x+k*.22,-.19,.21],C.night)
      if(s%80===(k>0?20:60)){
        const tint=k>0?C.cyan:C.amber
        horizontal(x-.18,x+.18,y+.012,-.12,tint)
        g([x,y+.10,-.075],tint,1.13)
      }
    }
  }
  for(let s=Math.ceil(first/40)*40+8;s<end;s+=40){
    at(s)
    const d=s%120===88?4.3:3.0,r=edge+.34
    // Compression webs lead inward and disappear into the mid-deck, not down to ground.
    for(const k of [-1,1]){
      face([k*r,-.53,-3.5],[k*(r-.55),-.58,3.8],[k*(r-3.1),-d,0],[k*(r-4.1),-d,0],C.girder)
      rod([k*r,-.76,-4],[k*(r-3.7),-d,0],.25,C.graphite,C.steel,false)
    }
  }

  function lock(k,major){
    const a=edge+1.69,high=major?14.1:10.1
    // Off-centre shoulders with a missing opposite upper corner; the opening
    // has a long clean sight line, and every cross-lane rib is well overhead.
    const leg=[[a,-1.62],[a+2.25,-1.62],[a+3.46,2.1],[a+1.96,9.1],[a-.32,high],[a-1.69,high-.6],[a+.08,7.44],[a+.78,2.21]].map(([x,y])=>[k*x,y])
    extrude(leg,-1.4,1.9,C.silver,C.girder)
    rod([k*(a+1.15),1.1,-1.56],[k*(a-.27),high-.89,-1.58],.115,C.amber,C.gold,false)
    rod([k*(a-.51),high-.67,-.64],[-k*(major?a*.63:a*.42),high+.15,.66],major?1.12:.83,C.graphite,C.silver)
    rod([k*(a-.28),high-1.02,-.75],[-k*(major?a*.54:a*.34),high-.22,.48],.119,C.cyan,C.ice,false)
    const deck=k*(a+.58)
    housing(deck,-.99,0,4.6,1.28,7,.35,C.alloy,C.girder)
    g([k*(a+.6),high-1.18,-.9],C.ice,1.75)
  }
  station(54,()=>lock(-1,true))
  station(88,()=>{
    const x=edge+9.4
    // High asymmetric customs pod, with the opposite corner left to Earth.
    rod([edge+.98,-1.02,-4.75],[x-3.05,5.84,-2.61],.91,C.girder,C.silver)
    rod([edge+1.50,-1.51,4.52],[x+2.56,6.12,3.98],.98,C.graphite,C.alloy)
    rod([x-3.42,5.87,-4.61],[x+3.46,6.29,-4.08],.51,C.steel,C.silver)
    housing(x,8.05,0,9.4,4.47,11.02,.92,C.bone,C.girder)
    housing(x,8.11,-5.56,7.36,2.24,.17,.57,C.glass,C.alloy)
    for(const k of [-1,0,1])rod([x+k*1.82,7.24,-5.66],[x+k*1.82,8.97,-5.66],.11,C.steel,C.silver,false)
    horizontal(x-3.72,x-1.6,6.63,-5.62,C.amber)
    horizontal(x+1.23,x+3.79,6.63,-5.62,C.cyan)
    rod([x+3.27,10.15,-3.15],[x+4.38,12.58,-2.07],.18,C.navy,C.silver,false)
    g([x+4.38,12.61,-2.13],C.amber,1.56)
  })
  station(118,()=>{
    const x=edge+5.4
    rod([x,0,0],[x,6.41,0],.48,C.graphite,C.alloy)
    rod([edge+.32,-.69,0],[x,-.69,0],.84,C.girder,C.silver)
    board('ORBITAL',x,6.04,-.45,7.95,1.18)
    housing(x,3.94,.04,2.95,1.24,.72,.19,C.steel,C.graphite)
    letters('14',x,3.57,.69,-.345,false)
    g([x+3.51,6.52,-.72],C.amber,1.28)
  })

  // A separate maintenance monorail, distinct from the driven deck.
  for(const dx of [-.7,.7])strip(164,340,6,s=>{
    const x=-edge-8.1+dx,y=-1.38+1.17*Math.sin((s-164)*Math.PI/176)
    return [[x-.23,y-.22,C.night],[x-.23,y+.14,C.girder],[x+.23,y+.16,C.silver],[x+.23,y-.22,C.steel]]
  })
  for(const s of [174,204,238,270,302,330])station(s,()=>{
    const x=-edge-8.1,y=-2.18+1.17*Math.sin((s-164)*Math.PI/176)
    rod([-edge-.7,-.85,0],[x,y,0],.38,C.girder,C.steel,false)
    rod([-edge+.3,-2.62,-.9],[x,y,0],.36,C.night,C.girder,false)
  })
  station(226,()=>{
    const x=-edge-8.1,car=chamfer(x,1.15,3.62,2.67,.43)
    extrude(car,-8.4,10.12,C.silver,C.steel)
    extrude(chamfer(x,1.29,3.12,1.71,.32),-10.27,-8.36,C.bone,C.alloy)
    extrude(chamfer(x,1.44,2.51,.85,.25),-10.302,-10.28,C.glass,C.graphite)
    for(let i=0;i<4;i++){
      const z=-6.66+i*4.06
      face([x+1.823,.91,z],[x+1.83,.91,z+2.96],[x+1.823,1.62,z+2.86],[x+1.812,1.62,z-.12],C.glass)
    }
    horizontal(x-1.22,x+1.19,.29,-10.304,C.amber)
    g([x-1.11,1.1,-10.36],C.ice,1.39)
  })

  function capsule(x,y,z,r,len,N=10){
    const row=(k,size,ink)=>Array.from({length:N},(_,i)=>{
      const f=tau*i/N
      return p([x+Math.cos(f)*r*size,y+Math.sin(f)*r*size,z+k],ink,.88+.17*Math.sin(f+.52))
    })
    const rings=[row(-len*.5,.71,C.silver),row(-len*.4,1,C.bone),row(-len*.18,.99,C.glass),
      row(len*.01,.99,C.navy),row(len*.037,1.013,C.silver),row(len*.39,1,C.silver),row(len*.5,.68,C.alloy)]
    for(let i=1;i<rings.length;i++)edges(rings[i-1],rings[i])
    fan(rings[0]);fan(rings.at(-1))
    const fit=(radius,h,ink)=>{
      const points=Array.from({length:N},(_,i)=>{const a=tau*i/N;return p([x+radius*Math.cos(a),y+radius*Math.sin(a),z+h],ink)})
      fan(points)
    }
    fit(r*.33,-len*.5-.012,C.graphite)
    fit(r*.11,-len*.5-.022,C.ice)
  }
  function panelWing(x,y,z,L,W,k){
    // Deliberately split asymmetric arrays: pale welded stringers, graphite
    // cells, cream backplates, and an empty corner for the support booms.
    const P=(u,w,a=0)=>[x+k*u,y+.18*u+.20*w+a,z+w]
    rod(P(-.45,0),P(L+.55,0),.34,C.girder,C.silver,false)
    const ends=[[-W*.5,-W*.055],[W*.055,W*.5]]
    for(const [a,b] of ends){
      face(P(.46,a),P(L,a),P(L,b),P(.46,b),C.alloy)
      for(let j=0;j<4;j++){
        const u=.67+L*.216*j,v=u+L*.189
        face(P(u,a+.16,.033),P(v,a+.16,.033),P(v,b-.16,.033),P(u,b-.16,.033),j%2?C.steel:C.navy)
      }
      rod(P(.4,a),P(L,a),.08,C.steel,C.bone,false)
      rod(P(.4,b),P(L,b),.08,C.steel,C.silver,false)
    }
  }
  station(428,()=>{
    const x=-edge-14.9
    rod([-edge-.74,-.64,-5],[x,1.3,1],.86,C.graphite,C.silver)
    rod([-edge-1.3,-1.84,8],[x-3.5,.25,0],.79,C.girder,C.alloy)
    housing(x,-.45,0,9.1,1.69,18,.49,C.alloy,C.graphite)
    capsule(x,3.86,.3,3.52,20.4,10)
    capsule(x-7.7,1.04,3.4,2.07,13.8,8)
    panelWing(x-8.3,1.64,4,11.4,8,-1)
    g([x-3.49,4.0,-5.75],C.amber,2.16)
  })
  station(554,()=>{
    const x=edge+14.2
    rod([edge+1.11,-.74,2.9],[x,-2.84,0],.49,C.girder,C.silver)
    capsule(x,-1.12,0,2.35,12.6,8)
    panelWing(x+1.37,1.26,-.98,14.4,11,1)
    g([x+.69,1.23,-4.4],C.cyan,1.63)
  })
  function ringArc(x,y,z,r,start,extent,n,ink){
    const row=a=>{
      const u=Math.cos(a),v=Math.sin(a),Z=z+v*1.8
      return [p([x+u*r,y+v*r,Z],ink,.87),p([x+u*(r+1.12),y+v*(r+1.12),Z],C.silver,1.05),
        p([x+u*(r+1.12),y+v*(r+1.12),Z+1.26],C.girder),p([x+u*r,y+v*r,Z+1.26],C.night)]
    }
    let last=row(start);q(...last)
    for(let i=1;i<=n;i++){const next=row(start+extent*i/n);edges(last,next);last=next}
    q(...last)
  }
  station(704,()=>{
    const x=edge+16.8
    rod([edge+1.16,-.77,3.74],[x,-8.24,-3.5],.70,C.girder,C.alloy)
    ringArc(x+5.4,-12.3,-4.2,12.78,-1.4,2.78,12,C.alloy)
    for(const y of [-3.8,-7.41])rod([x-1.59,y,1],[x+15.37,y-3.22,5.4],.35,C.graphite,C.cyan)
    g([x+14.27,-4.14,-3],C.ice,2.24)
  })
  station(1060,()=>{
    // Below road level, with a quiet sky aperture above the rails.
    const x=-edge-27.4
    capsule(x,-9.6,0,2.46,11.5,8)
    panelWing(x-1.41,-9.12,-1.2,10.76,8.27,-1)
    g([x,-7.27,-4.91],C.amber,1.5)
  })
  station(1286,()=>lock(1,true))
  station(1428,()=>{
    const x=-edge-24.7
    rod([-edge-.82,-1.36,-1.4],[x,-9.74,3.8],1.22,C.graphite,C.steel)
    ringArc(x-4.71,.58,4.1,13.17,.73,3.18,13,C.bone)
    g([x-15.31,7.88,5.44],C.amber,2.04)
  })
  function dish(x,y,z,r,k){
    const n=unit([-k*.24,.34,-.91]),right=unit(cross(n,[0,1,0])),up=cross(right,n)
    const a=([u,v,s])=>plus([x,y,z],plus(plus(mul(right,u),mul(up,v)),mul(n,s)))
    const row=(scale,d,c)=>Array.from({length:16},(_,i)=>{
      const t=tau*i/16
      return p(a([r*Math.cos(t)*scale,r*Math.sin(t)*scale*.86,d]),c,.95+.16*Math.sin(t+.48))
    })
    const foot=a([0,0,-r*.36]),focus=a([-.45,.26,r*.60])
    rod([x-k*2.7,y-r-4.69,z+1.9],foot,.94,C.night,C.alloy)
    rod([x+k*2.9,y-r-4.76,z-1.2],foot,.73,C.girder,C.steel)
    const b=[row(.39,-r*.255,C.steel),row(.77,-r*.134,C.alloy),row(.955,-.12,C.bone),
      row(1,.02,C.ice),row(1,-.28,C.alloy),row(.93,-.62,C.steel)]
    for(let i=1;i<b.length;i++)edges(b[i-1],b[i])
    fan(b[0]);fan(b.at(-1))
    for(const t of [.09,2.18,4.37])rod(a([r*.90*Math.cos(t),r*.76*Math.sin(t),-.13]),focus,.11,C.steel,C.silver,false)
    rod(a([-.45,.26,r*.53]),a([-.45,.26,r*.66]),.39,C.silver,C.bone)
    g(focus,C.amber,1.52)
  }
  station(1590,()=>{
    const x=edge+16.15
    rod([edge+.42,-1.27,0],[x,-1.34,0],.88,C.girder,C.silver)
    housing(x+1.44,-1.75,0,10.38,1.63,9.18,.43,C.steel,C.graphite)
    dish(x,12.47,0,6.68,1)
    rod([x+6.46,-1.06,5.87],[x+7.61,6.3,5.37],.204,C.steel,C.amber)
    g([x+7.61,6.3,5.37],C.amber,1.56)
  })
  station(1743,()=>{
    const x=-edge-16.7
    rod([-edge-1.56,-.44,0],[x,-2.79,4.35],.67,C.graphite,C.steel)
    dish(x,5.1,0,3.96,-1)
  })
  station(1872,()=>{
    const x=edge+5.9
    rod([edge+1.12,-1.34,-3.84],[x+2.25,1.67,2.23],.80,C.graphite,C.silver)
    rod([x-1.6,-.65,2.98],[x+1.04,7.23,1.27],.69,C.girder,C.silver)
    // The intake face is canted toward a fast approach instead of hiding
    // below the lip; open negative space preserves the planetary backdrop.
    panelWing(x,5.69,-2.15,10.48,8.36,1)
    panelWing(x+4.4,1.18,1.44,11.67,8.26,1)
    rod([x-1.31,7.17,1.17],[x-1.38,11.29,1.02],.22,C.steel,C.amber)
    g([x-1.38,11.31,1.02],C.amber,1.61)
  })
  station(2112,()=>{
    const x=-edge-13.6
    rod([-edge-.1,-.69,0],[x,-1.33,0],1.1,C.graphite,C.silver)
    housing(x,-1.52,0,14.5,1.46,23.1,.53,C.graphite,C.girder)
    capsule(x,4.55,-4.35,3.83,16.9,10)
    for(const k of [-1,1]){
      const X=x+k*4.9
      rod([X,-2.37,6.34],[X,10.36,8.49],.56,C.girder,C.silver)
      rod([X,10.36,8.49],[x+k*2.44,13.23,1.60],.49,C.graphite,C.silver)
      g([X,10.51,8.49],k>0?C.ice:C.amber,1.59)
    }
  })
  station(2242,()=>{
    lock(1,true)
    const x=-(edge+4.4)
    rod([-edge-.5,-.87,0],[x,-.9,0],.62,C.girder,C.silver)
    rod([x,.1,0],[x,8.32,0],.51,C.steel,C.silver)
    board('RETURN PORT',x,8.08,-.94,14.6,1.33)
    g([x-6.83,8.61,-1.2],C.amber,1.65)
  })
  station(2344,()=>{
    for(const k of [-1,1]){
      const x=k*(edge+1.9),y=k>0?3.7:2.55
      rod([x,-1.05,0],[x,y,0],.56,C.steel,C.silver)
      housing(x,y,0,1.1,.42,.82,.16,C.girder,C.silver)
      g([x,y+.13,-.25],k>0?C.ice:C.amber,1.59)
    }
  })
}
