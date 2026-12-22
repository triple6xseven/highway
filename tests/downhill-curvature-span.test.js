import test from 'node:test'
import assert from 'node:assert/strict'
import {mountainSampler,passes,tougeCourse,tougeKnots,tougeLength} from '../src/touge-track.js'

// Independent lookup, without a shared cursor or binary search. Cover seams
// from both sides, teleports, previous/next laps and interleaved guests.
function scalar(knots,station,banked){
  const d=station-tougeLength*Math.floor(station/tougeLength)
  let i=knots.length-2
  while(i>0&&knots[i][0]>d)i--
  const [a,from]=knots[i],[b,to]=knots[i+1],len=b-a,t=(d-a)/len
  return banked?(to-from)*(30*t*t*(1-t)*(1-t))/len:(to-from)*6*t*(1-t)/len
}
test('Downhill physics turn spans survive alternating passes, reversed seams and independent renderer lookahead',()=>{
  let seed=1
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  for(let index=0;index<passes.length;index++){
    const knots=tougeKnots(index),sampler=mountainSampler(index),other=mountainSampler((index+1)%passes.length)
    const stations=knots.flatMap(([k])=>[-1e-8,0,1e-8].flatMap(e=>[-tougeLength,0,tougeLength].map(l=>k+e+l)))
    for(let i=0;i<180;i++)stations.push((rand()-.5)*8*tougeLength)
    for(const direction of [1,-1]){
      const course=tougeCourse(direction,index)
      for(const s of stations){
        sampler.heading(s+325)
        other.curvature(s-1500)
        if(course.banked)course.surface(s+55,3,{})
        const at=course.station(s)
        assert.equal(course.curvature(s),direction*scalar(knots,at,sampler.banked))
      }
    }
  }
})
