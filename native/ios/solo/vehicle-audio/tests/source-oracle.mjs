import {writeFileSync,readFileSync} from "node:fs"
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from "node:crypto"
import assert from "node:assert/strict"
import {profiles} from '../../../../../src/physics/profiles.js'
import {engineWave} from '../../../../../src/engine-wave.js'
import {makePowertrain} from '../../../../../src/powertrain-sound.js'
import {tyreContactFX} from '../../../../../src/tyre-contact-fx.js'
import {burnoutScrub} from '../../../../../src/physics/burnout.js'
import {trailTyre} from '../../../../../src/city/trail-sound.js'
import {makeLandingSound} from '../../../../../src/landing-sound.js'

const path=new URL('../../../../../src/powertrain-sound.js',import.meta.url)
const original=readFileSync(path,'utf8')
// Export only the private *vehicle-SFX* data from an isolated module instance.
// Never access or execute the game's music score or network resources.
const expanded=original.replaceAll(/from '\.\/(.*?)'/g,(_,s)=>'from '+JSON.stringify(new URL(s,path).href))+'\nexport {engines,characters,cars};'
const {engines,characters,cars}=await import('data:text/javascript;base64,'+Buffer.from(expanded).toString('base64'))
assert.equal(cars,33)
const labels=engines.slice(0,cars).map(v=>v.name)
assert.deepEqual(labels,profiles.map(p=>p.name))
assert.ok(characters.every(Boolean))
const specs=profiles.map((p,i)=>{
 const s=engines[i], char=characters[i]
 return {id:i,name:p.name,voice:s.voice,bank:s.bank,spacing:s.spacing??s.bank.map(()=>0),
 idle:p.idle,redline:p.redline,torque:p.torque,mass:p.mass,
 delay:s.delay,pipe:s.pipe,throat:s.throat,cutoff:s.cutoff,volume:s.volume,blow:s.blow,whine:s.whine,flare:s.flare,ratio:s.ratio??24,...char}
})
function literal(v){ return typeof v==='string'?JSON.stringify(v):Array.isArray(v)?'['+v.map(literal).join(',')+']':String(v) }
const generated='// Generated from pinned original SFX/physics data; see tests/source-oracle.mjs.\nextension VehicleVoice {\n    static let all: [VehicleVoice] = [\n'+specs.map(s=>'        .init('+Object.entries(s).map(([k,v])=>k+': '+literal(v)).join(', ')+')').join(',\n')+'\n    ]\n}\n'
const dest=new URL('../VehicleVoice.generated.swift',import.meta.url)
if(process.argv.includes('--generate'))writeFileSync(dest,generated)
else assert.equal(readFileSync(dest,'utf8'),generated,'voice catalog drift')

const waves=specs.map((s,i)=>[false,true].map(intake=>{
 return engineWave({createPeriodicWave:(real,imag)=>[Array.from(real),Array.from(imag)]},engines[i],intake,characters[i])
}))
const names=['enginePitch','inletPitch','rattlePitch','rattleVolume','flutterVolume','mufflerFrequency','throatFrequency','engineVolume','inletVolume','hissPitch','hissVolume','whinePitch','whineVolume']
let row, eventLog, frameTargets
function param(name){return {name, setValueAtTime(value,t){eventLog.push({name,kind:'set',value,t,decay:0})}, exponentialRampToValueAtTime(value,t){eventLog.push({name,kind:'exp',value,t,decay:0})},
 setTargetAtTime(value,t,decay){eventLog.push({name,kind:'target',value,t,decay})},cancelScheduledValues(t){},cancelAndHoldAtTime(t){}}}
let ti=0,fi=0,hi=0
const ctx={currentTime:0,createPeriodicWave:(r,i)=>0}
function tone(){ const name=['engine','inlet','whine','rattle','thud'][ti++];return {node:{setPeriodicWave(){}},pitch:param(name+'Pitch'),volume:param(name+'Volume'),detune:{}} }
function filter(){ const name=['muffler','throat'][fi++];return {frequency:param(name+'Frequency')} }
function hiss(){ const name=['hiss','wastegate','flutter','crack'][hi++];return {pitch:param(name+'Pitch'),volume:param(name+'Volume')} }
const envelope=(param,t,peak,decay,attack=.008)=>{param.setTargetAtTime(peak,t,attack/3);param.setTargetAtTime(0,t+attack,decay)}
const source=makePowertrain(ctx,{}, {tone,filter,hiss,follow:(param,value,t,decay,tolerance)=>{frameTargets[param.name]=[value,decay,tolerance]},envelope})
const routes=[[-1020,1020],[-540,-410],[180,660],[0,0]]
// Extract only the existing vehicle-environment block from Audio.tick.
// No score/music functions are imported, evaluated or emitted.
const audioSource=readFileSync(new URL('../../../../../src/audio.js',import.meta.url),'utf8')
const startAt=audioSource.indexOf('    const speed = Math.min(1, player.v / 81)')
const stopAt=audioSource.indexOf('\n  }\n\n  pass(',startAt)
assert(startAt>=0&&stopAt>startAt)
const block=audioSource.slice(startAt,stopAt)
assert(block.includes('follow(tyres.volume')&&!block.includes('this.sequence'))
const waterline='follow(this.g.water.frequency, 18000 * Math.pow(.078, water), t, .085, 1)'
assert(audioSource.includes(waterline))
const executeRoad=new Function('player','water','rain','tyreContactFX','burnoutScrub','trailTyre','follow','wind','tyres','jet','spool',
 'const nitro=player.nitro||0,rush=player.adrenaline===true,t=0;'+waterline+';'+block)
