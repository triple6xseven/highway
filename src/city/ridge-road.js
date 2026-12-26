import {railReach} from '../physics/collision.js'
import {applyBankedRidgeSurface,clearBankedRidgeSurface} from './ridge-surface.js'
import {mountainSampler,tougeLength} from '../touge-track.js'
import {angle,clamp,elevation,wrap} from './atlas.js'
import {block,half,size} from './grid.js'
import {climbs,ridgeOf,approach,crest,end,sideAt,returnGate,entryGate,mouthFlareEnd} from './climbs.js'

// Cache centres and tangents every two horizontal metres. Both grade
// and heading come from the same analytic course as the standalone event.
// Each pass is independent of the currently displayed pass. In particular
// a remote player's sample must never change the local renderer's route.
const paths=[]
const stride=7,spacing=2
const detail={}
// The outer ramp is part of the street tile. It can be drawn without
// touching the mountain caches or changing the active standalone course.
const rise=11
// These two values depend only on the immutable gate and base relief,
// not on the station or lateral point. A deck uses them for every row and
// every approach vertex—even on the decorative outside tunnel.
const mouthParameters=new WeakMap()
function mouth(g){
  let params=mouthParameters.get(g)
  if(!params){
    params={base:elevation(g.x,g.z),slope:-mountainSampler(g.index).grade(tougeLength)*approach}
    mouthParameters.set(g,params)
  }
  return params
}
function rampHeight(f,slope){return rise*f*f*(3-2*f)+slope*f*f*(f-1)}
export function mouthHeight(g,d,x=g.x){
  const {base,slope}=mouth(g),y=base+rampHeight(d/approach,slope)
  return d>=24?y:y+(elevation(x,g.z+g.dir*d)-y)*(1-d/24)**2
}
const warming=new Map()
export function roadData(g){
  const i=g.index
  if(paths[i])return paths[i]
  const job=warming.get(i)
  if(!job)return buildRoadData(g,false).next().value
  // A Summit tap asks for the pose synchronously. Finish the same route
  // integration and profile instead of allocating and replaying both.
  try{
    while(!job.steps.next().done){}
    return paths[i]
  }finally{warming.delete(i)}
}
export function* prepareRoadData(g,sliced=true){
  const i=g.index
  if(paths[i]||!sliced)return roadData(g)
  let job=warming.get(i)
  if(!job){job={steps:buildRoadData(g,true),views:0};warming.set(i,job)}
  job.views++
  try{
    while(!paths[i]&&!job.steps.next().done)yield
    return paths[i]
  }finally{
    // One closed map must not discard the other view’s progress. Once
    // all previews leave, drop unfinished arrays rather than caching them.
    if(--job.views===0&&warming.get(i)===job){
      warming.delete(i)
      job.steps.return()
    }
  }
}
// A City summit or remote pose needs the two neighbouring samples, not all
// 2.4 km of an unvisited road. Each page keeps exactly the original f32
// rows. Full-table callers and sliced warmups fill the very same storage.
const pageRows=40,rowCount=end/spacing+1,partial=[]
function profile(g){
  const sampler=mountainSampler(g.index),origin=sampler.point(tougeLength,0,{})
  const {base,slope}=mouth(g)
  const X=g.x-g.dir*origin.x,Y=base+rise-origin.y,Z=g.z+g.dir*(approach-origin.z)
  const gateAngle=sampler.heading(tougeLength)
  const anchor={X,Y,Z,base}
  return {anchor,path:{data:new Float32Array(rowCount*stride),...anchor},sampler,slope,
    gateSin:Math.sin(gateAngle),gateCos:Math.cos(gateAngle),capGrade:-sampler.grade(0),
    ready:new Uint8Array(Math.ceil(rowCount/pageRows)),left:Math.ceil(rowCount/pageRows),q:{}}
}
function fillPage(g,state,page){
  if(state.ready[page])return
  const {sampler,slope,gateSin,gateCos,capGrade,q,path:{X,Y,Z,base,data}}=state
  for(let row=page*pageRows,to=Math.min(row+pageRows,rowCount);row<to;row++){
    const d=row*spacing,i=row*stride
    const s=crest-d
    let sn=gateSin,cs=gateCos,grade,k
    if(d<approach){
      const f=d/approach
      q.x=g.x
      q.z=g.z+g.dir*d
      q.y=base+rampHeight(f,slope)
      grade=(6*rise*f*(1-f)+slope*f*(3*f-2))/approach
      k=(6*rise*(1-2*f)+slope*(6*f-2))/(approach*approach)
    }else if(d<=crest){
      const a=sampler.heading(s)
      sn=Math.sin(a);cs=Math.cos(a)
      grade=-sampler.grade(s);k=sampler.vertical(s)
      sampler.point(s,0,q)
      q.x=X+g.dir*q.x
      q.z=Z+g.dir*q.z
      q.y+=Y
    }else{
      q.x=X;q.z=Z-g.dir*s
      const t=Math.min(1,-s/12)
      q.y=Y+capGrade*12*t*(1-.5*t)
      k=t<1?-capGrade/12:0
      grade=capGrade*(1-t)
    }
    data[i]=q.x;data[i+1]=q.y;data[i+2]=q.z
    data[i+3]=-g.dir*sn;data[i+4]=g.dir*cs
    data[i+5]=grade;data[i+6]=k
  }
  state.ready[page]=1
  if(--state.left===0){
    paths[g.index]=state.path
    partial[g.index]=null
  }
}
function* buildRoadData(g,sliced){
  yield* mountainSampler(g.index).prepare(sliced)
  if(paths[g.index])return paths[g.index]
  // A requested drive may already own a partial table. A canceled preview
  // otherwise only retains this local state until its generator is closed.
  const state=partial[g.index]??profile(g)
  for(let page=0;page<state.ready.length;page++){
    fillPage(g,state,page)
    if(sliced)yield
  }
  return state.path
}
export function ridgeAnchor(g){
  return paths[g.index]??(warming.has(g.index)?roadData(g):(partial[g.index]??=profile(g)).anchor)
}
function dataAt(g,d){
  if(paths[g.index])return paths[g.index].data
  // Explicit whole-table clients already share a cooperative writer. An
  // immediate read finishes that same job, preserving their takeover contract.
  if(warming.has(g.index))return roadData(g).data
  const state=partial[g.index]??=profile(g)
  const row=Math.min(Math.floor(clamp(d,0,end)/spacing),rowCount-2)
  if(!Number.isFinite(row))return state.path.data
  const page=Math.floor(row/pageRows)
  fillPage(g,state,page)
  if(row+1===(page+1)*pageRows)fillPage(g,state,page+1)
  return state.path.data
}
export function sampleRoad(g,d,out){
  return surfaceSample(g,paths[g.index]?.data??dataAt(g,d),d,out)
}
function surfaceSample(g,a,d,out){
  const f=clamp(d,0,end)/spacing,i=Math.min(Math.floor(f),end/spacing-1),t=f-i
  const j=i*stride,k=j+stride
  out.x=a[j]+(a[k]-a[j])*t
  out.y=a[j+1]+(a[k+1]-a[j+1])*t
  out.z=a[j+2]+(a[k+2]-a[j+2])*t
  out.fx=a[j+3]+(a[k+3]-a[j+3])*t
  out.fz=a[j+4]+(a[k+4]-a[j+4])*t
  out.grade=a[j+5]+(a[k+5]-a[j+5])*t
  out.vertical=a[j+6]+(a[k+6]-a[j+6])*t
  out.width=sideAt(d,g)
  return out
}
// The access road and summit apron are still the City profile. Only the
// authored ribbon has banked contact; all legacy flat paths stay byte-identical.
function bankContact(g,d,side,out){
  const sampler=mountainSampler(g.index)
  if(!sampler.banked||d<approach||d>crest){
    if(out.banked===true){
      clearBankedRidgeSurface(out)
      out.gx=out.fx*out.grade
      out.gz=out.fz*out.grade
    }
    return false
  }
  applyBankedRidgeSurface(sampler,ridgeAnchor(g).Y,crest-d,side,g.dir,out)
  return true
}
// Return the centreline x/z and the contact channels at this side. Render
// strips reuse one centre sample for all their corners and cast/rail faces.
export function ridgeSurface(g,d,offset=0,out={}){
  sampleRoad(g,d,out)
  bankContact(g,d,offset,out)
  return out
}
// For an immutable received/recorded pose, sample without advancing its
// station or modifying the input. The supplied scratch belongs to caller.
export function ridgeSurfaceAtPose(p,out={}){
  const g=ridgeOf(p)
  if(!g)return
  sampleRoad(g,p.climb,out)
  const dx=wrap(p.x-out.x),dz=wrap(p.z-out.z)
  out.side=dz*out.fx-dx*out.fz
  bankContact(g,p.climb,out.side,out)
  return out
}
export function ridgePoint(g,d,offset=0,out={}){
  ridgeSurface(g,d,offset,out)
  out.x=wrap(out.x-offset*out.fz)
  out.z=wrap(out.z+offset*out.fx)
  out.azimuth=Math.atan2(out.fx,-out.fz)
  out.altitude=out.y
  out.ridge=g.pose;out.climb=d
  return out
}
export function validLocation(p,tolerance=0){
  const g=ridgeOf(p)
  if(!g||!Number.isInteger(p.ridge)||!Number.isFinite(p.climb)||p.climb<0||p.climb>end)return false
  sampleRoad(g,p.climb,detail)
  const dx=wrap(p.x-detail.x),dz=wrap(p.z-detail.z)
  const along=dx*detail.fx+dz*detail.fz,side=dz*detail.fx-dx*detail.fz
  bankContact(g,p.climb,side,detail)
  return Math.abs(along)<3.1&&(g.branch?g.branch.contains(p.climb,side,0,tolerance):Math.abs(side)<detail.width+.55)&&p.altitude>=detail.y-1&&p.altitude<=detail.y+65
}
const regroupBounds={}
export function stopOnRoad(leader,others){
  if(!validLocation(leader))return
  const g=ridgeOf(leader),q=sampleRoad(g,leader.climb,detail)
  const dir=Math.sign(Math.sin(leader.azimuth)*q.fx-Math.cos(leader.azimuth)*q.fz)||1
  const side=wrap(leader.z-q.z)*q.fx-wrap(leader.x-q.x)*q.fz
  for(const back of [9,17,25,34,46,-12,-20,-28,-36])for(const offset of [2.4,-2.4]){
    const d=leader.climb-dir*back
    if(d<8||d>end-5)continue
    let target=offset*dir
    if(g.branch){
      const lane=g.branch.motionBounds(leader.climb,side,d,regroupBounds)
      target=lane&&g.branch.safeOffset(d,(lane.min+lane.max)*.5,target)
      if(target===undefined)continue
    }
    const dest=ridgePoint(g,d,target)
    if(others.some(p=>p.ridge===dest.ridge&&Math.abs(p.climb-d)<6&&
      (!g.branch||Math.hypot(wrap(p.x-dest.x),wrap(p.z-dest.z))<5.35)))continue
    if(dir<0)dest.azimuth=angle(dest.azimuth+Math.PI)
    return {x:dest.x,z:dest.z,altitude:dest.altitude,azimuth:dest.azimuth,ridge:dest.ridge,climb:d}
  }
}
function projectForward(a,d,x,z){
  const f=clamp(d,0,end)/spacing,i=Math.min(Math.floor(f),end/spacing-1),t=f-i
  const j=i*stride,k=j+stride
  const dx=wrap(x-(a[j]+(a[k]-a[j])*t)),dz=wrap(z-(a[j+2]+(a[k+2]-a[j+2])*t))
  const fx=a[j+3]+(a[k+3]-a[j+3])*t,fz=a[j+4]+(a[k+4]-a[j+4])*t
  return dx*fx+dz*fz
}
export function roadFloor(p,out){
  const g=ridgeOf(p),full=paths[g.index]?.data
  // Follow the last projection, never search the whole loop. Another arm
  // of a hairpin cannot steal the tyres, including near the map seam.
  // Intermediate stations need only the centre and horizontal tangent.
  let d=p.climb
  for(let n=0;n<3;n++){
    const forward=projectForward(full??dataAt(g,d),d,p.x,p.z)
    d=clamp(d+forward,0,end)
    if(Math.abs(forward)<.002)break
  }
  p.climb=d
  surfaceSample(g,full??dataAt(g,d),d,out)
  const dx=wrap(p.x-out.x),dz=wrap(p.z-out.z)
  out.d=d
  out.side=dz*out.fx-dx*out.fz
  // A raw candidate can be in a gap before collision is resolved. The
  // divided step corrects this pose before flight/support is integrated.
  if(g.branch)out.paved=g.branch.contains(d,out.side)
  else if('paved' in out)delete out.paved
  if(!bankContact(g,d,out.side,out)){
    out.gx=out.fx*out.grade
    out.gz=out.fz*out.grade
  }
  out.structure=out.ramp=null
  if(d<24){
    const c=1-d/24
    const deck=elevation(p.x,p.z)
    const road=out.y
    out.y+=(deck-road)*c*c
    out.gx+=c*c*(elevation(p.x+.5,p.z)-elevation(p.x-.5,p.z)-out.gx)
    out.gz+=c*c*(elevation(p.x,p.z+.5)-elevation(p.x,p.z-.5)-out.gz)-c*(deck-road)*g.dir/12
  }
  return out
}

