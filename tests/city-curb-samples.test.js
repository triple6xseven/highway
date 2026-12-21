import test from 'node:test'
import assert from 'node:assert/strict'
import {chunks} from '../src/city/blocks.js'
import {TileWriter,sidewalk} from '../src/city/blocks-view.js'
import {gateTile} from '../src/city/climbs.js'
import {faceByFace} from './city-curb-reference.js'

test('reused curb rows produce exactly the original packed geometry throughout City',()=>{
  const direct=new TileWriter(),reused=new TileWriter()
  const bytes=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)
  let pavedTiles=0
  for(const c of chunks){
    const gate=gateTile(c.x,c.z)
    faceByFace(direct,c,gate)
    sidewalk(reused,c,gate)
    const a=direct.finish(),b=reused.finish(),at=c.x+','+c.z
    if(a.index.count)pavedTiles++
    assert.deepEqual(bytes(b.index.array),bytes(a.index.array),'indices at '+at)
    for(const name of ['position','tint'])
      assert.deepEqual(bytes(b.attributes[name].array),bytes(a.attributes[name].array),name+' at '+at)
  }
  assert(pavedTiles>250,'inspect actual paved tiles, not just empty geometry')
})
