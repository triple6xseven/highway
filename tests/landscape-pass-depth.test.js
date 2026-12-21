import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Triangle,Vector3} from 'three'
import {buildFarPass} from '../src/touge-far.js'
import {mountainSampler,tougeCourse} from '../src/touge-track.js'
import {framePassFog} from '../src/pass-atmosphere.js'

test('wide passes retain middle-distance contrast inside the same final draw boundary',()=>{
  const fog={},range=213
  function contrast(d){
    const t=Math.max(0,Math.min(1,(d-fog.near)/(fog.far-fog.near)))
    return 1-t*t*(3-2*t)
  }
  for(const storm of [0,.5,1])for(const index of [0,8,9,10,11,12,13,14]){
    framePassFog(fog,index,1,range,storm)
    assert.equal(fog.near,23-26*storm)
    assert.equal(fog.far,range*.84*(1-.46*storm))
    const old=contrast(135)
    framePassFog(fog,index,2.16,range,storm)
    if(index>=9&&storm===0)assert(contrast(135)>old+.12,'the wide middle ground has readable colour')
    if(index<9||storm===1)assert.equal(contrast(135),old)
    assert(fog.far<range)
  }
  framePassFog(fog,9,2.16,range,0)
  const iceFog=fog.near
  framePassFog(fog,12,2.16,range,0)
  assert(fog.near<iceFog,'the wetland keeps a lower ground mist')
})

test('relocated far silhouettes clear the folded driving ribbon on adjacent laps without adding geometry',()=>{
  const triangles=[594,423,994,351,387],bytes=[18684,17298,37724,16146,12762]
  const triangle=new Triangle(),nearest=new Vector3(),box=new Box3()
  for(let route=9;route<=13;route++){
    const sampler=mountainSampler(route),g=buildFarPass(route,sampler),index=g.index.array
    const {position,farAnchor}=g.attributes,track=[],width=tougeCourse(1,route).halfWidth
    const lap=sampler.point(2400,0,new Vector3())
    for(let s=0;s<2400;s+=6)for(const x of [-width,0,width]){
      const p=sampler.point(s,x,new Vector3())
      p.y+=1
      track.push(p)
    }
    assert(index.length/3<=triangles[route-9])
    assert(index.byteLength+Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0)<=bytes[route-9])
    for(let i=0;i<index.length;i+=3){
      if(farAnchor.getW(index[i]))continue // the intentionally low, continuous water sheet
      const points=[triangle.a.fromBufferAttribute(position,index[i]),triangle.b.fromBufferAttribute(position,index[i+1]),
        triangle.c.fromBufferAttribute(position,index[i+2])]
      for(const cycle of [0,1,-1]){
        for(const v of points)v.addScaledVector(lap,cycle)
        box.setFromPoints(points).expandByScalar(16)
        // 6 m longitudinal samples and at most 4.5 m from the nearest
        // sampled lane leave a conservative margin even on the widest pass.
        for(const p of track)if(box.containsPoint(p))
          assert(triangle.closestPointToPoint(p,nearest).distanceToSquared(p)>16**2,'far silhouette enters pass '+route)
        for(const v of points)v.addScaledVector(lap,-cycle)
      }
    }
  }
})
