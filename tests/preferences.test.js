import test from 'node:test'
import assert from 'node:assert/strict'
import {loadPreferences,rememberPreferenceDefaults,writePreferences,preferenceKey,checkpointKey} from '../src/preferences.js'
import {firstRuleset,ruleset} from '../src/physics/version.js'

function storage(entries={}){
  const data=new Map(Object.entries(entries))
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)}
}

function profile(value={}){
  const disk=storage({[preferenceKey]:JSON.stringify({thumbDefaultsRevision:1,...value})})
  const access=()=>disk
  return {disk,load:()=>loadPreferences(access),write:row=>writePreferences(access,row),
    read:()=>JSON.parse(disk.getItem(preferenceKey))}
}

test('fresh touch defaults do not replace checkpoint owners or create a save on read',()=>{
  const fresh=storage()
  assert.equal(loadPreferences(()=>fresh,{touchOnly:true,reducedMotion:true}).control,'touch')
  assert.equal(loadPreferences(()=>fresh,{touchOnly:true,reducedMotion:true}).smooth,true)
  assert.equal(loadPreferences(()=>fresh,{touchOnly:true}).stationLabel,false,'compact radio for new touch-only profiles')
  assert.equal(loadPreferences(()=>fresh).stationLabel,undefined,'desktop radio default is unchanged')
  assert.equal(fresh.getItem(preferenceKey),null)
  const continuing=storage({[checkpointKey]:'legacy run'})
  assert.equal(loadPreferences(()=>continuing,{touchOnly:true}).control,'touch')
  assert.equal(loadPreferences(()=>continuing,{touchOnly:true}).stationLabel,undefined,'do not restyle saved rides')
  assert.equal(loadPreferences(()=>storage({[preferenceKey]:'{"stationLabel":true}'}),{touchOnly:true}).stationLabel,true)
  for(const control of ['thumb','wheel','touch']){
    const hudLayouts={['online-city/'+control+'-wide']:{radioGesture:[.3,.4]}}
    const existing={thumbDefaultsRevision:1,control,hudLayouts}
    const disk=storage({[preferenceKey]:JSON.stringify(existing)})
    assert.equal(loadPreferences(()=>disk,{touchOnly:true}).control,control)
    assert.deepEqual(JSON.parse(disk.getItem(preferenceKey)),existing)
  }
  assert.equal(continuing.getItem(checkpointKey),'legacy run')
})

test('first Thumb selection has Fixed ready across a fresh settings save; explicit Anywhere stays saved',()=>{
  const disk=storage(),access=()=>disk
  const fresh=loadPreferences(access,{touchOnly:true})
  assert.equal(fresh.control,'touch')
  assert.equal(fresh.analog.fixedPad,true)
  assert.equal(fresh.analog.anywherePad,false)
  assert.equal(fresh.analog.driftPull,true)
  assert.equal(fresh.analog.pushNitro,true)
  fresh.effects=false // save a setting before selecting Thumb
  assert.equal(writePreferences(access,fresh),true)
  const selecting=loadPreferences(access,{touchOnly:true})
  selecting.control='thumb'
  assert.equal(writePreferences(access,selecting),true)
  const thumb=loadPreferences(access,{touchOnly:true})
  assert.equal(thumb.control,'thumb')
  assert.equal(thumb.analog.fixedPad,true)
  thumb.analog.fixedPad=false
  thumb.analog.anywherePad=true
  thumb.analog.padX=.36
  assert.equal(writePreferences(access,thumb),true)
  assert.deepEqual(loadPreferences(access,{touchOnly:true}).analog,thumb.analog)
})

test('old preferences retain scores, selected controls, and unrelated keys across migration',()=>{
  const old={best:43192,variant:9,control:'touch',sensitivity:147,analog:{leftHanded:true},extra:{kept:true}}
  const disk=storage({[preferenceKey]:JSON.stringify(old)})
  const loaded=loadPreferences(()=>disk,{touchOnly:true})
  const migrated=JSON.parse(disk.getItem(preferenceKey))
  assert.equal(migrated.analog.anywherePad,false)
  assert.equal(migrated.analog.fixedPad,true)
  for(const key of ['best','variant','control','sensitivity','extra'])assert.deepEqual(migrated[key],old[key])
  assert.equal(loaded.analog.leftHanded,true)
  loaded.analog.fixedPad=false
  loaded.analog.anywherePad=true
  assert.equal(writePreferences(()=>disk,loaded),true)
  assert.equal(loadPreferences(()=>disk,{touchOnly:true}).analog.anywherePad,true)
})

