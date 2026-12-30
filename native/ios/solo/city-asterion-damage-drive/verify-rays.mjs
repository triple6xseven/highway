import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const [root,source,log]=process.argv.slice(2)
assert(root&&source&&log)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'damage-drive-rays-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths)
 execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const {boomLength}=await import(pathToFileURL(join(work,'src/city/walls.js')).href)
 const witness=JSON.parse(await readFile(source,'utf8'))
 assert.equal(witness.sourceRevision,pin);assert.equal(witness.sourceTree,tree)
 const seen=new Map(),routes=new Map(witness.traces.map(t=>[t.name,t])),counts={intact:0,broken:0,shortened:0},lines=(await readFile(log,'utf8')).split('\n')
 let compared=0,maxError=0
 for(const line of lines){
  if(!line.startsWith('ASHLEY_DAMAGE_DRIVE_RAY '))continue
  const [,name,rawTick,...words]=line.split(' '),t=routes.get(name),tick=Number(rawTick)
  assert(t&&Number.isInteger(tick)&&tick>=0&&tick<=t.rows.length&&words.length===8)
  const [x,z,sn,cs,y,rise,length,actual]=words.map(Number)
  assert([x,z,sn,cs,y,rise,length,actual].every(Number.isFinite))
  const row=tick?t.rows[tick-1]:null,pose=(row?.expected??t.initial).pose.body
  assert(Math.abs(x-pose.x)<2e-10&&Math.abs(z-pose.z)<2e-10)
  const shelters=[];if(row?.shelter)shelters[3]=row.shelter
  const want=boomLength({x,z},sn,cs,y,rise,length,shelters),error=Math.abs(want-actual)
  assert(error<=2e-10,`${name}/${tick} real source boom ${want} vs ${actual}`)
  maxError=Math.max(error,maxError);compared++;counts[row?.shelter?'broken':'intact']++
  if(want<length)counts.shortened++
  const key=name+':'+tick,n=(seen.get(key)??0)+1;assert(n<=2);seen.set(key,n)
 }
 assert.equal(seen.size,1412);assert(compared>=1412&&counts.intact>0&&counts.broken>0)
 console.log('ASHLEY_DAMAGE_DRIVE_RAY_PASS frames='+seen.size+' rays='+compared+' intact='+counts.intact+' broken='+counts.broken+' shortened='+counts.shortened+' maxError='+maxError)
}finally{await rm(work,{recursive:true,force:true})}
