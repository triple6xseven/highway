import test from 'node:test'
import assert from 'node:assert/strict'
import {driverCluster} from '../src/driver-cluster.js'

function instrument(t){
  const paint=new Proxy({}, {get:(_,key)=>key==='createRadialGradient'||key==='createLinearGradient'?
    ()=>({addColorStop(){}}):()=>{}})
  const doc=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(doc===undefined)delete globalThis.document;else globalThis.document=doc})
  const c=driverCluster(),a=c.mesh.geometry.attributes
  const p={v:70/3.6,rpm:5100,tank:.80,gear:3}
  c.update(p)
  for(const field of Object.values(a))field.clearUpdateRanges()
  return {c,a,p}
}
test('a changing Driver tachometer uploads four position rows, not the static dashboard',t=>{
  const {c,a,p}=instrument(t)
  const versions=[a.position.version,a.uv.version,a.color.version]
  c.update({...p,rpm:p.rpm+1})
  assert.deepEqual(a.position.updateRanges.map(r=>r.count),[4*3])
  assert.deepEqual(a.uv.updateRanges,[])
  assert.deepEqual(a.color.updateRanges,[])
  assert.deepEqual([a.position.version,a.uv.version,a.color.version],versions.map((n,i)=>n+Number(i===0)))
  a.position.clearUpdateRanges()
  c.update({...p,rpm:p.rpm+1,v:71/3.6})
  assert.deepEqual(a.position.updateRanges,[],'changing a visible numeral does not move the quad')
  assert.deepEqual(a.uv.updateRanges.map(r=>r.count),[4*2])
})
test('unconsumed cluster ranges preserve a complete GPU copy after multiple hidden updates',t=>{
  const {c,a,p}=instrument(t)
  const gpu=Object.fromEntries(Object.entries(a).map(([k,field])=>[k,field.array.slice()]))
  const states=[{v:101/3.6,tank:.99,gear:5,rpm:8200},{v:9/3.6,tank:.09,gear:1,rpm:4200},{v:8/3.6,reverse:true,tank:0,rpm:5000}]
  for(const state of states)c.update({...p,...state})
  for(const [k,field] of Object.entries(a)){
    assert.equal(field.updateRanges.length,1,k+': coalesce hidden updates')
    const [{start,count}]=field.updateRanges
    gpu[k].set(field.array.subarray(start,start+count),start)
    assert.deepEqual(gpu[k],field.array,k+': no stale rows')
  }
})
