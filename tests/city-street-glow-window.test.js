import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute} from 'three'
import {sites} from '../src/city/street-plan.js'
import {prepareGlowWindow} from '../src/city/glow-window.js'
import {glowReach} from '../src/city/glow-window.js'
import {size,wrap} from '../src/city/grid.js'

const streetLamps=sites.filter(o=>o.kind==='lamp'||o.kind==='kiosk')
const lampGeometry=()=>new BufferGeometry().setAttribute('position',new Float32BufferAttribute(streetLamps.flatMap(o=>{
  const lamp=o.kind==='lamp',l=lamp?1.4:.59
  return [o.x+o.sn*l,o.y+(lamp?4.8:1.75),o.z+o.cs*l]
}),3))
const rows=g=>g.index.array.subarray(0,g.drawRange.count)

test('The original City lights keep all potentially contributing points, in original blend order',()=>{
  const geometry=lampGeometry(),trim=prepareGlowWindow(geometry)
  const p=geometry.getAttribute('position')
  const baseline=p.array.slice()
  const eyes=[]
  for(let x=-1080;x<1080;x+=60)for(let z=-1080;z<1080;z+=60)eyes.push([x,z])
  for(const x of [-1107,-1080,-1079,1079,1080,1107])for(const z of
    [-1081,-1080,-1079,0,1079,1080,1081])eyes.push([x,z])
  let submitted=0,frames=0
  for(const reach of [292,410.68,441.64,464])for(const [x,z] of eyes){
    // Sample all edges, exact seams, and where the camera changes cell.
    // Ignoring altitude is deliberately conservative, even for Comet.
    trim({x,y:250,z},reach)
    const active=rows(geometry),r=glowReach*reach+.001,rr=r*r
    let at=0,previous=-1
    for(const i of active){assert(i>previous,'No reorder or duplicate light');previous=i}
    for(let i=0;i<p.count;i++){
      while(at<active.length&&active[at]<i)at++
      const dx=wrap(x-p.getX(i)),dz=wrap(z-p.getZ(i))
      if(dx*dx+dz*dz<=rr)assert(active[at]===i,'A glow on the GPU fade boundary is missing')
    }
    submitted+=active.length;frames++
  }
  assert.deepEqual(p.array,baseline)
  assert.equal(p.version,0,'Camera movement does not edit vertex data')
  assert(submitted<.12*frames*p.count,'The unchanged City light set should send far fewer points')
  assert.equal(geometry.index.array.byteLength,p.count*2)
})

test('Keeping the eye in the same wrapped cell and reach band does no index upload',()=>{
  const geometry=lampGeometry(),trim=prepareGlowWindow(geometry)
  trim({x:3,z:-1082},433)
  const first=Array.from(rows(geometry)),version=geometry.index.version
  geometry.index.clearUpdateRanges() // emulate an already submitted draw
  trim({x:59,z:-1081+size},431)
  trim({x:3-size,z:-1082},432.1)
  assert.deepEqual(Array.from(rows(geometry)),first)
  assert.equal(geometry.index.version,version)
  assert.equal(geometry.index.updateRanges.length,0)
  assert.equal(geometry.drawRange.start,0)
  const old=Array.from(rows(geometry))
  trim({x:371,z:-305},464)
  assert.notDeepEqual(Array.from(rows(geometry)),old)
  assert.equal(geometry.index.updateRanges.length,1)
  assert.ok(geometry.index.updateRanges[0].count<=geometry.drawRange.count)
  const p=geometry.attributes.position
  const retained=Array.from(rows(geometry)),i=retained[0]
  p.setY(i,-4000)
  const before=geometry.index.version
  trim({x:371,z:-305},464)
  assert.deepEqual(Array.from(rows(geometry)),retained,'Lamp damage cannot change spatial inclusion')
  assert.equal(geometry.index.version,before)
})

test('packet rejection preserves exact rows at radius equality, the world seam and partial packets',()=>{
  const geometry=new BufferGeometry(),xyz=[]
  // Include one tightly clustered packet at the exact square rejection limit,
  // another spanning opposite periodic copies, and an incomplete packet.
  const R=glowReach*600+.25
  for(let i=0;i<101;i++){
    const j=i>>5
    xyz.push(j===0?60+R:j===1?(i%2?1083:-1078):j===2?660:-.25,
      i*.5,j===0?28:j===1?(i%3?1076:-1082):j===2?-604:0)
  }
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3))
  const trim=prepareGlowWindow(geometry),p=geometry.attributes.position
  for(const [x,z] of [[30,30],[-1050,-1050],[1050,1050],[-1050-size,1050+size],[630,-630]]){
    trim({x,z},600)
    const expected=[]
    for(let i=0;i<p.count;i++){
      const dx=Math.max(0,Math.abs(wrap(p.getX(i)-x))-30),dz=Math.max(0,Math.abs(wrap(p.getZ(i)-z))-30)
      if(dx*dx+dz*dz<=R*R)expected.push(i)
    }
    assert.deepEqual(Array.from(rows(geometry)),expected)
  }
})
