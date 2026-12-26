import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Object3D,Scene} from 'three'
import {RoadScene,SceneryRoot} from '../src/scenery-root.js'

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


test('world and route roots skip hidden direct children, including changes while parked',()=>{
  function make(Root,Branch){
    const scene=new Root(),bank=new Branch(),actor=new Object3D(),wheel=new Object3D()
    scene.matrixAutoUpdate=bank.matrixAutoUpdate=false
    actor.matrixAutoUpdate=false;actor.position.set(1,2,-4);actor.updateMatrix()
    wheel.position.set(-.6,.32,-1);wheel.scale.set(1,.9,.8)
    scene.add(bank);bank.add(actor);actor.add(wheel)
    let visits=0
    const update=actor.updateMatrixWorld
    actor.updateMatrixWorld=function(force){visits++;update.call(this,force)}
    return {scene,bank,actor,wheel,get visits(){return visits}}
  }
  const a=make(Scene,Group),b=make(RoadScene,SceneryRoot)
  for(const q of [a,b]){
    q.scene.updateMatrixWorld(true)
    q.actor.visible=false
    q.bank.position.set(7,-2,-4);q.bank.updateMatrix()
    q.scene.updateMatrixWorld();q.scene.updateMatrixWorld()
    q.bank.visible=false
    q.scene.position.set(-3,4,0);q.scene.updateMatrix()
    q.scene.updateMatrixWorld();q.scene.updateMatrixWorld()
  }
  assert.equal(a.visits,5);assert.equal(b.visits,1)
  for(const q of [a,b]){
    q.bank.visible=true;q.scene.updateMatrixWorld()
    q.actor.visible=true;q.scene.updateMatrixWorld()
  }
  assert.equal(b.visits,2)
  for(const key of ['scene','bank','actor','wheel'])assert.deepEqual(a[key].matrixWorld.elements,b[key].matrixWorld.elements)
})

test('a hidden static batch can change owner without carrying its old world transform',()=>{
  const scene=new RoadScene(),a=new SceneryRoot(),b=new SceneryRoot(),actor=new Object3D(),leaf=new Object3D()
  for(const node of [scene,a,b,actor,leaf])node.matrixAutoUpdate=false
  a.position.x=30;a.updateMatrix();b.position.x=-90;b.updateMatrix()
  actor.position.x=4;actor.updateMatrix();leaf.position.x=2;leaf.updateMatrix()
  scene.add(a,b);a.add(actor);actor.add(leaf);scene.updateMatrixWorld()
  assert.equal(leaf.matrixWorld.elements[12],36)
  actor.visible=false;b.add(actor);scene.updateMatrixWorld()
  assert.equal(leaf.matrixWorld.elements[12],36)
  actor.visible=true;scene.updateMatrixWorld()
  assert.equal(leaf.matrixWorld.elements[12],-84)
})
