import * as T from 'three'
import {stampBasslineAsset,basslineAssetBounds} from './bassline-highway-assets.js'
import {stampListeningCourt} from './bassline-v5-streets.js'
import {coverageGLSL} from '../visibility.js'

// The six-lane expressway is carried by a chrome-and-ceramic viaduct. The
// coloured meter housings belong to this infrastructure, not to the sky or HUD.
export const basslineStyle=Object.freeze({
  theme:'bassline',standaloneShoulders:true,accent:0x89eafd,
  shelf:[0x30214f,0x160f34],cliff:[0x332045,0x29214f,0x120a32],
  bridge:[0x7966b0,0x2d1f58,0x47f3ff],bank:0
})
const chrome=0xb6a3c4, dark=0x21162c, glass=0x342448, lip=0x6a4e86, chassis=0x190f29
const tones=[0x48f5ff,0x54ffc9,0x9064ff,0xff62cc,0xffae6d,0xffeed4]
const phase=s=>s<520?0:s<1160?1:s<1910?2:3
const palette=(s,k)=>tones[(phase(s)+(k>0?2:0))%tones.length]
const gates=Object.freeze([64,664,1364,2012])
// Lower-level listening galleries alternate with the skyline and moving
// sculptures. A single bank at a time leaves the opposite long view open.
// There is intentionally no continuous row of speakers or fence at eye level.
const listeningBays=Object.freeze([
  [23,-1,0],[82,1,1],[176,-1,2],[235,1,0],[334,-1,1],[468,1,2],
  [551,1,0],[635,-1,2],[726,1,1],[878,-1,0],[980,1,2],[1086,1,1],
  [1145,-1,0],[1278,1,1],[1394,-1,2],[1498,1,0],[1621,-1,1],
  [1773,1,2],[1853,-1,0],[1963,1,1],[2063,-1,2],[2158,1,0],[2283,-1,1],[2358,1,2]
])
// Only eight civic-scale acoustic courts in 2.4 km. The rest remain
// individual roadside instruments: negative space makes the courts read
// as destinations rather than continuous fences. No collider is authored.
const listeningCourts=new Map([[82,'cloister'],[176,'slip'],[235,'tide'],[334,'cloister'],
  [551,'tide'],[1086,'cloister'],[1773,'slip'],[2158,'tide']])
// Six distinct close encounters get the sculptor's master. A duplicate
// campus seen behind a court or back along the verge uses its lower LOD.
const masterStations=new Set([150,226,420,623,1038,1307])
const campusBackdrop=new Set([382,738,911,1105,1185,1203,1248,1518,1724,1882,2070,2220,2316])
// Densest around the broadcast studios; the two sweep stretches open onto
// separated antenna platforms and distant city masses. Clear the complete
// 24.8m driving deck rather than scaling a narrow existing road.
const landmarks=Object.freeze([
  [28,1,'studio',.88,4],[150,-1,'relay',1.25],[226,-1,'pylon',1.14],[382,1,'studio',1.15],
  [420,0,'cassette',1.55],[487,1,'skyline',1.13],[586,-1,'studio',.83,6],[623,1,'stack',1.26],[738,-1,'pylon',1.24],
  [842,0,'cassette',1.55],[911,1,'relay',1.1],[1038,-1,'studio',1.03],[1105,-1,'stack',1.30],
  [1185,1,'relay',1.29],[1203,-1,'pylon',1.20],[1248,-1,'studio',1.25],[1307,1,'skyline',1.37],[1431,0,'cassette',1.55],[1518,1,'pylon',1.3],
  [1650,-1,'skyline',1.15],[1724,1,'studio',1.16],[1882,-1,'stack',1.08],[1934,0,'cassette',1.55],
  [2070,1,'studio',1.18],[2181,-1,'skyline',1.12],[2220,0,'cassette',1.55],[2316,1,'stack',1.17]
])

// The four broadcast bridges keep a narrow, integrated instrument strip,
// not a giant equalizer billboard. Sculptural vaults and ordinary façade
// light do the rest of the music-led environment.

