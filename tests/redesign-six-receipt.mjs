// Run from this checkout: node tests/redesign-six-receipt.mjs [checkout] [baseline.json]
// Generate the baseline by passing the earlier checkout and redirecting its
// stdout to a file. No browser, accounts or network requests are involved.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'

const root=resolve(process.argv[2]??'.')
const load=x=>import(pathToFileURL(resolve(root,x)).href)
const {City}=await load('src/city/drive.js')
const {climbs,crest,approach}=await load('src/city/climbs.js')
const {ridgePoint,validLocation,roadData}=await load('src/city/ridge-road.js')
const {angle,wrap,clamp}=await load('src/city/atlas.js')
const {Drift}=await load('src/drift.js')
const {selectPass,passes,tougeCourse,mountainSampler,tougeLength,sharedPassCount}=await load('src/touge-track.js')
const {activatePass,passCommand,startPass,stepPass}=await load('src/touge-run.js')
const {PassRun}=await load('src/pass-run.js')
const {setWeather}=await load('src/conditions.js')
const {passStorageKey,cityParkMatchesLayout}=await load('src/mountain-contract.js')
const {cityAdmission,cityProtocol,snapshot}=await load('src/city/session.js')
const {quickRules}=await load('src/drive-profile.js')
const {matchRules}=await load('src/duel.js')
const {boardKey}=await load('bridge/leaderboard.js')
const {practiceLines,unpackLines}=await load('src/pass-ghosts.js')
const {followRoad}=await load('tests/pilot.js')
const dt=1/120
const target=Number(process.env.REDESIGN_TARGET??'13.5')
const car=Number(process.env.REDESIGN_CAR??'29')
const receipt={legacy:[],geometry:[],modes:[],isolation:[]}
const faults=[]
const sha=a=>createHash('sha256').update(JSON.stringify(a)).digest('hex')
const r=x=>Number(x.toFixed(7))
const u=x=>clamp(x,0,1)

for(const gate of climbs){
 const {index,name,id,x,z,dir,pose}=gate
 assert.equal(passes[index][0],name)
 selectPass(index)
 const course=tougeCourse(1)
 const route=mountainSampler(index)
 const pts=Array.from({length:601},(_,i)=>{
   const s=i*4,q=route.point(s,0,{})
   return [s,r(q.x),r(q.y),r(q.z),r(course.heading(s)),r(course.curvature(s)),r(course.grade(s)),course.section(s).name]
 })
 const road=roadData(gate).data
 const row={index,name,id,x,z,dir,pose,length:course.length,version:course.version,
   heightDrop:r(pts[0][2]-pts.at(-1)[2]),grade:[r(Math.min(...pts.map(p=>p[6]))),r(Math.max(...pts.map(p=>p[6])))],
   maxCurv:r(Math.max(...pts.map(p=>Math.abs(p[5])))),sections:[...new Set(pts.map(p=>p[7]))],
   heightBends:pts.filter((p,i)=>i>0&&i<pts.length-1&&(p[2]-pts[i-1][2])*(pts[i+1][2]-p[2])<0).length,
   curveDigest:sha(pts),roadDigest:sha([...road]),startEnd:[pts[0].slice(0,7),pts.at(-1).slice(0,7)],
   heightSamples:[0,50,100,150,200,250,300,350,400,450,500,550,600].map(i=>pts[i][2]),
   turnSamples:[0,50,100,150,200,250,300,350,400,450,500,550,600].map(i=>pts[i][4]),
 }
 assert.equal(row.length,tougeLength)
 assert.ok(row.heightDrop>0)
 assert(Math.abs(pts[0][4]-pts.at(-1)[4])<=1e-6&&Math.abs(pts[0][6]-pts.at(-1)[6])<=1e-6,
   name+' repeats with a heading or grade discontinuity')
 for(let j=1;j<pts.length;j++){
  const p=pts[j],last=pts[j-1]
  assert(p[3]<last[3]&&p.slice(1,7).every(Number.isFinite), name+' turns back across its own road')
 }
 if(index<sharedPassCount){receipt.legacy.push(row);continue}
 receipt.geometry.push(row)
 if(passStorageKey){
   assert.equal(gate.layout,2)
   assert.equal(course.layout,2)
   assert.equal(cityParkMatchesLayout({ridge:pose}),false)
   assert.equal(cityParkMatchesLayout({ridge:pose,layout:1}),false)
   assert.equal(cityParkMatchesLayout({ridge:pose,layout:2}),true)
   assert.equal(cityParkMatchesLayout({ridge:1}),true)
   const spot=ridgePoint(gate,crest-5)
   const msg={id:1,version:cityProtocol,time:1,car:snapshot(spot)}
   assert(cityAdmission(msg,1))
   assert(!cityAdmission({...msg,version:'cg4-a25'},1))
   const stages=['descent2','ascent2','ridgeDown2','ridgeUp2'].map(table=>{
     const prior=passStorageKey(table,'all','standard',index,true),current=passStorageKey(table,'all','standard',index)
     assert.equal(prior,'highway.'+table+'/all/standard/'+index)
     assert.equal(current,'highway.'+table+'.layout2/all/standard/'+index)
     assert.equal(passStorageKey(table,'all','standard',7),'highway.'+table+'/all/standard/7')
     return [prior,current]
   })
   receipt.isolation.push({id,layout:gate.layout,cityProtocol,stages})
 }
 for(const direction of [1,-1]){
   const board=direction===1?'descent2':'ascent2'
   assert.equal(boardKey(new URL('https://unused.invalid/records-v1/'+board+'/clear/standard/'+index)),null)
   assert.equal(quickRules({mountainPass:index},-4).pass,undefined)
   assert.equal(matchRules({length:-4,pass:index}).pass,undefined)
   assert.equal(await practiceLines(index,direction),null)
   assert.deepEqual(unpackLines(new ArrayBuffer(0),index,direction),{time:null,drift:null})
   runSolo(gate,direction)
   runCity(gate,direction)
 }
}
console.log(JSON.stringify(receipt,null,2))
if(process.argv[3]){
 const old=JSON.parse(readFileSync(process.argv[3],'utf8'))
 assert.deepEqual(receipt.legacy,old.legacy,'First eight geometry, section, grade or slope samples changed')
 for(const [i,n] of receipt.geometry.entries()){
   const p=old.geometry[i]
   assert.equal(n.id,p.id);assert.equal(n.pose,p.pose);assert.equal(n.index,p.index)
   assert.notEqual(n.curveDigest,p.curveDigest, 'Design did not change heading/grade/sections of '+n.name)
 }
}
for(const mode of receipt.modes)if(!mode.finished||mode.warps!==0||mode.hits!==0)faults.push(mode)
if(faults.length){
 console.error('Non-clean test driver results:',JSON.stringify(faults,null,2))
 process.exitCode=2
}

