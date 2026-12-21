import test from 'node:test'
import assert from 'node:assert/strict'
import {activities,elevation,mapDistrict,ramps,street} from '../src/city/atlas.js'
import {chunks,insideSolid} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {parkingTile} from '../src/city/parking.js'
import {streetscape} from '../src/city/monuments.js'
import {paintTapeBeach} from '../src/city/tape-beach-art.js'
import {shelterKind,shelterPartCount,shelterTile} from '../src/city/tape-beach-shelter-render.js'
import {tapeBeachShelterSolids,tapeBeachShelters,tapeShelterRoof} from '../src/city/tape-beach-shelter-plan.js'
import {City,floorAt} from '../src/city/drive.js'
import {sites} from '../src/city/street-plan.js'

const same=(a,b)=>['x','y','z','w','h','d','kind'].every(k=>a[k]===b[k])
const packed=g=>g.index.array.byteLength+g.attributes.position.array.byteLength+g.attributes.tint.array.byteLength
const tint=(g,i)=>{
  const a=g.attributes.tint,o=g.index.getX(i)*a.itemSize
  return Array.from(a.array.subarray(o,o+a.itemSize))
}
const point=(g,i)=>{
  const p=g.attributes.position,k=g.index.getX(i)
  return [p.getX(k),p.getY(k),p.getZ(k)]
}

test('Tape Beach shelters are bounded additions to exactly three existing street tiles',()=>{
  const built=[]
  for(const c of chunks){
    const mesh=new TileWriter()
    if(!paintTapeBeach(mesh,c))continue
    assert.equal(parkingTile(c),false)
    const g=mesh.finish()
    g.computeBoundingBox()
    const {min,max}=g.boundingBox
    for(const [x,z] of [[min.x,min.z],[min.x,max.z],[max.x,min.z],[max.x,max.z]]){
      assert.equal(mapDistrict(x,z),7)
      assert.ok(street(x,z)>18,'stays beyond the runway and side-street curbs')
    }
    for(const b of [...c.nearby,...ramps].filter(b=>!tapeBeachShelterSolids.some(s=>same(s,b))))assert.ok(
      b.x+b.w/2<min.x||b.x-b.w/2>max.x||b.z+b.d/2<min.z||b.z-b.d/2>max.z,
      'does not overlap existing obstacles or jumps')
    const full=new TileWriter()
    full.glow=()=>{}
    full.brush=()=>{}
    streetscape(full,c)
    const all=full.finish()
    assert.ok(g.index.count<=216*3&&packed(g)<4900,'one existing opaque tile, no extra render batch')
    for(let i=0;i<g.index.count;i++){
      assert.deepEqual(point(all,i),point(g,i),'included by the live street tile builder')
      assert.deepEqual(tint(all,i),tint(g,i))
      const kind=tint(g,i)[3],tag=shelterKind(shelterTile(c).id,0)
      assert(kind===4||kind>=tag&&kind<tag+shelterPartCount,
        'the pad and moving parts both use the same matte street shader')
    }
    for(let i=0;i<g.index.count;i+=3){
      const a=point(g,i),b=point(g,i+1),c=point(g,i+2)
      const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k])
      assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>.0001)
    }
    built.push([c.x,c.z])
  }
  assert.deepEqual(built,[[-60,420],[60,540],[-60,660]])
})

test('each sunset shade has an unobstructed driver-level sightline from the flight road',()=>{
  const start=activities.find(a=>a.id==='long')
  const along=[[start.z,-24,628],[630,24,575],[459,-24,405]]
  for(const [from,x,z] of along){
    const eye=elevation(start.x,from)+1.62,top=elevation(x,z)+tapeShelterRoof(-3.45)
    assert.ok(Math.atan2(Math.abs(x-start.x),from-z)<.61,'inside the forward view')
    for(let i=1;i<40;i++){
      const f=i/40,X=start.x+(x-start.x)*f,Y=eye+(top-eye)*f,Z=from+(z-from)*f
      assert.ok(Y>elevation(X,Z)&&!insideSolid(X,Y,Z))
    }
  }
})


test('only the columns and grounded furniture use exact visual collision boxes',()=>{
  const rendered=[]
  for(const s of tapeBeachShelters){
    const tile=chunks.find(c=>c.x===s.tileX&&c.z===s.tileZ)
    const paint={quad:()=>{},box:(x,y,z,w,h,d)=>rendered.push({x,y,z,w,h,d,kind:'sceneProp'})}
    paintTapeBeach(paint,tile)
    assert.equal(tile.solids.filter(b=>tapeBeachShelterSolids.some(p=>same(p,b))).length,9)
    const clearX=s.x-s.side*1.6,clearY=elevation(clearX,s.z)
    assert(!floorAt(clearX,s.z,clearY+.3).structure&&!insideSolid(clearX,clearY+.67,s.z,1.3),'open bay and pavement are not invisible solids')
    for(const f of s.posts){
      const p=f.post
      assert(insideSolid(p.x,p.y+.5,p.z),'rendered shaft belongs to the city collision index')
    }
  }
  assert.deepEqual(rendered,tapeBeachShelterSolids,'no fake solid in the roof, paint, soffit or inter-post bay')
  for(const s of tapeBeachShelterSolids)assert(!sites.some(p=>Math.abs(p.x-s.x)<p.w+s.w*.5&&Math.abs(p.z-s.z)<p.d+s.d*.5))
})

const drive=(x,z,azimuth,until)=>{
  const g=new City(1,0,'sport'),p=g.player
  assert(g.travel('long',0,{x,z,azimuth,altitude:elevation(x,z)}))
  for(let f=0;f<120*8&&!g.hits&&!until(p);f++)g.step(1/120,{throttle:.65,brake:0,steer:0})
  assert.equal(g.streets.total,0,'no street prop supplied or masked this impact')
  return g
}

test('an ordinary City car can drive through the open bay and contacts the visible rear seat',()=>{
  const clear=drive(21.5,583,0,p=>p.z<567)
  assert.equal(clear.hits,0)
  assert(clear.player.z<567)
  const backed=drive(19,575,Math.PI/2,p=>p.x>28)
  assert.equal(backed.hits,1)
  assert(backed.player.mx<0,'visible bench seat rebounds the car')
  assert(Math.abs(backed.player.x+2.38-25.47)<.03,'contact is at front of the actual seat')
})
