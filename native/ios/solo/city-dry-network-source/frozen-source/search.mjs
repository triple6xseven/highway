import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import {createHash} from 'node:crypto'; import {pathToFileURL} from 'node:url'
const [pair,archive134,archive48,fullSource,southTape,mode,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex'), read=(p,pin)=>{const b=fs.readFileSync(p);assert.equal(hash(b),pin,p);return JSON.parse(b)}
const full=read(fullSource,'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48')
const old48=new Set(read(archive48,'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949').tiles.map(x=>x.id))
const old134=new Set(read(archive134,'868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1').tiles.map(x=>x.id))
const prefix=read(southTape,'7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499').rows.slice(0,2067)
const load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href)
const {City}=await load('observer','city/drive'),{setWeather}=await load('observer','conditions'),{chunkIndex}=await load('observer','city/blocks'),atlas=await load('observer','city/atlas'),{drainRouteWitness}=await load('observer','city/walls')
const {keep}=await load('observer','city/keep-plan')
assert.equal(hash(fs.readFileSync(path.resolve(pair,'observer/src/city/walls.js'))),'adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2')
assert.equal(hash(fs.readFileSync(path.resolve(pair,'observer/src/city/atlas.js'))),'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2')
const sort=s=>[...s].sort((a,b)=>a-b), angle=a=>Math.atan2(Math.sin(a),Math.cos(a));const halo=p=>sort(new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz)))))
const cap=(p)=>[p.x,p.z,p.azimuth,p.v,p.s]
const keepRange=(p)=>keep.some(s=>Math.abs(atlas.wrap(s.x-p.x))<=376.0848&&Math.abs(atlas.wrap(s.z-p.z))<=376.0848&&Math.hypot(atlas.wrap(s.x-p.x),atlas.wrap(s.z-p.z))<=376.0848)||Math.abs(atlas.wrap(480-p.x))<244&&Math.abs(atlas.wrap(480-p.z))<379
const classified=new Map(full.tiles.map(t=>[t.id, {id:t.id, floor:t.floorRamps, pool:t.pool!==null, special:t.staticNearby.filter(s=>{const r=full.staticRecords[s];return Object.hasOwn(r,'mouthRail')||Object.hasOwn(r,'extensionMouth')||r.kind==='rock'&&r.profile!=null||['deck','rail','support','roof','atrium','rib','crown','portal'].includes(r.kind)}), pine:t.streetOwned.filter(s=>full.streetRecords[s].kind==='pine'), flags:t.staticNearby.flatMap(s=>{const r=full.staticRecords[s];return Object.keys(r).filter(k=>!['serial','kind','area','x','y','z','w','d','h','top'].includes(k)).map(k=>[s,k])})}]))
const cfg={look:15,damp:.22,margin:.8,dead:.035,cruise:12,turn:7,slowDist:15,limit:26000,prefix:false,strictKeep:true,archiveMode:'safe'}
function route(plan,capture=false){
 const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics,initialWarp=g.warps;assert(p.x===0&&p.z===127&&p.s===0);drainRouteWitness()
 let owners=[189],allFoot=new Set(halo(p)),first={189:0},rows=[],entries=[],maxRoad=0,roadTicks=0,tick=0,peak=0,phase=0,lastGood=cap(p),failure=null,trafficTicks=[],hitTicks=[],wallPrefix=0,wallAfter=0,minReef=Infinity,firstNew48=null,firstNew134=null,firstKeep=null,rc=0
 const support=g=>p.airborne||p.ridge||p.loose!==0||g.ground.structure||g.ground.ramp||d.bankRate!==0||d.endRate!==0||p.reverse
 const unsafe=id=>{if(old134.has(id))return false;const c=classified.get(id);return c.floor.length||c.pool||c.special.length||c.pine.length}
 function update(command,checkPrefix){
  const before=halo(p),pre=cap(p),oldTraffic=g.trafficFlow.destroyed,oldHits=g.hits,preOwner=chunkIndex(p.x,p.z)
  g.step(1/120,command);tick++
  const pressure=drainRouteWitness(),q=chunkIndex(p.x,p.z),need=halo(p),reef=atlas.reefBoundary(p.x,p.z),depth=atlas.oceanDepth(p.x,p.z),newOutside=need.filter(id=>!old134.has(id)),new48=need.filter(id=>!old48.has(id)),keepVisible=plan.strictKeep&&(new48.length||firstNew48)&&keepRange(p)
  if(checkPrefix){const s=checkPrefix.state;assert.equal(p.x,s.x);assert.equal(p.z,s.z);assert.equal(p.s,s.s);assert.equal(p.altitude,s.y);assert.equal(p.azimuth,s.a);assert.equal(p.mx,s.mx);assert.equal(p.mz,s.mz);assert.equal(d.yawRate,s.yaw)}
  if(g.trafficFlow.destroyed!==oldTraffic)trafficTicks.push({tick,owner:q,destroyed:g.trafficFlow.destroyed})
  if(g.hits!==oldHits)hitTicks.push({tick,owner:q,hits:g.hits})
  if(checkPrefix)wallPrefix+=pressure.length;else wallAfter+=pressure.length
  const reason=Math.abs(p.x)>=1071||Math.abs(p.z)>=1071?'wrap':g.warps!==initialWarp?'warp':reef<182||depth!==0?'reef '+reef:support(g)?'support '+JSON.stringify({air:p.airborne,ridge:p.ridge,loose:p.loose,structure:g.ground.structure?.serial??null,ramp:!!g.ground.ramp,bank:d.bankRate,end:d.endRate}):g.streets.total?'street '+[...g.streets.active.keys()]:!checkPrefix&&pressure.length?'pressure '+JSON.stringify(pressure):!checkPrefix&&g.hits!==oldHits?'body-hit':!checkPrefix&&g.trafficFlow.destroyed!==oldTraffic&&!(plan.traffic===true||plan.traffic==='old'&&old48.has(q))?'traffic':plan.archiveMode==='134'&&newOutside.length?'archive134 '+newOutside:plan.archiveMode==='safe'&&need.some(unsafe)?'source-special '+need.filter(unsafe):keepVisible?'keep-potential':null
  if(reason){failure={tick,reason,pre,preOwner,post:cap(p),owner:q,halo:need,new48,newOutside};return reason}
  if(!firstNew48&&new48.length)firstNew48={tick,ids:new48}
  if(!firstNew134&&newOutside.length)firstNew134={tick,ids:newOutside}
  if(!firstKeep&&new48.length&&keepRange(p))firstKeep={tick,owner:q}
  if(owners.at(-1)!==q){owners.push(q);first[q]??=tick}
  for(const id of [...before,...need])allFoot.add(id)
  const rd=atlas.street(p.x,p.z);maxRoad=Math.max(maxRoad,rd);if(rd<8)roadTicks++;peak=Math.max(peak,p.v);lastGood=cap(p);minReef=Math.min(minReef,reef)
  if(capture)rows.push(command)
  return null
 }
 if(plan.prefix)for(const row of prefix){const reason=update(row.command,row);assert(!reason,reason)}
 const guide=(dir,lane)=>dir==='east'?Math.atan2(plan.look,-(lane-p.z)):dir==='west'?Math.atan2(-plan.look,-(lane-p.z)):dir==='north'?Math.atan2(lane-p.x,plan.look):Math.atan2(lane-p.x,-plan.look)
 const legs=plan.legs;let reason='limit',reached=false
 for(let n=0;n<plan.limit;n++){
  let leg=legs[phase],c=leg.dir==='east'||leg.dir==='west'?p.x:p.z,increasing=leg.dir==='east'||leg.dir==='south'
  if(phase<legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){entries.push({phase,tick,x:p.x,z:p.z,v:p.v});phase++;leg=legs[phase];c=leg.dir==='east'||leg.dir==='west'?p.x:p.z;increasing=leg.dir==='east'||leg.dir==='south'}
  if(phase===legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){reached=true;reason='target';break}
  const delta=angle(guide(leg.dir,leg.lane)-p.azimuth),control=delta-plan.damp*d.yawRate,near=phase<legs.length-1&&Math.abs(leg.end-c)<plan.slowDist,target=near||Math.abs(delta)>.3?(leg.turn??plan.turn):(leg.cruise??plan.cruise)
  reason=update({throttle:p.v<target?.4:0,brake:p.v>target+plan.margin?.4:0,steer:Math.abs(control)>plan.dead?Math.sign(control):0,handbrake:0,nitro:false});if(reason)break;reason='limit'
 }
 const recovery=reached?g.recoveryPoint():null,recoveryOwner=recovery?chunkIndex(recovery.x,recovery.z):null,id=chunkIndex(p.x,p.z),delta=recovery?Math.hypot(p.x-recovery.x,p.z-recovery.z):null
 return {reached,reason,tick,safeTicks:failure?tick-1:tick,phase,owners,first,footprint:sort(allFoot),new48Centers:sort(new Set(owners.filter(id=>!old48.has(id)))),new134Centers:sort(new Set(owners.filter(id=>!old134.has(id)))),new48Footprint:sort([...allFoot].filter(id=>!old48.has(id))),new134Footprint:sort([...allFoot].filter(id=>!old134.has(id))),firstNew48,firstNew134,firstKeep,entries,peak,maxRoad,roadTicks,lastGood,minReef,recovery,recoveryOwner,recoveryHalo:recovery?halo(recovery):null,recoveryDelta:delta,trafficTicks,hitTicks,wallPrefix,wallAfter,plan,failure,...(capture?{rows}:{})}
}
const plans=[]
const add=(o,legs)=>plans.push({...cfg,...o,legs})
if(mode==='west-three-replay'){
 const list=JSON.parse(fs.readFileSync(out+'/west-three-orchid.json','utf8')).good;const found=list.find(r=>r.reached&&r.recoveryDelta>8&&r.recoveryDelta<24);assert(found);const r=route(found.plan,true);assert.equal(r.safeTicks,found.safeTicks);assert.deepEqual(r.new134Footprint,[110,111,112]);fs.writeFileSync(out+'/west-three-orchid-final-selected.json',JSON.stringify(r)+'\n');console.log('WEST_THREE_REPLAY_SELECTED',r.safeTicks,r.new48Centers,hash(fs.readFileSync(out+'/west-three-orchid-final-selected.json')));process.exit(0)
}
else if(mode==='west-orchid-complete-replay'){
 const list=JSON.parse(fs.readFileSync(out+'/west-orchid-complete.json','utf8')).all;const found=list.filter(r=>r.reached&&r.new134Centers.length>=4).sort((a,b)=>a.maxRoad-b.maxRoad||a.safeTicks-b.safeTicks)[0];assert(found);const r=route(found.plan,true);assert.equal(r.safeTicks,found.safeTicks);fs.writeFileSync(out+'/west-orchid-complete-selected.json',JSON.stringify(r)+'\n');console.log('WEST_REPLAY_SELECTED',r.safeTicks,r.new48Centers,hash(fs.readFileSync(out+'/west-orchid-complete-selected.json')));process.exit(0)
}
else if(mode==='alt223-replay'){
 const list=JSON.parse(fs.readFileSync(out+'/alt223.json','utf8')).all; const found=list.find(r=>r.reached&&r.tick===5935);assert(found);const r=route(found.plan,true);assert.equal(r.safeTicks,5935);assert.deepEqual(r.recoveryHalo,[240,241]);fs.writeFileSync(out+'/alt223-selected.json',JSON.stringify(r)+'\n');console.log('ALT_REPLAY_SELECTED',r.safeTicks,r.new48Centers,hash(fs.readFileSync(out+'/alt223-selected.json')));process.exit(0)
}
else if(mode==='alt223'){
 for(const lane of [-229,-228.5,-227,-232,-231,-233])for(const speed of [10,12,8])for(const turn of [7,6,8])add({prefix:true,cruise:speed,turn,archiveMode:'134'},[{dir:'west',lane:243.2,end:-224},{dir:'south',lane,end:565}])
}
else if(mode==='west-oldtraffic'){
 for(const x of [-235,-350,-117,-470,-590,-116,-239])for(const wlane of [120.8,123,125])for(const lane of [x+5,x-3])for(const z of [-112,-118,-121,5,0])add({cruise:16,turn:7,traffic:'old',limit:24000},[{dir:'west',lane:wlane,end:x},{dir:'north',lane,end:z},{dir:'west',lane:z-5,end:-905}])
}
else if(mode==='west-orchid'){
 const raw=JSON.parse(fs.readFileSync(out+'/west-oldtraffic.json','utf8')),best=raw.all.filter(r=>r.reached&&r.lastGood[0]<-800).sort((a,b)=>a.trafficTicks.length-b.trafficTicks.length)
 for(const r of best.slice(0,8))for(const x of [-835,-715,-595])for(const lane of [x+10,x+6,x-6])for(const z of [-253,-273,-292])add({...r.plan,limit:35000},[{...r.plan.legs[0]},{...r.plan.legs[1]},{...r.plan.legs[2],end:x},{dir:'north',lane,end:z,cruise:10,turn:7}])
}
else if(mode==='west-orchid-lateral'){
 const raw=JSON.parse(fs.readFileSync(out+'/west-orchid.json','utf8')),best=raw.all.filter(r=>r.reached&&r.new134Centers.length).sort((a,b)=>b.new134Centers.length-a.new134Centers.length)
 for(const r of best.slice(0,7))for(const z of [-246,-249,-256,-262])for(const lane of [-250,-258,-269])for(const end of [-580,-830,-900])add({...r.plan,limit:46000},[...r.plan.legs.slice(0,-1),{...r.plan.legs.at(-1),end:z},{dir:end>r.plan.legs.at(-1).lane?'east':'west',lane,end,cruise:10,turn:6}])
}
else if(mode==='west-orchid-complete'){
 const raw=JSON.parse(fs.readFileSync(out+'/west-orchid-lateral.json','utf8')),best=raw.all.filter(r=>r.reached&&r.new134Centers.length>=4).sort((a,b)=>a.maxRoad-b.maxRoad)
 for(const r of best.slice(0,8))for(const end of [-550,-558,-565,-545,-570,-555])add({...r.plan,limit:46000},[...r.plan.legs.slice(0,-1),{...r.plan.legs.at(-1),end}])
}
else if(mode==='west-clean-connector2'){
 for(const x of [-235,-117,-350])for(const wlane of [120.8,123,125])for(const lane of [x-3,x+5])for(const z of [-8,-10,-12,-15,-19,-25])add({cruise:16,turn:7,traffic:'old',limit:24000},[{dir:'west',lane:wlane,end:x},{dir:'north',lane,end:z},{dir:'west',lane:z-5,end:-835}])
}
else if(mode==='west-clean-orchid'){
 const raw=JSON.parse(fs.readFileSync(out+'/west-clean-connector2.json','utf8')),best=raw.all.filter(r=>r.reached&&r.new134Footprint.length===0).sort((a,b)=>a.trafficTicks.length-b.trafficTicks.length)
 for(const r of best.slice(0,8))for(const lane of [-841,-829,-835])for(const z of [-246,-249,-253])for(const elane of [-242,-244,-246,-247])add({...r.plan,limit:35000},[...r.plan.legs,{dir:'north',lane,end:z,cruise:10,turn:7},{dir:'east',lane:elane,end:-555,cruise:10,turn:6}])
}
else if(mode==='west-three-orchid'){
 const raw=JSON.parse(fs.readFileSync(out+'/west-clean-connector2.json','utf8')),best=raw.all.filter(r=>r.reached&&r.new134Footprint.length===0).sort((a,b)=>a.trafficTicks.length-b.trafficTicks.length)
 for(const r of best.slice(0,8))for(const x of [-715,-714,-719,-720,-724,-727])for(const lane of [-721,-727,-725,-731])for(const z of [-246,-249,-253])add({...r.plan,limit:35000},[...r.plan.legs.slice(0,-1),{...r.plan.legs.at(-1),end:x},{dir:'north',lane,end:z,cruise:10,turn:7},{dir:'east',lane:-242,end:-555,cruise:10,turn:6}])
}
else if(mode==='west-north'){
 // west/north roads must avoid new floor/profile/portal/pine owners; exact source corridor initially west from Orbital.
 for(const x of [-832,-837,-841,-842,-846,-848,-715,-720,-725,-595,-600,-605])for(const wlane of [124,120.8,123,115,117,127])for(const nlane of [x+4,x-2,x+10])add({cruise:16,turn:8,limit:28000},[{dir:'west',lane:wlane,end:x},{dir:'north',lane:nlane,end:-330}])
}
else if(mode==='northwest-lateral'){
 const prior=JSON.parse(fs.readFileSync(out+'/west-north.json','utf8')),best=prior.good
 for(const r of best.slice(0,8))for(const z of [-246,-249,-256,-262,-267])for(const lane of [-250,-258,-269,-275])for(const target of [-570,-900])add({...r.plan,limit:35000},[{...r.plan.legs[0]},{...r.plan.legs[1],end:z},{dir:target>r.plan.legs[1].lane?'east':'west',lane,end:target,turn:6,cruise:10}])
}
else if(mode==='west-square'){
 for(const x of [-830,-835,-710,-715,-590,-595])for(const z of [-118,-112,-120])for(const nlane of [x+4,x+10])for(const target of [-900,-560])add({cruise:14,turn:8,limit:32000},[{dir:'west',lane:120.8,end:x},{dir:'north',lane:nlane,end:z},{dir:target>x?'east':'west',lane:z-5,end:target,cruise:10}])
}
else if(mode==='south-center'){
 for(const x of [115,118,121,125,240,244,235])for(const lane of [x+5,x-8,x+10])for(const z of [371,490,535])add({cruise:15,turn:7,limit:24000},[{dir:'east',lane:123,end:x},{dir:'south',lane,end:z}])
}
else if(mode==='west-first'){
 // Via existing north edge z−118, no reef, then go to genuine new orchid side.
 for(const x of [-117,-116,-235,-239,-350,-470,-590,-710])for(const lane of [x+5,x-3])for(const z of [-112,-118,-121])for(const target of [-920,-760])add({cruise:16,turn:7,limit:27000},[{dir:'west',lane:123,end:x},{dir:'north',lane,end:z},{dir:'west',lane:z-5,end:target}])
}
else if(mode==='east-clear'){
 // Some unknown Glassline floor/keep source owners are deliberate blockers;
 // exploration mode retains actual source ground, no drive admission granted.
 for(const x of [226,240,243])for(const z of [8,2,-14,95,115,122])for(const side of [z+7,z-6])for(const speed of [12,16])add({cruise:speed,turn:8,archiveMode:'explore',strictKeep:true,limit:25000},[{dir:'east',lane:123,end:x},{dir:z<120?'north':'south',lane:243,end:z},{dir:'east',lane:side,end:930}])
}
else if(mode==='south-east'){
 // Dry corridor across ordinary Tape Beach blocks; source floor guard in 224/225
 for(const x of [130,126,125,245,241,232])for(const z of [362,366,372,384,420,480,490,505])for(const side of [x+6,x-5])add({cruise:12,turn:7,archiveMode:'explore',strictKeep:true,limit:30000},[{dir:'east',lane:123,end:x},{dir:'south',lane:side,end:z},{dir:'west',lane:z+5,end:-210}])
}
else throw Error(mode)
fs.mkdirSync(out,{recursive:true}); let all=[],good=[],best=null
const score=r=>r.new48Centers.length*1e7+r.new134Centers.length*1e6+r.safeTicks
for(const plan of plans){const r=route(plan);all.push(r);if(r.reached&&(r.new48Centers.length||mode==='west-clean-connector2'&&r.new134Footprint.length===0)&&r.recoveryOwner===r.owners.at(-1)&&r.recoveryHalo.every(id=>r.footprint.includes(id)))good.push(r);if(!best||score(r)>score(best)){best=r;console.log('BEST',mode,all.length, JSON.stringify(r))}
 if(good.length>=4||all.length>=72)break;if(all.length%12===0)console.log('PROGRESS',mode,all.length,good.length)
}
fs.writeFileSync(out+'/'+mode+'.json',JSON.stringify({all,good,best})+'\n')
console.log('DONE',mode,all.length,good.length,best?.new48Centers,best?.new134Centers,best?.safeTicks,best?.reason)
if(good.length){const selected=good.sort((a,b)=>score(b)-score(a))[0],r=route(selected.plan,true);assert.equal(r.safeTicks,selected.safeTicks);const raw=Buffer.from(JSON.stringify(r)+'\n');fs.writeFileSync(out+'/'+mode+'-selected.json',raw);console.log('SELECTED',mode,r.safeTicks,r.new48Centers,r.new134Centers,hash(raw))}
