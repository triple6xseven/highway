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

test('one hour of opted-in frames reuses a completed query and releases it on reset',()=>{
  let allocation=0,deleted=0,active=null,last=null,ready=false,written=0
  const gl={
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,CURRENT_QUERY:3,
    getExtension:()=>({GPU_DISJOINT_EXT:4,TIME_ELAPSED_EXT:5}),
    isContextLost:()=>false,createQuery:()=>({id:++allocation}),
    getQuery:()=>active,beginQuery:(_type,query)=>{
      assert.equal(active,null)
      assert.ok(!last||ready,'Unfinished work cannot be reused')
      active=query
    },endQuery:()=>{assert.ok(active);last=active;active=null;ready=false;written++},
    getQueryParameter:(query,key)=>{
      assert.equal(query,last)
      if(key===1)return ready
      assert(ready,'GPU result read cannot block when unavailable')
      return 2e6
    },getParameter:()=>false,deleteQuery:query=>{assert.equal(query,last);deleted++}
  }
  const renderer={getContext:()=>gl},gpu=new FrameStats().gpu
  for(let n=0;n<216000;n++){
    if(n%7===5)ready=true // occasionally more than six callbacks before completion
    if(gpu.begin(renderer))gpu.end()
  }
  assert(written>25000)
  assert.equal(gpu.latest,2)
  assert.equal(gpu.report().samples,60)
  assert.equal(allocation,1)
  assert.equal(deleted,0)
  gpu.reset()
  gpu.reset()
  assert.equal(gpu.report(),null)
  assert.equal(deleted,1)
  ready=true
  assert(gpu.begin(renderer))
  gpu.end()
  assert.equal(allocation,2)
  gl.isContextLost=()=>true
  gpu.reset()
  assert.equal(deleted,1,'Ignore stale handles from a lost context')
})

test('unsupported and externally occupied GPU timers allocate no query',()=>{
  const gl={getExtension:()=>null,isContextLost:()=>false,createQuery(){assert.fail('Must not allocate')}}
  const gpu=new FrameStats().gpu,renderer={getContext:()=>gl}
  assert.equal(gpu.begin(renderer),false)
  gpu.reset()
  gl.getExtension=()=>({GPU_DISJOINT_EXT:4,TIME_ELAPSED_EXT:5})
  gl.getQuery=()=>({external:true})
  assert.equal(gpu.begin(renderer),false)
  assert.equal(gpu.report(),null)
})
