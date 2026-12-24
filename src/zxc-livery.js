// Factory lacquer, not decals: clip the existing coachwork at the colour breaks
// when baking this one garage body. No texture, transparent overlay, draw,
// per-frame shader branch or coplanar faces. Exposed silver is ordinary owner
// paint; the original body shader allows drawn vinyl/stripes over finish 6.
import {Color} from 'three'

const lacquer=hex=>[...new Color(hex).toArray(),6]
export const gtrBlue=lacquer(0x083b7d)
const piping=lacquer(0xcad3da)

// Convex masks in body metres, highest-priority colour first. Winding is
// normalised once; mirrored body halves use the same positive-x coordinates.
function mask(mat,pts){
  let area=0
  for(let i=0;i<pts.length;i++){
    const [x,y]=pts[i],[u,v]=pts[(i+1)%pts.length]
    area+=x*v-u*y
  }
  if(area<0)pts.reverse()
  const x=pts.map(p=>p[0]),y=pts.map(p=>p[1])
  return {mat,minX:Math.min(...x),maxX:Math.max(...x),minY:Math.min(...y),maxY:Math.max(...y),edges:pts.map(([x,y],i)=>{
    const [u,v]=pts[(i+1)%pts.length],a=y-v,b=u-x
    return [a,b,-a*x-b*y]
  })}
}
const edge=(m,...xy)=>mask(m,xy)

// (z,height). Wheelbase-normalised landmarks from the real E46 GTR
// side profile: the broad diagonal runs down to a rounded lower return,
// rather than tapering to a sharp triangle. Each strip shares its end
// coordinates with the next, so clipping the curved shell never introduces
// a discontinuity or extra overlay. z increases toward the rear.
function flag(rows,outline=.018){
  const sections=rows.slice(1).map(([h,lo,hi],i)=>{
    const [prev,a,b]=rows[i]
    return [
      ...(a> -2.4||lo> -2.4?[edge(piping,[a-outline,prev],[a,prev],[lo,h],[lo-outline,h])]:[]),
      ...(b<2.4||hi<2.4?[edge(piping,[b,prev],[b+outline,prev],[hi+outline,h],[hi,h])]:[]),
      edge(gtrBlue,[a,prev],[b,prev],[hi,h],[lo,h])
    ]
  })
  return sections.flat()
}
const side=[
  // Silver lower door gives way to the broad blue front shoulder at the
  // shallow elbow above the rocker. The small white keyline follows it.
  ...flag([[.08,-2.5,-.889],[.34,-2.5,-.876],
    [.425,-2.5,-.838],[.82,-2.5,.57],[1.10,-2.5,.57]]),
  // Width grows gradually down the door; the leading edge straightens
  // at the rolled skirt and has a six-centimetre-radius visual return.
  ...flag([[.08,-.485,.035],[.195,-.480,.143],[.26,-.419,.261],
    [.70,.731,.971],[.85,1.145,1.16],[1.10,1.145,1.16]]),
  ...flag([[.08,1.062,2.5],[.32,1.13,2.5],[.58,1.35,2.5],[.85,1.48,2.5],[1.10,1.48,2.5]],.012),
]
// (z,half-width). Blue nose bridge rises around a tailored silver bonnet;
// outboard fenders flank a silver shoulder. The roof remains unprinted.
// z, inner and outer edge of the cobalt. A shallow radius on the silver
// tongue leaves a broad tip over the grille, rather than a pointed chevron.
// Each strip is a convex cut in the existing bonnet, not an overlaid decal.
const bonnet=[[-2.40,0,.37],[-1.955,0,.433],[-1.941,.123,.435],
  [-1.905,.191,.441],[-1.84,.238,.451],[-.965,.439,.602]]
