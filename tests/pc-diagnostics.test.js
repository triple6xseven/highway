import test from 'node:test'
import assert from 'node:assert/strict'
import {RideTrace} from '../src/ride-trace.js'
test('PC diagnostics records selected vs active and actual resolution without changing v8 rows',()=>{
  const trace=new RideTrace(0,()=>({transport:{sent:0,skipped:0},extra:{area:()=>0,slide:()=>false}}),{}, {bins:new Uint32Array(2)}, {}, false)
  const base={graphicsPreset:'ultra',resolution:[1194,552],samples:2,loadLevel:0}
  trace.recordGraphics(0,base)
  assert.equal(trace.graphicsDetail(),undefined)
  trace.recordGraphics(100,{...base,graphicsPreset:'pc',pcEffects:true,pcHeavyEffects:true})
  trace.recordGraphics(200,{...base,graphicsPreset:'pc',pcEffects:true,pcHeavyEffects:true,pcFullEffects:true,pcAmbientOcclusion:true,pcReflectionReady:true,pcIlluminatedSmoke:true,pcFacadeDetail:true,pcFleetMotion:true,pcSunShadowStrength:.34})
  trace.recordGraphics(300,{...base,graphicsPreset:'pc',pcEffects:true,loadLevel:1,resolution:[1000,460]})
  trace.recordGraphics(400,{...base,graphicsPreset:'pc',loadLevel:2,resolution:[900,414]})
  trace.recordGraphics(500,base)
  assert.deepEqual(trace.graphicsDetail().transitions,[
    [0,'ultra',false,false,0,1194,552,2,false,false,false,false,false,false,0],
    [100,'pc',true,true,0,1194,552,2,false,false,false,false,false,false,0],
    [200,'pc',true,true,0,1194,552,2,true,true,true,true,true,true,.3],
    [300,'pc',true,false,1,1000,460,2,false,false,false,false,false,false,0],
    [400,'pc',false,false,2,900,414,2,false,false,false,false,false,false,0],
    [500,'ultra',false,false,0,1194,552,2,false,false,false,false,false,false,0]])
  for(let i=0;i<30;i++)trace.recordGraphics(600+i,{...base,graphicsPreset:'pc',loadLevel:i})
  assert.equal(trace.graphicsDetail().transitions.length,12)
  assert.equal(trace.graphicsDetail().transitions[0][0],0)
  assert.equal(trace.rows.length,0);assert.equal(trace.bytes,0)
})
