import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Drift} from '../src/drift.js'
import {MountainMatch} from '../src/tandem.js'
import {passEnabled} from '../src/pass-run.js'
import {loadPreferences,preferenceKey,writePreferences} from '../src/preferences.js'
import {hudLayoutControls,hudLayoutItems,hudLayoutLayer,hudLayoutLayers,
  hasHudLayoutRow,layoutRowKey,readHudLayout,saveHudLayoutRow,fixedThumbFromLayout,fitHudCenter,overlapsHud} from '../src/hud-layout-registry.js'

const roadLayers=['highway','city','downhill','city-pass']
const contexts=[
  ['highway',{}],['city',{city:true}],['downhill',{course:true}],['city-pass',{city:true,ridge:true}]
]
test('Solo, LAN and Global use the same four road layers with special modes still separate',()=>{
  for(const [road,context] of contexts)for(const mode of ['solo','lan','global']){
    const layer=hudLayoutLayer({...context,connected:mode!=='solo',mode})
    assert.equal(layer,road,mode+' '+road)
    assert.equal(layoutRowKey(layer,'touch','wide'),road+'/touch-wide')
  }
  assert.equal(hudLayoutLayer({city:true,cityLight:true,connected:true}),'city-light')
  assert.equal(hudLayoutLayer({lesson:true,connected:true}),'academy')
  assert.deepEqual([...hudLayoutLayers].sort(),[...roadLayers,'academy','city-light'].sort())
})

test('inventory includes real action IDs, previews do not show unrelated buttons',()=>{
  const base=hudLayoutItems('highway','touch')
  for(const id of ['left','right','gas','brake','radioGesture','switchView','pause','meet','rosterToggle','rideSocial','warp'])
    assert.ok(base.includes(id),id)
  for(const id of ['cityStop','quickChat','streetDuel','passRanks','academyRetry','lightJoin','driveStats','tune'])
    assert.ok(!base.includes(id),id)
  const city=hudLayoutItems('city','touch')
  for(const id of ['cityStop','rear','recoverCity','rideSocial','quickChat','streetDuel','cityRadar'])
    assert.ok(city.includes(id),id)
  assert.ok(!city.includes('warp'))
  const pass=hudLayoutItems('city-pass','touch')
  for(const id of ['cityStop','descentChip','passRanks','passGhost','restartClimb','rideSocial','quickChat'])
    assert.ok(pass.includes(id),id)
  assert.ok(!hudLayoutItems('downhill','touch').includes('cityStop'))
  assert.ok(hudLayoutItems('academy','touch').includes('academyRetry'))
  assert.ok(hudLayoutItems('city-light','touch').includes('lightJoin'))
  assert.ok(hudLayoutItems('city-light','touch').includes('lightMinimap'))
  assert.ok(!hudLayoutItems('city-light','touch').includes('cityRadar'))
  const sources=[
    '../index.html','../src/desktop.js','../src/roster.js','../src/meet.js','../src/online.js',
    '../src/social-ride.js','../src/pass-boards.js','../src/city/map.js',
    '../src/city/light-hud.js','../src/academy-ui.js'
  ]
  const text=sources.map(n=>readFileSync(new URL(n,import.meta.url),'utf8')).join('\n')
  for(const id of hudLayoutControls)assert.ok(new RegExp("(?:id|\\.id)\\s*=\\s*[\\x22']"+id+"[\\x22']").test(text),id)
})

test('a timed online mountain match owns the roster instead of practice boards',()=>{
  const race=new Drift(107,0)
  const match=new MountainMatch(107,{length:-4,direction:1,physics:'sport',challenge:true},true,{},0,()=>{},()=>{})
  match.setup(race)
  assert.ok(race.course)
  assert.equal(race.match,match)
  assert.equal(match.practice,false)
  assert.equal(passEnabled(race),false)
  // Editing no longer forks by network. The road can offer positions for
  // both control sets without enabling the live practice timer in a race.
  const items=hudLayoutItems(hudLayoutLayer({course:true,connected:true}),'touch')
  assert.ok(items.includes('rosterToggle'))
  assert.ok(items.includes('passRanks'))
  assert.ok(items.includes('rideSocial'))
})

test('controls match the active input, including a real fixed Thumb guide and physical desktop',()=>{
  for(const [device,included,excluded] of [
    ['desktop',['relic','radioGesture','driveRewind'],['left','gas','thumbGuide','driveHorn','handbrake','tune']],
    ['touch',['left','right','gas'],['thumbGuide','relic']],
    ['thumb',['thumbGuide','nitro','handbrake'],['left','gas','brake','relic']],
    ['wheel',['gas','brake','nitro'],['thumbGuide','left','autoDrive','relic']],
    ['motion',['gas','brake','nitro'],['left','thumbGuide','relic']]
  ]){
    const row=hudLayoutItems('city',device)
    for(const id of included)assert.ok(row.includes(id),device+': '+id)
    for(const id of excluded)assert.ok(!row.includes(id),device+': '+id)
  }
})

