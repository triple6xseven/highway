import test from 'node:test'
import assert from 'node:assert/strict'
import {getSetup,validateTuning,tuneCustom,tuneParts,tuneAdvanced,selectPreset,profiles} from '../src/physics/profiles.js'
import {listSetups,saveSetup,renameSetup,loadSetup,deleteSetup,setupError,MAX_SAVED_SETUPS,normalizedSetupBook} from '../src/garage-setups.js'
import {preferenceKey,loadPreferences,writePreferences,rememberPreferenceDefaults} from '../src/preferences.js'

const legacy={version:1,preset:'drift',custom:{balance:5,brakeBias:-1,diff:8,lock:3,finalDrive:4,stiffness:-8,damping:3}}
const hardware={engine:2,compound:'drag'}
const dials={gear1:-3,gear6:5,rackSpeed:11}
const full=tuneAdvanced(tuneParts(tuneCustom(legacy,{diff:14}),hardware),dials)
function profile(seed={}){
  const mem=new Map([[preferenceKey,JSON.stringify({thumbDefaultsRevision:1,...seed})]])
  const access=()=>({getItem:key=>mem.get(key)??null,setItem:(key,value)=>mem.set(key,value)})
  return {load:()=>loadPreferences(access),save:(p,action)=>writePreferences(access,p,action),disk:()=>JSON.parse(mem.get(preferenceKey))}
}

test('v1 round trips unchanged; v2 defaults, named modes, offsets and parts stay independent',()=>{
  assert.deepEqual(validateTuning(legacy),legacy)
  assert.deepEqual(selectPreset(legacy,'custom'),{...legacy,preset:'custom'})
  assert.equal(validateTuning({...legacy,parts:{engine:1}}),null)
  assert.equal(validateTuning({...legacy,advanced:{gear1:1}}),null)
  assert.equal(validateTuning({...legacy,version:2,parts:null}),null)
  assert.equal(validateTuning({...legacy,version:2,advanced:{turbo:93}}),null)
  assert.equal(tuneAdvanced(null,{gear1:-6}),null)
  assert.equal(tuneParts(null,{compound:'typo'}),null)
  assert.equal(getSetup(31,{version:2,preset:'street',parts:{engine:0},advanced:{gear1:0}}),profiles[31])
  for(let i=0;i<profiles.length;i++)assert.deepEqual(getSetup(i,legacy),getSetup(i,{...legacy,version:2}))
  assert.equal(full.version,2)
  assert.deepEqual(full.advanced,dials)
  assert.deepEqual(full.parts,hardware)
  const street=selectPreset(full,'street'),back=selectPreset(street,'custom')
  assert.deepEqual(back,full)
  assert.equal(getSetup(31,street).gears[0],profiles[31].gears[0]*.97)
  assert.ok(getSetup(31,street).torque>profiles[31].torque)
  assert.equal(tuneCustom(full,{diff:12}).advanced.rackSpeed,11)
  assert.equal(tuneParts(full,{engine:0}).parts.engine,undefined)
  assert.deepEqual(tuneAdvanced(full,{gear6:0}).advanced,{gear1:-3,rackSpeed:11})
})

test('garage snapshots survive reload, switches and reset; rename, replace and delete are explicit',()=>{
  const io=profile({tuning:[legacy]}),saved=io.load()
  assert.deepEqual(listSetups(saved,0),[])
  const row=saveSetup(saved,0,'  Night   Run  ',full)
  assert.ok(row);assert.equal(row.name,'Night Run')
  assert.equal(saveSetup(saved,0,'night RUN',legacy),null)
  assert.equal(setupError(saved,0,'night run'),'duplicate')
  assert.equal(saveSetup(saved,0,'X'.repeat(25),full),null)
  assert.equal(saveSetup(saved,0,'A\u202eB',full),null)
  assert.equal(loadSetup(saved,1,row.id),null)
  const roadster=saveSetup(saved,1,'Night Run',legacy)
  assert.ok(roadster)
  assert.deepEqual(saved.tuning,[legacy])
  assert.ok(io.save(saved))
  const again=io.load(),chosen=loadSetup(again,0,row.id)
  assert.deepEqual(chosen,full);assert.ok(Object.isFrozen(chosen.parts))
  again.tuning[0]=selectPreset(null,'street')
  assert.ok(io.save(again));assert.deepEqual(loadSetup(io.load(),0,row.id),full)
  assert.equal(renameSetup(again,0,row.id,'Track').id,row.id)
  assert.equal(saveSetup(again,0,'Track',legacy,row.id).id,row.id)
  assert.equal(listSetups(again,0).length,1)
  assert.deepEqual(loadSetup(again,0,row.id),legacy)
  assert.ok(deleteSetup(again,0,row.id));assert.equal(deleteSetup(again,0,row.id),false)
  assert.deepEqual(loadSetup(again,1,roadster.id),legacy)
  assert.ok(io.save(again));assert.equal(listSetups(io.load(),0).length,0)
})

test('bank bounds malformed storage and cannot use a label to address an object key',()=>{
  const saved={}
  for(let i=0;i<MAX_SAVED_SETUPS;i++)assert.ok(saveSetup(saved,31,i?'Setup '+i:'__proto__',full))
  assert.equal(saveSetup(saved,31,'One too many',full),null)
  assert.equal(setupError(saved,31,'One too many'),'limit')
  assert.equal(saveSetup(saved,33,'Wrong car',full),null)
  const json=JSON.parse(JSON.stringify(saved.garageSetups))
  json['-1']=json[31];json[31].bad={name:'broken',tuning:full}
  assert.deepEqual(Object.keys(normalizedSetupBook(json)),['31'])
  assert.equal(Object.keys(normalizedSetupBook(json)[31]).length,MAX_SAVED_SETUPS)
})

