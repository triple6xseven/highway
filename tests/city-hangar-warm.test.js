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
