import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
const [rootArg,out]=process.argv.slice(2),root=resolve(rootArg)
const source='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
const tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const sha=b=>createHash('sha256').update(b).digest('hex')
const pins={
 'src/garage-tyres.js':'beb6d62b78ad0ee4cf6a4798c73831c582d26fa0e00ba3502a7c8f66372c17d8',
 'src/garage-workshop.js':'db3cc006e37eeb78ae2c759365eecc996a24029c977492db661641d4ebedfdcf',
 'src/physics/profiles.js':'6fa56b36b0a4fface6f469557068ac8f19d9500afe4c7e6c4f95c0b9dd715d26',
 'src/physics/upgrade-parts.js':'4b6ec136044f495f5e651d629fbd8850016b550fcf394f1a1d605c9635041078',
 'src/collection.js':'011bd620306702a26e44b75217e03821df80d86bb6b5b66acd1aa6daa2554538'
}
assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),source)
assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD:src'],{encoding:'utf8'}).trim(),tree)
for(const [n,p] of Object.entries(pins))assert.equal(sha(readFileSync(join(root,n))),p,n)
const load=n=>import(pathToFileURL(join(root,n)).href)
const {nominalTyreGrip}=await load('src/garage-tyres.js')
const {profiles,getSetup,validateTuning,selectPreset,tuneCustom,tuneParts,tuneAdvanced,ZXC_RAW_PRESET}=await load('src/physics/profiles.js')
assert.equal(profiles.length,33)
const keys=['frontLong','rearLong','frontCorner','rearCorner'],view=new DataView(new ArrayBuffer(8))
function bits(v){view.setFloat64(0,v,false);return view.getBigUint64(0,false).toString(16).padStart(16,'0')}
function next(v,dir){view.setFloat64(0,v,false);view.setBigUint64(0,view.getBigUint64(0,false)+BigInt(dir),false);return view.getFloat64(0,false)}
const values=setup=>keys.map(k=>nominalTyreGrip(setup)[k])
function figure(v,base){const d=Number((v-base).toFixed(2));return [v.toFixed(2)+' μ',d===0?'Stock':(d>0?'+':'−')+Math.abs(d).toFixed(2)+' μ']}
const stockValues=profiles.map((_,id)=>values(getSetup(id))),stock=stockValues.map(v=>v.map(bits)),rows=[]
function add(id,tag,selection){
 const normalized=validateTuning(selection,id)
 assert.ok(normalized,tag)
 const fitted=values(getSetup(id,normalized)),base=stockValues[id]
 assert.ok(fitted.every(x=>Number.isFinite(x)&&x>0))
 rows.push({id,tag,selection:normalized,fitted:fitted.map(bits),delta:fitted.map((v,i)=>bits(v-base[i])),display:fitted.map((v,i)=>figure(v,base[i]))})
}
const compounds=['street','sport','grip','drift','drag'],named=['street','drift','grip','highway']
for(let id=0;id<33;id++){
 add(id,'factory',selectPreset(null,'street'))
 for(const preset of named)for(const compound of compounds)
  add(id,'named:'+preset+':'+compound,tuneParts(selectPreset(null,preset),{compound}))
 // Every legal balance offset on each of the five compounds.
 for(let balance=-8;balance<=8;balance++)for(const compound of compounds)
  add(id,'custom:'+balance+':'+compound,tuneParts(tuneCustom(selectPreset(null,'street'),{balance}),{compound}))
 add(id,'response-and-hardware',tuneAdvanced(tuneParts(selectPreset(null,'grip'),{compound:'sport',engine:2,gearbox:3,brakes:3,suspension:2,weight:3}),{frontResponse:15,rearResponse:-15,brakePressure:20,rackSpeed:-20,gear6:5}))
 add(id,'previous-version',{version:1,preset:'drift'})
 add(id,'preserved-custom-slot',selectPreset(tuneCustom(selectPreset(null,'grip'),{balance:8}),'highway'))
}
const parked=tuneAdvanced(tuneParts(tuneCustom(selectPreset(null,'drift'),{balance:8}),{compound:'drag',engine:3,weight:3}),{frontResponse:15})
add(31,'raw-with-parked-build',selectPreset(parked,ZXC_RAW_PRESET))
add(31,'raw-without-parked-build',selectPreset(null,ZXC_RAW_PRESET))
add(31,'returned-from-raw',selectPreset(selectPreset(parked,ZXC_RAW_PRESET),'custom'))
for(const compound of compounds)add(32,'taxi-race-swap:'+compound,tuneParts(selectPreset(null,'drift'),{engine:3,compound}))
const edge=[0,-0,Number.MIN_VALUE,-Number.MIN_VALUE,16,-16,.005,-.005,1.005,-1.005,1.125,-1.125,2.675,-2.675]
for(const x of [.125,.375,.625,.875,1.125,1.375,1.625,1.875,2.125,2.375]){
 edge.push(next(x,-1),x,next(x,1),-next(x,-1),-x,-next(x,1))
}
const rounding=edge.map(v=>({bits:bits(v),cents:Number(v.toFixed(2).replace('.',''))}))
const fixture={schema:'highway-original-dry-tyre-grip-v1',source,tree,pins,keys,stock,rows,rounding}
writeFileSync(out,JSON.stringify(fixture)+'\n')
console.log('ORIGINAL_DRY_TYRE_ORACLE_PASS',rows.length,'vehicles',stock.length,'rounding',rounding.length,'SHA256',sha(readFileSync(out)))
