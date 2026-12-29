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
const repo=resolve(here,'../../../../../'),rev=(p)=>execFileSync('git',['-C',repo,'rev-parse',p],{encoding:'utf8'}).trim()
const tuning='2bb35b1ea71b80acae63d5effbf8e616adc08274',cityPin='9c9b6057e748332cb172de3b7a96a4158debb9c6'
assert.equal(rev(tuning+':src/physics'),'c0de905d5ecb94e35fbe6d7c54715f007eb886bc')
assert.equal(rev(cityPin+':src/physics'),rev(tuning+':src/physics'))
assert.equal(rev(cityPin+':src/collection.js'),rev(tuning+':src/collection.js'))
const original=resolve(here,'../vehicle-session/tests/generate-session-oracle.mjs')
const bytes=await readFile(original)
assert.equal(createHash('sha256').update(bytes).digest('hex'),'86b52a077920e09f32b268b84c065d110b9c167819d1142815096c67fe79b2ef')
const prefix=bytes.toString().split(' const starts=')[0]
assert(prefix.includes('function snapshot(g,ticks)'))
const p=prefix.replace('function city(start){const g=new drive.City(668,31,\'sport\');','function city(start,tune=null,vehicle=31){const g=new drive.City(668,vehicle,\'sport\',tune);').replace(/from '(\.\.\/[^']+)'/g,(_m,f)=>"from '"+pathToFileURL(resolve(dirname(original),f)).href+"'")
 .replace("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+JSON.stringify(resolve(here,'../../../../../')+'/'))
const tail=`
 // Actual source garage profiles. No tuning calls during any drive.
 const setups=[],traces=[]
 const cases=[['stock',null],['street',{version:1,preset:'street'}],['drift',{version:1,preset:'drift'}],['grip',{version:1,preset:'grip'}],['highway',{version:1,preset:'highway'}],['raw',{version:2,preset:'zxc-raw'}],['hardware',{version:2,preset:'street',parts:{engine:3,compound:'drift',weight:2},advanced:{frontResponse:15}}]]
 const profiles=await load('physics/profiles'),base=profiles.getSetup(31,null),allowed=['balance','brakeBias','diff','lock','finalDrive','stiffness','damping']
 const recipe=i=>({throttle:i<120?.65:i<220?.4:0,brake:i>=220?.65:0,steer:i>=35&&i<85?.10:i>=100&&i<155?-.08:0,handbrake:0,nitro:i>=100&&i<180})
 for(const [name,tune] of cases){
   const g=city(null,tune),changed=[...new Set([...Object.keys(g.setup),...Object.keys(base)])].filter(k=>JSON.stringify(g.setup[k])!==JSON.stringify(base[k])).sort()
   assert.deepEqual(g.setup,profiles.getSetup(31,tune));assert(g.handling==='sport')
   if(['stock','street'].includes(name)){assert.equal(changed.length,0);assert(g.surface.driverSport)}
   if(['drift','grip','highway'].includes(name)){assert.deepEqual(changed,[...allowed].sort());assert(g.surface.driverSport);assert(g.setup.splitDrift)}
   if(name==='raw'){assert(!g.surface.driverSport);assert(!g.setup.splitDrift);assert.deepEqual(changed,['drift','splitDrift'])}
   setups.push({name,vehicle:31,revision:setups.length+1,selection:tune,normalized:g.tune,setup:g.setup,changed,driverSport:g.surface.driverSport,roadVersion:g.surface.version})
   // Named presets include two complete original Stage corridors plus
   // a real traffic impact route with the same physical geometry.
   const families=['stock','street','drift','grip','highway'].includes(name)?['helios134','trafficWestTruck','towerGraded','orbital']:['orbital']
   for(const start of families){
     const opened=start==='helios134'?{x:blocks.chunks[134].x-56,z:blocks.chunks[134].z,azimuth:0}:start==='trafficWestTruck'?{x:-85,z:105,azimuth:-Math.PI/2}:start==='towerGraded'?{x:-108.76226019638125,z:69.32498697794239,azimuth:Math.PI/2}:null
     const g=city(opened,tune),initial=snapshot(g,0),rows=[]
     const count=start==='helios134'?600:start==='trafficWestTruck'?480:['raw','hardware'].includes(name)?120:260
     for(let i=0;i<count;i++){
       const raw=start==='helios134'?{throttle:i<300?.4:0,brake:i>=300?.85:0,steer:i<300?-1:0,handbrake:0,nitro:false}:start==='trafficWestTruck'?{throttle:.55,brake:0,steer:0,handbrake:0,nitro:false}:start==='towerGraded'?{throttle:.65,brake:0,steer:0,handbrake:0,nitro:false}:recipe(i)
       g.step(dt,raw);rows.push({command:raw,expected:snapshot(g,i+1)})
     }
     const end=rows.at(-1).expected
     console.log('X44_SOURCE',name,start,count,'source state',end.pose.body.x,end.pose.body.z,'speed',end.pose.body.v,'hits',end.source.hits,end.source.streetHits,'NPC',end.trafficHistory.destroyed,'RawSport',g.surface.driverSport)
     traces.push({name:name+'-'+start,preset:name,start,initial,rows,blocked:null})
   }
 }
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,tuningRevision:'2bb35b1ea71b80acae63d5effbf8e616adc08274',setups,traces,probes:[],contactKinds:[]})+'\\n',{flag:'wx'})
 }finally{await rm(work,{recursive:true,force:true})}
`
const tmp=await mkdtemp(join(tmpdir(),'x44-tuning-source-'))
try{
 const script=join(tmp,'capture.mjs')
 await writeFile(script,p+tail)
 execFileSync(process.execPath,[script,resolve(out),'--recover'],{stdio:'inherit'})
}finally{await rm(tmp,{recursive:true,force:true})}
