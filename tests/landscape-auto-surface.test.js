import test from 'node:test'
import assert from 'node:assert/strict'
import {detectDevice,normalizeGraphics,renderPlan,renderCeiling} from '../src/graphics.js'
const phone=detectDevice({userAgent:'Mozilla (iPhone)'})
const surface=(quality,config,w,h,{device=phone,dpr=3,single=true}={})=>{
  const plan=renderPlan(device,quality,normalizeGraphics(config))
  const ratio=renderCeiling(plan,quality,dpr,w,h,single)
  return [Math.round(w*ratio),Math.round(h*ratio)]
}
// Dimensions passed to the renderer/lens. CSS layout and camera stay in CSS pixels.
test('stock Auto bounds both 3D passes on dense wide phones; switching to portrait restores its native ceiling',()=>{
  assert.deepEqual(surface('auto',{},896,414),[1568,725])
  assert.deepEqual(surface('auto',{},844,390),[1477,683])
  assert.deepEqual(surface('auto',{},414,896),[869,1882])
  assert.deepEqual(surface('auto',{},896,414,{device:detectDevice()}),[1882,869])
  assert.deepEqual(surface('auto',{},896,414,{single:false}),[1882,869])
  assert.deepEqual(surface('auto',{},1024,768),[1862,1396])
  assert.deepEqual(surface('auto',{},896,414,{dpr:1.5}),[1344,621])
})
test('manual quality, graphics overrides, cheaper Android presets and battery saver retain their ceilings',()=>{
  for(const custom of [{target:'60'},{adaptiveQuality:false},{aa:'msaa'},{effects:'full'},{shadows:'off'},{reflections:'simple'}])
    assert.deepEqual(surface('auto',custom,896,414),[1882,869])
  assert.deepEqual(surface('auto',{resolution:80},896,414),[1505,696])
  assert.deepEqual(surface('high',{},896,414),[1792,828])
  assert.deepEqual(surface('ultra',{},896,414),[1792,828])
  assert.deepEqual(surface('high',{adaptiveQuality:false},896,414),[2079,960])
  assert.deepEqual(surface('ultra',{adaptiveQuality:false},896,414),[2688,1242])
  assert.deepEqual(surface('auto',{saver:true},896,414),[896,414])
  const compact=detectDevice({userAgent:'Android',deviceMemory:4})
  assert.deepEqual(surface('auto',{},896,414,{device:compact}),[1057,489])
})
