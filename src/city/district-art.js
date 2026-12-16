import * as T from 'three'
import {block,elevation,hash,wrap} from './atlas.js'
import {Geometry} from './blocks-view.js'

const ivory=0xbcb2ca,steel=0x342b52,smoke=0x21182f,mint=0x62ffe5
const lemon=0xffca74,rose=0xff6fae,blue=0x7d99ff
const tau=Math.PI*2

function rib(mesh,a,b,r,color,mode=0){
  const [x,y,z]=a,[X,Y,Z]=b
  const dx=X-x,dy=Y-y,dz=Z-z
  const norm=r/Math.hypot(dx,dy,dz)
  const ox=norm*(Math.abs(dx)>Math.abs(dz)?dy:0),oy=-norm*(Math.abs(dx)>Math.abs(dz)?dx:dz)
  const oz=norm*(Math.abs(dx)>Math.abs(dz)?0:dy)
  const f=(v,s)=>[v[0]+ox*s,v[1]+oy*s,v[2]+oz*s]
  mesh.quad(f(a,-1),f(b,-1),f(b,1),f(a,1),color,mode)
  const k=[0,0,r],lift=v=>[v[0]+k[0],v[1]+k[1],v[2]+k[2]]
  mesh.quad(a,b,lift(b),lift(a),color,mode)
}
function arc(mesh,x,y,z,rx,ry,color,width,segments=16,mode=2){
  const point=(j,r)=>[x+(rx+r)*Math.cos(j*tau/segments),y+(ry+r)*Math.sin(j*tau/segments),z]
  for(let i=0;i<segments;i++)mesh.quad(point(i,-width),point(i+1,-width),point(i+1,width),point(i,width),color,mode)
}

