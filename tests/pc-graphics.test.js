import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/frame-budget.js'
import {detectDevice,normalizeGraphics,renderPlan,renderCeiling,displayProfile,selectProfile,effectiveQuality,pcEffectBudget,normalizeExperimentalGraphics} from '../src/graphics.js'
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

const featureBudget=(active,heavy,full=false,worldShadows=full,reflection=full)=>({active,heavy,desktopFull:full,
  ambientOcclusion:full,environmentCasters:worldShadows,shadowedFog:worldShadows,extraMotionActors:full,
  dynamicCarReflection:reflection,illuminatedSmoke:full,facadeRelief:full,highwayFleetMotion:full})
test('adaptive PC separates desktop-only passes from compact PC and material detail',()=>{
  for(const device of [...devices,detectDevice({platform:'MacIntel',maxTouchPoints:5})]){
    const g=normalizeGraphics({pc:true}),plan=renderPlan(device,'auto',g),mobile=device.ios||device.android
    assert.equal(plan.pcTier,mobile?'compact':'full')
    assert.deepEqual([0,1,2,3,4].map(level=>pcEffectBudget(plan,level)),[
      featureBudget(true,true,!mobile),featureBudget(true,false),featureBudget(false,false),featureBudget(false,false),featureBudget(false,false)])
    for(const settings of [{pc:false},{pc:true,saver:true},{pc:true,effects:'low'}]){
      const inactive=renderPlan(device,'auto',normalizeGraphics(settings))
      assert.deepEqual(pcEffectBudget(inactive,0),featureBudget(false,false))
      if(!inactive.pc)assert.equal(inactive.pcTier,'off')
    }
  }
})

test('full desktop PC obeys shadow choices; lock keeps numeric settings without unlocking desktop passes on phones',()=>{
  for(const device of devices){
    for(const shadows of ['auto','near','off']){
      const g=normalizeGraphics({pc:true,adaptiveQuality:false,target:'60',resolution:70,aa:'msaa',reflections:'simple',shadows})
      const before={...g},plan=renderPlan(device,'auto',g),full=!device.ios&&!device.android
      const budget=new FrameBudget()
      budget.reset(plan.target,.8,plan.adaptiveQuality)
      for(let i=0;i<80;i++)assert.equal(budget.sample(.1,false),false)
      assert.equal(budget.level,0)
      assert.deepEqual(pcEffectBudget(plan,budget.level),featureBudget(true,true,full,full&&shadows==='auto',false))
      assert.deepEqual(g,before);assert.equal(plan.target,60);assert.equal(plan.resolution,.7)
      assert.equal(plan.shadows,shadows);assert.equal(plan.aa,'msaa');assert.equal(plan.simple,true)
    }
  }
})

