import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Geometry} from '../src/city/prop-geometry.js'
import {Geometry as CompatibleGeometry,TileWriter} from '../src/city/blocks-view.js'

test('city prop writer keeps the renderer contract without owning the renderer',()=>{
  assert.equal(Geometry,CompatibleGeometry)
  assert.ok(new TileWriter() instanceof Geometry)
  const w=new Geometry()
  const corners=[[-2,1.25,4],[0,2,1],[.5,0,2],[6,-4,9]]
  w.quad(...corners,0xa12bfe,30)
  w.box(3,4,5,7,9,11,0x310aac,4)
  const mesh=w.finish()
  const pos=mesh.getAttribute('position'),tint=mesh.getAttribute('tint')
  assert.equal(pos.count,28)
  assert.deepEqual([...pos.array.slice(0,12)],corners.flat())
  assert.equal(tint.count,28)
  for(let i=0;i<28;i++)assert.deepEqual([...tint.array.slice(i*4,i*4+4)],
    i<4?[0xa1,0x2b,0xfe,30]:[0x31,0x0a,0xac,4])
  assert.ok(mesh.index.array instanceof Uint16Array)
  for(let i=0;i<7;i++)assert.deepEqual([...mesh.index.array.slice(i*6,i*6+6)],[0,1,2,0,2,3].map(n=>n+i*4))
  assert.deepEqual(mesh.drawRange,{start:0,count:42})
  mesh.dispose()
})
