import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Scene} from 'three'
import {makeGarden} from '../src/city/garden.js'
import {wrap,size} from '../src/city/atlas.js'

test('reef broad phase preserves all in-range plants and exact clipped instance rows across the seam',()=>{
  const scene=new Scene(),plants=[]
  const u={abyss:{value:.91}}
  // Every planted bed paints one ground shadow, regardless of type/LOD.
  const tick=makeGarden(scene,u,(x,z,_w,_h,kind)=>{if(!kind)plants.push({x,z})})
  const camera=new PerspectiveCamera(55,1,.11,1490),pv=new Matrix4(),frustum=new Frustum()
  const meshes=scene.children
  const snapshot=()=>meshes.map(m=>m.instanceMatrix.array.slice(0,16*m.count))
  const states=[[-280,-700],[-1,-381],[208,-466],[-264,-910],[278,1079],[294,-1083],[294,1079+size],[0,650]]
  let visited=0,probed=0,drawn=0,capped=0
  for(const [x,z] of states)for(const eco of [true,false]){
    const radius=eco?76:136
    camera.position.set(x,7,z)
    let inRange=0
    tick(camera.position,{intersectsBox:()=>true,intersectsSphere:()=>{inRange++;return false}},eco)
    const expected=plants.filter(p=>(p.x-x)**2+wrap(p.z-z)**2<=radius**2).length
    assert.equal(inRange,expected,'cell distance checks must include every in-range shadow')
    for(const aspect of [844/390,390/844])for(const yaw of [0,.82,2.1,3.8,5.3,null]){
      camera.position.y=yaw===null?350:7 // overhead aircraft, as well as a low chase camera
      camera.aspect=aspect
      camera.rotation.set(yaw===null?-Math.PI/2:-.12,-yaw,.08,'YXZ')
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      // First do the exact per-plant test without any coarse camera rejection.
      tick(camera.position,{intersectsBox:()=>true,intersectsSphere:s=>frustum.intersectsSphere(s)},eco)
      const reference=snapshot()
      visited+=inRange
      tick(camera.position,{intersectsBox:b=>frustum.intersectsBox(b),intersectsSphere:s=>{
        probed++;return frustum.intersectsSphere(s)
      }},eco)
      assert.deepEqual(snapshot(),reference)
      for(const m of meshes){
        assert.equal(m.visible,m.count>0)
        drawn+=m.count
        if(m.count===m.instanceMatrix.count)capped++
      }
    }
  }
  assert(drawn>2000&&capped>0,'exercise both populated and fully subscribed instance batches')
  assert(probed<visited*.90,'real camera planes must eliminate whole beds before the per-plant test')
})
