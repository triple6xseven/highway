import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation,ramps,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid,solidsAt} from '../src/city/blocks.js'
import {sites} from '../src/city/street-plan.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {glasslineCourt,paintGlasslineCourt} from '../src/city/glassline-court.js'

test('The Glassline shelter sits on vacant flat land outside all existing gameplay spaces',()=>{
  const {x,z}=glasslineCourt,tile=chunks[chunkIndex(x,z)]
  const radiusX=9.4,radiusZ=6.6
  assert.equal(tile.walk,undefined,'Do not cover an existing promenade')
  for(const s of solidsAt(x,z))assert(Math.abs(s.x-x)>s.w*.5+radiusX+.5||Math.abs(s.z-z)>s.d*.5+radiusZ+.5,
    'No overlap with any solid frontage or obstacle')
  for(const s of sites)assert(Math.abs(s.x-x)>s.w+radiusX+.5||Math.abs(s.z-z)>s.d+radiusZ+.5,
    'No overlap with existing street props')
  for(const r of ramps)assert(Math.abs(r.x-x)>r.w*.5+radiusX+3||Math.abs(r.z-z)>r.d+radiusZ+3,
    'No overlap with a ramp or run-up')
  for(const dx of [-radiusX,0,radiusX])for(const dz of [-radiusZ,0,radiusZ]){
    assert(street(x+dx,z+dz)>20,'Stay more than 20m from both street centerlines')
    assert(Math.abs(elevation(x+dx,z+dz)-elevation(x,z))<.035,'No excavation or gameplay surface change')
  }
})

test('A single opaque tile owns the pavilion, with no animation or light instances',()=>{
  const {x,z}=glasslineCourt,tile=chunks[chunkIndex(x,z)],m=new TileWriter()
  paintGlasslineCourt(m,tile)
  const g=m.finish(),p=g.attributes.position.array,c=g.attributes.tint.array
  assert(g.index.count>450&&g.index.count<=720,'150–240 triangles in the existing tile')
  for(let i=0;i<p.length;i+=3){
    assert(street(p[i],p[i+2])>20&&Math.abs(p[i]-tile.x)<60&&Math.abs(p[i+2]-tile.z)<60)
    assert([0,4].includes(c[i/3*4+3]),'Only opaque existing scenery materials')
  }
  for(const other of chunks)if(other!==tile)paintGlasslineCourt(m,other)
  assert.equal(m.elements,0,'No accidental repetition around the city')
})


test('Prism Court’s folded faces are visible from the first drive without new street geometry',()=>{
  const {x,z}=glasslineCourt,tile=chunks[chunkIndex(x,z)],m=new TileWriter()
  paintGlasslineCourt(m,tile)
  const g=m.finish(),p=g.attributes.position,c=g.attributes.tint,idx=g.index.array
  assert.equal(idx.length/3,208,'only two more triangles than the old court')
  assert.ok(idx.byteLength+p.array.byteLength+c.array.byteLength<4900)
  const point=i=>[p.getX(i),p.getY(i),p.getZ(i)]
  for(let i=0;i<idx.length;i+=3){
    const [a,b,d]=[idx[i],idx[i+1],idx[i+2]].map(point)
    const u=b.map((v,k)=>v-a[k]),v=d.map((n,k)=>n-a[k])
    assert(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>.0001,
      'each visible facet uses non-degenerate triangles')
  }
  for(const [hex,expect] of [[0xb69bc7,4],[0xcabda6,4],[0x9acfba,4]]){
    const ids=new Set(idx),matches=[...ids].filter(i=>
      (c.getX(i)<<16|c.getY(i)<<8|c.getZ(i))===hex)
    assert.equal(matches.length,expect,'widely spaced tall opaque facets form the color accents')
    for(const i of matches){
      const [u,h,v]=point(i)
      assert(h>.48&&h<4.2&&Math.abs(u-x)<5&&v>z+3&&v<z+4)
      assert(!insideSolid(u,h,v),'art stays within the existing non-solid shelter')
    }
  }
  // Landmark is off the lane but not buried behind a building when the
  // driver reaches the marked Glassline first-drive waypoint approach.
  for(const [from,xTarget] of [[207,x-3],[195,x],[183,x+2.7]])for(let n=1;n<40;n++){
    const t=n/40,X=480+(xTarget-480)*t,Z=from+(z+3.35-from)*t,Y=2.28+1.44*t
    assert(Y>elevation(X,Z)&&!insideSolid(X,Y,Z))
  }
})
