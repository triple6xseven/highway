import test from 'node:test'
import assert from 'node:assert/strict'
import {storefront} from '../src/city/shopfronts.js'
import {obstacles} from '../src/city/blocks.js'
import {elevation,mapDistrict,street} from '../src/city/atlas.js'

const collect=b=>{
  const faces=[],glows=[],brushes=[]
  storefront({quad:(...v)=>faces.push(v),glow:(...v)=>glows.push(v),brush:(...v)=>brushes.push(v)},b)
  return {faces,glows,brushes}
}
const shops=obstacles.map(b=>({b,...collect(b)})).filter(s=>s.faces.length)

test('commercial districts have distinct anchor trades, but are not single-shop rows',()=>{
  const counts=Array.from({length:9},()=>[0,0,0,0])
  for(const {b,faces} of shops){
    const panels=faces.filter(f=>f[5]>=20&&f[5]<=23)
    assert.equal(panels.length,1)
    counts[mapDistrict(b.x,b.z)][panels[0][5]-20]++
  }
  // Signal East: lanterns. Helios: flowers. Glassline: reef. Tape Beach: vinyl.
  for(const [district,anchor] of [[2,1],[4,2],[5,3],[7,0]]){
    const row=counts[district]
    assert.ok(row.every(n=>n>0))
    assert.ok(row[anchor]>Math.max(...row.filter((_,i)=>i!==anchor)))
  }
})
test('street-facing silhouettes stay in the tile batch and clear the carriageway',()=>{
  assert.ok(shops.length>200)
  const witnessed=new Set()
  for(const {b,faces,glows,brushes} of shops){
    assert.equal(glows.length,2)
    assert.equal(brushes.length,1)
    assert.ok(faces.length<=13)
    for(const face of faces){
      assert.ok(face.slice(0,4).every(p=>p.every(Number.isFinite)))
    }
    if(faces.length!==13)continue // no blade on short storefronts
    witnessed.add(faces.find(f=>f[5]>=20&&f[5]<=23)[5])
    for(const face of faces.slice(-3)){
      for(const [x,y,z] of face.slice(0,4)){
        assert.ok(y-elevation(x,z)>1.8,b.serial)
        assert.ok(street(x,z)>11.5,b.serial)
      }
    }
  }
  assert.equal(witnessed.size,4)
})
test('identical geometry on rebuild without mutating collision solids',()=>{
  const sample=shops.filter((_,i)=>i%29===0)
  for(const {b,faces,glows,brushes} of sample){
    const input=Object.freeze({...b})
    assert.deepEqual(collect(input),{faces,glows,brushes})
  }
})
