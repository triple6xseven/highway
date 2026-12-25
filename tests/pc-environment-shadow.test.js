import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter} from '../src/city/blocks-view.js'
import {cityShadowGeometry,pcEnvironmentShadowBudget as B} from '../src/pc-shadows.js'

test('real City packed tile extracts only substantial static side faces, never road/water/dynamic/curb',()=>{
  const w=new TileWriter()
  w.box(0,0,0,4,8,4,0x30285d,1)
  w.box(10,0,0,2,7,2,0xffffff,160) // animated arch
  w.box(20,0,0,2,7,2,0xffffff,200) // animated shelter
  w.box(30,0,0,2,7,2,0x0000ff,9) // water
  w.box(40,0,0,2,7,2,0xffffff,2) // emissive decal
  w.box(50,0,0,2,.2,2,0xffffff,4) // curb
  w.quad([60,0,0],[60,0,3],[64,0,3],[64,0,0],0xffffff,0) // flat deck
  const src=w.finish(),before=src.attributes.position.array.slice(),out=cityShadowGeometry(src)
  assert(out);assert.equal(out.attributes.position.count/3,8);assert.equal(out.boundingBox.min.x,-2);assert.equal(out.boundingBox.max.x,2)
  assert.deepEqual(src.attributes.position.array,before);assert.notEqual(out.attributes.position.array,src.attributes.position.array)
  let originalDisposed=0;src.addEventListener('dispose',()=>originalDisposed++);out.dispose();assert.equal(originalDisposed,0)
})
test('dense tile admission rejects rather than silently cutting a partial structural face',()=>{
  const w=new TileWriter()
  for(let i=0;i<Math.floor(B.tileCapacity/8)+1;i++)w.box(i*4,0,0,2,4,2,0xffffff,1)
  assert.equal(cityShadowGeometry(w.finish()),null)
})
