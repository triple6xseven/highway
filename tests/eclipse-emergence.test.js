import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3,PerspectiveCamera} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {mountainSampler,tougeCourse} from '../src/touge-track.js'
import {eclipseEmergence,eclipseHeavy,eclipseRiseNear,eclipseRiseFar,eclipseRiseOffset} from '../src/course-design/eclipse-cathedral-scenery.js'
import {packedWindowStride} from '../src/draw-window.js'

test('emergence is a continuous pose function, independent of direction, lap and seek order',()=>{
  const reverse=tougeCourse(-1,15)
  for(const mark of eclipseEmergence){
    assert.equal(eclipseRiseOffset(mark.station,mark),0)
    assert.equal(eclipseRiseOffset(mark.station+eclipseRiseFar,mark),mark.depth)
    let previous=0
    for(let d=0;d<=220;d+=.25){
      const offset=eclipseRiseOffset(mark.station+d,mark)
      assert(offset>=previous&&offset-previous<mark.depth*.004)
      assert.equal(offset,eclipseRiseOffset(mark.station-d+2400,mark))
      assert.equal(offset,eclipseRiseOffset(reverse.station(2400-mark.station-d),mark))
      previous=offset
    }
    assert.equal(eclipseRiseOffset(mark.station+eclipseRiseNear-.1,mark),0)
    assert(eclipseRiseOffset(mark.station+eclipseRiseNear+.1,mark)<mark.depth*.000003)
  }
})
test('only enchanted original mesh vertices and their own lamps move, with safe swept bounds',()=>{
  const route=mountainSampler(15),u={clock:{value:0},valleyRange:{value:335}}
  const stream=makeTouge(new Scene(),u,null,15)
  const seen=new Set(),pos=new Vector3()
  let bytes=0
  try{
    for(let s=60;s<2400;s+=120){
      const chunk=stream.prepare(s,0,15)
      assert.equal(chunk.children.length,2)
      const window=chunk.userData.window
      for(const [which,mesh] of chunk.children.entries()){
        const {geometry:g}=mesh
        const ids=g.attributes.eclipseId.array,v=g.attributes.position
        const idx=g.index?.array,bounds=which?g.userData.haloBounds:window.bounds
        const stride=which?8:packedWindowStride
        assert(ids instanceof Uint8Array)
        assert.equal(ids.length,v.count)
        bytes+=ids.byteLength
        for(let i=0;i<ids.length;i++){
          const id=ids[i]%16
          if(!id)continue
          seen.add(id)
          const mark=eclipseEmergence[id-1],base=route.height(mark.station)+mark.foot
          const height=v.getY(i)-base
          assert(height<mark.depth,'Fully buried geometry is below its own plinth')
          pos.set(v.getX(i),base,v.getZ(i))
          assert(pos.distanceTo(g.boundingSphere.center)<=g.boundingSphere.radius+.001)
        }
        // Every indexed triangle belongs wholly to the same landmark/static
        // group. No interpolation between a moving building and its foundation.
        if(idx)for(let i=0;i<idx.length;i+=3)assert(ids[idx[i]]===ids[idx[i+1]]&&ids[idx[i]]===ids[idx[i+2]])
        for(let i=0;i<(idx?.length??ids.length);i++){
          const id=ids[idx?idx[i]:i]%16
          if(!id)continue
          const mark=eclipseEmergence[id-1],base=route.height(mark.station)+mark.foot
          const offset=Math.floor(i/stride)*6
          assert(bounds[offset+1]<=base+.001)
        }
      }
    }
    assert.equal(seen.size,eclipseEmergence.length)
    assert(bytes<190000,`One compact slot per vertex; got ${bytes} extra bytes for the full route`)
    console.log(`Animated landmark slots: ${seen.size}; extra attribute bytes: ${bytes}`)
    const old=stream.prepare(720,0,14)
    assert(!old.children[0].geometry.hasAttribute('eclipseId'))
  }finally{stream.release()}
})
test('large landmarks use a shared indexed LOD window with exactly one copy of the static tile',()=>{
  const stream=makeTouge(new Scene(),{clock:{value:0},valleyRange:{value:335}},null,15)
  let nearFaces=0,farFaces=0,tiles=0
  try{
    for(let s=60;s<2400;s+=120){
      const chunk=stream.prepare(s,0,15),lod=chunk.userData.lod
      if(!lod)continue
      tiles++
      const g=chunk.children[0].geometry,idx=g.index.array,ids=g.attributes.eclipseId.array
      const counts=variant=>{
        const from=variant.from,to=from+variant.window.count,c=[0,0,0]
        for(let i=from;i<to;i+=3){
          const code=Math.floor(ids[idx[i]]/16)
          assert.equal(code,Math.floor(ids[idx[i+1]]/16))
          assert.equal(code,Math.floor(ids[idx[i+2]]/16))
          c[code===0?0:code%2?1:2]++
        }
        return c
      }
      const close=counts(lod.close),far=counts(lod.distant),both=counts(lod.both)
      assert(close[1]>0&&close[2]===0&&far[1]===0&&far[2]>0)
      assert.deepEqual(both,[close[0],close[1],far[2]])
      assert.equal(close[0],far[0],'The common deck is never duplicated, and never removed')
      assert(far[2]<close[1]*.45)
      nearFaces+=close[1];farFaces+=far[2]
      assert.equal(chunk.children.length,2)
    }
    assert.equal(tiles,eclipseHeavy.length)
    console.log(`Large landmarks: ${nearFaces} original triangles vs ${farFaces} far-LOD triangles`)
  }finally{stream.release()}
})

test('same station selects the physical near or far hero LOD from the occupied branch',()=>{
  const stream=makeTouge(new Scene(),{clock:{value:0},valleyRange:{value:360}},null,15)
  const camera=new PerspectiveCamera(61,1.7,.1,850),course=tougeCourse(1,15)
  try{
    const chunk=stream.prepare(720,0,15),lod=chunk.userData.lod
    assert.equal(lod.station,720)
    const update=x=>{
      camera.position.set(x,5.1,10);camera.lookAt(x,2.4,-55)
      stream(camera,course,720)
      assert(chunk.visible&&chunk.children[0].visible)
      return lod.draw.from
    }
    assert.equal(update(-65),lod.close.from)
    assert.equal(update(65),lod.distant.from)
    assert.equal(update(-65),lod.close.from)
    assert.notEqual(lod.close.from,lod.distant.from)
  }finally{stream.release()}
})
