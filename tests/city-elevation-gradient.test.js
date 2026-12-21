import {test} from 'node:test'
import assert from 'node:assert/strict'
import {elevation,elevationGradient,half,size,cell,heights,tiles,wrap} from '../src/city/atlas.js'

function originalHeight(x,z){
  const u=(wrap(x)+half)/cell,v=(wrap(z)+half)/cell
  const i=Math.floor(u),j=Math.floor(v)
  const left=i%tiles,top=j%tiles*tiles,right=(i+1)%tiles,bottom=(j+1)%tiles*tiles
  const a=u-i,b=v-j
  const edge=a*heights[top+right]+b*heights[bottom+left]
  if(a+b<=1)return edge+heights[top+left]*(1-a-b)
  return (1-b)*heights[top+right]+(1-a)*heights[bottom+left]+(a+b-1)*heights[bottom+right]
}

test('City floor normal preserves the exact original finite differences',()=>{
  let seed=929
  const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const out={}
  function at(x,z){
    elevationGradient(x,z,out)
    assert.equal(elevation(x,z),originalHeight(x,z))
    assert.equal(out.gx,.5*(originalHeight(x+1,z)-originalHeight(x-1,z)))
    assert.equal(out.gz,.5*(originalHeight(x,z+1)-originalHeight(x,z-1)))
  }
  for(let i=0;i<10000;i++){
    const x=(random()-.5)*size*6,z=(random()-.5)*size*6
    at(x,z)
    at(cell*Math.round(x/cell),cell*Math.round(z/cell))
  }
  const axes=[-half,-half+1,-half-1,half,half+1,half-1,0,1,-1,96,99.5,102]
  for(const x of axes)for(const z of axes)for(const offset of [0,1e-10,-1e-10])at(x+offset,z-offset)
})