function soloControls(g,curve){
 return followRoad(g,curve,target)
}
function runSolo(gate,direction){
 selectPass(gate.index)
 const g=new Drift(668,car)
 g.quickStart=true
 assert(startPass(g,'practice',direction,{preset:'sport'}))
 setWeather(g,'clear')
 for(let idle=0;idle<180;idle++){
   // This is the app's start input guard; an idle player must not start a timer.
   if(activatePass(g,{})){g.step(dt,{});stepPass(g)}
 }
 assert.equal(g.pass.ticks,0)
 assert.equal(g.player.s,0)
 assert(activatePass(g,{throttle:.4}))
 return drive({g,gate,direction,kind:'solo',step:u=>{g.step(dt,passCommand(g,u));stepPass(g)},controls:()=>soloControls(g,g.course.curvature),station:()=>g.player.s,off:()=>Math.abs(g.player.x),valid:()=>true,finish:()=>g.player.s>=tougeLength})
}
function runCity(gate,direction){
 const g=new City(668,car,'sport'),p=g.player
 setWeather(g,'clear')
 assert(g.startRidge(gate,direction),gate.name+' City launch')
 const run=new PassRun()
 run.bind(g,gate.index)
 // Uphill stays parked; downhill normally rolls from the portal at 12 m/s.
 for(let idle=0;idle<120;idle++){g.step(dt,{});run.tick(g)}
 assert(!g.hits&&p.ridge===gate.pose&&validLocation(p),gate.name+' City idle start')
 return drive({g,gate,direction,kind:'city',step:u=>{g.step(dt,u);run.tick(g)},
   controls:()=>{
     const d=-direction,look=5+.28*p.v, aim=ridgePoint(gate,p.climb+d*look,-2.15)
     const dx=wrap(aim.x-p.x),dz=wrap(aim.z-p.z),e=angle(Math.atan2(dx,-dz)-p.azimuth),v=p.v
     const wheel=Math.atan2(2*g.setup.wheelbase*Math.sin(e),Math.max(1.7,Math.hypot(dx,dz)))
     const scale=.86*(1-.91*v*v/(135+v*v))
     return {steer:clamp((wheel+.51*p.slip+.02*p.dynamics.yawRate)/(g.setup.lock*scale),-1,1),
       throttle:u(.19+.44*(target-p.v)),brake:clamp(.45*(p.v-target-.35),0,.55)}
   },station:()=>direction===1?p.ridge?crest-p.climb:tougeLength+1:p.climb-approach,
   off:()=>{const q=ridgePoint(gate,p.climb);return Math.hypot(wrap(q.x-p.x),wrap(q.z-p.z))},
   valid:()=>!p.ridge||validLocation(p),finish:()=>direction===1?!p.ridge:!!p.ridge&&p.climb>=crest})
}
function drive({g,gate,direction,kind,step,controls,station,off,valid,finish}){
 const p=g.player,warp=g.warps??0,trace=createHash('sha256')
 const startedAt=r(station()),stamps=[0,25,100,300,600,900,1200,1500,1800,2100,2300,2395,2400]
 const reached=[]
 let pause=false,lastStation=station(),finishState=false,peak=0,maxOff=0,stuck=0
 let j=0
 for(;j<48000;j++){
   // Replay actual inputs only. No off-course teleport, hand tuning or speed writes.
   if(!pause&&station()>850){pause=true;for(let i=0;i<60;i++)step({})}
   step(controls())
   if(![p.x,p.s,p.v,p.z??0,p.climb??0,p.altitude??0].every(Number.isFinite)||!valid())break
   peak=Math.max(peak,p.v*3.6)
   if(kind==='solo'||p.ridge)maxOff=Math.max(maxOff,off())
   for(const at of stamps)if(station()>=at&&!reached.some(t=>t[0]===at))reached.push([at,j+1,r(p.v)])
   if(j%120===0){
     trace.update(JSON.stringify([p.x,p.z??null,p.s,p.v,p.azimuth??null,p.ridge??null,p.climb??null,g.hits,g.warps??0].map(x=>x===null?null:r(x))))
     stuck=station()<lastStation+.2?stuck+1:0;lastStation=station()
     if(stuck>15)break
   }
   if(finish()){finishState=true;j++;break}
 }
 receipt.modes.push({name:gate.name,kind,direction,car:g.setup.name,startedAt,finished:finishState,seconds:r(j*dt),
  lastStation:r(station()),peakKmh:r(peak),maxOffRoadCenter:r(maxOff),hits:g.hits,warps:(g.warps??0)-warp,
  neutralThenResumed:pause,stamps:reached,digest:trace.digest('hex')})
}
