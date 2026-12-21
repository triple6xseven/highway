import test from 'node:test'
import assert from 'node:assert/strict'
import {chunks,chunkIndex,insideSolid} from '../src/city/blocks.js'
import {elevation,street} from '../src/city/atlas.js'
import {City,floorAt} from '../src/city/drive.js'
import {boomLength} from '../src/city/walls.js'
import {paintCopperCanopy} from '../src/city/biome-copper.js'
import {copperStemContact,copperStemSolids} from '../src/city/copper-stems.js'
import {stepSeconds} from '../src/physics/version.js'

const roots=[[804,180],[876,180],[803,301],[877,301],[874,272.5]]
test('only the painted square below each Copper fork has point, camera and chassis contact',()=>{
  let faces=0
  for(const [x,z] of roots){
    const floor=elevation(x,z),all=[]
    paintCopperCanopy({quad(...args){all.push(args.slice(0,4))}},chunks[chunkIndex(x,z)])
    // Extract the painter's foot-to-fork edges, independent of solver dimensions.
    const sides=all.filter(([a,b,c])=>a[1]<=floor-.20&&b[1]===a[1]&&c[1]>floor+2.5&&
      Math.hypot(a[0]-x,a[2]-z)<1&&Math.hypot(b[0]-x,b[2]-z)<1)
    assert.equal(sides.length,4)
    for(const [a,b,c,d] of sides)for(const t of [.06,.51,.95]){
      const mid=i=>(a[i]+b[i])*.5*(1-t)+(c[i]+d[i])*.5*t
      const u=b[2]-a[2],v=a[0]-b[0],n=Math.hypot(u,v)
      // Ring winding is counterclockwise in the x/z plane.
      assert(insideSolid(mid(0)-.02*u/n,mid(1),mid(2)-.02*v/n))
      assert(!insideSolid(mid(0)+.02*u/n,mid(1),mid(2)+.02*v/n),'no enclosing rectangular crash box')
      faces++
    }
    const p={x,z:z-3}
    assert(boomLength(p,0,1,floor+1,0,6)<3,'camera sees the lower limb')
    assert.equal(boomLength(p,0,1,sides[0][2][1]+2,0,6),6,'no crown camera obstruction')
    assert.equal(floorAt(x,z,sides[0][2][1]+.25).y,floor,'fork does not become an invisible platform')
    assert(street(x,z)>31,'well outside the city lane')
  }
  assert.equal(faces,60)
})

function drive(x,z,sign,offset){
  const c=new City(1,0,'sport'),p=c.player,px=x+offset,pz=z+9*sign
  assert(c.travel('long',0,{x:px,z:pz,azimuth:sign===1?0:Math.PI,altitude:elevation(px,pz)}))
  for(let n=0;n<750&&!c.hits&&(p.z-z)*sign>=-5;n++)c.step(stepSeconds,{throttle:.75})
  assert.equal(c.streets.total,0)
  return c
}
test('stock cars hit all five Copper trunks from north and south and pass beneath the crowns beside them',()=>{
  for(const [x,z] of roots){
    for(const sign of [-1,1]){
      const c=drive(x,z,sign,0)
      assert.equal(c.hits,1)
      assert((c.player.z-z)*sign>2.37&&(c.player.z-z)*sign<3.26,'bumper stopped inside the narrow root footprint')
    }
    for(const offset of [-3.8,3.8]){
      const c=drive(x,z,1,offset)
      assert.equal(c.hits,0)
      assert(c.player.z<z-5,'not blocked by the broad canopy or its shadow')
    }
  }
})

test('the rounded bumper can miss the corner of the leaning sapling',()=>{
  const sapling=copperStemSolids.find(b=>b.x===874)
  // Closest polygon corners are 0.15155 m apart. The car's 0.135 m
  // rounded bumper stops short although the expanded edge planes overlap.
  const touch=(x,z)=>copperStemContact({},sapling,-.132405,1.35,x,z,.07244547,-.99737237,2.245,1.005,.135)
  assert(!touch(-1.090692,2.800375))
  assert(touch(-1.06,2.75))
})
