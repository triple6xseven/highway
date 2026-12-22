import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BufferGeometry,Frustum,Group,Matrix4,PerspectiveCamera,PlaneGeometry,Vector3,Scene} from 'three'
import {prepareSeaWindow,waveGrid} from '../src/sea-window.js'
import {makeHorizon} from '../src/horizon.js'

test('all wave rows that may enter the clip volume survive ordinary, split, rolled and rear views',()=>{
  const geometry=new BufferGeometry(),trim=prepareSeaWindow(geometry)
  const {width,depth,rows,columns}=waveGrid
  const scene=new Group(),cam=new PerspectiveCamera(),f=new Frustum(),m=new Matrix4()
  scene.add(cam)
  const box=new Box3(new Vector3(),new Vector3())
  let avoided=0
  for(let i=0;i<720;i++){
    const rear=i%2?-1:1,wide=i%3?.0:1
    scene.rotation.y=i%9===0?.37:0
    cam.position.set(Math.sin(i*.07)*17,1.3+(i%21)*.39,3+(i%9)-.5)
    cam.rotation.set(Math.sin(i*.17)*.43,Math.PI*(i%2)+(i%7===0?i*.19:Math.sin(i*.2)*.08),Math.sin(i*.1)*.15,'YXZ')
    cam.fov=39+i%37;cam.aspect=i%3?896/414:414/896;cam.near=.1;cam.far=290+i%274
    const [w,h]=i%3?[896,414]:[414,896]
    cam.setViewOffset(w,h,i%2?70:-32,38,w,h)
    trim(cam,rear,wide)
    f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    const {start,count}=geometry.drawRange,first=start/(columns*6),last=first+count/(columns*6)
    assert(first>=0&&last<=rows&&Number.isInteger(first)&&Number.isInteger(last))
    avoided+=rows-(last-first)
    for(let row=0;row<rows;row++){
      const z=-depth*.5+row*(depth/rows)-204*rear
      box.min.set(-width*.5,-3.6-55*wide-.59,z)
      box.max.set(width*.5,-3.6-55*wide+.59,z+depth/rows)
      if(f.intersectsBox(box))assert(row>=first&&row<last,'Camera '+i+' dropped wave row '+row)
    }
  }
  assert(avoided>720*3,'Typical road views should really trim rows')
})
test('untrimmed sea layout still stores the same indexed wave vertices without unused streams',()=>{
  const scene=new Scene()
  makeHorizon(scene,{})
  const sea=scene.children.find(x=>x.material.vertexShader.includes('p.z-=204.'))
  assert.deepEqual(Object.keys(sea.geometry.attributes),['position'])
  assert.equal(sea.geometry.index.count,78000)
  const before=new PlaneGeometry(930,500,130,100).rotateX(-Math.PI/2)
  const old=before.attributes.position,next=sea.geometry.attributes.position
  assert.deepEqual(sea.geometry.index.array,before.index.array)
  assert.equal(next.count,13231)
  for(let i=0;i<next.count;i++){
    assert.equal(next.getX(i),old.getX(i));assert.equal(next.getZ(i),old.getZ(i))
  }
  assert.equal(before.attributes.normal.array.byteLength+before.attributes.uv.array.byteLength,264620)
})
