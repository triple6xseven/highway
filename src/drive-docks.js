import {meterDock} from './fps-meter.js'

// Prefer the inside edge of the steering thumb's lane. Never solve a
// crowded portrait/rotated layout by moving Recover onto the pedals.
export function steeringDock(box,safe,occupied,anchor,{indicator=0}={}){
  if(!anchor?.width||!anchor.height)return null
  const gap=7,mid=(safe.left+safe.right)/2,left=anchor.left+anchor.width/2<=mid
  const lane={top:safe.top,left:left?safe.left:mid,right:left?mid:safe.right,
    bottom:Math.min(safe.bottom,anchor.top-gap-indicator)}
  const desired={width:box.width,height:box.height,left:anchor.left+(anchor.width-box.width)/2,
    top:Math.max((safe.top+safe.bottom)/2,anchor.top-box.height-(safe.bottom-safe.top)*.11-indicator)}
  return meterDock(desired,lane,occupied,false,gap)
}

// The screen inset can move the outer arrow without moving its neighbour.
export function steeringPair(left,right,safe,gap=7){
  if(left.right+gap<=right.left)return null
  const room=safe.right-safe.left
  if(left.width+right.width+gap>room)return null
  const x=Math.min(left.left,safe.right-left.width-right.width-gap)
  return [x,x+left.width+gap]
}

// Gas Lock is opt-in. When enabled without a saved position, try the
// top-left slot beside the district or race card, then its next clear row.
export function gasLockDock(box,safe,occupied,card,reference){
  const gap=7,present=card?.width>0&&card.height>0
  const band={left:safe.left,right:safe.right,top:safe.top,
    bottom:Math.min(safe.bottom,safe.top+Math.max(3*box.height+gap,(safe.bottom-safe.top)*.35))}
  const first={left:Math.max(safe.left,reference,present?card.right+gap:0),
    top:safe.top,width:box.width,height:box.height}
  const beside=meterDock(first,{...band,bottom:Math.min(band.bottom,safe.top+box.height)},occupied,false,gap)
  return beside??meterDock({...first,left:safe.left,top:present?card.bottom+gap:safe.top},band,occupied,false,gap)??meterDock(first,safe,occupied,false,2)
}

// Prefer the vacant slot before the camera/pause group; on a small
// display a clear second row is better than covering the navigation cue.
export function connectionDock(box,safe,occupied,tools){
  const band={left:safe.left,right:safe.right,top:safe.top,bottom:Math.min(safe.bottom,safe.top+Math.max(2*box.height+12,(safe.bottom-safe.top)*.24))}
  const desired={width:box.width,height:box.height,top:safe.top,left:tools.left-box.width-8}
  return meterDock(desired,band,occupied,false,5)
}

// Keep stock chat within the right thumb's reach unless that lane is full.
export function quickChatDock(box,safe,occupied){
  const lane={left:(safe.left+safe.right)/2,right:safe.right,top:safe.top,bottom:safe.bottom}
  return meterDock(box,lane,occupied,false)??meterDock(box,safe,occupied,false)
}

// The feedback badge sits *outside* its gauge's bounding box. Keep their
// relative positions and move the readout, not Retry or the steering buttons.
// Called on layout changes only; a change in text doesn't move the controls.
export function passReadoutDock(gauge,badge,safe,occupied){
  if(!gauge?.width||!gauge.height)return null
  const boxes=badge?.width&&badge.height?[gauge,badge]:[gauge]
  const left=Math.min(...boxes.map(b=>b.left)),right=Math.max(...boxes.map(b=>b.right))
  const top=Math.min(...boxes.map(b=>b.top)),bottom=Math.max(...boxes.map(b=>b.bottom))
  if(!occupied.some(b=>left<b.right+1&&right>b.left-1&&top<b.bottom+1&&bottom>b.top-1))return null
  const box={left,top,width:right-left,height:bottom-top}
  const point=meterDock(box,safe,occupied,false,4)??meterDock(box,safe,occupied,false,1)
  return point&&[point[0]-left,point[1]-top]
}
