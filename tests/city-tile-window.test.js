import test from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter} from '../src/city/blocks-view.js'
import {prepareTileWindow} from '../src/city/tile-window.js'
import {indexWindow} from '../src/draw-window.js'

test('Packed city tile windows preserve Three bounds across materials and writer reuse',()=>{
  const writer=new TileWriter()
  for(const tile of [-1,0,1]){
    for(let i=0;i<32;i++){
      const x=tile*720+i*.73,z=tile*650+i*.28
      writer.box(x,i%5-7,z,15.2,2+i*.71,3.8,0x443311,tile===0?0:5)
    }
    const geometry=writer.finish()
    try{
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
      const box=geometry.boundingBox.clone(),sphere=geometry.boundingSphere.clone()
      const expected=indexWindow(geometry)
      assert.ok(expected.bounds.length>6,'exercise the union of multiple windows')

      const actual=prepareTileWindow(geometry)
      assert.ok(geometry.boundingBox.equals(box))
      assert.ok(geometry.boundingSphere.equals(sphere))
      assert.deepEqual(actual,expected)
    }finally{geometry.dispose()}
  }
})

test('Empty packed city tile keeps an empty box and zero-radius sphere',()=>{
  const geometry=new TileWriter().finish()
  try{
    assert.equal(prepareTileWindow(geometry).count,0)
    assert.ok(geometry.boundingBox.isEmpty())
    assert.equal(geometry.boundingSphere.radius,0)
    assert.deepEqual(geometry.boundingSphere.center.toArray(),[0,0,0])
  }finally{geometry.dispose()}
})