export function* basslineDisplays(halfWidth){
  for(const s of gates){
    yield {s,x:0,y:10.15,z:0,w:2*halfWidth+2.6,h:2.06,d:1.35,first:0,bins:16,palette:palette(s,-1),kind:'gate'}
  }

}

function framePaint(first,end,width,api,pause){
  const half=5.2*width,{anchor,v,tri,band,glow,signal=(bin,weight,fn)=>fn(),tag}=api
  let grade=0
  const at=s=>{grade=anchor(s)}
  const p=(x,y,z,ink,shade=1)=>v(x/width,y-grade*z,z,ink,shade)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const face=(a,b,c,d,ink,shade=1)=>q(p(...a,ink,shade),p(...b,ink,shade),p(...c,ink,shade),p(...d,ink,shade))
  function block(x,y,z,w,h,d,tint,top=tint){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z-d*.5,e=z+d*.5
    const a=p(l,b,f,tint,.58),c=p(r,b,f,tint,.74),d0=p(r,b,e,tint,.85),b0=p(l,b,e,tint,.63)
    const A=p(l,t,f,top,.89),C=p(r,t,f,top,1.12),D=p(r,t,e,top,1.05),B=p(l,t,e,top,.94)
    q(a,c,C,A);q(c,d0,D,C);q(d0,b0,B,D);q(b0,a,A,B);q(A,C,D,B);q(b0,d0,c,a)
  }
  // Bevelled pier with deliberate highlights, independently upright even
  // under the grade and the two jump crests in the road collision surface.
  function pier(x,z,w,d,foot,cap,ink=dark,backdrop=false){
    // Back-campus piers are seen below the road, underneath their LOD
    // building. The polished octagonal cap is reserved for actual close
    // encounters; two tapered rectangular rings keep the silhouette.
    if(backdrop){
      const R=(Y,W,C)=>[p(x-W,Y,z-d*.5,C,.68),p(x+W,Y,z-d*.5,C,.77),
        p(x+W,Y,z+d*.5,C,.86),p(x-W,Y,z+d*.5,C,.75)]
      const a=R(foot,w*.58,ink),b=R(cap-.50,w*.49,lip),c=R(cap,w*.58,chrome)
      for(let i=0;i<4;i++){const j=(i+1)%4;q(a[i],a[j],b[j],b[i]);q(b[i],b[j],c[j],c[i])}
      q(...c);return
    }
    const corners=[[-.5,-.35],[-.35,-.5],[.35,-.5],[.5,-.35],[.5,.35],[.35,.5],[-.35,.5],[-.5,.35]]
    const ring=(y,scale,c)=>corners.map(([u,t],i)=>p(x+w*u*scale,y,z+d*t*scale,c,.65+.13*(i%4)))
    const a=ring(foot,1.20,ink),b=ring(foot+1.35,1.18,chrome),c=ring(cap-.38,1,ink),d0=ring(cap,1.15,chrome)
    const join=(a,b)=>{for(let i=0;i<8;i++){const j=(i+1)%8;q(a[i],a[j],b[j],b[i])}}
    join(a,b);join(b,c);join(c,d0);for(let i=1;i<7;i++)tri(d0[0],d0[i],d0[i+1])
  }
  // The repeated under-deck footings never need the fine eight-sided
  // polished tiering of an exposed landmark pier. A folded, raked web drops
  // from the fascia like a bridge bracket, with real tension/compression
  // faces. Its open ends intersect the carrier above and foundation below.
  // This buys the geometry budget for detail actually visible at road level.
  function footing(k,straight){
    const R=(x,y,w,d)=>[p(k*(x-w),y,-d,dark,.72),p(k*(x+w),y,-d,lip,.72),
      p(k*(x+w),y,d,dark,.63),p(k*(x-w),y,d,0x46305d,.82)]
    const a=R(half+2.25,-2.8,.90,1.90),c=R(half+1.90,-16,.46,1.02)
    // Alternate single-taper webs below the carriageway. Spend the saved
    // faces on the glazed studio seen from the actual Tide Court approach.
    if(straight){for(let i=0;i<4;i++){const j=(i+1)%4;q(a[i],a[j],c[j],c[i])}return}
    const b=R(half+2.60,-5.7,.64,1.46)
    for(let i=0;i<4;i++){const j=(i+1)%4;q(a[i],a[j],b[j],b[i]);q(b[i],b[j],c[j],c[i])}
  }
  // Wrist-height trim post with one visible cast liner, not two stacked
  // closed boxes with coincident internal faces.
  function marker(k,s){
    const x=k*(half+3.43),bin=(Math.floor(s/16)+(k<0?0:8))%16
    const a=[p(x-.095,-.41,-.11,lip),p(x+.095,-.41,-.11,lip,.72),p(x+.095,-.41,.11,lip,.87),p(x-.095,-.41,.11,lip)]
    const b=[p(x-.10,.70,-.12,chrome),p(x+.10,.70,-.12,chrome),p(x+.10,.70,.12,chrome),p(x-.10,.70,.12,chrome)]
    for(let i=0;i<4;i++){const j=(i+1)%4;q(a[i],a[j],b[j],b[i])}
    q(b[0],b[1],b[2],b[3]);for(const id of b)tag?.(id,bin+16*12)
  }
  // The recurring junction box has ONE chamfered armour shell. Reuse
  // its four corner indices across each bevel instead of stacking three
  // closed boxes with hidden internal caps at every support along the route.
  function junction(k,s){
    const x=k*(half+5.25),bin=(Math.floor(s/32)+(k<0?0:8))%16
    const ring=(w,y,d,ink)=>[p(x-w,y,-d,ink,.68),p(x+w,y,-d,ink,.82),p(x+w,y,d,ink,1.05),p(x-w,y,d,ink,.9)]
    const a=ring(1.45,-1.06,3.10,dark),b=ring(1.63,-.31,3.30,chrome),
      c=ring(1.31,-.04,2.85,glass),e=ring(1.08,.17,2.45,palette(s,k))
    for(let i=0;i<4;i++){const j=(i+1)%4;q(a[i],a[j],b[j],b[i]);q(b[i],b[j],c[j],c[i]);q(c[i],c[j],e[j],e[i]);tag?.(e[i],16*14+bin)}
    q(...e)
  }
  // Each object is a cross-section of a different giant analogue instrument:
  // a copper waveguide bell, folded filter reeds or a stepped patch bay.
  // All are in the existing static tile; exposed enamel, diaphragm, gills
  // and trace edges have their own physical band registration. Local X runs
  // outward from the carriageway, Z follows the descent.
  function gallery(s,k,kind){
    at(s)
    const X=d=>k*(half+5.70+d),ink=palette(s,k),accent=tones[(phase(s)+(k>0?4:2))%6]
    const P=(d,y,z,col,lit,bin,shade=1)=>{
      const n=p(X(d),y,z,col,shade)
      if(lit)tag?.(n,16*lit+bin)
      return n
    }
    const base=phase(s),strip=(A,B)=>{for(let i=0;i<A.length;i++){const j=(i+1)%A.length;q(A[i],A[j],B[j],B[i])}}
    // Wide raked footing, scalloped prow rather than a square platform.
    const corners=[[.14,-4.7],[1.20,-6.8],[5.3,-5.75],[6.2,-2.2],[5.4,6.1],[2.0,6.4],[.10,3.8]]
    const plinth=(y,f,col)=>corners.map(([d,z],i)=>P(3+(d-3)*f,y,z*f,col,0,0,.68+.09*(i%4)))
    const Q=plinth(-2.2,.82,chassis),R=plinth(-.22,1,lip),S=plinth(.08,.98,chrome)
    strip(Q,R);strip(R,S);for(let i=1;i<S.length-1;i++)tri(S[0],S[i],S[i+1])
    if(kind===0){
      // A real flared acoustic waveguide: seven individually lit sections
      // run from a sunken throat out to a rolled copper rim. The opening
      // faces the approaching driver's sightline, not sideways off-camera.
      const N=16
      const bell=(r,depth,th,col,lit,bin)=>{
        const rad=r*(1+.045*Math.cos(4*th)),u=rad*Math.cos(th)
        // (-.61,-.79) in outward/forward space points inboard/upstream.
        return P(3.90+.79*u-.61*depth,4.14+.90*rad*Math.sin(th)+.07*depth,
          1.10-.61*u-.79*depth,col,lit,bin,.78+.19*(.5+.5*Math.cos(th+.6)))
      }
      const ring=(r,depth,col,lit,bin)=>Array.from({length:N},(_,i)=>bell(r,depth,i*Math.PI*2/N,col,lit,bin))
      const root=ring(.47,-2.85,lip,4,0)
      let last=root
      for(const [r,d,col,lit,bin] of [[1.14,-1.80,0x853b62,9,1],[2.06,-.73,accent,12,2],[3.04,.04,0xa84873,6,3],
        [3.58,.44,chrome,6,4],[3.58,.76,ink,15,2],[3.33,.81,0xd78e88,11,1],[2.35,.17,0x714673,8,2],
        [1.32,-.84,0x402353,6,1],[.50,-1.78,accent,15,0],[.28,-1.79,glass,7,0]]){
        const row=ring(r,d,col,lit,bin);strip(last,row);last=row
      }
      for(let j=1;j<N-1;j++)tri(last[0],last[j],last[j+1])
      // Eight swept grille vanes show the depth of the bell even at a
      // grazing angle. Each is a narrow dark blade with a bright metal tab;
      // the underlying diaphragm remains visible through the gaps.
      for(let j=0;j<8;j++){
        const th=(j+.21)*2*Math.PI/8
        let prev
        for(const [r,d,spin,w] of [[.42,-1.69,.13,.074],[1.44,-.69,.20,.045],[2.46,.39,.11,.031],[3.32,.90,0,.024]]){
          const a=[bell(r,d,th+spin-w,0x231736,0,0),bell(r,d+.08,th+spin,0xeaab83,5,0),bell(r,d,th+spin+w,chassis,0,0)]
          if(prev){q(prev[0],prev[1],a[1],a[0]);q(prev[1],prev[2],a[2],a[1])}prev=a
        }
        const t=th+.19,clip=[bell(3.29,.89,t-.044,lip,0,0),bell(3.55,.88,t-.044,chrome,6,0),
          bell(3.55,.88,t+.044,chrome,6,0),bell(3.29,.89,t+.044,lip,0,0)]
        q(...clip)
      }
      // A pair of forked mounting irons supports the bell clear of its base.
      for(const z of [-1.6,2.7]){
        const a=[P(1.70,.05,z-.30,dark),P(4.18,.05,z-.30,lip),P(4.50,3.62,z+.62,chrome),P(3.81,3.74,z+.62,lip)]
        const b=[P(1.70,.05,z+.2,lip),P(4.18,.05,z+.2,dark),P(4.50,3.62,z+1.12,lip),P(3.81,3.74,z+1.12,dark)]
        q(...a);q(...b);strip(a,b)
      }
    }else if(kind===1){
      // An acoustic diffuser of six offset, swept blades. The stepped
      // heights, divergent tips and dark slots carry parallax; colour on
      // the leading bevels travels through the actual mid-frequency bins.
      for(let j=0;j<6;j++){
        const f=j/5,z=-4.85+1.87*j,h=3.0+5.95*Math.sin(.28+f*2.00),bin=4+(j+base)%6
        const rows=[[1.24,.08,.82,0],[1.54,h*.33,.78,.26],[2.22,h*.61,.67,.67],
          [3.67,h*.84,.51,1.14],[5.28+.57*f,h,.20,1.63]]
        let prev
        for(const [d,y,w,dz] of rows){
          const a=[P(d-w,y,z+dz-.23,ink,14,bin),P(d+w,y,z+dz-.23,0x554172,5,bin),
            P(d+w,y,z+dz+.23,0x955477,7,bin),P(d-w,y,z+dz+.23,chrome,6,bin)]
          if(prev)strip(prev,a);prev=a
        }
        q(...prev)
      }
    }else{
      // A sloping modular patch desk: five open runners, brightly capped
      // faders at DIFFERENT physical positions, and serrated inboard jacks.
      // Its underside remains open instead of forming a solid roadside wall.
      // Suspended rear bus bar and triangular side braces actually hold
      // the five runners up, leaving the skyline visible between them.
      block(X(6.23),5.24,.0,.35,.46,9.42,lip,chrome)
      for(const z of [-4.25,4.25]){
        const a=[P(3.70,.03,z-.13,dark),P(4.40,.03,z-.13,lip),P(6.45,5.30,z-.13,chrome),P(6.02,5.26,z-.13,lip)]
        const b=[P(3.70,.03,z+.13,dark),P(4.40,.03,z+.13,lip),P(6.45,5.30,z+.13,chrome),P(6.02,5.26,z+.13,lip)]
        q(...a);q(...b);strip(a,b)
      }
      for(let j=0;j<5;j++){
        const z=-4.4+j*2.16,bin=9+(j+base)%7,c=j%2?accent:ink
        const stops=[[.22,.42],[.83,1.76],[2.5,2.50],[4.32,3.48],[6.07,5.72]]
        let prev
        for(const [d,y] of stops){
          const a=[P(d,y,z-.19,c,14,bin),P(d+.23,y-.19,z-.36,chrome,4,bin),P(d+.23,y-.19,z+.36,lip,5,bin),P(d,y,z+.19,c,14,bin)]
          if(prev)strip(prev,a);prev=a
        }
        const t=(j*3+base)%5/5, d=1.5+2.65*t,y=2.04+1.15*t
        const body=[P(d-.37,y,z-.60,lip),P(d+.29,y+.24,z-.60,chrome),P(d+.29,y+.24,z+.60,chrome),P(d-.37,y,z+.60,lip)]
        const cap=[P(d-.37,y+.45,z-.52,c,15,bin),P(d+.29,y+.61,z-.52,c,15,bin),P(d+.29,y+.61,z+.52,c,15,bin),P(d-.37,y+.45,z+.52,c,15,bin)]
        strip(body,cap);q(...cap)
      }
    }
  }
  function frame(display){
    const {x,y,z,w,h,d,palette:ink}=display,baseOfGate=phase(display.s)
    // A compact instrument spans between load-bearing sculpted pylons.
    // The open space above and below exposes the atmospheric horizon.
    block(x,y+h*.5,z,w,h,d,chassis,glass)
    for(const s of [-1,1]){
      const X=s*(half+2.65)
      pier(X,0,1.58,2.1,-4,y+h+.66,dark)
      // Tapered polished support fins and angled braces carry the beam.
      block(x+s*(w*.5+.08),y+h*.5,z,.20,h+.18,d+.18,chrome)
      block(x,y+h*.5+s*h*.52,z,w+.37,.11,d+.20,s<0?lip:chrome)
      signal(s<0?1:3,15,()=>block(X,y*.42,0,.18,y*.60,1.96,ink))
      const A=[X,y-2.60,-.98],B=[X-s*1.35,y-.20,-.98],C=[X-s*3.2,y-.12,-.98]
      face(A,B,C,[X,y-.35,-.98],chrome)
      // Faceted tension arch built from a sequence of distinct coloured
      // physical lengths, evenly rising to the shared roofline.
      let prev
      for(let j=0;j<=6;j++){
        const t=j/6,Xj=s*(half+2.40)*(1-t),Yj=y+h+.55+1.00*Math.sin(t*Math.PI*.5)
        const now=[p(Xj,Yj,-.76,chrome,.92),p(Xj,Yj-.24,-.76,lip),p(Xj,Yj,.76,chrome,.75),p(Xj,Yj-.24,.76,dark)]
        if(prev){q(prev[0],prev[2],now[2],now[0]);q(prev[0],prev[1],now[1],now[0]);q(prev[2],prev[3],now[3],now[2])}
        signal((s<0?j:10+j)%16,13,()=>{
          if(j<6){
            const T=(j+1)/6,A=s*(half+2.40)*(1-T),B=y+h+.55+1.00*Math.sin(T*Math.PI*.5)
            face([Xj,Yj-.08,-.78],[A,B-.08,-.78],[A,B-.17,-.78],[Xj,Yj-.17,-.78],ink)
          }
        })
        prev=now
      }
      // Two shells rise out of each shoulder and converge above the
      // instrument. Their negative space frames the solar disc; the thick
      // bearing at each end and visible ribs explain how the roof is held.
      // An industrial diadem, not a row of freestanding billboard panels.
      for(let blade=0;blade<2;blade++){
        let last
        const n=12,crest=blade===0?4.65:2.90
        for(let j=0;j<=n;j++){
          const t=j/n,bow=Math.sin(Math.PI*t),X=s*(half+2.65)*(1-t),
            Y=y+h+.51+crest*bow*(1.16-.42*t)+.64*t,Z=(blade===0?-1:1)*(.72+2.27*bow)
          const b=.19+.29*bow,thick=.21+.15*bow
          const row=[p(X,Y+b,Z,blade===0?0xc094b2:chrome,.97),p(X,Y-.13,Z-thick,lip,.85),
            p(X,Y-.13-b,Z,ink),p(X,Y-.13,Z+thick,chrome,1.05)]
          // Graduated copper rim follows the real music across the span.
          tag?.(row[2],16*15+((s<0?j:15-j)+baseOfGate+4*blade)%16)
          if(last)for(let l=0;l<4;l++){const m=(l+1)%4;q(last[l],last[m],row[m],row[l])}
          if(blade===0&&j%3===0&&j>0&&j<n){
            const Y2=y+h+.51+2.90*bow*(1.16-.42*t)+.64*t,Z2=.72+2.27*bow
            const a=p(X-.10,Y-.13,Z,chrome),b=p(X+.10,Y-.13,Z,chrome),
              c=p(X+.10,Y2-.13,Z2,lip),d=p(X-.10,Y2-.13,Z2,lip)
            q(a,b,c,d)
          }
          last=row
        }
      }
      glow(s*(half+.5)/width,y-.55,z,0x88f5ff,1.45)
    }
    signal(2,15,()=>{block(x,y+h+.17,z,w+.55,.08,d+.24,ink);block(x,y-.22,z,w+.40,.08,d+.23,ink)})
  }
  // The illuminated conduits are only 18–22cm high. A 6m
  // chord follows their curve within a few cm, but shares each station
  // across neighbouring spans; no 2m double ribbon at every band break.
  function conduit(first,end,k,A,B,weight,phaseOffset,ink){
    let previous
    for(let s=first;;s=Math.min(end,s+6)){
      at(s)
      const bin=(Math.floor(s/12)+(k<0?0:8)+phaseOffset)%16
      const color=ink??palette(s,k)
      const ids=[p(k*A[0],A[1],0,color),p(k*B[0],B[1],0,color)]
      for(const id of ids)tag?.(id,bin+16*weight)
      if(previous)q(previous[0],previous[1],ids[1],ids[0])
      if(s===end)break
      previous=ids
    }
  }
  const landmark=(s,k,kind,scale,extra=0,mode='close')=>{
    at(s)
    const lod=mode==='far'?'far':masterStations.has(s)?'hero':campusBackdrop.has(s)||k&&kind==='skyline'?'far':'close'
    const [W,,D]=basslineAssetBounds[kind]
    // Facades address the road in 3/4 view, with a different scale and
    // setback for each functional district. Keep beyond the full deck &
    // safety rail, instead of leaving pale empty platforms next to it.
    const yaw=k*Math.PI*.16,reach=scale*(W*Math.abs(Math.cos(yaw))+D*Math.abs(Math.sin(yaw)))*.5
    const setback=kind==='skyline'?13:kind==='studio'?7:kind==='stack'?4.8:kind==='relay'?4:3.9
    const x=k*(half+reach+setback+extra)
    const foot=k===0?0:kind==='skyline'?-5.2:kind==='studio'?-1.4:-.85
    if(k){
      // Blender already contains the individual plinth. Dark pylons drop
      // from that slab; avoid another floating rectangular platform.
      for(const a of [-1,1]){
        const X=x+a*Math.min(W*scale*.28,6.8)
        pier(X,0,Math.max(1.05,W*scale*.09),Math.max(2,D*scale*.36),foot-14,foot-.38,dark,lod==='far')
        signal((Math.round(s/36)+(a<0?0:8))%16,12,
          ()=>block(X,foot-3.85,-D*scale*.18,.22,6.6,.22,palette(s,k)))
      }
    }
    stampBasslineAsset(kind,{v,tri,glow,tag},{x,y:foot,scale,width,grade,yaw,lod})
  }
  const court=(s,k,name)=>{at(s);stampListeningCourt(name,k,half,p,tri,tag)}
  return {at,footing,marker,junction,gallery,court,frame,band,half,landmark,conduit}
}

