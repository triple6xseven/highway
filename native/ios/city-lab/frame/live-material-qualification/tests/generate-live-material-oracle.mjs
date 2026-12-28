// Actual original clear Eco City source palette, weather and lamp anchor at
// the existing untouched original physics/Chase tape. No runtime source
// tape or native-derived expected values, no browser/GPU/game/audio launch.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {proveFourTileClear} from './prove-four-tile-clear.mjs'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex')
const [sessionPath,chasePath,output,legacyPath,mode]=process.argv.slice(2),fourTile=mode==='--four-tile';assert(sessionPath&&chasePath&&output&&(process.argv.length===6||fourTile&&process.argv.length===7))
const loadJSON=async p=>JSON.parse(await readFile(p,'utf8'))
const [session,chase,legacy]=await Promise.all([sessionPath,chasePath,legacyPath].map(loadJSON));assert.equal(session.sourceRevision,pin);assert.equal(session.sourceTree,tree);assert.equal(chase.pin,pin);assert.equal(chase.tree,tree);assert.equal(legacy.pin,pin)
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'source-live-clear-material-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,air,grid,biomes,pockets,cars,steer,suspension,takeoff,drive,illumination,graphics,visibility,rain,conditions,blocks,walls,burnout]=await Promise.all(['node_modules/three/build/three.module.js','src/city/air.js','src/city/atlas.js','src/city/biomes.js','src/city/pockets.js','src/cars.js','src/steering-pose.js','src/tumble-presentation.js','src/city/takeoff-pose.js','src/city/drive.js','src/illumination.js','src/graphics.js','src/visibility.js','src/rain.js','src/conditions.js','src/city/blocks.js','src/city/walls.js','src/physics/burnout.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.size,2160);assert.equal(grid.district,480)
 const sourceFiles=['src/city/air.js','src/city/atlas.js','src/city/grid.js','src/city/biomes.js','src/city/pockets.js','src/city/view.js','src/city/tide.js','src/city/keep.js','src/surface.js','src/world.js','src/rain.js','src/visibility.js','src/graphics.js','src/illumination.js','src/cars.js','src/steering-pose.js','src/tumble-presentation.js','src/city/takeoff-pose.js']
 const sourceDigests=Object.fromEntries(await Promise.all(sourceFiles.map(async name=>[name,sha(await readFile(join(work,name)))])))
 const [view,world,surface,tide,keep]=await Promise.all(['src/city/view.js','src/world.js','src/surface.js','src/city/tide.js','src/city/keep.js'].map(p=>readFile(join(work,p),'utf8')))
 assert(surface.includes('clock:0')&&surface.includes('flow:0')&&surface.includes('fullMirror:1,shadowRange:116,lampOrigin:new T.Vector4(),lampSpread:new T.Vector3()'))
 assert(tide.includes('const sonar=new T.Vector4()')&&tide.includes('u.choirChord.value=0\n    sonar.w=0')&&tide.includes('if(!group.visible)return'))
 assert(keep.includes('u.courtPulse={value:0}')&&keep.includes('uniforms.bellStrike.value=u.courtPulse.value=reduced?0:bell'))
 const exactLine=(s,l)=>{assert(s.includes(l),l);return l}
 const applyGraphics=new Function('u','pressure','plan','quality','e',[
   exactLine(world,"u.detail.value=pressure||plan.eco?0:quality==='ultra'?2:quality==='high'||(quality==='auto'&&plan.scale>=1.8)?1:0"),
   exactLine(world,'u.fullMirror.value=pressure||plan.simple?0:1'),
   exactLine(world,"u.shadowRange.value=plan.shadows==='off'?0:pressure||plan.eco||plan.shadows==='near'?38:116"),
   exactLine(world,'u.playerShadow.value=+e.playerShadow')
 ].join('\n'))
 const beforeLamps=new Function('u','p','g','dt','visibility',[
   exactLine(view,'u.clock.value+=dt'),exactLine(view,'u.reach.value=visibility.city'),exactLine(view,'u.horizonRange.value=Math.min(680,visibility.skyline)'),
   exactLine(view,'u.lift.value=p.airY'),exactLine(view,'u.carEye.value.set(p.brake,0,0)')
 ].join('\n'))
 const setTide=new Function('u','g','reduced',exactLine(view,'u.tideTime.value=g.time*(reduced ? .31 : 1)'))
 assert(view.includes('hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value)')&&view.includes('rain.apply(scene,g,eco,reduced,dt)')&&view.includes('sky(p,camera,eco)'))
 const quality='eco',device={ios:true,android:false,tier:'standard'},settings=graphics.normalizeGraphics({adaptiveQuality:false,experimental:{fisheyeMode:'off',playerShadow:false}}),plan=graphics.renderPlan(device,quality,settings)
 assert(plan.eco&&plan.simple&&!plan.pc&&!plan.adaptiveQuality&&plan.shadows==='auto'&&plan.experimental.playerShadow===false&&plan.experimental.fisheye===false&&plan.experimental.fisheyeOG===false)
 const stock=new drive.City(668,31,'sport').setup;assert.equal(stock.name,'ZXC mobile');assert.equal(stock.radius,.35);assert.equal(stock.cgHeight,.445)
 assert.deepEqual(illumination.optics[31],[[.520,.680,2.230,.082,.056,.44],[.760,.690,2.228,.158,.066,.60]])
 const v4=v=>v.toArray().concat(0,0,0,0).slice(0,4)
 const makeUniforms=()=>{
   const u={};for(const [key,value] of Object.entries({clock:0,flow:0,tideTime:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),fullMirror:1,detail:0,lampOrigin:new T.Vector4(),lampSpread:new T.Vector3(),carEye:new T.Vector3(),sonar:new T.Vector4(0,0,0,0),choirChord:0,lift:0,courtPulse:0,shadowRange:116,playerShadow:0,resolution:new T.Vector2()}))u[key]={value}
   const scene=new T.Scene(),sky=air.makeAtmosphere(scene,u),r=rain.rainCurtain(u,{storm:()=>{}},true),vis=new visibility.Visibility(u)
   applyGraphics(u,0,plan,quality,plan.experimental);vis.update(0,plan.eco?'eco':quality,0)
   assert.equal(vis.mode,'auto');assert.equal(vis.factor,.08);assert.equal(u.detail.value,0);assert.equal(u.fullMirror.value,0);assert.equal(u.shadowRange.value,38);assert.equal(u.playerShadow.value,0)
   return {u,scene,sky,r,vis}
 }
 const values=(u,camera)=>[v4(camera.position),...['zenith','haze','accent','marker','groundTint','lampOrigin','lampSpread','sonar','carEye','storm','squall'].map(n=>v4(u[n].value)),[u.clock.value,u.tideTime.value,u.submerged.value,u.abyss.value],[u.reach.value,u.horizonRange.value,u.twilight.value,u.detail.value],[u.fullMirror.value,u.lift.value,u.courtPulse.value,u.shadowRange.value],[u.playerShadow.value,u.choirChord.value,0,0]].map(v=>v.map(Math.fround))
 const palette=(u)=>[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value].map(Math.fround)
 const upper=Math.fround(.017502776179873857),cap=fourTile?Math.fround(.122):upper,scope=x=>x.x>=-120&&x.x<120&&x.z>=0&&x.z<240
 const proveRegion=p=>{
   assert(scope(p));const q=((Math.round((p.z+660)/720)%3)+3)%3
   assert.equal(biomes.influence(p.x,p.z,900,-660+720*q,238,270),0)
   for(const b of biomes.biomes)assert.equal(biomes.influence(p.x,p.z,b.x,b.z),0)
   for(const b of pockets.cityPockets)assert.equal(pockets.pocketWeight(p.x,p.z,b),0)
   assert.equal(grid.oceanDepth(p.x,p.z),0)
 }
 let total=0,expanded=0,maximum=0,min=1,actualLampRows=0,legacyDifference=0,zeroDt=0,sameTick=0,sampledRejected=0,extendedViews=0,extendedRejected=0,extendedMax=0
 const traces=chase.traces.map(trace=>{
   const name=trace.name.slice(0,trace.name.lastIndexOf('/')),rawSource=session.traces.find(t=>t.name===name);assert(rawSource&&rawSource.start===trace.start)
   const legacyTrace=legacy.traces.find(t=>t.name===trace.name);assert(legacyTrace)
   const hero=cars.makeCar(0xc2cbd8,'hero',31,{},true),spring=hero.children[0],mesh=spring.children[0],rack=new steer.SteeringPose()
   hero.updateMatrixWorld(true);assert.deepEqual(mesh.matrixWorld.elements,new T.Matrix4().elements);assert.equal(hero.userData.kit,0);assert.equal(hero.userData.tallWing,false)
   const {u,scene,sky,r,vis}=makeUniforms(),camera=new T.PerspectiveCamera();let oldTick=-1
   const rows=trace.rows.map((row,i)=>{
     assert(row.permitted);const e=row.tick?rawSource.rows[row.tick-1].expected:rawSource.initial,b=e.pose.body,q=e.tyres.suspension,a=e.controls.assists
     const p={...b,airY:0,ridge:0,prototype:0,roll:q.roll,pitch:q.pitch,grade:e.pose.grade,bank:e.pose.bank,airPitch:e.pose.airPitch,slip:e.pose.slip,heading:e.pose.heading,reverse:e.pose.reverse,tumbleRoll:e.pose.tumbleRoll,tumblePitch:e.pose.tumblePitch,s:e.pose.s,brake:a.brake,nitro:a.nitro,dynamics:{wheelAngle:a.wheelAngle,frontWheel:e.pose.frontWheel,rearWheel:e.pose.rearWheel}}
     assert(!b.airborne&&!p.tumbleRoll&&!p.tumblePitch);proveRegion(p);const g={player:p,time:e.pose.time,warps:0,lookBack:false,setup:stock}
     if(row.dt===0)zeroDt++;if(oldTick===row.tick)sameTick++;oldTick=row.tick
     u.resolution.value.set(row.width,row.height);camera.position.fromArray(row.eye);beforeLamps(u,p,g,row.dt,vis)
     rack.update(p,row.dt,row.reset,true,g.time,stock.radius);assert.equal(rack.angle,a.wheelAngle)
     assert.equal(takeoff.cityTakeoffPose(g),null)
     spring.position.y=.347+p.strut;hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)
     suspension.chassisPose(hero,p,p.x,p.altitude,p.z,takeoff.cityBodyPitch(g,null),-p.azimuth,p.bank,p.airPitch-p.grade,p.airY,stock.cgHeight,p.tumbleRoll,p.tumblePitch,e.ground.gx,e.ground.gz)
     hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value)
     r.apply(scene,g,true,true,row.dt);setTide(u,g,true);sky(p,camera,true)
     assert.deepEqual(u.storm.value.toArray(),[0,0,0,0]);assert.deepEqual(u.squall.value.toArray(),[0,0,0,0]);assert.equal(u.abyss.value,0);assert.equal(u.lift.value,0)
     assert.equal(u.sonar.value.w,0);assert.equal(u.courtPulse.value,0);assert.equal(u.choirChord.value,0);assert.deepEqual(u.marker.value.toArray(),[0,0,0])
     assert.deepEqual(u.lampSpread.value.toArray(),[.64,10.6,0])
     const raw=values(u,camera),allowed=raw[12][2]<=cap
     assert(allowed);assert.deepEqual(raw[0],row.eye.map(Math.fround).concat(0));assert.equal(raw[9][0],Math.fround(a.brake))
     if(raw[12][2]>upper)sampledRejected++;if(name==='east-seam-four-tile'){extendedViews++;if(raw[12][2]>upper)extendedRejected++;extendedMax=Math.max(extendedMax,u.submerged.value)}
     if(raw[12][2]>.01)expanded++;maximum=Math.max(maximum,u.submerged.value);min=Math.min(min,u.submerged.value);total++
     if(raw[6][0]!==1000&&raw[6][1]!==1000)actualLampRows++
     const old=legacyTrace.rows[i];assert.equal(old.tick,row.tick);if(JSON.stringify(raw)!==JSON.stringify(old.uniform))legacyDifference++
     const receipt={tick:row.tick,dt:row.dt,reset:row.reset,width:row.width,height:row.height,eye:row.eye,clip:row.clip,raw,sky:palette(u),clock:u.clock.value,tideTime:u.tideTime.value,allowed}
     if(fourTile)receipt.near=[b.x,b.z];return receipt
   })
   return {name:trace.name,start:trace.start,commands:trace.commands,rows}
 })
 assert.equal(total,chase.coverage.total);assert.equal(actualLampRows,total);assert.equal(legacyDifference,total)
 if(fourTile){assert(total>2712&&expanded>125&&sampledRejected===extendedRejected&&extendedRejected>100&&extendedViews>1000&&maximum>upper&&maximum<.089&&extendedMax===maximum)}
 else{assert.equal(total,2712);assert.equal(expanded,125);assert.equal(Math.fround(maximum),upper);assert.equal(sampledRejected,0)}
 // Independent source-wide 3m lattice plus seam-edge samples: all original
 // outlying quarter/biome/pocket masks zero. The historical sampled
 // upper is NOT equivalent to the entire four tiles. The explicit new
 // lane additionally proves the continuous canonical region bound.
 const {u,sky}=makeUniforms(),camera=new T.PerspectiveCamera(),probes=[];let gridRefused=0,gridMax=0,oldGridRefused=0
 const point=(x,z)=>{const p={x,z,nitro:0,airY:0};proveRegion(p);u.storm.value.set(0,0,0,0);sky(p,camera,true);const expected=palette(u),allowed=expected[12]<=cap;gridMax=Math.max(gridMax,u.submerged.value);if(!allowed)gridRefused++;if(expected[12]>upper)oldGridRefused++;const row={x,z,expected,allowed};if(fourTile)row.rawSubmerged=u.submerged.value;probes.push(row)}
 for(let z=0;z<240;z+=3)for(let x=-120;x<120;x+=3)point(x,z)
 for(const x of [-120,-.001,0,.001,119.99999])for(const z of [0,119.99999,120,120.00001,239.99999])point(x,z)
 assert(gridMax>maximum);assert.equal(oldGridRefused,1528)
 const bound=fourTile?await proveFourTileClear(work,grid,biomes,pockets,probes):null
 assert(fourTile?gridRefused===0&&bound.cap===cap:gridRefused>0)
 // Genuine original next committed source tick beyond the existing east
 // seam trace, not an injected position or a material-only fabricated view.
 // Original source permits the physical tick; the current material ceiling
 // is genuinely exceeded immediately. A native real session can reproduce
 // this boundary while preserving its committed physical result.
 const east=session.traces.find(t=>t.name==='east-seam'),g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');assert(g.travel('orbital',0,{x:-.5,z:116,azimuth:Math.PI/2}))
 for(const row of east.rows)g.step(1/120,row.command)
 assert.equal(g.player.x,east.rows.at(-1).expected.pose.body.x);assert.equal(g.player.z,east.rows.at(-1).expected.pose.body.z);assert.equal(g.time,east.rows.at(-1).expected.pose.time)
 sky(g.player,camera,true);const sourceBefore={x:g.player.x,z:g.player.z,time:g.time,submerged:fourTile?Math.fround(u.submerged.value):Math.fround(maximum)},command={throttle:.55,steer:0,brake:0,handbrake:0,nitro:false}
 assert.equal(burnout.lineLock(g.player,g.player.dynamics,g.surface,command),0);g.step(1/120,command)
 const bp=g.player;assert.equal(walls.bodyWallCandidates(bp.x,bp.z).length,0);assert(!bp.ridge&&!bp.airborne&&g.streets.total===0&&g.hits===0&&g.traffic.length===0);assert([170,171,188,189].includes(blocks.chunkIndex(bp.x,bp.z)));proveRegion(bp)
 sky(bp,camera,true);const after=palette(u);assert(after[12]>upper)
 const boundary={trace:'east-seam/landscape',before:sourceBefore,command,tick:east.rows.length+1,x:bp.x,z:bp.z,time:g.time,expected:after,allowed:fourTile}
 const result={pin,tree,sourceDigests,settings:{quality,visibility:'auto',adaptive:false,factor:.08,reach:Math.fround(292+172*.08),horizon:Math.fround(Math.min(680,643+213*.08)),detail:0,fullMirror:0,shadowRange:38,playerShadow:0},total,expanded,maximum,min,actualLampRows,legacyDifference,zeroDt,sameTick,gridRefused,gridMax,probes,traces,boundary}
 if(fourTile){
   // Genuine original clear/rain/mist/reef/outside source material queries
   // and actual high graphics plan, NOT arbitrary native physics states.
   // For out-of-sector source queries the canonical first real camera is
   // only a uniform fixture; no foreign camera/view authority is implied.
   const rejections=[],first=traces[0].rows[0]
   for(const [label,weather,site,quality] of [
     ['rain','rain',null,'eco'],['mist','mist',null,'eco'],['abyss','clear',{x:0,z:-840,azimuth:0},'eco'],
     ['outside','clear',{x:120,z:116,azimuth:Math.PI/2},'eco'],['high','clear',null,'high']
   ]){
     const game=new drive.City(668,31,'sport');if(site)assert(game.travel('orbital',0,site));conditions.setWeather(game,weather)
     const {u,scene,sky,r,vis}=makeUniforms(),camera=new T.PerspectiveCamera(),p=game.player
     if(quality==='high'){
       const high=graphics.renderPlan({ios:false,android:false,tier:'standard'},quality,settings);applyGraphics(u,0,high,quality,high.experimental);vis.update(0,quality,0)
     }
     u.resolution.value.set(first.width,first.height);camera.position.fromArray(first.eye);beforeLamps(u,p,game,0,vis)
     const hero=cars.makeCar(0xc2cbd8,'hero',31,{},true),rack=new steer.SteeringPose();rack.update(p,0,true,true,game.time,stock.radius)
     hero.children[0].position.y=.347+p.strut;hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)
     suspension.chassisPose(hero,p,p.x,p.altitude,p.z,takeoff.cityBodyPitch(game,null),-p.azimuth,p.bank,p.airPitch-p.grade,p.airY,stock.cgHeight,p.tumbleRoll,p.tumblePitch,game.ground.gx,game.ground.gz)
     hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value);r.apply(scene,game,quality==='eco',true,0);setTide(u,game,true);sky(p,camera,quality==='eco')
     const raw=values(u,camera);assert(raw.flat().every(Number.isFinite))
     if(label==='rain'||label==='mist')assert(scope(p)&&raw[10].some(v=>v!==0))
     if(label==='abyss')assert(raw[12][3]===1&&raw[12][2]===1&&!scope(p))
     if(label==='outside')assert(raw[12][3]===0&&raw[12][2]<cap&&!scope(p))
     if(label==='high')assert(scope(p)&&raw[13][3]===1&&raw[14][3]===116)
     rejections.push({label,near:[p.x,p.z],raw})
   }
   result.fourTile={bound,sampledRejected,extendedViews,extendedRejected,extendedMax,oldGridRefused,rejections}
 }
 await writeFile(output,JSON.stringify(result));console.log(fourTile?'CITY_FOUR_TILE_CLEAR_MATERIAL_ORIGINAL':'CITY_LIVE_CLEAR_MATERIAL_ORIGINAL',JSON.stringify({total,expanded,maximum,min,actualLampRows,legacyDifference,zeroDt,sameTick,gridProbes:probes.length,gridRefused,gridMax,boundaryTick:boundary.tick,boundarySubmerged:boundary.expected[12],source:pin,sourceDigest:sha(await readFile(output)),...(fourTile?{bound,sampledRejected,extendedViews,extendedRejected,extendedMax,oldGridRefused,rejections:result.fourTile.rejections.map(r=>r.label)}:{})}))
} finally {await rm(work,{recursive:true,force:true})}
