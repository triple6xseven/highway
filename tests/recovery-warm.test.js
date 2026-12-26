import test from 'node:test'
import assert from 'node:assert/strict'
import {createRecoveryWarm} from '../src/recovery-warm.js'
test('explicit loading stages the same sprite once, not work on a drive callback',()=>{
  let t=0,ready=false,lost=false,owned=true,calls=[]
  const map={},geometry={},sprite={material:{map},geometry},program={isReady:()=>ready,getUniforms(){calls.push('reflect')}}
  const scene={}
  const warm=createRecoveryWarm({clock:()=>t,prepare:()=>{calls.push('prepare');return sprite},
    uploadTexture(m){assert.equal(m,map);calls.push('texture')},uploadGeometry(g){assert.equal(g,geometry);calls.push('geometry');return true},
    link(s,c){assert.equal(s,sprite);assert.equal(c,scene);calls.push('link');return [program]},owns:()=>owned,lost:()=>lost})
  assert.equal(warm.step(scene,0),false);assert.equal(calls.length,0)
  for(const name of ['prepare','texture','geometry','link']){
    t+=16;assert.equal(warm.step(scene,t+5),false);assert.equal(calls.at(-1),name)
  }
  const count=calls.length;t+=16;assert.equal(warm.step(scene,t+5),false);assert.equal(calls.length,count)
  ready=true;t+=16;assert.equal(warm.step(scene,t+5),true);assert.equal(calls.at(-1),'reflect')
  t+=16;assert.equal(warm.step(scene,t+5),true);assert.equal(calls.length,5)
  warm.reset();lost=true;assert.equal(warm.step(scene,t+5),true);assert.equal(calls.length,5)
})
test('unavailable driver work and hung reflections never gate City forever',()=>{
  let t=0,n=0
  const p={isReady:()=>false,getUniforms(){throw Error('not ready')}}
  const m=createRecoveryWarm({prepare:()=>({material:{map:{}},geometry:{}}),uploadTexture(){n++},uploadGeometry:()=>true,link:()=>[p],owns:()=>true,lost:()=>false,clock:()=>t})
  for(let i=0;i<5;i++){assert.equal(m.step({},t+8),false);t+=16}
  t=800;assert.equal(m.step({},t+8),true);assert.equal(n,1)
  m.reset();t=0;assert.equal(m.step({},8),false);assert.equal(m.step({},8),false);assert.equal(n,2)
})
