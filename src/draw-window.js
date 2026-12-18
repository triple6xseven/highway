import {Box3} from 'three'

// A tile may start with a pavement behind the camera and finish with
// hundreds of tower quads beyond the fog. Keep one indexed draw, in its
// original order. Only the invisible prefix and suffix can be skipped.
const stride=64*3
const box=new Box3()
export function indexWindow(geometry,transform=null){
  const pos=geometry.attributes.position.array,indices=geometry.index.array
  const count=Math.min(indices.length,geometry.drawRange.count)
  const bounds=new Float32Array(6*Math.ceil(count/stride))
  for(let i=0,k=0;i<count;i+=stride,k+=6){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    const end=Math.min(i+stride,count)
    for(let j=i;j<end;j++){
      const n=indices[j]*3,x=pos[n],y=pos[n+1],z=pos[n+2]
      if(x<x0)x0=x
      if(y<y0)y0=y
      if(z<z0)z0=z
      if(x>x1)x1=x
      if(y>y1)y1=y
      if(z>z1)z1=z
    }
    box.min.set(x0,y0,z0)
    box.max.set(x1,y1,z1)
    if(transform)box.applyMatrix4(transform)
    box.min.toArray(bounds,k)
    box.max.toArray(bounds,k+3)
  }
  return {bounds,count}
}

function visible(a,i,offset,frustum,eye,limit){
  box.min.set(a[i]-.035,a[i+1]-.035,a[i+2]-.035).add(offset)
  box.max.set(a[i+3]+.035,a[i+4]+.035,a[i+5]+.035).add(offset)
  if(!frustum.intersectsBox(box))return false
  const x=Math.max(0,box.min.x-eye.x,eye.x-box.max.x)
  const y=Math.max(0,box.min.y-eye.y,eye.y-box.max.y)
  const z=Math.max(0,box.min.z-eye.z,eye.z-box.max.z)
  return x*x+y*y+z*z<limit
}
export function drawWindow(geometry,window,offset,frustum,eye,range){
  const {bounds:a,count}=window,limit=range*range
  let first=0,last=a.length-6
  while(first<=last&&!visible(a,first,offset,frustum,eye,limit))first+=6
  while(first<last&&!visible(a,last,offset,frustum,eye,limit))last-=6
  const start=(first/6)*stride
  if(first>last){geometry.setDrawRange(0,0);return false}
  geometry.setDrawRange(start,Math.min(count,(last/6+1)*stride)-start)
  return true
}
