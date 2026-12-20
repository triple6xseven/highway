import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {tougeLength} from '../src/touge-track.js'

test('three hand-authored lookouts do not stage a height grid for nonexistent valley houses',t=>{
  const F32=Float32Array
  let grids=0
  t.mock.method(globalThis,'Float32Array',class extends F32{
    constructor(...args){super(...args);if(args[0]===(tougeLength/8+1)*3)grids++}
  })
  // Reuse a single viewer through all switches. Returning to a route with
  // houses must initialize its real clearance query again.
  const scene=makeTouge(new Scene(),{clock:{value:0},valleyRange:{value:280}})
  try{
    for(const route of [6,8,9,10,5]){
      const old=grids
      let part,steps=0
      do{part=scene.prepareStep(60,0,1,route);steps++}while(part===false&&steps<180)
      assert(part?.children[0].geometry.index.count>0)
      assert.equal(grids-old,route<8?1:0,'pass '+route)
    }
  }finally{scene.release()}
})
