import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [repo,oldFile,newFile,houseFile]=process.argv.slice(2).map(p=>resolve(p))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim()
assert.equal(process.versions.node,'24.24.0')
assert.equal(git('rev-parse',pin+':src'),tree)
const old=JSON.parse(await readFile(oldFile))
for(const [file,kind] of [[newFile,"route"],[houseFile,"house"]]){
 const rows=JSON.parse(await readFile(file))
assert.equal(old.length,1490)
assert.equal(rows.length,kind==='house'?2190:2003)
assert.deepEqual(rows.slice(0,old.length),old,"prior exact original committed prefix")
const temp=await mkdtemp(join(tmpdir(),'hwy-exit205-replay-'))
try{
 const tar=join(temp,'source.tar');git('archive','-o',tar,pin,'src')
 execFileSync('tar',['-xf',tar,'-C',temp]);await writeFile(join(temp,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(temp,'src',n+'.js')).href)
 const [{City},{setWeather},{chunkIndex},{heliosPools}]=await Promise.all(['city/drive','conditions','city/blocks','city/helios-pools'].map(load))
 const g=new City(668,31,'sport');setWeather(g,'clear')
 const p=g.player,d=p.dynamics
 assert.equal(p.x,0);assert.equal(p.z,127);assert.equal(p.azimuth,0)
 let owners=[chunkIndex(p.x,p.z)],first205=0,ticks205=0,max=0,exact=0,words=0
 for(let i=0;i<rows.length;i++){
  const r=rows[i],q=r.state;g.step(1/120,r.command)
  const owner=chunkIndex(p.x,p.z),s=g.ground.structure
  if(kind==='house' && i===rows.length-1){assert.equal(owner,205);assert.equal(g.hits,q.hits);assert(g.hits>old.at(-1).state.hits)}
  if(owner!==owners.at(-1))owners.push(owner)
  if(owner===205){ticks205++;if(!first205)first205=i+1}
  const ground=s?(Number.isInteger(s.serial)?(s.mouthRail?'rail:':'solid:')+s.serial:'pool:'+heliosPools.indexOf(s)):'terrain'
  assert(!p.airborne&&!p.ridge,"candidate may not fake unsupported air/ridge")
  assert.equal(q.owner,owner);assert.equal(q.ground,ground);assert.equal(q.gear,p.gear);assert.equal(q.reverse,!!p.reverse)
  assert.equal(q.hits,g.hits);assert.equal(q.streetTotal,g.streets.total)
  assert.deepEqual(q.streetActive,[...g.streets.active.keys()]);assert.equal(q.trafficDestroyed,g.trafficFlow.destroyed)
  const values={x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s}
  for(const [k,v] of Object.entries(values)){
   let e=Math.abs(v-q[k]);max=Math.max(max,e);words++;if(v===q[k])exact++
   assert(e<=Math.max(2e-12,Math.abs(v)*2e-13),`actual original SW tick ${i+1} ${k} error ${e}`)
  }
 }
 assert.equal(first205,kind==='house'?1668:1587);assert.equal(ticks205,kind==='house'?523:417);assert.deepEqual(owners,[189,188,187,205]);assert.equal(max,0);assert.equal(exact,words)
 console.log('ASHLEY_EXIT205_ACTUAL_SOURCE_PASS',JSON.stringify({kind,oldTicks:old.length,newTicks:rows.length,owners,first205,ticks205,words,exact,max,x:p.x,z:p.z,hits:g.hits,priorPrefixIdentical:true,noTeleport:true,activation:false,physicalDevice:false}))
}finally{await rm(temp,{recursive:true,force:true})}
}