test('previous device/orientation rows migrate lazily without sharing new edits between layers',()=>{
  const saved={touchLayouts:{
    'desktop-wide':{radioGesture:[.1,.2],tune:[.4,.4]},
    'touch-wide':{pause:[.3,.4],cityStop:[.2,.3],radioGesture:[.8,.4],unknown:[0,0]},
    'thumb-tall':{thumbGuide:[.6,.7]}
  }}
  assert.deepEqual(readHudLayout(saved,'highway','touch','wide'),{pause:[.3,.4],radioGesture:[.8,.4]})
  assert.deepEqual(readHudLayout(saved,'city','touch','wide'),{pause:[.3,.4],cityStop:[.2,.3],radioGesture:[.8,.4]})
  assert.deepEqual(readHudLayout(saved,'city','thumb','wide'),{radioGesture:[.8,.4]})
  assert.deepEqual(readHudLayout(saved,'city','thumb','tall'),{thumbGuide:[.6,.7]})
  const key=layoutRowKey('city','touch','wide')
  saveHudLayoutRow(saved,key,{cityStop:[.7,.4]})
  assert.deepEqual(readHudLayout(saved,'city','touch','wide'),{cityStop:[.7,.4]})
  assert.deepEqual(readHudLayout(saved,'online-city','touch','wide'),{cityStop:[.7,.4]})
  saveHudLayoutRow(saved,key,{})
  assert.deepEqual(readHudLayout(saved,'city','touch','wide'),{})
  assert.deepEqual(readHudLayout(saved,'online-city','touch','wide'),{})
  assert.deepEqual(saved.hudLayouts,{'shared-city/touch-wide':{}})
  assert.deepEqual(saved.touchLayouts['touch-wide'].cityStop,[.2,.3])
})

test('unsafe and unrelated row values cannot become coordinates; moving a Thumb selects Fixed only',()=>{
  const saved={hudLayouts:{'city/touch-wide':{
    cityStop:[-1,2],pause:[.1,NaN],right:Array(2),relic:[.1,.1],evil:[1,1]
  }}}
  assert.deepEqual(readHudLayout(saved,'city','touch','wide'),{cityStop:[0,1]})
  const analog={fixedPad:false,anywherePad:true,leftHanded:true}
  fixedThumbFromLayout(analog)
  assert.deepEqual(analog,{fixedPad:true,anywherePad:false,leftHanded:true})
})

test('safe area fitting treats exact abutment as valid and handles impossible oversized targets',()=>{
  const limit={left:30,right:382,top:25,bottom:854}
  assert.deepEqual(fitHudCenter(-900,999,{width:44,height:40},limit),[52,834])
  assert.deepEqual(fitHudCenter(10,625,{width:440,height:40},limit),[206,625])
  const a={left:40,right:70,top:50,bottom:80},b={left:70,right:105,top:55,bottom:75}
  assert.equal(overlapsHud(a,b),false)
  assert.equal(overlapsHud(a,b,1),true)
})

test('only explicit boolean choices hide optional controls or reveal Gas Lock; core inputs always survive',async()=>{
  const {hudItemVisible,hudLayerChoices}=await import('../src/hud-layout-registry.js')
  for(const old of [undefined,null,[],{autoDrive:[.5,.4]},{autoDrive:'true'},Object.create({autoDrive:true})])
    assert.equal(hudItemVisible(old,'autoDrive'),false)
  assert.equal(hudItemVisible({autoDrive:true},'autoDrive'),true)
  assert.equal(hudItemVisible({driveHorn:false},'driveHorn'),false)
  for(const id of ['left','right','gas','brake','thumbGuide','pause','lightJoin'])
    assert.equal(hudItemVisible({[id]:false},id),true,id)
  assert.deepEqual(hudLayerChoices('online-city'),roadLayers)
  assert.deepEqual(hudLayerChoices('city-pass'),roadLayers)
  assert.deepEqual(hudLayerChoices('academy'),['academy','highway','city','downhill','city-pass'])
})