// Landmark geometry belongs to its street tile. The open span and all
// tall suspension pieces sit outside the vehicle envelope.
function promenade(mesh,c){
  const wet=Math.abs(c.x)<352&&(c.z<-290||c.z>770)
  const light=wet?mint:c.walk<.39?lemon:c.walk<.66?rose:blue
  const p=(x,z,h)=>[c.x+x,elevation(c.x+x,c.z+z)+h,c.z+z]
  const slab=(x,z,w,d,color,h=.075,k=4)=>mesh.quad(p(x,z,h),p(x+w,z,h),p(x+w,z+d,h),p(x,z+d,h),color,k)
  for(let i=-3;i<3;i++)for(let j=-3;j<3;j++){
    const shade=(i+j)%2?0x63536a:0x493956
    slab(i*4,j*4,3.94,3.94,wet?0x204862:shade)
  }
  for(const s of [-1,1]){
    slab(-11,s*11,22,.12,light,.12,2)
    slab(s*11,-11,.12,22,light,.12,2)
    for(let i=0;i<9;i++){
      const n=s*(14+i*4)
      if(c.walk<.7)slab(-2.2,n-2,4.4,3.9,i%2?steel:smoke)
      else slab(n-2,-2.2,3.9,4.4,i%2?steel:smoke)
    }
  }
}
export function districtArt(mesh,tile){
  if(tile.walk!==undefined)promenade(mesh,tile)
  const here=(x,z)=>Math.abs(x-tile.x+.001)<block*.5&&Math.abs(z-tile.z+.001)<block*.5
  for(const z of [166,62,-318])if(here(480,z)){
    const y=elevation(480,z),tint=z>100?mint:rose
    for(const s of [-1,1]){
      const x=480+s*13.9
      mesh.box(x,elevation(x,z)-.12,z,3.0,.62,3.3,steel,4)
      // Broad stone piers and their split neon spine.
      rib(mesh,[x,y+.32,z],[480+s*11.6,y+11.9,z],.56,ivory)
      rib(mesh,[x+s*.2,y+.46,z+.21],[480+s*11.8,y+12.0,z+.21],.081,tint,2)
      rib(mesh,[480+s*11.6,y+11.9,z],[480+s*6.28,y+15.2,z],.45,steel)
      rib(mesh,[480+s*6.28,y+15.2,z],[480+s*1.1,y+15.2,z],.31,ivory)
      for(let j=0;j<4;j++)rib(mesh,[480+s*(8.0+j*1.05),y+14.28,z],
        [480+s*(5.8+j*1.14),y+12.16,z],.036,tint,2)
      mesh.glow(x,y+5.9,z,tint,5.3)
      mesh.brush(x,z,4.2,5.9,s>0?2:1,.71)
    }
    mesh.box(480,y+11.57,z,23.1,.20,.47,steel)
    arc(mesh,480,y+13.3,z,.98,1.58,tint,.083,12)
    arc(mesh,480,y+13.3,z,.72,1.26,lemon,.036,10)
    for(const s of [-1,1]){
      mesh.box(480+s*2.0,y+11.59,z,.055,2.13,.052,steel)
      mesh.box(480+s*2.0,y+11.38,z,.28,.22,.29,lemon,2)
    }
    mesh.glow(480,y+13.1,z,tint,7.5)
  }
  for(const [x,z,r] of [[-88,50,12],[92,55,11],[64,-76,10],[-58,-114,9],[120,29,8]]){
    if(!here(x,z))continue
    const base=elevation(x,z)
    // Octagonal bands, inlaid paving and a cool blue pool below the rings.
    for(let i=0;i<12;i++){
      const a=i*tau/12,b=(i+1)*tau/12
      const pt=(angle,rad,y)=>[x+rad*Math.cos(angle),base+y,z+rad*Math.sin(angle)]
      mesh.quad(pt(a,r,0),pt(b,r,0),pt(b,r,.36),pt(a,r,.36),steel,4)
      mesh.quad(pt(a,r,.36),pt(b,r,.36),pt(b,r-.68,.36),pt(a,r-.68,.36),ivory)
      mesh.quad(pt(a,r-.69,.337),pt(b,r-.69,.337),pt(b,.35,.29),pt(a,.35,.29),0x357c9c,7)
      if(i%3===0){
        const p=pt(a,r-.69,.36)
        mesh.box(p[0],p[1],p[2],.37,2.4,.37,steel)
        mesh.box(p[0],p[1]+2.33,p[2],.74,.19,.74,lemon,2)
        mesh.glow(p[0],p[1]+2.54,p[2],lemon,3.4)
      }
    }
    mesh.box(x,base+.24,z,.79,4.3,.79,smoke,4)
    for(const i of [0,1,2])arc(mesh,x,base+4.4+i*1.26,z,2.15+i*.61,1.22+i*.68,i%2?mint:lemon,.08,18)
    mesh.glow(x,base+4.7,z,mint,8.2)
    mesh.brush(x,z,r,r,2,.77)
  }
  // Signal East uses folded relay fins. The reef has freestanding
  // antennae beyond the shoulder that pick up its existing blue light.
  for(const [x,z,height,ink] of [[454,-360,15,rose],[507,-360,12,mint],[453,-470,11,rose],
    [-24,-395,10,mint],[25,-450,13,blue],[-25,-505,8,mint]]){
    if(!here(x,z))continue
    const base=elevation(x,z)
    mesh.box(x,base-.12,z,3.8,.53,3.8,steel,4)
    for(const side of [-1,1]){
      const root=[x+side*1.58,base+.38,z]
      const tip=[x+side*.37,base+height,z+side*.91]
      rib(mesh,root,tip,.21,ivory)
      rib(mesh,[root[0],root[1],root[2]+.32],[tip[0],tip[1],tip[2]+.32],.062,ink,2)
      mesh.quad(root,tip,[x+side*2.7,base+height*.63,z+side*1.65],
        [x+side*2.2,base+height*.34,z+side*1.17],steel,4)
    }
    arc(mesh,x,base+height*.77,z,.84,1.63,ink,.055,12)
    mesh.glow(x,base+height*.79,z,ink,5.1)
    mesh.brush(x,z,4.2,4.4,ink===rose?1:2,.77)
  }
  // Pressure locks mark the entrances to the suspended reef. The
  // openings are large enough for traffic and never act as colliders.
  for(const z of [-290,770])if(here(0,z)){
    const ground=elevation(0,z)
    for(const side of [-1,1]){
      const x=side*12.7,y=elevation(x,z)
      mesh.box(x,y-.18,z,3.8,.68,4.7,steel,4)
      mesh.box(x,y+.44,z,2.1,8.75,2.62,ivory,4)
      mesh.box(x-side*.95,y+.82,z+.43,.23,8.10,.77,mint,2)
      rib(mesh,[x,y+8.8,z],[side*7.7,ground+12.6,z],.41,ivory)
      rib(mesh,[x,y+8.5,z+.42],[side*7.7,ground+12.3,z+.42],.105,mint,2)
      mesh.box(x,y+3.1,z+.02,2.44,.34,2.91,steel)
      mesh.glow(x,y+5.9,z,mint,7)
      mesh.brush(x,z,7,9,2,.81)
    }
    mesh.box(0,ground+12.22,z,15.9,.75,1.26,steel)
    mesh.box(0,ground+11.92,z+.37,15.7,.085,.19,mint,2)
    arc(mesh,0,ground+12.46,z+.72,1.17,1.17,mint,.086,16)
    arc(mesh,0,ground+12.46,z+.74,.84,.84,lemon,.031,16)
  }
  // The train guideway runs across the north face of the glass district.
  const railZ=182
  if(Math.abs(tile.z-railZ)<60&&tile.x>=300&&tile.x<=660){
    const x=tile.x
    mesh.box(x,20.1,railZ,120,.57,5.25,steel)
    for(const s of [-1,1]){
      mesh.box(x,20.69,railZ+s*2.39,120,.07,.08,blue,2)
      const xx=x+s*35
      const y=elevation(xx,railZ)
      mesh.box(xx,y-.3,railZ,1.38,20.48-y,1.65,ivory,4)
      mesh.box(xx,18.42,railZ,3.7,1.45,2.73,steel)
    }
  }
  // Twilight kiosks and fabric shades inside the pedestrian corners.
  const tag=tile.x*7+tile.z
  const x=tile.x+30,z=tile.z-32
  if(hash(tag)>.80&&tile.x>0&&tile.z<310&&tile.z> -495&&tile.solids.every(b=>Math.abs(x-b.x)>b.w*.5+4||Math.abs(z-b.z)>b.d*.5+3)){
    const y=elevation(x,z)
    for(const dx of [-3.6,3.6])for(const dz of [-2.7,2.7])mesh.box(x+dx,y,z+dz,.17,3.05,.17,steel)
    for(let i=0;i<8;i++){
      const a=x-3.68+i*.92,b=a+.92
      mesh.quad([a,y+2.96,z+2.95],[b,y+2.96,z+2.95],[b,y+3.46,z],[a,y+3.46,z],i%2?rose:ivory)
      mesh.quad([a,y+3.46,z],[b,y+3.46,z],[b,y+3.01,z-2.95],[a,y+3.01,z-2.95],i%2?rose:ivory)
    }
    mesh.box(x,y+.07,z,6.6,.91,1.52,smoke,4)
    mesh.box(x,y+.99,z,6.9,.12,1.71,ivory)
    for(let i=0;i<9;i++)mesh.box(x-2.85+i*.71,y+1.12,z,.36,.19+hash(i+tag)*.34,.4,[lemon,rose,mint][i%3],2)
    mesh.glow(x,y+2.7,z,lemon,5.8)
    mesh.brush(x,z,7,5,3,.74)
  }
}

