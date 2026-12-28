// Actual pinned fictional City.step + City.recoveryPoint + travel. No
// renderer/audio/UI imports, source modification or native state inputs.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createRecoveryWitness,point} from '../vehicle-checkpoint/tests/checkpoint-witnesses.mjs'
import {greenSnapshot} from '../vehicle-green-start/tests/green-start-witnesses.mjs'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert(process.argv.length===3&&process.argv[2])
assert.equal(`${process.version} ${process.platform} ${process.arch} ${process.versions.v8}`,'v24.24.0 linux x64 13.6.233.17-node.66')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'native-city-stage-authority-pin-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p)),tar=join(work,'src.tar');git('archive','-o',tar,pin,...paths);execFileSync('tar',['-xf',tar,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href)
 const [drive,blocks,atlas,rampWalls,conditions]=await Promise.all(['city/drive','city/blocks','city/atlas','city/ramp-walls','conditions'].map(load))
 const witness=createRecoveryWitness({drive,blocks,atlas,rampWalls}),dt=1/120,east=[170,171,188,189],west=[169,170,187,188],all=[169,170,171,187,188,189]
 function fresh(x,z,azimuth){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');assert(g.travel('orbital',0,{x,z,azimuth}));assert.equal(g.setup.name,'ZXC mobile');return g}
 const cmd=(throttle,brake=0)=>({steer:0,throttle,brake,handbrake:0,nitro:false})
 const mark=(a,base)=>Array.from(a,(value,id)=>({id,value})).filter(x=>x.value!==base)
 const streetHit=e=>({id:e.id,seq:e.seq,at:e.at,sound:e.sound,vx:e.vx,vz:e.vz,negativeZeroX:Object.is(e.vx,-0),negativeZeroZ:Object.is(e.vz,-0)})
 function snap(g,ticks){const p=g.player,d=p.dynamics,f=g.trafficFlow,s=g.streets
   assert(!p.airborne&&p.airY===0&&p.airV===0&&!p.ridge&&!g.ground.ramp&&!g.ground.structure&&all.includes(blocks.chunkIndex(p.x,p.z)))
   return {ticks,owner:blocks.chunkIndex(p.x,p.z),time:g.time,s:p.s,warp:g.warps,
     body:{x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,heading:p.heading,yaw:p.yaw,slip:p.slip,grade:p.grade,bank:p.bank,airPitch:p.airPitch,kerbLift:p.kerbLift,roadPulse:p.roadPulse,roadSound:p.roadSound,reverse:p.reverse,gear:p.gear,longitudinal:d.longitudinal,lateral:d.lateral,yawRate:d.yawRate,frontWheel:d.frontWheel,rearWheel:d.rearWheel},
     floor:{y:g.ground.y,gx:g.ground.gx,gz:g.ground.gz},patch:{words:Array.from(new Uint32Array(g.wheels.patches.buffer)),ready:!!g.wheels.ready,quiet:g.wheels.quiet,time:ticks?g.time:null},
     tank:p.tank,empty:p.empty,closePasses:p.closePasses,checkpoint:point(g.recovery),
     wall:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null},
     traffic:{clock:f.clock,until:f.until,combo:f.combo,reward:f.reward,serial:f.serial,destroyed:f.destroyed,last:mark(f.last,-100),hiddenUntil:mark(f.hiddenUntil,0),parkedUntil:mark(f.parkedUntil,0),bursts:f.bursts.map(b=>({...b,negativeZeroSpeed:Object.is(b.speed,-0)})),cache:{time:Number.isFinite(f.contacts.time)?f.contacts.time:null,x:f.contacts.x??null,z:f.contacts.z??null,ids:f.contacts.cars.map(c=>c.id)}},
     street:{total:s.total,revision:s.revision,until:s.until,time:ticks?g.time:null,active:[...s.active.values()].map(streetHit),queue:s.queue.map(streetHit),audio:s.audio?streetHit(s.audio):null},
     green:greenSnapshot(g.greenStart,f.clock)}
 }
 function trace(name,start,x,z,at,end,recipe){const g=fresh(x,z,-Math.PI/2),twin=fresh(x,z,-Math.PI/2),initial=snap(g,0),rows=[];let action,active=east,transitions=[]
   for(let n=0;n<end;n++){
     if(n===at){
       const selection=witness.selection(g),spot=g.recoveryPoint(),observed=twin.recoveryPoint();assert(spot);assert.deepEqual(spot,observed);assert.deepEqual(point(spot),selection.point)
       const before=snap(g,n);assert.deepEqual(before,snap(twin,n))
       for(const game of [g,twin]){const destination=game.recoveryPoint();assert(game.travel(game.lastStop,0,{...destination,vista:game.lastVista}));game.player.invulnerable=2}
       const after=snap(g,n);assert.deepEqual(after,snap(twin,n));assert.equal(after.ticks,before.ticks);assert.equal(after.time,before.time);assert.equal(after.s,before.s);assert.equal(after.warp,before.warp+1);assert.deepEqual(after.patch.words,before.patch.words);assert.equal(after.patch.ready,false);assert.equal(after.patch.quiet,0)
       assert.deepEqual(after.traffic,{...before.traffic,combo:0,until:0});assert.deepEqual(after.street,before.street);assert.deepEqual(after.green,before.green);assert.equal(after.tank,before.tank);assert.equal(after.empty,before.empty);assert.equal(after.body.v,0);assert.equal(after.wall.invulnerable,2);assert.equal(after.checkpoint.s,before.s)
       action={tick:n,selection,before,after,active:[...active]}
     }
     const x=g.player.x,next=x< -105?west:x> -95?east:active;if(next!==active){active=next;transitions.push({beforeTick:n+1,ids:[...active]})}
     const command=recipe(n);g.step(dt,command);twin.step(dt,command);const expected=snap(g,n+1);assert.deepEqual(expected,snap(twin,n+1));assert(active.includes(expected.owner),'source physical window failed raw witness');rows.push({command,expected,active:[...active]})
   }
   assert(action);return {name,start,initial,rows,action,transitions}
 }
 const cross=trace('west-body-east-cached','trafficWestReverse',-85,112,307,900,n=>n<345?cmd(.55):cmd(0,.85))
 assert.equal(cross.action.before.owner,169);assert.equal(cross.action.after.owner,170);assert.equal(cross.action.before.body.x,-120.15506726138331);assert.equal(cross.action.after.body.x,-112.03380928218975);assert(cross.action.selection.cached&&cross.action.before.traffic.destroyed===1);assert.deepEqual(cross.transitions.map(x=>x.beforeTick),[233,765]);
 const patch=trace('visual-center-missing-west-gradient','trafficWestTruck',-85,105,285,585,n=>n<285?cmd(.55):n<435?cmd(.45):cmd(0,.85))
 assert.deepEqual(patch.action.before.patch.words,[0,0,1031621062,1039373085]);assert(patch.action.before.body.kerbLift>0);assert.equal(patch.action.before.traffic.destroyed,1);assert.equal(patch.action.before.street.total,1);assert.equal(patch.action.before.owner,170);assert.equal(patch.action.after.owner,170);assert.equal(patch.action.after.body.x,-120)
 const missingWest=patch.action.selection.queries.flatMap(q=>q.refs).filter(r=>!east.includes(r.id));assert(missingWest.some(r=>r.id===169&&r.kind==='gradient'))
 const missing=[['checkpointUnsafeStop',-52,7,0],['checkpointEastOutside',108,30,0]].map(([start,x,z,a])=>{const game=fresh(x,z,a),selection=witness.selection(game);const outside=selection.queries.flatMap(q=>q.refs).filter(r=>!all.includes(r.id));assert(outside.length);return {start,initial:snap(game,0),selection,outside}})
 const traces=[cross,patch],out={sourceRevision:pin,sourceTree:tree,visualTileIDs:east,physicalTileIDs:all,traces,missing};await writeFile(process.argv[2],JSON.stringify(out))
 console.log('CITY_STAGE_AUTHORITY_SOURCE',JSON.stringify({ticks:traces.reduce((n,t)=>n+t.rows.length,0),traces:traces.map(t=>({name:t.name,tick:t.action.tick,from:t.action.before.owner,to:t.action.after.owner,point:t.action.selection.point,transitions:t.transitions,words:t.action.before.patch.words})),missing:missing.map(m=>[m.start,m.outside[0]])}))
}finally{await rm(work,{recursive:true,force:true})}
