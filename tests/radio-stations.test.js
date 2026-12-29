import test from 'node:test'
import assert from 'node:assert/strict'
import {radioStations,stationURL} from '../src/radio-stations.js'
import {curatedPlaylists} from '../src/curated-radio.js'
import {originalPlaylists} from '../src/original-radio.js'
import {radioPreset} from '../src/radio-preset.js'
import {stationArt} from '../src/station-art.js'
import {loadPreferences,preferenceKey,writePreferences} from '../src/preferences.js'

const live=['chillsynth','plaza','chillhop','nightride','datawave','spacesynth','d-notive',
  'darksynth','horrorsynth','ebsm','rekt','rektify','rektory','flux-80s','flux-b-funk',
  'flux-indie-disco','flux-elektro','flux-clubsandwich','flux-berlin','flux-techno',
  'flux-beach-house','flux-electronic-chillout','flux-chillout']
const retired=['iron-circuit','black-signal','ghost-port','sunset-relay','violet-coast','neon-horizon',
  'lunar-drive','afterhours-bay','drift-pulse','apex-current','redline-signal','midnight-boost','asphalt-velocity']
test('the 23 live stations are unchanged; three distinct CC0 playlists and two bundled original stations follow them',()=>{
  const playlists=['sunset-session','midnight-city','club-drift']
  const originals=['future-synth','drift-phonk']
  assert.deepEqual(Object.keys(radioStations),[...live,...playlists,...originals])
  assert.deepEqual(Object.keys(curatedPlaylists),playlists)
  const urls=new Set()
  for(const [i,id] of playlists.entries()){
    const playlist=radioStations[id]
    assert.equal(playlist,curatedPlaylists[id])
    assert.equal(stationURL(id),null,'Never invent a live endpoint for a finite playlist')
    assert.equal(playlist.tracks.length,[4,4,3][i])
    for(const track of playlist.tracks){
      assert.ok(track.title&&track.artist)
      assert.equal(track.license,'CC0-1.0')
      assert.equal(new URL(track.source).hostname,'freemusicarchive.org')
      assert.equal(new URL(track.url).hostname,'files.freemusicarchive.org')
      assert.match(track.url,/^https:\/\/.+\.mp3$/)
      assert.ok(!urls.has(track.url),'The three playlists use disjoint tracks')
      urls.add(track.url)
    }
    const saved={radioPreset:id},p=radioPreset(saved)
    p.orbital(true)
    assert.equal(saved.station,id)
    assert.equal(p.remembering(),true)
  }
  assert.equal(urls.size,11)
  assert.deepEqual(Object.keys(originalPlaylists),originals)
  for(const id of originals){
    const playlist=radioStations[id]
    assert.equal(playlist,originalPlaylists[id])
    assert.equal(playlist.local,true)
    assert.equal(playlist.provider,undefined)
    assert.equal(stationURL(id),null)
    assert.equal(playlist.tracks.length,2)
    for(const track of playlist.tracks){
      assert.ok(track.title&&track.artist)
      assert.match(track.url,/^\.\/radio-original\/[a-z-]+\.mp3$/)
      assert.ok(!urls.has(track.url))
      urls.add(track.url)
    }
    const saved={radioPreset:id,muted:true,levels:{music:0},stationLabel:false}
    const p=radioPreset(saved)
    p.orbital(true)
    assert.equal(saved.station,id)
    assert.equal(saved.muted,true)
    assert.equal(saved.levels.music,0)
    assert.equal(saved.stationLabel,false)
  }
  assert.equal(urls.size,15)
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
  assert.equal(new Set([...live,...playlists,...originals,'classic','afterglow'].map(stationArt)).size,30)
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