test('two tabs can save independent snapshots, rename alongside another save and tune different cars',()=>{
  const io=profile({tuning:[legacy,legacy]}),a=io.load(),b=io.load()
  const ra=saveSetup(a,0,'Wet',full),rb=saveSetup(b,0,'Dry',legacy)
  a.tuning[0]=full;b.tuning[1]=selectPreset(null,'highway')
  assert.ok(io.save(a));assert.ok(io.save(b))
  assert.deepEqual(listSetups(io.load(),0).map(v=>v.name).sort(),['Dry','Wet'])
  assert.ok(renameSetup(a,0,ra.id,'Rally'))
  assert.ok(deleteSetup(b,0,rb.id));assert.ok(io.save(b));assert.ok(io.save(a))
  assert.deepEqual(listSetups(io.load(),0).map(v=>v.name),['Rally'])
  assert.deepEqual(io.disk().tuning,[full,b.tuning[1]])
})

test('conflicting rename or full concurrent library never silently overwrites another driver edit',()=>{
  const io=profile(),initial=io.load()
  const row=saveSetup(initial,0,'Base',full);assert.ok(io.save(initial))
  const a=io.load(),b=io.load()
  renameSetup(a,0,row.id,'Drag');renameSetup(b,0,row.id,'Drift')
  assert.ok(io.save(a));assert.equal(io.save(b),false)
  assert.equal(listSetups(io.load(),0)[0].name,'Drag')
  const s=io.load();for(let i=1;i<MAX_SAVED_SETUPS-1;i++)saveSetup(s,1,'slot '+i,legacy)
  assert.ok(io.save(s))
  const one=io.load(),two=io.load()
  saveSetup(one,1,'x',legacy);saveSetup(one,1,'y',legacy)
  saveSetup(two,1,'z',full);assert.ok(io.save(one));assert.equal(io.save(two),false)
  assert.equal(listSetups(io.load(),1).length,MAX_SAVED_SETUPS)
})

test('conflicting same-car edits fail without overwriting; two tabs applying the same tune can converge',()=>{
  const io=profile({tuning:[legacy]}),a=io.load(),b=io.load(),c=io.load()
  a.tuning[0]=full;b.tuning[0]=tuneParts(legacy,{weight:1});c.tuning[0]=full
  assert.ok(io.save(a))
  assert.ok(saveSetup(b,0,'Not committed',b.tuning[0]))
  assert.equal(io.save(b),false)
  assert.deepEqual(io.disk().tuning,[full]);assert.deepEqual(listSetups(io.load(),0),[])
  assert.ok(io.save(c));assert.deepEqual(io.disk().tuning,[full])
})

test('Street defaults materialized in memory do not conflict with missing persisted car slots',()=>{
  const io=profile(),street=selectPreset(null,'street'),a=io.load(),b=io.load()
  for(const s of [a,b]){s.tuning=[street,street];rememberPreferenceDefaults(s)}
  a.tuning[0]=full;b.tuning[1]=legacy
  assert.ok(io.save(a));assert.ok(io.save(b));assert.deepEqual(io.disk().tuning,[full,legacy])
})

test('fitting a chosen snapshot must observe the disk row and the fitted car, even for zero-delta writes',()=>{
  const io=profile({tuning:[full]}),a=io.load()
  const row=saveSetup(a,0,'Dry',full);assert.ok(io.save(a))
  const b=io.load(),c=io.load(),different=tuneAdvanced(legacy,{gear2:2})
  b.tuning[0]=different;assert.ok(io.save(b))
  const action={car:0,row,apply:true}
  assert.equal(io.save(a,action),false,'local no-op is not a durable apply')
  assert.deepEqual(io.disk().tuning[0],different)
  const d=io.load(),e=io.load()
  d.tuning[0]=full;e.tuning[0]=full
  assert.ok(io.save(d,action));assert.ok(io.save(e,action),'concurrent same desired state converges')
  assert.deepEqual(io.disk().tuning[0],full)
  assert.ok(deleteSetup(c,0,row.id));assert.ok(io.save(c))
  const untouched=io.disk()
  assert.equal(io.save(e,action),false,'a removed row cannot be fitted')
  assert.deepEqual(io.disk(),untouched)
})

test('a stale no-op rename or replace cannot confirm a slot another tab replaced',()=>{
  const io=profile(),a=io.load()
  const row=saveSetup(a,0,'Dry',full);assert.ok(io.save(a))
  const b=io.load()
  assert.ok(saveSetup(b,0,row.name,legacy,row.id));assert.ok(io.save(b))
  assert.ok(renameSetup(a,0,row.id,row.name))
  assert.equal(io.save(a,{car:0,row}),false)
  assert.deepEqual(loadSetup(io.load(),0,row.id),legacy)
  assert.ok(saveSetup(a,0,'Adjacent',full))
  assert.ok(io.save(a),'an unrelated add still merges after rejection')
  assert.deepEqual(listSetups(io.load(),0).map(s=>s.name),['Dry','Adjacent'])
  assert.deepEqual(loadSetup(io.load(),0,row.id),legacy)
})
