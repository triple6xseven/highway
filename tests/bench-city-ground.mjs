import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Frustum,Material,Matrix4,PerspectiveCamera,Scene,Vector2,Vector3} from 'three'
import {climbs} from '../src/city/climbs.js'
import {elevation,size,zones} from '../src/city/atlas.js'

// node tests/bench-city-ground.mjs /path/to/baseline
// Measures City ground culling on deterministic camera passes. No GPU work.
assert(process.argv[2],'Supply a baseline checkout with dependencies')
const base=pathToFileURL(resolve(process.argv[2],'src/city/surface-tiles.js'))
const sources=await Promise.all([import(base),import('../src/city/surface-tiles.js')])
const make=({surfaceTiles})=>{
  const scene=new Scene(),material=new Material(),u={reach:{value:300},resolution:{value:new Vector2(1194,552)}}
  const draw=surfaceTiles(scene,material,u,material)
  return {draw,scene,u}
}
const builds=sources.map(make),cases=[]
for(const wide of [true,false])for(const reach of [292,375,464])for(const [x,z] of [[climbs[7].x,climbs[7].z],...[0,1,3,7,8].map(i=>[zones[i].x,zones[i].z]),[1010,-1040]]){
  for(let f=0;f<80;f++){
    const angle=f*.083,camera=new PerspectiveCamera(wide?57:82,wide?1194/552:552/1194,.23,915)
    const p={x:x+f*3.407,z:z+Math.sin(angle)*88.254}
    if(f>46){p.x+=size;p.z-=size}
    const altitude=elevation(p.x,p.z)+1.08+f%17*.31
    const sn=Math.sin(angle),cs=Math.cos(angle)
    camera.position.set(p.x-sn*6.2,altitude+3.4,p.z+cs*6.2)
    const rear=f%22===3?-1:1
    camera.lookAt(p.x+sn*rear*12,altitude-.8,p.z-cs*rear*12)
    camera.updateMatrixWorld()
    const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    cases.push({reach,height:wide?552:1194,p,eye:camera.position,frustum})
  }
}
function read(build,c){
  build.u.reach.value=c.reach;build.u.resolution.value.y=c.height
  build.draw(c.p,c.frustum,c.eye)
  return build.scene.children
}
const field=m=>m.geometry.attributes.tileOrigin??m.instanceMatrix
const count=m=>m.geometry.instanceCount??m.count
const rows=(m)=>field(m).updateRanges.map(({start,count})=>[start/field(m).itemSize,count/field(m).itemSize])
const coord=(field,n,axis)=>field.array[n*field.itemSize+(field.itemSize===2?axis:12+axis*2)]
let visible=0
const uploadBytes=[0,0],storageBytes=builds.map(b=>b.scene.children.reduce((sum,m)=>sum+field(m).array.byteLength,0))
for(const c of cases){
  const [lhs,rhs]=builds.map(b=>read(b,c))
  for(const [i,a] of lhs.entries()){
    const b=rhs[i],n=count(a),aa=field(a),bb=field(b)
    assert.equal(a.visible,b.visible)
    assert.equal(n,count(b))
    for(let j=0;j<n;j++){
      assert.equal(coord(aa,j,0),coord(bb,j,0))
      assert.equal(coord(aa,j,1),coord(bb,j,1))
    }
    assert.deepEqual(rows(a),rows(b))
    assert.equal(aa.version,bb.version)
    visible+=n
    for(const [k,f] of [aa,bb].entries()){
      for(const range of f.updateRanges)uploadBytes[k]+=range.count*f.array.BYTES_PER_ELEMENT
      f.clearUpdateRanges()
    }
  }
}
assert(visible>5e4)
const times=[[],[]],selected=cases.filter(x=>x.height===552)
function measure(build){
  const started=process.threadCpuUsage()
  for(let r=0;r<4;r++){
    for(const c of selected){
      const meshes=read(build,c)
      for(const m of meshes)field(m).clearUpdateRanges()
    }
  }
  const t=process.threadCpuUsage(started)
  return (t.user+t.system)*.001
}
for(let r=-2;r<11;r++)for(const j of r%2===0?[0,1]:[1,0]){
  const ms=measure(builds[j])
  if(r>=0)times[j].push(ms)
}
const p=(a,q)=>+a.toSorted((a,b)=>a-b)[Math.ceil(a.length*q)-1].toFixed(3)
console.log(JSON.stringify({parityPoses:cases.length,visibleInstances:visible,storageBytes,dirtySpanBytes:uploadBytes,landscapeFramesPerSample:4*selected.length,
  before:times[0],after:times[1],cpuMsP50:times.map(t=>p(t,.5)),cpuMsP95:times.map(t=>p(t,.95))}))
