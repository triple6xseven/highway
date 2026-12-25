import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {basslineKineticAnchors,buildBasslineKinetic,makeBasslineKinetic} from '../src/course-design/bassline-kinetic.js'
import {mountainSampler,tougeCourse,tougeLength} from '../src/touge-track.js'

const sampler=mountainSampler(16),half=tougeCourse(1,16).halfWidth
const bytes=g=>g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)

test('all 30 kinetic sculpture sites have bounded indexed geometry and independent bands',()=>{
  const marks=[...basslineKineticAnchors(half)],geo=buildBasslineKinetic(sampler,half)
  assert.equal(marks.length,30)
  assert.equal(new Set(marks.map(mark=>mark.kind)).size,3)
  for(const kind of ['tower','ribbon','crystal'])assert.equal(marks.filter(mark=>mark.kind===kind).length,10)
  assert(geo.index.count/3<=5000&&geo.index.count/3>3500)
  assert(geo.attributes.position.count<65536&&bytes(geo)<256*1024)
  assert(Object.values(geo.attributes).every(a=>a.array.every(Number.isFinite)))
  assert(geo.index.array.every(i=>i<geo.attributes.position.count))
  const m=geo.attributes.kineticSignal,bins=new Set(),modes=new Set()
  for(let i=0;i<m.count;i++){
    const kind=m.getX(i),bin=m.getY(i),group=m.getZ(i)
    assert(Number.isInteger(bin)&&bin>=0&&bin<16&&Number.isInteger(group)&&group>=0&&group<3)
    if(kind){bins.add(bin);modes.add(kind)}
  }
  assert.equal(bins.size,16);assert.equal(modes.size,6)
  geo.dispose()
})

test('maximum sound-driven motion envelope keeps every triangle away from the driving corridors and nearby laps',()=>{
  const marks=[...basslineKineticAnchors(half)].map(mark=>({...mark,p:sampler.point(mark.s,mark.x,new T.Vector3())}))
  const g=buildBasslineKinetic(sampler,half),{position:p,kineticAnchor:a,kineticSignal:m}=g.attributes
  // Bound each vertex's horizontal distance from its station under all
  // shader input values and every phase. A triangle lies in the same disk
  // because all three of its vertices lie within this convex envelope.
  for(let i=0;i<p.count;i++){
    const mark=marks.find(mark=>Math.hypot(a.getX(i)-mark.p.x,a.getZ(i)-mark.p.z)<.001)
    assert(mark,'authored station')
    const kind=m.getX(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    let bound=Math.hypot(x,z)
    if(kind===1||kind===2)bound=Math.hypot(x,y,z)*1.14
    else if(kind===3||kind===4)bound=Math.hypot(Math.abs(x)+1.9+.15*(Math.abs(y)+4.65),z)
    else if(kind>=5)bound*=1.33
    assert(bound<mark.radius,`motion ${kind} at ${mark.s} exceeds ${mark.radius} m: ${bound}`)
  }
  const road=new T.Vector3(),lap=sampler.point(tougeLength,0,new T.Vector3())
  let clear=Infinity
  for(let s=-tougeLength;s<=2*tougeLength;s++){
    sampler.point(s,0,road)
    for(const mark of marks)clear=Math.min(clear,Math.hypot(road.x-mark.p.x,road.z-mark.p.z)-mark.radius-half-.5)
  }
  // The .5m term accounts for the complete 1m road sampling interval. The
  // envelope is not a clearance test only at the artist's central station.
  assert(clear>9,`least clearance from driving deck = ${clear}m`)
  assert(lap.length()>2000)
  console.log(`Kinetic total triangles ${g.index.count/3}; CPU/GPU bytes ${bytes(g)}; conservative deck clearance ${clear.toFixed(2)}m`)
  g.dispose()
})

test('kinetic layer borrows per-view uniforms, never rewrites geometry, and releases independently',()=>{
  const group=new T.Group(),u={valleyRange:{value:300},musicBands:{value:new Float32Array(16)},musicBass:{value:0},
    musicPulse:{value:0},musicLevel:{value:0},musicActive:{value:0},musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()}}
  const transform=new T.Matrix4(),eye=new T.Vector3(),lap=sampler.point(tougeLength,0,new T.Vector3())
  const layer=makeBasslineKinetic(group,u),frame=()=>layer.update(sampler,half,transform,eye,lap)
  frame()
  const [mesh]=group.children,{geometry,material}=mesh,list=[geometry.index,...Object.values(geometry.attributes)],versions=list.map(a=>a.version)
  for(const k of ['musicBands','musicBass','musicPulse','musicLevel','musicActive','musicEnergy','musicPhase'])assert.equal(material.uniforms[k],u[k])
  assert(material.depthTest&&material.depthWrite&&!material.transparent)
  for(let i=0;i<240;i++){
    eye.x+=.6;u.musicEnergy.value.set(i%2,.5,.75);u.musicPhase.value.set(i/240,.5,.7);u.musicActive.value=1;frame()
  }
  assert.deepEqual(group.children,[mesh]);assert.deepEqual(list.map(a=>a.version),versions)
  assert.equal(mesh.geometry,geometry)
  const other=new T.Group(),otherLayer=makeBasslineKinetic(other,{...u,musicPhase:{value:new T.Vector3()}})
  otherLayer.update(sampler,half,transform,eye,lap)
  assert.notEqual(other.children[0].material.uniforms.musicPhase,material.uniforms.musicPhase)
  let disposed=0,materials=0
  geometry.addEventListener('dispose',()=>disposed++)
  material.addEventListener('dispose',()=>materials++)
  layer.parkGPU();assert.equal(disposed,1);assert.equal(mesh.geometry,geometry)
  layer.lost();assert.equal(disposed,2);assert.equal(materials,1)
  layer.release();assert.equal(disposed,3);assert.equal(materials,2);assert.equal(group.children.length,0)
  assert.equal(other.children.length,1);otherLayer.release()
  layer.release();assert.equal(disposed,3)
  frame();assert.notEqual(group.children[0],mesh);layer.release()
})