test('blocked storage and corrupt preferences do not crash or overwrite on load',()=>{
  const getBlocked=()=>{throw new Error('storage is disabled')}
  assert.equal(loadPreferences(getBlocked).best,0)
  assert.equal(writePreferences(getBlocked,{best:9}),false)
  const broken=storage({[preferenceKey]:'{bad JSON'})
  assert.equal(loadPreferences(()=>broken).best,0)
  assert.equal(broken.getItem(preferenceKey),'{bad JSON')
})

test('stale tabs persist different settings and audio channels without importing them into a live tab',()=>{
  const p=profile({music:true,effects:true,extra:{legacy:true}})
  const a=p.load(),b=p.load()
  for(const tab of [a,b]){
    tab.levels={engine:100,music:100}
    rememberPreferenceDefaults(tab)
  }
  a.levels.engine=64
  a.best=42.25
  assert.equal(p.write(a),true)
  b.music=false
  b.levels.music=73
  assert.equal(p.write(b),true)
  assert.equal(b.levels.engine,100)
  a.effects=false
  assert.equal(p.write(a),true)
  const got=p.read()
  assert.equal(got.best,42.25)
  assert.equal(got.music,false)
  assert.equal(got.effects,false)
  assert.deepEqual(got.levels,{engine:64,music:73})
  assert.deepEqual(got.extra,{legacy:true})
})

test('keep larger valid personal scores per stat and ruleset while preserving legacy rows',()=>{
  const sport=ruleset+'-sport-combined',pro=ruleset+'-pro-combined',legacy=firstRuleset+'-sport-w2-rain'
  const team=ruleset+'-1',uphill=ruleset+'--1-pro'
  const p=profile({best:10,driftBest:4,arcadeBest:5,records:{
    [sport]:{best:400,driftBest:75,arcadeBest:85,mergedForecasts:true},
    [legacy]:{best:382.2,arcadeBest:100,tag:'archive'}
  },tandem:{[team]:60}})
  const a=p.load(),b=p.load()
  a.best=86.4
  a.arcadeBest=43
  a.records[sport].arcadeBest=180
  a.tandem[team]=121
  assert.equal(p.write(a),true)
  b.best=30
  b.arcadeBest=8
  b.driftBest=31
  b.records[sport].arcadeBest=90
  b.records[sport].driftBest=118
  b.records[pro]={best:43,mergedForecasts:true}
  b.tandem[team]=86
  b.tandem[uphill]=122
  assert.equal(p.write(b),true)
  const got=p.read()
  assert.deepEqual([got.best,got.driftBest,got.arcadeBest],[86.4,31,43])
  assert.deepEqual(got.records,{
    [sport]:{best:400,driftBest:118,arcadeBest:180,mergedForecasts:true},
    [legacy]:{best:382.2,arcadeBest:100,tag:'archive'},
    [pro]:{best:43,mergedForecasts:true}
  })
  assert.deepEqual(got.tandem,{[team]:121,[uphill]:122})
})

test('reset a logical settings group or car without reviving or deleting unrelated changes',()=>{
  const p=profile({keyboard:{KeyW:'KeyF'},nick:'Driver',adrenaline:false,cityDownhill:false,
    nitroLooks:{0:{effect:'stars'}},extra:true})
  const a=p.load(),b=p.load()
  a.adrenaline=true
  a.nitroLooks[1]={effect:'bubbles'}
  a.nick='Other'
  assert.equal(p.write(a),true)
  delete b.keyboard
  delete b.nitroLooks
  b.cityDownhill=true
  assert.equal(p.write(b),true)
  const got=p.read()
  assert.equal(Object.hasOwn(got,'keyboard'),false)
  assert.deepEqual(got.nitroLooks,{1:{effect:'bubbles'}})
  assert.equal(got.nick,'Other')
  assert.equal(got.extra,true)
  assert.equal(got.adrenaline,false)
  assert.equal(got.cityDownhill,true)
  a.music=false
  assert.equal(p.write(a),true)
  assert.equal(Object.hasOwn(p.read(),'keyboard'),false)
  assert.deepEqual(p.read().nitroLooks,got.nitroLooks)
})