const upper=bonnet.slice(1).map(([z,inner,outer],i)=>{
  const [last,inside,outside]=bonnet[i]
  return edge(gtrBlue,[last,inside],[z,inner],[z,outer],[last,outside])
}).concat([
  edge(piping,[-1.84,.229],[-.965,.430],[-.965,.439],[-1.84,.238]),
  edge(gtrBlue,[-2.30,.83],[-1.73,.79],[-.97,.808],[-.77,.88],[-.77,1.5],[-2.30,1.5]),
  edge(gtrBlue,[.98,.83],[1.64,.581],[2.4,.485],[2.4,1.5],[.98,1.5]),
  edge(piping,[1.64,.57],[2.4,.475],[2.4,.487],[1.64,.582])
])
// (half-width,height). Preserve the silver bumper beams from the photo; blue
// corners connect them to the painted arches. The back is a dark full valance
// under the tapering silver plate recess.
const nose=[
  edge(gtrBlue,[0,.57],[.28,.57],[.42,.84],[0,1.14]),
  // The actual silver rub strip wraps around both front corners, rather
  // than breaking abruptly against a vertical blue block under each lamp.
  edge(gtrBlue,[.82,.15],[1.4,.15],[1.4,.465],[.81,.465]),
  edge(gtrBlue,[.824,.592],[1.4,.592],[1.4,.95],[.852,.95]),
  edge(gtrBlue,[0,.1],[1.3,.1],[1.3,.17],[0,.17])
]
const tail=[
  edge(gtrBlue,[0,.05],[1.4,.05],[1.4,.592],[0,.592]),
  edge(gtrBlue,[.414,.592],[1.4,.592],[1.4,1.15],[.608,1.15]),
  edge(piping,[.405,.592],[.414,.592],[.608,1.15],[.599,1.15])
]

// A point stores projected uv plus barycentric coordinates on the original
// triangle; evaluate position and the original smoothed normals only when a
// new edge vertex must actually be emitted.
const epsilon=1e-8
function cut(poly,edges){
  let inside=poly
  const rest=[]
  for(const [a,b,c] of edges){
    const d=inside.map(v=>a*v[0]+b*v[1]+c)
    if(d.every(k=>k>=-epsilon))continue
    if(d.every(k=>k<=epsilon))return null
    const yes=[],no=[]
    for(let i=0;i<inside.length;i++){
      const j=(i+1)%inside.length,L=inside[i],R=inside[j]
      if(d[i]>=-epsilon)yes.push(L)
      if(d[i]<=epsilon)no.push(L)
      if(d[i]>epsilon&&d[j]<-epsilon||d[i]<-epsilon&&d[j]>epsilon){
        const t=d[i]/(d[i]-d[j]),v=L.map((v,k)=>v+(R[k]-v)*t)
        yes.push(v);no.push(v)
      }
    }
    inside=yes
    if(no.length>=3)rest.push(no)
  }
  return {inside,rest}
}

