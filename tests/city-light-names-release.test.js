import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {lightNames} from '../src/city/light-names.js'

test('idle City Last Light label owners release the active field and can reuse the overlay on reentry',()=>{
  const tags=[],layer={hidden:true,append:tag=>tags.push(tag)}
  const old=globalThis.document
  globalThis.document={getElementById:()=>layer,createElement:()=>({hidden:true,dataset:{},style:{}})}
  try{
    const names=lightNames(),camera=new PerspectiveCamera(65,2,.1,120)
    camera.updateMatrixWorld()
    const game=name=>({player:{ridge:null},arena:{driving:true,field:{cars:[{id:4}]},mine:{pair:null},name:()=>name}})
    function draw(g){
      assert(names.begin(g,camera,720,360))
      assert(names.mark(4,0,0,-12,14))
      names.finish()
      assert.equal(layer.hidden,false)
      assert.equal(tags[4].hidden,false)
    }
    draw(game('First rival'))
    names.clear();names.clear()
    assert(layer.hidden&&tags.every(t=>t.hidden))
    assert.equal(names.mark(4,0,0,-12,14),false,'The old active game is no longer available to mark()')
    draw(game('Second rival'))
    assert.equal(tags[4].textContent,'AI  Second rival')
    assert.equal(names.begin({arena:null},camera,720,360),false)
    assert(layer.hidden&&tags.every(t=>t.hidden))
  }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old}
})
