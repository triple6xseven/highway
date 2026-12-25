// Three engineered causeways through the Eclipse precinct. Coordinates are
// canonical downhill station and across-road metres, not normalized lanes.
// The two narrow slots carry supports; the usable lanes themselves are clear.
import {stampEclipseAsset,eclipseAssetBounds} from './eclipse-cathedral-assets.js'
import {eclipseCorridorGap as gap,eclipseCorridorDivider as divider,eclipseFork} from './eclipse-cathedral.js'

export const eclipseStyle=Object.freeze({
  theme:'eclipse',standaloneShoulders:true,
  accent:0xf8c1f7,shelf:[0x635276,0x35314e],cliff:[0x453951,0x271c36,0x101226],
  bridge:[0xb2a3c6,0x41394f,0xf6a7ef],bank:0
})

const G={base:0x34304c,shade:0x201c33,stone:0x6d5f86,trim:0xc2b0d7,glass:0x8841b6,light:0xff9cde,lead:0x433054,gold:0xe9b58e}
const V={base:0x291e53,shade:0x19152d,metal:0x5c4c97,rim:0xf572d7,ice:0x73fff0,pink:0xff629a,pale:0xffe6bf}
const M={base:0x262956,shade:0x151b38,metal:0x465b91,edge:0x90d3ed,light:0x9efeef,violet:0xc697ff,white:0xe2f3ff}
const [,FULL_START,FULL_END]=eclipseFork
// Assets are individual landmark compositions, not a row of identical props.
// Keep the full road shoulders clear with radial space for their foundations.
export const eclipseMarks=Object.freeze([
  [98,-38,'cathedral',.94], [232,39,'pyramid',1.22],
  [376,-36,'basilica',1.08], [537,35,'floating',.86],
  [720,-38,'cathedral',1.08], [798,43,'obelisk',1.38],
  [958,36,'pyramid',1.20], [1088,-33,'spire',1.22],
  [1282,-37,'basilica',1.14], [1360,36,'floating',.96],
  [1536,-41,'cathedral',1.15], [1684,39,'pyramid',1.30],
  [1938,37,'floating',1.12], [2156,-35,'basilica',1.20],
  [2308,37,'obelisk',1.24]
].map(a=>Object.freeze(a)))

const magicalStations=new Set([232,376,720,958,1088,1360,1536,1684,1938])
function landmarkScale(x,id,factor){
  const [w,,d]=eclipseAssetBounds[id]
  return Math.min(factor,(Math.abs(x)-19)*2/(w*Math.cos(Math.PI*.14)+d*Math.sin(Math.PI*.14)))
}
// One immutable slot per enchanted landmark. Slot zero is ordinary masonry.
// Both the clip plane and buried distance come from the same plinth & model.
export const eclipseEmergence=Object.freeze(eclipseMarks.filter(([s])=>magicalStations.has(s)).map(([station,x,id,factor])=>Object.freeze({
  station,depth:eclipseAssetBounds[id][1]*landmarkScale(x,id,factor)+.55,foot:-.25
})))
const emergenceSlots=new Map(eclipseEmergence.map(({station},i)=>[station,i+1]))
// Only the large architecture needs alternate geometry: smaller original
// props (even the floating towers) are already cheaper than an extra LOD.
export const eclipseHeavy=Object.freeze(eclipseMarks.filter(mark=>mark[2]==='cathedral'||mark[2]==='basilica').map(mark=>mark[0]))
const heavySlots=new Map(eclipseHeavy.map((s,i)=>[s,i]))
export const eclipseLodNear=100,eclipseLodFar=132
export const eclipseDistance=(station,mark)=>Math.abs(((station-mark+1200)%2400+2400)%2400-1200)
export function eclipseLodWeight(station,mark){
  const t=Math.max(0,Math.min(1,(eclipseDistance(station,mark)-eclipseLodNear)/(eclipseLodFar-eclipseLodNear)))
  return 1-t*t*(3-2*t)
}
export const eclipseRiseNear=46,eclipseRiseFar=166
export function eclipseRiseOffset(station,mark){
  // Identical pose following a replay seek or reverse run; no integration of
  // delta time and no history-dependent triggers. Wrap at the true lap.
  const d=eclipseDistance(station,mark.station)
  const t=Math.max(0,Math.min(1,(d-eclipseRiseNear)/(eclipseRiseFar-eclipseRiseNear)))
  return t*t*(3-2*t)*mark.depth
}