export function cityShuttle(scene,material){
  const geometry=new Geometry()
  const z=0
  geometry.box(0,0,z,9.7,.55,2.05,steel)
  geometry.box(0,.52,z,9.3,1.65,2.30,ivory)
  geometry.box(0,2.17,z,8.49,.14,2.12,steel)
  for(const side of [-1,1]){
    geometry.box(0,.88,side*1.16,9.19,.078,.04,side>0?mint:rose,2)
    for(let i=0;i<9;i++){
      const x=(i-4)*.96
      geometry.box(x,1.16,side*1.161,.77,.71,.026,smoke)
      geometry.box(x,1.23,side*1.178,.65,.49,.022,i%3?lemon:blue,2)
    }
    geometry.box(side*4.68,1.14,0,.033,.81,1.61,smoke,4)
    for(const xx of [-.68,.68])geometry.box(side*4.847,.68,xx,.051,.14,.29,side>0?lemon:rose,2)
  }
  const car=new T.InstancedMesh(geometry.finish(),material,4)
  car.frustumCulled=false
  car.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(car)
  const matrix=new T.Matrix4()
  return (g,eco)=>{
    const p=g.player,z=p.z+wrap(182-p.z)
    const close=Math.abs(z-p.z)<245&&Math.abs(wrap(480-p.x))<290
    car.visible=close
    if(!close)return
    car.count=0
    const t=g.time%48
    for(let i=0;i<(eco?2:4);i++){
      const phase=(t/48+i*.34)%1
      const direction=i%2?1:-1
      const x0=480+direction*(phase-.5)*460
      const hide=Math.min(1,phase*18,(1-phase)*18)
      matrix.makeScale(hide,hide,hide).setPosition(p.x+wrap(x0-p.x),20.78,z+direction*1.35)
      car.setMatrixAt(car.count++,matrix)
    }
    car.instanceMatrix.needsUpdate=true
  }
}
