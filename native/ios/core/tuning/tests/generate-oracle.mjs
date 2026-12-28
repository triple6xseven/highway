// Use the real pinned web configuration functions, not a second JS port.
// No server, save data or player session is accessed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {profiles,getSetup,validateTuning,tuningRanges,tuningPresets,selectPreset,tuneCustom,tuneParts,tuneAdvanced,ZXC_RAW_PRESET} from '../../../../../src/physics/profiles.js'
import {upgradeSlots,advancedControls} from '../../../../../src/physics/upgrade-parts.js'
import {ruleset} from '../../../../../src/physics/version.js'

const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const here=new URL('./',import.meta.url)
const generated=new URL('../TuningStockData.generated.swift',here)
const lockPath=new URL('oracle-lock.json',here)
const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const files=['src/physics/profiles.js','src/physics/upgrade-parts.js','src/collection.js','src/physics/version.js']
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const sourceHashes=Object.fromEntries(files.map(path=>[path,sha(readFileSync(root+path))]))
const stock=profiles.map((_,id)=>getSetup(id,null))
assert.equal(stock.length,33)
const garageRace=getSetup(32,{version:2,preset:'street',parts:{engine:3}})
const raw=getSetup(31,{version:2,preset:ZXC_RAW_PRESET})
assert.equal(raw.name,'ZXC mobile');assert.equal(garageRace.name,'RAMANCHIK')
const data={profiles:stock,rawZxc:raw,taxiRaceStage3:garageRace}
const setupFields=new Set([
  'name','description','style','drift','drive','mass','wheelbase','frontWeight','cgHeight','track','inertia',
  'driveFront','torque','idle','redline','curve','gears','finalDrive','radius','efficiency','engineBrake',
  'turbo','shiftTime','diff','grip','balance','brakeBias','lock','steeringRate','stiffness','damping',
  'drag','hp','launchBite','driftPack','rearDriveGrip','rackTrail','splitDrift','compoundLong','compoundFront',
  'compoundRear','brakeGain','proFrontFalloff','frontTireRate','rearTireRate'
])
function assertSetup(setup){
  assert(Object.keys(setup).every(k=>setupFields.has(k)),'Native typed setup missing source field')
  assert(setup.gears.length===6&&setup.gears.every(n=>Number.isFinite(n)&&n>0))
  assert(setup.curve.length>=2&&setup.curve.every(([a,b],i)=>Number.isFinite(a)&&Number.isFinite(b)&&a>0&&b>=0&&(!i||a>setup.curve[i-1][0])))
  assert(Object.values(setup).every(v=>typeof v!=='number'||Number.isFinite(v)))
}
Object.values(data).flat().forEach(assertSetup)
// One raw multiline Swift string; JSON values remain exact JS literals.
// Each profile is one line, avoiding an unnecessarily complex Swift array
// literal type-checker expression and a second editable profile registry.
const dataJson=JSON.stringify(data)
assert(!dataJson.includes('"""#')&&!dataJson.includes('\\#('))
const swift='// Generated from pinned getSetup(); do not edit.\nenum TuningStockData {\n'+
  '    static let sourceRevision = "'+sourceRevision+'"\n'+
  '    static let ruleset = "'+ruleset+'"\n'+
  '    static let json = #"""\n'+
  '    {"profiles":[\n'+data.profiles.map(p=>'    '+JSON.stringify(p)).join(',\n')+'\n    ],\n'+
  '    "rawZxc":'+JSON.stringify(data.rawZxc)+',\n'+
  '    "taxiRaceStage3":'+JSON.stringify(data.taxiRaceStage3)+'}\n'+
  '    """#\n}\n'
const lock=JSON.stringify({schemaVersion:1,sourceRevision,ruleset,sourceHashes,
  stockProfileSHA256:sha(swift)},null,2)+'\n'
const mode=process.argv[2],output=process.argv[3]
if(mode==='--write'){
  for(const path of files)assert.equal(sha(execFileSync('git',['show',sourceRevision+':'+path],{cwd:root,maxBuffer:4e6})),sourceHashes[path],path)
  writeFileSync(generated,swift)
  writeFileSync(lockPath,lock)
}else if(mode==='--check'){
  assert.equal(readFileSync(generated,'utf8'),swift,'Stock data regenerated differently')
  assert.equal(readFileSync(lockPath,'utf8'),lock,'Reference source changed; qualify new revision explicitly')
}else throw Error('Use generate-oracle.mjs --check [output.json] (or --write from pinned source).')

