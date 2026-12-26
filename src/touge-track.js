import {mountainRoutes,mountainRoute,tougeVersion,tougeLength} from './mountain-contract.js'
export {tougeVersion,tougeLength,sharedPassCount,isLocalPass} from './mountain-contract.js'

import saltglass from './course-design/saltglass.js'
import kestrel from './course-design/kestrel.js'
import vesper from './course-design/vesper.js'
import sunline from './course-design/sunline.js'
import lanternRest from './course-design/lantern-rest.js'
import {blackSunDesign} from './course-design/black-sun.js'
import orbitalDescent from './course-design/orbital-descent.js'
import basslineHighway from './course-design/bassline-highway.js'
import eclipseCathedral,{eclipseIndex,eclipseHalfWidth,eclipseCorridorGap,eclipseCorridorBounds,eclipseCorridors,eclipseBranchHalfWidth,eclipseBranchBounds} from './course-design/eclipse-cathedral.js'

// Midnight Touge. s is horizontal arc length, x is positive to the right.
// Uphill follows the same centreline in reverse. Each 2.4 km extension is
// a translated copy with the same tangent and grade at both endpoints.
export const tougeHalfWidth=6.4
const L=tougeLength, step=.5, samples=L/step
const phase=s=>s-L*Math.floor(s/L)
const radians=2*Math.PI/L
const original=[
  [0,0],[68,0],[180,.88],[270,1.42],[396,-1.41],[462,-1.41],[584,1.36],
  [714,.44],[778,.44],[866,-.72],[1010,.54],[1124,1.39],[1256,-1.4],[1314,-1.4],
  [1422,-.44],[1518,.22],[1604,.22],[1718,-1.41],[1848,1.43],[1928,1.43],
  [2052,-1.38],[2176,-.55],[2264,.45],[2362,0],[L,0]
]
// Bearing targets at the same landmarks keep portals and bridge joints aligned.
const bearings={
  canyon:original.map(k=>k[1]),
  ridge1:[0,0,-.42,-.95,.36,.36,1.22,.15,.15,-1.13,-.87,.45,1.25,1.25,.25,-.78,-.78,.44,-.68,-.68,.78,1.16,.22,0,0],
  ridge2:[0,0,.74,-.35,.86,.86,-1.16,.84,.84,-.36,1.05,-.65,.84,.84,-.57,.82,.82,-1.14,.91,.91,-1.08,.38,-.57,0,0],
  ridge3:[0,0,-.64,-1.18,-.34,-.34,.83,1.19,1.19,.74,-.26,-.95,-1.2,-1.2,-.55,.18,.18,1.13,.53,.53,-.42,-1.07,-.78,0,0],
  ridge4:[0,0,-.91,-1.31,1.35,1.35,-1.16,-.74,-.74,.35,1.01,1.29,-1.24,-1.24,-.14,.73,.73,1.27,-1.29,-1.29,1.34,.78,-.24,0,0],
  ridge5:[0,0,.27,.68,.26,.26,-.52,-.96,-.96,.21,.97,.56,-.56,-.56,-1.13,-.73,-.73,.12,.87,.87,1.28,-.38,-.85,0,0],
  ridge6:[0,0,1.06,.36,-1.25,-1.25,.73,-.83,-.83,.56,-.42,-1.16,1.18,1.18,.38,-.22,-.22,-.97,.65,.65,-.84,.98,.48,0,0],
  ridge7:[0,0,-.31,-.64,-1.13,-1.13,.48,.12,.12,-.79,.65,1.23,.54,.54,-.54,-1.14,-1.14,.93,-1.26,-1.26,1.17,-.87,.47,0,0],
}
const designs={ridge8:saltglass,ridge9:kestrel,ridge10:vesper,ridge11:sunline,ridge12:lanternRest,ridge13:blackSunDesign,ridge14:orbitalDescent,ridge15:eclipseCathedral,ridge16:basslineHighway}
const samplers=[]
// Track whose geometry is selected for unbound scenery and legacy previews.
export let passIndex=0
let selectedSampler
export function selectPass(index){
  if(!mountainRoute(index))index=0
  if(index===passIndex&&selectedSampler)return
  passIndex=index
  selectedSampler=mountainSampler(index)
}
const sectors=[
  [0,'Moon Gate'],[180,'Cedar Steps'],[600,'Firefly Bridge'],[780,'Wind Chimes'],
  [976,'Lantern Hollow'],[1120,'Serpent Pass'],[1424,'Blue Hour'],[1632,'Twin Needles'],
  [2080,'Valley Lights'],[2310,'Lower Shrine']
].map(([start,name])=>Object.freeze({start,name}))
const designSectors=Object.fromEntries(Object.entries(designs).map(([id,{sections}])=>
  [id,sections.map(([start,name])=>Object.freeze({start,name}))]))
