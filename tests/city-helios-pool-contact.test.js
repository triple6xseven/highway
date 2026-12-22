import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,street,gates,activities,size} from '../src/city/atlas.js'
import {chunks,chunkIndex,insideSolid,solidsAt} from '../src/city/blocks.js'
import {districtArt} from '../src/city/district-art.js'
import {City,floorAt} from '../src/city/drive.js'
import {heliosPools} from '../src/city/helios-pools.js'
import {sites} from '../src/city/street-plan.js'
import {parked} from '../src/city/parked.js'
import {relics} from '../src/city/relics.js'

test('five planted Helios courts reuse their painted mast and support dimensions, outside all driving lanes and sites',t=>{
  let supported=0,minLane=Infinity,sampled=0,maxFloat=-Infinity,maxBurial=-Infinity
  const owners=new Set()
  for(const pool of heliosPools){
    const {x,z,r,y}=pool,i=chunkIndex(x,z),tile=chunks[i],paint=[]
    assert.equal(tile.heliosPool,pool)
    owners.add(i)
    districtArt({box:(...a)=>paint.push(a),quad(){},glow(){},brush(){}},tile)
    for(const b of [pool.mast,...pool.lamps]){
      const args=[b.x,b.y,b.z,b.w,b.h,b.d]
      assert(paint.some(row=>args.every((value,i)=>value===row[i])),'only solid, emitted geometry is contact')
      assert(solidsAt(b.x,b.z).some(o=>o.heliosPost&&args.every((v,i)=>v===o[['x','y','z','w','h','d'][i]])))
      assert(insideSolid(b.x,b.y+.3,b.z))
      supported++
    }
    for(let i=0;i<120;i++){
      const a=i*Math.PI/60,U=x+r*Math.cos(a),V=z+r*Math.sin(a),ground=elevation(U,V)
      assert.equal(chunkIndex(U,V),chunkIndex(x,z))
      minLane=Math.min(minLane,street(U,V));maxFloat=Math.max(maxFloat,y-ground);maxBurial=Math.max(maxBurial,ground-y)
      sampled++
    }
    // A conservative enclosing disc around every movable, parked car and static structure.
    for(const o of sites)assert(Math.hypot(x-o.x,z-o.z)>r+Math.hypot(o.w,o.d),'movable '+o.id)
    for(const o of parked)assert(Math.hypot(x-o.x,z-o.z)>r+2.5,'parking bay '+o.id)
    for(const o of tile.nearby)if(!o.heliosPost&&o.top>=y&&o.y<y+3)
      assert(Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w/2),Math.max(0,Math.abs(z-o.z)-o.d/2))>r+2,'static '+o.serial)
    for(const g of [...gates,...activities])assert(Math.hypot(x-g.x,z-g.z)>r+3,'challenge '+(g.id??g.event))
    for(const q of relics)assert(Math.hypot(x-q.x,z-q.z)>r+3,'collectible '+q.id)
  }
  assert.equal(owners.size,5);assert.equal(supported,25)
  assert(minLane>=14);assert(maxFloat<.08&&maxBurial<.13)
  assert.equal(chunks.filter(c=>c.nearby.some(b=>b.heliosPost)).length,5,'no added candidate outside the five courts')
  t.diagnostic(JSON.stringify({supports:supported,perimeterSamples:sampled,minimumRoadClearanceM:minLane,maxFloatM:maxFloat,maxBurialM:maxBurial,changedCollisionBuckets:owners.size,totalBuckets:chunks.length}))
})

test('shallow twelve-sided pool and sloped lining agree with visible panels, including corners and world wraps',t=>{
  let sampled=0
  for(const pool of heliosPools){
    const {x,z,y,r}=pool
    const level=(u,v)=>floorAt(x+u,z+v,y+.65)
    const close=(a,b)=>assert(Math.abs(a-b)<1e-8,'floor '+a+' vs paint '+b)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6
      // An interior point on an edge connecting two painted vertices.
      const u=.4*Math.cos(a)+.6*Math.cos(b),v=.4*Math.sin(a)+.6*Math.sin(b)
      for(const d of [r-.2,r-.8,r*.37,1]){
        const ground=level(d*u,d*v),expected=d>r-.69?.36:.29+.047*(d-.35)/(r-.69-.35)
        assert.equal(ground.structure,pool);close(ground.y,y+expected)
        close(floorAt(x+d*u+size,z+d*v-size,y+.65).y,y+expected)
        sampled++
      }
      assert.notEqual(level((r+.04)*u,(r+.04)*v).structure,pool,'open outside even at bevels')
    }
    assert.equal(insideSolid(x+2,y+.68,z+2),false,'a drivable floor is not a wall')
    assert.notEqual(floorAt(x+2,z+2,y-2).structure,pool,'no snap from below')
  }
  t.diagnostic(JSON.stringify({floorSamples:sampled,wrappedRepeats:sampled}))
})

test('shipping City drives hit all 25 grounded supports, bypass every central mast, and cross both formerly obstructed avenues',t=>{
  const drive=(x,z,azimuth,until)=>{
    const g=new City(1,0,'sport')
    assert(g.travel('solar-court',0,{x,z,azimuth,altitude:elevation(x,z)}))
    for(let i=0;i<900&&!g.hits&&!until(g.player);i++)g.step(1/120,{throttle:.75})
    return g
  }
  for(const k of heliosPools){
    for(const b of [k.mast,...k.lamps]){
      const dir=k===heliosPools[4]&&b===k.lamps[1]?-1:1
      const g=drive(b.x,b.z+dir*(b===k.mast?6:5),dir===1?0:Math.PI,p=>dir*(p.z-b.z)<-2)
      assert.equal(g.hits,1,'must stop at painted support '+b.x+','+b.z)
      assert(Math.abs(dir*(g.player.z-b.z)-(2.38+b.d/2))<.035,'bumper meets the face, not an adjacent obstacle')
      assert.equal(g.streets.total,0)
    }
    const bypass=drive(k.x+2.1,k.z+6,0,p=>p.z<k.z-2)
    assert.equal(bypass.hits,0);assert(bypass.player.z<k.z-2)
  }
  for(const offset of [-6.6,-3.3,0,3.3,6.6]){
    const north=drive(120+offset,45,0,p=>p.z<15)
    assert.equal(north.hits,0);assert(north.player.z<15)
    const east=drive(-72,-120+offset,Math.PI/2,p=>p.x>-42)
    assert.equal(east.hits,0);assert(east.player.x>-42)
  }
  t.diagnostic(JSON.stringify({headOnHits:25,clearPasses:5,formerRoadSites:2,clearRoadDrives:10}))
})
