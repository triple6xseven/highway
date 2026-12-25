import assert from 'node:assert/strict'
import {stampEclipseGothic,eclipseGothicBounds} from '../../src/course-design/eclipse-cathedral-gothic.js'
import raw from '../../src/course-design/eclipse-cathedral-gothic.json' with {type:'json'}

// Independent of route, materials, WebGL and collision systems. Ensure
// actual stamped vertices match bounds and the returned IDs, not contiguous
// offsets inferred from the implementation. All transforms retain geometry.
const expected=['burgh','cloister','guild','canal','stair','lantern']
assert.deepEqual(Object.keys(raw),[...expected,...expected.map(n=>n+'-lod')])
let count=0,vertices=0,farCount=0,farVerts=0,minIoU=1,meanIoU=0,comparisons=0
function bake(name,options={}){
  const pos=[],idx=[],points=[],start=173
  stampEclipseGothic(name,{
    v(x,y,z,c,t){assert([x,y,z,c,t].every(Number.isFinite));assert(Number.isInteger(c)&&c>=0&&c<=0xffffff);assert(t>=.50&&t<=1.1);pos.push([x,y,z]);return start+2*(pos.length-1)},
    tri(a,b,c){assert([a,b,c].every(i=>(i-start)%2===0&&i>=start&&(i-start)/2<pos.length));idx.push([a,b,c].map(i=>(i-start)/2))},
    glow(x,y,z,c,r){assert([x,y,z,c,r].every(Number.isFinite)&&r>0);points.push([x,y,z,c,r])}
  },options)
  for(const [a,b,c] of idx){
    assert(new Set([a,b,c]).size===3,name+' repeated vertex index')
    const A=pos[a],B=pos[b],C=pos[c],u=B.map((v,i)=>v-A[i]),v=C.map((v,i)=>v-A[i])
    assert(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,name+' zero area')
  }
  return {pos,idx,points}
}
// Render geometry silhouettes independently of Blender and coloring. Three
// different viewing directions at 100 and 180m on a real mobile-sized grid.
// This catches missing wings, buttresses, gates and oversimplified roofs.
const W=667,H=375,focal=H*.5/Math.tan(Math.PI/6)
function silhouette(mesh,d,yaw){
  const co=Math.cos(yaw),si=Math.sin(yaw)
  const xy=mesh.pos.map(([x,y,z])=> {
    const depth=d+z*co-x*si
    return [W*.5+(x*co+z*si)*focal/depth,H*.5-(y-4)*focal/depth]
  })
  const mask=new Uint8Array(W*H)
  const edge=(u,v,x,y)=>(x-u[0])*(v[1]-u[1])-(y-u[1])*(v[0]-u[0])
  for(const [a,b,c] of mesh.idx){
    const P=[xy[a],xy[b],xy[c]],Q=P[0],R=P[1],S=P[2]
    const loX=Math.max(0,Math.floor(Math.min(...P.map(v=>v[0])))),hiX=Math.min(W-1,Math.ceil(Math.max(...P.map(v=>v[0]))))
    const loY=Math.max(0,Math.floor(Math.min(...P.map(v=>v[1])))),hiY=Math.min(H-1,Math.ceil(Math.max(...P.map(v=>v[1]))))
    const area=edge(Q,R,S[0],S[1]);if(Math.abs(area)<1e-8)continue
    for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
      const X=x+.5,Y=y+.5
      if(edge(Q,R,X,Y)*area>=0&&edge(R,S,X,Y)*area>=0&&edge(S,Q,X,Y)*area>=0)mask[y*W+x]=1
    }
  }
  return mask
}
for(const name of expected){
  const base=bake(name),posed=bake(name,{x:31,y:2,z:5,scale:.7,width:1.13,grade:-.23,yaw:.41})
  const bounds=Array.from({length:3},(_,i)=>[Math.min(...base.pos.map(v=>v[i])),Math.max(...base.pos.map(v=>v[i]))])
  assert(bounds.every(([a,b],i)=>Math.abs((b-a)-eclipseGothicBounds[name][i])<1e-9))
  assert.deepEqual(base.idx,posed.idx)
  const expectedTransform=([x,y,z])=> {
    const X=31+.7*(Math.cos(.41)*x+Math.sin(.41)*z),Z=5+.7*(Math.cos(.41)*z-Math.sin(.41)*x)
    return [X/1.13,2+.7*y+.23*Z,Z]
  }
  assert(base.pos.every((p,i)=>expectedTransform(p).every((v,j)=>Math.abs(v-posed.pos[i][j])<1e-9)))
  assert(Math.abs(bounds[0][0]+bounds[0][1])<=.02&&Math.abs(bounds[2][0]+bounds[2][1])<=.02,name+' uncentered footprint')
  assert.equal(bounds[1][0],0,name+' floor below seat')
  assert(base.idx.length<=4300,name+' close poly budget')
  const far=bake(name,{lod:'far'}),p2=bake(name,{lod:'far',x:31,y:2,z:5,scale:.7,width:1.13,grade:-.23,yaw:.41})
  assert.deepEqual(far.points,base.points)
  if(name==='lantern'){assert.deepEqual(far,base)}
  else assert(far.idx.length<=1200&&far.idx.length<base.idx.length*.5,name+' far poly budget')
  // Independently ray-test the actual opaque triangles, not a declared
  // open flag. Players do not drive through these roadside structures,
  // but visible arcades, alleys and the drain vault must really be open.
  function openRay(mesh,x,y,z0,z1){
    for(const ids of mesh.idx){
      const [A,B,C]=ids.map(i=>mesh.pos[i])
      const det=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1])
      if(Math.abs(det)<1e-8)continue
      const u=((B[1]-C[1])*(x-C[0])+(C[0]-B[0])*(y-C[1]))/det
      const v=((C[1]-A[1])*(x-C[0])+(A[0]-C[0])*(y-C[1]))/det
      if(u<0||v<0||u+v>1)continue
      const z=u*A[2]+v*B[2]+(1-u-v)*C[2]
      assert(z<z0||z>z1,name+' partially blocked supposed opening at '+[x,y,z])
    }
  }
  for(const mesh of [base,far]){
    if(name==='cloister')for(const x of [-5.4,-1.8,1.8,5.4])openRay(mesh,x,1.50,-8.13,-5.7)
    if(name==='guild')openRay(mesh,1.74,2.1,-6.23,5.8)
    if(name==='canal')openRay(mesh,0,1.0,-3.09,3.09)
    if(name==='burgh'){openRay(mesh,-3.41,1.60,-5.0,4.0);openRay(mesh,3.40,1.60,-4.8,4.0)}
  }
  assert.deepEqual(far.idx,p2.idx)
  assert(far.pos.every((p,i)=>expectedTransform(p).every((v,j)=>Math.abs(v-p2.pos[i][j])<1e-9)))
  for(let i=0;i<3;i++){
    const a=far.pos.map(p=>p[i]);assert(Math.abs(Math.max(...a)-bounds[i][1])<=.40&&Math.abs(Math.min(...a)-bounds[i][0])<=.40)
  }
  let worst=1
  for(const d of [100,180])for(const a of [0,.38,Math.PI*.5,Math.PI*.88]){
    const A=silhouette(base,d,a),B=silhouette(far,d,a)
    let inter=0,union=0
    for(let i=0;i<A.length;i++){inter+=A[i]&B[i];union+=A[i]|B[i]}
    const iou=inter/union
    worst=Math.min(worst,iou);meanIoU+=iou;comparisons++
  }
  console.log(name,'silhouette IoU min:',worst.toFixed(4),'close/far',base.idx.length+'/'+far.idx.length)
  assert(worst>=.88,name+' lost its far silhouette');minIoU=Math.min(minIoU,worst)
  farCount+=far.idx.length;farVerts+=far.pos.length
  console.log(name,base.pos.length+' vertices',base.idx.length+' triangles',bounds)
  count+=base.idx.length;vertices+=base.pos.length
}
assert(count<=14500&&vertices<=24000,'architecture atlas grew beyond the design budget')
assert(farCount<=4700&&farVerts<=10000,'far geometry budget exceeded')
console.log('Far '+farCount+' triangles / '+farVerts+' vertices; silhouette IoU min '+minIoU.toFixed(4)+' mean '+(meanIoU/comparisons).toFixed(4)+' across '+comparisons+' views.')
console.log('Verified '+count+' triangles across '+expected.length+' assets; '+vertices+' vertices; real open arcade, alley and canal vault; arbitrary stamped index mapping.')
