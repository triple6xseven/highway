import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url'
const [pair,archive,input,out,mode='trial']=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex'),read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return JSON.parse(b)},load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href)
const all137=new Set(read(archive,'fbdca30b73c383d8ea63512df5d426d4a2f4330c72743b4d16b0f3a7d88aa55f').tiles.map(t=>t.id)),known=new Set([...all137].filter(id=>![110,111,112].includes(id)))
const trial=JSON.parse(fs.readFileSync(input));let commands=[],expected
if(mode==='trial'){commands=trial.commands;expected=trial;assert(trial.reached&&commands.length===trial.tick)}else{
 assert(mode==='capsule'&&trial.sourceRevision==='9c9b6057e748332cb172de3b7a96a4158debb9c6')
 expected=trial.expected;const b=Buffer.from(trial.commands,'base64');assert.equal(b.toString('base64'),trial.commands);assert.equal(b.length,trial.runs*3)
 for(let i=0;i<b.length;i+=3){const code=b[i],n=b.readUInt16LE(i+1);assert(code<=11&&n>0);const steer=code%3-1,throttle=Math.floor(code/3)%2*.4,brake=Math.floor(code/6)*.4;for(let j=0;j<n;j++)commands.push({throttle,brake,steer,handbrake:0,nitro:false})}
 assert.equal(commands.length,expected.tick)
}
const target=expected.spec.stem,label=target===1167?'west-stem-contact':'west-other-stem-contact';assert([1166,1167].includes(target));
const [orig,obs,c0,c1,blocks,atlas,witness,wall]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls'),load('original','city/walls')])
for(const [side,pin]of [['original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'],['observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2']])assert.equal(sha(fs.readFileSync(path.resolve(pair,side,'src/city/walls.js'))),pin)
const sort=s=>[...s].sort((a,b)=>a-b),halo=p=>sort(new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz)))))
function state(g){const p=g.player,d=p.dynamics;return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p),wall:{rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
const a=new orig.City(668,31,'sport'),b=new obs.City(668,31,'sport');c0.setWeather(a,'clear');c1.setWeather(b,'clear');const p=a.player,initial=a.warps;assert.deepEqual(state(a),state(b));witness.drainRouteWitness()
let tick=0,seq=[189],first={189:0},pressureByID={},pressureCount=0,trafficTicks=[],hitTicks=[],foot=new Set(halo(p)),firstNew=null,peak=0,maxRoad=0,roadTicks=0,perOwner={},rows=[],contact=null
for(const command of commands){
 const before=halo(p),oldTraffic=a.trafficFlow.destroyed,oldHits=a.hits,pre=state(a),candidateIDs=wall.bodyWallCandidates(p.x,p.z).map(x=>x.serial)
 assert([0,.4].includes(command.throttle)&&[0,.4].includes(command.brake)&&[-1,0,1].includes(command.steer)&&!command.nitro&&command.handbrake===0)
 a.step(1/120,command);b.step(1/120,command);tick++
 const q=state(a),t=state(b),pressure=witness.drainRouteWitness();assert.deepEqual(q,t)
 assert(q.ground==='terrain'&&!q.airborne&&!q.reverse&&!q.ridge&&!q.loose&&!q.streetTotal&&!q.bankRate&&!q.endRate&&q.warp===initial&&q.footprint.every(k=>all137.has(k))&&q.footprint.length<=4&&atlas.oceanDepth(p.x,p.z)===0&&atlas.reefBoundary(p.x,p.z)>=182)
 if(pressure.length){assert(!contact&&tick===expected.first.tick&&pressure.length===1&&pressure[0].serial===target&&pressure[0].kind==='strike'&&q.hits===1);assert.deepEqual(pressure,expected.first.pressure);pressureCount+=pressure.length;pressureByID[target]=1;const at=pressure[0];const exactCandidates=wall.bodyWallCandidates(at.x,at.z).map(x=>x.serial);assert.deepEqual(exactCandidates,[1166,1167]);contact={tick,pressure,pre,candidateIDs,exactCandidates,post:q}}
 if(a.trafficFlow.destroyed!==oldTraffic)trafficTicks.push({tick,owner:q.owner,destroyed:a.trafficFlow.destroyed});if(a.hits!==oldHits)hitTicks.push({tick,owner:q.owner,hits:a.hits})
 if(seq.at(-1)!==q.owner){seq.push(q.owner);first[q.owner]??=tick}
 if(!firstNew&&q.footprint.some(id=>!known.has(id)))firstNew={tick,ids:q.footprint.filter(id=>!known.has(id))}
 for(const id of [...before,...q.footprint])foot.add(id)
 const o=perOwner[q.owner]??(perOwner[q.owner]={centerTicks:0,roadTicks:0,first:tick,last:tick});o.centerTicks++;o.last=tick;if(q.roadDistance<8){roadTicks++;o.roadTicks++};maxRoad=Math.max(maxRoad,q.roadDistance);peak=Math.max(peak,q.v)
 const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...stageState}=q;rows.push({command:{throttle:command.throttle,brake:command.brake,steer:command.steer,handbrake:0,nitro:false},state:stageState,sourceFootprint:footprint})
}
const recovery=a.recoveryPoint(),recoveryOwner=blocks.chunkIndex(recovery.x,recovery.z),recoveryDelta=Math.hypot(recovery.x-p.x,recovery.z-p.z),recoveryHalo=halo(recovery)
assert.equal(tick,expected.tick);assert.deepEqual(seq,expected.owners);assert.deepEqual(recovery,expected.recovery);assert.deepEqual(recoveryHalo,expected.recoveryHalo);assert.equal(recoveryOwner,111);assert.equal(pressureCount,1);assert.deepEqual(trafficTicks,[{tick:1951,owner:187,destroyed:1}]);assert.deepEqual(hitTicks,[{tick:expected.first.tick,owner:111,hits:1}]);assert(contact)
const meta={label,sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',sourceNoTravel:true,ticks:tick,owners:seq,first,footprint:sort(foot),old134Refusal:{tick:firstNew.tick+1,missing:firstNew.ids},sourceContactPressure:pressureCount,pressureByID,trafficTicks,hitTicks,contact,recovery,recoveryOwner,recoveryHalo,recoveryDelta,perOwner,roadTicks,maxRoad,peak}
fs.mkdirSync(out,{recursive:true});const bytes=Buffer.from(JSON.stringify({...meta,rows})+'\n'),tapeSHA=sha(bytes);fs.writeFileSync(path.join(out,label+'.json'),bytes);
if(mode==='capsule'){assert.equal(trial.tapeSHA,tapeSHA);assert.deepEqual(trial.meta,meta)}
else{let runs=[];for(const c of commands){const code=c.steer+1+3*(c.throttle/.4)+6*(c.brake/.4);if(runs.length&&runs.at(-1)[0]===code&&runs.at(-1)[1]<65535)runs.at(-1)[1]++;else runs.push([code,1])}
 const tape=Buffer.alloc(runs.length*3);runs.forEach(([code,count],i)=>{tape[i*3]=code;tape.writeUInt16LE(count,i*3+1)})
 const {commands:omit,...e}=expected,pack=Buffer.from(JSON.stringify({schema:1,sourceRevision:meta.sourceRevision,expected:e,commands:tape.toString('base64'),runs:runs.length,tapeSHA,meta})+'\n');fs.writeFileSync(path.join(out,label+'.capsule.json'),pack);console.log('STEM_CAPSULE',pack.length,sha(pack))}
console.log('STEM_ORIGINAL_PAIR_PASS',JSON.stringify({ticks:tick,tapeSHA,sourceContactPressure:pressureCount,contact:{tick:contact.tick,pressure:contact.pressure,exactCandidates:contact.exactCandidates,post:contact.post},recovery,recoveryHalo,recoveryDelta,mileage:p.s}))