const legacyRanges=Object.freeze({
  tunnels:[[976,1096],[1488,1624]],
  bridges:[[600,776],[2112,2224]],
  lookouts:[[0,176],[1272,1400],[2224,L]]
})
const freezePairs=rows=>Object.freeze(rows.map(row=>Object.freeze(row.slice())))
const ranges=Object.freeze(mountainRoutes.map(route=>{
  const authored=designs[route.id]
  if(authored&&authored.revision!==route.layout)throw Error('Stale route design revision: '+route.id)
  const {tunnels,bridges,lookouts}=authored??legacyRanges
  return Object.freeze({tunnels:freezePairs(tunnels),bridges:freezePairs(bridges),lookouts:freezePairs(lookouts)})
}))
export const tougeRanges=(index=passIndex)=>ranges[index]
function inRange(s,rows){
  const d=phase(s)
  for(const [from,to] of rows)if(d>=from&&d<to)return true
  return false
}
export const isTunnel=s=>inRange(s,ranges[passIndex].tunnels)
export const isBridge=s=>inRange(s,ranges[passIndex].bridges)
export const isLookout=s=>inRange(s,ranges[passIndex].lookouts)
const routeKnots=Object.freeze(mountainRoutes.map(({id})=>freezePairs(
  designs[id]?.headings??original.map(([station],i)=>[station,bearings[id][i]]))))
// Legacy thumbnail controls keep their existing angle list; redesigned
// thumbnails can use the authored station and heading values directly.
export const passes=Object.freeze(mountainRoutes.map(({index,name})=>
  Object.freeze([name,Object.freeze(routeKnots[index].map(([,heading])=>heading))])))
export const tougeKnots=index=>routeKnots[index]
function readSection(course,s){
  const d=phase(s)
  let i=course.length-1
  while(i && d<course[i].start)i--
  return course[i]
}
export const tougeSection=s=>selectedSampler.section(s)

function segment(knots,d){
  let a=0,b=knots.length-1
  while(b-a>1){
    const c=(a+b)>>1
    if(knots[c][0]<=d)a=c
    else b=c
  }
  return a
}
// Consecutive samples down a rolling ribbon normally share a bearing span.
// Cache its immutable endpoints, not its result: station arithmetic and
// interpolation still happen at full precision. A seek or wrap does one lookup.
// The banked line also uses C2 plan turns, so an off-centre contact has a
// continuous longitudinal second derivative as its path changes arc radius.
const ease5=t=>t*t*t*(10+t*(-15+6*t))
const rate5=t=>30*t*t*(1-t)*(1-t)
const accel5=t=>60*t*(1-t)*(1-2*t)
const zeroBank=()=>0
function makeHeading(knots,banked){
  let start=0,end=0,base=0,turn=0,length=0
  return s=>{
    const d=phase(s)
    if(!(start<=d&&d<end)){
      const i=segment(knots,d),a=knots[i],b=knots[i+1]
      start=a[0];end=b[0];base=a[1];turn=b[1]-base;length=end-start
    }
    const t=(d-start)/length
    return banked?base+turn*ease5(t):base+turn*t*t*(3-2*t)
  }
}
export const tougeHeading=s=>selectedSampler.heading(s)
export const tougeCurvature=s=>selectedSampler.curvature(s)

