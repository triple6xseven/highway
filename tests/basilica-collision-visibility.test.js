import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Matrix4,Frustum,Vector3,Vector4} from 'three'
import {City} from '../src/city/drive.js'
import {makeKeep} from '../src/city/keep.js'
import {keep} from '../src/city/keep-plan.js'
import {insideSolid,obstacles} from '../src/city/blocks.js'
import {elevation} from '../src/city/atlas.js'

function fixture(){
  const scene=new Scene(),u={reach:{value:292},clock:{value:0},storm:{value:new Vector4()},zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()}}
  const build=makeKeep(scene,u,()=>{})
  let step
  do step=build.next();while(!step.done)
  const draw=step.value,camera=new PerspectiveCamera(66,896/414,.23,915),view=new Matrix4(),frustum=new Frustum()
  function render(g,eco){
    const p=g.player,s=Math.sin(p.azimuth),c=Math.cos(p.azimuth)
    camera.position.set(p.x-6.1*s,p.altitude+2.32,p.z+6.1*c)
    camera.lookAt(p.x+12*s,p.altitude+.9,p.z-12*c)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    draw(g,frustum,eco,false)
  }
  function visible(target){
    const result=[]
    for(const mesh of scene.children)if(mesh.isInstancedMesh&&mesh.visible)for(let i=0;i<mesh.count;i++){
      const n=i*16,arr=mesh.instanceMatrix.array
      if(Math.abs(arr[n+12]-target.x)<.001&&Math.abs(arr[n+14]-target.z)<.001)
        result.push({mesh,opacity:mesh.geometry.getAttribute('hwOpacity').getX(i),y:arr[n+13]})
    }
    return result
  }
  return {scene,render,visible}
}

test('all twelve solid Basilica spires retain their authored stone shaft in one low-detail Eco batch',()=>{
  const f=fixture(),spires=keep.filter(site=>site.model==='spire')
  assert.equal(spires.length,12)
  let lean,full
  for(const s of spires){
    assert(insideSolid(s.x,.7,s.z),s.x+' '+s.z+' is a real solid')
    const game={time:1,player:{x:s.x-15,z:s.z,altitude:elevation(s.x-15,s.z),azimuth:Math.PI/2}}
    f.render(game,true)
    const eco=f.visible(s)
    assert.equal(eco.length,1,'A collision-bearing spire must be submitted, never absent on Eco')
    assert.equal(eco[0].opacity,1)
    assert.equal(eco[0].y,0)
    lean??=eco[0].mesh
    assert.equal(eco[0].mesh,lean)
    f.render(game,false)
    const high=f.visible(s)
    assert.equal(high.length,1)
    assert.equal(high[0].opacity,1)
    full??=high[0].mesh
    assert.equal(high[0].mesh,full)
  }
  assert.notEqual(lean,full)
  assert.equal(lean.instanceMatrix.count,spires.length)
  const low=lean.geometry.getAttribute('position'),high=full.geometry.getAttribute('position')
  assert(low.count<high.count*.45,'Use a lean silhouette, not full-detail duplication')
  // The main eight-sided shaft and its three masonry courses are identical
  // to the established belfry, not a smaller box with a hidden bumper.
  assert.deepEqual(low.array.slice(0,4*66*3),high.array.slice(0,4*66*3))
})

test('the real Eco approach to the Basilica avenue spire remains visible before the unchanged wall impact',()=>{
  const f=fixture(),target=obstacles.find(o=>o.serial===778)
  assert.equal(target.kind,'keep')
  assert.equal(target.z,508)
  assert(Math.abs(target.x-614.0118974872047)<1e-10)
  const city=new City(1,0,'sport'),p=city.player
  assert(city.travel('glass',0,{x:600,z:508,altitude:elevation(600,508),azimuth:Math.PI/2}))
  const initialWarps=city.warps
  let hit=0
  for(let n=0;n<600&&!city.hits;n++){
    if(n%35===0){
      f.render(city,true)
      const eco=f.visible(target)
      assert.equal(eco.length,1,'Visible before actual contact at tick '+n)
      assert.equal(eco[0].opacity,1)
    }
    city.step(1/120,{throttle:.65})
    hit=n+1
  }
  assert.equal(hit,175)
  assert.equal(city.hits,1)
  assert.equal(city.warps,initialWarps)
  assert.equal(city.streets.total,0)
  assert(Math.abs(p.x-608.4681474889538)<1e-6&&p.impactSpeed>11.7)
  f.render(city,true)
  assert.equal(f.visible(target).length,1)
})

test('the authored distant rise is retained, but at ordinary approach distances the physical shaft is fully grounded',()=>{
  const f=fixture(),site=keep.find(o=>o.model==='spire'&&o.z===508&&o.x>600)
  const target=obstacles.find(o=>o.kind==='keep'&&o.x===site.x&&o.z===site.z)
  const offsets=[180,150,120,100,77,20].map(distance=>{
    const game={time:1,player:{x:site.x-distance,z:site.z,altitude:elevation(site.x-distance,site.z),azimuth:Math.PI/2}}
    f.render(game,false)
    const high=f.visible(site)
    f.render(game,true)
    const eco=f.visible(site)
    assert.equal(high.length,1)
    assert.equal(eco.length,1)
    assert.equal(eco[0].y,high[0].y,'The authored skyline rise is not a quality-dependent collision discrepancy')
    return high[0].y
  })
  assert(offsets[0]<-11&&offsets[0]>-12)
  assert(offsets[3]<0&&offsets[3]>-.06)
  assert.equal(offsets[4],0)
  assert.equal(offsets[5],0)
  assert.equal(target.y,0,'The physical footprint never moves with the decorative skyline')
})
