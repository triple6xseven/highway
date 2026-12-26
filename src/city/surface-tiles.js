import {shareCityBake} from './immutable-bake.js'
import {ChangedRows} from './instance-rows.js'
import * as T from 'three'
import {cell,block,size,half,tiles,heights,bends,wrap,district} from './atlas.js'

// Interior triangles can grow with distance. Each tile still has one
// vertex per height sample around its perimeter, including at the seam.
const width=block/2
const radius=width/2
const columns=size/width
const steps=width/cell
const stride=steps+1
const offset=(x,z)=>z*stride+x
// Uncertain plane distances (metres) retain the original exact box test.
const clipGuard=1e-5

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
export function* terrainRegionSteps(sliced=true){
  const areas=[]
  const values=new Float32Array(stride*stride)
  function error(step){
    let max=0
    // The only strides are 2 and 4; reciprocals and the diagonal split
    // are exact. Hoist each row's identical interpolation terms.
    const unit=1/step
    for(let z=0;z<steps;z+=step)for(let x=0;x<steps;x+=step){
      const index=z*stride+x,last=index+step*stride
      const a=values[index],b=values[last]
      const c=values[last+step],d=values[index+step]
      const leftX=d-a,rightX=b-c
      for(let j=0;j<=step;j++){
        const row=index+j*stride,split=step-j,h=j*unit
        const base=a+(b-a)*h,tail=(d-c)*(1-h)
        let i=0
        for(;i<=split;i++){
          const delta=Math.abs(base+leftX*(i*unit)-values[row+i])
          if(delta>max)max=delta
        }
        for(;i<=step;i++){
          const delta=Math.abs(c+rightX*(1-i*unit)+tail-values[row+i])
          if(delta>max)max=delta
        }
      }
    }
    return max
  }
  for(let j=0;j<tiles;j+=steps){
    for(let i=0;i<tiles;i+=steps){
      let low=Infinity,high=-Infinity,curved=false
      const x=i*cell+radius-half,z=j*cell+radius-half
      const bend=Math.abs(x+district)<block*1.5
      // Rows are contiguous. Only the last vertex of the last cell wraps.
      const wrapX=i+steps===tiles,end=(wrapX?steps:stride)
      for(let b=0;b<=steps;b++){
        const row=(j+b)%tiles,start=row*tiles+i,target=b*stride
        if(bend&&bends[row])curved=true
        for(let a=0;a<end;a++){
          const height=heights[start+a]
          values[target+a]=height
          low=Math.min(low,height)
          high=Math.max(high,height)
        }
        if(wrapX){
          const height=heights[row*tiles]
          values[target+steps]=height
          low=Math.min(low,height)
          high=Math.max(high,height)
        }
      }
      const flat=low===high&&!curved
      const full=flat||curved?0:error(2),coarse=flat||curved?0:error(4)
      areas.push({x,z,low,high,flat,curved,full,coarse})
    }
    if(sliced)yield
  }
  return areas
}

export function surfaceTiles(scene,material,u,inner){
  return surfaceTileSteps(scene,material,u,inner,false).next().value
}
const sharedRegions=shareCityBake(terrainRegionSteps)

