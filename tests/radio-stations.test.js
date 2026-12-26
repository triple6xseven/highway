import test from 'node:test'
import assert from 'node:assert/strict'
import {radioStations,stationURL} from '../src/radio-stations.js'
import {radioPreset} from '../src/radio-preset.js'
import {stationArt} from '../src/station-art.js'

const previous=['chillsynth','plaza','chillhop','nightride','datawave','spacesynth','d-notive',
  'darksynth','horrorsynth','ebsm','rekt','rektify','rektory','flux-80s','flux-b-funk',
  'flux-indie-disco','flux-elektro','flux-clubsandwich','flux-berlin','flux-techno',
  'flux-beach-house','flux-electronic-chillout','flux-chillout','iron-circuit','black-signal','ghost-port']
const sunset=['sunset-relay','violet-coast','neon-horizon','lunar-drive','afterhours-bay']
const drift=['drift-pulse','apex-current','redline-signal','midnight-boost','asphalt-velocity']
test('New original stations append to the existing tuning sequence, keeping live presets stable',()=>{
  const ids=Object.keys(radioStations)
  assert.deepEqual(ids,[...previous,...sunset,...drift])
  assert.deepEqual(ids.filter(id=>!radioStations[id].localTrack),previous.slice(0,23))
  for(const [collection,ids] of [['Sunset Drive',sunset],['Drift Fuel',drift]]){
    for(const id of ids){
      const station=radioStations[id]
      assert.equal(station.collection,collection)
      assert.equal(station.localTrack,id)
      assert.equal(stationURL(id),null)
      assert.equal(station.provider,'Afterglow Originals')
      assert.equal(typeof station.label,'string')
      assert.equal(typeof station.genre,'string')
      assert.match(station.tone,/^#[a-f0-9]{6}$/i)
    }
  }
  assert.equal(new Set([...ids,'classic','afterglow'].map(stationArt)).size,ids.length+2)
})
test('Every appended offline station is a persistent user preset and overrides the Orbital default',()=>{
  for(const id of [...sunset,...drift]){
    const saved={radioPreset:'chillsynth'}
    const p=radioPreset(saved)
    p.choose(id)
    p.orbital(true)
    assert.equal(saved.station,id)
    p.orbital(false)
    assert.equal(saved.station,id)
    assert.equal(saved.radioPreset,id)
    const reload={radioPreset:saved.radioPreset}
    radioPreset(reload)
    assert.equal(reload.station,id)
  }
})
