import test from 'node:test'
import assert from 'node:assert/strict'
import {cityScenePreparation} from '../src/city-scene-preparation.js'
import {lazyScene} from '../src/lazy-scene.js'
import {createRidePreparation} from '../src/ride-preparation.js'

function harness(overrides={}){
  const trace=[],live=new Set(),pending=[]
  const h={now:1,clockReads:0,lost:false,reflect:false,boot:0,linkCost:0,restore:0,closed:0}
  const view=Object.assign(()=>{},{restoreGPU:()=>{h.restore++}})
  const assets=overrides.assets??{state:'ready',value:{},request(){return this.state}}
  const stage=(label)=>{
    trace.push(label)
    h.now+=2
  }
  h.scene=cityScenePreparation({
    assets,
    *build(module,sliced,onShell){
      h.boot++
      h.late=onShell
      try{
        stage(['terrain',sliced])
        yield
        onShell('shell')
        stage('street meshes')
        yield
        stage('rides')
        return {scene:'city',render:view,dispose(){h.closed++}}
      }finally{trace.push('build settled')}
    },
    compile(scene,queue){
      trace.push(['link',scene])
      h.now+=h.linkCost
      const p={
        isReady(){trace.push(['poll',scene]);return h.reflect},
        getUniforms(){trace.push(['uniforms',scene])}
      }
      pending.push(p)
      live.add(p)
      queue.add(p)
    },
    parallel:()=>true,
    hasProgram:p=>live.has(p),
    upload:key=>{trace.push(['upload',key]);return !h.lost},
    contextLost:()=>h.lost,
    failed:error=>trace.push(['failure',error.message]),
    clock:()=>{h.clockReads++;return h.now},
    ...overrides
  })
  return Object.assign(h,{trace,live,pending,view})
}

test('There is no eager City work; a late shared import cannot revive a disposed renderer',async()=>{
  let release,loads=0
  const assets=lazyScene(()=>{loads++;return new Promise(resolve=>{release=resolve})})
  const old=harness({assets}),other=harness({assets})
  assert.equal(assets.state,'idle')
  assert.equal(loads,0)
  assert.equal(old.scene.requestDrive(),'pending')
  await Promise.resolve()
  old.scene.close()
  release({})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(loads,1)
  assert.equal(old.scene.requestDrive(),'failed')
  assert.deepEqual(old.trace,[])
  assert.equal(other.scene.requestDrive(),'ready')
  assert.equal(other.scene.render,other.view)
  assert.deepEqual(other.trace,[['terrain',false],'street meshes','rides','build settled'])
})

test('A pending generator cancels cleanly and a retired shell callback has no GPU effect',()=>{
  const old=harness()
  assert.equal(old.scene.warm(old.now+1),false)
  const previous=old.late
  old.scene.close()
  old.scene.close()
  previous('late shell')
  old.scene.restore()
  assert.equal(old.scene.warm(1000),false)
  assert.deepEqual(old.trace,[['terrain',true],'build settled'])
  assert.equal(old.scene.render,undefined)
  assert.equal(old.scene.state,'failed')
})

test('A staged exception restores a pending launcher without starting an invisible City drive',()=>{
  const h=harness({
    *build(){yield;throw Error('broken terrain fixture')}
  })
  const frames=[],steps=[]
  createRidePreparation(f=>{frames.push(f)}).start({
    valid:()=>h.scene.state!=='failed',
    warm:()=>h.scene.warm(h.now+1),
    waiting:()=>steps.push('wait'),settled:()=>steps.push('settled'),launch:()=>steps.push('launch')
  })
  while(frames.length)frames.shift()()
  assert.equal(h.scene.requestDrive(),'failed')
  assert.equal(h.scene.render,undefined)
  assert.deepEqual(h.trace,[['failure','broken terrain fixture']])
  assert.deepEqual(steps,['wait','settled'])
  const missing=harness({*build(){return null}})
  assert.equal(missing.scene.requestDrive(),'failed')
})

