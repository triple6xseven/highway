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

 // Original existing X36 named starts, no invented state/teleport.
 const traces=[]
 for(const id of [134,135,133]){
   const {x,z}=blocks.chunks[id],start={x:x-56,z,azimuth:0}
   const g=city(start),initial=snapshot(g,0),rows=[]
   assert.equal(g.warps,1);assert.equal(g.time,0)
   assert.equal(blocks.chunkIndex(g.player.x,g.player.z),id)
   for(let i=1;i<=(id===133?1:600);i++){
     const raw={throttle:i<=300?.4:0,brake:i>300?.85:0,steer:i<=300?-1:0,handbrake:0,nitro:false}
     g.step(dt,raw);rows.push({command:raw,expected:snapshot(g,i)})
   }
   const ids=rows.map(r=>blocks.chunkIndex(r.expected.pose.body.x,r.expected.pose.body.z))
   if(id!==133){
     assert.deepEqual([...new Set(ids)],[id,id-1])
     assert.equal(ids.findIndex(a=>a!==id)+1,id===134?162:161)
   }
   traces.push({name:'helios'+id,start:'helios'+id,initial,rows,blocked:null})
   console.log('X38_SOURCE', id, rows.length, [...new Set(ids)], 'cross',ids.findIndex(a=>a!==id)+1)
 }
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[]})+'\\n',{flag:'wx'})
 }finally{await rm(work,{recursive:true,force:true})}
`
const tmp=await mkdtemp(join(tmpdir(),'x36-full-source-'))
try{
 const script=join(tmp,'capture.mjs')
 await writeFile(script,p+tail)
 execFileSync(process.execPath,[script,resolve(out),'--recover'],{stdio:'inherit'})
}finally{await rm(tmp,{recursive:true,force:true})}
