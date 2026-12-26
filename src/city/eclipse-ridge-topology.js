import {tougeLength} from '../mountain-contract.js'
import {eclipseIndex,eclipseSharedHalfWidth,eclipseForks,eclipseBranchBounds,eclipseCorridorBounds,eclipseCorridorGap} from '../course-design/eclipse-cathedral-contract.js'

// Native connected road coordinates are metres. d increases from the City
// street towards the summit; positive side is (-fz,fx) in the City frame.
// Cathedral's standalone station s goes the other way and its physical x
// has the opposite sign. Neither the City's gate orientation nor a screen
// direction participates in this transform. Do not wrap either terminal.
export const eclipseRidgeLayout=Object.freeze({
  approach:128,crest:128+tougeLength,end:128+tougeLength+38,
  streetHalfWidth:6.4,flareEnd:16,flareSlope:.13,tunnelEnd:98,
  capHalfWidth:22.4,capWidenLength:26,stripCount:3
})
export const eclipseRidgePoseTolerance=.035
const {approach,crest,end,streetHalfWidth,flareEnd,flareSlope,tunnelEnd,capHalfWidth,capWidenLength}=eclipseRidgeLayout
const finite=Number.isFinite,validD=d=>finite(d)&&d>=0&&d<=end
const ease=t=>t*t*t*(10+t*(-15+6*t)),rate=t=>30*t*t*(1-t)*(1-t)
const station=d=>d>=approach&&d<=crest?crest-d:null
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const clean=n=>n===0?0:n
const terminal={},physical={},left={},previous={},edgeBounds={}

// Keep the established mouth flare and tunnel width. Widen only after the
// tunnel roof ends, to the authored shared boulevard (not max branch width).
// The summit cap likewise starts at the real shared endpoint and widens
// smoothly before the existing return lens. These rows never sample a lap.
function terminalWidth(d,out){
  let half=streetHalfWidth,slope=0
  if(d<flareEnd){half+=flareSlope*(flareEnd-d);slope=-flareSlope}
  else if(d>tunnelEnd&&d<approach){
    const span=approach-tunnelEnd,t=(d-tunnelEnd)/span,delta=eclipseSharedHalfWidth-streetHalfWidth
    half+=delta*ease(t);slope=delta*rate(t)/span
  }else if(d>crest){
    const t=Math.min(1,(d-crest)/capWidenLength),delta=capHalfWidth-eclipseSharedHalfWidth
    half=eclipseSharedHalfWidth+delta*ease(t);slope=delta*rate(t)/capWidenLength
  }
  out.half=half;out.slope=slope
  return out
}
// x_city=-x_course, d=crest-s. Reversing both axes swaps the two
// derivatives without negating them: d(-max(s))/dd=max'(s).
function mirrored(source,out){
  out.min=-source.max;out.max=-source.min
  out.minSlope=clean(source.maxSlope);out.maxSlope=clean(source.minSlope)
  out.lane=clean(-source.lane)
}
function annotate(out,d,s,strip){
  const gap=s===null?0:eclipseCorridorGap(s)
  let splitId=-1
  if(gap>0)for(let i=0;i<eclipseForks.length;i++){
    const f=eclipseForks[i]
    if(s>f[1]&&s<f[4]){splitId=i;break}
  }
  out.d=d;out.station=s;out.gap=gap;out.splitId=splitId
  out.innerRailScale=Math.min(1,gap/.9)
  // When strips touch their inner rails have precisely zero height/width.
  // A shared collision corridor is the union, with only its outer rails.
  out.minRailScale=(!strip&&splitId<0)||out.lane===-1?1:out.innerRailScale
  out.maxRailScale=(!strip&&splitId<0)||out.lane===1?1:out.innerRailScale
  return out
}

// Three continuous rows for indexed deck builders, including approach,
// shared plazas and summit. No face needs to connect two strip IDs.
export function eclipseRidgeStrip(d,lane,out={}){
  if(!validD(d)||(lane!==-1&&lane!==0&&lane!==1))return
  const s=station(d)
  if(s!==null)mirrored(eclipseBranchBounds(s,-lane,physical),out)
  else{
    const {half,slope}=terminalWidth(d,terminal),width=half/3,rate=slope/3
    out.min=lane===-1?-half:(2*lane-1)*width
    out.max=lane===1?half:(2*lane+1)*width
    out.minSlope=clean(lane===-1?-slope:(2*lane-1)*rate)
    out.maxSlope=clean(lane===1?slope:(2*lane+1)*rate);out.lane=lane
  }
  return annotate(out,d,s,true)
}

// Outer envelope for visibility and old enclosing-volume callers only.
// Never use this scalar to decide whether a point is paved.
export function eclipseRidgeOuterWidth(d){
  if(!validD(d))return
  const s=station(d)
  return s===null?terminalWidth(d,terminal).half:eclipseBranchBounds(s,1,physical).max
}

