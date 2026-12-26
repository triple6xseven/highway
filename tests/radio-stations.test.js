import test from 'node:test'
import assert from 'node:assert/strict'
import {radioStations,stationURL} from '../src/radio-stations.js'
import {radioPreset} from '../src/radio-preset.js'
import {stationArt} from '../src/station-art.js'
import {loadPreferences,preferenceKey,writePreferences} from '../src/preferences.js'

const live=['chillsynth','plaza','chillhop','nightride','datawave','spacesynth','d-notive',
  'darksynth','horrorsynth','ebsm','rekt','rektify','rektory','flux-80s','flux-b-funk',
  'flux-indie-disco','flux-elektro','flux-clubsandwich','flux-berlin','flux-techno',
  'flux-beach-house','flux-electronic-chillout','flux-chillout']
const retired=['iron-circuit','black-signal','ghost-port','sunset-relay','violet-coast','neon-horizon',
  'lunar-drive','afterhours-bay','drift-pulse','apex-current','redline-signal','midnight-boost','asphalt-velocity']
test('exactly the previous 23 live station IDs remain in their original order',()=>{
  assert.deepEqual(Object.keys(radioStations),live)
  for(const id of live){
    assert.equal(radioStations[id].localTrack,undefined)
    assert.match(stationURL(id),/^https:\/\//)
    assert.ok(radioStations[id].label&&radioStations[id].genre)
    assert.match(radioStations[id].tone,/^#[a-f0-9]{6}$/i)
  }
  for(const id of [...retired,'__proto__','constructor','unknown','']){
    assert.equal(Object.hasOwn(radioStations,id),false)
    assert.equal(stationURL(id),null,'No invented provider URL for unknown or retired channel')
  }
  assert.equal(new Set([...live,'classic','afterglow'].map(stationArt)).size,25)
})
test('every retired remembered station is durably migrated without changing the user sound gates',()=>{
  for(const id of retired){
    const original={radioPreset:id,station:id,track:'afterglow',muted:true,
      levels:{music:0},stationLabel:false,backgroundMusic:true}
    let raw=JSON.stringify(original)
    const storage=()=>({getItem:key=>key===preferenceKey?raw:null,
      setItem:(key,value)=>{assert.equal(key,preferenceKey);raw=value}})
    let saved=loadPreferences(storage)
    const p=radioPreset(saved)
    assert.equal(p.remembering(),true)
    p.orbital(true)
    assert.equal(saved.station,'chillsynth')
    assert.equal(saved.radioPreset,'chillsynth')
    assert.equal(saved.track,'afterglow')
    assert.equal(saved.muted,true)
    assert.equal(saved.levels.music,0)
    assert.equal(saved.stationLabel,false)
    assert.equal(saved.backgroundMusic,true)
    const disk=JSON.parse(raw)
    assert.equal(disk.radioPreset,'chillsynth')
    assert.equal(disk.station,'chillsynth')
    p.choose(id) // A stale caller cannot restore a retired station.
    assert.equal(saved.station,'chillsynth')
    p.choose('');saved.track='classic'
    assert.equal(writePreferences(storage,saved),true)
    saved=loadPreferences(storage);radioPreset(saved)
    assert.equal(saved.radioPreset,'')
    assert.equal(saved.station,'')
    assert.equal(saved.track,'classic')
  }
})
test('retired transient stations do not enable remembered-station preference',()=>{
  for(const id of retired){
    const saved={station:id,track:'classic'}
    const p=radioPreset(saved)
    assert.equal(saved.station,'chillsynth')
    assert.equal(p.remembering(),false)
    p.orbital(true)
    assert.equal(saved.station,'ebsm')
    p.orbital(false)
    assert.equal(saved.station,'chillsynth')
    assert.equal(saved.radioPreset,undefined)
  }
})
