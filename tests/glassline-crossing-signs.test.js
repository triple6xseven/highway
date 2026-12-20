import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {contactsAt} from '../src/city/street-plan.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {glasslineBypass} from '../src/city/glassline-roads.js'
import {paintSkyglassWayfinding,skyglassCrossingSigns} from '../src/city/skyglass-wayfinding.js'

test('Both city panels point to the canonical south detour before the east/west crossings',()=>{
  const {junctions,bypassZ}=glasslineBypass
  assert.equal(skyglassCrossingSigns.length,2)
  for(const [i,s] of skyglassCrossingSigns.entries()){
    const j=junctions[i],dir=Math.sign(Math.sin(j.heading))
    assert.equal(s.axis,'x')
    assert.equal(s.turn,j.turn)
    assert.equal(dir*s.turn,Math.sign(bypassZ-j.z),'The driver-relative arrow points south from either approach')
    assert((j.x-s.x)*dir>=15,'Sign is visible before a driver reaches the turn')
    assert(street(s.x,s.z)>15,'Mounting post is out of the street')
    const mount=elevation(s.x,s.z)
    assert(!insideSolid(s.x,mount+1,s.z,.5),'Mounting post is beside rather than inside the frontage')
    for(const o of contactsAt(s.x,s.z))assert(Math.abs(o.x-s.x)>o.w+.5||Math.abs(o.z-s.z)>o.d+.5,'No existing prop at mounting point')
    for(let dz=j.z;dz<=bypassZ;dz++)assert(!insideSolid(j.x,elevation(j.x,dz)+1,dz,1.3),'Turn connects to a clear street')
  }
})

test('Crossing boards use each verge tile once and point the right way on the actual mesh',()=>{
  const writer=new TileWriter()
  for(const s of skyglassCrossingSigns){
    const tile=chunks[chunkIndex(s.x,s.z)],y=elevation(s.x,s.z)
    const boxes=[]
    paintSkyglassWayfinding({box:(...dimensions)=>boxes.push(dimensions),quad:()=>{}},tile)
    const [,base,,,postHeight]=boxes[0]
    assert(base+postHeight<y+2.45,'The post stops below the printed face')
    paintSkyglassWayfinding(writer,tile)
    const g=writer.finish(),p=g.attributes.position.array,c=g.attributes.tint.array
    assert(g.index.count>150&&g.index.count<=600,'Existing tile material with at most 200 triangles per panel')
    let arrowTip=false
    for(let i=0;i<p.length;i+=3){
      const x=p[i],z=p[i+2]
      assert(street(x,z)>12,'Even board corners remain outside the carriageway')
      assert(Math.abs(x-tile.x)<60&&Math.abs(z-tile.z)<60,'Geometry stays in the owning tile')
      if(Math.abs(x-(s.x-s.heading*.128))<.001&&Math.abs(z-s.z-5.02)<.001&&Math.abs(p[i+1]-y-4.63)<.001)arrowTip=true
      assert([0,2,4].includes(c[i/3*4+3]),'Only existing city tile materials')
    }
    assert(arrowTip,'The physical arrow tip is south of the face center and faces oncoming traffic')
  }
})
