// Exact original 133 west-crossing, with separately replayed read-only
// source observers. No recorded value drives the game.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url)),[oracle,observations]=process.argv.slice(2)
assert(oracle&&observations&&process.argv.length===4)
assert.equal(process.version,'v24.24.0')
assert.equal(process.platform+' '+process.arch+' '+process.versions.v8,'linux x64 13.6.233.17-node.66')
const original=resolve(here,'../vehicle-session/tests/generate-session-oracle.mjs'),bytes=await readFile(original)
const hash=v=>createHash('sha256').update(v).digest('hex')
assert.equal(hash(bytes),'86b52a077920e09f32b268b84c065d110b9c167819d1142815096c67fe79b2ef')
const prefix=bytes.toString().split(' const starts=')[0]
assert(prefix.includes('function snapshot(g,ticks)'))
let p=prefix.replace(/from '(\.\.\/[^']+)'/g,(_m,f)=>"from '"+pathToFileURL(resolve(dirname(original),f)).href+"'")
 .replace("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+JSON.stringify(resolve(here,'../../../../../')+'/'))
const anchor=' const [drive,blocks,conditions,burnout,walls,streetPlan,footprints,atlas]=await Promise.all('
assert.equal(p.split(anchor).length,2)
const patch=`
 if(process.env.X41_OBSERVE==='1'){
   async function observeModule(name,changes){
     const path=join(work,'src/city',name+'.js');let s=await readFile(path,'utf8')
     for(const [a,b] of changes){assert.equal(s.split(a).length,2,'source observer '+name);s=s.replace(a,a+b)}
     await writeFile(path,s)
   }
   await observeModule('drive',[
     ['  const forward=elevation(p.x+dx,p.z+dz),back=elevation(p.x-dx,p.z-dz)',
      '\\n  globalThis.__x41?.load(p.x,p.z,span,p.x+dx,p.z+dz,forward,p.x-dx,p.z-dz,back)'],
     ['    const next=p.ridge?roadFloor(p,this.future):floorAt(p.x,p.z,p.altitude,this.future,this.streets.shelters)',
      '\\n    if(!p.ridge)globalThis.__x41?.floor(p.x,p.z,p.altitude,next)']
   ])
   await observeModule('curbs',[
     ['      const h=curbHeight(wx,wz)+(p.loose?ripple(wx,wz)*p.loose:0)',
      '\\n      globalThis.__x41?.curb(p.x,p.z,wx,wz,h,i,p.loose)']
   ])
   await observeModule('walls',[
     ['export function walls(game,previousY,nearby=bodyWallCandidates(game.player.x,game.player.z)){',
      '\\n  globalThis.__x41?.wall(game.player.x,game.player.z,game.player.altitude,nearby)']
   ])
   // Observe the actual candidate iterator, not a reconstruction of its bins.
   const path=join(work,'src/city/street.js');let s=await readFile(path,'utf8')
   const a='    for(const o of contactsAt(p.x,p.z)){';assert.equal(s.split(a).length,2)
   s=s.replace(a,'    const candidates=contactsAt(p.x,p.z);globalThis.__x41?.street(p.x,p.z,candidates)\\n    for(const o of candidates){')
   await writeFile(path,s)
 }
`
p=p.replace(anchor,patch+anchor)
const tail=`
 const observed=process.env.X41_OBSERVE==='1',queryRows=[]
 let q=null
 if(observed)globalThis.__x41={
   load:(cx,cz,span,fx,fz,fh,bx,bz,bh)=>{if(q)q.load.push({cx,cz,span,fx,fz,fh,bx,bz,bh})},
   floor:(x,z,altitude,f)=>{if(q)q.floor.push({x,z,altitude,y:f.y,gx:f.gx,gz:f.gz,serial:f.structure?.serial??null,ramp:f.ramp?.name??null})},
   curb:(cx,cz,x,z,h,index,loose)=>{if(q)q.curb.push({cx,cz,x,z,h,index,loose})},
   wall:(x,z,altitude,items)=>{if(q)q.wall.push({x,z,altitude,ids:items.map(o=>o.serial)})},
   street:(x,z,items)=>{if(q)q.street.push({x,z,ids:items.map(o=>o.id)})}
 }
 const id=133,{x,z}=blocks.chunks[id],start={x:x-56,z,azimuth:0}
 const g=city(start),initial=snapshot(g,0),rows=[]
 assert.equal(g.warps,1);assert.equal(g.time,0)
 assert.equal(blocks.chunkIndex(g.player.x,g.player.z),id)
 for(let i=1;i<=600;i++){
   const raw={throttle:i<=300?.4:0,brake:i>300?.85:0,steer:i<=300?-1:0,handbrake:0,nitro:false}
   if(observed)q={tick:i,before:{x:g.player.x,z:g.player.z,owner:blocks.chunkIndex(g.player.x,g.player.z)},load:[],floor:[],curb:[],wall:[],street:[]}
   g.step(dt,raw);rows.push({command:raw,expected:snapshot(g,i)})
   if(observed){q.after={x:g.player.x,z:g.player.z,owner:blocks.chunkIndex(g.player.x,g.player.z)};queryRows.push(q);q=null}
 }
 const trace={name:'helios133',start:'helios133',initial,rows,blocked:null}
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces:[trace],probes:[],contactKinds:[]})+'\\n',{flag:'wx'})
 if(observed)await writeFile(process.env.X41_QUERY_FILE,JSON.stringify({pin,tree,queryRows})+'\\n',{flag:'wx'})
 }finally{await rm(work,{recursive:true,force:true})}
`
const tmp=await mkdtemp(join(tmpdir(),'x41-outer-source-'))
try{
 const script=join(tmp,'capture.mjs'),observed=join(tmp,'observed.json'),queryFile=join(tmp,'queries.json')
 await writeFile(script,p+tail)
 execFileSync(process.execPath,[script,resolve(oracle),'--recover'],{stdio:'inherit'})
 execFileSync(process.execPath,[script,observed,'--recover'],{stdio:'inherit',env:{...process.env,X41_OBSERVE:'1',X41_QUERY_FILE:queryFile}})
 const plain=await readFile(oracle),instrumented=await readFile(observed)
 assert.equal(hash(plain),hash(instrumented),'observers changed original complete route tape')
 const queries=JSON.parse(await readFile(queryFile)),rows=queries.queryRows
 const first=(fn)=>rows.find(fn)?.tick??null
 const owner=(x,z)=>Math.floor((x+1080)/120)+18*Math.floor((z+1080)/120)
 const foreign=(x,z)=>owner(x,z)===132
 const counts={ticks:rows.length,owners:[...new Set(rows.map(r=>r.after.owner))],
   firstForeignLoad:first(r=>r.load.some(v=>foreign(v.fx,v.fz)||foreign(v.bx,v.bz))),
   firstCenterGradientForeign:first(r=>r.floor.some(v=>v.serial===null&&owner(v.x,v.z)===133&&(foreign(v.x-1,v.z)||foreign(v.x+1,v.z)||foreign(v.x,v.z-1)||foreign(v.x,v.z+1)))),
   firstForeignCenter:first(r=>r.after.owner===132),firstForeignFloor:first(r=>r.floor.some(v=>foreign(v.x,v.z))),
   firstForeignCurb:first(r=>r.curb.some(v=>foreign(v.x,v.z))),
   firstForeignWall:first(r=>r.wall.some(v=>foreign(v.x,v.z))),firstForeignStreet:first(r=>r.street.some(v=>foreign(v.x,v.z))),
   firstForeignNonemptyWall:first(r=>r.wall.some(v=>foreign(v.x,v.z)&&v.ids.length)),firstForeignNonemptyStreet:first(r=>r.street.some(v=>foreign(v.x,v.z)&&v.ids.length)),
   loadProbes:rows.reduce((n,r)=>n+2*r.load.length,0),floorProbes:rows.reduce((n,r)=>n+r.floor.length,0),curbProbes:rows.reduce((n,r)=>n+r.curb.length,0)}
 assert.deepEqual(counts.owners,[133,132]);assert(counts.firstForeignLoad&&counts.firstForeignCenter&&counts.firstForeignLoad<counts.firstForeignCenter)
 assert(counts.firstForeignFloor&&counts.firstForeignWall&&counts.firstForeignStreet)
 assert(rows.every(r=>r.floor.every(v=>Number.isFinite(v.y)&&!v.ramp)))
 // Actual post-crossing effects, not merely broad-phase possibilities:
 // the source breaks foreign stone street object 2249 at tick 404.
 const tape=JSON.parse(plain).traces[0]
 assert.equal(tape.rows[402].expected.streetHistory.total,0)
 const strike=tape.rows[403].expected.streetHistory
 assert.equal(strike.total,1);assert.equal(strike.audio.id,2249);assert.equal(strike.audio.sound,'stone')
 assert.equal(tape.rows[116].expected.trafficHistory.destroyed,1)
 assert.equal(tape.rows[223].expected.trafficHistory.destroyed,2)
 assert.equal(first(r=>r.curb.some(v=>foreign(v.x,v.z)&&v.h>0)),320)
 console.log('X41_ORIGINAL_FOREIGN_EFFECTS street=2249@404 trafficStrikes=117,224 firstPositiveCurb=320')
 const data=JSON.stringify({...queries,counts})+'\n'
 await writeFile(observations,data,{flag:'wx'})
 console.log('X41_ORIGINAL_SOURCE_ROUTE',JSON.stringify({oracleSHA:hash(plain),observationsSHA:hash(data),...counts}))
}finally{await rm(tmp,{recursive:true,force:true})}
