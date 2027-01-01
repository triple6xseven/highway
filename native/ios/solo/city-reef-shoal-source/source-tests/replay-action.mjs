import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [source,tapes,out]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex')
const pins={'src/city/drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','src/main.js':'b9ae17d494d30ca304cb8dd650e875b8e21cbdb6e916f1116cc9f0aa4903b288','src/city/view.js':'f87b183e9da0231bc4ea34cda854399ab36fd0e8905f6fd4c75c397691c80620'}
for(const [f,h]of Object.entries(pins))assert.equal(sha(fs.readFileSync(join(source,f))),h,f)
const load=p=>import(pathToFileURL(resolve(source,p)).href)
const [{City},{setWeather},{chunkIndex},{oceanDepth}]=await Promise.all(['src/city/drive.js','src/conditions.js','src/city/blocks.js','src/city/atlas.js'].map(load))
const main=fs.readFileSync(join(source,'src/main.js'),'utf8'),view=fs.readFileSync(join(source,'src/city/view.js'),'utf8')
const begin=main.slice(main.indexOf('function beginCity('),main.indexOf('function beginCity(')+2200)
assert(begin.includes('combo=flow=splashUntil=0'))
const driveCity=main.slice(main.indexOf('  if(race.city){\n    if(race.hunt?.dirty)'),main.indexOf('  if(!p.alive){if(!match)finish();return}'))
assert(driveCity.startsWith('  if(race.city){')&&driveCity.includes('radio.tick(dt,p,0,true')&&driveCity.trim().endsWith('return\n  }'))
assert(!/\bflow\s*[+*/-]?=/.test(driveCity))
assert(view.includes('u.flow.value=flow')&&view.includes('u.tideTime.value=g.time*(reduced ? .31 : 1)'))
const specs=[['north-spine','d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914',12582],['east-glassline','5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b',22919],['west-lateral','6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb',12783],['west-bridge','b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4',14767]]
let rows=0,numeric=0,nonzero=0,maxAction=0
const result=[]
for(const [label,pin,n]of specs){
 const bytes=fs.readFileSync(join(tapes,label+'.json'));assert.equal(sha(bytes),pin);const tape=JSON.parse(bytes);assert.equal(tape.rows.length,n)
 const g=new City(668,31,'sport');setWeather(g,'clear');assert.equal(g.player.x,0);assert.equal(g.player.z,127)
 const action=Buffer.alloc((n+1)*16);let nz=0,mx=0,airborne=0,wet=0
 function sample(k){
  const p=g.player,N=p.nitro||0,A=p.airY||0
  assert(Number.isFinite(N)&&Number.isFinite(A)&&N>=0&&A>=0)
  action.writeDoubleLE(N,k*16);action.writeDoubleLE(A,k*16+8)
  if(N!==0||A!==0){nz++;nonzero++}
  const a=Math.min(1,N+.56*A);mx=Math.max(mx,a);maxAction=Math.max(maxAction,a)
  airborne+=!!p.airborne;wet+=oceanDepth(p.x,p.z)>.002;rows++
 }
 sample(0)
 for(const [i,row]of tape.rows.entries()){
  g.step(1/120,row.command)
  const p=g.player,s=row.state,actual={x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:p.dynamics.yawRate,s:p.s,owner:chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,hits:g.hits,closePasses:p.closePasses}
  for(const [k,v]of Object.entries(actual)){assert.equal(v,s[k],label+' tick '+(i+1)+' '+k);numeric++}
  assert(!row.command.nitro)
  sample(i+1)
 }
 fs.writeFileSync(join(out,label+'.action.f64le'),action)
 result.push({label,ticks:n,rows:n+1,sourceTapeSHA:pin,actionSHA:sha(action),nonzero:nz,airborne,wet,maxAction:mx})
 console.log('SHOAL_ACTUAL_SOURCE_ACTION_ROUTE',JSON.stringify(result.at(-1)))
}
assert(rows===63055&&numeric===63051*14)
const metadata={sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',rows,numeric,nonzero,maxAction,flowSource:0,sourceFlowProof:true,routes:result}
fs.writeFileSync(join(out,'source-action-history.json'),JSON.stringify(metadata,null,2))
console.log('SHOAL_ACTUAL_SOURCE_ACTION_PASS',JSON.stringify(metadata))
