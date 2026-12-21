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

test('a short slide between straight sections retains both transparent interpolation endpoints',()=>{
  let projections=0
  const scene=new T.Scene(),render=makeSkid(scene,(d,x,v)=>{projections++;return v.set(x,0,-d)})
  const p={s:80,x:0,yaw:0,v:42,impact:0}
  const [mesh,smoke]=scene.children,{geometry:g}=mesh
  const {position,trace}=g.attributes
  for(let i=0;i<85;i++){
    projections=0
    p.s+=.68
    p.slip=i>=51&&i<56?.53:0
    render(p,1/60,0,true,false,false)
    if(i===60){
      assert(mesh.visible&&smoke.visible)
      const rows=g.drawRange.count/12+1
      assert.equal(rows,13)
      assert.equal(projections,2*rows)
      // No joins to the moving axle: these end rows remain on the road at
      // the original beginning and end of the stripe.
      assert(Math.abs(position.getZ(0)-4.1)<.00001)
      assert(Math.abs(position.getZ((rows-1)*4)-8.18)<.00001)
      for(let j=0;j<rows;j++)for(let v=0;v<4;v++)
        assert.equal(trace.getZ(4*j+v)>0,j>0&&j<rows-1)
    }
    if(i===84){assert.equal(mesh.visible,false);assert.equal(projections,0)}
  }
})
