// The ground trunks are convex nine-sided frusta. The crowns, caps and
// hanging lights of Little Giant Wood are decorative, not flat platforms.
const n=9
const tree=Object.freeze({base:4.6,tip:2.5,lift:0,n})
const mushroom=Object.freeze({base:4.4,tip:2.8,lift:5,n})
export const canopyStemRadius=Math.max(tree.base,mushroom.base)
export const canopyStem=b=>b.serial%3===0?tree:mushroom
export const canopyStemHeight=(b,s)=>b.top-(b.y+6)+s.lift
const step=Math.PI*2/n,apothem=Math.cos(step*.5)
const directions=offset=>Array.from({length:n},(_,i)=>[
  Math.cos(step*(i+offset)),Math.sin(step*(i+offset))
])
const points=directions(0),faces=directions(.5)

function stemRadius(s,h,y){return s.base+(s.tip-s.base)*Math.max(0,Math.min(1,y/h))}
export function inCanopyStem(b,x,y,z,margin){
  const stem=canopyStem(b),h=canopyStemHeight(b,stem),up=y-b.y
  if(up<=0||up>=h)return false
  const r=stemRadius(stem,h,up)*apothem+margin
  return faces.every(([nx,nz])=>nx*x+nz*z<r)
}

// Clip once against the same painted faces, with near-plane clearance.
export function canopyBoom(b,x,y,z,dx,dy,dz,limit,pad){
  const s=canopyStem(b),h=canopyStemHeight(b,s),up=y-b.y,vertical=.28
  let first=0,last=limit
  if(Math.abs(dy)<1e-8){
    if(up< -vertical||up>h+vertical)return limit
  }else{
    const a=(-vertical-up)/dy,c=(h+vertical-up)/dy
    first=Math.max(first,Math.min(a,c));last=Math.min(last,Math.max(a,c))
    if(first>=last)return limit
  }
  const slope=(s.tip-s.base)/h*apothem
  const support=apothem*s.base+slope*up+Math.abs(slope)*vertical+pad
  for(const [nx,nz] of faces){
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

// Check the face normals of both hulls. The stem gets narrower upward, so
// the lowest slice intersecting the chassis gives its support envelope.
export function canopyContact(out,b,bottom,x,z,s,c,length,width,radius){
  const stem=canopyStem(b),h=canopyStemHeight(b,stem),up=bottom-b.y
  if(up>=h-.035)return false
  const r=stemRadius(stem,h,up)
  out.depth=Infinity
  for(const [nx,nz] of faces){
    // Opposite each face on an odd regular polygon is a vertex.
    if(!project(out,r,x,z,s,c,length,width,radius,nx,nz,-1,apothem))return false
  }
  let minF=Infinity,maxF=-Infinity,minR=Infinity,maxR=-Infinity
  for(const [nx,nz] of points){
    const f=s*nx-c*nz,a=c*nx+s*nz
    minF=Math.min(minF,f);maxF=Math.max(maxF,f);minR=Math.min(minR,a);maxR=Math.max(maxR,a)
  }
  return project(out,r,x,z,s,c,length,width,radius,s,-c,minF,maxF)&&
    project(out,r,x,z,s,c,length,width,radius,c,s,minR,maxR)
}
