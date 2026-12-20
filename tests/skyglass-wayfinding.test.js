import assert from 'node:assert/strict'
import test from 'node:test'
import {curbHeight} from '../src/city/curbs.js'
import {elevation,glass,ramps,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {contactsAt} from '../src/city/street-plan.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {skyglassSigns,paintSkyglassWayfinding} from '../src/city/skyglass-wayfinding.js'

function clear(x,z){
  const y=elevation(x,z)
  assert(street(x,z)<.001,`Not a street at ${x},${z}`)
  assert(!insideSolid(x,y+1,z,1.3),`Blocked street at ${x},${z}`)
  for(const s of contactsAt(x,z))assert(Math.abs(x-s.x)>s.w+1.3||Math.abs(z-s.z)>s.d+1.3,`Prop lies in bypass at ${x},${z}`)
  assert(curbHeight(x,z)<.03,`Curb lies in bypass at ${x},${z}`)
}

test('Glassline arrows describe the clear west bypass, not the deliberate stunt route',()=>{
  assert.equal(insideSolid(glass.x,elevation(glass.x,glass.z)+1,glass.z),true)
  assert(ramps.some(item=>item.name==='Skyglass'&&item.x===glass.x&&item.z>glass.z))
  for(const {z,x,heading,turn,crossing} of skyglassSigns){
    assert.equal(-heading*turn,-1,'Westbound arrow in both driver-relative frames')
    assert((crossing-z)*heading>=18,'Board appears before the turn')
    for(let i=360;i<=480;i++)clear(i,crossing)
    assert(street(x,z)>15,'Mounting post is out of the street')
  }
  for(let z=-120;z<=120;z++)clear(360,z)
})

test('One opaque wayfinding panel per approach, with an explicit low geometry budget',()=>{
  const writer=new TileWriter()
  // Graphics share the tile's existing material; no texture/sprite or brush additions.
  for(const s of skyglassSigns){
    paintSkyglassWayfinding(writer,chunks[chunkIndex(s.x,s.z)])
    const g=writer.finish(),p=g.attributes.position.array,c=g.attributes.tint.array
    assert(g.index.count>150&&g.index.count<=600,'1–200 triangles per signed city tile')
    for(let i=0;i<p.length;i+=3){
      assert(street(p[i],p[i+2])>12,'Sign does not extend into a street')
      assert([0,2,4].includes(c[i/3*4+3]),'Use existing solid tile materials only')
    }
  }
  paintSkyglassWayfinding(writer,chunks[chunkIndex(480,0)])
  assert.equal(writer.elements,0,'No decoration at the actual stunt')
})
