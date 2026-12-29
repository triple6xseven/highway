import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {PassRun} from '../../../../../src/pass-run.js'
import {PassRecorder} from '../../../../../src/leader-recorder.js'
import {Drift} from '../../../../../src/drift.js'
import {startPass,activatePass,stepPass,tougeKey,passCommand,encodePass,passCheck} from '../../../../../src/touge-run.js'
import {selectPass} from '../../../../../src/touge-track.js'
import {followRoad} from '../../../../../tests/pilot.js'
import {mountainRoutes,passStorageKey,mountainRoute} from '../../../../../src/mountain-contract.js'
import {stepSeconds} from '../../../../../src/physics/version.js'
import {carAt,identity} from '../../../../../src/city/record-identity.js'
import {passTable,validFinish,recordFinish,emptyTable,forecasts,categories} from '../../../../../src/pass-standings.js'
import {passNickname,readLocalPassBoard} from '../../../../../src/local-pass-board.js'
import {saveLocalPassGhost,readLocalPassGhost} from '../../../../../src/local-pass-ghost.js'
import {readLocalPassTape,stampTape,storePose} from '../../../../../src/world-ghost.js'
import {eclipseCorridorBounds,eclipseSeparated} from '../../../../../src/course-design/eclipse-cathedral-contract.js'
import {sampleRoad} from '../../../../../src/city/ridge-road.js'
import {climbByIndex,crest,approach} from '../../../../../src/city/climbs.js'
import {localBook} from '../../../../../src/city/records.js'
const root=new URL('../../../../../',import.meta.url)
const pins={
'mountain-contract.js':'89b918d7f8f83ef115c4cadb4c2afd834131c0d1082f6a1e1f461e2a3e50ff03',
'touge-run.js':'b354047751f5720fe8521768d7ca4e62ece3d15608709fc611ba107b3e74cf64',
'pass-run.js':'b9719d661dcf8937e674ce2a102e23b728d589f364de073988f19df547fe1b33',
'pass-standings.js':'5ed183093cf75152a9403195d096de91dac89745bb3e5ddec75a36009e03a2e2',
'local-pass-board.js':'cca7f11c7dbc023895898a6d2b1f140746e46ea8866c97987c2d55c114c81a65',
'local-pass-ghost.js':'6a72b65f9928ea545cb4a687271563426e0c6f6415c985ed5cddb1e9561ec103',
'world-ghost.js':'692148dc586c1716db92f3730576b6c30e5a13a85f2d15b8d1efc56b66cefe98',
'city/records.js':'11dd45187bb44eead24029066090c54598fd8a8bd3832c6abeacda548b55c6d9',
'city/record-identity.js':'e951651ac79f755f6128f1654ebf1f99c3c3aa4b1da36be934be862d673d9e3f',
'city/record-format.js':'804036da86cf24d8375a4c3d7aad1c7e1882a04509d7c812d4d479c4e65996f9',
'course-design/eclipse-cathedral-contract.js':'f84a6b8d8a7a2d821d770e5d247cf5148625ddbd761c2ac118e3780ddae4a3b0'
}
for(const [path,pin] of Object.entries(pins))assert.equal(createHash('sha256').update(fs.readFileSync(new URL('src/'+path,root))).digest('hex'),pin,path)
const finite=(n,d=0)=>Number.isFinite(n)?n:d
function snapshot(g,station){const p=g.player,d=p.dynamics;return {
 time:g.time,station,vehicleID:p.variant,handling:g.handling,weather:g.weather?.mode??'clear',weatherRevision:g.weather?.revision??0,
 hits:g.hits,slip:p.slip,railGap:finite(p.railGap,99),impact:finite(p.impact),reverseSpeed:finite(p.reverseSpeed),speed:p.v,
 reverse:!!p.reverse,airborne:!!p.airborne,dynamics:d?{recovering:!!d.recovering,yawRate:d.yawRate,longitudinal:d.longitudinal,rearLoad:d.rearLoad,rearSlip:d.rearSlip}:null
}}
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),values:m}}
function filmFrom(r,index,direction,city=false){
 const step=100,n=1+Math.ceil(r.time/step),bytes=new Uint8Array(32+16*n),v=new DataView(bytes.buffer)
 const kind=passTable(direction,city),preset=r.handling,variant=Array.from({length:33},(_,i)=>carAt(i)).indexOf(r.car)
 stampTape(bytes,{kind,index,variant,duration:r.time,step,points:r.drift,weather:r.forecast,handling:preset,local:true})
 for(let i=0;i<n;i++)storePose(v,32+16*i,2400*i/(n-1),0,0,0,0,{v:20,roll:0,steer:0,brake:0,nitro:0})
 const row={...validFinish({...r,name:'Record'},preset==='adrenaline'?'adrenaline':'standard'),weather:r.forecast}
 assert(readLocalPassTape(bytes.buffer,kind,index,row))
 return Buffer.from(bytes).toString('base64')
}
const cases=[]
function synthetic(label,{index=0,direction=1,city=false,handling='sport',speed=40,drift=false,changed=false,hit=false}={}){
 const p={s:0,climb:direction===-1?approach:crest,ridge:mountainRoute(index).pose,variant:31,slip:0,v:speed,railGap:4,impact:0,
 reverseSpeed:0,reverse:false,airborne:false,dynamics:{recovering:false,yawRate:0,longitudinal:speed,rearLoad:1,rearSlip:-.25}}
 const g={city,time:0,hits:0,warps:0,restartWarp:0,player:p,handling,course:{direction},resetChain(){}}
 if(city){const q=sampleRoad(climbByIndex(index),p.climb,{});p.mx=q.fx*(direction===-1?10:-10);p.mz=q.fz*(direction===-1?10:-10);p.azimuth=0}
 let receipt;const run=new PassRun(r=>receipt=r);run.bind(g,index)
 assert.equal(run.direction,direction)
 const initial=snapshot(g,0),samples=[],checks=[]
 for(let i=1;i<20000&&!receipt;i++){
   g.time=i/120;p.s=i*speed/120;p.climb=direction===-1?approach+p.s:crest-p.s
   const cycle=i%1600,side= Math.floor(i/1600)%2===0?1:-1
   const ang=drift?side*.37*Math.min(1,cycle/12,(1600-cycle)/12):0
   p.slip=ang;p.dynamics.rearSlip=-side*.25
   p.railGap=drift&&i%3000<900?.55:4
   p.impact=hit&&i%1400===300?.025:0
   p.airborne=hit&&i%800<5
   if(changed&&i===800)g.weather={mode:'rain',revision:1}
   run.tick(g)
   samples.push(snapshot(g,city?(direction===-1?p.climb-approach:crest-p.climb):p.s))
   if(i%37===0&&!receipt)checks.push({i,score:run.score,elapsed:run.elapsed,slide:run.slideState,links:run.links,multiplier:run.multiplier,valid:run.valid})
 }
 assert(receipt);let film=null
 if(receipt.valid&&handling!=='noobies')film=filmFrom(receipt,index,direction,city)
 cases.push({label,index,direction,city,division:handling==='adrenaline'?'adrenaline':'standard',initial,samples,checks,receipt,film})
}
synthetic('time PB',{speed:45})
synthetic('drift PB',{speed:35,drift:true,hit:true})
synthetic('City ascent',{city:true,direction:-1,index:3,drift:true,speed:45})
synthetic('Weather changed',{changed:true})
synthetic('Noobies excluded',{handling:'noobies'})
synthetic('Adrenaline',{handling:'adrenaline',direction:-1,index:7})
synthetic('Eclipse split',{index:15,city:true,speed:40})
async function actual(){
 const g=new Drift(668,1);const index=14,direction=1;assert(startPass(g,'practice',direction,{index}))
 let receipt,tape;const run=new PassRun((r,b)=>{if(!receipt){receipt=r;tape=b}},new PassRecorder())
 run.bind(g,index);assert(activatePass(g,{throttle:.6}))
 const initial=snapshot(g,g.player.s),samples=[],checks=[]
 for(let i=1;i<17000&&!receipt;i++){
   g.step(stepSeconds,followRoad(g,g.course.curvature,22));run.tick(g);stepPass(g)
   samples.push(snapshot(g,g.player.s))
   if(i%37===0&&!receipt)checks.push({i,score:run.score,elapsed:run.elapsed,slide:run.slideState,links:run.links,multiplier:run.multiplier,valid:run.valid})
 }
 assert(receipt?.valid&&tape)
 const board={index,direction,city:false,division:'standard',forecast:receipt.forecast},row={...receipt,name:'Record'},store=memory()
 assert(saveLocalPassGhost(board,row,tape,['time'],store));assert(readLocalPassGhost(board,row,'time',store))
 const copy=new Uint8Array(tape);copy[24]=0x4c
 assert(readLocalPassTape(copy.buffer,'descent2',index,{...row,weather:receipt.forecast}))
 cases.push({label:'real original physics & recorder',index,direction,city:false,division:'standard',initial,samples,checks,receipt,film:Buffer.from(copy).toString('base64')})
}
await actual()
const keys=[]
for(const route of mountainRoutes)for(const city of [false,true])for(const direction of [1,-1])for(const division of ['standard','adrenaline'])for(const previous of route.previousLayout?[false,true]:[false]){
 const key=passStorageKey(passTable(direction,city),'all',division,route.index,previous)
 keys.push({index:route.index,city,direction,division,previous,key})
}
const ranking=[];let board=emptyTable()
for(let i=0;i<48;i++){
 const raw={name:i%6===0?'  Café  ':i%6===1?'CAFE\u0301':'Driver '+(i%37),time:20000+(i%17)*120,drift:i%5===0?0:100+i%7*120,car:carAt(i%33),handling:'sport'}
 const row=validFinish(raw,'standard')
 board=recordFinish(board,row,32)
 ranking.push({row,board})
}
const city=[]
for(const division of ['standard','adrenaline','noobies']){
 const storage=memory(),b=localBook(storage,()=>{},'clear',division==='adrenaline',division==='noobies')
 for(const [kind,value,car,name] of [['radar',2600,28,'Café'],['radar',2200,31,'CAFE\u0301'],['pulse',2500,0,'Pilot'],['pulse',2900,31,'Pilot'],['jump',800,1,'Pilot'],['jump',600,1,'Pilot'],['flow',900,31,'Other']]){
  assert(b.put(kind,name,value,true,carAt(car)))
  city.push({division,kind,value,vehicleID:car,name,rank:b.rank(kind),flight:b.flight})
 }
}
const corridors=[]
for(let s=0;s<=2400;s+=7)for(const x of [-74,-20,0,20,74]){const c=eclipseCorridorBounds(s,x);corridors.push({s,x,min:c.min,max:c.max,lane:c.lane,split:eclipseSeparated(s)})}
const archiveStore=memory(),archiveInputs={}
for(const [weather,raw] of Object.entries({
 clear:{time:[null,{name:'  ΣΟΣ  ',time:18000,drift:100,car:carAt(28),handling:'sport'},{name:'Bad',time:4,drift:0,car:carAt(31),handling:'sport'}],drift:[]},
 rain:{time:['bad',{name:'σος',time:17000,drift:100,car:carAt(31),handling:'sport'}],drift:[{name:'Cafe\u0301',time:19000,drift:3000,car:carAt(1),handling:'sport'}]},
 cycle:{time:[],drift:[{name:'Café',time:21000,drift:3100,car:carAt(28),handling:'sport'}]}
})){
 const data=JSON.stringify(raw);archiveInputs[weather]=data
 archiveStore.setItem(passStorageKey('descent2',weather,'standard',15,true),data)
}
const archived=readLocalPassBoard('descent2','standard',15,true,archiveStore)
const archive={inputs:archiveInputs,expected:archived}
const badFilms=[]
for(let i=0;i<cases.length;i++){
 const c=cases[i];if(!c.film)continue
 const kind=passTable(c.direction,c.city),row={...c.receipt,name:'Record',weather:c.receipt.forecast}
 const film=Buffer.from(c.film,'base64')
 const edits=[[4,7],[6,255],[24,0],[25,99],[film.length-16,127]]
 for(const [offset,byte] of edits){
 const bad=Uint8Array.from(film);bad[offset]=byte
 assert.equal(readLocalPassTape(bad.buffer,kind,c.index,row),null)
 badFilms.push({i,offset,byte})
 }
 if(c.index===15){
 const bad=Uint8Array.from(film),v=new DataView(bad.buffer)
 for(let offset=32;offset<bad.length;offset+=16){
 let station=((v.getInt8(offset)<<16)+v.getUint16(offset+1))*.01
 if(station>460&&station<700){v.setInt8(offset+3,0);v.setUint16(offset+4,3000)
 assert.equal(readLocalPassTape(bad.buffer,kind,c.index,row),null)
 badFilms.push({i,offset:offset+4,byte:bad[offset+4],edits:[[offset+4,bad[offset+4]],[offset+5,bad[offset+5]]]});break}
 }
 }
}
const labels=['  Café  ','CAFE\u0301','ΣΟΣ','σος','\u200bhello\u0006','\u202Afoo', '👀'.repeat(16),'\uFEFF', ' '].map(raw=>({raw,name:passNickname(raw),identity:identity(passNickname(raw))}))
selectPass(14)
const g=new Drift(668,1);assert(startPass(g,'attack',1));assert(activatePass(g,{throttle:.6}))
const attackSamples=[]
for(let i=0;i<43200&&!g.pass.finished;i++){
 const command=passCommand(g,followRoad(g,g.course.curvature,22))
 g.step(stepSeconds,command);stepPass(g)
 attackSamples.push({station:g.player.s,hits:g.hits,rejoin:!!g.judge.rejoin,lockout:!!g.judge.lockout})
}
assert(g.pass.finished&&!g.pass.invalid)
const attackJSON=encodePass(g,{paint:0,rim:0,stripe:false}),attackTicks=passCheck(attackJSON,1,14).flush()
assert(attackTicks!==null)
const challenge={index:14,direction:1,json:attackJSON,expectedTicks:attackTicks,samples:attackSamples}
fs.writeFileSync(process.argv[2],JSON.stringify({cases,keys,ranking,city,corridors,labels,challenge,archive,badFilms}))
console.log('NATIVE_SOLO_RECORD_SOURCE_PASS cases='+cases.length+' samples='+cases.reduce((a,c)=>a+c.samples.length,0)+' keys='+keys.length+' rankings='+ranking.length+' city='+city.length+' corridors='+corridors.length)
