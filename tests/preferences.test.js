import test from 'node:test'
import assert from 'node:assert/strict'
import {loadPreferences,writePreferences,preferenceKey,checkpointKey} from '../src/preferences.js'

function storage(entries={}){
  const data=new Map(Object.entries(entries))
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}
}

test('fresh touch defaults do not replace checkpoint owners or create a save on read',()=>{
  const fresh=storage()
  assert.equal(loadPreferences(()=>fresh,{touchOnly:true,reducedMotion:true}).control,'thumb')
  assert.equal(loadPreferences(()=>fresh,{touchOnly:true,reducedMotion:true}).smooth,true)
  assert.equal(fresh.getItem(preferenceKey),null)
  const continuing=storage({[checkpointKey]:'legacy run'})
  assert.equal(loadPreferences(()=>continuing,{touchOnly:true}).control,'touch')
  assert.equal(continuing.getItem(checkpointKey),'legacy run')
})

test('old preferences retain scores, selected controls, and unrelated keys across migration',()=>{
  const old={best:43192,variant:9,control:'touch',sensitivity:147,analog:{leftHanded:true},extra:{kept:true}}
  const disk=storage({[preferenceKey]:JSON.stringify(old)})
  const loaded=loadPreferences(()=>disk,{touchOnly:true})
  const migrated=JSON.parse(disk.getItem(preferenceKey))
  assert.equal(migrated.analog.anywherePad,true)
  for(const key of ['best','variant','control','sensitivity','extra'])assert.deepEqual(migrated[key],old[key])
  assert.equal(loaded.analog.leftHanded,true)
  loaded.analog.anywherePad=false
  assert.equal(writePreferences(()=>disk,loaded),true)
  assert.equal(loadPreferences(()=>disk,{touchOnly:true}).analog.anywherePad,false)
})

test('blocked storage and corrupt preferences do not crash or overwrite on load',()=>{
  const getBlocked=()=>{throw new Error('storage is disabled')}
  assert.equal(loadPreferences(getBlocked).best,0)
  assert.equal(writePreferences(getBlocked,{best:9}),false)
  const broken=storage({[preferenceKey]:'{bad JSON'})
  assert.equal(loadPreferences(()=>broken).best,0)
  assert.equal(broken.getItem(preferenceKey),'{bad JSON')
})
