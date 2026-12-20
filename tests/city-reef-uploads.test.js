import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector2} from 'three'
import {WebGLAttributes} from 'three/src/renderers/webgl/WebGLAttributes.js'
import {makeWraiths} from '../src/wraiths.js'

function webGL(){
  let current
  let bytes=0,calls=0
  const gl={ARRAY_BUFFER:1,FLOAT:2,createBuffer(){return {}},bindBuffer(_type,buffer){current=buffer},
    bufferData(_target,array){
      current.data=array.slice()
      calls++;bytes+=array.byteLength
    },bufferSubData(_target,offset,array,first=0,count=array.length){
      current.data.set(array.subarray(first,first+count),offset/array.BYTES_PER_ELEMENT)
      calls++;bytes+=count*array.BYTES_PER_ELEMENT
    }}
  const attributes=WebGLAttributes(gl)
  return {
    get bytes(){return bytes},get calls(){return calls},
    draw(mesh){
      const attr=mesh.instanceMatrix
      attributes.update(attr,gl.ARRAY_BUFFER)
      return attributes.get(attr).buffer.data.subarray(0,mesh.count*attr.itemSize)
    }
  }
}

test('City reef submits only populated wraith transforms without changing either draw',()=>{
  const rig=compact=>{
    const scene=new Scene()
    const u={clock:{value:0},resolution:{value:new Vector2(960,444)},aspect:{value:960/444}}
    const at=(d,x,to)=>to.set(x*1.52,5,-d)
    const update=makeWraiths(scene,u,at,compact)
    return {scene,u,update}
  }
  const a=rig(false),b=rig(true)
  let gpus=[webGL(),webGL()],firstOrRestored=true
  let baselineBytes=0,compactBytes=0,active=0,hidden=0
  const states=new Set()
  for(let n=0;n<240;n++){
    if(n===131){gpus=[webGL(),webGL()];firstOrRestored=true}
    const eco=n>=97&&n<131||n>=192
    const strength=n===16||n===94||n===130?.001:.7
    const player={s:n*6.177-400}
    for(const {u,update} of [a,b]){
      // Simulate multiple updates without any draw, as well as many
      // actually submitted poses, both crossing into Eco and leaving it.
      u.clock.value=n/60
      update(player,strength,eco,false)
      if(n%7===0)update({s:player.s+.67},strength,eco,false)
    }
    const before=gpus.map(gl=>[gl.calls,gl.bytes])
    let expected=0,draws=0
    for(let i=0;i<2;i++){
      const left=a.scene.children[i],right=b.scene.children[i]
      assert.deepEqual([right.visible,right.count],[left.visible,left.count])
      if(!left.visible){hidden++;continue}
      states.add(left.count)
      assert.deepEqual(gpus[1].draw(right),gpus[0].draw(left))
      expected+=right.count*right.instanceMatrix.itemSize*4
      active++;draws++
    }
    const delta=gpus.map((gl,i)=>[gl.calls-before[i][0],gl.bytes-before[i][1]])
    assert.deepEqual(delta.map(r=>r[0]),[draws,draws])
    if(!firstOrRestored&&draws===2){
      assert.equal(delta[1][1],expected)
      baselineBytes+=delta[0][1];compactBytes+=delta[1][1]
    }
    if(draws===2)firstOrRestored=false
  }
  assert(states.size>=4&&hidden>=6&&active>450)
  assert(compactBytes<baselineBytes*.55,'The fixed scene must eliminate the unused rows')
})
