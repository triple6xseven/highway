import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {makePcAtmosphere} from '../src/pc-atmosphere.js'
test('the atmospheric pass is opt-in, shared across scenes, and fully released when disabled',()=>{
  const a=new Scene(),b=new Scene(),air=makePcAtmosphere(),sun=new Vector3(-.171,.19,-1).normalize()
  air.update(a,false,0,0,sun);assert.equal(a.children.length,0)
  air.update(a,true,0,1,sun);assert.equal(a.children.length,0)
  air.update(a,true,1,0,sun);const mesh=a.children[0]
  assert.equal(a.children.length,1);assert(mesh.material.depthTest);assert(!mesh.material.depthWrite)
  assert.equal(mesh.geometry.index.count,6*32*16*6)
  assert.deepEqual(mesh.material.uniforms.sunlight.value.toArray(),sun.toArray())
  air.update(b,true,2,0,null);assert.equal(a.children.length,0);assert.equal(b.children[0],mesh)
  assert.equal(mesh.material.uniforms.sunlight.value.length(),0)
  air.update(b,true,3,1,null);assert(!mesh.visible)
  air.update(b,true,4,0,null);assert(mesh.visible)
  let disposed=0;mesh.geometry.addEventListener('dispose',()=>disposed++);mesh.material.addEventListener('dispose',()=>disposed++)
  air.update(b,false,5);air.dispose();assert.equal(disposed,2);assert.equal(b.children.length,0)
})
