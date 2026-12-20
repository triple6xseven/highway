import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Object3D,Scene} from 'three'
import {SceneryRoot} from '../src/scenery-root.js'

function arrange(root){
  const scene=new Scene(),parent=new Group(),child=new Object3D(),leaf=new Object3D()
  scene.add(parent);parent.add(root);root.add(child);child.add(leaf)
  // Force a one-shot parent invalidation instead of Three's normal per-frame
  // composition. The next visible update must be right even without force.
  for(const node of [scene,parent,root])node.matrixAutoUpdate=false
  leaf.scale.set(2,.5,3);leaf.position.set(1,2,-1)
  scene.updateMatrixWorld(true)
  return {scene,parent,root,child,leaf}
}
test('parked scenery skips descendant matrices and resumes on the first visible frame',()=>{
  const a=arrange(new Group()),b=arrange(new SceneryRoot())
  const orig=b.child.updateMatrixWorld
  let visits=0
  b.child.updateMatrixWorld=function(force){visits++;orig.call(this,force)}
  for(const g of [a,b]){
    g.root.visible=false
    g.parent.position.set(14,3,-8);g.parent.rotation.y=.27;g.parent.updateMatrix()
    g.child.position.set(-5,.25,8);g.child.rotation.z=.34
    g.scene.updateMatrixWorld()
    g.scene.updateMatrixWorld()
  }
  assert.equal(visits,0)
  assert.notDeepEqual(b.leaf.matrixWorld.elements,a.leaf.matrixWorld.elements)
  for(const g of [a,b]){g.root.visible=true;g.scene.updateMatrixWorld()}
  assert.equal(visits,1)
  for(const k of ['root','child','leaf'])assert.deepEqual(b[k].matrixWorld.elements,a[k].matrixWorld.elements)
  for(const g of [a,b]){g.root.visible=false;g.root.matrix.makeTranslation(4,5,6);g.root.matrixWorldNeedsUpdate=true;g.scene.updateMatrixWorld();g.root.visible=true;g.scene.updateMatrixWorld()}
  assert.equal(visits,2)
  assert.deepEqual(b.leaf.matrixWorld.elements,a.leaf.matrixWorld.elements)
  assert.notDeepEqual(b.leaf.matrixWorld.elements,new Matrix4().elements)
})
