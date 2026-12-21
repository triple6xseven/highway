import test from 'node:test'
import assert from 'node:assert/strict'
import {fillRelief} from '../src/city/atlas.js'

test('sparse City relief is byte-for-byte identical to the dense formula',()=>{
  let seed=5
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)*2**-32)
  function samples(n,salt){
    return Array.from({length:n},(_,i)=>{
      const axis=k=>Math.sin(i*.091+k*.51+salt)>.3?(1+k)*random():0
      return {ridge:axis(0),garden:axis(1),petal:2*random()-1,shelf:axis(2),
        trench:axis(3),dune:axis(4),west:axis(5),east:axis(6),boulevard:axis(7)}
    })
  }
  const east=samples(173,0),south=samples(91,1)
  // Two disconnected supports, nonzero at the array ends, and a completely
  // blank row. Include a very small coefficient to catch premature rounding.
  east[0].ridge=east.at(-1).ridge=Number.EPSILON
  for(const name of Object.keys(south[6]))south[6][name]=0
  const before=Float32Array.from(south.flatMap(z=>east.map(x=>
    x.ridge*z.ridge+x.garden*z.garden*(10+5.5*x.petal*z.petal)+x.shelf*z.shelf-
    x.trench*z.trench+x.dune*z.dune+x.west*z.west+x.east*z.east+x.boulevard*z.boulevard)))
  const after=new Float32Array(before.length).fill(NaN)
  fillRelief(after,east,south)
  assert.deepEqual(new Uint8Array(after.buffer),new Uint8Array(before.buffer))
})
