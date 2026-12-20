import {mountainRoutes,mountainRoute,tougeVersion,tougeLength} from './mountain-contract.js'
export {tougeVersion,tougeLength,sharedPassCount,isLocalPass} from './mountain-contract.js'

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
  ridge8:[0,0,.24,.35,.15,.15,-.38,-.24,-.24,.44,.53,.43,-.17,-.17,-.32,-.22,-.22,.39,.45,.45,-.30,-.46,-.22,0,0],
  ridge9:[0,0,-.52,-1.12,-.74,-.74,.96,1.1,1.1,-.90,-1.25,-.53,1.12,1.12,.46,-.85,-.85,1.05,1.18,1.18,-1.17,-.67,.43,0,0],
  ridge10:[0,0,.47,.86,.92,.92,.37,-.67,-.67,-1.10,-.62,.31,.89,.89,.64,-.52,-.52,-1.06,-.18,-.18,.74,.27,-.39,0,0]
}
// Keep the existing consumer shape without allowing code to renumber routes.
export const passes=Object.freeze(mountainRoutes.map(({id,name})=>
  Object.freeze([name,Object.freeze(bearings[id])])))
const samplers=[]
export let passIndex=0
let selectedSampler=mountainSampler(0)
export function selectPass(index){
  if(!mountainRoute(index))index=0
  if(index===passIndex)return
  passIndex=index
  selectedSampler=mountainSampler(index)
}
const sectors=[
  [0,'Moon Gate'],[180,'Cedar Steps'],[600,'Firefly Bridge'],[780,'Wind Chimes'],
  [976,'Lantern Hollow'],[1120,'Serpent Pass'],[1424,'Blue Hour'],[1632,'Twin Needles'],
  [2080,'Valley Lights'],[2310,'Lower Shrine']
].map(([start,name])=>Object.freeze({start,name}))
const localSectorNames={
  ridge8:['Salt Pier','Salt Pans','Viewing Causeway','Tide Channel','Salt Arch','Boardwalk Bend','Tidal Terrace','Sea Gate','Shore Pavilions','Last Pier'],
  ridge9:['Kestrel Gate','Talus Shelf','Gorge Crossing','Flags Corner','Slate Mouth','Kestrel Switchback','Cliff Shelter','Spine Cut','Eagle Shelf','Lower Watch'],
  ridge10:['Relay Gate','Copper Terraces','Instrument Bridge','Signal Walk','Calibration Cut','Orbital Bend','Planet Walk','Relay Tunnel','Dish Terrace','Lower Relay']
}
const localSectors=Object.fromEntries(Object.entries(localSectorNames).map(([id,names])=>
  [id,sectors.map(({start},i)=>Object.freeze({start,name:names[i]}))]))
export function tougeSection(s) {
  const d=phase(s),course=localSectors[mountainRoutes[passIndex].id]??sectors
  let i=course.length-1
  while(i && d<course[i].start)i--
  return course[i]
}
export const isTunnel=s=>{
  const d=phase(s)
  return d>=976&&d<1096 || d>=1488&&d<1624
}
export const isBridge=s=>{
  const d=phase(s)
  return d>=600&&d<776 || d>=2112&&d<2224
}
export const isLookout=s=>{
  const d=phase(s)
  return d<176 || d>=1272&&d<1400 || d>=2224
}

function segment(knots,d){
  let a=0,b=knots.length-1
  while(b-a>1){
    const c=(a+b)>>1
    if(knots[c][0]<=d)a=c
    else b=c
  }
  return a
}
function headingAt(knots,s){
  const d=phase(s),i=segment(knots,d),a=knots[i],b=knots[i+1]
  const t=(d-a[0])/(b[0]-a[0])
  return a[1]+(b[1]-a[1])*t*t*(3-2*t)
}
export const tougeHeading=s=>selectedSampler.heading(s)
export const tougeCurvature=s=>selectedSampler.curvature(s)

// Raised bridge joints and old mountain pavement. Each rounded crest
// meets the original profile with zero height, slope AND curvature.
const swells=[[52,17,.47],[685,19,.47],[851,17,.51],[1587,18,.53],[2310,21,.58]]
function swell(station,order){
  const d=phase(station)
  for(let i=0;i<swells.length;i++){
    const row=swells[i],offset=d-row[0],w=row[1]
    if(Math.abs(offset)>=w)continue
    const x=offset/w,b=1-x*x
    if(!order)return row[2]*b*b*b
    if(order===1)return -6*row[2]*x*b*b/w
    return -6*row[2]*b*(1-5*x*x)/(w*w)
  }
  return 0
}

export function tougeHeight(s) {
  const q=phase(s)*radians
  return -.058*s+3.1*Math.sin(3*q)+1.4*Math.sin(6*q)-.46*Math.sin(13*q)+swell(s,0)
}
export function tougeGrade(s) {
  const q=phase(s)*radians
  return -.058+radians*(9.3*Math.cos(3*q)+8.4*Math.cos(6*q)-5.98*Math.cos(13*q))+swell(s,1)
}
export function tougeVertical(s) {
  const q=phase(s)*radians
  return radians*radians*(-27.9*Math.sin(3*q)-50.4*Math.sin(6*q)+77.74*Math.sin(13*q))+swell(s,2)
}

