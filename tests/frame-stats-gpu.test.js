import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameStats} from '../src/frame-stats.js'

test('a disjoint GPU timer clears both the distribution and the latest sample',()=>{
  let disjoint=false, active=null, next=0
  const gl={
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,CURRENT_QUERY:3,
    getExtension:()=>({GPU_DISJOINT_EXT:4,TIME_ELAPSED_EXT:5}),
    isContextLost:()=>false,createQuery:()=>({id:++next}),
    getQuery:()=>active,beginQuery:(_type,query)=>{assert.equal(active,null);active=query},
    endQuery:()=>{assert.ok(active);active=null},
    getQueryParameter:(_query,key)=>key===1?true:2e6,
    getParameter:()=>disjoint,deleteQuery:()=>{}
  }
  const renderer={getContext:()=>gl}, gpu=new FrameStats().gpu
  const draw=()=>{if(gpu.begin(renderer))gpu.end()}
  draw()
  for(let i=0;i<6;i++)draw()
  assert.equal(gpu.latest,2)
  assert.equal(gpu.report().samples,1)
  disjoint=true
  for(let i=0;i<6;i++)draw()
  assert.equal(gpu.latest,null)
  assert.equal(gpu.report(),null)
  disjoint=false
  for(let i=0;i<6;i++)draw()
  assert.equal(gpu.latest,2)
  assert.equal(gpu.report().samples,1)
})
