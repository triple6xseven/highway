import test from 'node:test'
import assert from 'node:assert/strict'
import {chunks,chunkIndex,insideSolid,solidsAt} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {streetscape} from '../src/city/monuments.js'
import {boomLength} from '../src/city/walls.js'
import {elevation,oceanDepth,region,street} from '../src/city/atlas.js'
import {climbs} from '../src/city/climbs.js'
import {trailClear} from '../src/city/trails.js'

// Read the seven faces from the actual tile painter, not from its collider.
function paintedStems(){
  const sites=[]
  for(const chunk of chunks){
    if(region(chunk.x,chunk.z)!==0)continue
    let ring=[]
    const mesh={quad(a,b,c,d,ink){
      if(ink!==0x337984)return
      ring.push([a,d])
      if(ring.length===7){
        const mean=(y,k)=>ring.reduce((sum,p)=>sum+p[y][k],0)/7
        const x=mean(0,0),z=mean(0,2)
        sites.push({x,z,root:ring[0][0][1],top:ring[0][1][1],
          base:ring[0][0][0]-x,tip:ring[0][1][0]-x})
        ring=[]
      }
    },glow(){},box(){},brush(){}}
    streetscape(mesh,chunk)
    assert.equal(ring.length,0)
  }
  return sites
}
const paint=paintedStems()
const solidAt=p=>solidsAt(p.x,p.z).find(b=>b.orchidStem&&Math.hypot(p.x-b.x,p.z-b.z)<.00001)
test('all dry Orchid Maze stalks have matching solid sides, clear roads and no fake canopy floors; reef flora stays soft',()=>{
  assert.equal(paint.length,105)
  assert.equal(paint.filter(p=>oceanDepth(p.x,p.z)===0).length,92)
  for(const p of paint){
    const b=solidAt(p)
    if(oceanDepth(p.x,p.z)>0){assert(!b);continue}
    assert(b,'No physical stalk at '+p.x+', '+p.z)
    assert.equal(b.y,p.root)
    assert(Math.abs(b.top-p.top)<.000001)
    assert(Math.abs(b.w*.5-p.base)<.000001)
    assert(Math.abs(b.orchidStem.tip-p.tip)<.000001)
    assert.notEqual(floorAt(p.x,p.z,p.top+.03).structure,b)
    assert(street(p.x,p.z)-p.base>11,'root intrudes on an avenue')
    assert(!trailClear(p.x,p.z,p.base+2.5),'root intrudes on the dirt line')
    for(const g of climbs)assert(Math.abs(g.x-p.x)>10+p.base||
      Math.abs(p.z-g.z-43*g.dir)>54+p.base,'root intrudes on a City pass approach')
  }
})

for(const [name,x,z] of [['moon-seed giant',-498,-380],['wild bloom',-778.3,-982.6]]){
  test(name+': the visible heptagonal stem stops the bumper and chase camera, but its overhang is open',()=>{
    const b=paint.find(p=>Math.hypot(p.x-x,p.z-z)<.1)
    assert(b)
    const y=elevation(b.x,b.z)+.6
    // At the west there is a face; the rounder or box approximations would
    // stop the car at the wrong x. The camera independently clips the same face.
    const west=level=>b.x-Math.cos(Math.PI/7)*(b.base+(b.tip-b.base)*(level-b.root)/(b.top-b.root))
    assert(!insideSolid(west(y)-.08,y,b.z))
    assert(insideSolid(west(y)+.08,y,b.z),'car could still drive through the painted stalk')
    assert(!insideSolid(b.x-b.base*2.7,y,b.z),'petal shadow must not act as a solid')
    const arm=boomLength({x:b.x-7,z:b.z},-1,0,y,0,7)
    assert(Math.abs(arm-(west(y)-(b.x-7)-.37))<.035)
    const game=new City(1,0,'sport'),p=game.player,start=b.x-b.base-16
    assert(game.travel('seeds',0,{x:start,z:b.z,azimuth:Math.PI*.5,altitude:elevation(start,b.z)}))
    for(let i=0;i<1200&&!game.hits;i++)game.step(1/120,{throttle:1})
    assert.equal(game.hits,1)
    assert(Math.abs(p.x+2.38-west(p.altitude))<.08,'chassis should stop on the painted side')
    assert.equal(solidsAt(b.x,b.z),chunks[chunkIndex(b.x,b.z)].nearby)
  })
}