function roadOracle(p,water,rain){
 const map={}
 const follow=(key,value)=>map[key]=value,voice=name=>({pitch:name+'Pitch',volume:name+'Volume'})
 executeRoad.call({g:{water:{frequency:'waterFrequency'},motorSound:{play(){}}},tread:{}},
 p,water,rain,tyreContactFX,burnoutScrub,trailTyre,follow,voice('wind'),voice('tyre'),voice('jet'),voice('spool'))
 return ['jetPitch','jetVolume','spoolPitch','spoolVolume','windPitch','windVolume','tyrePitch','tyreVolume','waterFrequency'].map(k=>map[k])
}
const rows=[]
for(let id=0;id<cars;id++){
 const spec=specs[id];source.reset()
 for(let n=0;n<100;n++){
   const t=id*10+n*.027+1,seg=n%20,boost=seg<7?.8:seg<12?1:seg<15?.21:.03,
   shift=seg===7?.13:0, gear=seg<7?2:3,
   rpm=spec.idle+(spec.redline-spec.idle)*(seg<3?.05:seg<7?.95:seg<15?.64:.42),
   v=12+n*.5,x=routes[n%4][0],z=routes[n%4][1],
   p={variant:id, rpm, v,boost,nitro:n%17===0?.85:n%17===1?.4:0,brake:n%13===0?.6:0,gear,shift,adrenaline:n%9===0,airborne:n%8===0,airY:0,steer:.25,
   handbrake:seg===4?.8:0,slip:n%2===0?.2*Math.sin(n):null,
   tumbleRoll:0,tumblePitch:0,x,z,loose:n%5===0?.56:0,ridge:n%23===0, dynamics:{turbo:boost*.79,torque:spec.torque*.81,frontLoad:n%14===0?0:1000,rearLoad:n%14===0?0:900,frontLongSlip:.2,rearLongSlip:2,longitudinal:3}}
   eventLog=[];frameTargets={};source.play(p,t)
   const water=n%11===0?.3:0,rain=n%21===0?.9:0
   const environment=roadOracle(p,water,rain)
   rows.push({t,p,rain,water,targets:names.map(name=>frameTargets[name]),events:eventLog.slice(),environment})
 }
}
const impulse=[],landingRows=[]
let latestSource,latestGain
const fc={createBuffer(){let data=new Float32Array(4800);impulse.push(data);return {getChannelData:()=>data}},
 createBufferSource(){return latestSource={playbackRate:{},connect(){},disconnect(){},start(){},stop(){}}},
 createGain(){return latestGain={gain:{},connect(){},disconnect(){}}}}
const landing=makeLandingSound(fc,{}, {pitch:param('treadPitch'),volume:param('treadVolume')},envelope)
assert.equal(impulse.length,1)
for(let id=0;id<cars;id++)for(let k=0;k<8;k++){
 const speed=[0,0.64,0.65,1,3,7,12,null][k]
 const p={...rows[id*100].p,dynamics:{...rows[id*100].p.dynamics},loose:k%3/2,flight:.7}
 if(speed===null)delete p.dynamics.touchSpeed
 else p.dynamics.touchSpeed=speed
 const rain=k%2,t=1+id*10+k;eventLog=[]
 const played=landing.play(t,p,rain)
 landingRows.push({p,t,rain,played,events:eventLog.slice(),rate:played?latestSource.playbackRate.value:null,gain:played?latestGain.gain.value:null})
 if(played)latestSource.onended()
}
const oracle={schema:1,names,specs,waves,rows,landingRows,impulse:[...impulse[0]],sourceSHA:createHash('sha256').update(original).digest('hex')}
const out=process.argv.find(s=>s!=='--generate'&&s.endsWith('.json'))
if(out)writeFileSync(out,JSON.stringify(oracle),{flag:'wx'})
console.log("VEHICLE_AUDIO_SOURCE_PASS",JSON.stringify({cars,cases:rows.length,waveValues:cars*2*2*181,impulse:4800,events:rows.reduce((a,r)=>a+r.events.length,0)}))
