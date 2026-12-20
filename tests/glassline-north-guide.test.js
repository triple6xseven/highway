import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {contactsAt} from '../src/city/street-plan.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {glasslineNorthBypass} from '../src/city/glassline-roads.js'
import {glasslineNorthSigns,paintSkyglassWayfinding,skyglassCrossingSigns,skyglassSigns} from '../src/city/skyglass-wayfinding.js'

const {bypassZ,westX,eastX,crossings,junctions,points}=glasslineNorthBypass

test('The four Roof Runner detour signs point north, early enough for the turn',()=>{
  assert.deepEqual(crossings,[-120,-240])
  assert.deepEqual(points,[[480,-120],[480,-360],[720,-360],[720,-120]])
  assert.equal(glasslineNorthSigns.length,4)
  const tiles=[...skyglassSigns,...skyglassCrossingSigns,...glasslineNorthSigns].map(s=>chunkIndex(s.x,s.z))
  assert.equal(new Set(tiles).size,tiles.length,'No double panel on a sign tile')
  for(const [i,s] of glasslineNorthSigns.entries()){
    const junction=junctions[i],dir=Math.sign(Math.sin(junction.heading))
    assert.equal(s.axis,'x')
    assert.equal(s.turn,junction.turn)
    assert.equal(dir*s.turn,-1,'Arrows point north from either direction')
    assert.equal(s.note,'NORTH '+(s.road-bypassZ)+'M')
    assert((junction.x-s.x)*dir>=18&&street(s.x,s.z)>15,'Mount ahead of the turn, on the verge')
    const y=elevation(s.x,s.z)
    // Ray samples from standard chase height and both near-lane offsets:
    // keep the panel face ahead of existing towers, lamps and foreground.
    for(const distance of [16,26,42,60])for(const lane of [0,dir*3.3,dir*5.5]){
      const x0=s.x-dir*distance,z0=s.road+lane,y0=elevation(x0,z0)+2.32
      for(let q=1;q<25;q++){
        const w=q/25,x=x0+(s.x-dir*.128-x0)*w,z=z0+(s.z-z0)*w,Y=y0+(y+4.4-y0)*w
        assert(!insideSolid(x,Y,z),'A building blocks the approach view')
        assert(!contactsAt(x,z).some(p=>Y>p.y&&Y<p.y+p.h&&Math.abs(p.x-x)<p.w&&Math.abs(p.z-z)<p.d),
          'A street lamp or prop blocks the approach view')
      }
    }
  }
})

test('All four visual boards stay outside the carriageway and use the existing static tile mesh',()=>{
  let triangles=0
  for(const s of glasslineNorthSigns){
    const c=chunks[chunkIndex(s.x,s.z)],y=elevation(s.x,s.z),m=new TileWriter()
    paintSkyglassWayfinding(m,c)
    const g=m.finish(),p=g.attributes.position.array,k=g.attributes.tint.array
    assert(g.index.count>150&&g.index.count<=600,'200 triangle budget per panel')
    triangles+=g.index.count/3
    let tip=false
    for(let i=0;i<p.length;i+=3){
      const x=p[i],z=p[i+2]
      assert(street(x,z)>12,'Letters, bezel and post all stay outside the road')
      assert(Math.abs(x-c.x)<60&&Math.abs(z-c.z)<60,'One static tile owns all geometry')
      assert([0,2,4].includes(k[i/3*4+3]),'Only existing materials; no texture, dynamic light or extra batch')
      if(Math.abs(x-(s.x-s.heading*.128))<.001&&Math.abs(z-(s.z-5.02))<.001&&Math.abs(p[i+1]-y-4.63)<.001)tip=true
    }
    assert(tip,'The real visible arrow tip is north of the panel centre and faces the incoming car')
  }
  assert(triangles<=800)
})

test('The signed turn pockets and highlighted through route fit the actual existing road',()=>{
  function clear(x,z){
    assert(street(x,z)<9, 'Not on the road: '+x+', '+z)
    assert(!insideSolid(x,elevation(x,z)+.7,z,1.3),'No building may block a signed crossover')
  }
  for(const x of [westX,eastX]){
    for(let z=bypassZ;z<=-120;z++)for(const offset of [-5,0,5])clear(x+offset,z)
    for(const z of [bypassZ,...crossings])
      for(let dx=-7;dx<=7;dx++)for(let dz=-7;dz<=7;dz++)clear(x+dx,z+dz)
  }
  for(let x=westX;x<=eastX;x++)for(const offset of [-5,0,5])clear(x,bypassZ+offset)
  for(const z of crossings)assert(insideSolid(600,elevation(600,z)+.7,z),'Intended Roof Runner foundations still exist')
})