// Raised bridge joints and old mountain pavement. Each rounded crest
// meets the original profile with zero height, slope AND curvature.
const swells=[[52,17,.47],[685,19,.47],[851,17,.51],[1587,18,.53],[2310,21,.58]]
function crestAt(d,rows){
  for(let i=0;i<rows.length;i++){
    const row=rows[i]
    if(Math.abs(d-row[0])<row[1])return row
  }
}
const crestHeight=(h,b)=>h*b*b*b
const crestGrade=(h,x,b,w)=>-6*h*x*b*b/w
const crestCurve=(h,x,b,w)=>-6*h*b*(1-5*x*x)/(w*w)
function swell(station,order,rows=swells){
  const d=phase(station),row=crestAt(d,rows)
  if(!row)return 0
  const w=row[1],h=row[2],x=(d-row[0])/w,b=1-x*x
  return !order?crestHeight(h,b):order===1?crestGrade(h,x,b,w):crestCurve(h,x,b,w)
}

function legacyHeight(s) {
  const q=phase(s)*radians
  return -.058*s+3.1*Math.sin(3*q)+1.4*Math.sin(6*q)-.46*Math.sin(13*q)+swell(s,0)
}
function legacyGrade(s) {
  const q=phase(s)*radians
  return -.058+radians*(9.3*Math.cos(3*q)+8.4*Math.cos(6*q)-5.98*Math.cos(13*q))+swell(s,1)
}
function legacyVertical(s) {
  const q=phase(s)*radians
  return radians*radians*(-27.9*Math.sin(3*q)-50.4*Math.sin(6*q)+77.74*Math.sin(13*q))+swell(s,2)
}

function authoredVertical({drop,harmonics,crests}){
  const base=-drop/L
  // The authored coefficients are immutable per route. Keep the same
  // multiplication order, but don't rebuild them at each physics sample.
  const bands=harmonics.map(([cycles,amplitude])=>{
    const omega=cycles*radians
    return {cycles,amplitude,slope:amplitude*omega,curve:-amplitude*omega*omega}
  })
  const sample=(s,order)=>{
    const q=phase(s)*radians
    let value=!order?base*s:order===1?base:0
    for(let i=0;i<bands.length;i++){
      const {cycles,amplitude,slope,curve}=bands[i],angle=cycles*q
      value+=!order?amplitude*Math.sin(angle):order===1?slope*Math.cos(angle):curve*Math.sin(angle)
    }
    return value+swell(s,order,crests)
  }
  // A banked deck contact consumes all three derivatives at the exact same
  // station. Share the phase, sine and crest search, not interpolated values.
  // Keep the addition order of each scalar sampler (including its final +0).
  const deck=(s,d,out)=>{
    const q=d*radians
    let y=base*s,grade=base,vertical=0
    for(let i=0;i<bands.length;i++){
      const {cycles,amplitude,slope,curve}=bands[i],angle=cycles*q,si=Math.sin(angle)
      y+=amplitude*si
      grade+=slope*Math.cos(angle)
      vertical+=curve*si
    }
    const row=crestAt(d,crests)
    let cy=0,cg=0,cv=0
    if(row){
      const w=row[1],h=row[2],x=(d-row[0])/w,b=1-x*x
      cy=crestHeight(h,b);cg=crestGrade(h,x,b,w);cv=crestCurve(h,x,b,w)
    }
    out.y=y+cy;out.grade=grade+cg;out.vertical=vertical+cv
  }
  return {height:s=>sample(s,0),grade:s=>sample(s,1),vertical:s=>sample(s,2),deck}
}
const legacyVerticalFns=Object.freeze({height:legacyHeight,grade:legacyGrade,vertical:legacyVertical})
export const tougeHeight=s=>selectedSampler.height(s)
export const tougeGrade=s=>selectedSampler.grade(s)
export const tougeVertical=s=>selectedSampler.vertical(s)

