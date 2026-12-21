import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {makeSkid} from '../src/skid.js'

test('City collision sparks retain their birth directions without recomputing them each draw',t=>{
  const scene=new Scene()
  const update=makeSkid(scene,null,{wrap:x=>x,angle:x=>x})
  const sparks=scene.children[2]
  const p={s:1,x:4,z:9,altitude:.9,grade:0,bank:0,slip:0,v:0}
  const a=-.47,b=1.19
  let calls=0,rows=0,mixed=false
  const sin=Math.sin,cos=Math.cos
  for(const [name,fn] of [['sin',sin],['cos',cos]]){
    t.mock.method(Math,name,angle=>{
      if(angle===a||angle===b)calls++
      return fn(angle)
    })
  }
  for(let i=0;i<32;i++){
    p.yaw=i===0?a:i===4?b:2.4
    p.impact=i===0||i===4?.9:0
    update(p,1/60,0,true,false,false)
    const field=sparks.geometry.attributes.params
    const headings=new Set()
    for(let n=0;n<sparks.geometry.instanceCount;n++){
      const angle=Math.atan2(field.getX(n),-field.getZ(n))
      const expected=Math.abs(angle-a)<1e-6?a:b
      assert.ok(Math.abs(angle-expected)<1e-6)
      if(i<4)assert.equal(expected,a)
      headings.add(expected)
      rows++
    }
    mixed||=headings.size===2
  }
  assert.ok(mixed,'old and new bursts share live pool slots without changing direction')
  assert.equal(sparks.visible,false)
  t.diagnostic(`${rows} visible rows from two impacts, ${calls} heading sin/cos evaluations`)
  assert.ok(calls<=4,'a City burst needs at most one sine/cosine pair for every spark it emits')
})