export function* paintBasslineSteps(first,end,width,api,pause){
  const {at,footing,marker,junction,gallery,court,frame,band,half,landmark,conduit}=framePaint(first,end,width,api,pause)
  for(const k of [-1,1]){
    // All curves follow the same sampled route ribbon, meeting at section
    // boundaries. Continuous fascia silhouettes conceal the streaming edge.
    const sign=x=>k*x/width
    band(first,end,sign(half+.13),-.22,sign(half+3.45),-.31,0x2b1d50,0x493265)
    band(first,end,sign(half+3.45),-.31,sign(half+3.45),-2.8,0x5c368c,chassis)
    band(first,end,sign(half+3.41),.70,sign(half+3.52),.70,chrome)
    band(first,end,sign(half+3.52),.70,sign(half+3.52),.53,chrome)
    // Two differently oriented light pipes are cast into the road's
    // physical outer fascia. They follow actual curved section stations.
    // The lane markings / collision surface stay unchanged.
    conduit(first,end,k,[half+3.52,.53],[half+3.52,.31],15,0)
    conduit(first,end,k,[half+3.51,-1.10],[half+3.51,-1.29],12,4)
    for(let s=first+4;s<end;s+=16){
      at(s)
      marker(k,s)
      // Alternating support fins and technical islands create a sense of
      // speed at eye height as the broad skyline remains farther away.
      if((s-first)%32===4){
        footing(k,(s-first)%64!==4)
        junction(k,s)
      }
      if(pause?.())yield
    }
  }
  for(const [s,k,kind] of listeningBays)if(s>=first&&s<end){
    gallery(s,k,kind)
    const chamber=listeningCourts.get(s)
    if(chamber){
      if(pause?.())yield
      court(s,k,chamber)
    }
    if(pause?.())yield
  }
  for(const display of basslineDisplays(half))if(display.s>=first&&display.s<end){
    at(display.s);frame(display)
    if(pause?.())yield
  }
  for(const mark of landmarks)if(mark[0]>=first&&mark[0]<end){
    landmark(...mark)
    if(pause?.())yield
  }
  for(const [s,k,id,factor,spread] of [[91,1,'pylon',1.18,7],[314,-1,'relay',1.0,12],
      [562,1,'pylon',1.16,23],[808,-1,'stack',.92,16],[1014,1,'pylon',1.26,9],
      [1378,1,'skyline',1.05,22],[1566,-1,'relay',1.10,14],[1811,1,'pylon',1.34,8],
      [2139,-1,'stack',.90,15],[2365,-1,'relay',1.02,13]]){
    if(s<first||s>=end)continue
    landmark(s,k,id,factor,spread,'far')
    if(pause?.())yield
  }
}