const named=Object.keys(tuningPresets),slots=upgradeSlots.map(s=>s.key)
const limits=Object.fromEntries(advancedControls.map(c=>[c.key,c.max]))
const offsets=(sign=1)=>Object.fromEntries(Object.entries(tuningRanges).map(([k,v])=>[k,v*sign]))
const dials=(sign=1)=>Object.fromEntries(Object.entries(limits).map(([k,v],i)=>[k,v*(i%2===0?sign:-sign)]))
const allParts={compound:'drift',engine:3,gearbox:3,brakes:3,suspension:3,weight:3}
const stockParts={compound:'street',engine:0,gearbox:0,brakes:0,suspension:0,weight:0}
const zeroDials=Object.fromEntries(Object.keys(limits).map(k=>[k,0]))
const valid=[],invalid=[],transitions=[]
const coverage={stock:0,v1:0,v2:0,raw:0,custom:0,parts:0,advanced:0,taxiRace:0,splitFalloff:0}
function add(id,input){
  const normalized=input===null?null:validateTuning(input,id)
  if(input!==null)assert(normalized,JSON.stringify([id,input]))
  const setup=getSetup(id,normalized)
  assertSetup(setup)
  if(!normalized)coverage.stock++
  else {
    coverage['v'+normalized.version]++
    if(normalized.preset===ZXC_RAW_PRESET)coverage.raw++
    if(normalized.preset==='custom')coverage.custom++
    if(normalized.parts)coverage.parts++
    if(normalized.advanced)coverage.advanced++
    if(id===32&&normalized.parts?.engine===3)coverage.taxiRace++
  }
  if(setup.proFrontFalloff!==undefined)coverage.splitFalloff++
  valid.push({vehicleID:id,input:input===null?null:JSON.stringify(input),
    normalized:normalized===null?null:JSON.stringify(normalized),setup:JSON.stringify(setup)})
}
let seed=0x21850441
function next(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
function sparse(fields,get){
  const out={}
  for(const key of fields)if(next(3)!==0)out[key]=get(key)
  return out
}
for(let id=0;id<stock.length;id++){
  add(id,null)
  for(const version of [1,2]){
    for(const preset of named){add(id,{version,preset});add(id,{version,preset,custom:offsets(-1)})}
    for(const sign of [-1,1])add(id,{version,preset:'custom',custom:offsets(sign)})
  }
  add(id,{version:2,preset:'street',parts:stockParts,advanced:zeroDials})
  add(id,{version:2,preset:'street',parts:{},advanced:{}})
  for(const slot of upgradeSlots)for(const option of slot.options){
    add(id,{version:2,preset:'street',parts:{[slot.key]:option.value}})
  }
  for(const key of Object.keys(limits))for(const value of [-limits[key],0,limits[key]]){
    add(id,{version:2,preset:'street',advanced:{[key]:value}})
  }
  for(const preset of [...named,'custom']){
    const custom=preset==='custom'?{custom:offsets(1)}:{}
    add(id,{version:2,preset,...custom,parts:allParts,advanced:dials()})
    add(id,{version:2,preset,...custom,parts:{...allParts,compound:'drag'},advanced:dials(-1)})
  }
  // Deterministic combined loadouts across all cars, not a hand-picked
  // all-positive preset. Exact original function applies modifiers.
  for(let n=0;n<36;n++){
    const preset=[...named,'custom'][next(5)]
    const custom=Object.fromEntries(Object.entries(tuningRanges).map(([key,limit])=>[key,next(2*limit+1)-limit]))
    const parts=sparse(slots,key=>{const o=upgradeSlots.find(s=>s.key===key).options;return o[next(o.length)].value})
    const advanced=sparse(Object.keys(limits),key=>next(limits[key]*2+1)-limits[key])
    add(id,{version:2,preset,...(preset==='custom'||next(2)?{custom}:{}),parts,advanced})
  }
}
for(const input of [{version:2,preset:ZXC_RAW_PRESET},
  {version:2,preset:ZXC_RAW_PRESET,custom:offsets(),parts:allParts,advanced:dials()},
  {version:2,preset:ZXC_RAW_PRESET,parts:{...allParts,compound:'drag'},advanced:dials(-1)}])add(31,input)
assert(Object.values(coverage).every(n=>n>0),coverage)

function reject(id,input){
  assert.equal(validateTuning(input,id),null,JSON.stringify([id,input]))
  invalid.push({vehicleID:id,input:JSON.stringify(input)})
}
for(const id of [1,31,32]){
  for(const input of [null,[],true,42,'street',{}, {version:2}, {preset:'street'},
    {version:0,preset:'street'}, {version:3,preset:'street'}, {version:'2',preset:'street'},
    {version:true,preset:'street'}, {version:2,preset:'SPORT'}, {version:2,preset:null},
    {version:2,preset:'street',extra:0}, {version:2,preset:'custom'},
    {version:2,preset:'street',custom:null}, {version:2,preset:'street',custom:{}},
    {version:2,preset:'street',parts:null}, {version:2,preset:'street',parts:[]},
    {version:2,preset:'street',advanced:null}, {version:2,preset:'street',advanced:[]},
    {version:1,preset:'street',parts:{}}, {version:1,preset:'street',advanced:{}},
    {version:1,preset:ZXC_RAW_PRESET},
    {version:2,preset:'street',parts:{compound:null}}, {version:2,preset:'street',parts:{compound:'x'}},
    {version:2,preset:'street',parts:{engine:4}}, {version:2,preset:'street',parts:{engine:-1}},
    {version:2,preset:'street',parts:{engine:true}}, {version:2,preset:'street',parts:{engine:'1'}},
    {version:2,preset:'street',parts:{newPart:1}}, {version:2,preset:'street',advanced:{gear0:1}},
    {version:2,preset:'street',advanced:{gear7:1}}, {version:2,preset:'street',advanced:{gear1:'1'}},
    {version:2,preset:'street',advanced:{gear1:true}},
    {version:2,preset:'street',custom:{...offsets(),junk:1}}
  ])reject(id,input)
  for(const [key,limit] of Object.entries(tuningRanges)){
    for(const value of [-limit-1,limit+1,0.5,null,'0',true])reject(id,{version:2,preset:'custom',custom:{...offsets(),[key]:value}})
  }
  for(const [key,limit] of Object.entries(limits)){
    for(const value of [-limit-1,limit+1,0.5,null])reject(id,{version:2,preset:'street',advanced:{[key]:value}})
  }
  for(const key of slots.filter(k=>k!=='compound'))for(const value of [null,0.25,4,-1])reject(id,{version:2,preset:'street',parts:{[key]:value}})
}
for(const id of [0,1,32])reject(id,{version:2,preset:ZXC_RAW_PRESET})

function transition(id){
  const initial={version:1,preset:'street'}
  let current=initial
  const offsetsAndParts=[
    ['preset','preset','drift'],['preset','preset','custom'],['custom','diff',-12],
    ['preset','preset','highway'],['preset','preset','custom'],
    ['stage','engine',3],['compound','compound','drift'],['dial','gear2',5],
    ['dial','brakePressure',-20],['stage','gearbox',2]
  ]
  if(id===31)offsetsAndParts.push(['preset','preset',ZXC_RAW_PRESET],['dial','rearResponse',15],
    ['stage','weight',3],['preset','preset','drift'])
  offsetsAndParts.push(['dial','gear2',0],['compound','compound','street'],['stage','engine',0],['preset','preset','street'])
  const steps=[]
  for(const [kind,key,value] of offsetsAndParts){
    if(kind==='preset')current=selectPreset(current,value)
    else if(kind==='custom')current=tuneCustom(current,{[key]:value})
    else if(kind==='dial')current=tuneAdvanced(current,{[key]:value})
    else current=tuneParts(current,{[key]:value})
    assert(current&&validateTuning(current,id))
    steps.push({kind,key,stringValue:typeof value==='string'?value:null,intValue:typeof value==='number'?value:null,
      normalized:JSON.stringify(current),setup:JSON.stringify(getSetup(id,current))})
  }
  transitions.push({vehicleID:id,initial:JSON.stringify(initial),steps})
}
for(const id of [1,31,32])transition(id)

const result={schemaVersion:1,sourceRevision,ruleset,coverage,valid,invalid,transitions}
const bytes=JSON.stringify(result)
if(output)writeFileSync(output,bytes)
console.log(JSON.stringify({profileCount:stock.length,valid:valid.length,invalid:invalid.length,
  transitions:transitions.reduce((n,t)=>n+t.steps.length,0),coverage,oracleBytes:bytes.length,localOracleSHA256:sha(bytes)}))
