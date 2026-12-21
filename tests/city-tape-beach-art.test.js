import test from 'node:test'
import assert from 'node:assert/strict'
import {activities,elevation,mapDistrict,ramps,street} from '../src/city/atlas.js'
import {chunks,insideSolid} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {parkingTile} from '../src/city/parking.js'
import {streetscape} from '../src/city/monuments.js'
import {paintTapeBeach} from '../src/city/tape-beach-art.js'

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
    for(const b of [...c.nearby,...ramps])assert.ok(
      b.x+b.w/2<min.x||b.x-b.w/2>max.x||b.z+b.d/2<min.z||b.z-b.d/2>max.z,
      'does not overlap existing obstacles or jumps')
    const full=new TileWriter()
    full.glow=()=>{}
    full.brush=()=>{}
    streetscape(full,c)
    const all=full.finish()
    assert.ok(g.index.count<=96*3&&packed(g)<=2300)
    for(let i=0;i<g.index.count;i++){
      assert.deepEqual(point(all,i),point(g,i),'included by the live street tile builder')
      assert.deepEqual(tint(all,i),tint(g,i))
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
    const eye=elevation(start.x,from)+1.62,top=elevation(x,z)+4.96
    assert.ok(Math.atan2(Math.abs(x-start.x),from-z)<.61,'inside the forward view')
    for(let i=1;i<40;i++){
      const f=i/40,X=start.x+(x-start.x)*f,Y=eye+(top-eye)*f,Z=from+(z-from)*f
      assert.ok(Y>elevation(X,Z)&&!insideSolid(X,Y,Z))
    }
  }
})
