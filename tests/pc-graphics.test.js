import test from 'node:test'
import assert from 'node:assert/strict'
import {detectDevice,normalizeGraphics,renderPlan,renderCeiling,displayProfile,selectProfile,effectiveQuality,pcEffectBudget} from '../src/graphics.js'
const devices=[detectDevice(),detectDevice({userAgent:'Mozilla (iPhone)'}),detectDevice({userAgent:'Android',deviceMemory:4})]
test('PC is explicit, available on all devices and reversible without altering existing options',()=>{
  for(const device of devices){
    const graphics=normalizeGraphics({target:'60',aa:'fxaa',resolution:80,telemetry:true})
    const saved={quality:'high',graphics,drawDistance:'near'}
    const before={...graphics},plan=renderPlan(device,saved.quality,graphics)
    assert.equal(plan.pc,false);assert.equal(plan.pcEffects,false)
    selectProfile(saved,'pc')
    assert.equal(displayProfile(saved),'pc')
    const pc=renderPlan(device,saved.quality,graphics)
    assert.equal(effectiveQuality(saved.quality,graphics),'ultra')
    assert.equal(pc.pcEffects,true);assert.equal(pc.target,60);assert.equal(pc.aa,'fxaa')
    assert.equal(pc.resolution,.8);assert.equal(pc.adaptiveQuality,true);assert.equal(pc.phoneAuto,false)
    assert.equal(pc.cap,4200000);assert.equal(saved.drawDistance,'near')
    assert.equal(normalizeGraphics(JSON.parse(JSON.stringify(graphics))).pc,true)
    assert(Number.isFinite(renderCeiling(pc,saved.quality,3,1194,552)))
    selectProfile(saved,'pc')
    assert.deepEqual(graphics,before);assert.equal(displayProfile(saved),'custom')
    assert.deepEqual(renderPlan(device,saved.quality,graphics),plan)
  }
})
test('Saver overrides PC and restores it; normal preset leaves PC; Light effects disables enhancements',()=>{
  const graphics=normalizeGraphics({pc:true}),saved={quality:'auto',graphics,drawDistance:'auto'}
  for(const device of devices){
    selectProfile(saved,'saver')
    const saver=renderPlan(device,saved.quality,graphics)
    assert.equal(saver.pcEffects,false);assert.equal(saver.target,30)
    assert.equal(displayProfile(saved),'saver');assert.equal(graphics.pc,true)
    selectProfile(saved,'saver');assert.equal(displayProfile(saved),'pc')
    graphics.effects='low';assert.equal(renderPlan(device,saved.quality,graphics).pcEffects,false)
    graphics.effects='auto'
  }
  selectProfile(saved,'high')
  assert.equal(graphics.pc,false);assert.equal(saved.quality,'high')
  assert.equal(normalizeGraphics({pc:'true'}).pc,false)
})

test('adaptive PC separates costly passes from material detail, without enabling PC in stock profiles',()=>{
  const device=devices[1],g=normalizeGraphics({pc:true}),plan=renderPlan(device,'auto',g)
  assert.deepEqual([0,1,2,3,4].map(level=>pcEffectBudget(plan,level)),[
    {active:true,heavy:true},{active:true,heavy:false},{active:false,heavy:false},{active:false,heavy:false},{active:false,heavy:false}])
  for(const settings of [{pc:false},{pc:true,saver:true},{pc:true,effects:'low'}])
    assert.deepEqual(pcEffectBudget(renderPlan(device,'auto',normalizeGraphics(settings)),0),{active:false,heavy:false})
})

test('adaptive iOS PC limits initial 3D surface without mutating saved resolution or desktop/stock/locked plans',()=>{
  const stage=[3,1194,552],phone=devices[1],desktop=devices[0]
  const g=normalizeGraphics({pc:true,resolution:70,target:'60',aa:'msaa'})
  const saved={...g},pc=renderPlan(phone,'ultra',g)
  assert.equal(pc.pcPhone,true)
  const ratio=renderCeiling(pc,'ultra',...stage)
  assert.equal(ratio,2*.7)
  const prior=Math.min(3,Math.sqrt(4200000/(1194*552)))*.7
  assert(ratio*ratio<prior*prior*.64)
  assert.deepEqual(g,saved)
  assert.equal(renderCeiling(renderPlan(desktop,'ultra',g),'ultra',...stage),prior)
  assert.equal(renderCeiling(renderPlan(phone,'ultra',{...g,adaptiveQuality:false}),'ultra',...stage),prior)
  assert.equal(renderCeiling(renderPlan(phone,'ultra',{...g,pc:false}),'ultra',...stage),prior)
})