// An entire 2.4 km of display pixels: one static indexed mesh and one
// shader. Each coloured face has (frequency bin, height fraction) per vertex.
// Deliberate back-facing duplicates let reverse/replay cameras see the meters.
export function buildBasslineMeters(sampler,halfWidth){
  const points=[],colors=[],meters=[],anchors=[],indices=[]
  const origin=new T.Vector3(),color=new T.Color()
  for(const display of basslineDisplays(halfWidth)){
    const {s,x,y,z,w,h,d,bins,first,palette:ink}=display
    sampler.point(s,0,origin)
    const theta=sampler.heading(s),C=Math.cos(theta),S=Math.sin(theta)
    color.setHex(ink)
    const step=(w-.46)/bins,clear=step*.18
    for(let b=0;b<bins;b++){
      const left=x-w*.5+.23+b*step+clear*.5,right=left+step-clear
      for(const side of [-1,1]){
        const q=points.length/3,depth=z+side*(d*.5+.025)
        for(const [a,f] of [[left,0],[right,0],[right,1],[left,1]]){
          points.push(origin.x+a*C+depth*S,origin.y+y+.23+(h-.46)*f,origin.z+a*S-depth*C)
          colors.push(color.r,color.g,color.b);meters.push(first+b,f)
          anchors.push(origin.x,origin.y,origin.z)
        }
        indices.push(q,q+1,q+2,q,q+2,q+3)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('meter',new T.Float32BufferAttribute(meters,2))
  geo.setAttribute('stationAnchor',new T.Float32BufferAttribute(anchors,3))
  geo.setIndex(new T.Uint16BufferAttribute(indices,1))
  return geo
}

const vertexShader=`
  uniform vec3 observer,lap;
  uniform float musicBands[16],musicPulse;
  attribute vec2 meter;
  attribute vec3 stationAnchor;
  varying vec2 signal;
  varying vec3 eye,hue;
  void main(){
    float n=floor(dot(observer-stationAnchor,lap)/max(dot(lap,lap),1.)+.5);
    vec4 pos=modelViewMatrix*vec4(position+n*lap,1.);
    eye=pos.xyz;hue=color;
    float level=musicBands[int(clamp(meter.x,0.,15.)+.5)];
    if(!(level>=0.&&level<=1.))level=0.;
    float pulse=musicPulse;
    if(!(pulse>=0.&&pulse<=1.))pulse=0.;
    signal=vec2(meter.y,min(1.,level+.10*pulse));
    gl_Position=projectionMatrix*pos;
  }
`
const fragmentShader=`
  uniform float valleyRange;
  varying vec2 signal;
  varying vec3 eye,hue;
  ${coverageGLSL}
  void main(){
    float d=length(eye);
    if(dissolve(d,.94*valleyRange,.995*valleyRange))discard;
    // The amp is a height, not a screen-wide brightness multiplier. In
    // silence all but the first low-current standby rung remain unlit.
    float row=signal.x*12.;
    float cell=fract(row);
    float gap=smoothstep(.04,.13,cell)*(1.-smoothstep(.82,.93,cell));
    float level=signal.y*11.;
    float on=clamp(level-floor(row)+.12,0.,1.);
    float standby=.07*(1.-smoothstep(0.,1.,row));
    float brightness=(.035+1.08*on+standby)*gap;
    vec3 outColor=hue*brightness+vec3(.004,.008,.013);
    outColor=mix(outColor,vec3(.020,.008,.057),.47*smoothstep(.70*valleyRange,.98*valleyRange,d));
    gl_FragColor=vec4(outColor,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function makeBasslineMeters(parent,u){
  let mesh=null
  const observer={value:new T.Vector3()},lap={value:new T.Vector3()}
  return {update(sampler,halfWidth,transform,eye,offset){
    if(!mesh){
      const quiet={value:new Float32Array(16)},silent={value:0}
      const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
        uniforms:{observer,lap,valleyRange:u.valleyRange,musicBands:u.musicBands??quiet,musicPulse:u.musicPulse??silent},
        vertexShader,fragmentShader,depthTest:true,depthWrite:true})
      mesh=new T.Mesh(buildBasslineMeters(sampler,halfWidth),material)
      mesh.name='Bassline Spectrum Architecture';mesh.frustumCulled=mesh.matrixAutoUpdate=false
      parent.add(mesh)
    }
    observer.value.copy(eye);lap.value.copy(offset)
    mesh.matrix.copy(transform);mesh.matrixWorldNeedsUpdate=true
  },release(){
    if(!mesh)return
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=null
  },parkGPU(){mesh?.geometry.dispose()},lost(){mesh?.geometry.dispose();mesh?.material.dispose()}}
}
