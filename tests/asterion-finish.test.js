import test from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter,facadeMaterial} from '../src/city/blocks-view.js'
import {templeBay,templeFacing} from '../src/city/asterion-finish.js'
import {carved} from '../src/city/monuments.js'

const temple={x:-393.76,z:85.17,w:25.34,d:20.91,y:-6,h:27.05,top:21.05,kind:'marble',area:3}
function mesh(finish){
  const writer=new TileWriter()
  writer.templeFinish=finish
  assert.ok(carved(writer,temple))
  return writer.finish()
}

test('Asterion finish adds no triangles or silhouette changes to the temple',()=>{
  const base=mesh(false),styled=mesh(true)
  assert.equal(base.index.count,styled.index.count)
  let marked=0
  for(let i=0;i<base.index.count;i++){
    const a=base.index.getX(i),b=styled.index.getX(i)
    for(const key of ['getX','getY','getZ']){
      assert.equal(base.attributes.position[key](a),styled.attributes.position[key](b))
      assert.equal(base.attributes.tint[key](a),styled.attributes.tint[key](b))
    }
    const kind=styled.attributes.tint.getW(b)
    if(kind===templeFacing){
      marked++
      assert.equal(base.attributes.tint.getW(a),4)
      // The finish only replaces the tag on the original six-sided body,
      // never the columns, roof, accent lights, street or landmark details.
      assert.equal(b%4,[0,1,2,0,2,3][i%6])
    }else assert.equal(base.attributes.tint.getW(a),kind)
  }
  assert.equal(marked,36)
  assert.equal(templeBay,.205)
})

test('Asterion finish compiles only into the two desktop facade programs',()=>{
  for(const interior of [false,true]){
    const mobile=facadeMaterial({},interior)
    const desktop=facadeMaterial({},interior,true)
    assert.equal(mobile.defines.FACADE_RELIEF,undefined)
    assert.equal(desktop.defines.FACADE_RELIEF,1)
    assert.equal(desktop.defines.INSIDE_FACADE,interior?1:undefined)
    mobile.dispose();desktop.dispose()
  }
})
