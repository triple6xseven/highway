import assert from 'node:assert/strict'
import test from 'node:test'
import {Frustum,Matrix4,Scene,ShaderMaterial,PerspectiveCamera,Vector3} from 'three'
import {Geometry} from '../src/city/blocks-view.js'
import {skyRail} from '../src/city/skyrail.js'

const open={intersectsSphere:()=>true}

test('skyrail skips only completely clipped geometry, preserving visible carriage paint and order',()=>{
  const scene=new Scene(),material=new ShaderMaterial({uniforms:{reach:{value:464}}})
  const shuttle=skyRail(scene,material,Geometry),[mesh]=scene.children
  const pv=new Matrix4(),world=new Matrix4(),point=new Vector3()
  const camera=new PerspectiveCamera(55,896/414,.23,915),frustum=new Frustum()
  const game={player:{},time:0}
  const coords=[[-280,-132],[-394,-65],[-596,202],[544,700],[1079,-1079],[-1079,1079],[-420,120]]
  const packed=(attribute,n)=>[...attribute.array.slice(n*attribute.itemSize,(n+1)*attribute.itemSize)]
  const rows=()=>Array.from({length:mesh.count},(_,i)=>({transform:packed(mesh.instanceMatrix,i),tint:packed(mesh.instanceColor,i)}))
  let dropped=0,kept=0
  for(const [x,z] of coords)for(const aspect of [896/414,414/896])for(let quadrant=0;quadrant<4;quadrant++)for(const time of [0,8,19,32]){
    const heading=quadrant*Math.PI/2+.24
    Object.assign(game.player,{x,z});game.time=time
    camera.aspect=aspect
    camera.position.set(x-6*Math.sin(heading),aspect>1?4:2.1,z+6*Math.cos(heading))
    camera.rotation.set(-.1,-heading,0,'YXZ')
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(pv)
    shuttle(game,open)
    const baseline=rows()
    shuttle(game,frustum)
    const candidate=rows()
    assert.equal(mesh.visible,candidate.length>0)
    let next=0
    for(const entry of baseline){
      if(next<candidate.length&&entry.transform.every((v,i)=>v===candidate[next].transform[i])){
        assert.deepEqual(candidate[next++].tint,entry.tint)
        kept++
        continue
      }
      // Independent conservative proof: every vertex of an omitted carriage
      // must be on the clipped side of the same plane. Test the Float32 matrix
      // actually uploaded to WebGL, not a copy of the proposed sphere logic.
      dropped++
      world.fromArray(entry.transform)
      const pos=mesh.geometry.attributes.position
      const outside=frustum.planes.some(plane=>{
        for(let i=0;i<pos.count;i++)if(plane.distanceToPoint(point.fromBufferAttribute(pos,i).applyMatrix4(world))>=-1e-4)return false
        return true
      })
      assert(outside,`potentially visible carriage removed at ${x},${z} heading ${heading} time ${time}`)
    }
    assert.equal(next,candidate.length,'visible rows must retain their original ordering')
  }
  assert(dropped>0&&kept>0)
})
