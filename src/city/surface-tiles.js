import {ChangedRows} from './instance-rows.js'
import {nearbyCells} from './window.js'
import * as T from 'three'
import {cell,block,half,tiles,heights,bends,wrap,district} from './atlas.js'

// Interior triangles can grow with distance. Each tile still has one
// vertex per height sample around its perimeter, including at the seam.
const width=block/2
const radius=width/2
const steps=width/cell
const stride=steps+1
const offset=(x,z)=>z*stride+x

function patch(step){
  if(step===0)return new T.PlaneGeometry(width,width).rotateX(-Math.PI*.5)
  const points=[],indices=[],used=new Int16Array(stride*stride).fill(-1)
  function vertex(x,z){
    const i=offset(x,z)
    if(used[i]===-1){
      used[i]=points.length/3
      points.push(x*cell-radius,0,z*cell-radius)
    }
    return used[i]
  }
  for(let z=0;z<steps;z+=step)for(let x=0;x<steps;x+=step){
    const x1=x+step,z1=z+step
    if(step===1||(x&&z&&x1<steps&&z1<steps)){
      const a=vertex(x,z),b=vertex(x,z1),c=vertex(x1,z1),d=vertex(x1,z)
      indices.push(a,b,d,b,c,d)
    }else{
      const center=vertex(x+step/2,z+step/2),ring=[]
      for(let j=z;j<z1;j+=x===0?1:step)ring.push(vertex(x,j))
      for(let i=x;i<x1;i+=z1===steps?1:step)ring.push(vertex(i,z1))
      for(let j=z1;j>z;j-=x1===steps?1:step)ring.push(vertex(x1,j))
      for(let i=x1;i>x;i-=z===0?1:step)ring.push(vertex(i,z))
      for(let i=0;i<ring.length;i++)indices.push(center,ring[i],ring[(i+1)%ring.length])
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  return geo
}

// Store bounds and estimate interpolation error once. Roads inside the
// driving envelope keep the exact grid used by the tyre probes.
function regions(){
  const areas=[]
  const values=new Float32Array(stride*stride)
  function error(step){
    let max=0
    for(let z=0;z<steps;z+=step)for(let x=0;x<steps;x+=step){
      const a=values[offset(x,z)],b=values[offset(x,z+step)]
      const c=values[offset(x+step,z+step)],d=values[offset(x+step,z)]
      for(let j=0;j<=step;j++)for(let i=0;i<=step;i++){
        const w=i/step,h=j/step
        const y=w+h<=1?a+(b-a)*h+(d-a)*w:c+(b-c)*(1-w)+(d-c)*(1-h)
        max=Math.max(max,Math.abs(y-values[offset(x+i,z+j)]))
      }
    }
    return max
  }
  for(let j=0;j<tiles;j+=steps)for(let i=0;i<tiles;i+=steps){
    let low=Infinity,high=-Infinity,curved=false
    const x=i*cell+radius-half,z=j*cell+radius-half
    for(let b=0;b<=steps;b++){
      const row=(j+b)%tiles
      if(Math.abs(x+district)<block*1.5&&bends[row])curved=true
      for(let a=0;a<=steps;a++){
        const height=heights[row*tiles+(i+a)%tiles]
        values[offset(a,b)]=height
        low=Math.min(low,height)
        high=Math.max(high,height)
      }
    }
    const flat=low===high&&!curved
    const full=flat||curved?0:error(2),coarse=flat||curved?0:error(4)
    areas.push({x,z,low,high,flat,curved,full,coarse})
  }
  return areas
}

export function surfaceTiles(scene,material,u,inner){
  const cells=regions()
  const shapes=[0,1,2,4].map(patch)
  // Separate fully opaque ground from the outer dissolve ring. Mobile
  // tile renderers can now skip hidden pavement under buildings and cars.
  const levels=[...shapes,...shapes].map((geometry,i)=>{
    const mesh=new T.InstancedMesh(geometry,i<4?inner:material,cells.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.rows=new ChangedRows(mesh.instanceMatrix)
    mesh.frustumCulled=false
    mesh.renderOrder=i<4?1:2
    scene.add(mesh)
    return mesh
  })
  const nearby=nearbyCells(width)
  const bounds=new T.Box3()
  return (p,frustum,eye)=>{
    for(const mesh of levels)mesh.count=0
    const reach=u.reach.value+radius*1.42
    const solid2=(u.reach.value*.79-.1)**2
    const pixels=u.resolution.value.y
    const tolerance=Math.min(.004,1.42/Math.max(400,pixels))
    for(const index of nearby(p,reach)){
      const region=cells[index]
      const dx=wrap(region.x-p.x),dz=wrap(region.z-p.z)
      const d2=dx*dx+dz*dz
      if(d2>reach*reach)continue
      const x=p.x+dx,z=p.z+dz
      bounds.min.set(x-radius,region.low-.04,z-radius)
      bounds.max.set(x+radius,region.high+.04,z+radius)
      if(!frustum.intersectsBox(bounds))continue
      let level=region.flat?0:1
      if(level&&!region.curved&&d2>113*113){
        const max=(Math.sqrt(d2)-radius)*tolerance
        level=region.coarse<max?3:region.full<max?2:1
      }
      const farX=Math.abs(x-eye.x)+radius,farZ=Math.abs(z-eye.z)+radius
      const farY=Math.max(Math.abs(region.low-eye.y),Math.abs(region.high-eye.y))
      if(farX*farX+farZ*farZ+farY*farY>=solid2)level+=4
      const mesh=levels[level]
      // The grid only translates. Keep the identity basis created by Three.
      const a=mesh.instanceMatrix.array,row=mesh.count++,i=row*16+12
      const wx=Math.fround(x),wz=Math.fround(z)
      if(a[i]===wx&&a[i+2]===wz)continue
      a[i]=wx
      a[i+2]=wz
      mesh.rows.mark(row)
    }
    for(const mesh of levels){
      mesh.visible=mesh.count>0
      mesh.rows.flush()
    }
  }
}