// Select a corridor from a *pre-integration* side; this is a geometric
// selector, not a legality test. A void selects its nearer road only for
// collision correction. contains()/safeOffset() below are strict.
export function eclipseRidgeBounds(d,side,out={}){
  if(!validD(d)||!finite(side))return
  const s=station(d)
  if(s!==null)mirrored(eclipseCorridorBounds(s,-side,physical),out)
  else{
    const {half,slope}=terminalWidth(d,terminal)
    out.min=-half;out.max=half;out.minSlope=clean(-slope);out.maxSlope=clean(slope);out.lane=0
  }
  return annotate(out,d,s,false)
}

// Prevent a newly widening median from relabeling the occupied branch,
// even if its divider moved past an old absolute side in one solver step.
// Once the corridor is shared again (or a *different* split starts), it
// is legal to choose a new branch. No lane state is stored in the wire.
export function eclipseRidgeMotionBounds(fromD,fromSide,d,out={}){
  if(!eclipseRidgeBounds(fromD,fromSide,previous)||!eclipseRidgeBounds(d,fromSide,out))return
  if(out.splitId>=0&&out.splitId===previous.splitId&&out.lane!==previous.lane)
    return eclipseRidgeStrip(d,previous.lane,out)
  return out
}

function admissible(bounds,side,inset,tolerance){
  if(!finite(inset)||inset<0||!finite(tolerance)||tolerance<0||tolerance>eclipseRidgePoseTolerance)return false
  const lo=bounds.min+inset,hi=bounds.max-inset
  return lo<=hi&&side>=lo-tolerance&&side<=hi+tolerance
}
// A rounded wire pose may opt into <=3.5cm tolerance. A world/recovery
// location defaults to the exact union, with no arbitrary shoulder allowance.
export function eclipseRidgeContains(d,side,inset=0,tolerance=0){
  return !!eclipseRidgeBounds(d,side,left)&&admissible(left,side,inset,tolerance)
}

// The requested offset is relative to the selected corridor's centre.
// Invalid/void references are refused, not silently moved onto a road.
// A caller may opt into the same bounded rounding tolerance for a saved pose.
export function eclipseRidgeSafeOffset(d,referenceSide,offset=0,inset=2.4,tolerance=0){
  const row=eclipseRidgeBounds(d,referenceSide,left)
  if(!row||!finite(offset)||!admissible(row,referenceSide,0,tolerance)||!finite(inset)||inset<0)return
  const lo=row.min+inset,hi=row.max-inset
  if(lo>hi)return
  return clamp((row.min+row.max)*.5+offset,lo,hi)
}

// Outward unit normal in the physical City's (side, forward) basis.
// For an edge side(d), the world tangent has longitudinal component
// (1+k*side) and lateral component side'(d). k is the authored, downhill
// centreline curvature; straight City terminals ignore it. The caller
// flips the normal for an inward impulse, and can correct only the side
// coordinate to avoid changing progress on a timed course.
export function eclipseRidgeEdgeForBounds(row,sign,curvature,out={}){
  if(!row||!validD(row.d)||(sign!==-1&&sign!==1)||!finite(curvature))return
  const boundary=sign<0?row.min:row.max,slope=sign<0?row.minSlope:row.maxSlope
  const metric=station(row.d)===null?1:1+curvature*boundary
  if(!finite(boundary)||!finite(slope)||!finite(metric)||metric<=0)return
  const n=slope/metric
  if(!finite(n))return
  const scale=1/Math.hypot(1,n)
  out.boundary=boundary;out.slope=slope;out.metric=metric
  out.normalSide=sign*scale;out.normalForward=clean(-sign*n*scale)
  out.lane=row.lane;out.splitId=row.splitId
  return out
}
export function eclipseRidgeEdge(d,side,sign,curvature,out={}){
  return eclipseRidgeEdgeForBounds(eclipseRidgeBounds(d,side,edgeBounds),sign,curvature,out)
}

// A self-contained adapter for the future general City road topology owner.
// Callers select by route index; this module owns no mesh, gate, car, or save.
export const eclipseRidgeTopology=Object.freeze({index:eclipseIndex,layout:eclipseRidgeLayout,
  stripCount:eclipseRidgeLayout.stripCount,bounds:eclipseRidgeBounds,motionBounds:eclipseRidgeMotionBounds,
  strip:eclipseRidgeStrip,outerWidth:eclipseRidgeOuterWidth,contains:eclipseRidgeContains,
  safeOffset:eclipseRidgeSafeOffset,edge:eclipseRidgeEdge,edgeForBounds:eclipseRidgeEdgeForBounds})