function stamp(p,s,rows,mats,regions,face){
  const first=p.count,start=p.used
  p.sweep(rows,mats)
  const {indices,positions,normals}=p.data
  const original=indices.slice(start,p.used),stride=rows.length*2
  // A null rail emits no vertices. These shell/end rows never contain glass.
  const rails=mats.flatMap((m,i)=>m?[i]:[])
  const tinted=new Map()
  p.used=start
  function tint(i,coat){
    const key=2*i+Number(coat===piping)
    if(tinted.has(key))return tinted.get(key)
    const at=p.count,k=3*i
    p.strip(coat,1);p.vertex(positions[k],positions[k+1],positions[k+2],
      normals[k]/32767,normals[k+1]/32767,normals[k+2]/32767)
    tinted.set(key,at)
    return at
  }
  for(let n=0;n<original.length;n+=3){
    const ids=[original[n],original[n+1],original[n+2]],rail=rails[Math.floor((ids[0]-first)/stride)]
    const mat=mats[rail]
    if(mat[3]>=0){p.triangle(...ids);continue}
    const mode=face(rail),palette=regions[mode]
    // The sweep triangulates every original strip cell. Clip a nearly planar
    // cell once, not once per diagonal, so a stripe crossing a flat door or
    // valance does not introduce two extra seams. Keep folded cells intact.
    if(original[n+3]===ids[0]&&original[n+4]===ids[2]){
      const a=ids[0]*3,b=ids[1]*3,c=ids[2]*3,d=3*original[n+5]
      const x=positions[b]-positions[a],y=positions[b+1]-positions[a+1],z=positions[b+2]-positions[a+2]
      const u=positions[c]-positions[a],v=positions[c+1]-positions[a+1],w=positions[c+2]-positions[a+2]
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
      const length=Math.hypot(nx,ny,nz)
      if(length>epsilon&&Math.abs(nx*(positions[d]-positions[a])+ny*(positions[d+1]-positions[a+1])+
          nz*(positions[d+2]-positions[a+2]))<.001*length){
        ids.push(original[n+5]);n+=3
      }
    }
    const uv=ids.map((j,i)=>{
      const x=s*positions[j*3],y=positions[j*3+1],z=positions[j*3+2]
      return [...(mode==='side'?[z,y]:mode==='upper'?[z,x]:[x,y]),+(i===0),+(i===1),+(i===2),+(i===3)]
    })
    const minX=Math.min(uv[0][0],uv[1][0],uv[2][0],uv.at(-1)[0]),maxX=Math.max(uv[0][0],uv[1][0],uv[2][0],uv.at(-1)[0])
    const minY=Math.min(uv[0][1],uv[1][1],uv[2][1],uv.at(-1)[1]),maxY=Math.max(uv[0][1],uv[1][1],uv[2][1],uv.at(-1)[1])
    // Keep uncut triangles indexed exactly like the underlying mesh. In
    // particular, entire arch runs do not allocate polygon fragments.
    const candidates=[]
    let solid
    for(const region of palette){
      if(maxX<region.minX||minX>region.maxX||maxY<region.minY||minY>region.maxY)continue
      let inside=true,outside=false
      for(const [a,b,c] of region.edges){
        const d0=a*uv[0][0]+b*uv[0][1]+c,d1=a*uv[1][0]+b*uv[1][1]+c,d2=a*uv[2][0]+b*uv[2][1]+c
        const d3=ids.length===4?a*uv[3][0]+b*uv[3][1]+c:d2
        if(Math.max(d0,d1,d2,d3)<-epsilon){outside=true;break}
        if(Math.min(d0,d1,d2,d3)<-epsilon)inside=false
      }
      if(outside)continue
      if(inside&&!candidates.length){solid=region.mat;break}
      candidates.push(region)
    }
    if(!candidates.length){
      const used=solid?ids.map(i=>tint(i,solid)):ids
      p.triangle(used[0],used[1],used[2])
      if(used.length===4)p.triangle(used[0],used[2],used[3])
      continue
    }
    let work=[uv]
    const write=(poly,coat)=>{
      const vertex=v=>{
        const i=v.indexOf(1,2)-2,idx=i>=0?ids[i]:undefined
        if(idx!==undefined)return coat===mat?idx:tint(idx,coat)
        const xyz=[0,0,0],normal=[0,0,0]
        for(let i=0;i<ids.length;i++)for(let k=0;k<3;k++){
          xyz[k]+=v[i+2]*positions[ids[i]*3+k]
          normal[k]+=v[i+2]*normals[ids[i]*3+k]
        }
        const length=Math.hypot(...normal)||1,at=p.count
        p.strip(coat,1);p.vertex(...xyz,...normal.map(q=>q/length))
        return at
      }
      const verts=poly.map(vertex)
      for(let j=2;j<verts.length;j++){
        // A mask touching a triangle edge can leave a zero-area polygon.
        // The unwrapped unit cell remains nondegenerate even on edge-on folds.
        const a=poly[0],b=poly[j-1],c=poly[j]
        const bx=b[3]+b[4]-a[3]-a[4],by=b[4]+b[5]-a[4]-a[5]
        const cx=c[3]+c[4]-a[3]-a[4],cy=c[4]+c[5]-a[4]-a[5]
        if(Math.abs(bx*cy-by*cx)>epsilon)
          p.triangle(verts[0],verts[j-1],verts[j])
      }
    }
    for(const region of candidates){
      if(!work.length)break
      const next=[]
      for(const poly of work){
        const result=cut(poly,region.edges)
        if(result){write(result.inside,region.mat);next.push(...result.rest)}
        else next.push(poly)
      }
      work=next
    }
    for(const poly of work)write(poly,mat)
  }
}
const regions={side,upper,nose,tail}
export const gtrSkin=(p,s,rows,mats,topRails=3)=>stamp(p,s,rows,mats,regions,i=>i<topRails?'upper':'side')
export const gtrEnd=(p,s,dir,rows,mats)=>stamp(p,s,rows,mats,regions,()=>dir<0?'nose':'tail')
