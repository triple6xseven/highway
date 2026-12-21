import {Box3,Sphere} from 'three'

// A tile may start with a pavement behind the camera and finish with
// hundreds of tower quads beyond the fog. Keep one indexed draw, in its
// original order. Only the invisible prefix and suffix can be skipped.
const stride=64*3
export {stride as packedWindowStride}
const groupStride=8*6
const box=new Box3()
// Nearby triangles in a packed shoulder, building or deck repeatedly index
// the same corners. This fixed scratch belongs only to the synchronous
// bounds scan, not to any completed section or suspended generator.
const seenCorners=new Int32Array(256)
export function indexWindow(geometry,transform=null,extent=null){
  const pos=geometry.attributes.position.array,indices=geometry.index.array
  const count=Math.min(indices.length,geometry.drawRange.count)
  const bounds=new Float32Array(6*Math.ceil(count/stride))
  for(let i=0,k=0;i<count;i+=stride,k+=6){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    const end=Math.min(i+stride,count)
    seenCorners.fill(-1)
    for(let j=i;j<end;j++){
      const id=indices[j],slot=id&255
      // An alias evicts the old corner; it can only cost another exact
      // test. Clear on every group: each camera window owns its bounds.
      if(seenCorners[slot]===id)continue
      seenCorners[slot]=id
      const n=id*3,x=pos[n],y=pos[n+1],z=pos[n+2]
      if(x<x0)x0=x
      if(y<y0)y0=y
      if(z<z0)z0=z
      if(x>x1)x1=x
      if(y>y1)y1=y
      if(z>z1)z1=z
    }
    if(extent){
      const {min,max}=extent
      min.x=Math.min(min.x,x0);min.y=Math.min(min.y,y0);min.z=Math.min(min.z,z0)
      max.x=Math.max(max.x,x1);max.y=Math.max(max.y,y1);max.z=Math.max(max.z,z1)
    }
    if(transform){
      box.min.set(x0,y0,z0);box.max.set(x1,y1,z1)
      box.applyMatrix4(transform)
      box.min.toArray(bounds,k);box.max.toArray(bounds,k+3)
    }else{
      bounds[k]=x0;bounds[k+1]=y0;bounds[k+2]=z0
      bounds[k+3]=x1;bounds[k+4]=y1;bounds[k+5]=z1
    }
  }
  return {bounds,count}
}

export function groupBounds(window,withEnvelope=true){
  const {bounds}=window
  // A coarse union can reject several consecutive windows before their
  // exact tests. It never includes geometry from a different draw.
  const coarse=bounds.length>=2*groupStride?new Float32Array(6*Math.ceil(bounds.length/groupStride)):null
  // Small meshes keep the existing linear/grouped work and no extra data.
  const envelope=withEnvelope&&coarse?.length>=24?bounds.slice(0,6):null
  if(coarse)for(let start=0,k=0;start<bounds.length;start+=groupStride,k+=6){
    const end=Math.min(start+groupStride,bounds.length)
    let x=bounds[start],y=bounds[start+1],z=bounds[start+2]
    let X=bounds[start+3],Y=bounds[start+4],Z=bounds[start+5]
    for(let i=start+6;i<end;i+=6){
      x=Math.min(x,bounds[i]);y=Math.min(y,bounds[i+1]);z=Math.min(z,bounds[i+2])
      X=Math.max(X,bounds[i+3]);Y=Math.max(Y,bounds[i+4]);Z=Math.max(Z,bounds[i+5])
    }
    coarse[k]=x;coarse[k+1]=y;coarse[k+2]=z
    coarse[k+3]=X;coarse[k+4]=Y;coarse[k+5]=Z
    if(envelope){
      envelope[0]=Math.min(envelope[0],x);envelope[1]=Math.min(envelope[1],y);envelope[2]=Math.min(envelope[2],z)
      envelope[3]=Math.max(envelope[3],X);envelope[4]=Math.max(envelope[4],Y);envelope[5]=Math.max(envelope[5],Z)
    }
  }
  if(envelope)window.envelope=envelope
  return coarse
}

// A packed writer indexes all real vertices; any unused lane repeats an
// indexed position. Reuse its exact local window extrema as the sphere's
// box, regardless of how the visibility window is transformed for drawing.
const localBounds=new Box3()
export const packedWindow=(geometry,transform=null,saveBox=false)=>
  packedWindowSteps(geometry,transform,false,saveBox).next().value
