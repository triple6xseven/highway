import test from 'node:test'
import assert from 'node:assert/strict'
import {DataTexture,CanvasTexture} from 'three'
import {releaseCityMaps} from '../src/city-scene-preparation.js'

function owner(shared){
  const image={width:512,height:1024}
  const ink=new DataTexture(new Uint8Array(16).fill(42),2,2)
  const signs=new CanvasTexture(image),height=new DataTexture(shared,2,2)
  return {image,ink,signs,height,u:{cityInk:{value:ink},adverts:{value:signs},
    heightField:{value:height},tideMap:{value:null},rough:{value:new DataTexture()}}}
}
test('park releases only the owned GPU maps; exactly the same City source remains uploadable',()=>{
  const a=owner(new Float32Array(4)), pixels=a.ink.image.data, events=[]
  for(const t of [a.ink,a.signs,a.height,a.u.rough.value])
    t.addEventListener('dispose',()=>events.push(t))
  releaseCityMaps(a.u)
  assert.deepEqual(new Set(events),new Set([a.ink,a.signs,a.height]))
  assert.equal(a.u.cityInk.value,a.ink)
  assert.equal(a.ink.image.data,pixels)
  assert.deepEqual([...pixels],[...new Uint8Array(16).fill(42)])
  assert.equal(a.signs.image,a.image)
  assert.deepEqual([a.image.width,a.image.height],[512,1024])
})
test('terminal release empties owned backing stores, tolerates partial construction and spares another renderer',()=>{
  const shared=new Float32Array([1,2,3,4])
  const a=owner(shared),b=owner(shared),rough=a.u.rough.value
  let disposals=0
  a.signs.addEventListener('dispose',()=>disposals++)
  releaseCityMaps(a.u,true)
  releaseCityMaps(a.u,true)
  assert.equal(disposals,1)
  for(const name of ['heightField','adverts','cityInk','tideMap'])assert.equal(a.u[name].value,null)
  for(const t of [a.ink,a.signs,a.height])assert.equal(t.image,null)
  assert.deepEqual(a.image,{width:0,height:0})
  assert.equal(a.u.rough.value,rough)
  assert.equal(b.u.adverts.value,b.signs)
  assert.deepEqual(b.image,{width:512,height:1024})
  assert.equal(b.height.image.data,shared)
  assert.deepEqual([...shared],[1,2,3,4])
})
