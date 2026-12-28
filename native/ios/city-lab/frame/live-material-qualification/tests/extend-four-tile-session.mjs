// Preserve the historical original physics fixture byte-for-byte; add a
// second raw-command trace which genuinely continues the same east seam.
// No injected native state, artificial geometry, new physics or replay time.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const [input,output]=process.argv.slice(2);assert(input&&output&&process.argv.length===4)
const source=JSON.parse(await readFile(input));assert.equal(source.sourceRevision,pin);assert.equal(source.sourceTree,tree);assert.equal(git('rev-parse',pin+':src'),tree)
const east=source.traces.find(t=>t.name==='east-seam');assert.equal(east.rows.length,400);assert.equal(east.start,'eastSeam');assert.equal(east.blocked,null)
const work=await mkdtemp(join(tmpdir(),'source-four-tile-continuation-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work])
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [drive,blocks,conditions,walls,burnout]=await Promise.all(['src/city/drive.js','src/city/blocks.js','src/conditions.js','src/city/walls.js','src/physics/burnout.js'].map(load))
 // Reuse the exact existing independent source receipt serializer, not a
 // parallel native state extractor, and refuse a changed extraction source.
 // X24 added independent traffic/Recover modes to the working-tree
 // exporter, including a different serializer's lexical environment.
 // This legacy four-tile witness must still execute the EXACT reviewed
 // historical serializer, not a local replacement, retagged exporter or
 // new mode. Keep the existing hash AND all initial/row identity checks.
 const historical='639b6b61391acd40fee18a27c89dfce8ce0398e8:native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs'
 const exporter=execFileSync('git',['-C',root,'show',historical],{encoding:'utf8'})
 assert.equal(createHash('sha256').update(exporter).digest('hex'),'2aa139d563666805b39b3de4cec082afac086d6391ec0c6a9de1647c3221250d')
 const start=exporter.indexOf(' const state='),end=exporter.indexOf(' const starts=',start);assert(start>=0&&end>start)
 const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');assert(g.travel('orbital',0,{x:-.5,z:116,azimuth:Math.PI/2}))
 const snapshot=new Function('assert','blocks','setup',exporter.slice(start,end)+';return snapshot;')(assert,blocks,g.setup)
 assert.equal(JSON.stringify(snapshot(g,0)),JSON.stringify(east.initial))
 const rows=[];let prior=blocks.chunkIndex(g.player.x,g.player.z),seams=0,reverse=0,stop=0
 const step=command=>{
   assert.equal(burnout.lineLock(g.player,g.player.dynamics,g.surface,command),0)
   g.step(1/120,command);const p=g.player,id=blocks.chunkIndex(p.x,p.z)
   assert([170,171,188,189].includes(id)&&!p.ridge&&!p.airborne&&p.airY===0&&p.airV===0&&g.streets.total===0&&g.hits===0&&g.traffic.length===0&&walls.bodyWallCandidates(p.x,p.z).length===0)
   assert(!p.tumbleRoll&&!p.tumblePitch&&!p.dynamics.bankRate&&!p.dynamics.endRate)
   if(prior!==id){seams++;prior=id}if(p.reverse)reverse++;if(p.v===0)stop++
   const receipt={command,expected:snapshot(g,rows.length+1)};rows.push(receipt);return receipt
 }
 for(const row of east.rows)assert.equal(JSON.stringify(step(row.command)),JSON.stringify(row))
 for(let i=0;i<1450;i++)step({throttle:i<80?.55:0,steer:0,brake:i>=80?.95:0,handbrake:0,nitro:false})
 assert.equal(rows.length,1850);assert.equal(seams,2);assert(reverse>900&&stop>0&&g.player.x<0)
 assert.equal(rows[400].expected.pose.body.x,45.880963051173794);assert.equal(rows[400].expected.pose.body.z,116.81521543825528)
 source.traces.push({name:'east-seam-four-tile',start:east.start,initial:east.initial,rows,blocked:null})
 await writeFile(output,JSON.stringify(source));console.log('CITY_FOUR_TILE_UNINTERRUPTED_ORIGINAL',JSON.stringify({ticks:rows.length,additional:1450,seams,reverse,stop,finalX:g.player.x,finalZ:g.player.z,source:pin}))
} finally {await rm(work,{recursive:true,force:true})}
