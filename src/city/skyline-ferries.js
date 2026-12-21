import * as T from 'three'
import {size,wrap} from './grid.js'
import {ChangedRows} from './instance-rows.js'
import {Geometry} from './prop-geometry.js'

const tau=2*Math.PI
// The routes sit above vegetation and the roofline, not in the traffic
// graph. One broad bend stays framed from each district's road or lookout.
export const ferryRoutes=Object.freeze([
  ['opal',-837,-79,42,159,102,.54,1.3,124,0x93f6e5],
  ['lyra',-370,678,82,153,100,-.19,2.2,137,0xffcb8b],
  ['tape',40,666,43,184,111,.43,2.6,151,0xffa4c1],
  ['moonchalk',755,1010,54,110,45,.25,2,117,0xc0d7ff]
].map(([id,x,z,y,rx,rz,angle,phase,period,ink])=>Object.freeze({
  id,x,z,y,rx,rz,cs:Math.cos(angle),sn:Math.sin(angle),phase,period,ink,span:Math.max(rx,rz)
})))

export function ferryPose(route,time,out){
  const {x,z,y,rx,rz,cs,sn,phase,period}=route
  const turn=phase+tau*(time%period)/period
  const c=Math.cos(turn),s=Math.sin(turn)
  const a=rx*c,b=rz*s
  const dx=-rx*s,dz=rz*c
  out.x=x+a*cs-b*sn
  out.y=y+1.5*Math.sin(turn*2)
  out.z=z+a*sn+b*cs
  out.yaw=Math.atan2(-dx*sn-dz*cs,dx*cs-dz*sn)
  return out
}

function hull(){
  const m=new Geometry(),night=0x2a233e,clay=0x796688,white=0xeccedd
  const canopy=0x201c33,steel=0x56496a,emissive=0xffffff
  // Local +X is the bow. Broad shoulders, a raked bridge and two lifting
  // nacelles give the freight silhouette a profile unlike the city train.
  const profile=[[-2.8,-1.62],[-5.7,-.57],[-5.75,.61],[-3.72,1.39],
    [3.72,1.39],[5.75,.61],[5.7,-.57],[2.8,-1.62]]
  const section=(x,w,h)=>profile.map(([z,y])=>[x,y*h,z*w])
  const rings=[section(-13.1,.55,.72),section(-9.8,1,1),section(8.7,1,1),section(14.2,.51,.75)]
  for(let i=1;i<rings.length;i++)for(let j=0;j<8;j++){
    const a=rings[i-1],b=rings[i],k=(j+1)%8
    m.quad(a[j],a[k],b[k],b[j],j===3?white:j===0||j===6||j===7?night:clay)
  }
  for(const a of [rings[0],rings[3]])for(let j=0;j<3;j++)
    m.quad(a[j],a[j+1],a[6-j],a[7-j],j===1?steel:night)
  const back=[[-4.8,1.38,-2.62],[-3.9,3.54,-2.2],[-3.9,3.54,2.2],[-4.8,1.38,2.62]]
  const fore=[[8.4,1.38,-2.62],[6.36,3.54,-2.2],[6.36,3.54,2.2],[8.4,1.38,2.62]]
  m.quad(fore[0],fore[1],fore[2],fore[3],canopy)
  m.quad(back[1],fore[1],fore[2],back[2],white)
  m.quad(back[0],back[1],back[2],back[3],steel)
  m.box(5.3,3.52,0,2.1,.68,.94,steel)
  for(const side of [-1,1]){
    const a=side<0?0:3,b=side<0?1:2
    m.quad(back[a],fore[a],fore[b],back[b],canopy)
    const panel=(x,y,w,h,z,col,kind)=>m.quad([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],col,kind)
    for(let i=0;i<4;i++)panel(-2.87+i*2.15,2.08,1.6,.59,side*2.51,emissive,2)
    // Set emissive strips just proud of the opaque skin. No halo,
    // blinks or translucent sheets competing with the skyline.
    panel(-7.52,-.003,14.18,.34,side*5.79,emissive,2)
    m.box(-4.2,-1.44,side*5.94,12.9,1.11,2.16,night)
    panel(-8.88,-1.23,9.15,.39,side*7.04,emissive,2)
    m.box(-10.49,-1.23,side*5.94,.27,.54,1.39,emissive,2)
  }
  return m.finish()
}

export const maxVisibleFerries=2
export function makeSkylineFerries(scene,material){
  const body=hull(),mesh=new T.InstancedMesh(body,material,maxVisibleFerries)
  body.computeBoundingSphere()
  const b=body.boundingSphere,bounds=new T.Sphere(new T.Vector3(),b.radius+b.center.length())
  const {radius}=bounds
  const matrix=new T.Matrix4(),ink=new T.Color(),pose={}
  mesh.name='Skyline service ferries'
  mesh.visible=mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,ink)
  const colors=new ChangedRows(mesh.instanceColor)
  const previous=Array.from({length:maxVisibleFerries},()=>({}))
  scene.add(mesh)
  return (g,eye,frustum,eco,reduced)=>{
    mesh.count=0
    // Low-effects mode and the enclosed ocean keep the old draw budget.
    if(!eco&&material.uniforms.abyss.value<.32){
      const limit=material.uniforms.reach.value+radius
      const time=reduced?0:g.time
      let touched=false
      for(const route of ferryRoutes){
        const {x,z,span}=route,r=limit+span
        if(Math.abs(wrap(x-eye.x))>r||Math.abs(wrap(z-eye.z))>r)continue
        ferryPose(route,time,pose)
        const X=pose.x+size*Math.round((eye.x-pose.x)/size),Z=pose.z+size*Math.round((eye.z-pose.z)/size)
        const dx=X-eye.x,dy=pose.y-eye.y,dz=Z-eye.z
        if(dx*dx+dy*dy+dz*dz>limit*limit)continue
        bounds.center.set(X,pose.y,Z)
        if(!frustum.intersectsSphere(bounds))continue
        const row=mesh.count++,last=previous[row]
        // Reduced motion holds each craft at an authored point. Don't
        // reupload unchanged rows while the camera remains on the same side.
        if(last.route!==route||last.time!==time||last.x!==X||last.z!==Z){
          matrix.makeRotationY(pose.yaw).setPosition(X,pose.y,Z)
          mesh.setMatrixAt(row,matrix)
          touched=true
        }
        if(last.route!==route){
          ink.setHex(route.ink,T.LinearSRGBColorSpace)
          mesh.setColorAt(row,ink)
          colors.mark(row)
        }
        last.route=route;last.time=time;last.x=X;last.z=Z
        if(mesh.count===maxVisibleFerries)break
      }
      if(touched){
        const attr=mesh.instanceMatrix
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*attr.itemSize)
        attr.needsUpdate=true
      }
      colors.flush()
    }
    mesh.visible=mesh.count>0
  }
}