// Fix geometry to one route in a sampler instead of reading the active
// display index at each yield. Warming City pass A may interleave with pass
// B's parked/peer samples and still produce one consistent lookup.
function makeSampler(index){
  const route=mountainRoutes[index],knots=routeKnots[index],design=designs[route.id]
  const profile=design?authoredVertical(design.vertical):legacyVerticalFns
  const sections=designSectors[route.id]??sectors
  const bankKnots=design?.bank,banked=!!bankKnots
  const heading=makeHeading(knots,banked)
  let bankStart=0,bankEnd=0,bankBase=0,bankTurn=0
  function bankSpan(d){
    if(bankStart<=d&&d<bankEnd)return
    const i=segment(bankKnots,d),a=bankKnots[i],b=bankKnots[i+1]
    bankStart=a[0];bankEnd=b[0];bankBase=a[1];bankTurn=b[1]-a[1]
  }
  const bank=banked?s=>{
    const d=phase(s)
    bankSpan(d)
    return bankBase+bankTurn*ease5((d-bankStart)/(bankEnd-bankStart))
  }:zeroBank
  // The contact patch and next tick's curvature usually occupy the same
  // authored turn. Keep a physics cursor separate from the renderer, whose
  // look-ahead ribbon seeks hundreds of metres away on each frame.
  let turnStart=0,turnEnd=0,turnLength=0,turnDelta=0
  function turnSpan(d){
    if(turnStart<=d&&d<turnEnd)return
    const i=segment(knots,d),a=knots[i],b=knots[i+1]
    turnStart=a[0];turnEnd=b[0];turnLength=turnEnd-turnStart;turnDelta=b[1]-a[1]
  }
  function curvature(s){
    const d=phase(s)
    turnSpan(d)
    const t=(d-turnStart)/turnLength
    if(banked)return turnDelta*rate5(t)/turnLength
    return turnDelta*6*t*(1-t)/turnLength
  }
  const deckProfile=banked?{}:null
  function surface(s,x,out,direction=1){
    const d=phase(s)
    if(banked)profile.deck(s,d,deckProfile)
    const baseGrade=banked?deckProfile.grade:profile.grade(s)
    let angle=0,cross=0,rate=0,accel=0,scale=1,scaleRate=0
    if(banked){
      bankSpan(d)
      const n=bankEnd-bankStart,t=(d-bankStart)/n
      angle=bankBase+bankTurn*ease5(t)
      cross=Math.tan(angle)
      const a=bankTurn*rate5(t)/n,sec2=1+cross*cross
      rate=sec2*a
      accel=sec2*(bankTurn*accel5(t)/(n*n)+2*cross*a*a)
      turnSpan(d)
      const m=turnLength,u=(d-turnStart)/m,turn=turnDelta
      // ds describes the centreline. A point on a fixed lateral offset
      // travels (1-k*x)*ds along its own horizontal contact path.
      scale=1-x*turn*rate5(u)/m
      scaleRate=-x*turn*accel5(u)/(m*m)
    }
    const dy=baseGrade+x*rate,ddy=(banked?deckProfile.vertical:profile.vertical(s))+x*accel
    const grade=direction*dy/scale,side=direction*cross
    const normal=1/Math.hypot(side,1,grade)
    out.y=(banked?deckProfile.y:profile.height(s))+x*cross
    out.bank=direction*angle
    out.crossSlope=side
    out.grade=grade
    out.vertical=(ddy*scale-dy*scaleRate)/(scale*scale*scale)
    out.twist=rate/scale
    // Local contact normal: positive x to the driver's right and z ahead.
    out.nx=-side*normal;out.ny=normal;out.nz=-grade*normal
    return out
  }
  let table,warming
  function* integrate(sliced){
    const x=new Float64Array(samples+1),z=new Float64Array(samples+1)
    // Integration visits midpoints strictly in order inside the first lap.
    // Walk the authored spans once instead of looking up each bearing as
    // an arbitrary world station. Preserve per-step addition and yield order.
    let i=1
    for(let j=0;j<knots.length-1;j++){
      const [start,a]=knots[j],[end,b]=knots[j+1]
      const length=end-start,turn=b-a
      // Last midpoint strictly before the next knot. Clamp to the last row
      // in case a future final knot isn't aligned to a whole sampling step.
      const last=Math.min(samples,Math.ceil(end/step+.5)-1)
      if(turn===0){
        const dx=step*Math.sin(a),dz=step*Math.cos(a)
        for(;i<=last;i++){
          x[i]=x[i-1]+dx;z[i]=z[i-1]-dz
          if(sliced&&!(i%192))yield
        }
      }else for(;i<=last;i++){
        const t=((i-.5)*step-start)/length
        const angle=banked?a+turn*ease5(t):a+turn*t*t*(3-2*t)
        x[i]=x[i-1]+step*Math.sin(angle);z[i]=z[i-1]-step*Math.cos(angle)
        if(sliced&&!(i%192))yield
      }
    }
    table={x,z}
  }
  function* prepare(sliced=true){
    if(table)return
    if(!sliced&&!warming){integrate(false).next();return}
    // A second viewport or synchronous sample can take over the same
    // unfinished centreline without allocating/replaying the first rows.
    const job=warming??={steps:integrate(true),views:0}
    job.views++
    try{
      while(!table&&!job.steps.next().done){if(sliced)yield}
    }finally{
      if(--job.views===0){job.steps.return();warming=null}
    }
  }
  function point(s,x,out){
    if(!table)prepare(false).next()
    const {x:xMap,z:zMap}=table
    const lap=Math.floor(s/L),f=(s-lap*L)/step
    const i=Math.min(samples-1,Math.max(0,Math.floor(f))),t=f-i
    out.x=lap*xMap[samples]+xMap[i]+(xMap[i+1]-xMap[i])*t
    out.y=profile.height(s)
    out.z=lap*zMap[samples]+zMap[i]+(zMap[i+1]-zMap[i])*t
    // Sampling the centreline needs neither a bearing search nor a rotation.
    if(x!==0){
      const theta=heading(s)
      out.x+=x*Math.cos(theta)
      out.z+=x*Math.sin(theta)
      if(banked)out.y+=x*Math.tan(bank(s))
    }
    return out
  }
  return Object.freeze({heading,curvature,prepare,point,banked,bank,surface,height:profile.height,grade:profile.grade,
    vertical:profile.vertical,section:s=>readSection(sections,s)})
}
export function mountainSampler(index){
  // Consumers inside the solver supply a validated City or standalone route.
  return samplers[index]??=makeSampler(index)
}