// Keep timed pass rails independent from the city building contact model.
function hit(race,nx,nz,penetration,arm){
  const p=race.player,d=p.dynamics
  p.x=wrap(p.x+nx*penetration)
  p.z=wrap(p.z+nz*penetration)
  const speed=-p.mx*nx-p.mz*nz
  if(speed<=0)return
  const impulse=1.19*speed
  // Preserve speed tangential to a wall, but lose a little in a glancing hit.
  const retain=1-Math.min(.17,.007*speed)
  p.mx=(p.mx+nx*impulse)*retain
  p.mz=(p.mz+nz*impulse)*retain
  d.yawRate=clamp(.65*d.yawRate+clamp(arm*impulse*.084,-1.7,1.7),-4,4)
  if(speed>2.6&&p.invulnerable<=0){
    p.impactSpeed=speed
    p.hitArm=arm
    p.hitSide=-Math.sign(nx*Math.cos(p.azimuth)+nz*Math.sin(p.azimuth))
    p.impact=clamp(speed/17,.22,1)
    p.invulnerable=.42
    p.hits++
    race.hits++
    race.bump=p.s
  }
}

const branchBounds={},edgeMin={},edgeMax={}
function branchEdge(topology,bounds,sign,curvature,along,lateral,side,margin,out){
  if(!topology.edgeForBounds(bounds,sign,curvature,out))return
  const {normalSide:nx,normalForward:nz,boundary}=out
  const extent=railReach(nx*along-nz*lateral,nx*lateral+nz*along)
  out.depth=sign*(side-boundary)+extent/Math.abs(nx)+margin
  out.normalDepth=out.depth*Math.abs(nx)
  return out
}
function branchRail(game,g,road,fromD,fromSide){
  const p=game.player,{fx,fz,side}=road,topology=g.branch
  const lane=topology.motionBounds(fromD,fromSide,p.climb,branchBounds)
  if(!lane)throw Error('Invalid divided road station')
  const axis=Math.hypot(fx,fz)
  const lateral=(-fz*Math.sin(p.azimuth)-fx*Math.cos(p.azimuth))/axis
  const along=(fx*Math.sin(p.azimuth)-fz*Math.cos(p.azimuth))/axis
  const curvature=lane.station===null?0:mountainSampler(g.index).curvature(lane.station)
  const margin=p.climb>=17&&p.climb<=99?.26:.068
  const lo=branchEdge(topology,lane,-1,curvature,along,lateral,side,margin,edgeMin)
  const hi=branchEdge(topology,lane,1,curvature,along,lateral,side,margin,edgeMax)
  if(!lo||!hi)throw Error('Invalid divided road edge')
  const edge=lo.normalDepth>hi.normalDepth?lo:hi
  p.railGap=Math.max(0,-edge.normalDepth)
  if(edge.depth>0){
    // Correct only the lateral projection. The angled impact normal changes
    // both velocity components, not the centreline station or earned time.
    const sign=edge===lo?-1:1,correction=-sign*(edge.depth+.001)
    const unit=correction/(fx*fx+fz*fz)
    p.x=wrap(p.x-fz*unit);p.z=wrap(p.z+fx*unit)
    road.side=side+correction
    hit(game,(fz*edge.normalSide-fx*edge.normalForward)/axis,(-fx*edge.normalSide-fz*edge.normalForward)/axis,0,-Math.sign(lateral)*.9)
  }
  road.paved=topology.contains(p.climb,road.side)
}
export function railContact(game,road,fromD=game.player.climb,fromSide=road.side){
  const p=game.player
  const {fx,fz,side,width}=road,g=ridgeOf(p)
  if(g?.branch)branchRail(game,g,road,fromD,fromSide)
  const lateral=-fz*Math.sin(p.azimuth)-fx*Math.cos(p.azimuth)
  const along=fx*Math.sin(p.azimuth)-fz*Math.cos(p.azimuth)
  if(!g?.branch){
    const extent=railReach(along,lateral)
    // Recessed tunnel ribs extend beyond the painted edge.
    const inside=width-(p.climb>=17&&p.climb<=99?.26:.068)
    const depth=Math.abs(side)+extent-inside
    p.railGap=Math.max(0,-depth)
    if(depth>0){
      const s=Math.sign(side)
      hit(game,s*fz,-s*fx,depth+.001,-Math.sign(lateral)*.9)
    }
  }
  if(p.climb>=end-3){
    const cap=(wrap(p.x-road.x)*fx+wrap(p.z-road.z)*fz)+p.climb-end+railReach(lateral,along)
    if(cap>0){p.railGap=0;hit(game,-fx,-fz,cap,lateral)}
  }
}

