import assert from 'node:assert/strict'
import test from 'node:test'
import {BufferGeometry,Float32BufferAttribute,Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {drawWindow,drawPassWindow,packedWindow} from '../src/draw-window.js'

function terrain(){
  const points=[],indices=[]
  // Uneven winding road: leave a partial final visibility cluster.
  for(let i=0;i<27;i++){
    const x=Math.sin(i*.72)*245,y=Math.cos(i*.47)*55,z=-i*28
    const v=points.length/3
    points.push(x-9,y,z,x+9,y-4,z+3,x,y+12,z-21)
    for(let n=0;n<(i===26?38:64);n++)indices.push(v,v+1,v+2)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  return geo
}

test('coarse draw-window rejection preserves every original visible ordered range',()=>{
  const geo=terrain(),frustum=new Frustum(),pv=new Matrix4()
  const offset=new Vector3(),target=new Vector3(),camera=new PerspectiveCamera(55,1182/546,.23,915)
  let visible=0,hidden=0
  for(const transform of [null,new Matrix4().makeScale(-1,1,-1).setPosition(91,13,-310)]){
    geo.setDrawRange(0,geo.index.count)
    const window=packedWindow(geo,transform)
    assert.equal(window.coarse.length,24)
    const original={bounds:window.bounds,count:window.count}
    for(const seam of [0,2160])for(const x of [-270,-70,0,180,302])for(const z of [-600,-80,190])for(const look of [-170,65,630]){
      offset.set(seam,0,-seam)
      camera.position.set(x+offset.x,36,z+offset.z)
      camera.lookAt(target.set(offset.x,19,look+offset.z));camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const range of [83,264,711]){
        const a=drawWindow(geo,original,offset,frustum,camera.position,range),expanded={...geo.drawRange}
        const b=drawWindow(geo,window,offset,frustum,camera.position,range)
        assert.equal(a,b)
        assert.deepEqual(expanded,geo.drawRange)
        assert.equal(drawPassWindow(geo,window,offset,frustum,camera.position,range),a)
        assert.deepEqual(expanded,geo.drawRange)
        if(a)visible++;else hidden++
      }
    }
  }
  assert(visible>50&&hidden>50)
})

test('fully visible endpoints pay only the original two exact tests',()=>{
  const geo=terrain(),window=packedWindow(geo),eye=new Vector3()
  let tests=0
  const all={intersectsBox(){tests++;return true}}
  assert(drawWindow(geo,window,eye,all,eye,3000))
  assert.equal(geo.drawRange.count,geo.index.count)
  assert.equal(tests,2)
})
