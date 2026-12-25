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

test('mobile-safe slabs halve geometry and blended coverage without halving medium thickness',()=>{
  const geometry=mobileSafe=>{
    const scene=new Scene(),air=makePcAtmosphere({mobileSafe})
    air.update(scene,true,3,0)
    const mesh=scene.children[0],{geometry,material}=mesh
    const stride=33*17
    const summary=[]
    for(let i=0;i<geometry.attributes.position.count;i+=stride){
      summary.push([geometry.attributes.position.getZ(i),geometry.attributes.thickness.getX(i)])
    }
    const result={summary,indices:geometry.index.count,vertex:material.vertexShader,fragment:material.fragmentShader}
    air.dispose()
    return result
  }
  const full=geometry(false),compact=geometry(true)
  assert.equal(compact.indices*2,full.indices)
  assert.deepEqual(full.summary,[[151,62],[98,44],[61,30],[35.5,21],[18.5,13],[8,8]])
  assert.deepEqual(compact.summary,[[129,106],[50.5,51],[14.5,21]])
  const sum=rows=>rows.reduce((a,[,thickness])=>a+thickness,0)
  assert.equal(sum(full.summary),178);assert.equal(sum(compact.summary),178)
  for(let i=0;i<compact.summary.length;i++){
    const [far,near]=full.summary.slice(2*i,2*i+2),[center,width]=compact.summary[i]
    assert.equal(width,far[1]+near[1])
    assert.equal(center,(far[0]*far[1]+near[0]*near[1])/width)
  }
  assert.equal(compact.vertex,full.vertex)
  assert.equal(compact.fragment,full.fragment)
})
