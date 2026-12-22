import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {hangarView} from '../src/city/hangar-models.js'
import {plane,heli} from '../src/city/test-rides.js'

const view=()=>{const scene=new T.Scene();return {scene,models:hangarView(scene,{shadowRange:{value:38}})}}
const player={prototype:plane,altitude:26,azimuth:.1,airY:0,airPitch:.2,bank:.28,v:36}
const meshParts=model=>model.children[0].children

test('a selected Hangar craft moves its CPU assembly then its exact vertex buffers into independent waiting stages',()=>{
  const {scene,models}=view()
  const uploads=[]
  const upload=g=>{uploads.push(g);return true}
  models.warm(0,upload)
  models.warm(100,upload)
  assert.equal(scene.children.length,0,'regular Garage cars never create a fleet preview')
  models.warm(plane,upload)
  assert.equal(uploads.length,0,'assembly and first upload do not share one budget slice')
  const [comet]=scene.children
  assert.equal(scene.children.length,1,'only the selected craft is assembled')
  assert.equal(comet.visible,false)
  assert.deepEqual(comet.position.toArray(),[0,0,0],'preparing cannot apply a simulation pose')
  const [body,propeller]=meshParts(comet).map(p=>p.geometry)
  models.warm(plane,upload)
  assert.deepEqual(uploads,[body])
  models.warm(plane,upload)
  assert.deepEqual(uploads,[body,propeller])
  models.warm(plane,upload)
  assert.deepEqual(uploads,[body,propeller],'completed stages are not repeated')
  assert(uploads.every(g=>g.drawRange.start===0&&g.drawRange.count===Infinity))
  const bytes=uploads.reduce((sum,g)=>sum+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0),0)
  assert(bytes>90_000&&bytes<140_000,'the whole Comet vertex set remains a bounded waiting task')
  assert.equal(models.visible(),0)
  assert.equal(models.place(0,player,0xff6214,5,12,1/60),comet)
  assert.equal(models.visible(),1)
  assert.equal(comet.visible,true)
  assert.deepEqual(comet.position.toArray(),[5,26,12])
  models.begin()
  assert.equal(comet.visible,false)
  assert.equal(models.visible(),0)
})

test('interrupted warming can retry one failed upload, switch exact craft, and reset after context restore',()=>{
  const {scene,models}=view()
  models.warm(plane,()=>assert.fail('expected a CPU-only step'))
  const comet=scene.children[0]
  const [body,propeller]=meshParts(comet).map(p=>p.geometry)
  const attempts=[]
  models.warm(plane,g=>{attempts.push(g);return false})
  models.warm(heli,()=>assert.fail('expected a CPU-only step, not the previously selected craft'))
  const halcyon=scene.children[1]
  assert.equal(scene.children.length,2)
  assert.equal(meshParts(halcyon).length,3)
  assert.equal(halcyon.visible,false)
  const upload=g=>{attempts.push(g);return true}
  models.warm(heli,upload)
  models.warm(plane,upload)
  models.warm(plane,upload)
  assert.deepEqual(attempts,[body,meshParts(halcyon)[0].geometry,body,propeller])
  models.resetGPU()
  models.warm(plane,upload)
  assert.equal(attempts.at(-1),body)
  assert.equal(models.place(0,player,0xffffff,0,0,0),comet)
})

test('vertex upload is an invisible mesh with no renderer state leak, clear or additional render target',async()=>{
  const {makeLens}=await import('../src/lens.js')
  let target=null,lost=false,broken=false
  const gl={DEPTH_ATTACHMENT:1,isContextLost:()=>lost}
  const seen=[]
  const renderer={
    autoClear:true,info:{},
    getContext:()=>gl,getRenderTarget:()=>target,
    setRenderTarget:()=>assert.fail('prewarming must not bind or allocate a framebuffer'),
    clear:()=>assert.fail('prewarming must not clear the visible canvas'),
    render(mesh,camera){
      assert.equal(this.autoClear,false)
      assert(mesh.isMesh&&camera.isCamera)
      assert.equal(mesh.frustumCulled,false)
      assert.equal(mesh.material.visible,false)
      seen.push([mesh,mesh.geometry])
      if(broken)throw new Error('test cleanup')
    }
  }
  const lens=makeLens(renderer)
  const body=new T.BoxGeometry(),propeller=new T.BoxGeometry()
  target={}
  assert.equal(lens.uploadGeometry(body),false)
  target=null;lost=true
  assert.equal(lens.uploadGeometry(body),false)
  assert.equal(seen.length,0)
  lost=false
  assert.equal(lens.uploadGeometry(body),true)
  assert.equal(renderer.autoClear,true)
  renderer.autoClear=false
  broken=true
  assert.throws(()=>lens.uploadGeometry(propeller),/test cleanup/)
  assert.equal(renderer.autoClear,false)
  assert.equal(seen[0][0],seen[1][0],'one private probe for all uploads')
  assert.deepEqual(seen.map(a=>a[1]),[body,propeller])
  assert.equal(seen[0][0].geometry,null,'do not retain model geometry on the private probe')
})

test('Hangar resource ownership is per renderer; park retains the identical CPU payload and craft phase',()=>{
  const a=view(),b=view(),upload=g=>true
  const p={...player,prototype:plane}
  const left=a.models.place(0,p,0xff6214,5,12,1/60)
  const partner=a.models.place(1,p,0xe89f70,-2,12,1/60)
  const right=b.models.place(0,p,0xff6214,5,12,1/60)
  const local=meshParts(left).map(m=>m.geometry),other=meshParts(right).map(m=>m.geometry)
  const rotor=meshParts(left)[1].rotation.z
  const dropped=[0,0]
  for(let i=0;i<local.length;i++){
    assert.equal(local[i],meshParts(partner)[i].geometry,'bays on one renderer reuse handles')
    assert.notEqual(local[i],other[i],'no geometry crosses renderer ownership')
    assert.deepEqual(local[i].boundingSphere,other[i].boundingSphere)
    assert.notEqual(local[i].index,other[i].index)
    assert.equal(local[i].index.array,other[i].index.array)
    for(const [key,attr] of Object.entries(local[i].attributes)){
      const pair=other[i].attributes[key]
      assert.notEqual(attr,pair)
      assert.equal(attr.array,pair.array)
      assert.equal(attr.normalized,pair.normalized)
      assert.equal(attr.isFloat16BufferAttribute,pair.isFloat16BufferAttribute)
    }
    assert.equal(local[i].attributes.finish.isFloat16BufferAttribute,true)
    local[i].addEventListener('dispose',()=>dropped[0]++)
    other[i].addEventListener('dispose',()=>dropped[1]++)
  }
  a.models.warm(plane,upload)
  b.models.warm(plane,upload)
  b.models.warm(plane,upload)
  a.models.begin()
  assert.deepEqual(dropped,[0,0],'a new City frame or Hide is not a GPU retirement')
  a.models.parkGPU()
  a.models.parkGPU()
  assert.deepEqual(dropped,[2,0],'repeated park cannot drop a fresh or another world')
  b.models.warm(plane,()=>assert.fail('the other renderer should remain warmed'))
  a.models.warm(plane,g=>{assert.equal(g,local[0]);return true})
  a.models.warm(plane,g=>{assert.equal(g,local[1]);return true})
  assert.equal(a.models.place(0,p,0xff6214,5,12,0),left)
  assert.equal(meshParts(left)[1].rotation.z,rotor)
  assert.equal(meshParts(left)[1].geometry,local[1])
  a.models.parkGPU()
  assert.deepEqual(dropped,[4,0],'the new residency is released on the second exit')
})
