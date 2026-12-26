// Layout 3 road contract. Pure station/offset geometry shared by physics,
// streaming deck, scenery, route map and the recorded-pose validator.
// The ordinary road coordinate is retained: s is the centreline station,
// lateral x is a physical metre, not a lane ID or a teleport destination.
export const eclipseIndex=15
export const eclipseHalfWidth=74.5
export const eclipseSharedHalfWidth=14
export const eclipseBranchHalfWidth=9.5
export const eclipseForks=Object.freeze([
  [80,200,460,760,1020,1120],
  [1220,1360,1620,1900,2160,2280]
].map(Object.freeze))
// Legacy consumers may need a single span while migrating to eclipseForks.
export const eclipseFork=Object.freeze([200,460,1900,2160])
// Mark both ends of each fork: the physical divider becomes active as
// soon as the gap is nonzero, long before its rail reaches visible height.
// 80m of advance warning in either travel direction; keep the marking
// through the first/last 54m of the opening, when the rail is emerging.
export const eclipseForkWarningSpans=Object.freeze(eclipseForks.flatMap(([,split,,,join])=>[
  Object.freeze([split-80,split+54]),Object.freeze([join-54,join+80])
]))
export const eclipseForkWarning=s=>eclipseForkWarningSpans.some(([lo,hi])=>s>=lo&&s<hi)
const L=2400,extra=46,startHalf=eclipseSharedHalfWidth/3
const ease=t=>t*t*t*(10+t*(-15+6*t))
const rate=t=>30*t*t*(1-t)*(1-t)
const shape={}
function sample(s,out){
  const q=s-L*Math.floor(s/L)
  let half=startHalf,halfSlope=0,spread=0,spreadSlope=0
  for(const [widen,split,full,merge,join,narrow] of eclipseForks){
    if(q<widen||q>=narrow)continue
    if(q<split){
      const t=(q-widen)/(split-widen),change=eclipseBranchHalfWidth-startHalf
      half+=change*ease(t);halfSlope=change*rate(t)/(split-widen)
    }else if(q>=join){
      const t=(narrow-q)/(narrow-join),change=eclipseBranchHalfWidth-startHalf
      half+=change*ease(t);halfSlope=-change*rate(t)/(narrow-join)
    }else{
      half=eclipseBranchHalfWidth
      if(q<full){
        const t=(q-split)/(full-split)
        spread=extra*ease(t);spreadSlope=extra*rate(t)/(full-split)
      }else if(q<=merge)spread=extra
      else{
        const t=(join-q)/(join-merge)
        spread=extra*ease(t);spreadSlope=-extra*rate(t)/(join-merge)
      }
    }
    break
  }
  out.half=half;out.halfSlope=halfSlope;out.spread=spread;out.spreadSlope=spreadSlope
  return out
}
export function eclipseBranchCenter(s,lane){
  const {half,spread}=sample(s,shape)
  return lane*(2*half+spread)
}
function bounds(row,lane,out){
  const {half,halfSlope,spread,spreadSlope}=row
  const centre=lane*(2*half+spread),slope=lane*(2*halfSlope+spreadSlope)
  out.min=centre-half;out.max=centre+half;out.lane=lane
  out.minSlope=slope-halfSlope;out.maxSlope=slope+halfSlope
  return out
}
// Always 3 physical strips, including when their zero-height internal rails
// meet without a seam on the common approach, plaza and final boulevard.
export function eclipseBranchBounds(s,lane,out={}){
  return bounds(sample(s,shape),lane,out)
}
export const eclipseCorridorGap=s=>sample(s,shape).spread*.5
export const eclipseCorridorDivider=s=>{
  const {half,spread}=sample(s,shape)
  return half+spread*.5
}
export const eclipseSeparated=s=>sample(s,shape).spread>0
export function eclipseCorridorBounds(s,x,out={}){
  const row=sample(s,shape),{half,halfSlope,spread}=row
  if(spread===0){
    out.min=-3*half;out.max=3*half;out.lane=0
    out.minSlope=-3*halfSlope;out.maxSlope=3*halfSlope
    return out
  }
  const divider=half+spread*.5
  return bounds(row,x< -divider?-1:x>divider?1:0,out)
}
export function eclipseCorridors(s){
  const row=sample(s,shape)
  if(row.spread===0)return [[-3*row.half,3*row.half]]
  return [-1,0,1].map(lane=>{
    const {min,max}=bounds(row,lane,{})
    return [min,max]
  })
}
