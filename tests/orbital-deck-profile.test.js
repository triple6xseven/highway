import test from 'node:test'
import assert from 'node:assert/strict'
import {tougeCourse} from '../src/touge-track.js'
import design from '../src/course-design/orbital-descent.js'

// Independent public scalar samplers remain the source of truth for the
// centerline. Exercise the exact crest edges as well as neighboring laps,
// both directions and off-center reads interleaved by chassis/camera.
test('Orbital contact plane retains independent scalar profile at the centerline',()=>{
  const length=2400
  const stations=[0,-0,1e-10,153,220,1120,2399.999999,length]
  for(const [center,width] of design.vertical.crests){
    for(const delta of [-width,0,width])for(const offset of [-1e-9,0,1e-9])
      stations.push(center+delta+offset)
  }
  for(const direction of [1,-1]){
    const c=tougeCourse(direction,14)
    for(const lap of [-2,0,3])for(const station of stations){
      const s=lap*length+(direction===1?station:length-station)
      const out=c.surface(s,0,{})
      const neighbor=c.surface(s+17,4.7,{})
      c.surface(s,-5.7,neighbor)
      // The contact formula adds its lateral correction (zero at x=0),
      // so use ordinary equality here and handle the cross-lane signed
      // normals with the separate exact-buffer comparison in the A/B bench.
      assert(out.y===c.height(s))
      assert(out.grade===c.grade(s))
      assert(out.vertical===c.vertical(s))
    }
  }
})

test('height and curvature reuse one sine per harmonic in an Orbital wheel plane',()=>{
  const c=tougeCourse(1,14),sin=Math.sin,cos=Math.cos
  let ns=0,nc=0
  try{
    Math.sin=x=>{ns++;return sin(x)}
    Math.cos=x=>{nc++;return cos(x)}
    c.surface(509.875,3.8,{})
  }finally{Math.sin=sin;Math.cos=cos}
  assert.deepEqual([ns,nc],[design.vertical.harmonics.length,design.vertical.harmonics.length])
})
