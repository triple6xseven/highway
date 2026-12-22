// A small support map for the *equipped geometry*. Positive coordinates
// of an occupied box aren't necessarily on the same roof/bumper (or even
// on the same end of the car). Use the boxes only to reject vertices, then
// take the actual extremal vertex of the surviving cells. No mesh raycasts.
const maps=new WeakMap()
const cell=(value,scale,origin)=>Math.max(0,Math.min(7,(value*scale+origin)|0))
function map(geometry){
  let cache=maps.get(geometry)
  if(cache)return cache
  // Cars have packed, non-interleaved Float32 geometry. An index chain
  // builds all 8³ cells in a single pass, without allocating per vertex.
  const xyz=geometry.getAttribute('position').array,n=xyz.length/3
  const heads=new Int32Array(512).fill(-1),next=new Int32Array(n)
  const box=new Float32Array(512*6),occupied=[]
  for(let i=0,v=0;i<n;i++,v+=3){
    const x=xyz[v],y=xyz[v+1],z=xyz[v+2]
    const id=cell(x,3.4,4)+8*cell(y,4,0)+64*cell(z,1.66,4),k=id*6
    next[i]=heads[id];heads[id]=i
    if(next[i]<0){
      occupied.push(id);box[k]=box[k+1]=x;box[k+2]=box[k+3]=y;box[k+4]=box[k+5]=z
    }else{
      if(x<box[k])box[k]=x;else if(x>box[k+1])box[k+1]=x
      if(y<box[k+2])box[k+2]=y;else if(y>box[k+3])box[k+3]=y
      if(z<box[k+4])box[k+4]=z;else if(z>box[k+5])box[k+5]=z
    }
  }
  cache={xyz,heads,next,box,occupied,vertex:0,x:NaN,y:NaN,z:NaN,value:0}
  maps.set(geometry,cache);return cache
}
function extremum(c,x,y,z){
  if(c.x===x&&c.y===y&&c.z===z)return c.value
  const {xyz,box,occupied,heads,next}=c,ix=x<0?1:0,iy=y<0?3:2,iz=z<0?5:4
  // The last supporting vertex is a very tight initial bound across frames.
  let j=c.vertex,best=x*xyz[j]+y*xyz[j+1]+z*xyz[j+2]
  for(let n=0;n<occupied.length;n++){
    const id=occupied[n],k=id*6
    if(x*box[k+ix]+y*box[k+iy]+z*box[k+iz]>=best)continue
    for(let i=heads[id];i>=0;i=next[i]){
      j=i*3
      const v=x*xyz[j]+y*xyz[j+1]+z*xyz[j+2]
      if(v<best){best=v;c.vertex=j}
    }
  }
  c.x=x;c.y=y;c.z=z;c.value=best
  return best
}

const outlines=new WeakMap()
function wheelOutline(geometry){
  let line=outlines.get(geometry)
  if(line)return line
  const v=geometry.getAttribute('position').array,radii=new Map()
  for(let i=0;i<v.length;i+=3){
    const x=v[i],r2=v[i+1]*v[i+1]+v[i+2]*v[i+2]
    if(r2>(radii.get(x)??-1))radii.set(x,r2)
  }
  // Upper hull of axial position / radius. Interior spokes can never
  // touch first. The same profile serves all four signed wheel instances.
  const h=[]
  for(const x of Array.from(radii.keys()).sort((a,b)=>a-b)){
    const r=Math.sqrt(radii.get(x))
    while(h.length>=4){
      const n=h.length,ax=h[n-4],ay=h[n-3],bx=h[n-2],by=h[n-1]
      if((bx-ax)*(r-by)<(by-ay)*(x-bx))break
      h.length-=2
    }
    h.push(x,r)
  }
  line=new Float64Array(h);outlines.set(geometry,line);return line
}

// Linear distance in the world vertical direction. n = (-gx,1,-gz) is
// deliberately unnormalised; its dot product already has the desired unit.
export function contactLift(model,air,gx,gz,pivot,dx,dz){
  const spring=model.children[0],shape=spring?.children[0]
  if(!shape?.geometry)return pivot
  const r=model.rotation,cy=Math.cos(r.y),sy=Math.sin(r.y)
  // Transform the actual ground plane to root space (yaw, outer pitch,
  // bank), then to the sprung shell. Tyres stay in the unsprung frame.
  const u=-gx*cy+gz*sy,b=-gx*sy-gz*cy,cp=Math.cos(r.x),sp=Math.sin(r.x)
  const v=cp+b*sp,nz=-sp+b*cp,cr=Math.cos(r.z),sr=Math.sin(r.z)
  const nx=u*cr+v*sr,ny=-u*sr+v*cr
  const q=spring.rotation,cq=Math.cos(q.x),sq=Math.sin(q.x),ca=Math.cos(q.z),sa=Math.sin(q.z)
  const vy=ny*cq+nz*sq,X=nx*ca+vy*sa,Y=-nx*sa+vy*ca,Z=-ny*sq+nz*cq
  let bottom=extremum(map(shape.geometry),X,Y,Z)+ny*spring.position.y+Y*shape.position.y
  // Wheel profile is rotationally symmetric around its shaft, to within
  // the 36-facet tread. Use its outside tyre and rim shoulders as bodies
  // of revolution: 4 analytic supports even for multi-spoke/high-detail wheels.
  const rims=model.userData.wheels
  if(rims?.length){
    const normal2=nx*nx+ny*ny+nz*nz,line=wheelOutline(model.children[2].geometry)
    for(const w of rims){
      const m=w.matrix.elements,ax=nx*m[0]+ny*m[1]+nz*m[2]
      const radial=Math.sqrt(Math.max(0,normal2-(ax/w.scale.x)**2))
      let axial=Infinity
      for(let i=0;i<line.length;i+=2)axial=Math.min(axial,line[i]*ax-line[i+1]*radial)
      bottom=Math.min(bottom,nx*w.position.x+ny*w.position.y+nz*w.position.z+axial)
    }
  }
  // The CG pivot also moved the model sideways/forward on a sloping
  // road. Displace *vertically* only by any remaining penetration.
  return Math.max(pivot,gx*dx+gz*dz-air-bottom)
}
