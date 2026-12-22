import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {mountainSampler,tougeCourse,tougeLength} from '../src/touge-track.js'
import {buildOrbitalViaduct,orbitalFarCamera} from '../src/touge-orbital-distance.js'

const r=mountainSampler(14),lap=r.point(tougeLength,0,new Vector3()),sq=lap.lengthSq()
const closestLap=d=>d.addScaledVector(lap,-Math.round(d.dot(lap)/sq))
test('four fixed silhouettes are physically separated from the deck and leave a broad open horizon',()=>{
  let samples=0
  const g=buildOrbitalViaduct({point(...args){samples++;return r.point(...args)}},tougeCourse(1,14).halfWidth)
  assert(samples<=1700,'includes the entire legacy deck, formerly 6000 route samples')
  const pos=g.attributes.position,q=g.attributes.orbitalProfile,a=g.attributes.orbitalAnchor
  const sites=new Map()
  for(let i=0;i<pos.count;i++){
    if(q.getZ(i)<=5)continue
    const centre=new Vector3().fromBufferAttribute(a,i),key=centre.toArray().join(',')
    if(!sites.has(key))sites.set(key,{centre,radius:0})
    const meta=sites.get(key)
    meta.radius=Math.max(meta.radius,centre.distanceTo(new Vector3().fromBufferAttribute(pos,i)))
    for(const n of [q.getX(i),q.getY(i),q.getZ(i)-6])assert(n>=0&&n<=255)
  }
  assert.equal(sites.size,4)
  for(const {centre,radius} of sites.values()){
    let nearest=Infinity
    for(let s=0;s<tougeLength;s++){const d=closestLap(centre.clone().sub(r.point(s,0,new Vector3())))
      nearest=Math.min(nearest,Math.hypot(d.x,d.z))}
    // Conservative sphere, not merely point sampling of the triangles. A
    // metre between centreline samples costs at most one metre of clearance.
    assert(nearest-radius-1>120,'no part of any landmark intrudes on the route')
    assert(2*Math.asin(radius/nearest)<.64,'no single broadside can enclose the player')
  }
  for(const reverse of [false,true]){
    let seen=0,maxDepth=0,nearSight=Infinity
    const distinct=new Set()
    for(let station=0;station<tougeLength;station+=10){
      const car=r.point(station,0,new Vector3()),h=r.heading(station)+(reverse?Math.PI:0)
      let visible=false
      for(const {centre} of sites.values()){
        const delta=closestLap(centre.clone().sub(car)),depth=delta.length()
        // Check the actual lapse transform used by the shader even across the
        // repeated course boundary. Real world-space silhouettes, not a sky card.
        const nextEye=r.point(station+tougeLength,0,new Vector3())
        const wrapped=closestLap(centre.clone().sub(nextEye))
        assert(wrapped.distanceTo(delta)<1e-8)
        const front=delta.x*Math.sin(h)-delta.z*Math.cos(h),side=delta.x*Math.cos(h)+delta.z*Math.sin(h)
        // Inner 94-degree horizontal wedge, inside the landscape frustum.
        // Leave ~125m of the 760m far plane unused for bounds and fade.
        if(depth<orbitalFarCamera-125&&front>0&&Math.abs(side)<1.07*front&&Math.abs(delta.y)<.47*front){
          visible=true;distinct.add(centre);maxDepth=Math.max(maxDepth,depth);nearSight=Math.min(nearSight,depth)
        }
      }
      if(visible)seen++
    }
    assert.equal(distinct.size,4)
    assert(seen>=(reverse?120:180)&&seen<225,'alternate vistas and unoccupied sky')
    assert(maxDepth>600&&nearSight<260,'genuine depth variation as the player travels')
  }
  g.dispose()
})