selectPass(0)

// Standalone rendering keeps the existing selected-course facade.
export const prepareRouteTable=(sliced=true)=>selectedSampler.prepare(sliced)
export const routePoint=(s,x,out)=>selectedSampler.point(s,x,out)

function defineCourse(direction,index){
  const station=s=>direction===1?s:L-s
  const sampler=()=>index===undefined?selectedSampler:mountainSampler(index)
  const indexNow=()=>index??passIndex
  const halfWidth=()=>designs[mountainRoutes[indexNow()].id]?.halfWidth??tougeHalfWidth
  return Object.freeze({
    id:'touge',version:tougeVersion,length:L,direction,station,
    get halfWidth(){return halfWidth()},
    get index(){return indexNow()},
    get divided(){return indexNow()===eclipseIndex},
    corridors:s=>indexNow()===eclipseIndex?eclipseCorridors(station(s)):[[-halfWidth(),halfWidth()]],
    corridorBounds:(s,x,out={})=>{
      if(indexNow()===eclipseIndex){
        eclipseCorridorBounds(station(s),x,out)
        out.minSlope*=direction;out.maxSlope*=direction
        return out
      }
      out.min=-halfWidth();out.max=halfWidth();out.lane=0
      out.minSlope=out.maxSlope=0
      return out
    },
    get layout(){return mountainRoutes[indexNow()].layout},
    get banked(){return sampler().banked},
    bank:s=>direction*sampler().bank(station(s)),
    surface:(s,x,out)=>sampler().surface(station(s),direction*x,out,direction),
    heading:s=>sampler().heading(station(s))+(direction===1?0:Math.PI),
    curvature:s=>direction*sampler().curvature(station(s)),
    height:s=>sampler().height(station(s)),
    grade:s=>direction*sampler().grade(station(s)),
    vertical:s=>sampler().vertical(station(s)),
    section:s=>sampler().section(station(s)-(direction<0?1e-6:0)),
    tunnel:s=>inRange(station(s),ranges[indexNow()].tunnels),
    bridge:s=>inRange(station(s),ranges[indexNow()].bridges),
    lookout:s=>inRange(station(s),ranges[indexNow()].lookouts),
    point:(s,x,out)=>sampler().point(s,x,out)
  })
}
export const downhill=defineCourse(1),uphill=defineCourse(-1)
const courses=mountainRoutes.map(({index})=>[defineCourse(1,index),defineCourse(-1,index)])
export const tougeCourse=(direction,index=passIndex)=>courses[index]?.[direction===-1?1:0]

