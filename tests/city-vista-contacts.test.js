import test from 'node:test'
import assert from 'node:assert/strict'
import {size,elevation} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid,solidsAt} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {cityPockets,pocketEntry} from '../src/city/pockets.js'
import {paintVistaLandmark,vistaLandmarks} from '../src/city/vista-landmarks.js'
import {stepSeconds} from '../src/physics/version.js'

test('only the painted plinths and narrow grounded masts block the three landmark approaches',()=>{
  let total=0
  for(const item of vistaLandmarks){
    const {x,z,id}=item,tile=chunks[chunkIndex(x,z)],boxes=[]
    paintVistaLandmark({box:(...a)=>boxes.push(a.slice(0,6)),quad(){},glow(){}},tile)
    const parts=solidsAt(x,z).filter(b=>b.vistaSupport===id)
    assert.equal(parts.length,id==='moonchalk'?3:2)
    for(const b of parts){
      assert(boxes.some(box=>box.every((v,i)=>v===[b.x,b.y,b.z,b.w,b.h,b.d][i])))
      assert(insideSolid(x+size,b.y+b.h*.5,z-size))
      total++
    }
    const mast=parts.at(-1),slab=parts[0],margin=.035
    assert(!insideSolid(x+mast.w*.5+margin,mast.top-.2,z),'not a wall around the ornament')
    assert(!insideSolid(x,mast.top+.05,z),'no solid around the crest')
    assert(!insideSolid(x+slab.w*.5+margin,slab.top-.05,z),'space next to foot remains clear')
    assert.equal(floorAt(x+slab.w*.45,z,slab.top+.05).y,slab.top,'shallow pedestal supports a landing')
  }
  assert.equal(total,7)
})

test('stock cars hit the real pedestal face in either direction and miss on a clear parallel line',()=>{
  for(const {x,z,id,supports:[slab]} of vistaLandmarks)for(const dir of [1,-1])for(const offset of [0,id==='windglass'?3.3:-3.3]){
    const g=new City(1,0,'sport'),p=g.player,start=z+dir*6
    assert(g.travel('long',0,{x:x+offset,z:start,azimuth:dir===1?0:Math.PI,altitude:elevation(x+offset,start)}))
    for(let i=0;i<800&&!g.hits&&dir*(p.z-z)>-5;i++)g.step(stepSeconds,{throttle:.75})
    assert.equal(g.streets.total,0,'no movable prop explains the result')
    if(offset===0){
      assert.equal(g.hits,1,id+' should stop a head-on drive')
      assert(Math.abs(dir*(p.z-z)-2.38-slab.d*.5)<.035,'bumper stops at the visible face')
    }else{
      assert.equal(g.hits,0)
      assert(dir*(p.z-z)<=-5)
    }
  }
})

test('all four City arrival seats can still drive 40 m past each vista on the signed road',()=>{
  for(const pocket of cityPockets)for(let seat=0;seat<4;seat++){
    const g=new City(1,0,'sport'),p=g.player,entry=pocketEntry(pocket,seat)
    assert(g.travel(pocket.anchor,seat,entry))
    const distance=()=>Math.hypot(p.x-entry.x,p.z-entry.z)
    for(let i=0;i<700&&distance()<40;i++)g.step(stepSeconds,{throttle:.75})
    assert(distance()>=40);assert.equal(g.hits,0);assert.equal(g.streets.total,0)
  }
})
