import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import {createHash} from 'node:crypto'; import {pathToFileURL} from 'node:url'
const [pair,archive134,archive48,input,out,mode='trial']=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex'),read=(p,pin)=>{const b=fs.readFileSync(p);assert.equal(hash(b),pin,p);return JSON.parse(b)}
const old48=new Set(read(archive48,'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949').tiles.map(x=>x.id)),old134=new Set(read(archive134,'868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1').tiles.map(x=>x.id))
const load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href)
const [orig,obs,c0,c1,blocks,atlas,witness]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls')])
for(const [side,pin]of [['original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'],['observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2']])assert.equal(hash(fs.readFileSync(path.resolve(pair,side,'src/city/walls.js'))),pin)
assert.equal(hash(fs.readFileSync(path.resolve(pair,'original/src/city/atlas.js'))),'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2')
const sort=s=>[...s].sort((a,b)=>a-b),halo=p=>sort(new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz)))))
function state(g){const p=g.player,d=p.dynamics;return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p)}}
const label=path.basename(input).replace(/-selected\.json$|\.json$/,'')
const raw=fs.readFileSync(input),data=JSON.parse(raw);let commands=[],expected
if(mode==='trial'){
 expected=data;assert(data.reached&&data.rows.length===data.safeTicks)
 commands=data.rows
}else {
 assert(mode==='capsule'&&data.sourceRevision==='9c9b6057e748332cb172de3b7a96a4158debb9c6'&&data.sourceTree==='b6ee798ba74c022ec92094864d083bbe56fb7cd1')
 expected=data.expected;const b=Buffer.from(data.commands,'base64');assert.equal(b.toString('base64'),data.commands);assert.equal(b.length,data.runs*3)
 for(let i=0;i<b.length;i+=3){const code=b[i],n=b.readUInt16LE(i+1);assert(code<=11&&n>0);const steer=code%3-1,throttle=Math.floor(code/3)%2*.4,brake=Math.floor(code/6)*.4;for(let j=0;j<n;j++)commands.push({throttle,brake,steer,handbrake:0,nitro:false})}
 assert.equal(commands.length,data.expected.safeTicks)
}
const a=new orig.City(668,31,'sport'),b=new obs.City(668,31,'sport');c0.setWeather(a,'clear');c1.setWeather(b,'clear');const p=a.player,initial=a.warps;assert.deepEqual(state(a),state(b));assert(p.x===0&&p.z===127&&p.s===0);witness.drainRouteWitness()
let tick=0,seq=[189],first={189:0},pressureByID={},pressureCount=0,pressureAfter=0,pressureInNew=0,trafficTicks=[],hitTicks=[],foot=new Set(halo(p)),firstNew48=null,firstNew134=null,minReef=Infinity,peak=0,maxRoad=0,roadTicks=0,perOwner={},rows=[]
for(const command of commands){
 const before=halo(p);const oldTraffic=a.trafficFlow.destroyed,oldHits=a.hits
 assert([0,.4].includes(command.throttle)&&[0,.4].includes(command.brake)&&[-1,0,1].includes(command.steer)&&!command.nitro&&command.handbrake===0)
 a.step(1/120,command);b.step(1/120,command);tick++
 const q=state(a),t=state(b),pressure=witness.drainRouteWitness();assert.deepEqual(q,t)
 const reef=atlas.reefBoundary(p.x,p.z);assert(reef>=182&&atlas.oceanDepth(p.x,p.z)===0)
 assert(q.ground==='terrain'&&!q.airborne&&!q.reverse&&!q.ridge&&!q.loose&&!q.streetTotal&&!q.bankRate&&!q.endRate&&q.warp===initial&&Math.abs(q.x)<1071&&Math.abs(q.z)<1071&&q.footprint.length<=4)
 if(pressure.length){pressureCount+=pressure.length;if(tick>(expected.plan.prefix?2067:0))pressureAfter+=pressure.length;if(!old48.has(q.owner)||before.some(t=>!old48.has(t)))pressureInNew+=pressure.length;for(const e of pressure){pressureByID[e.serial]??=0;pressureByID[e.serial]++}}
 if(a.trafficFlow.destroyed!==oldTraffic)trafficTicks.push({tick,owner:q.owner,destroyed:a.trafficFlow.destroyed});if(a.hits!==oldHits)hitTicks.push({tick,owner:q.owner,hits:a.hits})
 if(seq.at(-1)!==q.owner){seq.push(q.owner);first[q.owner]??=tick}
 if(!firstNew48&&q.footprint.some(id=>!old48.has(id)))firstNew48={tick,ids:q.footprint.filter(id=>!old48.has(id))}
 if(!firstNew134&&q.footprint.some(id=>!old134.has(id)))firstNew134={tick,ids:q.footprint.filter(id=>!old134.has(id))}
 for(const id of [...before,...q.footprint])foot.add(id)
 const o=perOwner[q.owner]??(perOwner[q.owner]={centerTicks:0,roadTicks:0,first:tick,last:tick});o.centerTicks++;o.last=tick;if(q.roadDistance<8){roadTicks++;o.roadTicks++};maxRoad=Math.max(maxRoad,q.roadDistance);peak=Math.max(peak,q.v);minReef=Math.min(minReef,reef)
 const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...stageState}=q;rows.push({command:{throttle:command.throttle,brake:command.brake,steer:command.steer,handbrake:0,nitro:false},state:stageState,sourceFootprint:footprint})
}
assert.equal(tick,expected.safeTicks);const recovery=a.recoveryPoint(),recoveryOwner=blocks.chunkIndex(recovery.x,recovery.z),recoveryDelta=Math.hypot(recovery.x-p.x,recovery.z-p.z),footprint=sort(foot),new48Centers=sort(new Set(seq.filter(id=>!old48.has(id)))),new134Centers=sort(new Set(seq.filter(id=>!old134.has(id)))),new48Footprint=footprint.filter(id=>!old48.has(id)),new134Footprint=footprint.filter(id=>!old134.has(id)),recoveryHalo=halo(recovery)
const actual={safeTicks:tick,owners:seq,first,footprint,new48Centers,new134Centers,new48Footprint,new134Footprint,firstNew48,firstNew134,peak,maxRoad,roadTicks,lastGood:[p.x,p.z,p.azimuth,p.v,p.s],minReef,recovery,recoveryOwner,recoveryHalo,recoveryDelta,trafficTicks,hitTicks,wallPrefix:pressureCount-pressureAfter,wallAfter:pressureAfter}
for(const [k,v]of Object.entries(actual))assert.deepEqual(expected[k],v,label+' '+k)
assert(pressureAfter===0&&pressureInNew===0)
const meta={label:mode==='capsule'?data.label:label,sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',sourceNoTravel:true,sourcePrefixTicks:expected.plan.prefix?2067:0,ticks:tick,...actual,sourceContactPressure:pressureCount,sourcePressureAfterPrefix:pressureAfter,sourcePressureInProposedOwners:pressureInNew,pressureByID,perOwner,old48Refusal:firstNew48?{tick:firstNew48.tick+1,missing:firstNew48.ids}:null,old134Refusal:firstNew134?{tick:firstNew134.tick+1,missing:firstNew134.ids}:null}
const bytes=Buffer.from(JSON.stringify({...meta,rows})+'\n'),tapeSHA=hash(bytes)
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,meta.label+'.json'),bytes)
if(mode==='capsule'){assert.equal(tapeSHA,data.tapeSHA);assert.deepEqual(meta,data.meta)}
else{let runs=[];for(const c of commands){const code=c.steer+1+3*(c.throttle/.4)+6*(c.brake/.4);if(runs.length&&runs.at(-1)[0]===code&&runs.at(-1)[1]<65535)runs.at(-1)[1]++;else runs.push([code,1])}
 const tape=Buffer.alloc(runs.length*3);runs.forEach(([code,count],i)=>{tape[i*3]=code;tape.writeUInt16LE(count,i*3+1)})
 const {rows:omit,...e}=expected;const pack=Buffer.from(JSON.stringify({schema:1,label:meta.label,sourceRevision:meta.sourceRevision,sourceTree:meta.sourceTree,expected:e,commands:tape.toString('base64'),runs:runs.length,tapeSHA,meta})+'\n');fs.writeFileSync(path.join(out,meta.label+'.capsule.json'),pack);console.log('CAPSULE',meta.label,pack.length,hash(pack))}
console.log('DRY_NETWORK_SOURCE_REPLAY_PASS',JSON.stringify({label:meta.label,ticks:tick,tapeSHA,new48Centers,new134Centers,new48Footprint,new134Footprint,minReef,pressureCount,pressureAfter,pressureInNew,trafficTicks,hitTicks,recoveryOwner,recoveryHalo,recoveryDelta,mileage:p.s,final:[p.x,p.z],noTravel:true,originalDeepEqual:true}))
