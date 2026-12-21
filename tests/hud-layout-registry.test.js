import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Drift} from '../src/drift.js'
import {MountainMatch} from '../src/tandem.js'
import {passEnabled} from '../src/pass-run.js'
import {hudLayoutControls,hudLayoutItems,hudLayoutLayer,hudLayoutLayers,
  layoutRowKey,readHudLayout,saveHudLayoutRow,fixedThumbFromLayout,fitHudCenter,overlapsHud} from '../src/hud-layout-registry.js'

test('live mode categorizes city approach/pass, network, Academy and Last Light separately',()=>{
  assert.equal(hudLayoutLayer(),'highway')
  assert.equal(hudLayoutLayer({city:true}), 'city')
  assert.equal(hudLayoutLayer({city:true,ridge:true}), 'city-pass')
  assert.equal(hudLayoutLayer({city:true,ridge:true,connected:true}), 'online-city-pass')
  assert.equal(hudLayoutLayer({course:true,connected:true}), 'online-downhill')
  assert.equal(hudLayoutLayer({city:true,cityLight:true}), 'city-light')
  assert.equal(hudLayoutLayer({lesson:true}), 'academy')
  assert.equal(new Set(hudLayoutLayers).size,hudLayoutLayers.length)
})

test('inventory includes real action IDs, previews do not show unrelated buttons',()=>{
  const base=hudLayoutItems('highway','touch')
  for(const id of ['left','right','gas','brake','radioGesture','switchView','pause','meet','rosterToggle'])
    assert.ok(base.includes(id),id)
  for(const id of ['cityStop','rideSocial','quickChat','streetDuel','passRanks','academyRetry','lightJoin','driveStats','tune'])
    assert.ok(!base.includes(id),id)
  const city=hudLayoutItems('online-city','touch')
  for(const id of ['cityStop','rear','recoverCity','rideSocial','quickChat','streetDuel','cityRadar'])
    assert.ok(city.includes(id),id)
  assert.ok(!city.includes('warp'))
  const pass=hudLayoutItems('city-pass','touch')
  for(const id of ['cityStop','descentChip','passRanks','passGhost','restartClimb'])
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
  assert.ok(hudLayoutItems('online-downhill','touch').includes('rosterToggle'))
  assert.ok(!hudLayoutItems('downhill','touch').includes('rosterToggle'))
  const css=readFileSync(new URL('../src/analog.css',import.meta.url),'utf8')
  assert.match(css,/#hud\.editing\[data-layout-layer=online-downhill\] #driveStats\[data-layout-preview\]/)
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
  assert.deepEqual(readHudLayout(saved,'online-city','touch','wide'),{pause:[.3,.4],cityStop:[.2,.3],radioGesture:[.8,.4]})
  saveHudLayoutRow(saved,key,{})
  assert.deepEqual(readHudLayout(saved,'city','touch','wide'),{})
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
  assert.deepEqual(hudLayerChoices('online-city'),['online-highway','online-city','online-downhill','online-city-pass'])
  assert.deepEqual(hudLayerChoices('academy'),['academy','highway','city','downhill','city-pass'])
})
