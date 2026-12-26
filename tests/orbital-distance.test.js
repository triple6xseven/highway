import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Matrix4,Vector3} from 'three'
import {tougeLength,mountainSampler,tougeCourse} from '../src/touge-track.js'
import {buildOrbitalViaduct,makeOrbitalDistance,orbitalFarCamera} from '../src/touge-orbital-distance.js'

const sampler=mountainSampler(14),down=tougeCourse(1,14),up=tougeCourse(-1,14)
test('orbital viaduct is one bounded indexed render batch using the actual route bank and loop',()=>{
  const g=buildOrbitalViaduct(sampler,down.halfWidth),p=g.attributes.position,q=g.attributes.orbitalProfile,a=g.attributes.orbitalAnchor
  const roadVertices=5760,roadIndices=2880*3
  assert.equal(g.index.count/3,2880+202)
  assert.equal(p.count,roadVertices+474)
  assert(q.array instanceof Int16Array&&!q.normalized,'All deck profile values are represented exactly')
  assert.equal(g.index.array.byteLength+p.array.byteLength+q.array.byteLength+a.array.byteLength,205512)
  const pos=new Vector3(),earlier=new Vector3(),lap=sampler.point(tougeLength,0,new Vector3())
  for(let i=0;i<g.index.count;i+=3){
    const [j,k,l]=g.index.array.subarray(i,i+3)
    for(const f of ['getX','getY','getZ'])assert(a[f](j)===a[f](k)&&a[f](k)===a[f](l), 'One lap shift per triangle')
    if(i>=roadIndices){assert(Math.min(j,k,l)>=roadVertices);continue}
    if(q.getZ(j)!==0)continue
    for(const v of [j,k,l]){
      const x=(q.getY(v)?1:-1)*(down.halfWidth+.21)
      sampler.point(q.getX(v),x,pos)
      earlier.fromBufferAttribute(p,v)
      pos.y-=.018
      assert(pos.distanceTo(earlier)<.00025,'The top follows the real bank at every 10m row')
    }
  }
  const first=new Vector3().fromBufferAttribute(p,0),last=new Vector3().fromBufferAttribute(p,roadVertices-12)
  assert(first.add(lap).distanceTo(last)<.00025,'The repeated deck matches across the real route join')
  assert(orbitalFarCamera<800)
  g.dispose()
})

test('direction, lookback, residency and WebGL loss reuse the same orbital batch without altering other routes',()=>{
  const scene=new Group(),projection=new Matrix4(),eye=new Vector3()
  const lap=sampler.point(tougeLength,0,new Vector3())
  const far=makeOrbitalDistance(scene,{value:213})
  assert.equal(scene.children.length,0)
  far.update(sampler,down,200,false,projection,eye,lap)
  const [mesh]=scene.children,material=mesh.material,geometry=mesh.geometry
  assert.equal(material.uniforms.orbitalSign.value,1)
  assert.equal(material.uniforms.valleyRange.value,213)
  far.update(sampler,up,400,false,projection,eye,lap)
  assert.equal(material.uniforms.orbitalSign.value,-1)
  far.update(sampler,up,410,true,projection,eye,lap)
  assert.equal(material.uniforms.orbitalSign.value,1)
  assert.equal(material.uniforms.orbitalStation.value,410)
  let freed=0;geometry.addEventListener('dispose',()=>freed++)
  far.lost()
  assert.equal(freed,1)
  assert.equal(scene.children[0].geometry,geometry)
  far.update(sampler,down,520,true,projection,eye,lap)
  assert.equal(material.uniforms.orbitalSign.value,-1)
  assert.equal(scene.children.length,1)
  far.release()
  assert.equal(freed,2)
  assert.equal(scene.children.length,0)
})

test('native finite distant viaduct keeps route endpoints and does not repeat the standalone lap',()=>{
  const scene=new Group(),projection=new Matrix4(),eye=new Vector3(),lap=sampler.point(tougeLength,0,new Vector3())
  const finite=makeOrbitalDistance(scene,{value:213},false)
  finite.update(sampler,down,4,false,projection,eye,lap)
  const mesh=scene.children[0],geometry=mesh.geometry
  assert.equal(mesh.material.defines.ORBITAL_FINITE,1)
  assert.match(mesh.material.vertexShader,/#ifdef ORBITAL_FINITE\s+float cycle=0\.;/)
  finite.update(sampler,up,tougeLength-4,true,projection,eye,lap)
  assert.equal(scene.children.length,1);assert.equal(mesh.geometry,geometry)
  assert.equal(mesh.material.uniforms.orbitalStation.value,tougeLength-4)
  finite.release();assert.equal(scene.children.length,0)
  const loop=makeOrbitalDistance(scene,{value:213})
  loop.update(sampler,down,4,false,projection,eye,lap)
  assert.equal(scene.children[0].material.defines.ORBITAL_FINITE,undefined)
  loop.release()
})
