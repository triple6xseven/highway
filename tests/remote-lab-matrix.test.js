import test from 'node:test'
import assert from 'node:assert/strict'
import {labComparison,comparisonSummary} from '../src/remote-lab-matrix.js'
const cfg={mode:'city',route:4,station:1500}
const receipt=mode=>({status:'complete',data:{scenario:{...cfg,mode},build:'abc',isolated:true,warmup:true,meters:220.04,hits:0,ticks:1944,fps:25,p95Ms:50,interruptions:0,adaptationChanged:false,start:{viewport:[667,308],resolution:[440,203],quality:'eco',orientation:'landscape'}}})
test('comparison executes a bounded two-mode sequence, only after each matching receipt',()=>{
  const sent=[],done=[],pair=labComparison((action,scenario)=>{sent.push({action,scenario});return true},r=>done.push(r))
  assert(pair.start(cfg));assert(!pair.start(cfg));assert.equal(sent.length,1)
  assert(pair.receive(receipt('city')));assert.equal(sent.length,2);assert.equal(sent[1].scenario.mode,'standalone')
  assert(pair.receive(receipt('standalone')));assert.equal(sent.length,2);assert.equal(done.length,1);assert.equal(pair.active,false)
  assert.equal(comparisonSummary(done[0]).matched,true)
  done[0].results[1].start.resolution=[441,203];assert.equal(comparisonSummary(done[0]).matched,false)
  done[0].results[1].start.resolution=[440,203];done[0].results[1].adaptationChanged=true;assert.equal(comparisonSummary(done[0]).matched,false)
})
test('disconnect, incomplete or invalid receipt does not start the next command',()=>{
  for(const reason of ['aborted','rejected','disconnect','invalid']){
    const sent=[],done=[],pair=labComparison((a,s)=>{sent.push(s);return true},r=>done.push(r))
    pair.start(cfg)
    if(reason==='disconnect')pair.cancel('disconnected')
    else pair.receive(reason==='invalid'?receipt('standalone'):{status:reason})
    assert.equal(sent.length,1);assert.equal(pair.active,false);assert.equal(done.length,1);assert.equal(comparisonSummary(done[0]).matched,false)
  }
})

test('normal ride and device lab share the exact Saver, wide Auto and manual pacing guard',async()=>{
  const {ridePacingGuard}=await import('../src/graphics.js')
  for(const limit of [0,30,60,120])for(const phoneCadence of [false,true])for(const widePass of [false,true])for(const compactAuto of [false,true])for(const phoneSaver of [false,true]){
    const old=limit===30&&(phoneCadence&&(widePass?'wide':compactAuto?'saver':true)||phoneSaver&&'saver')
    assert.equal(ridePacingGuard(limit,phoneCadence,widePass,compactAuto,phoneSaver),old)
  }
})
