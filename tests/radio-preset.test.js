import test from 'node:test'
import assert from 'node:assert/strict'
import {radioPreset} from '../src/radio-preset.js'
import {loadPreferences,writePreferences,preferenceKey} from '../src/preferences.js'

function storage(seed={}){
  const values=new Map([[preferenceKey,JSON.stringify(seed)]])
  const local={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
  return ()=>local
}

test('older saves and unknown presets open on Chillsynth, without changing audio gates',()=>{
  for(const id of [undefined,null,0,'unknown','__proto__','constructor']){
    const saved={station:'darksynth',radioPreset:id,muted:true,levels:{music:0},music:false}
    const p=radioPreset(saved)
    assert.equal(p.remembering(),false)
    assert.equal(saved.station,'chillsynth')
    p.orbital(true)
    assert.equal(saved.station,'ebsm')
    p.orbital(false)
    assert.deepEqual(saved,{station:'chillsynth',radioPreset:id,muted:true,levels:{music:0},music:false})
  }
})

test('temporary Orbital preset restores on exit, cannot overwrite a manual tune',()=>{
  const saved={},p=radioPreset(saved)
  p.orbital(true); p.orbital(true)
  assert.equal(saved.station,'ebsm')
  p.orbital(false); p.orbital(false)
  assert.equal(saved.station,'chillsynth')
  p.orbital(true)
  p.choose('horrorsynth')
  for(const active of [true,false,true,false]){
    p.orbital(active)
    assert.equal(saved.station,'horrorsynth')
    assert.equal(p.remembering(),false)
  }
  assert.equal(saved.radioPreset,undefined)
})

test('real preference save/reload: last explicit station or local track wins; opt-out forgets',()=>{
  const get=storage()
  let saved=loadPreferences(get),p=radioPreset(saved)
  p.choose('darksynth'); p.toggleMemory()
  assert.equal(writePreferences(get,saved),true)
  saved=loadPreferences(get); p=radioPreset(saved)
  assert.equal(p.remembering(),true)
  p.orbital(true)
  assert.equal(saved.station,'darksynth')
  saved.track='afterglow'; p.choose('')
  assert.equal(writePreferences(get,saved),true)
  saved=loadPreferences(get); p=radioPreset(saved); p.orbital(true)
  assert.equal(p.remembering(),true)
  assert.deepEqual([saved.station,saved.track],['','afterglow'])
  p.toggleMemory()
  assert.equal(p.remembering(),false)
  assert.equal(writePreferences(get,saved),true)
  saved=loadPreferences(get); p=radioPreset(saved)
  assert.equal(saved.station,'chillsynth')
  p.orbital(true); assert.equal(saved.station,'ebsm')
})

test('saving another setting while an automatic station is playing does not pin it',()=>{
  const get=storage()
  let saved=loadPreferences(get),p=radioPreset(saved)
  p.orbital(true); saved.effects=false; writePreferences(get,saved)
  saved=loadPreferences(get); p=radioPreset(saved)
  assert.deepEqual([p.remembering(),saved.station,saved.effects],[false,'chillsynth',false])
  p.orbital(true); p.toggleMemory() // explicitly pin EBSM while on this pass
  p.orbital(false); assert.equal(saved.station,'ebsm')
  writePreferences(get,saved)
  saved=loadPreferences(get); radioPreset(saved)
  assert.equal(saved.station,'ebsm')
})
