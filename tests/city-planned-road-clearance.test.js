import test from 'node:test'
import assert from 'node:assert/strict'
import {block,elevation,half,street,wrap} from '../src/city/atlas.js'
import {solidsAt} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {scenicStreetSegmentClear} from '../src/city/scenic-route.js'
import {walls} from '../src/city/walls.js'

// A route guide is allowed to reject an intentional jump/stunt or closed
// gallery. A street it *accepts* must be a continuous ground-level drive.
// Check actual car footprints in both travel headings, not point-only tiles.
test('charted City through streets have real road and body clearance, including wrapped segments',t=>{
  const game=new City(1,0,'sport'),p=game.player
  let edges=0,open=0,samples=0
  for(let z=-half;z<half;z+=block)for(let x=-half;x<half;x+=block){
    for(const [dx,dz,bearing] of [[1,0,Math.PI*.5],[0,1,Math.PI]]){
      const a=[x,z],b=[wrap(x+dx*block),wrap(z+dz*block)]
      edges++
      if(!scenicStreetSegmentClear(a,b))continue
      open++
      for(let d=0;d<=block;d++){
        const X=wrap(x+dx*d),Z=wrap(z+dz*d),ground=elevation(X,Z),floor=floorAt(X,Z,ground+.34)
        const err=()=>`charted ${a}→${b} at (${X},${Z})`
        if(street(X,Z)>8.5||floor.ramp||floor.y-ground>.28)assert.fail(err()+' is not continuous ground-level road')
        const nearby=solidsAt(X,Z)
        for(const heading of [bearing,bearing-Math.PI]){
          Object.assign(p,{x:X,z:Z,azimuth:heading,altitude:floor.y,mx:0,mz:0,airV:0,prototype:0})
          p.dynamics.yawRate=0
          walls(game,floor.y,nearby)
          if(Math.hypot(wrap(p.x-X),wrap(p.z-Z))>1e-5)assert.fail(err()+' contacts a static wall')
          samples++
        }
      }
    }
  }
  assert(open>0&&open<edges,'exercise the open corridors alongside intentional closures')
  t.diagnostic(JSON.stringify({edges,open,bodyPlacements:samples}))
})
