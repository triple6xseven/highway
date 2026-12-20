import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeSkid} from '../src/skid.js'

test('straight runout stops projecting faded drift rows without losing sparks or the next slide',()=>{
  let projections=0
  const scene=new T.Scene(),update=makeSkid(scene,(d,x,out)=>{projections++;return out.set(x,0,-d)})
  const [tread,smoke,sparks]=scene.children
  const p={s:430,x:.3,yaw:.34,slip:.5,v:40,impact:0}
  const tick=(advance,slip,dt=1/60)=>{p.s+=advance;p.slip=slip;projections=0;update(p,dt,0,true,false,false)}
  for(let i=0;i<32;i++)tick(.67,.5)
  assert.ok(tread.visible&&smoke.visible)
  // The release frame contains interpolated marks between its endpoints.
  // They may still be visible >16.9 m after the last *fully sliding* frame.
  tick(8,0,.1)
  tick(9.4,0,.1)
  assert.ok(tread.visible)
  tick(8,0,.1)
  assert.equal(tread.visible,false)
  assert.equal(smoke.visible,false)
  assert.equal(projections,0,'no road projections once the entire tread has faded')
  p.impact=.85
  tick(.67,0)
  assert.ok(sparks.visible&&projections>0)
  assert.equal(tread.visible,false)
  p.impact=0
  tick(.67,.5)
  assert.ok(tread.visible&&smoke.visible)
  p.s=0
  tick(0,0)
  assert.ok(!tread.visible&&!smoke.visible&&!sparks.visible)
  assert.equal(projections,0)
})
