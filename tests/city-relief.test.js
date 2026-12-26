import test from 'node:test'
import assert from 'node:assert/strict'
import {fillRelief,axleHeights,elevation,size} from '../src/city/atlas.js'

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

test('paired axle samples preserve every elevation bit at slopes, lattice edges and wrapped seams',()=>{
  const out=new Float64Array(4)
  const expected=new Float64Array(4)
  const actualBytes=new Uint8Array(out.buffer),expectedBytes=new Uint8Array(expected.buffer)
  let seed=1234567
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)*2**-32)
  function check(x,z,width,front,rear){
    axleHeights(x,z,width,front,rear,out)
    expected[0]=elevation(x-width,z+front)
    expected[1]=elevation(x+width,z+front)
    expected[2]=elevation(x-width,z+rear)
    expected[3]=elevation(x+width,z+rear)
    assert.deepEqual(actualBytes,expectedBytes)
  }
  for(const [width,front,rear] of [[1.92*.47,-1.28,1.29],[2.45*.47,-3.72,4.01]]){
    for(const dir of [-1,1]){
      for(let i=0;i<12000;i++)check((next()-.5)*size*6,(next()-.5)*size*6,width,dir*front,dir*rear)
      // Exercise transitions at both wrap seams and either side of lattice
      // edges, including each choice of triangle in an exact cell.
      for(const x of [-size/2,0,size/2])for(const z of [-size/2,0,size/2])
        for(const ex of [-width,0,width])for(const ez of [front,0,rear])
          for(const d of [-1e-9,0,1e-9])check(x+ex+d,z-ez+d,width,dir*front,dir*rear)
    }
  }
})