// Gate mouths cover only a few 120 m rows. Index the inclusive flare
// with a small margin, then run the original signed geometry in order.
// Other streets avoid checking every climb at the physics tick rate.
const entryRow=z=>Math.floor((wrap(z)+half)/block)
const entries=Array.from({length:size/block},()=>[])
for(const g of climbs){
  const first=entryRow(g.z-.01+(g.dir<0?-mouthFlareEnd:0))
  const last=entryRow(g.z+.01+(g.dir>0?mouthFlareEnd:0))
  for(let row=first;;row=(row+1)%entries.length){
    entries[row].push(g)
    if(row===last)break
  }
}
export function enterRoad(p,oldZ){
  if(Math.abs(p.mz)<.00001||p.airborne&&p.airY>2.6)return
  const nearby=entries[entryRow(p.z)]
  if(!nearby?.length)return
  for(const g of nearby){
    const d=wrap(p.z-g.z)*g.dir
    if(d<0||d>mouthFlareEnd||p.mz*g.dir<=0)continue
    const old=wrap(oldZ-g.z)*g.dir
    if(old>=d||Math.abs(wrap(p.x-g.x))>sideAt(d)-.7)continue
    // A car can turn onto the flare or resume parked just beyond its
    // first row. Waiting for another crossing of d=0 leaves the wheels
    // on City terrain while the visible tunnel road rises metres above.
    // Recover only inside the open approach, rolling along the deck;
    // crossing traffic, flyovers and cars under a raised deck stay City.
    if(old>=0&&(p.airborne||Math.abs(p.mx)>p.mz*g.dir||
      Math.abs(p.altitude-mouthHeight(g,d,p.x))>.68))continue
    p.ridge=g.pose;p.climb=d
    return g
  }
}

