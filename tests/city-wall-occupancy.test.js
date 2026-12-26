import test from 'node:test'
import assert from 'node:assert/strict'
import {bodyWallCandidates,walls} from '../src/city/walls.js'
import {chunks,solidsAt} from '../src/city/blocks.js'
import {size,wrap} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'

test('the body mask only bypasses empty space; possible touches retain the complete original solver order',()=>{
  // Compare the actual solver, not a reconstruction of its broad-phase bounds.
  const source=new City(1),a=new City(1),b=new City(1)
  let skipped=0,contacts=0,n=0
  for(const tile of chunks)for(let cz=0;cz<16;cz++)for(let cx=0;cx<16;cx++){
    const x=wrap(tile.x-60+(cx+.066+(cx%3)*.43)*7.5),z=wrap(tile.z-60+(cz+.066+(cz%3)*.43)*7.5)
    const complete=solidsAt(x,z),candidate=bodyWallCandidates(x,z)
    if(candidate.length)assert.equal(candidate,complete)
    else if(complete.length)skipped++
    const prototype=(cx+cz)%4,wall=complete[(cx+cz)%complete.length]
    const altitude=wall&&n%3===0?wall.y+.2:source.player.altitude
    for(const g of [a,b]){
      const p=g.player;Object.assign(p,{prototype,x,z,altitude,mx:12,mz:-16,airV:-1,azimuth:n*.71,invulnerable:0,
        pitchRate:0,rollRate:0,impact:0,scrape:0});p.dynamics.yawRate=0
    }
    walls(a,altitude,complete);walls(b,altitude)
    for(const key of ['x','z','altitude','mx','mz','airV','impact','scrape','rollRate','pitchRate','hits'])
      assert.equal(a.player[key],b.player[key])
    assert.equal(a.player.dynamics.yawRate,b.player.dynamics.yawRate)
    if(a.player.x!==x||a.player.z!==z)contacts++
    n++
  }
  assert(skipped>50000);assert(contacts>100)
  for(const x of [-1080,-1079.99,1079.99,1080])for(const z of [-1080,1079.99,1080]){
    const a=bodyWallCandidates(x,z),b=bodyWallCandidates(x+size*2,z-size*2)
    assert.equal(a,b,'same toroidal candidate identity')
  }
})