test('new desktop full effects require L0; Simple reflections suppress only the optional car capture',()=>{
  const allDevices=[...devices,detectDevice({platform:'MacIntel',maxTouchPoints:5})]
  for(const device of allDevices)for(const reflections of ['auto','simple','full'])for(const adaptiveQuality of [true,false]){
    const g=normalizeGraphics({pc:true,reflections,adaptiveQuality,target:'120',resolution:85,shadows:'near'})
    const saved={...g},plan=renderPlan(device,'auto',g),desktop=!device.ios&&!device.android
    const full=desktop&&reflections!=='simple'
    assert.deepEqual(pcEffectBudget(plan,0),featureBudget(true,true,desktop,false,full))
    assert.deepEqual(pcEffectBudget(plan,1),featureBudget(true,false))
    assert.deepEqual(pcEffectBudget(plan,2),featureBudget(false,false))
    assert.deepEqual(g,saved);assert.equal(plan.target,120);assert.equal(plan.resolution,.85)
    assert.equal(plan.simple,reflections==='simple')
    for(const settings of [{pc:false},{pc:true,saver:true},{pc:true,effects:'low'}]){
      assert.deepEqual(pcEffectBudget(renderPlan(device,'auto',normalizeGraphics({...g,...settings})),0),featureBudget(false,false))
    }
  }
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

test('experimental groups persist across PC, stock and custom presets and sanitize saved values',()=>{
  const graphics=normalizeGraphics({pc:true,experimental:{heatHaze:true,saturation:67,playerShadow:true,motionBlur:false,unknown:true}})
  const saved={graphics,quality:'high',drawDistance:'near'}
  assert.equal(graphics.experimental.saturation,undefined);assert.equal(graphics.experimental.heatHaze,true)
  assert.equal(graphics.experimental.unknown,undefined)
  const before=graphics.experimental
  for(const id of ['saver','saver','pc','eco','custom','pc']){selectProfile(saved,id);assert.deepEqual(graphics.experimental,before)}
  const defaults=normalizeExperimentalGraphics({heatHaze:'false',playerShadow:0,saturation:999})
  assert.equal(defaults.heatHaze,false);assert.equal(defaults.playerShadow,false);assert.equal(defaults.saturation,undefined)
  assert.equal(normalizeExperimentalGraphics().saturation,undefined)
  assert.equal(normalizeExperimentalGraphics().filmic,undefined)
  assert.equal(normalizeExperimentalGraphics().fisheye,false)
  assert.equal(normalizeExperimentalGraphics().aberration,false)
})
test('experimental select gates are independent and cannot unlock desktop passes on compact',()=>{
  const base={pc:true,experimental:{ssao:false,volumetricSmoke:false,dynamicReflections:true,carFinish:true,sunShadows:false,motionBlur:false}}
  const pc=pcEffectBudget(renderPlan(devices[0],'ultra',normalizeGraphics(base)),0)
  assert.equal(pc.ambientOcclusion,false);assert.equal(pc.illuminatedSmoke,false)
  assert.equal(pc.environmentCasters,false);assert.equal(pc.highwayFleetMotion,false)
  assert.equal(pc.dynamicCarReflection,true);assert.equal(pc.facadeRelief,true)
  const noPaint=pcEffectBudget(renderPlan(devices[0],'ultra',normalizeGraphics({...base,experimental:{carFinish:false}})),0)
  assert.equal(noPaint.dynamicCarReflection,false);assert.equal(noPaint.ambientOcclusion,true)
  const phone=pcEffectBudget(renderPlan(devices[1],'ultra',normalizeGraphics({pc:true})),0)
  assert.equal(phone.desktopFull,false);assert.equal(phone.ambientOcclusion,false)
})

test('optics persist but retired colour overrides never return',()=>{
  let e=normalizeExperimentalGraphics({filmic:true,saturation:85})
  assert.equal(e.filmic,undefined);assert.equal(e.saturation,undefined)
  assert.equal(e.fisheye,false);assert.equal(e.aberration,false)
  e=normalizeExperimentalGraphics({...e,filmic:true,fisheye:true,aberration:true,saturation:70})
  assert.equal(e.filmic,undefined);assert.equal(e.saturation,undefined)
  assert.equal(e.fisheye,true);assert.equal(e.aberration,true)
  const saved={graphics:normalizeGraphics({experimental:e}),quality:'high',drawDistance:'auto'}
  for(const id of ['pc','pc','saver','saver','ultra','pc']){selectProfile(saved,id);assert.deepEqual(saved.graphics.experimental,e)}
})

test('signed fisheye magnitude survives profiles and malformed saves',()=>{
  for(const [input,want] of [[undefined,.5],[NaN,.5],[Infinity,.5],['16',.5],[-40,-16],[40,16],[0,0],[-3.4,-3.4]]){
    assert.equal(normalizeExperimentalGraphics({fisheyeStrength:input}).fisheyeStrength,want)
  }
  const saved={graphics:normalizeGraphics({experimental:{fisheye:true,fisheyeStrength:-12}}),quality:'auto',drawDistance:'auto'}
  for(const mode of ['pc','saver','high','auto']){selectProfile(saved,mode);assert.equal(saved.graphics.experimental.fisheyeStrength,-12)}
})

test('adaptive default high/ultra wide iOS caps initial pixel density but preserves explicit controls',()=>{
  const phone=devices[1],desktop=devices[0],stage=[3,1194,552],g=normalizeGraphics({})
  assert.equal(renderCeiling(renderPlan(phone,'ultra',g),'ultra',...stage),2)
  assert.equal(renderCeiling(renderPlan(phone,'high',g),'high',...stage),2)
  const prior=Math.min(3,Math.sqrt(4200000/(1194*552)))
  assert.equal(renderCeiling(renderPlan(desktop,'ultra',g),'ultra',...stage),prior)
  for(const custom of [{adaptiveQuality:false},{aa:'msaa'},{aa:'fxaa'},{target:'60'},{effects:'full'}])
    assert.equal(renderCeiling(renderPlan(phone,'ultra',normalizeGraphics(custom)),'ultra',...stage),prior)
  assert.equal(renderCeiling(renderPlan(phone,'ultra',g),'ultra',...stage,false),prior)
  assert.equal(g.resolution,100);assert.equal(g.aa,'auto')
})

test('wide and OG optics are mutually exclusive with both independent strengths retained',()=>{
  const e=normalizeExperimentalGraphics({fisheye:true,fisheyeOG:true,fisheyeStrength:-16,fisheyeWideStrength:2})
  assert.equal(e.fisheye,false);assert.equal(e.fisheyeOG,true)
  assert.equal(e.fisheyeStrength,-16);assert.equal(e.fisheyeWideStrength,1)
  const migrated=normalizeExperimentalGraphics({fisheye:true,fisheyeStrength:12})
  assert.equal(migrated.fisheye,true);assert.equal(migrated.fisheyeOG,false)
  assert.equal(migrated.fisheyeStrength,12);assert.equal(migrated.fisheyeWideStrength,.7)
})

test('ride VHS is explicitly opted in independently of graphics preset',()=>{
  assert.equal(normalizeExperimentalGraphics({rideVhs:'true'}).rideVhs,false)
  for(const rideVhs of [false,true]){
    const saved={graphics:normalizeGraphics({experimental:{rideVhs}}),quality:'auto',drawDistance:'auto'}
    for(const id of ['pc','saver','auto','pc']){
      selectProfile(saved,id)
      assert.equal(saved.graphics.experimental.rideVhs,rideVhs)
      assert.equal(renderPlan(devices[0],saved.quality,saved.graphics).experimental.rideVhs,rideVhs)
    }
  }
})
