import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute} from 'three'
import {glowReach,prepareGlowWindow} from '../src/city/glow-window.js'
import {size,wrap} from '../src/city/grid.js'

const geometryFrom=values=>new BufferGeometry().setAttribute('position',new Float32BufferAttribute(values,3))
const cluster=(x,z,count=48)=>Array.from({length:count},(_,i)=>[x+(i%6)*.2,(i%7)*3,z+(i%8)*.16]).flat()

test('glow draw trims only invisible ends, without rewriting or reordering the point stream',()=>{
  const geometry=geometryFrom([...cluster(-500,-600),...cluster(0,0),...cluster(200,940),...cluster(0,4),...cluster(500,600,23)])
  const trim=prepareGlowWindow(geometry),points=geometry.attributes.position
  const original=points.array.slice()
  trim({x:0,z:0},292)
  assert.deepEqual(geometry.drawRange,{start:48,count:144},'a dead middle group stays in the same contiguous draw')
  trim({x:500,z:600},292)
  assert.deepEqual(geometry.drawRange,{start:192,count:23})
  trim({x:350,z:0},60)
  assert.equal(geometry.drawRange.count,0)
  assert.deepEqual(points.array,original)
  assert.equal(points.version,0)
})

test('camera seams, arbitrary altitude and the fade boundary retain every potentially lit point',()=>{
  const geometry=geometryFrom([...cluster(0,-1080),...cluster(-480,360),...cluster(180,180),
    ...cluster(0,1078),...cluster(1060, -180),...cluster(-1050,-180,12)])
  const trim=prepareGlowWindow(geometry),p=geometry.attributes.position
  for(const reach of [60,292,383,464])for(const x of [-1085,-1044,-480,0,180,865,1079,1091])for(const z of
    [-1081,-1060,-190,-124,0,183,400,1040,1081])for(const y of [-4000,0,59,250]){
    trim({x,y,z},reach)
    const {start,count}=geometry.drawRange
    assert(start>=0&&count>=0&&start+count<=p.count)
    for(let i=0;i<p.count;i++){
      const d=Math.hypot(wrap(x-p.getX(i)),wrap(z-p.getZ(i)))
      if(d<=glowReach*reach+.001)assert(i>=start&&i<start+count,`Visible row ${i} at ${x},${z}`)
    }
  }
  trim({x:size,z:size-1081},292)
  assert(geometry.drawRange.start===0,'the closest image can span opposite array ends')
  const near=geometryFrom([glowReach*292+.01,0,0])
  prepareGlowWindow(near)({x:0,z:0},292)
  assert.equal(near.drawRange.count,1,'slack covers GPU coordinate rounding at fade boundary')
})
