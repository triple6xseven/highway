import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ghostPlateAnchor,stackGhostPlate} from '../src/ghost-plate-anchor.js'

function camera(w,h){
  const view=new PerspectiveCamera(55,w/h,.1,500)
  view.rotation.set(.14,.28,.61,'YXZ')
  view.setViewOffset(w,h,17,-6,w,h)
  view.updateMatrixWorld()
  return view
}

test('a rolled chase camera keeps each label over its own rendered chassis X',()=>{
  for(const [w,h] of [[1195,552],[667,375],[414,896],[340,400]]){
    const c=camera(w,h)
    const world=new Vector3(-.25,-.61,-18).applyMatrix4(c.matrixWorld)
    const out={},body=new Vector3(),roof=new Vector3()
    assert(ghostPlateAnchor(world,c,w,h,body,roof,out))
    const expected=Math.round((1+body.x)*w/2),old=Math.round((1+roof.x)*w/2)
    assert.equal(out.x,expected)
    assert.notEqual(out.x,old,'the tilted camera skews a tall world-axis offset horizontally')
    assert.equal(out.y,Math.round((1-roof.y)*h/2))
  }
})

test('an edge plate shrinks or hides without moving its anchor into the next lane',()=>{
  const w=896,h=414,c=new PerspectiveCamera(54,w/h,.1,100),out={}
  c.updateMatrixWorld()
  const near=new Vector3(-.81,-.06,.97).unproject(c)
  near.y-=.72
  assert(ghostPlateAnchor(near,c,w,h,new Vector3(),new Vector3(),out))
  assert.equal(out.x,Math.round(.19*w/2))
  assert(out.fit<190&&out.fit>65)
  const off=new Vector3(-.97,-.06,.97).unproject(c)
  off.y-=.72
  assert.equal(ghostPlateAnchor(off,c,w,h,new Vector3(),new Vector3(),out),false)
})

test('crowded plates stack up instead of covering the second chassis',()=>{
  const front={x:375,y:124,visible:true}
  assert.equal(stackGhostPlate(357,133,front),99)
  assert.equal(stackGhostPlate(357,113,front),99)
  assert.equal(stackGhostPlate(357,162,front),162)
  assert.equal(stackGhostPlate(101,133,front),133)
  assert.equal(stackGhostPlate(357,33,{...front,y:39}),14,
    'an off-screen stack can be concealed rather than pushed down')
})
