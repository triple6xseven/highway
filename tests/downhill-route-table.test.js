import test from 'node:test'
import assert from 'node:assert/strict'
import {mountainSampler,passes,tougeLength} from '../src/touge-track.js'

test('all route centres match independent half-metre integration, sliced or immediate',()=>{
  const step=.5,N=tougeLength/step
  for(let k=0;k<passes.length;k++){
    const s=mountainSampler(k)
    if(k%2){
      const g=s.prepare(true)
      let yields=0
      while(!g.next().done)yields++
      assert.equal(yields,Math.floor(N/192),'keep the existing frame budget')
    }
    const p={},lap=s.point(tougeLength,0,{})
    let x=0,z=0
    for(let i=1;i<=N;i++){
      const a=s.heading((i-.5)*step)
      x+=step*Math.sin(a);z-=step*Math.cos(a)
      s.point(i*step,0,p)
      assert.equal(p.x,x);assert.equal(p.z,z)
    }
    assert.equal(lap.x,x);assert.equal(lap.z,z)
    // Noninteger samples and translated laps are also used by ghosts,
    // scenery and the reverse road. Check an interior fractional sample.
    for(const d of [4.25,687.75,2399.75]){
      const l=s.point(d-.25,0,{}),r=s.point(d+.25,0,{}),mid=s.point(d,0,{})
      assert.equal(mid.x,l.x+(r.x-l.x)*.5)
      assert.equal(mid.z,l.z+(r.z-l.z)*.5)
      const prev=s.point(d-tougeLength,0,{})
      assert.equal(prev.x,-lap.x+l.x+(r.x-l.x)*.5)
      assert.equal(prev.z,-lap.z+l.z+(r.z-l.z)*.5)
    }
  }
})
