// Is the proposed 13-tile physical set CLOSED under original Recover queries?
// Host-only geometric survey. Inputs are positions, not claimed driven traces.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createRecoveryWitness} from '../../world/vehicle-checkpoint/tests/checkpoint-witnesses.mjs'

const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const args=process.argv.slice(2)
assert(args.length===0 || (args.length===2 && args[0]==='--write-oracle'), 'usage: [--write-oracle NEW_PATH]')
const rows=args.length ? [] : null
const work=await mkdtemp(join(tmpdir(),'x36-recovery-domain-'))
const ids=[133,134,135,136,151,154,169,170,171,187,188,189,190], domain=new Set(ids)
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths)
 execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href)
 const [drive,blocks,atlas,rampWalls]=await Promise.all(['city/drive','city/blocks','city/atlas','city/ramp-walls'].map(load))
 const city=new drive.City(668,31,'sport')
 assert.equal(city.match,null);city.recovery=null
 const {selection,sourceRamps}=createRecoveryWitness({drive,blocks,atlas,rampWalls})
 const stats={queries:0,poses:0,within:0,outsideCenter:0,outsideGradientOnly:0,
              targetOutside:0,insideTargetUsesOutside:0,needsMoreThanFour:0}
 let example=null
 for(const id of ids){
   const x0=id%18*atlas.block-atlas.half,z0=Math.floor(id/18)*atlas.block-atlas.half
   assert.equal(blocks.chunkIndex(x0,z0),id)
   for(const margin of [2.7,3.6]){
     for(const r of sourceRamps){
       const ax=r.x-r.w/2-margin,bx=r.x+r.w/2+margin
       const a=r.z+r.dir*(-0.07-margin),b=r.z+r.dir*(r.d+margin)
       assert(bx<x0||ax>x0+atlas.block||Math.max(a,b)<z0||Math.min(a,b)>z0+atlas.block,
         'intersects source ramp negative broad phase: '+r.name+' @ '+id)
     }
   }
   for(const x of [x0,x0+atlas.block]){
     const v=Math.round(x/atlas.block)*atlas.block
     assert(v!==-atlas.district && Math.abs(v+atlas.district)>atlas.block)
     assert(Math.abs(atlas.wrap(x+atlas.district))>=atlas.block*1.5)
   }
   for(const dx of [.25,5.25,59.75,60.25,114.75,119.75])
     for(const dz of [.25,5.25,59.75,60.25,114.75,119.75])
       for(const azimuth of [0,-Math.PI/2,Math.PI,Math.PI/4]){
         Object.assign(city.player,{x:x0+dx,z:z0+dz,azimuth})
         const result=selection(city) // compares trace to UNMODIFIED actual result
         stats.poses++;stats.queries+=result.queries.length
         const refs=result.queries.flatMap(q=>q.refs),missing=refs.filter(v=>!domain.has(v.id))
         const target=result.point?blocks.chunkIndex(result.point.x,result.point.z):null
         rows?.push({id,x:city.player.x,z:city.player.z,azimuth,sourcePoint:result.point,
           checks:result.queries.map(q=>({x:q.x,z:q.z,reason:q.reason,refs:q.refs})),
           required:[...new Set([id,...refs.map(r=>r.id)])].sort((a,b)=>a-b)})
         if(target!==null && !domain.has(target))stats.targetOutside++
         if(new Set([id,...refs.map(r=>r.id)]).size>4)stats.needsMoreThanFour++
         if(!missing.length)stats.within++
         else {
           if(missing.some(v=>v.kind==='center'))stats.outsideCenter++
           else stats.outsideGradientOnly++
           if(target!==null&&domain.has(target)){
             stats.insideTargetUsesOutside++
             if(!example && missing.every(v=>v.kind==='gradient'))example={id,x:city.player.x,z:city.player.z,azimuth,target,firstMissing:missing[0]}
           }
         }
       }
 }
 // Negative controls: the two excluded neighbours are not interchangeable
 // with a rectangular domain merely because they touch a certified tile.
 const r=atlas.ramps.find(o=>o.name==='Sunrise')
 for(const [x,id] of [[-.25,152],[6,153]]){
   assert.equal(blocks.chunkIndex(x,-60),id);assert(!domain.has(id))
   assert.equal(rampWalls.rampBlocksStop(x,-60,r.base),true)
 }
 assert.deepEqual(stats,{queries:2652,poses:1872,within:758,outsideCenter:540,outsideGradientOnly:574,
                         targetOutside:420,insideTargetUsesOutside:694,needsMoreThanFour:0})
 assert.deepEqual(example,{id:133,x:-239.75,z:-239.75,azimuth:0,target:133,
                           firstMissing:{x:-241,z:-239.75,id:132,kind:'gradient'}})
 if(rows)await writeFile(args[1],JSON.stringify({schema:1,sourceRevision:pin,sourceTree:tree,ids,stats,rows})+'\n',{flag:'wx'})
 console.log('X36_RECOVER_SOURCE_CLOSURE',JSON.stringify({stats,example,rampRectangles:ids.length*sourceRamps.length*2}))
}finally{await rm(work,{recursive:true,force:true})}
