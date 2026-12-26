import test from 'node:test'
import assert from 'node:assert/strict'
import {mountainSampler,tougeCourse,tougeLength} from '../src/touge-track.js'
import {ridgeTopology,applyBankedRidgeSurface,clearBankedRidgeSurface,ridgeBank,ridgePitch} from '../src/city/ridge-surface.js'

const near=(a,b,tolerance=1e-8)=>assert(Math.abs(a-b)<tolerance,`${a} vs ${b}`)
test('native contact topology is not interchangeable with divided corridors',()=>{
  assert.equal(ridgeTopology(tougeCourse(1,13)),'flat')
  assert.equal(ridgeTopology(tougeCourse(1,14)),'banked')
  assert.equal(ridgeTopology(tougeCourse(1,15)),'branch')
  assert.equal(ridgeTopology(tougeCourse(1,16)),'flat')
})
test('banked City contact preserves actual wheel plane, signed heading, and both road directions',()=>{
  const sampler=mountainSampler(14),anchor=108,contact={}
  for(const sign of [-1,1])for(let s=0;s<=tougeLength;s+=2)for(const side of [-8.6,-5,0,5,8.6]){
    applyBankedRidgeSurface(sampler,anchor,s,side,sign,contact)
    const deck=sampler.surface(s,-side,{},-1)
    near(contact.y,anchor+sampler.point(s,-side,{}).y)
    near(contact.gx*contact.fx+contact.gz*contact.fz,deck.grade)
    near(-contact.gx*contact.fz+contact.gz*contact.fx,deck.crossSlope)
    const azimuth=Math.atan2(contact.fx,-contact.fz)
    near(ridgePitch(contact,azimuth),Math.atan(deck.grade))
    near(ridgeBank(contact,azimuth),Math.atan(deck.crossSlope/Math.hypot(1,deck.grade)))
    near(ridgePitch(contact,azimuth+Math.PI),-ridgePitch(contact,azimuth))
    near(ridgeBank(contact,azimuth+Math.PI),-ridgeBank(contact,azimuth))
  }
  clearBankedRidgeSurface(contact)
  assert.deepEqual([contact.banked,contact.crossSlope,contact.bank,contact.twist],[false,0,0,0])
  const legacy={x:1,y:2,grade:.03}
  clearBankedRidgeSurface(legacy)
  assert.deepEqual(legacy,{x:1,y:2,grade:.03})
})
