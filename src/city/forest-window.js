// The old per-tree frustum test accepts a centre whose signed distance is
// >= -16 for all six planes. Preclassify the range of centre distances in
// one periodic image. Uncertain planes still test each centre verbatim.
export const treeRadius=16
export function forestPlaneMask(bounds,sx,sz,planes){
  const {min,max}=bounds
  const x0=min.x-sx,x1=max.x-sx,z0=min.z-sz,z1=max.z-sz
  const pad=.0001  // wider than round-off translating local city coordinates
  let mask=0
  for(let j=0;j<6;j++){
    const {normal,constant}=planes[j],{x,y,z}=normal
    if(x*(x>0?x1:x0)+y*(y>0?max.y:min.y)+z*(z>0?z1:z0)+constant < -treeRadius-pad)return -1
    if(x*(x>0?x0:x1)+y*(y>0?min.y:max.y)+z*(z>0?z0:z1)+constant < -treeRadius+pad)mask|=1<<j
  }
  return mask
}
