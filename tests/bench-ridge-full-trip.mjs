import {resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
if(process.argv[2]==='--child'){
const at=rel=>import(pathToFileURL(resolve(process.argv[3],rel)))
const [{City},{climbs},{downhillPilot}]=await Promise.all([at('src/city/drive.js'),at('src/city/climbs.js'),at('tests/downhill-pilot.js')])
function drive(index,prime){
 const city=new City(668,1,'sport'),p=city.player
 let t=performance.now(),used=process.cpuUsage()
 city.startRidge(climbs[index],1)
 let cold=performance.now()-t
 const store=new Float64Array(28000*10),marks=[]
 let n=0
 t=performance.now()
 let before=t
 for(;n<(prime?4000:28000)&&p.ridge;n++){
   city.step(1/120,downhillPilot(city,14))
   const i=n*10
   store[i]=p.x;store[i+1]=p.z;store[i+2]=p.climb;store[i+3]=p.azimuth;store[i+4]=p.v;store[i+5]=p.altitude;store[i+6]=p.roll;store[i+7]=p.strut;store[i+8]=city.hits;store[i+9]=p.ridge
   if((n&3)===3){let now=performance.now();marks.push(now-before);before=now}
 }
 const wall=performance.now()-t,delta=process.cpuUsage(used)
 marks.sort((a,b)=>a-b)
 const digest=createHash('sha256').update(Buffer.from(store.buffer,0,n*10*8)).digest('hex')
 return {n,hits:city.hits,ridge:p.ridge,digest,cold,wall,all:cold+wall,cpu:(delta.user+delta.system)/1000,p99:marks[Math.floor(.99*marks.length)],peak:marks.at(-1)}
}
drive(2,true);drive(7,true);console.log(JSON.stringify(drive(4,false)))
}else{
assert(process.argv.length===4,'Usage: node tests/bench-ridge-full-trip.mjs BASELINE CHECKOUT')
const trees=process.argv.slice(2).map(p=>resolve(p)),data=[[],[]]
for(let i=0;i<9;i++)for(const j of i%2?[1,0]:[0,1]){
 const r=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--child',trees[j]],{encoding:'utf8'}))
 assert.equal(r.hits,0);assert.equal(r.ridge,0)
 if(data[0].length){assert.equal(r.n,data[0][0].n);assert.equal(r.digest,data[0][0].digest)}
 data[j].push(r)
}
console.log(JSON.stringify(data.map(rows=>({n:rows[0].n,digest:rows[0].digest,...Object.fromEntries(['cold','wall','all','cpu','p99','peak'].map(key=>[key,rows.map(r=>r[key]).sort((a,b)=>a-b)[4]]))}))))
}
