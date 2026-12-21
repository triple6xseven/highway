import {meterDock} from './fps-meter.js'

// Prefer the inside edge of the steering thumb's lane. Never solve a
// crowded portrait/rotated layout by moving Recover onto the pedals.
export function steeringDock(box,safe,occupied,arrow){
  if(!arrow?.width||!arrow.height)return null
  const gap=7,mid=(safe.left+safe.right)/2,left=arrow.left+arrow.width/2<=mid
  const lane={top:safe.top,left:left?safe.left:mid,right:left?mid:safe.right,
    bottom:Math.min(safe.bottom,arrow.top-gap)}
  const desired={width:box.width,height:box.height,left:arrow.left+(arrow.width-box.width)/2,
    top:Math.max((safe.top+safe.bottom)/2,arrow.top-box.height-(safe.bottom-safe.top)*.11)}
  return meterDock(desired,lane,occupied,false,gap)
}

// Prefer the vacant slot before the camera/pause group; on a small
// display a clear second row is better than covering the navigation cue.
export function connectionDock(box,safe,occupied,tools){
  const band={left:safe.left,right:safe.right,top:safe.top,bottom:Math.min(safe.bottom,safe.top+Math.max(2*box.height+12,(safe.bottom-safe.top)*.24))}
  const desired={width:box.width,height:box.height,top:safe.top,left:tools.left-box.width-8}
  return meterDock(desired,band,occupied,false,5)
}
