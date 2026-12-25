import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import assets from '../src/course-design/bassline-instrument-library.js'
import {buildBasslineInstrumentKit,basslineKineticAnchors,makeBasslineKinetic} from '../src/course-design/bassline-kinetic.js'
import {mountainSampler,tougeCourse,tougeLength} from '../src/touge-track.js'

const sampler=mountainSampler(16),half=tougeCourse(1,16).halfWidth
const marks=[...basslineKineticAnchors(half)],lap=sampler.point(tougeLength,0,new T.Vector3())

test('Blender acoustic instruments are indexed, finite, within their original route and motion envelopes',()=>{
  let bytes=0,triangles=0
  for(const [kind,asset] of Object.entries(assets)){
    const g=buildBasslineInstrumentKit(asset),{position:p,normal:n,fittings:f}=g.attributes
    for(const a of [g.index,p,n,f])bytes+=a.array.byteLength
    assert([...g.index.array].every(k=>k>=0&&k<p.count))
    const marksOfKind=marks.filter(m=>m.kind===kind),bound=marksOfKind[0].radius/marksOfKind[0].scale
    const bands=new Set(),fixed=new Set(),moving=new Set()
    for(let i=0;i<p.count;i++){
      const mat=f.getX(i),part=f.getY(i),bin=f.getZ(i),w=f.getW(i)/255
      const x=p.getX(i)*.01,y=p.getY(i)*.01,z=p.getZ(i)*.01
      assert(mat>=0&&mat<=6&&bin>=0&&bin<16)
      assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.02)
      let extent=Math.hypot(x,z)
      if(part===1)extent=Math.hypot(Math.hypot(x,y-24.5),z)
      if(part===2){extent=Math.hypot(Math.abs(x)+3.06*w,Math.abs(z)+1.35*w);bands.add(bin);if(!w)fixed.add(bin);if(w===1)moving.add(bin)}
      if(part===3)extent+=(.37+1.50+.93)*(.70/Math.hypot(.70,.60))*w
      assert(extent<bound,`${kind}: lateral bound ${extent}>${bound}`)
    }
    if(kind==='ribbon'){assert.equal(bands.size,9);assert.equal(fixed.size,9);assert.equal(moving.size,9)}
    assert(g.index.count/3>4000&&g.index.count/3<6500)
    triangles+=g.index.count/3;g.dispose()
  }
  assert(bytes<240*1024&&triangles<17000)
  console.log(`Three native smooth-shaded Blender masters: ${triangles} triangles; ${bytes} vertex/index bytes`)
})

test('near tier switches by radial distance, reuses all buffers while parked, and releases on route exit',async()=>{
  const group=new T.Group(),u={detail:{value:1},valleyRange:{value:330}}
  const layer=makeBasslineKinetic(group,u),transform=new T.Matrix4(),eye=new T.Vector3()
  const draw=()=>layer.update(sampler,half,transform,eye,lap)
  draw()
  // The actual lazy code chunk resolves independently of these synchronous draws.
  for(let i=0;i<20&&!group.children[0].children.length;i++){await new Promise(r=>setTimeout(r,3));draw()}
  const kits=group.children[0].children
  assert.equal(kits.length,3)
  const lod=group.children[0].material.uniforms.atelierReach
  assert.equal(lod.value,162);assert(kits.every(m=>m.material.uniforms.reach===lod))
  const surfaces=kits.map(m=>m.geometry)
  let peak=0
  for(let s=-100;s<2*tougeLength;s+=11){
    sampler.point(s,0,eye);draw()
    const active=kits.reduce((n,m)=>n+m.geometry.instanceCount,0)
    peak=Math.max(peak,active)
    for(const m of kits)assert.equal(m.visible,m.geometry.instanceCount>0)
  }
  assert(peak>1&&peak<=6)
  const versions=()=>kits.flatMap(m=>Object.values(m.geometry.attributes).map(a=>a.version))
  const still=versions();for(let i=0;i<100;i++)draw()
  assert.deepEqual(versions(),still)
  const before=kits.reduce((n,m)=>n+m.geometry.instanceCount,0)
  u.detail.value=0;draw();assert.equal(lod.value,102);assert(kits.reduce((n,m)=>n+m.geometry.instanceCount,0)<=before)
  eye.set(0,2000,0);draw();assert(kits.every(m=>!m.visible))
  let releases=0;for(const g of surfaces)g.addEventListener('dispose',()=>releases++)
  layer.parkGPU();assert.equal(releases,3);layer.lost();assert.equal(releases,6)
  layer.release();assert.equal(releases,9);assert.equal(group.children.length,0)
})
