import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Material,Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {surfaceTiles} from '../src/city/surface-tiles.js'

// A custom visibility owner forces the original exact box path on one
// instance; compare what Three actually submits, including pending uploads.
test('City terrain row culling preserves wrapped draws, detail and boundary-touching tiles',()=>{
  const material=new Material(),u={reach:{value:378},resolution:{value:{y:1393}}}
  const create=()=>{const scene=new Scene();return {draw:surfaceTiles(scene,material,u,material),tiles:scene.children}}
  const fast=create(),ref=create()
  const camera=new PerspectiveCamera(),matrix=new Matrix4(),frustum=new Frustum()
  const original={intersectsBox:box=>frustum.intersectsBox(box)}
  let seen=0
  function check(p){
    fast.draw(p,frustum,camera.position);ref.draw(p,original,camera.position)
    for(let i=0;i<8;i++){
      const a=fast.tiles[i],b=ref.tiles[i];seen+=a.geometry.instanceCount
      assert.equal(a.visible,b.visible);assert.equal(a.geometry.instanceCount,b.geometry.instanceCount)
      assert.deepEqual(a.geometry.attributes.tileOrigin.array.subarray(0,a.geometry.instanceCount*2),b.geometry.attributes.tileOrigin.array.subarray(0,b.geometry.instanceCount*2))
      assert.equal(a.geometry.attributes.tileOrigin.version,b.geometry.attributes.tileOrigin.version)
      assert.deepEqual(a.geometry.attributes.tileOrigin.updateRanges,b.geometry.attributes.tileOrigin.updateRanges)
      a.geometry.attributes.tileOrigin.clearUpdateRanges();b.geometry.attributes.tileOrigin.clearUpdateRanges()
    }
  }
  for(let i=0;i<384;i++){
    const p={x:1049+32*Math.sin(i*.108)+2160*(i%3-1),z:-1051+41*Math.sin(i*.072)}
    u.reach.value=[244,378,525,2300][i%4];u.resolution.value.y=i%2?1393:3014
    camera.fov=i%2?57:82;camera.aspect=i%2?3014/1393:1393/3014
    camera.near=.23;camera.far=i%3?920:2200;camera.updateProjectionMatrix()
    camera.position.set(p.x-5*Math.cos(i*.172),2+i%35,p.z+5*Math.sin(i*.172))
    camera.rotation.set(Math.sin(i*.217)*.57,i*.246,Math.sin(i*.09)*.15,'YXZ')
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    check(p)
  }
  // Axis-aligned and nearly axis-aligned planes, crossing an exact tile
  // edge a fraction of a metre at a time; include an entirely clipped row.
  const p={x:1079.99,z:-1079.99}
  for(const n of [new Vector3(1,0,0),new Vector3(-1,0,0),new Vector3(1e-13,0,1),new Vector3(0,1,0)]){
    for(const delta of [-.000001,0,.000001]){
      for(const plane of frustum.planes)plane.setComponents(0,1,0,1e4)
      frustum.planes[0].set(n,Math.abs(n.y)>.9?-.04+delta:-(1080*n.x-1080*n.z)+delta)
      check(p)
    }
  }
  assert.ok(seen>1000)
})