export function mountainRibbon(template,n,rows,split=false,divided=false) {
  const stripCols=n
  let indices,stripOffsets,stripHeights,stripUV,rowIndexCount=(n-1)*6
  if(divided){
    if(!split||n%2||rows*n*3>65535)throw Error('Invalid divided ribbon template')
    const columns=n*3
    stripUV=new Float32Array(columns)
    stripOffsets=new Float32Array(columns);stripHeights=new Float32Array(columns)
    const railSource=template[(n/2-1)*5+3]*-1
    for(let i=0;i<columns;i++){
      const lane=Math.floor(i/n)-1,j=i%n,c=j*5,x=template[c+3],h=template[c+4]
      stripOffsets[i]=Math.sign(x)*(Math.abs(x)-railSource)
      stripHeights[i]=h
      stripUV[i]=lane*(2*eclipseBranchHalfWidth)+Math.sign(x)*eclipseBranchHalfWidth+stripOffsets[i]
    }
    rowIndexCount=3*(n-1)*6
    indices=new Uint16Array((rows-1)*rowIndexCount)
    for(let row=0,at=0;row<rows-1;row++)for(let lane=0;lane<3;lane++)for(let c=0;c<n-1;c++){
      const k=row*columns+lane*n+c
      indices[at++]=k;indices[at++]=k+1;indices[at++]=k+columns
      indices[at++]=k+columns;indices[at++]=k+1;indices[at++]=k+columns+1
    }
    n=columns
  }
  const vertices=split?new Float32Array(n*rows*3):template.slice()
  const uv=split?new Float32Array(n*rows*2):vertices
  const stride=split?3:5,sectionStride=split?2:5,sectionOffset=split?0:3
  const origin={x:0,y:0,z:0},pos={x:0,y:0,z:0}
  let course=downhill,station=0,theta=0,c=1,b=0,lastIndex=-1,lastRear
  let ready=0,width=1,banked=false,outer=0
  for(let v=0,i=sectionOffset;v<n*rows;v++,i+=sectionStride){
    if(divided){
      const col=v%n
      uv[i]=stripUV[col];uv[i+1]=stripHeights[col]
    }else{
      const j=v*5+3,x=template[j]
      uv[i]=x-Math.sign(x)*(8.4-tougeHalfWidth)
      uv[i+1]=template[j+1]
    }
    outer=Math.max(outer,Math.abs(uv[i]))
  }
  if(divided)outer=(eclipseHalfWidth+.56)*tougeHalfWidth/eclipseHalfWidth
  function local(d,x){
    course.point(course.station(station+d),course.direction*x,pos)
    const dx=pos.x-origin.x,dz=pos.z-origin.z
    pos.x=dx*c+dz*b
    pos.y-=origin.y
    pos.z=dz*c-dx*b
  }
  function select(s,route,rear=false){
    // The rack, preview, pause and camera can redraw at the same station.
    // The shared course facade can change index without changing identity.
    if(course===route&&station===s&&lastIndex===route.index&&lastRear===rear)return false
    lastIndex=route.index
    lastRear=rear
    course=route
    station=s
    width=course.halfWidth/tougeHalfWidth;banked=course.banked;ready=0
    theta=course.heading(s)
    c=Math.cos(theta)
    b=Math.sin(theta)
    course.point(course.station(s),0,origin)
    return true
  }
  const branch={}
  function write(limit){
    const s=station
    const start=ready
    if(start>=limit)return -1
    for(let row=start;row<limit;row++){
      const d=(row-16)*(lastRear?-2:2)
      local(d,0)
      const yaw=course.heading(s+d)-theta,co=Math.cos(yaw),sn=Math.sin(yaw)
      const cross=banked?Math.tan(course.bank(s+d)):0
      if(divided){
        const physical=course.station(s+d)
        const gap=eclipseCorridorGap(physical),internal=Math.min(1,gap/.9)
        for(let lane=-1;lane<=1;lane++){
          eclipseBranchBounds(physical,lane,branch)
          for(let offset=0;offset<stripCols;offset++){
            const col=(lane+1)*stripCols+offset,right=offset>=stripCols/2
            const border=right?branch.max:branch.min
            const shape=lane===-1&&!right||lane===1&&right?1:internal
            const x=border+stripOffsets[col]*shape,i=stride*(row*n+col)
            vertices[i]=pos.x+co*x
            vertices[i+1]=pos.y+stripHeights[col]*shape
            vertices[i+2]=pos.z+sn*x
          }
        }
        continue
      }
      for(let i=stride*row*n,j=sectionStride*row*n+sectionOffset,end=stride*(row+1)*n;i<end;i+=stride,j+=sectionStride){
        // Keep texture coordinates canonical; scale only physical positions.
        const x=uv[j]*width
        vertices[i]=pos.x+co*x
        const deck=pos.y+uv[j+1]
        vertices[i+1]=banked?deck+x*cross:deck
        vertices[i+2]=pos.z+sn*x
      }
    }
    ready=limit
    return start
  }
  function update(s,route,rear=false){
    const changed=select(s,route,rear)
    return write(rows)>=0||changed
  }
  // The fragment shader discards the folded ribbon outside its radial range.
  // Walk BACK from the last band, not forward from the player: a later
  // hairpin can come back into view. The piecewise-linear centreline travels
  // at most one horizontal metre per station metre; every vertex is at most
  // the rail's half-width beyond that. Thus all triangles in sixteen 2 m
  // bands fit inside the midpoint's horizontal disk (height is immaterial).
  function visibleRows(eye,range){
    // Outside normal play, extremely large lap translations can exhaust the
    // Float64 error margin. Keep the original full ribbon in that case.
    if(Math.abs(station)>1e10||!Number.isFinite(range)||range<=0)return rows
    for(let end=rows-1;end>0;){
      const start=Math.max(0,end-16)
      const d=(start+end-32)*(lastRear?-1:1)
      local(d,0)
      const dx=pos.x-eye.x,dz=pos.z-eye.z
      const radius=range+(end-start)+outer*width+.25
      if(!(dx*dx+dz*dz>radius*radius))return end+1
      end=start
    }
    return Math.min(rows,1)
  }
  function at(d,x,out){
    local(d,x)
    return out.set(pos.x,pos.y,pos.z)
  }
  function atHistory(d,x,out,anchor){
    // A historic tyre row keeps its world coordinates while the road origin
    // follows the car. Key the actual sampling inputs (including rounding);
    // a selected-course facade may change index without changing identity.
    const along=course.station(station+d),lane=course.direction*x
    if(anchor.course!==course||anchor.index!==lastIndex||anchor.along!==along||anchor.lane!==lane){
      course.point(along,lane,anchor)
      anchor.course=course;anchor.index=lastIndex;anchor.along=along;anchor.lane=lane
    }
    const dx=anchor.x-origin.x,dz=anchor.z-origin.z
    return out.set(dx*c+dz*b,anchor.y-origin.y,dz*c-dx*b)
  }
  return {vertices,uv,columns:n,rowIndexCount,indices,update,select,write,visibleRows,at,atHistory,yaw:d=>theta-course.heading(station+d)}
}