export function* paintEclipseSteps(first,end,width,api,pause){
  const {anchor,v,tri,glow,emerge,landmark}=api
  let grade=0
  const at=s=>{grade=anchor(s)}
  // Both route grade and zero crossfall remain in the deck, but the
  // masonry and architectural verticals stay upright in world coordinates.
  const p=(x,y,z,ink,shade=1)=>v(x/width,y-grade*z,z,ink,shade)
  const lamp=(x,y,z,ink,size)=>glow(x/width,y-grade*z,z,ink,size)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const face=(a,b,c,d,col,shade=1)=>q(p(...a,col,shade),p(...b,col,shade),p(...c,col,shade),p(...d,col,shade))
  const fan=a=>{for(let i=1;i<a.length-1;i++)tri(a[0],a[i],a[i+1])}
  const join=(a,b)=>{for(let i=0;i<a.length;i++){const j=(i+1)%a.length;q(a[i],a[j],b[j],b[i])}}
  // Eight-sided bevels catch different paints from each viewing direction,
  // but use no extra textures, materials, lights or shader programs.
  function prism(x,y,z,w,h,d,bevel,paint,edge=paint){
    const W=w*.5,D=d*.5,B=Math.min(bevel,W*.45,D*.45)
    const ring=[[-W+B,-D],[W-B,-D],[W,-D+B],[W,D-B],[W-B,D],[-W+B,D],[-W,D-B],[-W,-D+B]]
    const row=(Y,top)=>ring.map(([a,b],i)=>p(x+a,Y,z+b,(i&1)?edge:paint,top?1.1:.70))
    const lower=row(y-h*.5,false),upper=row(y+h*.5,true)
    join(lower,upper);fan(lower);fan(upper)
  }
  function block(x,y,z,w,h,d,col,shade=1){
    const X=x-w/2,Y=y-h/2,Z=z-d/2
    const a=p(X,Y,Z,col,.80*shade),b=p(X+w,Y,Z,col,.85*shade),c=p(X+w,Y+h,Z,col,1.10*shade),d0=p(X,Y+h,Z,col,shade)
    const e=p(X,Y,Z+d,col,.76*shade),f=p(X+w,Y,Z+d,col,.91*shade),g=p(X+w,Y+h,Z+d,col,1.10*shade),h0=p(X,Y+h,Z+d,col,.98*shade)
    q(a,b,c,d0);q(f,e,h0,g);q(e,a,d0,h0);q(b,f,g,c);q(d0,c,g,h0);q(a,e,f,b)
  }
  function strip(interval,shape){
    let prev=null
    for(let s=first;;){
      at(s)
      const row=shape(s).map(([x,y,c])=>p(x,y,0,c))
      if(prev)for(let j=0;j<row.length-1;j++)q(prev[j],row[j],row[j+1],prev[j+1])
      if(s===end)break
      prev=row;s=Math.min(end,s+interval)
    }
  }
  function panel(x,y,z,r,c){
    // Full round-rose mosaic. Lead dividers and twelve triangular facets
    // are the actual front surface, never an overlapping transparent plane.
    const ctr=p(x,y,z,c,1.25)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=a+Math.PI/6
      const w=i%3===0?G.gold:i%3===1?G.glass:G.light
      const A=p(x+r*Math.cos(a+.045),y+r*Math.sin(a+.045),z,w,.9)
      const B=p(x+r*Math.cos(b-.045),y+r*Math.sin(b-.045),z,w,1.1)
      tri(ctr,A,B)
      const C=p(x+(r+.12)*Math.cos(a),y+(r+.12)*Math.sin(a),z,G.lead)
      const D=p(x+(r+.12)*Math.cos(b),y+(r+.12)*Math.sin(b),z,G.trim)
      q(A,C,D,B)
    }
  }
  function pointed(x,y,z,r,h,wall,trim){
    // Gothic ogive profile: two arcs meet at the apex. A deep stone rib
    // has real side surfaces and reads as an open vault from either way.
    const curve=t=>[x+r*(2*t-1),y+h*(1-Math.abs(2*t-1)**1.62)]
    let prev
    for(let i=0;i<=12;i++){
      const [X,Y]=curve(i/12),outer=.36+.14*Math.abs(2*i/12-1)
      const ring=[p(X,Y,z-.62,trim),p(X,Y,z+.62,wall),p(X,Y+outer,z+.76,wall,1.18),p(X,Y+outer,z-.76,trim)]
      if(prev)join(prev,ring)
      prev=ring
    }
  }
  function column(x,z,h,art,inside=false){
    // Slender internal piers fit the .9m separation slot along its full
    // footprint, including cap & base; heavy buttresses stay OUTSIDE.
    const w=inside?.60:1.75,d=inside?.55:1.48
    prism(x,.02,z,w,.45,d,.08,art.base,art.trim??art.edge??art.rim)
    prism(x,h*.5,z,w*.67,h,d*.70,.06,art.stone??art.metal,art.base)
    prism(x,h-.16,z,w,.38,d,.06,art.base,art.trim??art.edge??art.rim)
  }
  function gothicGate(){
    const x=-10.95,z=0
    column(-16.6,z,7.8,G);column(-5.3,z,7.8,G,true)
    pointed(x,7.7,z,5.65,4.7,G.stone,G.trim)
    pointed(x,8.28,z,5.65,4.7,G.shade,G.gold)
    // The thin rose floats neither in the carriageway nor from nothing:
    // two jambs join its circular frame between the apices at 13 m.
    for(const k of [-1,1]){
      block(x+k*.69,12.81,z,.20,1.35,.48,G.gold)
      block(-16.60+k*.37,7.0,z,.23,1.5,.75,G.trim)
      panel(x,13.16,z+k*.79,.58,G.lead)
    }
    block(x,13.83,z,1.8,.24,.89,G.stone)
    lamp(x,13.16,0,G.light,2.1)
  }
  function signalGate(){
    // Vaporwave transit arcade: contrasting parallel neon strokes set into
    // angled frame panels. Structural shadows are deep & purple, not black.
    const z=0
    for(const k of [-1,1]){
      column(k*5.3,z,8.1,V,true)
      prism(k*5.3,7.93,z,.74,.43,.83,.09,V.metal,V.rim)
      const from=k*5.30,to=k*3.0
      face([from,8.1,z-.38],[to,10.05,z-.38],[to,10.62,z+.38],[from,8.63,z+.38],V.metal)
      face([from,8.16,z-.42],[to,10.11,z-.42],[to,10.22,z-.42],[from,8.27,z-.42],V.ice)
      face([from,8.40,z+.42],[to,10.35,z+.42],[to,10.46,z+.42],[from,8.51,z+.42],V.pink)
    }
    block(0,10.28,0,6.1,.52,1.02,V.shade)
    block(0,10.40,-.52,5.9,.13,.06,V.rim)
    block(0,10.13,.53,5.9,.10,.06,V.ice)
    // Sun cutout / striped optical disc above the central portal.
    const r=1.48
    for(let i=0;i<8;i++){
      const low=-r+2*r*i/8,high=low+2*r/8*.77
      const a=Math.sqrt(Math.max(0,r*r-low*low)),b=Math.sqrt(Math.max(0,r*r-high*high))
      face([-a,12.04+low,.10],[a,12.04+low,.10],[b,12.04+high,.10],[-b,12.04+high,.10],i<4?V.pink:V.pale)
    }
    block(0,10.64,0,.24,.48,.30,V.metal)
    lamp(0,10.34,0,V.rim,2.4)
  }
  function orbitalPortal(){
    // Open brass/opal astrolabe. Only the crown of the elliptical arch
    // spans the driveable surface; its supports sit in the slot and verge.
    const x=10.95,z=0
    column(5.3,z,7.3,M,true);column(16.6,z,7.3,M)
    let prev
    for(let i=0;i<=20;i++){
      const a=Math.PI*i/20,C=Math.cos(a),S=Math.sin(a)
      const ring=(r,k)=>[p(x+C*r,7.30+S*r,z+k*.46,M.edge,1.2),p(x+C*(r+.18),7.30+S*(r+.18),z+k*.46,M.base)]
      const row=[...ring(5.65,-1),...ring(5.65,1).reverse()]
      if(prev)join(prev,row)
      prev=row
    }
    for(const sign of [-1,1]){
      const a=x+sign*3.8,h=11.2
      prism(a,h,-.33,.30,.68,.45,.06,M.metal,M.violet)
    }
    const crown=[[x,15.2,0],[x,14.2,0],[x,13.2,0],[x+.58,14.2,0]]
    const tipA=p(x,14.2,-.63,M.light),tipB=p(x,14.2,.63,M.violet)
    for(let i=0;i<4;i++){const a=p(...crown[i],M.white),b=p(...crown[(i+1)%4],M.edge);tri(a,b,tipA);tri(b,a,tipB)}
    lamp(x,14.2,0,M.light,3.8)
  }
  // Deck below the three lanes. Split slots grow from zero and join again
  // continuously, with no solid slab hiding their visible true cross-section.
  // This is the distance ribbon only; gameplay owns road shader & collision.
  for(let lane=0;lane<3;lane++){
    const art=[G,V,M][lane]
    strip(4,s=>{
      const g=gap(s),mid=divider(s)
      const l=lane===0?-15:-mid+(lane-1)*2*mid+g,r=lane===2?15:-mid+lane*2*mid-g
      return [[l,-.85,art.shade],[l,-.12,art.trim??art.rim??art.edge],
        [l+.08,-.125,art.base],[r-.08,-.125,art.base],[r,-.12,art.trim??art.rim??art.edge],[r,-.85,art.shade],[l,-.85,art.shade]]
    })
    if(pause?.())yield
  }
  // Broad terraced bedrock and promenade: a physical foundation for the
  // silhouette, rather than architecture floating in a visually empty void.
  for(const k of [-1,1]){
    const art=k<0?G:M
    strip(8,()=>[[k*15.05,-.17,art.trim??art.edge],[k*16.62,-.22,art.base],
      [k*19.0,-.8,art.stone??art.metal],[k*27.4,-2.6,art.shade],
      [k*39,-2.6,art.stone??art.metal],[k*49,-8.8,art.base],[k*59,-19.2,art.shade]])
    if(pause?.())yield
    // Continuous low wayfinding cap (doesn't obscure the view).
    strip(4,()=>[[k*15.45,-.08,art.base],[k*15.45,.42,art.stone??art.metal],
      [k*15.65,.42,art.trim??art.edge],[k*15.65,-.08,art.base]])
  }
  for(const k of [-1,1]){
    const art=k<0?G:M
    strip(4,s=>{
      const g=gap(s),x=k*divider(s),w=Math.min(.27,g*.48),h=g>0?.48*Math.min(1,g/.8):-.84
      return [[x-w,-.84,art.shade],[x-w,h,art.base],[x+w,h,art.trim??art.edge],[x+w,-.84,art.shade]]
    })
  }
  // Three acts give each corridor an identity and its own rhythm: close
  // cloister bays in the first act, then a syncopated signal arcade, then an
  // astral procession. Long breathing spaces frame the original landmarks.
  for(const s of [508,550,604,670,748,840,972,1128,1356,1440,1594,1780]){
    if(s>=first&&s<end&&s>=FULL_START+28&&s<=FULL_END-28){at(s);gothicGate();if(pause?.())yield}
  }
  for(const s of [540,704,856,928,970,1020,1086,1164,1248,1392,1576,1730]){
    if(s>=first&&s<end&&s>=FULL_START+28&&s<=FULL_END-28){at(s);signalGate();if(pause?.())yield}
  }
  for(const s of [580,732,890,1100,1290,1410,1460,1504,1558,1622,1700,1800]){
    if(s>=first&&s<end&&s>=FULL_START+28&&s<=FULL_END-28){at(s);orbitalPortal();if(pause?.())yield}
  }
  for(let s=Math.ceil(first/30)*30;s<end;s+=30){
    at(s)
    for(const k of [-1,1]){
      const art=k<0?G:M,x=k*(17.4+(s%60===0?.8:0))
      prism(x,.36,0,1.25,1.40,1.20,.17,art.base,art.trim??art.edge)
      block(x,1.13,0,.58,.33,.62,art.light)
      lamp(x,1.13,0,art.light,1.45)
      // Visible smaller-scale perimeter detail: recessed ribs below the edge,
      // not a bright straight fence at the end of the rendered world.
      block(k*25.8,-1.7,-8,3.7,1.25,2.1,art.stone??art.metal)
      block(k*25.8,-.98,-8,2.65,.19,2.0,art.trim??art.edge)
      if(s%90===0){
        const c=k<0?G.gold:M.violet
        prism(k*24.8,1.88,1,.65,6.5,.8,.10,art.base,c)
        prism(k*24.8,5.16,1,1.3,.32,1.3,.22,c,art.light)
      }
    }
    if(pause?.())yield
  }
  // The entrance opens through a pair of articulated high spires set in
  // plazas rather than the huge gate piers at the road edge. This preserves
  // the first wide landscape view; the actual monumental vault is reserved
  // for the final act, where its widened piers are on the outside terraces.
  if(60>=first&&60<end){
    at(60)
    for(const k of [-1,1]){
      const x=k*29
      const art=k<0?G:M
      prism(x,-1.8,0,9.0,2.4,8.8,.46,art.base,art.trim??art.edge)
      prism(x,-.45,0,6.7,.45,6.7,.26,art.shade,art.trim??art.edge)
      stampEclipseAsset('spire',{v,tri,glow},{x,y:-.25,scale:.82,width,grade,yaw:k*Math.PI*.12})
    }
    if(pause?.())yield
  }
  if(2220>=first&&2220<end){
    at(2220)
    const scale=2.75,stretch=1.12
    for(const k of [-1,1])prism(k*7.7*scale*stretch,-1.7,0,9.9,3.8,11.9,.45,G.shade,G.trim)
    stampEclipseAsset('gate',{v:(x,...args)=>v(x*stretch,...args),tri,glow:(x,...args)=>glow(x*stretch,...args)},
      {y:-1.9,scale,width,grade})
    if(pause?.())yield
  }
  // Seats grow out of the side terraces; a wider stepped pedestal under the
  // Blender meshes also hides terrain gradients at each artist-authored plinth.
  for(const [s,x,id,factor] of eclipseMarks){
    if(s<first||s>=end)continue
    at(s)
    const [w,,d]=eclipseAssetBounds[id]
    const art=x<0?G:M
    const f=landmarkScale(x,id,factor)
    const W=w*f,D=d*f
    // A broad two-stage platform sinks into the side of the escarpment.
    prism(x,-2.20,0,W+4.4,2.5,D+3.1,.42,art.shade,art.base)
    prism(x,-.95,0,W+2.25,1.4,D+1.6,.24,art.base,art.trim??art.edge)
    const stamp=(lod='close',lights=true)=>stampEclipseAsset(id,{v,tri,glow:lights?glow:null},{x,y:-.25,z:0,scale:f,width,grade,yaw:x<0?-Math.PI*.14:Math.PI*.14,lod})
    const slot=emergenceSlots.get(s)??0
    const heavy=heavySlots.get(s)
    if(landmark&&heavy!==undefined)landmark(slot,heavy,s,stamp)
    else if(slot&&emerge)emerge(slot,stamp)
    else stamp()
    if(pause?.())yield
  }
}