// Sweep the centre of the car across the lens. A collision, a reverse
// crossing or passing the arch in the main lane cannot arm a shortcut.
export function portalExit(game,g,prior,next){
  const p=game.player,a=prior.side,b=next.side
  const toStart=p.climb<approach
  const {d,side,radius}=toStart?entryGate:returnGate
  if(p.airborne||p.reverse||p.climb<d||!(prior.d<d)||Math.abs(a+(b-a)*(d-prior.d)/(p.climb-prior.d)-side)>radius)return
  return toStart?passGrid(game,g):clearLane(game,g,[43,32,21,51],1,clamp(p.v,9,24))
}

// All summit launches start with exactly nine metres of run-up. Do not
// grant a longer rolling start just because a lane was occupied.
export const summitSpeed=12
export function passGrid(game,g,direction=1){
  return direction===1?clearLane(game,g,[crest+9],1,summitSpeed):
    clearLane(game,g,[approach-9,approach-19,approach-29],-1,0)
}

function clearLane(game,g,positions,direction,speed){
  const drivers=game.localRiders??game.match?.drivers
  const lane=game.match?.seat%2?2.45:-2.45
  for(const s of positions)for(const offset of s>crest?[lane,-lane,lane*3,-lane*3]:[lane,-lane]){
    const q=ridgePoint(g,s,offset)
    let free=true
    if(drivers)for(const peer of drivers){
      const car=peer.previous?.car
      if(!car||car.ridge!==q.ridge||Math.abs(wrap(q.x-car.x))>3.7)continue
      const gap=wrap(q.z-car.z)*g.dir
      const future=gap-((car.mz??0)*g.dir+direction*speed)*.32
      if(Math.abs(gap)<7||Math.abs(future)<6||gap*future<0){free=false;break}
    }
    if(free){
      if(direction===1)q.azimuth=angle(q.azimuth+Math.PI)
      return q
    }
  }
}

export function drivingUp(p){
  const q=sampleRoad(ridgeOf(p),p.climb,detail)
  const climbing=p.mx*q.fx+p.mz*q.fz
  return Math.abs(climbing)>1?climbing>0:Math.sin(p.azimuth)*q.fx-Math.cos(p.azimuth)*q.fz>0
}
export function roadLabel(p,up){
  const g=ridgeOf(p)
  if(!g)return ''
  up??=drivingUp(p)
  if(p.climb>=crest-34&&up)return '← City portal'
  return (up?'↑ ':'↓ ')+g.name
}
