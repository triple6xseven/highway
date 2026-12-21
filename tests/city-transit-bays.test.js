import test from 'node:test'
import assert from 'node:assert/strict'
import {activities,elevation,gates,meetSpots,ramps,street} from '../src/city/atlas.js'
import {gateTile,climbs} from '../src/city/climbs.js'
import {chunks,chunkIndex,insideSolid} from '../src/city/blocks.js'
import {sites} from '../src/city/street-plan.js'
import {trailClear} from '../src/city/trails.js'
import {streetscape} from '../src/city/monuments.js'
import {cityShelters,tapeBeachShelters} from '../src/city/tape-beach-shelter-plan.js'
import {shelterRenderEnd,shelterKind,shelterMatrices,shelterTile} from '../src/city/tape-beach-shelter-render.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {paintCityShelter} from '../src/city/tape-beach-art.js'
import {City} from '../src/city/drive.js'

const destinations=['marble','relay-yard','roofs','violet']
const stops=cityShelters.slice(tapeBeachShelters.length)
test('each new pull-off serves a different City destination and leaves its road and other activities clear',()=>{
  assert.equal(stops.length,destinations.length)
  assert.equal(new Set(cityShelters.map(s=>chunkIndex(s.x,s.z))).size,cityShelters.length)
  for(const [i,s] of stops.entries()){
    const {x,y,z,side}=s,c=chunks[chunkIndex(x,z)],road=Math.round(x/120)*120
    assert.equal(shelterTile(c),s)
    assert.equal(side,Math.sign(x-road),'open overhang points to the road')
    const stop=activities.find(a=>a.id===destinations[i])
    assert(Math.hypot(x-stop.x,z-stop.z)<98,'walking distance to the destination')
    assert(!gateTile(c.x,c.z)&&!trailClear(x,z,9))
    assert(!climbs.some(t=>Math.abs(x-t.x)<25&&Math.abs(z-t.z-45*t.dir)<65),'no pass entrance or slip road')
    assert(!gates.some(g=>Math.abs(x-g.x)<24&&Math.abs(z-g.z)<23))
    assert(!meetSpots.some(s=>Math.abs(x-s.x)<27&&Math.abs(z-s.z)<32))
    assert(!ramps.some(r=>Math.abs(r.x-x)<10+r.w/2&&Math.abs(r.z+(r.dir??1)*r.d/2-z)<14+r.d/2))
    assert(!sites.some(p=>Math.abs(x-p.x)<6+Math.max(p.w,p.d)&&Math.abs(z-p.z)<8+Math.max(p.w,p.d)))
    assert(!c.nearby.some(b=>!(b.tapeBeachShelter&&b.shelterId===s.id)&&Math.abs(b.x-x)<6+b.w/2&&Math.abs(b.z-z)<8+b.d/2))
    for(const dx of [-5,0,5])for(const dz of [-7,0,7]){
      assert(street(x+dx,z+dz)>=17)
      assert(Math.abs(y-elevation(x+dx,z+dz))<.045,'no buried seat or floating footing')
    }
    const driver=new City(1,0,'sport')
    assert(driver.travel(stop.id,0,{x:road,z:z+24,azimuth:0,altitude:elevation(road,z+24)}))
    const warps=driver.warps
    for(let n=0;n<1200&&driver.player.z>z-24;n++)driver.step(1/120,{throttle:.75})
    assert(driver.player.z<=z-24)
    assert.equal(driver.warps,warps);assert.equal(driver.hits,0)
    // The frontage is visible from the adjacent approach, not behind a tower.
    for(let n=1;n<40;n++){
      const t=n/40,X=road+(x-road)*t,Z=z+24*(1-t),Y=elevation(road,z+24)+1.62+(y+4-elevation(road,z+24)-1.62)*t
      assert(Y>elevation(X,Z)&&!insideSolid(X,Y,Z),stop.id+":"+X+","+Z)
    }
  }
})

test('district bays are distinct matte glazes packed into existing tiles, with bounded shader palette',()=>{
  assert(new Set(stops.map(s=>s.roof)).size===stops.length)
  assert(shelterRenderEnd<=256,'part tags fit the existing byte attribute')
  assert(shelterMatrices().length*4<=128,'leave at least half the WebGL2 minimum vertex-uniform budget for other uniforms')
  for(const s of stops){
    const c=chunks[chunkIndex(s.x,s.z)],actual=new TileWriter(),isolated=new TileWriter()
    actual.glow=actual.brush=()=>{}
    streetscape(actual,c);assert(paintCityShelter(isolated,c))
    const g=isolated.finish(),b=actual.finish(),t=g.attributes.tint
    assert(g.index.count<=216*3)
    assert(g.index.array.byteLength+g.attributes.position.array.byteLength+t.array.byteLength<4900)
    for(let i=0;i<g.index.count;i++){
      const a=g.index.array[i],id=b.index.array[i],tag=t.getW(a)
      assert(tag===4||(tag>=shelterKind(s.id,0)&&tag<=shelterKind(s.id,3)))
      assert.equal(tag,b.attributes.tint.getW(id))
      for(const field of ['getX','getY','getZ'])assert.equal(g.attributes.position[field](a),b.attributes.position[field](id))
    }
  }
})
