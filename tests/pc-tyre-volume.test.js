import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {makeSkid} from '../src/skid.js'
import {createGhostDriftSmoke} from '../src/ghost-drift-smoke.js'
import {tyreVolumeVertex,tyreVolumeFragment,tyreVolumeLitFragment} from '../src/pc-tyre-volume.js'

const point=(d,x,out)=>out.set(x,0,-d)
const car=()=>({s:80,x:0,yaw:.55,slip:.52,v:22,impact:0,airY:0})
function ride(pc){
  const scene=new Scene(),step=makeSkid(scene,point,null,pc)
  return {scene,step,p:car(),smoke:scene.children[1]}
}
function tick(f,eco=false,reduced=false){
  f.p.s+=f.p.v/60
  f.step(f.p,1/60,.5,true,eco,reduced)
}
function prefix(mesh,name){
  return mesh.geometry.attributes[name].array.slice(0,mesh.geometry.instanceCount*4)
}

test('opt-in volume changes only smoke shader and bounded particle prefix, and releases to the original path',()=>{
  const flag={value:0},candidate=ride(flag),oracle=ride()
  const {smoke}=candidate,{geometry,material}=smoke
  const origin=geometry.attributes.origin,params=geometry.attributes.params
  const original=material.fragmentShader,vertex=material.vertexShader
  let max=0
  for(let i=0;i<240;i++){
    flag.value=+(i>=80&&i<160)
    tick(candidate);tick(oracle)
    assert.equal(smoke.material,material)
    assert.equal(smoke.geometry,geometry)
    assert.equal(geometry.attributes.origin,origin)
    assert.equal(geometry.attributes.params,params)
    assert.equal(candidate.scene.children.length,3)
    assert.equal(smoke.renderOrder,1)
    assert.equal(material.depthWrite,false)
    assert.equal(material.depthTest,true)
    // Tread simulation and continuity are independent of the smoke profile.
    assert.deepEqual(candidate.scene.children[0].geometry.attributes.trace.array,
      oracle.scene.children[0].geometry.attributes.trace.array)
    if(flag.value){
      assert.equal(material.vertexShader,tyreVolumeVertex)
      assert.equal(material.fragmentShader,tyreVolumeFragment)
      max=Math.max(max,geometry.instanceCount)
      assert(geometry.instanceCount<=40)
    }else{
      assert.equal(material.fragmentShader,original)
      assert.equal(material.vertexShader,vertex)
      assert.equal(geometry.instanceCount,oracle.smoke.geometry.instanceCount)
      assert.deepEqual(prefix(smoke,'origin'),prefix(oracle.smoke,'origin'))
      assert.deepEqual(prefix(smoke,'params'),prefix(oracle.smoke,'params'))
    }
  }
  assert(max>=20)
  flag.value=1;tick(candidate,true,false);assert.equal(material.fragmentShader,original)
  tick(candidate,false,true);assert.equal(material.fragmentShader,original)
  tick(candidate);assert.equal(material.fragmentShader,tyreVolumeFragment)
  flag.value=0;tick(candidate);assert.equal(material.fragmentShader,original)
})

test('ghost smoke uses the same profile at full quality and retires without new mesh ownership',()=>{
  const flag={value:0},scene=new Scene(),fx=createGhostDriftSmoke(point,flag)
  const p=car(),eye={s:80}
  const tick=(time,options={})=>{p.s+=.85;fx.update(scene,p,eye,{time,source:p,...options})}
  tick(0);assert.equal(scene.children.length,1)
  const mesh=scene.children[0],{material}=mesh,original=material.fragmentShader
  flag.value=1;tick(48);assert.equal(material.fragmentShader,tyreVolumeFragment)
  tick(96,{eco:true});assert.equal(material.fragmentShader,original)
  tick(144,{reduced:true});assert.equal(material.fragmentShader,original)
  tick(192);assert.equal(material.fragmentShader,tyreVolumeFragment)
  flag.value=0;tick(240);assert.equal(material.fragmentShader,original)
  assert.equal(scene.children[0],mesh)
  fx.dispose();assert.equal(scene.children.length,0)
})

test('desktop smoke lighting toggles hero and ghost independently of their particle geometry',()=>{
  const flag={value:1},full={value:0},sun=new Vector3(0,1,0),scene=new Scene(),step=makeSkid(scene,point,null,flag,full,sun)
  const smoke=scene.children[1],geometry=smoke.geometry,material=smoke.material,p=car()
  p.s+=1;step(p,1/60,0,true,false,false)
  assert.equal(material.fragmentShader,tyreVolumeFragment);assert.equal(material.uniforms.smokeSun,undefined)
  full.value=1;p.s+=1;step(p,1/60,0,true,false,false)
  assert.equal(material.fragmentShader,tyreVolumeLitFragment)
  const uniform=material.uniforms.smokeSun,version=material.version
  sun.set(1,0,0);p.s+=1;step(p,1/60,0,true,false,false)
  assert.equal(material.version,version);assert.equal(material.uniforms.smokeSun,uniform)
  assert.deepEqual(uniform.value.toArray(),[1,0,0])
  full.value=0;p.s+=1;step(p,1/60,0,true,false,false)
  assert.equal(material.fragmentShader,tyreVolumeFragment);assert.equal(smoke.geometry,geometry)
  const ghostScene=new Scene(),ghost=createGhostDriftSmoke(point,flag,full,sun),eye={s:80}
  ghost.update(ghostScene,p,eye,{time:0,source:p})
  const gm=ghostScene.children[0].material
  full.value=1;p.s+=1;ghost.update(ghostScene,p,eye,{time:48,source:p})
  assert.equal(gm.fragmentShader,tyreVolumeLitFragment)
  full.value=0;p.s+=1;ghost.update(ghostScene,p,eye,{time:96,source:p})
  assert.equal(gm.fragmentShader,tyreVolumeFragment);ghost.dispose()
})
