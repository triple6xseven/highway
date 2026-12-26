// Screen-space X belongs to the displayed chassis. Projecting the label's
// taller point for X as well shifts it sideways with camera bank/pitch.
export function ghostPlateAnchor(anchor,camera,w,h,body,roof,out,labelHeight=1.85,projectOptics,compact=false){
  body.copy(anchor).y+=.72
  body.project(camera)
  roof.copy(anchor).y+=labelHeight
  roof.project(camera)
  // The final scene resolve bends both points. Project the plate into
  // the same output image, not the intermediate rectilinear capture.
  projectOptics?.(body)
  projectOptics?.(roof)
  if(body.z>=1||body.z<0||Math.abs(body.x)>.95||roof.y>.7||roof.y<-.4)return false
  out.x=Math.round((1+body.x)*w*.5)
  out.y=Math.round((1-roof.y)*h*.5)
  // Fit the name to the edge instead of moving it to a different lane.
  // This is a geometric bound, not a layout read in the render loop.
  out.fit=Math.min(compact?136:190,4*Math.floor((Math.min(out.x,w-out.x)-6)*.5))
  return out.fit>=66
}

// A second plate never moves down over either car to make room. If the
// upper stack would leave the view, keep the already placed plate only.
export function stackGhostPlate(x,y,other){
  if(other?.visible&&Math.abs(other.x-x)<158&&Math.abs(other.y-y)<25)
    return Math.min(y,other.y-25)
  return y
}
