// Reuse the existing independently qualified source capture schema, exact
// comparators and untouched original JS City; do not make a second game.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url)),out=process.argv[2]
assert(out&&process.argv.length===3)
assert.equal(process.version,'v24.24.0')
assert.equal(process.platform+' '+process.arch+' '+process.versions.v8,'linux x64 13.6.233.17-node.66')
const original=resolve(here,'../../world/vehicle-session/tests/generate-session-oracle.mjs')
const bytes=await readFile(original)
assert.equal(createHash('sha256').update(bytes).digest('hex'),'86b52a077920e09f32b268b84c065d110b9c167819d1142815096c67fe79b2ef')
const prefix=bytes.toString().split(' const starts=')[0]
assert(prefix.includes('function snapshot(g,ticks)'))
const p=prefix.replace(/from '(\.\.\/[^']+)'/g,(_m,f)=>"from '"+pathToFileURL(resolve(dirname(original),f)).href+"'")
 .replace("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+JSON.stringify(resolve(here,'../../../../../')+'/'))
const tail=`
 const starts=[133,134,135,136,151,154,190]
 const traces=[]
 const word=v=>{const a=new Float64Array([v]);return new BigUint64Array(a.buffer)[0].toString(16).padStart(16,'0')}
 const captureBits=g=>({azimuth:word(g.player.azimuth),yawRate:word(g.player.dynamics.yawRate),mx:word(g.player.mx),mz:word(g.player.mz),station:word(g.player.s),
   checkpoint:g.recovery?word(g.recovery.azimuth):null})
 for(const id of starts){
   const {x,z}=blocks.chunks[id],start={x:x+(x===180?56:-56),z,azimuth:0}
   const g=city(start),initial=snapshot(g,0),initialBits=captureBits(g),rows=[]
   assert.equal(g.warps,1);assert.equal(g.time,0)
   assert.equal(blocks.chunkIndex(g.player.x,g.player.z),id)
   assert.equal(g.player.v,0);assert.equal(g.player.ridge,0)
   const raw={throttle:.55,brake:0,steer:0,handbrake:0,nitro:false}
   for(let i=1;i<=240;i++){
     g.step(dt,raw);const expected=snapshot(g,i)
     assert.equal(blocks.chunkIndex(g.player.x,g.player.z),id)
     assert(!g.player.airborne&&!g.player.loose&&!g.player.prototype&&!g.player.ridge)
     rows.push({command:raw,expected,rawBits:captureBits(g)})
   }
   traces.push({name:'helios'+id,start:'helios'+id,initial,initialBits,rows,
                route:{id,start,raw,dt},blocked:null})
 }
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[]})+'\\n',{flag:'wx'})
 console.log('X36_FULL_SESSION_SOURCE',JSON.stringify(traces.map(t=>({name:t.name,ticks:t.rows.length,
  x:t.initial.pose.body.x,z:t.initial.pose.body.z,finalX:t.rows.at(-1).expected.pose.body.x,
  finalZ:t.rows.at(-1).expected.pose.body.z,streetHits:t.rows.at(-1).expected.streetHistory.total,
  wallHits:t.rows.at(-1).expected.wallHistory.gameHits,npcs:t.rows.at(-1).expected.trafficHistory.destroyed,
  point:t.rows.at(-1).expected.checkpointHistory.point,green:t.rows.at(-1).expected.greenStartHistory.count}))))
 }finally{await rm(work,{recursive:true,force:true})}
`
const tmp=await mkdtemp(join(tmpdir(),'x36-full-source-'))
try{
 const script=join(tmp,'capture.mjs')
 await writeFile(script,p+tail)
 execFileSync(process.execPath,[script,resolve(out),'--recover'],{stdio:'inherit'})
}finally{await rm(tmp,{recursive:true,force:true})}
