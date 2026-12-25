// Three physically separated streets cut through a coherent, terraced valley.
// Canonical station and metre coordinates match the collision surfaces; no
// decorative platform can substitute for the actual road ribbon.
import {stampEclipseAsset,eclipseAssetBounds} from './eclipse-cathedral-assets.js'
import {eclipseBranchBounds} from './eclipse-cathedral.js'
import {stampEclipseGothic,eclipseGothicBounds} from './eclipse-cathedral-gothic.js'
import {paintNeonSteps} from './eclipse-cathedral-neon.js'
import {paintAstralSteps} from './eclipse-cathedral-astral.js'

export const eclipseStyle=Object.freeze({
  theme:'eclipse',standaloneShoulders:true,
  accent:0xf8c1f7,shelf:[0x635276,0x35314e],cliff:[0x453951,0x271c36,0x101226],
  bridge:[0xb2a3c6,0x41394f,0xf6a7ef],bank:0
})

const G={base:0x34304c,shade:0x201c33,stone:0x6d5f86,trim:0xc2b0d7,glass:0x8841b6,light:0xff9cde,lead:0x433054,gold:0xe9b58e}
const V={base:0x291e53,shade:0x19152d,metal:0x5c4c97,rim:0xf572d7,ice:0x73fff0,pink:0xff629a,pale:0xffe6bf}
const M={base:0x262956,shade:0x151b38,metal:0x465b91,edge:0x90d3ed,light:0x9efeef,violet:0xc697ff,white:0xe2f3ff}
// Assets are individual landmark compositions, not a row of identical props.
// Keep the full road shoulders clear with radial space for their foundations.
export const eclipseMarks=Object.freeze([
  [232,39,'pyramid',1.22],
  [376,-36,'basilica',1.08], [537,35,'floating',.86],
  [720,-38,'cathedral',1.08], [798,43,'obelisk',1.38],
  [958,36,'pyramid',1.20], [1088,-33,'spire',1.22],
  [1282,-37,'basilica',1.14], [1360,36,'floating',.96],
  [1536,-41,'cathedral',1.15], [1684,39,'pyramid',1.30],
  [1938,37,'floating',1.12],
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
export function eclipseLodBlend(distance){
  const t=Math.max(0,Math.min(1,(distance-eclipseLodNear)/(eclipseLodFar-eclipseLodNear)))
  return 1-t*t*(3-2*t)
}
export const eclipseDistance=(station,mark)=>Math.abs(((station-mark+1200)%2400+2400)%2400-1200)
export function eclipseLodWeight(station,mark){
  return eclipseLodBlend(eclipseDistance(station,mark))
}
export const eclipseRiseNear=46,eclipseRiseFar=166
export function eclipseRiseOffset(station,mark){
  // Identical pose following a replay seek or reverse run; no integration of
  // delta time and no history-dependent triggers. Wrap at the true lap.
  const d=eclipseDistance(station,mark.station)
  const t=Math.max(0,Math.min(1,(d-eclipseRiseNear)/(eclipseRiseFar-eclipseRiseNear)))
  return t*t*(3-2*t)*mark.depth
}


// Always three physical road-width intervals, including a common deck.
// This API is also the branch artists' only source of road edge coordinates.
export function eclipseLayoutProfile(s){
  return [-1,0,1].map(lane=>{
    const row=eclipseBranchBounds(s,lane)
    return {center:(row.min+row.max)*.5,min:row.min,max:row.max,lane}
  })
}
export function eclipseSeparated(s,lane){
  const [a,b,c]=eclipseLayoutProfile(s)
  const l=b.min-a.max,r=c.min-b.max
  return lane===0?l>=18:lane===2?r>=18:Math.min(l,r)>=18
}

const GEO={
  gothic:[0x302a3d,0x483844,0x66505b,0x3e354e,0x261f36],
  neon:[0x302340,0x43304f,0x625078,0x3a315b,0x25203c],
  astral:[0x243147,0x394765,0x545e80,0x313750,0x22273c]
}
const TWO_PI=Math.PI*2
const sin=(s,f,b=0)=>Math.sin(TWO_PI*s/2400*f+b)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const smooth=t=>t*t*(3-2*t)
const tint=(lane)=>lane===-1?GEO.gothic:lane===1?GEO.astral:GEO.neon

// Outer bedrock profile is a *cross section*: narrow planted shoulders,
// residential shelves, cut rock and layered peaks. The irregular ridge has
// continuously changing relief, and wraps at the exact 2.4km route seam.
function outerRows(s,edge,k){
  const p=tint(k),hill=12+9*sin(s,6,k*1.1)+8*sin(s,3,k*1.8)
  const ridge=clamp(23+hill+7*sin(s,11,k*.7),14,55)
  const shoulder=.55*sin(s,13,k*.8)
  // Two narrow erosion seams cut the high slopes. Their elevations and
  // widths vary along the valley, so the cliff reads as layered bedrock,
  // not a featureless polygon or perfectly straight strip.
  const fissure=1.6*sin(s,31,k*.5)+.6*sin(s,49,k+1)
  const ledge=3.0*sin(s,8,k)
  return [
    [.055,-.24,p[1]],[.76,-.38,p[2]],[2.5,-1.12,p[0]],
    [5.4,-1.38+shoulder*.20,p[1]],[9.2,-1.05+shoulder*.35,p[2]],
    [14.2,-.63+shoulder*.56,p[1]],[23,-.76+shoulder,p[0]],
    [30.5,-2.7+1.6*sin(s,9,k),p[3]],
    [37.7+ledge*.45,Math.max(-2,ridge*.18-5),p[4]],
    [40.3+ledge*.45,Math.max(-2,ridge*.24-4)+fissure*.6,p[2]],
    [43.2+ledge*.45,Math.max(-1,ridge*.28-5)+fissure*.4,p[0]],
    [48.3+ledge,ridge*.57-6.1+fissure,p[4]],
    [50.3+ledge,ridge*.65-4.8+fissure,p[2]],
    [62.5+3*sin(s,10,k),ridge+fissure,p[2]],
    [73.8+2*sin(s,7,k),ridge*.65-6+fissure*.5,p[4]],
    [76.5+2*sin(s,7,k),ridge*.58-6,p[3]],[92,-17,p[4]]
  ].map(([x,y,c])=>[edge+k*x,y,c])
}
// A canyon ridge between branches hides the other streets, except where
// the rock falls away into an open bridge view. No slab fills either gap.
// Narrow fork noses open below the deck, never clipping tyres or rail.
function innerRows(s,left,right,which){
  const g=Math.max(0,right-left),room=smooth(clamp(g/23,0,1)),a=which===0?GEO.gothic:GEO.neon,b=which===0?GEO.neon:GEO.astral
  const crest=clamp(13+11*sin(s,5,which*2.7)+9*sin(s,9,which*1.4),-7,29)
  const peak=crest*room
  const top=.49+.038*sin(s,14,which)
  return [
    [0,-.25,a[1]],
    [.07,-.63*room-.20,a[1]],[.14,-1.23*room-.20,a[2]],[.235,-.78*room-.24,a[0]],
    [.325,-2.1*room-.25,a[3]],
    [.365,(peak-7)*.30-.25,a[4]],[.405,(peak-5)*.51-.25,a[2]],
    [top,peak-.55,which===0?a[2]:b[2]],[.59,(peak-4)*.50-.25,b[1]],
    [.64,(peak-7)*.24-.25,b[4]],[.69,-2.5*room-.25,b[3]],[.775,-1.1*room-.25,b[0]],
    [.86,-1.23*room-.20,b[2]],[.93,-.62*room-.20,b[1]],
    [1,-.25,b[1]]
  ].map(([t,y,col])=>[left+g*t,y,col])
}
export function eclipseTerrainRows(s){
  const [a,b,c]=eclipseLayoutProfile(s)
  return [outerRows(s,a.min,-1),innerRows(s,a.max,b.min,0),innerRows(s,b.max,c.min,1),outerRows(s,c.max,1)]
}
export function eclipseHeroX(s,oldX,id,factor){
  const sign=Math.sign(oldX),road=eclipseLayoutProfile(s)[sign<0?0:2]
  const W=eclipseAssetBounds[id][0]*landmarkScale(oldX,id,factor)
  return (sign<0?road.min:road.max)+sign*Math.max(20,W*.58+8)
}
export function eclipseTerrainHeight(s,x){
  for(const rows of eclipseTerrainRows(s)){
    for(let i=1;i<rows.length;i++){
      const [a,y]=rows[i-1],[b,z]=rows[i]
      if(x>=Math.min(a,b)&&x<=Math.max(a,b))return a===b?y:y+(z-y)*(x-a)/(b-a)
    }
  }
  return -.25
}

// Absolute artist-space x can reach well beyond the widest paved deck.
// All architecture is constructed relative to own lane/verge, never scaled
// with gameplay's maximum halfWidth.
export function* paintEclipseSteps(first,end,width,api,pause){
  const {anchor,v,tri,glow,emerge,landmark}=api
  let grade=0
  const at=s=>{grade=anchor(s);return grade}
  const p=(x,y,z,ink,shade=1)=>v(x/width,y-grade*z,z,ink,shade)
  const lamp=(x,y,z,ink,size)=>glow(x/width,y-grade*z,z,ink,size)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const fan=a=>{for(let i=1;i<a.length-1;i++)tri(a[0],a[i],a[i+1])}
  const join=(a,b)=>{for(let i=0;i<a.length;i++){const j=(i+1)%a.length;q(a[i],a[j],b[j],b[i])}}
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
  function groundAt(s,x,z){
    // y is relative to the anchor station, unlike the terrain query at s+z.
    // The local grade makes a correct continuous masonry foot on a descent.
    return eclipseTerrainHeight(s+z,x)+grade*z
  }
  function gradeFoot(s,x,rx,rz){
    let high=-Infinity
    for(const a of [-rx,0,rx])for(const z of [-rz,0,rz])high=Math.max(high,groundAt(s,x+a,z))
    return high+.09
  }
  function slopeFoot(s,x,base,rx,rz){
    // Bevelled, slope-engaging masonry. The bottom of every independent
    // wall follows its surveyed ground point, so a building on a hillside
    // can never appear as a rectangular slab floating above the valley.
    const corners=[[-.78,-1],[.78,-1],[1,-.78],[1,.78],[.78,1],[-.78,1],[-1,.78],[-1,-.78]]
    const lower=corners.map(([a,b],i)=>{
      const X=x+a*rx,Z=b*rz,Y=Math.min(base-.22,groundAt(s,X,Z)-.85)
      return p(X,Y,Z,G.shade,.72+.07*(i%3))
    })
    const upper=corners.map(([a,b],i)=>p(x+a*rx,base-.035,b*rz,i%2?G.stone:G.base,.91))
    join(lower,upper);fan(upper)
    const cap=corners.map(([a,b])=>p(x+a*(rx+.09),base+.025,b*(rz+.09),G.trim,.92))
    join(upper,cap)
  }
  function strip(interval,shape,active=null){
    let prev=null,wasActive=false
    for(let s=first;;){
      at(s)
      const visible=!active||active(s)
      const row=shape(s).map(([x,y,c,shade])=>p(x,y,0,c,shade??1))
      if(prev&&(visible||wasActive))for(let j=0;j<row.length-1;j++)q(prev[j],row[j],row[j+1],prev[j+1])
      if(s===end)break
      prev=row;wasActive=visible;s=Math.min(end,s+interval)
    }
  }
  // Existing low-detail road strip follows the physically separated paved
  // cross sections at every station. No continuous hull spans a canyon.
  for(let lane=0;lane<3;lane++){
    const art=[G,V,M][lane]
    strip(4,s=>{
      const road=eclipseLayoutProfile(s)[lane],{min:l,max:r}=road
      return [[l,-1.16,art.shade],[l,-.15,art.base],[r,-.15,art.base],[r,-1.16,art.shade]]
    })
    if(pause?.())yield
  }
  // Real undulating terrain over the outer hills and in both inner valleys;
  // one shared vertex across every station/cross-section join. Different
  // colours at each face and irregular stone contours break flatness.
  let previous=null,oldSpans=null
  for(let s=first;;){
    at(s)
    const terrain=eclipseTerrainRows(s)
    const rows=terrain.map((row,k)=>row.map(([x,y,c],j)=>{
      const shade=.86+.14*sin(s,43,j*.71+k*.43)+.09*sin(s,71,j*2.3)
      return p(x,y,0,c,shade)
    }))
    const spans=terrain.map(row=>Math.abs(row.at(-1)[0]-row[0][0]))
    if(previous)for(let k=0;k<rows.length;k++){
      if(spans[k]<.001&&oldSpans[k]<.001)continue
      const row=rows[k],prev=previous[k]
      for(let j=1;j<row.length;j++){
        // Alternating triangulation is immutable, including section seams.
        if((s/10+j+k)%2===0){tri(prev[j-1],row[j-1],row[j]);tri(prev[j-1],row[j],prev[j])}
        else {tri(prev[j-1],row[j-1],prev[j]);tri(row[j-1],row[j],prev[j])}
      }
    }
    if(s===end)break
    previous=rows;oldSpans=spans;s=Math.min(end,s+10)
    if(pause?.())yield
  }
  // Embedded basalt buttresses, broken ledges and outcrops interrupt the
  // long cliff silhouette. Bases follow the terrain instead of hovering
  // on a common plane. Single compact indexed batch, no sprites or meshes.
  function spur(s,x,lane,w,d,h,turn){
    at(s)
    const colors=tint(lane),ring=[[-.50,-.20],[-.18,-.50],[.42,-.34],[.50,.15],[.16,.47],[-.43,.34]]
    const ground=ring.map(([a,b],i)=>p(x+w*a,eclipseTerrainHeight(s+b*d,x+w*a)-.65,b*d,colors[i%2?4:0],.72))
    const y=eclipseTerrainHeight(s,x)
    const upper=ring.map(([a,b],i)=>p(x+w*a*.70+(i%2?.13:-.20)*w,
      y+h*(.62+.23*sin(s,37,i+turn)),b*d*.65,colors[i%3===0?2:1],.82+i*.055))
    join(ground,upper)
    const peak=p(x+w*.14,y+h,turn*d*.12,colors[2],.92)
    for(let i=0;i<upper.length;i++)tri(upper[i],upper[(i+1)%upper.length],peak)
  }
  for(const s of [first+24,first+86]){
    const prof=eclipseLayoutProfile(s)
    for(const k of [-1,1]){
      const lane=prof[k<0?0:2],x=(k<0?lane.min:lane.max)+k*(33+3*sin(s,11,k))
      spur(s,x,k,7.1,10.8,5.6+2.6*sin(s,17,k),k)
    }
    for(let i=0;i<2;i++){
      const l=prof[i].max,r=prof[i+1].min,g=r-l
      if(g>35)spur(s,l+g*.50,i===0?-1:1,5.8,8.4,3.8+1.4*sin(s,14,i),i?1:-1)
    }
    if(pause?.())yield
  }
  // Low kerbstones and drains, not a perimeter fence. Interior parapets
  // shrink into the fork noses when their gap vanishes into the shared deck.
  for(let lane=0;lane<3;lane++)for(const sign of [-1,1]){
    const art=[G,V,M][lane]
    strip(6,s=>{
      const prof=eclipseLayoutProfile(s),road=prof[lane],edge=sign<0?road.min:road.max
      const neighbour=prof[lane+sign],room=neighbour?Math.max(0,sign<0?edge-neighbour.max:neighbour.min-edge):2
      const w=Math.min(.40,room*.42),h=.39*smooth(clamp(room/1.1,0,1))
      return [[edge,-.25,art.base],[edge+sign*w*.16,h-.18,art.stone??art.metal],
        [edge+sign*w*.84,h-.18,art.trim??art.rim??art.edge],[edge+sign*w,-.25,art.base]]
    },s=>{
      const prof=eclipseLayoutProfile(s),road=prof[lane],other=prof[lane+sign]
      return !other||(sign<0?road.min-other.max:other.min-road.max)>.01
    })
    if(pause?.())yield
  }
  // Short, articulated civic stonework follows the actual close verges.
  // Leave the valley open between these scale cues; no repeated tall fence.
  for(let s=first+12;s<end;s+=30){
    at(s);const prof=eclipseLayoutProfile(s)
    for(const lane of [0,2]){
      const road=prof[lane],sign=lane===0?-1:1,art=lane===0?G:M
      const x=(sign<0?road.min:road.max)+sign*3.35
      const h=eclipseTerrainHeight(s,x)
      prism(x,h+.62,0,.92,1.8,1.1,.12,art.base,art.trim??art.edge)
      block(x,h+1.65,0,.48,.32,.49,art.light)
      lamp(x,h+1.66,0,art.light,1.2)
      if(s===first+42){
        // A retaining wall buttress merges the carved hill into the road.
        prism(x+sign*2.5,h-.2,0,2.4,1.8,7.8,.24,art.stone??art.metal,art.base)
        block(x+sign*2.5,h+.75,0,2.02,.16,7.1,art.trim??art.edge,.78)
      }
    }
    if(pause?.())yield
  }
  function pointed(x,y,z,r,h,wall,trim){
    let prev
    for(let i=0;i<=14;i++){
      const t=i/14,X=x+r*(2*t-1),Y=y+h*(1-Math.abs(2*t-1)**1.62)
      const outer=.48+.20*Math.abs(2*t-1)
      const ring=[p(X,Y,z-.85,trim),p(X,Y,z+.85,wall),p(X,Y+outer,z+.99,wall,1.15),p(X,Y+outer,z-.99,trim)]
      if(prev)join(prev,ring);prev=ring
    }
  }
  // Open gothic gates set into the actual left street; pillars never in
  // the carriageway, even where the branch moves in/out with the fork.
  for(const s of [472,716,1652,1860])if(s>=first&&s<end&&eclipseSeparated(s,0)){
    at(s)
    const left=eclipseLayoutProfile(s)[0],r=(left.max-left.min)/2+1.65,x=left.center
    for(const sign of [-1,1]){
      const X=x+sign*r
      prism(X,3.8,0,1.8,8.0,2.5,.20,G.base,G.trim)
      prism(X,7.9,0,2.05,.48,2.74,.22,G.stone,G.gold)
    }
    pointed(x,7.9,0,r,6.1,G.stone,G.trim)
    pointed(x,8.57,0,r,6.1,G.shade,G.gold)
    for(let i=0;i<8;i++){
      const A=i*Math.PI/4,B=(i+1)*Math.PI/4
      const root=p(x,15.1,-.97,G.glass,1.15)
      tri(root,p(x+1.05*Math.cos(A),15.1+1.05*Math.sin(A),-.97,i%2?G.light:G.gold),
        p(x+1.05*Math.cos(B),15.1+1.05*Math.sin(B),-.97,i%2?G.light:G.gold))
    }
    block(x,14.18,0,.26,.56,1.28,G.trim);lamp(x,15.1,0,G.light,2.4)
    if(pause?.())yield
  }
  // Individual masonry streets and their hill-foot foundations. Face each
  // narrow façade toward the Gothic road, with an authored mix of scales,
  // lane offsets, empty courtyards, and distinct architectural uses.
  const town=[
    [28,'burgh',.91],[160,'guild',1.0],[306,'stair',1.05],[438,'cloister',1.11],
    [542,'burgh',1.07],[626,'guild',.88],[816,'canal',1.0],[910,'stair',.95],
    [1004,'burgh',1.08],[1156,'cloister',1.06],[1218,'guild',.96],[1420,'burgh',1.12],
    [1490,'stair',.92],[1626,'canal',1.1],[1740,'guild',1.15],[1830,'burgh',1.02],
    [1990,'cloister',1.11],[2102,'guild',.98],[2242,'stair',1.02],[2330,'burgh',.95]
  ]
  for(const [s,id,factor] of town)if(s>=first&&s<end){
    at(s)
    const left=eclipseLayoutProfile(s)[0],yaw=-Math.PI*(.38+.10*sin(s,7,.2))
    const [W0,,D0]=eclipseGothicBounds[id],W=W0*factor,D=D0*factor
    const halfX=(Math.abs(W*Math.cos(yaw))+Math.abs(D*Math.sin(yaw)))*.5
    const halfZ=(Math.abs(W*Math.sin(yaw))+Math.abs(D*Math.cos(yaw)))*.5
    const x=left.min-halfX-7.5
    const base=gradeFoot(s,x,halfX+.35,halfZ+.35)
    slopeFoot(s,x,base,halfX+.40,halfZ+.45)
    const close=s===28||s===542||s===1420||s===1740||s===2330
    stampEclipseGothic(id,{v,tri,glow:close?glow:null},{x,y:base,scale:factor,width,grade,yaw,lod:close?'close':'far'})
    if(pause?.())yield
  }
  // Inner hill-side quarter: actual domestic alleys and arcade modules,
  // not the old empty median. The far LOD keeps these massing modules
  // lightweight; foreground façades on the opposite verge retain detail.
  for(const [s,id,factor] of [[610,'stair',.72],[686,'cloister',.58],
    [1730,'guild',.74],[1820,'cloister',.70]])if(s>=first&&s<end){
    const [left,centre]=eclipseLayoutProfile(s),gap=centre.min-left.max
    if(gap<36)continue
    at(s)
    const [W0,,D0]=eclipseGothicBounds[id],yaw=Math.PI*.43,W=W0*factor,D=D0*factor
    const radius=(W*Math.abs(Math.cos(yaw))+D*Math.abs(Math.sin(yaw)))*.5
    const depth=(W*Math.abs(Math.sin(yaw))+D*Math.abs(Math.cos(yaw)))*.5
    const x=left.max+radius+4.6
    // Conservative physical clearance throughout the complete footprint.
    let clear=true
    for(let t=s-depth-2;t<=s+depth+2;t+=2){
      const [a,b]=eclipseLayoutProfile(t)
      if(x-radius<a.max+3.8||x+radius>b.min-4.4){clear=false;break}
    }
    if(!clear)continue
    const base=gradeFoot(s,x,radius+.27,depth+.34)
    slopeFoot(s,x,base,radius+.32,depth+.42)
    stampEclipseGothic(id,{v,tri},{x,y:base,scale:factor,width,grade,yaw,lod:'far'})
    if(pause?.())yield
  }
  // Landmark silhouettes still rise from just above their own individual
  // plinths. The x positions now track the left/right separated road edge,
  // not the old neighbouring stripe. Distinct branch creators can place
  // additional art without borrowing these packed animated slots.
  for(const [s,oldX,id,factor] of eclipseMarks){
    if(s<first||s>=end)continue
    at(s);const sign=Math.sign(oldX)
    const [w,,d]=eclipseAssetBounds[id],art=sign<0?G:M
    const f=landmarkScale(oldX,id,factor)
    const W=w*f,D=d*f
    const x=eclipseHeroX(s,oldX,id,factor)
    prism(x,-3.15,0,W+4.4,5.8,D+3.1,.48,art.shade,art.base)
    prism(x,-.95,0,W+2.25,1.4,D+1.6,.24,art.base,art.trim??art.edge)
    const stamp=(lod='close',lights=true)=>stampEclipseAsset(id,{v,tri,glow:lights?glow:null},{x,y:-.25,z:0,scale:f,width,grade,yaw:sign*Math.PI*.14,lod})
    const slot=emergenceSlots.get(s)??0,heavy=heavySlots.get(s)
    if(landmark&&heavy!==undefined)landmark(slot,heavy,s,stamp)
    else if(slot&&emerge)emerge(slot,stamp)
    else stamp()
    if(pause?.())yield
  }
  // Branch designers share the same exact geometric terrain/road queries,
  // but no common file ownership or visual asset state.
  const artists={anchor:at,p,tri,quad:q,glow:lamp,prism,block,
    profile:eclipseLayoutProfile,isSeparated:eclipseSeparated,terrain:eclipseTerrainHeight}
  yield* paintNeonSteps(first,end,artists,pause)
  yield* paintAstralSteps(first,end,artists,pause)
}
