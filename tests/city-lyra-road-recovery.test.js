import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,district,hairpin} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'

const roadX=z=>hairpin(z)-district
const north=z=>Math.atan2(roadX(z-1)-roadX(z+1),2)
function offRoad(x,z,azimuth){
  const g=new City(173,0,'sport')
  // An excursion with no usable saved on-road pose. The real Recover action
  // asks City for a clear point before performing ordinary City travel.
  g.travel('lyra')
  Object.assign(g.player,{x,z,azimuth})
  return g
}

test('Recover on steep Mount Lyra bends lets a normal car pull away in the lane in either direction',()=>{
  for(const [z,offset] of [[430,-9.5],[430,10],[500,12],[500,-12],[570,12]])
    for(const direction of [0,Math.PI]){
      const g=offRoad(roadX(z)+offset,z,angle(north(z)+direction)),p=g.player
      const spot=g.recoveryPoint()
      assert(spot&&Math.abs(spot.x-roadX(spot.z))<1e-8)
      assert(g.travel('lyra',0,spot))
      // No post-warp input steering, velocity injection, or relocation.
      const distance=()=>Math.hypot(p.x-spot.x,p.z-spot.z)
      let error=0
      for(let i=0;i<1200&&distance()<20;i++){
        g.step(1/120,{throttle:.75})
        error=Math.max(error,Math.abs(p.x-roadX(p.z)))
      }
      assert(distance()>=20&&p.v>12)
      assert(error<6,`left Lyra lane by ${error.toFixed(2)} m, z=${z}, direction=${direction}`)
      assert.equal(g.hits,0)
      assert(Math.abs(angle(spot.azimuth-north(spot.z)-direction))<.04)
    }
})

test('Excursions on the outer edge recover to the nearby curve instead of an unrelated grid avenue',()=>{
  for(const [x,z,heading] of [[-415,540,0],[-545,466,Math.PI]]){
    const g=offRoad(x,z,heading),s=g.recoveryPoint()
    assert(s&&Math.abs(s.x-roadX(s.z))<1e-8)
    assert(Math.hypot(s.x-x,s.z-z)<17)
    assert(Math.abs(angle(s.azimuth-heading))<.1)
    // An occupied candidate is still rejected in a multiplayer room.
    g.match={drivers:[{previous:{car:{...s,ridge:0}}}]}
    const other=g.recoveryPoint()
    assert(other&&Math.hypot(other.x-s.x,other.z-s.z)>=6)
  }
})

test('A cross street, a parallel avenue and a valid previous checkpoint retain their chosen direction',()=>{
  for(const dir of [-Math.PI/2,Math.PI/2])
    assert.deepEqual(offRoad(-420,482,dir).recoveryPoint(),{x:-420,z:480,azimuth:dir})
  for(const dir of [0,Math.PI])
    assert.deepEqual(offRoad(-362,527,dir).recoveryPoint(),{x:-360,z:527,azimuth:dir})
  const g=offRoad(-415,540,0),saved={x:roadX(537),z:537,azimuth:.18,s:256}
  g.recovery=saved
  assert.equal(g.recoveryPoint(),saved)
})
