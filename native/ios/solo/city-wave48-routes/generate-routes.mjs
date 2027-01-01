// Exact original source digital route witnesses from the default Orbital constructor.
// Real City.step and HUD-representable pedals/arrows; no injected pose, reset, travel, flight or unqualified prop contact.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [repo,oldFile,newFile,out]=process.argv.slice(2),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';assert(process.version==='v24.24.0'&&process.argv.length===6)
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',pin+':src'),tree)
const [oldBytes,newBytes]=await Promise.all([readFile(oldFile),readFile(newFile)]);assert.equal(createHash('sha256').update(oldBytes).digest('hex'),'3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69');assert.equal(createHash('sha256').update(newBytes).digest('hex'),'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949')
const oldScope=new Set(JSON.parse(oldBytes).tiles.map(t=>t.id)),newScope=new Set(JSON.parse(newBytes).tiles.map(t=>t.id));assert.equal(oldScope.size,41);assert.equal(newScope.size,48)
const work=await mkdtemp(join(tmpdir(),'hwy-wave48-original-'));const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p)),load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{chunkIndex}=await load('city/blocks'),{street,districtName,mapDistrict}=await load('city/atlas')
 const common={limit:11000,damp:.22,margin:.8,dead:.035,cruise:12,turn:6,slowDist:15}
 const plans=[
  {label:'east-clean',owners:[189,190,191,173,155,137],expect:4170,oldRefusal:1890,target:137,traffic:[],settings:{...common,turn:8,cruise:16,legs:[{dir:'east',lane:120.8,end:241},{dir:'north',lane:245,end:-150}]}},
  {label:'south206',owners:[189,188,206],expect:null,oldRefusal:2074,target:206,traffic:[],settings:{...common,turn:8,cruise:15,legs:[{dir:'west',lane:125,end:-110},{dir:'south',lane:-115.5,end:262}]}},
  {label:'south208209',owners:[189,190,208,209],expect:4242,oldRefusal:2674,target:209,traffic:[],settings:{...common,turn:7,legs:[{dir:'east',lane:123,end:222},{dir:'south',lane:232.5,end:239.5},{dir:'east',lane:242.5,end:270}]}},
  {label:'east-traffic',owners:[189,190,191,173,155,137],expect:5478,oldRefusal:2452,target:137,traffic:[2616,2894],settings:{...common,legs:[{dir:'east',lane:123,end:241.5},{dir:'north',lane:243,end:-150}]}}
 ]
 const halo=p=>[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b),wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));const look=15
 function route(plan){
  const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics
  assert(p.x===0&&p.z===127&&p.azimuth===0&&p.s===0&&p.v===0&&g.setup.name==='ZXC mobile')
  let phase=0,owners=[189],first={},oldRefusal=0,oldMissing=[],rows=[],entries=[],maxRoad=0,recovery,initialWarp=g.warps,peak=0,trafficTicks=[],oldTraffic=0,roadTicks=0
  const settings=plan.settings,legs=settings.legs,guide=(dir,lane)=>dir==='east'?Math.atan2(look,-(lane-p.z)):dir==='west'?Math.atan2(-look,-(lane-p.z)):dir==='north'?Math.atan2(lane-p.x,look):Math.atan2(lane-p.x,-look)
  for(let n=0;n<settings.limit;n++){
   const need=halo(p);if(!oldRefusal&&need.some(t=>!oldScope.has(t))){oldRefusal=n+1;oldMissing=need.filter(t=>!oldScope.has(t))}
   assert(need.every(t=>newScope.has(t))&&need.length<=4,`${plan.label} unqualified halo at ${n+1}`)
   const l=legs[phase],coord=l.dir==='east'||l.dir==='west'?p.x:p.z,increasing=l.dir==='east'||l.dir==='south'
   if(phase<legs.length-1&&(increasing?coord>=l.end:coord<=l.end)){entries.push({phase,tick:n,x:p.x,z:p.z,a:p.azimuth,v:p.v});phase++}
   const current=legs[phase],c=current.dir==='east'||current.dir==='west'?p.x:p.z,near=phase<legs.length-1&&Math.abs(current.end-c)<settings.slowDist
   const theta=guide(current.dir,current.lane),angle=wrapAngle(theta-p.azimuth),control=angle-settings.damp*d.yawRate,target=near||Math.abs(angle)>.3?settings.turn:settings.cruise
   const command={throttle:p.v<target?.4:0,brake:p.v>target+settings.margin?.4:0,steer:Math.abs(control)>settings.dead?Math.sign(control):0,handbrake:0,nitro:false}
   g.step(1/120,command)
   const id=chunkIndex(p.x,p.z);if(owners.at(-1)!==id){owners.push(id);first[id]??=n+1}
   peak=Math.max(peak,p.v);const roadDistance=street(p.x,p.z);maxRoad=Math.max(maxRoad,roadDistance);if(roadDistance<8)roadTicks++
   assert(!p.airborne&&!p.ridge&&p.loose===0&&!g.ground.structure&&!g.ground.ramp&&d.bankRate===0&&d.endRate===0&&g.hits===0&&g.streets.total===0&&g.warps===initialWarp&&!p.reverse,`${plan.label} source gate at ${n+1}`)
   if(g.trafficFlow.destroyed!==oldTraffic){assert(g.trafficFlow.destroyed===oldTraffic+1);oldTraffic=g.trafficFlow.destroyed;trafficTicks.push(n+1);assert(plan.traffic.includes(n+1),`${plan.label} unplanned source traffic contact`)}
   rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:id,gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance,district:districtName(p.x,p.z),zone:mapDistrict(p.x,p.z)}})
   if(phase===legs.length-1){const final=legs.at(-1),q=final.dir==='east'||final.dir==='west'?p.x:p.z,passed=final.dir==='east'||final.dir==='south'?q>=final.end:q<=final.end
    if(passed){recovery=g.recoveryPoint();if(recovery&&plan.target===chunkIndex(recovery.x,recovery.z)&&id===plan.target&&plan.owners.every(t=>owners.includes(t)))break}
   }
  }
  assert.deepEqual(owners,plan.owners);assert.equal(oldRefusal,plan.oldRefusal);assert(oldMissing.length>0&&recovery&&chunkIndex(recovery.x,recovery.z)===plan.target)
  assert.deepEqual(trafficTicks,plan.traffic);if(plan.expect)assert.equal(rows.length,plan.expect)
  const delta=Math.hypot(p.x-recovery.x,p.z-recovery.z);assert(delta>8&&delta<24,`${plan.label} nontrivial cached Recover distance ${delta}`)
  const result={sourceRevision:pin,sourceTree:tree,sourceNoTravel:true,label:plan.label,settings,spawn:{x:0,z:127,azimuth:0,s:0},owners,first,oldRefusal,oldMissing,target:plan.target,entries,peak,maxRoad,roadTicks,trafficTicks,recovery:{x:recovery.x,z:recovery.z,azimuth:recovery.azimuth,s:recovery.s},recoverOwner:plan.target,recoveryDelta:delta,rows}
  console.log('WAVE48_ORIGINAL_DIGITAL',JSON.stringify({label:plan.label,ticks:rows.length,owners,first,oldRefusal,oldMissing,roadTicks,trafficTicks,recovery:result.recovery,delta,final:[p.x,p.z],sourceNoTravel:true}));return result
 }
 await mkdir(out,{recursive:true})
 for(const plan of plans){const result=route(plan),data=JSON.stringify(result)+'\n';await writeFile(join(out,plan.label+'.json'),data,{flag:'wx'});console.log('WAVE48_TAPE_SHA',plan.label,createHash('sha256').update(data).digest('hex'))}
}finally{await rm(work,{recursive:true,force:true})}
