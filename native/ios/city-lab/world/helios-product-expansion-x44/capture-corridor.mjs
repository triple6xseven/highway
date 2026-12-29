// Fixed real controls from the existing original 133 travel start, until
// the unchanged 17m prewarm footprint meets the unqualified wrap edge.
// No player pose injection and no native source response in the oracle.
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
const original=resolve(here,'../vehicle-session/tests/generate-session-oracle.mjs'),bytes=await readFile(original)
assert.equal(createHash('sha256').update(bytes).digest('hex'),'86b52a077920e09f32b268b84c065d110b9c167819d1142815096c67fe79b2ef')
const prefix=bytes.toString().split(' const starts=')[0]
assert(prefix.includes('function snapshot(g,ticks)'))
const p=prefix.replace(/from '(\.\.\/[^']+)'/g,(_m,f)=>"from '"+pathToFileURL(resolve(dirname(original),f)).href+"'")
 .replace("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+JSON.stringify(resolve(here,'../../../../../')+'/'))
const tail=`
 const {x,z}=blocks.chunks[133],g=city({x:x-56,z,azimuth:0}),rows=[],initial=snapshot(g,0)
 const footprint=(p,r)=>[...new Set([-r,r].flatMap(dx=>[-r,r].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)
 const sealed=[126,127,128,129,130,131,132,133]
 for(let i=1;i<=3500;i++){
   const before=footprint(g.player,17)
   if(!before.every(id=>sealed.includes(id)))break
   const raw={throttle:.4,brake:0,steer:i<=170?-1:0,handbrake:0,nitro:false}
   g.step(dt,raw);rows.push({command:raw,expected:snapshot(g,i)})
 }
 assert(rows.length>2400&&rows.length<2498)
 assert.deepEqual(footprint(g.player,17),[126,143])
 assert.deepEqual(footprint(g.player,9),[126])
 assert.equal(blocks.chunkIndex(g.player.x,g.player.z),126)
 assert.deepEqual([...new Set(rows.map(r=>blocks.chunkIndex(r.expected.pose.body.x,r.expected.pose.body.z)))],[133,132,131,130,129,128,127,126])
 assert.equal(g.hits,0)
 const last=rows.at(-1),boundary={tick:rows.length+1,x:g.player.x,z:g.player.z,needed9:footprint(g.player,9),warm17:footprint(g.player,17)}
 const trace={name:'asterionCorridor',start:'helios133',initial,rows,blocked:null}
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces:[trace],probes:[],contactKinds:[],boundary})+'\\n',{flag:'wx'})
 console.log('X44_SOURCE_CORRIDOR',JSON.stringify(boundary),last.expected.source)
 }finally{await rm(work,{recursive:true,force:true})}
`
const tmp=await mkdtemp(join(tmpdir(),'x44-corridor-source-'))
try{
 const script=join(tmp,'capture.mjs')
 await writeFile(script,p+tail)
 execFileSync(process.execPath,[script,resolve(out),'--recover'],{stdio:'inherit'})
 const digest=createHash('sha256').update(await readFile(out)).digest('hex')
 console.log('X44_SOURCE_CORRIDOR_SHA',digest)
}finally{await rm(tmp,{recursive:true,force:true})}
