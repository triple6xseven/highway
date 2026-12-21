// Bounding boxes for consecutive authored Points. Only the invisible prefix
// and suffix may be skipped: keep one draw in the original order, with no
// dynamic index or vertex upload.
const span=8,lanes=6
export function haloBounds({array:points,count}){
  const bounds=new Float32Array(lanes*Math.ceil(count/span))
  for(let i=0,k=0;i<points.length;i+=span*3,k+=lanes){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(let j=i,end=Math.min(i+span*3,points.length);j<end;j+=3){
      const x=points[j],y=points[j+1],z=points[j+2]
      x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z)
      x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z)
    }
    bounds[k]=x0;bounds[k+1]=y0;bounds[k+2]=z0
    bounds[k+3]=x1;bounds[k+4]=y1;bounds[k+5]=z1
  }
  return bounds
}
function within(bounds,i,eye,limit){
  const x=Math.max(0,bounds[i]-eye.x,eye.x-bounds[i+3])
  const y=Math.max(0,bounds[i+1]-eye.y,eye.y-bounds[i+4])
  const z=Math.max(0,bounds[i+2]-eye.z,eye.z-bounds[i+5])
  return x*x+y*y+z*z<=limit
}
// A point sprite expands in screen X/Y only. Reject an eight-point block
// only if even its support vertex is behind the view's near plane.
function behind(bounds,i,n,shift){
  return n.x*bounds[i+(n.x>=0?3:0)]+n.y*bounds[i+(n.y>=0?4:1)]+
    n.z*bounds[i+(n.z>=0?5:2)]+shift<-.5
}
export function trimHalo(geometry,bounds,eye,radius,near=null,offset=null){
  const total=geometry.attributes.position.count
  let start=0,count=total
  // The actual view ranges use radius > 66, the shader's fade start.
  // If a non-driving fixture supplies less, don't infer shader coverage.
  if(radius>66.5){
    const limit=radius*radius
    const n=near?.normal,shift=near?near.constant+n.dot(offset):0
    const sphere=geometry.boundingSphere
    // Most clouds lie entirely on one side. Retain the old distance-only
    // fast path in front, and don't search each block for a cloud behind.
    const facing=near?n.dot(sphere.center)+shift:Infinity
    if(near&&facing+sphere.radius<-.5){
      if(geometry.drawRange.count!==0)geometry.setDrawRange(0,0)
      return false
    }
    const crosses=near&&facing-sphere.radius<-.5
    let first=0,last=bounds.length-lanes
    while(first<=last&&(crosses&&behind(bounds,first,n,shift)||!within(bounds,first,eye,limit)))first+=lanes
    if(first>last)count=0
    else{
      while(first<last&&(crosses&&behind(bounds,last,n,shift)||!within(bounds,last,eye,limit)))last-=lanes
      start=first/lanes*span
      count=Math.min(total,(last/lanes+1)*span)-start
    }
  }
  const previous=geometry.drawRange
  if(previous.start!==start||previous.count!==count)geometry.setDrawRange(start,count)
  return count>0
}