export function* surfaceTileSteps(scene,material,u,inner,sliced=true){
  const cells=yield* sharedRegions(sliced)
  const shapes=[0,1,2,4].map(patch)
  // A tile appears at most once in the wrapped scan. Each material's flat
  // bin only needs flat tiles, full detail needs only nonflat tiles, and
  // the two simplified bins can never contain curved tiles.
  let flat=0,simplified=0
  const rowY=new Float64Array(columns*2)
  for(let row=0;row<columns;row++){
    let lo=Infinity,hi=-Infinity
    for(let i=row*columns,end=i+columns;i<end;i++){
      const c=cells[i]
      lo=Math.min(lo,c.low);hi=Math.max(hi,c.high)
      if(c.flat)flat++
      else if(!c.curved)simplified++
    }
    rowY[row*2]=lo-.04;rowY[row*2+1]=hi+.04
  }
  const capacities=[flat,cells.length-flat,simplified,simplified]
  // Separate fully opaque ground from the outer dissolve ring. Mobile
  // tile renderers can now skip hidden pavement under buildings and cars.
  // The terrain has only two instance degrees of freedom: world X/Z.
  // Opaque/dissolve bins share the same immutable patch vertices/indices,
  // but each owns its offsets and pending upload span.
  const levels=[...shapes,...shapes].map((shape,i)=>{
    const geometry=new T.InstancedBufferGeometry()
    geometry.setAttribute('position',shape.attributes.position)
    geometry.setIndex(shape.index)
    const offsets=new T.InstancedBufferAttribute(new Float32Array(capacities[i%4]*2),2)
    offsets.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('tileOrigin',offsets)
    geometry.instanceCount=0
    const mesh=new T.Mesh(geometry,i<4?inner:material)
    mesh.frustumCulled=false
    mesh.renderOrder=i<4?1:2
    scene.add(mesh)
    return {mesh,geometry,offsets,rows:new ChangedRows(offsets)}
  })
  // The terrain search is a Cartesian square. Do shortest-image maths
  // once per column and row, not once per candidate tile. Keep the same
  // wrapped row-major order so instance indices and partial uploads stay
  // unchanged as the car crosses the seam.
  const axis=()=>({ids:new Uint8Array(columns),origins:new Float64Array(columns),squared:new Float64Array(columns)})
  const horizontal=axis(),vertical=axis(),bounds=new T.Box3()
  function span(p,start,end,axis){
    const base=Math.floor((p+half)/width),{ids,origins,squared}=axis
    for(let i=start,j=0;i<end;i++,j++){
      const id=((base+i)%columns+columns)%columns
      const d=wrap(id*width+radius-half-p)
      ids[j]=id;origins[j]=p+d;squared[j]=d*d
    }
  }
  function draw(p,frustum,eye){
    for(const bin of levels)bin.geometry.instanceCount=0
    const reach=u.reach.value+radius*1.42
    const reach2=reach*reach,solid2=(u.reach.value*.79-.1)**2
    const pixels=u.resolution.value.y
    const tolerance=Math.min(.004,1.42/Math.max(400,pixels))
    const r=Math.ceil(reach/width+.5),end=Math.min(r+1,columns-r),count=end+r
    span(p.x,-r,end,horizontal)
    span(p.z,-r,end,vertical)
    const planes=frustum.intersectsBox===T.Frustum.prototype.intersectsBox?frustum.planes:null
    for(let row=0;row<count;row++){
      const dz2=vertical.squared[row]
      if(dz2>reach2)continue
      const z=vertical.origins[row],rowId=vertical.ids[row],base=rowId*columns
      // For a fixed row the box's furthest corner is linear in x.
      // Bound the unknown tile height with the row extrema. The outer
      // interval cannot miss a visible cell; in the inner interval
      // *every* possible height passes. Exact Three tests settle the rim.
      let outerLo=-Infinity,outerHi=Infinity,innerLo=Infinity,innerHi=-Infinity
      if(planes){
        innerLo=-Infinity;innerHi=Infinity
        const y0=rowY[2*rowId],y1=rowY[2*rowId+1]
        for(let i=0;i<6;i++){
          const {normal:n,constant}=planes[i]
          const fixed=(n.z>0?z+radius:z-radius)*n.z+Math.abs(n.x)*radius+constant
          const best=fixed+n.y*(n.y>0?y1:y0)+clipGuard
          const worst=fixed+n.y*(n.y>0?y0:y1)-clipGuard
          if(n.x>0){outerLo=Math.max(outerLo,-best/n.x);innerLo=Math.max(innerLo,-worst/n.x)}
          else if(n.x<0){outerHi=Math.min(outerHi,-best/n.x);innerHi=Math.min(innerHi,-worst/n.x)}
          else if(best<0){outerLo=Infinity;outerHi=-Infinity;break}
          else if(worst<0)innerLo=Infinity
        }
        if(outerLo>outerHi)continue
      }
      for(let col=0;col<count;col++){
        const d2=horizontal.squared[col]+dz2
        if(d2>reach2)continue
        const x=horizontal.origins[col],region=cells[base+horizontal.ids[col]]
        if(x<outerLo||x>outerHi)continue
        if(x<innerLo||x>innerHi){
          bounds.min.set(x-radius,region.low-.04,z-radius)
          bounds.max.set(x+radius,region.high+.04,z+radius)
          if(!frustum.intersectsBox(bounds))continue
        }
        let level=region.flat?0:1
        if(level&&!region.curved&&d2>113*113){
          const max=(Math.sqrt(d2)-radius)*tolerance
          level=region.coarse<max?3:region.full<max?2:1
        }
        const farX=Math.abs(x-eye.x)+radius,farZ=Math.abs(z-eye.z)+radius
        const farY=Math.max(Math.abs(region.low-eye.y),Math.abs(region.high-eye.y))
        if(farX*farX+farZ*farZ+farY*farY>=solid2)level+=4
        const bin=levels[level]
        const row=bin.geometry.instanceCount++,i=row*2,a=bin.offsets.array
        const wx=Math.fround(x),wz=Math.fround(z)
        if(a[i]===wx&&a[i+1]===wz)continue
        a[i]=wx
        a[i+1]=wz
        bin.rows.mark(row)
      }
    }
    for(const bin of levels){
      bin.mesh.visible=bin.geometry.instanceCount>0
      bin.rows.flush()
    }
  }
  // While GL is lost, detach Three's old geometry/VAO listeners before it
  // replaces the renderer cache. Retain the CPU patches and tile origins.
  draw.releaseGPU=()=>{for(const bin of levels)bin.geometry.dispose()}
  return draw
}