export function* packedWindowSteps(geometry,transform=null,sliced=true,saveBox=false){
  const extent=saveBox?(geometry.boundingBox??=new Box3()):sliced?new Box3():localBounds
  extent.makeEmpty()
  const window=indexWindow(geometry,transform,extent)
  if(sliced)yield
  const sphere=geometry.boundingSphere??=new Sphere(),{x,y,z}=extent.getCenter(sphere.center)
  const points=geometry.attributes.position.array
  let radius2=0
  for(let i=0;i<points.length;i+=3){
    const dx=points[i]-x,dy=points[i+1]-y,dz=points[i+2]-z
    radius2=Math.max(radius2,dx*dx+dy*dy+dz*dz)
  }
  sphere.radius=Math.sqrt(radius2)
  // The mountain streamer has a cheap sphere slice after its index scan.
  // City instead groups after its breakable landmarks enlarge leaf bounds.
  if(!saveBox)window.coarse=groupBounds(window)
  return window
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
// Resident spatial windows use the same padded, translated box and the same
// positive vertices as Three's Frustum.intersectsBox. A box beyond the
// fade limit does not need six plane tests or temporary box writes.
function spatialVisible(a,i,offset,frustum,eye,limit){
  const x0=a[i]-.035+offset.x,y0=a[i+1]-.035+offset.y,z0=a[i+2]-.035+offset.z
  const x1=a[i+3]+.035+offset.x,y1=a[i+4]+.035+offset.y,z1=a[i+5]+.035+offset.z
  const dx=Math.max(0,x0-eye.x,eye.x-x1)
  const dy=Math.max(0,y0-eye.y,eye.y-y1)
  const dz=Math.max(0,z0-eye.z,eye.z-z1)
  if(!(dx*dx+dy*dy+dz*dz<limit))return false
  const planes=frustum.planes
  for(let n=0;n<6;n++){
    const {normal,constant}=planes[n]
    const {x,y,z}=normal
    if(x*(x>0?x1:x0)+y*(y>0?y1:y0)+z*(z>0?z1:z0)+constant<0)return false
  }
  return true
}
export const drawSpatialWindow=(geometry,window,offset,frustum,eye,range)=>
  drawWindow(geometry,window,offset,frustum,eye,range,spatialVisible)
export {drawSpatialWindow as drawPassWindow}

export function drawWindow(geometry,window,offset,frustum,eye,range,testBounds=visible){
  const {bounds:a,count,coarse,envelope}=window,limit=range*range
  let first=0,last=a.length-6
  if(coarse){
    // Fully visible ends pay only their original two leaf tests.
    if(!testBounds(a,first,offset,frustum,eye,limit)){
      // Reject a completely hidden piece before searching its coarse
      // groups. The union contains the same bounds and translation, so
      // any surviving groups still use the unchanged exact leaf tests.
      if(envelope&&!testBounds(envelope,0,offset,frustum,eye,limit)){
        geometry.setDrawRange(0,0)
        return false
      }
      first+=6
      while(first<=last){
        const group=Math.floor(first/groupStride)
        const end=Math.min((group+1)*groupStride,a.length)
        if(!testBounds(coarse,group*6,offset,frustum,eye,limit))first=end
        else{
          while(first<end&&!testBounds(a,first,offset,frustum,eye,limit))first+=6
          if(first<end)break
        }
      }
    }
    if(first<last&&!testBounds(a,last,offset,frustum,eye,limit)){
      last-=6
      while(first<last){
        const group=Math.floor(last/groupStride),start=group*groupStride
        if(start>first&&!testBounds(coarse,group*6,offset,frustum,eye,limit))last=start-6
        else{
          const min=Math.max(start,first+6)
          while(last>=min&&!testBounds(a,last,offset,frustum,eye,limit))last-=6
          if(last>=min)break
        }
      }
    }
  }else{
    while(first<=last&&!testBounds(a,first,offset,frustum,eye,limit))first+=6
    while(first<last&&!testBounds(a,last,offset,frustum,eye,limit))last-=6
  }
  const start=(first/6)*stride
  if(first>last){geometry.setDrawRange(0,0);return false}
  geometry.setDrawRange(start,Math.min(count,(last/6+1)*stride)-start)
  return true
}
