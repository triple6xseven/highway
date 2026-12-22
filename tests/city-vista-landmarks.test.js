import test from 'node:test'
import assert from 'node:assert/strict'
import {block,street,wrap} from '../src/city/atlas.js'
import {chunks,chunkIndex,obstacles} from '../src/city/blocks.js'
import {cityPockets,localPocket} from '../src/city/pockets.js'
import {parkingTile} from '../src/city/parking.js'
import {paintVistaLandmark,vistaLandmarks} from '../src/city/vista-landmarks.js'

function record(tile){
  const vertices=[],inks=new Set()
  let triangles=0,glows=0
  const painted=paintVistaLandmark({
    box(x,y,z,w,h,d,ink){
      vertices.push([x-w/2,y,z-d/2],[x+w/2,y+h,z+d/2])
      triangles+=12;inks.add(ink)
    },
    quad(a,b,c,d,ink){vertices.push(a,b,c,d);triangles+=2;inks.add(ink)},
    glow(){glows++}
  },tile)
  return {painted,vertices,inks,triangles,glows}
}

test('each scenic pocket gets one cheap landmark near its real driving arrival',()=>{
  const results=chunks.map(tile=>({tile,...record(tile)})).filter(r=>r.painted)
  assert.equal(results.length,cityPockets.length)
  const signatures=new Set()
  for(const item of vistaLandmarks){
    const pocket=cityPockets.find(x=>x.id===item.id)
    assert.equal(localPocket(item.x,item.z)?.id,pocket.id)
    const dx=wrap(item.x-pocket.entry.x),dz=wrap(item.z-pocket.entry.z)
    assert.ok(Math.hypot(dx,dz)<27)
    assert.ok(dx*Math.sin(pocket.entry.azimuth)-dz*Math.cos(pocket.entry.azimuth)>8,
      `${item.id} landmark is not ahead of the actual starting pose`)
    const result=results.find(r=>r.tile===chunks[chunkIndex(item.x,item.z)])
    assert.ok(result)
    assert.equal(parkingTile(result.tile),false)
    signatures.add([...result.inks].sort().join(','))
    assert.ok(result.triangles<=80)
    assert.ok(result.glows<=1)
  }
  assert.equal(signatures.size,cityPockets.length)
})

test('vista landmarks stay entirely off driving lanes and outside building footprints',()=>{
  for(const item of vistaLandmarks){
    const tile=chunks[chunkIndex(item.x,item.z)]
    const {vertices}=record(tile)
    const axis=j=>[Math.min(...vertices.map(v=>v[j])),Math.max(...vertices.map(v=>v[j]))]
    const [x0,x1]=axis(0),[z0,z1]=axis(2)
    assert.ok(vertices.every(v=>v.every(Number.isFinite)))
    for(const x of [x0,(x0+x1)/2,x1])for(const z of [z0,(z0+z1)/2,z1]){
      assert.ok(street(x,z)>13,`${item.id} encroaches at ${x},${z}`)
      assert.ok(Math.abs(x-tile.x)<block/2&&Math.abs(z-tile.z)<block/2)
    }
    for(const b of obstacles){
      if(b.vistaSupport===item.id)continue // own grounded hardware, not neighbouring buildings
      assert.ok(x1+1<b.x-b.w/2||x0-1>b.x+b.w/2||z1+1<b.z-b.d/2||z0-1>b.z+b.d/2,
        `${item.id} conflicts with ${b.kind}:${b.serial}`)
    }
  }
})
