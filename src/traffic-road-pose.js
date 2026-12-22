// A rigid vehicle has a forward axis tangent to its lane and an up axis
// normal to the road plane Y(X,Z). Pitching the car *after* steering by
// itself does not meet the ground at all four tyres on a slanted bend.
export function trafficRoadPose(matrix,x,y,z,fx,fz,gx,gz){
  const fy=gx*fx+gz*fz,il=1/Math.sqrt(fx*fx+fy*fy+fz*fz)
  fx*=il;fz*=il
  const forwardY=fy*il,ny=1/Math.sqrt(1+gx*gx+gz*gz),nx=-gx*ny,nz=-gz*ny
  return matrix.set(forwardY*nz-fz*ny,nx,-fx,x,
    fz*nx-fx*nz,ny,-forwardY,y,
    fx*ny-forwardY*nx,nz,-fz,z,0,0,0,1)
}
