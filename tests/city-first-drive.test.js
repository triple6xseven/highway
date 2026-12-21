import test from 'node:test'
import assert from 'node:assert/strict'
import {firstDriveStep,installFirstDriveCoach} from '../src/city/first-drive.js'
import {loadPreferences,writePreferences,preferenceKey,checkpointKey} from '../src/preferences.js'

const thumb={active:true,control:'thumb'}
const city={city:true,lastStop:'glass',player:{v:0}}
const prefs={mobileCityCoach:'pending'}

test('fresh arrow steering never prompts for Thumb; older pending coaches are preserved',()=>{
  const data=new Map(),storage=()=>({getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)})
  const first=loadPreferences(storage,{touchOnly:true})
  assert.equal(first.control,'touch')
  assert.equal(first.mobileCityCoach,undefined)
  assert.equal(data.size,0)
  first.control='thumb'
  first.mobileCityCoach='pending'
  assert.equal(writePreferences(storage,first),true)
  assert.equal(loadPreferences(storage,{touchOnly:true}).mobileCityCoach,'pending')
  data.set(preferenceKey,JSON.stringify({control:'thumb'}))
  assert.equal(loadPreferences(storage,{touchOnly:true}).mobileCityCoach,undefined)
  data.clear()
  assert.equal(loadPreferences(storage,{touchOnly:false}).mobileCityCoach,undefined)
  data.set(checkpointKey,'original ride')
  assert.equal(loadPreferences(storage,{touchOnly:true}).mobileCityCoach,undefined)
})

test('coaching waits at the first public Glassline start until meaningful movement',()=>{
  assert.equal(firstDriveStep(prefs,city,thumb),'show')
  assert.equal(firstDriveStep(prefs,{...city,player:{v:1}},thumb),'show')
  assert.equal(firstDriveStep(prefs,{...city,player:{v:2.2}},thumb),'finish')
  assert.equal(firstDriveStep(prefs,city,{...thumb,active:false}),'hide')
  assert.equal(firstDriveStep(prefs,city,{...thumb,control:'touch'}),'hide')
  assert.equal(firstDriveStep(prefs,{...city,lastStop:'relay-yard'},thumb),'hide')
  assert.equal(firstDriveStep(prefs,{...city,city:false},thumb),'hide')
  assert.equal(firstDriveStep(prefs,{...city,player:{v:0,prototype:1}},thumb),'hide')
})

test('the one optional Arrows action uses the settings callback and does not repeat',()=>{
  const buttons={'[data-arrows]':{},'[data-skip]':{}}
  const classes=new Map()
  const panel={hidden:true,querySelector:id=>buttons[id],parentElement:{classList:{toggle:(k,v)=>classes.set(k,v)}}}
  const saved={...prefs}
  let switched=0,savedCount=0
  const update=installFirstDriveCoach(panel,saved,()=>savedCount++,()=>{switched++;savedCount++})
  update(city,thumb)
  assert.equal(panel.hidden,false)
  assert.equal(classes.get('firstCityCoach'),true)
  buttons['[data-arrows]'].onclick()
  update(city,thumb)
  buttons['[data-arrows]'].onclick()
  assert.deepEqual([panel.hidden,saved.mobileCityCoach,switched,savedCount],[true,'done',1,1])
})
