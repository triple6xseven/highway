import assert from 'node:assert/strict'

const EPS=1e-8, CELL=8
const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t})
const cell=n=>Math.floor(n/CELL)
const cellKey=(ix,iz)=>ix+','+iz
const finitePoint=p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)

function* cells(points){
  const minX=cell(Math.min(...points.map(p=>p.x))), maxX=cell(Math.max(...points.map(p=>p.x)))
  const minZ=cell(Math.min(...points.map(p=>p.z))), maxZ=cell(Math.max(...points.map(p=>p.z)))
  assert((maxX-minX+1)*(maxZ-minZ+1)<100000,'Unexpected triangle extent')
  for(let ix=minX;ix<=maxX;ix++)for(let iz=minZ;iz<=maxZ;iz++)yield cellKey(ix,iz)
}

function clip(poly,a,b){
  const out=[]
  let p=poly.at(-1),d0=cross(a,b,p)
  for(const q of poly){
    const d1=cross(a,b,q),inside=d1>=-EPS
    if(inside!==(d0>=-EPS)){
      const denom=d0-d1
      if(Math.abs(denom)>EPS)out.push(mix(p,q,Math.min(1,Math.max(0,d0/denom))))
    }
    if(inside)out.push(q)
    p=q
    d0=d1
  }
  return out
}

function collision(prop,[a,b,c],bottom,top){
  let overlap=clip(prop,a,b)
  if(!overlap.length)return false
  overlap=clip(overlap,b,c)
  if(!overlap.length)return false
  overlap=clip(overlap,c,a)
  if(!overlap.length)return false
  const area=cross(a,b,c)
  let min=Infinity,max=-Infinity
  for(const p of overlap){
    // Affine height difference over the clipped polygon. Its extrema are
    // attained at vertices, including edge intersections not in either mesh.
    const d=p.y-(a.y*cross(b,c,p)+b.y*cross(c,a,p)+c.y*cross(a,b,p))/area
    min=Math.min(min,d)
    max=Math.max(max,d)
  }
  return min<=top+EPS&&max>=bottom-EPS?{min,max}:false
}

/**
 * point(station,lateralMetres) => {x,y,z} in the same unwrapped space as props.
 * width may be a function for variable-width connected routes.
 * min/max include neighbouring repeated laps when checking standalone assets.
 */
export function roadCorridor({point,width,min,max,step=.5,margin=.25}){
  assert(Number.isFinite(min)&&Number.isFinite(max)&&max>min&&step>0&&step<=.5)
  const segments=Math.ceil((max-min)/step)
  assert(segments<100000,'Unbounded station range')
  const grid=new Map()
  let prev
  for(let i=0;i<=segments;i++){
    const station=min+(max-min)*i/segments
    const half=(typeof width==='function'?width(station):width)+margin
    assert(Number.isFinite(half)&&half>0)
    const left={...point(station,-half)},right={...point(station,half)}
    assert(finitePoint(left)&&finitePoint(right),'Non-finite road point near '+station)
    if(prev){
      const triangles=[[prev.left,prev.right,right],[prev.left,right,left]]
      let orientation
      for(const tri of triangles){
        const area=cross(...tri)
        assert(Math.abs(area)>EPS&&(!orientation||Math.sign(area)===orientation),'Folded/degenerate offset corridor at '+station)
        orientation=Math.sign(area)
        if(area<0)[tri[1],tri[2]]=[tri[2],tri[1]]
        const part={tri,station:prev.station}
        for(const key of cells(tri)){
          const bucket=grid.get(key)
          if(bucket)bucket.push(part)
          else grid.set(key,[part])
        }
      }
    }
    prev={left,right,station}
  }
  return grid
}

/** Test new hard faces only. Existing road, rails, foliage, tunnel and terrain
 * are intentionally not an input. Props can be indexed or triangle soup. */
export function auditProps(grid,props,{bottom=-.25,top=4,limit=20}={}){
  assert(Number.isFinite(bottom)&&top>=bottom)
  const rows=[]
  let triangles=0,hits=0
  for(const {name,positions,indices} of props){
    assert(typeof name==='string'&&positions?.length%3===0)
    const n=positions.length/3, count=indices?.length??n
    assert(n>0&&count>0&&count%3===0,'Non-triangle props')
    for(let i=0;i<count;i+=3){
      const tri=[]
      for(let j=0;j<3;j++){
        const k=indices?indices[i+j]:i+j
        assert(Number.isInteger(k)&&k>=0&&k<n,'Invalid prop index')
        const p={x:positions[3*k],y:positions[3*k+1],z:positions[3*k+2]}
        assert(finitePoint(p),'Non-finite prop')
        tri.push(p)
      }
      triangles++
      const tested=new Set()
      search: for(const key of cells(tri))for(const road of grid.get(key)??[]){
        if(tested.has(road))continue
        tested.add(road)
        const found=collision(tri,road.tri,bottom,top)
        if(!found)continue
        hits++
        if(rows.length<limit)rows.push({name,face:i/3,station:road.station,rangeY:found})
        break search
      }
    }
  }
  return {triangles,hits,examples:rows}
}