test('GPU reset retires the old shader waits and restarts texture uploads without rebuilding CPU stages',()=>{
  const h=harness()
  assert.equal(h.scene.warm(h.now+1),false)
  assert.equal(h.scene.warm(h.now+1),false)
  assert.equal(h.scene.warm(h.now+1),false)
  assert.deepEqual(h.trace,[['terrain',true],'street meshes',['link','shell']])
  h.lost=true
  h.scene.suspend()
  h.late('interrupted shell')
  assert.equal(h.scene.requestDrive(),'pending')
  assert.equal(h.scene.warm(h.now+99),false)
  assert.deepEqual(h.trace,[['terrain',true],'street meshes',['link','shell']])
  h.lost=false
  h.live.clear()
  h.scene.restore()
  h.reflect=true
  assert.equal(h.scene.warm(h.now+10),false)
  assert.equal(h.boot,1,'Partial terrain must not be baked twice')
  assert.equal(h.scene.render,h.view)
  assert.equal(h.scene.warm(h.now+10),false) // link only
  assert.equal(h.scene.warm(h.now+10),false) // reflect and upload
  assert(!h.trace.some(([tag,scene])=>tag==='poll'&&scene==='shell'),'Do not poll a stale shell program')
  assert(h.trace.some(row=>Array.isArray(row)&&row[0]==='upload'&&row[1]==='tideMap'))
  h.lost=true
  h.scene.suspend()
  h.lost=false
  h.live.clear()
  h.scene.restore()
  assert.equal(h.restore,1)
  assert.equal(h.scene.warm(h.now+10),false) // relink on its own slice
  assert.equal(h.scene.warm(h.now+10),false) // first texture in restored context
  assert.equal(h.trace.filter(row=>Array.isArray(row)&&row[0]==='upload'&&row[1]==='tideMap').length,2)
  for(let i=0;i<7;i++)assert.equal(h.scene.warm(h.now+10),i===6)
  assert.equal(h.boot,1)
  h.late('retired ready shell')
  h.scene.close()
  assert.equal(h.closed,1)
  assert(!h.trace.some(row=>row[1]==='retired ready shell'))
})

test('Shader reflection has a 1.5 s ceiling; first direct draw can finish a partial scene without warming',()=>{
  const fast=harness()
  assert.equal(fast.scene.warm(fast.now+1),false)
  assert.equal(fast.scene.requestDrive(),'ready')
  assert.deepEqual(fast.trace,[['terrain',true],'street meshes','rides','build settled'])
  const slow=harness()
  for(let i=0;i<12;i++)assert.equal(slow.scene.warm(slow.now+10),false)
  const polls=slow.trace.filter(row=>row[0]==='poll').length
  assert(polls>0)
  slow.now+=1501
  assert.equal(slow.scene.warm(slow.now+10),true)
  assert.equal(slow.trace.filter(row=>row[0]==='poll').length,polls)
})

test('City warming never stacks shader linking with a completed build step or a texture upload',()=>{
  const h=harness()
  h.linkCost=7
  h.reflect=true
  const slices=[]
  for(let attempt=0;attempt<24;attempt++){
    const from=h.trace.length,before=h.now
    const ready=h.scene.warm(before+3)
    const operations=h.trace.slice(from)
    assert.equal(h.scene.linkedThisSlice,operations.some(row=>row[0]==='link'))
    if(h.scene.linkedThisSlice)assert.equal(operations.length,1)
    slices.push(h.now-before)
    if(ready)break
  }
  assert.equal(Math.max(...slices),7,'the shader API itself is indivisible, but may not run atop CPU work')
  assert.deepEqual(h.trace.filter(row=>row[0]==='link'),[['link','shell'],['link','city']])
  assert.equal(h.trace.filter(row=>row[0]==='upload').length,8)
  assert(h.scene.warm(h.now+3))
})

