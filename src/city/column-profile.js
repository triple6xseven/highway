// Regular, upright columns are painted as linearly tapered frusta. A single
// set of support planes serves the camera ray, chassis and point checks.
export function columnShape(n){
  const step=Math.PI*2/n,apothem=Math.cos(step*.5)
  const directions=offset=>Array.from({length:n},(_,i)=>[
    Math.cos(step*(i+offset)),Math.sin(step*(i+offset))
  ])
  return {points:directions(0),faces:directions(.5),apothem,opposite:n%2?-1:-apothem}
}
const radiusAt=(h,base,tip,y)=>base+(tip-base)*Math.max(0,Math.min(1,y/h))
export function inColumn(shape,h,base,tip,x,y,z,margin){
  if(y<=0||y>=h)return false
  const r=radiusAt(h,base,tip,y)*shape.apothem+margin
  return shape.faces.every(([nx,nz])=>nx*x+nz*z<r)
}

// Clip once against the same painted faces, with near-plane clearance.
export function columnBoom(shape,h,base,tip,x,y,z,dx,dy,dz,limit,pad){
  const vertical=.28
  let first=0,last=limit
  if(Math.abs(dy)<1e-8){
    if(y< -vertical||y>h+vertical)return limit
  }else{
    const a=(-vertical-y)/dy,c=(h+vertical-y)/dy
    first=Math.max(first,Math.min(a,c));last=Math.min(last,Math.max(a,c))
    if(first>=last)return limit
  }
  const slope=(tip-base)/h*shape.apothem
  const support=shape.apothem*base+slope*y+Math.abs(slope)*vertical+pad
  for(const [nx,nz] of shape.faces){
    const gap=support-nx*x-nz*z,speed=nx*dx+nz*dz-slope*dy
    if(Math.abs(speed)<1e-8){if(gap<0)return limit}
    else if(speed>0)last=Math.min(last,gap/speed)
    else first=Math.max(first,gap/speed)
    if(first>=last)return limit
  }
  return first
}

function project(out,r,x,z,s,c,length,width,radius,nx,nz,min,max){
  const extent=length*Math.abs(s*nx-c*nz)+width*Math.abs(c*nx+s*nz)+radius
  const u=x*nx+z*nz
  const ahead=r*max+extent-u,behind=u+extent-r*min
  if(ahead<=0||behind<=0)return false
  if(ahead<out.depth){out.depth=ahead;out.nx=nx;out.nz=nz}
  if(behind<out.depth){out.depth=behind;out.nx=-nx;out.nz=-nz}
  return true
}

// The lowest overlapping slice is widest. A regular polygon's opposite
// support is a vertex for odd polygons and another face for even ones.
export function columnContact(out,shape,h,base,tip,y,x,z,s,c,length,width,radius){
  if(y>=h-.035)return false
  const r=radiusAt(h,base,tip,y)
  out.depth=Infinity
  for(const [nx,nz] of shape.faces){
    if(!project(out,r,x,z,s,c,length,width,radius,nx,nz,shape.opposite,shape.apothem))return false
  }
  let minF=Infinity,maxF=-Infinity,minR=Infinity,maxR=-Infinity
  for(const [nx,nz] of shape.points){
    const f=s*nx-c*nz,a=c*nx+s*nz
    minF=Math.min(minF,f);maxF=Math.max(maxF,f);minR=Math.min(minR,a);maxR=Math.max(maxR,a)
  }
  return project(out,r,x,z,s,c,length,width,radius,s,-c,minF,maxF)&&
    project(out,r,x,z,s,c,length,width,radius,c,s,minR,maxR)
}
