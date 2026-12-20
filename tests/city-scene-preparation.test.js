import test from 'node:test'
import assert from 'node:assert/strict'
import {cityScenePreparation} from '../src/city-scene-preparation.js'
import {lazyScene} from '../src/lazy-scene.js'
import {createRidePreparation} from '../src/ride-preparation.js'

function harness(overrides={}){
  const trace=[],live=new Set(),pending=[]
  const h={now:1,lost:false,reflect:false,boot:0,warming:0,restore:0,closed:0}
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
    clock:()=>h.now,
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
  assert.deepEqual(h.trace,[['terrain',true],['link','shell'],'street meshes'])
  h.lost=true
  h.scene.suspend()
  h.late('interrupted shell')
  assert.equal(h.scene.requestDrive(),'pending')
  assert.equal(h.scene.warm(h.now+99),false)
  assert.deepEqual(h.trace,[['terrain',true],['link','shell'],'street meshes'])
  h.lost=false
  h.live.clear()
  h.scene.restore()
  h.reflect=true
  assert.equal(h.scene.warm(h.now+10),false)
  assert.equal(h.boot,1,'Partial terrain must not be baked twice')
  assert.equal(h.scene.render,h.view)
  assert(!h.trace.some(([tag,scene])=>tag==='poll'&&scene==='shell'),'Do not poll a stale shell program')
  assert(h.trace.some(row=>Array.isArray(row)&&row[0]==='upload'&&row[1]==='tideMap'))
  h.lost=true
  h.scene.suspend()
  h.lost=false
  h.live.clear()
  h.scene.restore()
  assert.equal(h.restore,1)
  assert.equal(h.scene.warm(h.now+10),false)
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
  for(let i=0;i<8;i++)assert.equal(slow.scene.warm(slow.now+10),false)
  const polls=slow.trace.filter(row=>row[0]==='poll').length
  assert(polls>0)
  slow.now+=1501
  assert.equal(slow.scene.warm(slow.now+10),true)
  assert.equal(slow.trace.filter(row=>row[0]==='poll').length,polls)
})
