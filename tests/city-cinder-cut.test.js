import test from 'node:test'
import assert from 'node:assert/strict'
import {block,elevation,street,wrap} from '../src/city/atlas.js'
import {paintBiome} from '../src/city/biome-art.js'
import {biomes,influence} from '../src/city/biomes.js'
import {chunks,insideSolid} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {sites} from '../src/city/street-plan.js'
import {lineX,trailAt} from '../src/city/trails.js'

const tile=chunks.find(c=>c.x===-1020&&c.z===780)
function paint(c){
  const mesh=new TileWriter(),quad=mesh.quad.bind(mesh),faces=[],glows=[],ink=[]
  mesh.quad=(...args)=>{faces.push(args);quad(...args)}
  mesh.glow=(...args)=>glows.push(args)
  mesh.brush=(...args)=>ink.push(args)
  paintBiome(mesh,c)
  return {faces,glows,ink,geometry:mesh.finish()}
}

test('The Cinder Spine cut replaces one older cluster in the same static tile and glow budget',()=>{
  const {faces,glows,ink,geometry}=paint(tile)
  // Shipping baseline had 114 triangles, 216 packed vertices and 3
  // glows/brushes. No growth in the shared tile's upload or point stream.
  assert.equal(geometry.index.count,342)
  assert(geometry.attributes.position.count<=216)
  assert.equal(glows.length,3)
  assert.equal(ink.length,3)
  const cut=faces.slice(19,38).flatMap(face=>face.slice(0,4))
  const [x,y,z,,radius]=glows[1]
  assert(x>Math.min(...cut.map(p=>p[0]))&&x<Math.max(...cut.map(p=>p[0])))
  assert(y>elevation(x,z)&&y-elevation(x,z)<3.5&&radius<=5)
  assert.equal(ink[1][4],3,'the original basalt ground stamp stays in the paint atlas')
})

test('The cut stays on the unoccupied Cinder shelf, off-road and outside the drivable trail envelope',()=>{
  const trail=trailAt(tile.x,tile.z)
  assert.equal(trail.id,'cinder')
  const vertices=paint(tile).faces.slice(19,38).flatMap(face=>face.slice(0,4))
  const [left,right]=[Math.min,Math.max].map(f=>f(...vertices.map(v=>v[0])))
  const [north,south]=[Math.min,Math.max].map(f=>f(...vertices.map(v=>v[2])))
  const rises=vertices.map(([x,y,z])=>y-elevation(x,z))
  assert(Math.min(...rises)<-.25,'anchors must be buried')
  assert(Math.max(...rises)>2.8&&Math.max(...rises)<3.5,'low stone silhouette, not the old floating stack')
  assert(left>tile.x-block/2&&right<tile.x+block/2&&north>tile.z-block/2&&south<tile.z+block/2)
  const nearby=sites.filter(o=>Math.abs(wrap(o.x-tile.x))<block/2+8&&Math.abs(wrap(o.z-tile.z))<block/2+8)
  const adjacent=(o,x,z)=>Math.hypot(wrap(o.x-x),wrap(o.z-z))<8
  assert.deepEqual(biomes.filter(b=>influence((left+right)/2,(north+south)/2,b.x,b.z)>0).map(b=>b.id),['kiln'])
  for(let i=0;i<=26;i++)for(let j=0;j<=50;j++){
    const x=left+(right-left)*i/26,z=north+(south-north)*j/50
    assert.equal(trailAt(x,z),trail)
    assert(Math.abs(x-lineX(trail,z))>=18,'must leave the 13m grip blend and an extra margin')
    assert(street(x,z)>38,'must not masquerade as a road edge')
    assert(!insideSolid(x,elevation(x,z)+.67,z,3.8))
    assert(!nearby.some(o=>adjacent(o,x,z)),'preserve the existing trees and street props')
  }
})
