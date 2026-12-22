import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {prismGeometry,makePrisms} from '../src/prisms.js'
import {prismStation} from '../src/arcade.js'

test('indexed prisms keep all expanded shader inputs while packing shared ring vertices',()=>{
  const parts=[new T.OctahedronGeometry(.52).scale(.84,1.42,.84),new T.TorusGeometry(.92,.048,5,32),
    new T.TorusGeometry(1.13,.027,4,36),new T.PlaneGeometry(3.75,3.75)]
  const old=mergeGeometries(parts.map((part,i)=>{
    const g=part.index?part.toNonIndexed():part
    g.setAttribute('layer',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i),1))
    return g
  }))
  const actual=prismGeometry(),expanded=actual.toNonIndexed()
  for(const name of Object.keys(old.attributes)) {
    assert.equal(expanded.attributes[name].itemSize,old.attributes[name].itemSize)
    assert.deepEqual(expanded.attributes[name].array,old.attributes[name].array,name)
  }
  const bytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,g.index?.array.byteLength??0)
  assert.equal(bytes(old),66744)
  assert.equal(bytes(actual),18504)
  assert.equal(actual.index.count,old.attributes.position.count)
})

test('Arcade sunstones still use one instance batch with the same position and visibility',()=>{
  const scene=new T.Scene(),seen=[]
  const update=makePrisms(scene,{},(d,lane,out)=>{seen.push([d,lane]);return out.set(lane,1,-d)})
  const mesh=scene.children[0],player={s:prismStation(0)-15}
  update({seed:71,player},true)
  assert(mesh.visible&&mesh.count>0&&mesh.count<=3)
  assert.equal(scene.children.length,1)
  for(let i=0;i<mesh.count;i++){
    const [d,lane]=seen[i],values=mesh.instanceMatrix.array.subarray(i*16+12,i*16+15)
    assert.deepEqual([...values],[Math.fround(lane),1,Math.fround(-d)])
  }
  update({seed:71,player},false)
  assert.equal(mesh.visible,false)
})