test('a later startup write does not lose a generated driver ID after quota recovery',()=>{
  const p=profile()
  const a=p.load(),id='1'.repeat(32)
  a.driverId=id
  const full={...p.disk,setItem:()=>{throw new Error('quota')}}
  assert.equal(writePreferences(()=>full,a),false)
  assert.equal(p.read().driverId,undefined)
  rememberPreferenceDefaults(a)
  a.effects=false
  assert.equal(p.write(a),true)
  assert.equal(p.read().driverId,id)
  assert.equal(p.read().effects,false)
})

test('tabs that opened before the driver ID existed preserve the first saved profile',()=>{
  const p=profile()
  const a=p.load(),b=p.load(),id='a'.repeat(32)
  a.driverId=id
  assert.equal(p.write(a),true)
  b.driverId='b'.repeat(32)
  assert.equal(p.write(b),true)
  assert.equal(b.driverId,id)
  assert.equal(p.read().driverId,id)
})

test('a stale settings tab does not revive cleared records or clobber newly malformed data',()=>{
  const p=profile({driverId:'a'.repeat(32),best:186,extra:true})
  const a=p.load()
  p.disk.removeItem(preferenceKey)
  assert.equal(p.write(a),true)
  assert.equal(p.read(),null)
  a.music=false
  assert.equal(p.write(a),true)
  assert.deepEqual(p.read(),{music:false})
  p.disk.setItem(preferenceKey,'not json')
  a.effects=false
  assert.equal(p.write(a),false)
  assert.equal(p.disk.getItem(preferenceKey),'not json')
})

test('only a new profile with no saved drive defaults to Solo',()=>{
  const fresh=storage()
  assert.equal(loadPreferences(()=>fresh).quickMode,'solo')
  assert.equal(loadPreferences(()=>fresh,{touchOnly:true}).quickMode,'solo')
  assert.equal(fresh.getItem(preferenceKey),null)
  for(const quickMode of ['lan','global','solo'])assert.equal(profile({quickMode}).load().quickMode,quickMode)
  assert.equal(profile().load().quickMode,undefined,'preserve legacy default routing')
  assert.equal(loadPreferences(()=>storage({[checkpointKey]:'old ride'})).quickMode,undefined)
})

test('two HUD editors merge independent visibility choices without rewriting layout rows',()=>{
  const layouts={'city/touch-wide':{autoDrive:[.21,.43],_sizes:{nitro:120}}}
  const p=profile({hudLayouts:layouts}),one=p.load(),two=p.load()
  one.hudVisibility={autoDrive:true}
  two.hudVisibility={driveHorn:false}
  assert.equal(p.write(one),true)
  assert.equal(p.write(two),true)
  assert.deepEqual(p.read().hudVisibility,{autoDrive:true,driveHorn:false})
  assert.deepEqual(p.read().hudLayouts,layouts)
})

test('camera cycle edits and a camera selection rebase independently across tabs',()=>{
  const p=profile({view:'close',advancedCamera:'off',cameraOrder:['chase','close']})
  const first=p.load(),second=p.load()
  first.view='chase';first.advancedCamera='road-skimmer';p.write(first)
  second.cameraOrder=['close','chase','road-skimmer'];p.write(second)
  assert.equal(p.read().view,'chase')
  assert.equal(p.read().advancedCamera,'road-skimmer')
  assert.deepEqual(p.read().cameraOrder,second.cameraOrder)
  second.view='driver';second.advancedCamera='off';p.write(second)
  assert.equal(p.read().view,'driver')
  assert.equal(p.read().advancedCamera,'off')
})
