import test from 'node:test'
import assert from 'node:assert/strict'
import {loadPreferences,preferenceKey,rememberPreferenceDefaults,writePreferences} from '../src/preferences.js'
import {normalizeGraphics,renderPlan,selectProfile,selectFisheyeMode} from '../src/graphics.js'

function profile(graphics={}){
  let raw=JSON.stringify({thumbDefaultsRevision:1,quality:'high',drawDistance:'auto',graphics})
  const storage={getItem:k=>k===preferenceKey?raw:null,setItem(k,v){assert.equal(k,preferenceKey);raw=v}}
  const access=()=>storage
  return {load(){const s=loadPreferences(access);s.graphics=normalizeGraphics(s.graphics);rememberPreferenceDefaults(s);return s},
    write:s=>writePreferences(access,s),disk:()=>JSON.parse(raw),
    // Represents another release introducing a key unknown to this client.
    replace:s=>{raw=JSON.stringify(s)}}
}
const iphone={ios:true,android:false,tier:'standard'}

test('stale tab changing camera optics does not reactivate auto quality or reset native resolution',()=>{
  for(const first of ['graphics','optics']){
    const p=profile(),graphics=p.load(),optics=p.load()
    graphics.graphics.resolution=90
    graphics.graphics.adaptiveQuality=false
    graphics.graphics.target='60'
    optics.graphics.experimental={...selectFisheyeMode(optics.graphics.experimental,'off'),fisheyeStrength:.35,aberration:true}
    for(const s of first==='graphics'?[graphics,optics]:[optics,graphics])assert.equal(p.write(s),true)
    const info=p.load(),g=info.graphics,plan=renderPlan(iphone,info.quality,g)
    assert.equal(g.resolution,90)
    assert.equal(g.adaptiveQuality,false)
    assert.equal(plan.target,60)
    assert.equal(plan.resolution,.9)
    assert.equal(g.experimental.fisheye,false)
    assert.equal(g.experimental.fisheyeStrength,.35)
    assert.equal(g.experimental.aberration,true)
    // Saving must not adopt a newer tab's state into the running ride.
    assert.equal(optics.graphics.adaptiveQuality,true)
  }
})

test('PC, experimental material switches and telemetry persist independently from stale tabs',()=>{
  const p=profile(),one=p.load(),two=p.load(),three=p.load()
  selectProfile(one,'pc')
  assert.equal(p.write(one),true)
  two.graphics.experimental={...two.graphics.experimental,ssao:false,volumetricSmoke:false}
  assert.equal(p.write(two),true)
  three.graphics.telemetry=true
  assert.equal(p.write(three),true)
  const g=p.load().graphics
  assert.equal(g.pc,true)
  assert.equal(g.experimental.ssao,false)
  assert.equal(g.experimental.volumetricSmoke,false)
  assert.equal(g.telemetry,true)
})

test('changing one effect retains unknown and separately written experimental switches',()=>{
  const p=profile(),a=p.load(),b=p.load()
  const disk=p.disk();disk.graphics.experimental={futureEffect:'precision'};p.replace(disk)
  a.graphics.experimental={...a.graphics.experimental,heatHaze:true}
  assert.equal(p.write(a),true)
  b.graphics.experimental={...b.graphics.experimental,bloom:false}
  assert.equal(p.write(b),true)
  assert.equal(p.disk().graphics.experimental.futureEffect,'precision')
  assert.equal(p.load().graphics.experimental.heatHaze,true)
  assert.equal(p.load().graphics.experimental.bloom,false)
})

test('selected graphics preset still restores one coherent custom snapshot on a normal tab',()=>{
  const p=profile(),a=p.load()
  a.graphics.resolution=85;a.graphics.aa='fxaa';a.drawDistance='far'
  assert.equal(p.write(a),true)
  selectProfile(a,'eco');assert.equal(p.write(a),true)
  let s=p.load();assert.equal(s.quality,'eco');assert.equal(s.graphics.resolution,100);assert.equal(s.drawDistance,'auto')
  selectProfile(s,'custom');assert.equal(p.write(s),true)
  s=p.load();assert.equal(s.quality,'high');assert.equal(s.graphics.resolution,85);assert.equal(s.graphics.aa,'fxaa');assert.equal(s.drawDistance,'far')
})

test('preset selection changes base surface while retaining later independent options',()=>{
  const p=profile(),a=p.load(),b=p.load()
  a.graphics.resolution=80;a.graphics.target='30';a.graphics.experimental.fog=false
  assert.equal(p.write(a),true)
  selectProfile(b,'eco');assert.equal(p.write(b),true)
  const s=p.load()
  assert.equal(s.quality,'eco');assert.equal(s.graphics.resolution,100);assert.equal(s.graphics.target,'auto')
  assert.equal(s.graphics.experimental.fog,false)
})

test('Saver overlays a PC choice made in another tab without losing it',()=>{
  const p=profile(),a=p.load(),b=p.load()
  selectProfile(a,'pc');assert.equal(p.write(a),true)
  selectProfile(b,'saver');assert.equal(p.write(b),true)
  let s=p.load();assert.equal(s.graphics.saver,true);assert.equal(s.graphics.pc,true)
  selectProfile(s,'saver');assert.equal(p.write(s),true)
  s=p.load();assert.equal(s.graphics.saver,false);assert.equal(s.graphics.pc,true)
})
