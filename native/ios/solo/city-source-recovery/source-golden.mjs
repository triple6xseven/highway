import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const source=path.resolve(process.argv[2]),out=process.argv[3],load=p=>import(pathToFileURL(path.join(source,p)))
const {City,floorAt}=await load('src/city/drive.js')
const {setWeather}=await load('src/conditions.js')
const {elevation,street,wrap,block,district,hairpin,angle,ramps}=await load('src/city/atlas.js')
const {insideSolid}=await load('src/city/blocks.js')
const {rampBlocksStop}=await load('src/city/ramp-walls.js')
const city=new City(668,31,'sport');setWeather(city,'clear')
const raw=fs.readFileSync(path.join(source,'src/city/drive.js'),'utf8')
let method=raw.slice(raw.indexOf('  recoveryPoint('),raw.indexOf('\n  travel(',raw.indexOf('  recoveryPoint(')))
const original='if(h.ramp||h.structure||street(x,z)>8||insideSolid(x,h.y+.7,z,2.5,false,this.streets.shelters)||rampBlocksStop(x,z,h.y))return false'
assert.equal(method.split(original).length,2)
// Observe only original function's short-circuit evaluation. This
// split is checked against the untouched actual City method every case.
method=method.replace(original,`const q={x,z,y:h.y,ramp:!!h.ramp,structure:!!h.structure};trace.push(q)
      if(h.ramp||h.structure)return false
      q.street=street(x,z);if(q.street>8)return false
      q.solid=insideSolid(x,h.y+.7,z,2.5,false,this.streets.shelters);if(q.solid)return false
      q.blocked=rampBlocksStop(x,z,h.y);if(q.blocked)return false`)
const trace=[]
const instrumented=new Function('floorAt','elevation','street','insideSolid','rampBlocksStop','wrap','block','district','hairpin','angle','trace','return function'+method.slice(method.indexOf('(')))(floorAt,elevation,street,insideSolid,rampBlocksStop,wrap,block,district,hairpin,angle,trace)
const cases=[]
let nHairpin=0,nRampSamples=0,nRidgeLast=0,nCached=0,nNull=0,nTrace=0,owners=new Set()
function owner(x,z){return Math.floor((wrap(x)+1080)/120)+18*Math.floor((wrap(z)+1080)/120)}
function probe(label,x,z,a,last=null){
 const p={x,z,azimuth:a};trace.length=0
 const actual=City.prototype.recoveryPoint.call(city,p,last),observed=instrumented.call(city,p,last)
 assert.deepEqual(observed,actual,`instrumentation drift ${label}`)
 assert(trace.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.z)&&Number.isFinite(q.y)))
 const normalized=actual?{x:actual.x,z:actual.z,azimuth:actual.azimuth,s:actual.s??null}:null
 const old=last?{point:{x:last.x,z:last.z,azimuth:last.azimuth,s:last.s??null},ridge:!!last.ridge}:null
 cases.push({label,p,last:old,expected:normalized,queries:trace.map(q=>({...q}))})
 if(Math.abs(Math.round(x/120)*120+480)<=120)nHairpin++
 if(trace.some(q=>q.ramp||q.blocked))nRampSamples++
 if(last?.ridge)nRidgeLast++
 if(actual===last&&last)nCached++
 if(!actual)nNull++
 nTrace+=trace.length;owners.add(owner(x,z))
}
const angles=[0,Math.PI/2,-Math.PI/2,Math.PI,-Math.PI,.693,-2.71]
// Every district and all four types: centre, seam approach, corners and
// near-street inside/outside threshold. Exact physical query positions.
for(let row=0;row<18;row++)for(let col=0;col<18;col++){
 const x=col*120-1080,z=row*120-1080
 for(const [a,dx,dz] of [[0,60,60],[1,1.05,27.7],[2,118.95,118.95],[3,8.005,65.3],[4,7.995,113.1]])probe(`district:${col},${row},${dx},${dz}`,x+dx,z+dz,angles[(a+row+col)%angles.length])
}
// Hairpin real centreline and both neighbouring columns, continuous z
// values across all 720 source bend samples and the actual torus seam.
for(let i=0;i<720;i+=3){
 const z=-1080+3*i+.731,x=-480+hairpin(z)
 for(const [dx,a] of [[0,0],[4,1.2],[-9,-2.8],[60,Math.PI],[-60,-Math.PI]])probe(`hairpin:${i}:${dx}`,x+dx,z,a)
}
// Explicit real ramp neighborhoods and Lift exclusions. No altered floor.
for(const r of ramps)for(const dx of [-r.w/2-3,-r.w/2,0,r.w/2,r.w/2+3])for(const s of [-3,0,1,r.d*.5,r.d,r.d+3])for(const a of [0,Math.PI/2])probe(`ramp:${r.name}:${r.z}:${dx}:${s}`,r.x+dx,r.z+(r.dir??1)*s,a)
// Cached last near 88m strictly, invalid ridge, torus seam and source
// floor safety. Cached candidates remain actual original query outcomes.
for(const [x,z] of [[0,127],[-480,0],[600,54],[1079.99,0],[-1079.99,0],[0,1079.99],[0,-1079.99]])for(const d of [0,1,87.999,88,88.001,-87.999,-88])for(const ridge of [false,true])probe(`cached:${x}:${z}:${d}:${ridge}`,x,z,.2,{x:wrap(x+d),z,azimuth:-.4,s:19,ridge})
// Actual ramp stop mathematics including strict boundaries, source bases
// and top/skirt inversion at selected altitude. Width/s run bounds ±ulp.
const rampRows=[]
for(const r of ramps){const m=2.7,w=r.w*.5+m,dir=r.dir??1
 for(const a of [-w-1e-8,-w,-w+1e-8,0,w-1e-8,w,w+1e-8])for(const s of [-.07-m-1e-8,-.07-m,-.07-m+1e-8,0,r.d*.25,r.d*.5,r.d-.01,r.d,r.d+m-1e-8,r.d+m,r.d+m+1e-8])for(const y of [r.base-1.35-1e-8,r.base-1.35,r.base-1.35+1e-8,r.base-.035,r.base-.034,r.base,r.base+r.h*.13,r.base+r.h*.5,r.base+r.h-.035-1e-8,r.base+r.h-.035,r.base+r.h-.035+1e-8,r.base+r.h+1]){
  const x=r.x+a,z=r.z+dir*s
  rampRows.push({x,z,y,blocked:rampBlocksStop(x,z,y)})
 }
}
// The original rounded interpolation uses signed-zero Float32 bends.
const bendWords=Array.from({length:720},(_,i)=>new Uint32Array(new Float32Array([hairpin(-1080+i*3)]).buffer)[0])
console.log('CITY_RECOVERY_SOURCE_GOLDEN',JSON.stringify({cases:cases.length,owners:owners.size,hairpin:nHairpin,rampSampleCases:nRampSamples,ridgeLast:nRidgeLast,cached:nCached,noResult:nNull,safeQueries:nTrace,rampRows:rampRows.length,blocked:rampRows.filter(r=>r.blocked).length,groundRamps:ramps.filter(r=>r.name!=='Lift')}))
fs.writeFileSync(out,JSON.stringify({sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',ramps:ramps.filter(r=>r.name!=='Lift').map(r=>({name:r.name,x:r.x,z:r.z,w:r.w,d:r.d,h:r.h,base:r.base,dir:r.dir??1})),bendWords,cases,rampRows})+'\n')