// Fix geometry to one route in a sampler instead of reading the active
// display index at each yield. Warming City pass A may interleave with pass
// B's parked/peer samples and still produce one consistent lookup.
function makeSampler(index){
  const knots=Object.freeze(original.map(([s],i)=>Object.freeze([s,passes[index][1][i]])))
  const heading=s=>headingAt(knots,s)
  function curvature(s){
    const d=phase(s),i=segment(knots,d),a=knots[i],b=knots[i+1]
    const t=(d-a[0])/(b[0]-a[0])
    return (b[1]-a[1])*6*t*(1-t)/(b[0]-a[0])
  }
  let table
  function* prepare(sliced=true){
    if(table)return
    const x=new Float64Array(samples+1),z=new Float64Array(samples+1)
    for(let i=1;i<=samples;i++){
      const a=heading((i-.5)*step)
      x[i]=x[i-1]+step*Math.sin(a)
      z[i]=z[i-1]-step*Math.cos(a)
      if(sliced&&!(i%192))yield
    }
    // A canceled task cannot publish half a lap; a synchronous request
    // may already have published this same route while we were yielded.
    table??={x,z}
  }
  function point(s,x,out){
    if(!table)prepare(false).next()
    const {x:xMap,z:zMap}=table
    const lap=Math.floor(s/L),f=(s-lap*L)/step
    const i=Math.min(samples-1,Math.max(0,Math.floor(f))),t=f-i
    const theta=heading(s)
    out.x=lap*xMap[samples]+xMap[i]+(xMap[i+1]-xMap[i])*t+x*Math.cos(theta)
    out.y=tougeHeight(s)
    out.z=lap*zMap[samples]+zMap[i]+(zMap[i+1]-zMap[i])*t+x*Math.sin(theta)
    return out
  }
  return Object.freeze({heading,curvature,prepare,point})
}
export function mountainSampler(index){
  // Consumers inside the solver supply a validated City or standalone route.
  return samplers[index]??=makeSampler(index)
}

// Standalone rendering keeps the existing selected-course facade.
export const prepareRouteTable=(sliced=true)=>selectedSampler.prepare(sliced)
export const routePoint=(s,x,out)=>selectedSampler.point(s,x,out)

function defineCourse(direction){
  const station=s=>direction===1?s:L-s
  return Object.freeze({
    id:'touge',version:tougeVersion,length:L,halfWidth:tougeHalfWidth,direction,station,
    heading:s=>tougeHeading(station(s))+(direction===1?0:Math.PI),
    curvature:s=>direction*tougeCurvature(station(s)),
    height:s=>tougeHeight(station(s)),
    grade:s=>direction*tougeGrade(station(s)),
    vertical:s=>tougeVertical(station(s)),
    section:s=>tougeSection(station(s)-(direction<0?1e-6:0)),
    tunnel:s=>isTunnel(station(s)),
    bridge:s=>isBridge(station(s))
  })
}
export const downhill=defineCourse(1),uphill=defineCourse(-1)
export const tougeCourse=direction=>direction===-1?uphill:downhill

export function mountainRibbon(template,n,rows,split=false) {
  const vertices=split?new Float32Array(n*rows*3):template.slice()
  const uv=split?new Float32Array(n*rows*2):vertices
  const stride=split?3:5,sectionStride=split?2:5,sectionOffset=split?0:3
  const origin={x:0,y:0,z:0},pos={x:0,y:0,z:0}
  let course=downhill,station=0,theta=0,c=1,b=0
  for(let v=0,i=sectionOffset;v<n*rows;v++,i+=sectionStride){
    const j=v*5+3,x=template[j]
    uv[i]=x-Math.sign(x)*(8.4-tougeHalfWidth)
    uv[i+1]=template[j+1]
  }
  function local(d,x){
    routePoint(course.station(station+d),course.direction*x,pos)
    const dx=pos.x-origin.x,dz=pos.z-origin.z
    pos.x=dx*c+dz*b
    pos.y-=origin.y
    pos.z=dz*c-dx*b
  }
  function update(s,route,rear=false){
    course=route
    station=s
    theta=course.heading(s)
    c=Math.cos(theta)
    b=Math.sin(theta)
    routePoint(course.station(s),0,origin)
    for(let row=0;row<rows;row++){
      const d=(row-16)*(rear?-2:2)
      local(d,0)
      const yaw=course.heading(s+d)-theta,co=Math.cos(yaw),sn=Math.sin(yaw)
      for(let i=stride*row*n,j=sectionStride*row*n+sectionOffset,end=stride*(row+1)*n;i<end;i+=stride,j+=sectionStride){
        const x=uv[j]
        vertices[i]=pos.x+co*x
        vertices[i+1]=pos.y+uv[j+1]
        vertices[i+2]=pos.z+sn*x
      }
    }
  }
  function at(d,x,out){
    local(d,x)
    return out.set(pos.x,pos.y,pos.z)
  }
  return {vertices,uv,update,at,yaw:d=>theta-course.heading(station+d)}
}
