import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Matrix4} from 'three'
import {indexWindow} from '../src/draw-window.js'

test('packed bounds read repeated corners once per window and retain aliased extreme corners',()=>{
  const count=390,indices=new Uint32Array(count)
  // 0 and 256 deliberately evict each other. 70000 exercises uint32
  // inputs; it is shared across windows with otherwise different extrema.
  indices.fill(70000);indices[0]=0;indices[2]=256;indices[3]=0
  indices[193]=3
  const p=new Float32Array(3*70001)
  p.set([1,-7,4],0);p.set([8,3,-4],3*256);p.set([5,2,3],3*70000);p.set([-15,-2,-9],9)
  let reads=0
  const points=new Proxy(p,{get(t,k){reads++;return t[k]}})
  const g={attributes:{position:{array:points}},index:{array:indices},drawRange:{count:count-1}}
  const bounds=new Box3(),transform=new Matrix4().makeTranslation(3,-1,2)
  const window=indexWindow(g,transform,bounds)
  assert.deepEqual([...window.bounds],[4,-8,-2,11,2,6,-12,-3,-7,8,1,5,8,1,5,8,1,5])
  assert.deepEqual(bounds.min.toArray(),[-15,-7,-9]);assert.deepEqual(bounds.max.toArray(),[8,3,4])
  assert.equal(window.count,count-1)
  assert.equal(reads,21) // 4 + 2 + 1 distinct/evicted corners, three coordinates each
})