test('shared HUD uses old Online placement first, never shuffles or merges legacy rows',()=>{
  const online={pause:[.1,.4],quickChat:[.55,.65],_sizes:{quickChat:130}}
  const solo={pause:[.2,.7],cityStop:[.5,.4],_sizes:{pause:110}}
  const unscoped={pause:[.7,.8],cityStop:[.8,.8]}
  const saved={touchLayouts:{'touch-wide':unscoped},hudLayouts:{
    'online-city/touch-wide':online,'city/touch-wide':solo,
    'city-pass/touch-wide':{pause:[.6,.6]},'city/touch-tall':{pause:[.5,.14]},
    'academy/touch-wide':{academyRetry:[.41,.2]},'city-light/touch-wide':{lightJoin:[.33,.69]}
  }}
  const backup=structuredClone(saved)
  for(const alias of ['city','online-city'])assert.deepEqual(readHudLayout(saved,alias,'touch','wide'),online)
  assert.deepEqual(readHudLayout(saved,'city-pass','touch','wide'),{pause:[.6,.6]})
  assert.deepEqual(readHudLayout(saved,'online-city','touch','tall'),{pause:[.5,.14]})
  assert.deepEqual(saved,backup,'reading never rewrites older saves')
  // An old write caller still lands in the new shared row without modifying
  // either historical row. Edits to one orientation never erase the other.
  const custom={cityStop:[.71,.42],quickChat:[.57,.60],_sizes:{quickChat:120}}
  saveHudLayoutRow(saved,'online-city/touch-wide',custom)
  assert.deepEqual(saved.hudLayouts['shared-city/touch-wide'],custom)
  for(const alias of ['city','online-city'])assert.deepEqual(readHudLayout(saved,alias,'touch','wide'),custom)
  assert.deepEqual(saved.hudLayouts['online-city/touch-wide'],online)
  assert.deepEqual(saved.hudLayouts['city/touch-wide'],solo)
  assert.deepEqual(readHudLayout(saved,'city','touch','tall'),{pause:[.5,.14]})
  saveHudLayoutRow(saved,layoutRowKey('academy','touch','wide'),{academyRetry:[.2,.8]})
  assert.deepEqual(saved.hudLayouts['academy/touch-wide'],{academyRetry:[.2,.8]})
  assert.ok(!Object.hasOwn(saved.hudLayouts,'shared-academy/touch-wide'))
  assert.deepEqual(readHudLayout(saved,'city-light','touch','wide'),{lightJoin:[.33,.69]})
})

test('an authoritative empty legacy row does not resurrect older positions',()=>{
  const saved={touchLayouts:{'touch-wide':{pause:[.9,.9]}},hudLayouts:{
    'online-highway/touch-wide':{},'highway/touch-wide':{pause:[.2,.3]}
  }}
  assert.deepEqual(readHudLayout(saved,'highway','touch','wide'),{})
  assert.equal(hasHudLayoutRow(saved,'highway','touch','wide'),true,'the editor must not inherit another orientation')
  assert.equal(hasHudLayoutRow(saved,'highway','touch','tall'),false,'a wide reset preserves normal portrait inheritance')
  delete saved.hudLayouts['online-highway/touch-wide']
  assert.deepEqual(readHudLayout(saved,'online-highway','touch','wide'),{pause:[.2,.3]})
  saved.hudLayouts['highway/touch-wide']={}
  assert.deepEqual(readHudLayout(saved,'highway','touch','wide'),{})
  delete saved.hudLayouts['highway/touch-wide']
  assert.equal(hasHudLayoutRow(saved,'highway','touch','wide'),false)
  assert.deepEqual(readHudLayout(saved,'highway','touch','wide'),{pause:[.9,.9]})
})

test('shared HUD survives storage reload, stale-tab edits and explicit reset by orientation',()=>{
  const original={
    'online-downhill/touch-wide':{passGhost:[.11,.22],_sizes:{restartClimb:120}},
    'downhill/touch-wide':{pause:[.82,.15]},'downhill/touch-tall':{restartClimb:[.2,.4]},
    'city-pass/touch-wide':{cityStop:[.15,.18]}
  }
  let raw=JSON.stringify({hudLayouts:original,thumbDefaultsRevision:1})
  const get=()=>({getItem:key=>key===preferenceKey?raw:null,setItem:(key,value)=>{assert.equal(key,preferenceKey);raw=value}})
  const wide=loadPreferences(get),tall=loadPreferences(get)
  assert.deepEqual(readHudLayout(wide,'downhill','touch','wide'),original['online-downhill/touch-wide'])
  const restart={restartClimb:[.6,.7],_sizes:{restartClimb:130}}
  saveHudLayoutRow(wide,layoutRowKey('downhill','touch','wide'),restart)
  assert.ok(writePreferences(get,wide))
  saveHudLayoutRow(tall,layoutRowKey('downhill','touch','tall'),{passGhost:[.15,.48]})
  assert.ok(writePreferences(get,tall))
  const fresh=loadPreferences(get)
  assert.deepEqual(readHudLayout(fresh,'online-downhill','touch','wide'),restart)
  assert.deepEqual(readHudLayout(fresh,'downhill','touch','tall'),{passGhost:[.15,.48]})
  saveHudLayoutRow(fresh,layoutRowKey('downhill','touch','wide'),{})
  assert.ok(writePreferences(get,fresh))
  const after=loadPreferences(get)
  assert.deepEqual(readHudLayout(after,'online-downhill','touch','wide'),{})
  assert.equal(hasHudLayoutRow(after,'downhill','touch','wide'),true)
  assert.deepEqual(readHudLayout(after,'downhill','touch','tall'),{passGhost:[.15,.48]})
  assert.deepEqual(readHudLayout(after,'city-pass','touch','wide'),original['city-pass/touch-wide'])
  for(const [key,row] of Object.entries(original))assert.deepEqual(after.hudLayouts[key],row)
})
