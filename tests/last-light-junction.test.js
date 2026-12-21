import test from 'node:test'
import assert from 'node:assert/strict'
import {lightStreets,nearest,sq} from '../src/city/light-course.js'

// The full scan owns tie order (first reachable node in BFS order). A
// projected cell must not admit a disconnected road, cross a row edge,
// or change a bot's target where two or four junctions are equally close.
test('Last Light junction lookup matches the ordered full graph scan',()=>{
  const nodes=lightStreets(),point={x:0,z:0}
  for(let z=-1080;z<=1080;z+=120)for(let x=-1080;x<=1080;x+=120){
    for(const dx of [-60,-32,0,59,60,60+1e-10])for(const dz of [-60,-11,0,60,60-1e-10]){
      point.x=x+dx;point.z=z+dz
      let best=Infinity,winner
      for(const node of nodes){const d=sq(node,point);if(d<best){best=d;winner=node}}
      assert.equal(nearest(point),winner,`at ${point.x}, ${point.z}`)
    }
  }
})