test('a queued shell cannot link after direct City entry or against a lost GL context',()=>{
  const direct=harness(),reset=harness()
  for(const h of [direct,reset]){
    assert.equal(h.scene.warm(h.now+3),false)
    assert.deepEqual(h.trace,[['terrain',true],'street meshes'])
  }
  assert.equal(direct.scene.requestDrive(),'ready')
  assert.equal(direct.scene.warm(direct.now+3),false)
  assert.deepEqual(direct.trace,[['terrain',true],'street meshes','rides','build settled',['upload','tideMap']])
  reset.lost=true
  assert.equal(reset.scene.warm(reset.now+3),false)
  reset.lost=false
  reset.scene.restore()
  assert.equal(reset.scene.warm(reset.now+3),false)
  assert.equal(reset.scene.warm(reset.now+3),false)
  assert.deepEqual(reset.trace.filter(row=>row[0]==='link'),[['link','city']])
  assert.equal(reset.boot,1,'restore must keep the partially prepared CPU scene')
})

test('Direct handoff can take a finished City before its queued link slice',()=>{
  const h=harness()
  for(let n=0;n<12&&!h.scene.render;n++)h.scene.warm(h.now+3)
  assert.equal(h.scene.render,h.view)
  const links=()=>h.trace.filter(row=>row[0]==='link').map(row=>row[1])
  assert.deepEqual(links(),['shell'])
  assert.equal(h.scene.requestDrive(),'ready')
  for(let n=0;n<10;n++)h.scene.warm(h.now+3)
  assert.deepEqual(links(),['shell'],'direct entry must not revive the abandoned final prewarm')
})

test('cold drive leaves a responsive callback boundary between preparation slices without lobby warmup',()=>{
  const h=harness()
  assert.equal(h.scene.requestDrive(1),'pending')
  assert.deepEqual(h.trace,[['terrain',true]])
  assert.equal(h.scene.render,undefined)
  assert.equal(h.scene.requestDrive(1),'pending')
  assert.deepEqual(h.trace,[['terrain',true],'street meshes'])
  assert.equal(h.scene.render,undefined)
  assert.equal(h.scene.requestDrive(1),'ready')
  assert.equal(h.scene.render,h.view)
  assert.deepEqual(h.trace,[['terrain',true],'street meshes','rides','build settled'])
  assert.equal(h.boot,1)
  const reads=h.clockReads
  for(let i=0;i<60;i++)assert.equal(h.scene.requestDrive(1),'ready')
  assert.equal(h.clockReads,reads,'warm driving never reads the preparation clock')
})

test('abandoning a cold drive does not schedule another CPU stage or start a stale City',async()=>{
  let load
  const assets=lazyScene(()=>new Promise(resolve=>{load=resolve}))
  const h=harness({assets})
  assert.equal(h.scene.requestDrive(1),'pending')
  await Promise.resolve()
  // The drive leaves while the shared lazy module is still in flight.
  load({})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(assets.state,'ready')
  assert.equal(h.boot,0)
  assert.deepEqual(h.trace,[])
  assert.equal(h.scene.render,undefined)
  // Re-enter, execute one stage and leave again. Dropping polling is
  // enough: the renderer retains the partial build but advances no work.
  assert.equal(h.scene.requestDrive(1),'pending')
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(h.trace,[['terrain',true]])
  assert.equal(h.scene.render,undefined)
  assert.equal(h.scene.requestDrive(1),'pending')
  assert.equal(h.scene.requestDrive(1),'ready')
  assert.equal(h.boot,1,'returning to City reuses the renderer-owned work')
})

test('a sliced drive discards queued lobby compilation and holds its CPU progress across context loss',()=>{
  const h=harness()
  assert.equal(h.scene.warm(h.now+3),false)
  assert.deepEqual(h.trace,[['terrain',true],'street meshes'])
  h.lost=true
  assert.equal(h.scene.requestDrive(1),'pending')
  assert.deepEqual(h.trace,[['terrain',true],'street meshes'])
  h.lost=false
  h.scene.restore()
  assert.equal(h.scene.requestDrive(1),'ready')
  assert.deepEqual(h.trace,[['terrain',true],'street meshes','rides','build settled'])
  assert.equal(h.boot,1)
})
