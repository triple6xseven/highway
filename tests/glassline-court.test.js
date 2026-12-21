import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation,ramps,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid,solidsAt} from '../src/city/blocks.js'
import {sites} from '../src/city/street-plan.js'
import {City,floorAt} from '../src/city/drive.js'
import {boomLength} from '../src/city/walls.js'
import {glasslineCourtSolids} from '../src/city/glassline-court-plan.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {glasslineCourt,paintGlasslineCourt} from '../src/city/glassline-court.js'

test('The Glassline shelter sits on vacant flat land outside all other gameplay spaces',()=>{
  const {x,z}=glasslineCourt,tile=chunks[chunkIndex(x,z)]
  const radiusX=9.4,radiusZ=6.6
  assert.equal(tile.walk,undefined,'Do not cover an existing promenade')
  for(const s of solidsAt(x,z).filter(b=>!b.glasslineCourt))assert(Math.abs(s.x-x)>s.w*.5+radiusX+.5||Math.abs(s.z-z)>s.d*.5+radiusZ+.5,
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
      if(h>2)assert(!insideSolid(u,h,v),'high folded glaze is not enclosed in a solid wall')
    }
  }
  // Landmark is off the lane but not buried behind a building when the
  // driver reaches the marked Glassline first-drive waypoint approach.
  for(const [from,xTarget] of [[207,x-3],[195,x],[183,x+2.7]])for(let n=1;n<40;n++){
    const t=n/40,X=480+(xTarget-480)*t,Z=from+(z+3.35-from)*t,Y=2.28+1.44*t
    assert(Y>elevation(X,Z)&&!insideSolid(X,Y,Z))
  }
})


const parked=(x,z,azimuth)=>{
  const city=new City(1,0,'sport')
  assert(city.travel('glass',0,{x,z,azimuth,altitude:elevation(x,z)}))
  return city
}
function drive(city,until){
  const warps=city.warps
  for(let i=0;i<1000&&!until(city);i++)city.step(1/120,{throttle:1})
  assert(until(city),'wanted contact or destination was reached')
  assert.equal(city.warps,warps,'ordinary street travel, not a recovery warp')
}

test('Prism Court uses precisely the nine painted furniture boxes and leaves the apron open',()=>{
  const {x,z}=glasslineCourt,boxes=[]
  paintGlasslineCourt({quad(){},box(X,Y,Z,w,h,d){boxes.push([X,Y,Z,w,h,d])}},chunks[chunkIndex(x,z)])
  const bounds=b=>[b.x,b.y,b.z,b.w,b.h,b.d]
  assert.deepEqual(boxes,glasslineCourtSolids.map(bounds))
  assert.deepEqual(boxes,solidsAt(x,z).filter(b=>b.glasslineCourt).map(bounds))
  for(const [X,Y,Z,w,h,d] of boxes){
    assert(insideSolid(X,Y+h*.5,Z))
    assert(!sites.some(s=>Math.abs(X-s.x)<w*.5+s.w&&Math.abs(Z-s.z)<d*.5+s.d))
  }
  assert(!insideSolid(x,1,151,1.14))
  assert(!floorAt(x,151,8).structure,'no fictitious platform or roof floor')
  assert(Math.abs(boomLength({x:505.6,z:151},0,1,1.8,0,7)-3.65)<.001,'camera reaches the painted post')
  assert.equal(boomLength({x:505.6,z:149},-1,0,1.8,0,7),7,'camera is free under the wing')
})

test('stock car stops beside the visible Prism Court feet, seat and low screen wall',()=>{
  // These four approaches passed straight through the furniture on cg4-a29.
  for(const [x,z,azimuth,face,sign] of [
    [505.6,140,Math.PI,154.67,1],[516.18,140,Math.PI,154.43,1],
    [511,140,Math.PI,154.99,1],[511,168,0,157.93,-1]]){
    const c=parked(x,z,azimuth)
    drive(c,c=>c.hits>0||sign*(c.player.z-face)>2)
    assert.equal(c.hits,1)
    assert(Math.abs(c.player.z+sign*2.38-face)<.035,'stock bumper meets visible front face')
  }
})

test('stock car drives under the Prism Court wing and down the adjacent avenue without a hit',()=>{
  for(const [x,z,a,end] of [[499,151,Math.PI/2,p=>p.x>522],[480,187,0,p=>p.z<119]]){
    const c=parked(x,z,a)
    drive(c,c=>end(c.player))
    assert.equal(c.hits,0)
  }
  // Existing saves inside a newly physical post escape harmlessly.
  const c=parked(505.6,155.43,Math.PI),warps=c.warps
  for(let i=0;i<120;i++)c.step(1/120,{})
  assert(!insideSolid(c.player.x,c.player.altitude+1.1,c.player.z))
  assert.equal(c.hits,0)
  assert.equal(c.warps,warps)
})
