import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeGraphics,renderPlan,selectProfile,selectFisheyeMode} from '../src/graphics.js'
import {loadPreferences,preferenceKey,rememberPreferenceDefaults,writePreferences} from '../src/preferences.js'

function profile(old){
  let raw=old===undefined?null:JSON.stringify({thumbDefaultsRevision:1,...old}),writes=0
  const access=()=>({getItem:k=>k===preferenceKey?raw:null,setItem(k,v){assert.equal(k,preferenceKey);writes++;raw=v}})
  return {load(){const s=loadPreferences(access);s.graphics=normalizeGraphics(s.graphics);rememberPreferenceDefaults(s);return s},
    save:s=>writePreferences(access,s),writes:()=>writes,raw:()=>JSON.parse(raw)}
}

test('fresh and legacy stock profiles start in the new wide lens without rewriting the save on read',()=>{
  for(const old of [undefined,{}, {graphics:{experimental:{}}}, {graphics:{experimental:{fisheye:false,fisheyeOG:false}}}]){
    const p=profile(old),s=p.load(),e=s.graphics.experimental
    assert.deepEqual([e.fisheye,e.fisheyeOG,e.fisheyeWideStrength],[true,false,.7])
    for(const device of [{ios:true},{android:true},{}]){
      for(const preset of ['eco','high','ultra','pc','saver','auto']){
        selectProfile(s,preset)
        assert.equal(renderPlan(device,s.quality,s.graphics).experimental.fisheye,true)
      }
    }
    assert.equal(p.writes(),0)
  }
})

test('old OG and wide strengths survive; a new explicit Off survives reload, stale writes and preset changes',()=>{
  for(const og of [false,true]){
    const p=profile({best:152,hudLayouts:{kept:true},graphics:{resolution:85,adaptiveQuality:false,
      experimental:{futureOptic:'untouched',fisheye:false,fisheyeOG:og,fisheyeWideStrength:.42,fisheyeStrength:-2.5,aberration:true}}})
    const s=p.load(),stale=p.load(),e=s.graphics.experimental
    assert.deepEqual([e.fisheye,e.fisheyeOG],[!og,og])
    s.graphics.experimental=selectFisheyeMode(e,'off')
    assert(p.save(s))
    stale.graphics.resolution=95;assert(p.save(stale))
    const after=p.load()
    for(const preset of ['pc','saver','high','auto'])selectProfile(after,preset)
    assert(p.save(after))
    const actual=p.load().graphics.experimental
    assert.deepEqual([actual.fisheye,actual.fisheyeOG,actual.fisheyeWideStrength,actual.fisheyeStrength,actual.aberration],[false,false,.42,-2.5,true])
    const disk=p.raw()
    assert.equal(disk.graphics.experimental.futureOptic,'untouched')
    assert.equal(disk.graphics.adaptiveQuality,false)
    assert.equal(disk.best,152);assert.deepEqual(disk.hudLayouts,{kept:true})
  }
})

test('an existing custom wide angle, including neutral, is not replaced with the default strength',()=>{
  for(const strength of [0,.9]){
    const p=profile({graphics:{experimental:{fisheye:true,fisheyeWideStrength:strength}}})
    const e=p.load().graphics.experimental
    assert.deepEqual([e.fisheye,e.fisheyeOG,e.fisheyeWideStrength],[true,false,strength])
  }
})

test('after opting out, either fisheye can be reselected exclusively across old open tabs',()=>{
  const p=profile(),wide=p.load()
  wide.graphics.experimental=selectFisheyeMode(wide.graphics.experimental,'off');assert(p.save(wide))
  const og=p.load(),another=p.load()
  og.graphics.experimental=selectFisheyeMode(og.graphics.experimental,'og');assert(p.save(og))
  another.graphics.experimental=selectFisheyeMode(another.graphics.experimental,'wide');assert(p.save(another))
  const e=p.load().graphics.experimental
  assert.deepEqual([e.fisheye,e.fisheyeOG],[true,false])
})
