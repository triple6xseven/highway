// Route topology is distinct from presentation and native City contacts.
// Divided corridors require a lane-aware projection/rail contract; a
// banked plane must not silently stand in for that future implementation.
export function ridgeTopology(course){
  return course.divided?'branch':course.banked?'banked':'flat'
}

// Map an authored downhill contact into the City's uphill station/side
// convention. The caller owns the route/approach policy and centreline;
// this operation changes only surface channels. No mutable global scratch.
export function applyBankedRidgeSurface(sampler,anchorY,station,side,sign,out){
  sampler.surface(station,-side,out,-1)
  out.y+=anchorY
  const heading=sampler.heading(station)
  out.fx=-sign*Math.sin(heading)
  out.fz=sign*Math.cos(heading)
  out.gx=out.fx*out.grade-out.fz*out.crossSlope
  out.gz=out.fz*out.grade+out.fx*out.crossSlope
  out.banked=true
  return out
}

// A persistent contact/ghost scratch object can move to a flat road or
// outside the authored ribbon. Do not retain bank-only data there.
export function clearBankedRidgeSurface(out){
  if(out.banked!==true)return
  out.banked=false
  out.bank=out.crossSlope=out.twist=0
  out.nx=out.nz=0
  out.ny=1
}

export function ridgeBank(contact,azimuth){
  const sin=Math.sin(azimuth),cos=Math.cos(azimuth)
  const rise=contact.gx*sin-contact.gz*cos
  return Math.atan((contact.gx*cos+contact.gz*sin)/Math.hypot(1,rise))
}
export function ridgePitch(contact,azimuth){
  return Math.atan(contact.gx*Math.sin(azimuth)-contact.gz*Math.cos(azimuth))
}
