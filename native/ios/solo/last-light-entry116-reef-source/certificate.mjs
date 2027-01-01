import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
const [repo,sourcePins,collision,tapeFile]=process.argv.slice(2),pins=JSON.parse(fs.readFileSync(sourcePins)),sha=b=>createHash('sha256').update(b).digest('hex')
for(const [p,,hash] of pins.rows)assert.equal(sha(fs.readFileSync(path.join(repo,p))),hash,p)
const c=fs.readFileSync(collision);assert.equal(sha(c),'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48')
const manifest=JSON.parse(c),tile=manifest.tiles[116],source=p=>import(pathToFileURL(path.resolve(repo,p)).href)
const {elevation,elevationGradient,street,reefBoundary,oceanDepth,region,wrap}=await source('src/city/atlas.js')
const {floorAt}=await source('src/city/drive.js'),{insideSolid,chunkIndex}=await source('src/city/blocks.js')
const {bodyWallCandidates}=await source('src/city/walls.js'),{contactsAt}=await source('src/city/street-plan.js')
const {rampBlocksStop}=await source('src/city/ramp-walls.js'),{challengeGatesActive}=await source('src/city/street.js'),{streetTouches}=await source('src/city/street-footprints.js')
const t=fs.readFileSync(tapeFile);assert.equal(sha(t),'db74cdee8046234e755e1a5834caa6c0f8abacb565166166c6173d588d08292d')
const tape=JSON.parse(t)
const lowX=-4,highX=-2,lowZ=-351,highZ=-240,halo=9
assert.deepEqual([tile.x,tile.z,tile.region,tile.floorRamps,tile.pool],[-120,-360,1,[],null])
const disjoint=(x0,x1,z0,z1)=>x1<lowX||x0>highX||z1<lowZ||z0>highZ
// Analytical conservative rectangle: all cached static candidates,
// including rock's .66 envelope + margin5, disjoint at ALL altitudes.
const staticIDs=tile.staticNearby,staticClearance=[]
for(const id of staticIDs){
 const q=manifest.staticRecords[id],factor=q.kind==='rock'?.66:.5
 const dx=q.w*factor+5,dz=q.d*factor+5
 assert(disjoint(q.x-dx,q.x+dx,q.z-dz,q.z+dz),id)
 staticClearance.push({id,dx,dz,x:q.x,z:q.z,clearance:Math.max(lowX-(q.x+dx),(q.x-dx)-highX,lowZ-(q.z+dz),(q.z-dz)-highZ)})
}
assert.equal(staticIDs.length,6)
// Original wall mask whole corridor lies in column15 and rows1..15.
const col=Math.floor((lowX+120)/7.5),first=Math.floor((lowZ+360)/7.5),last=Math.floor((highZ+360-.000001)/7.5)
assert.equal(col,Math.floor((highX+120)/7.5))
for(let row=first;row<=last;row++)assert.equal(tile.wallRows[row]&(1<<col),0)
const propIDs=[...new Set(tile.contactBins.flat())].sort((a,b)=>a-b),propClearance=[]
assert.deepEqual(propIDs,tile.streetOwned)
for(const id of propIDs){
 const q=manifest.streetRecords[id],r=q.queryRange
 if (id===8001) {
  assert.deepEqual([q.kind,q.x,q.z,q.y,q.w,q.d,q.h,q.mass,q.sound,q.cs,q.sn,q.queryRange],['post',-5.5,-340,0,.18,.18,4.7,34,'tin',1,0,5])
  assert(!disjoint(q.x-r,q.x+r,q.z-r,q.z+r),id)
 } else assert(disjoint(q.x-r,q.x+r,q.z-r,q.z+r),id)
 propClearance.push({id,r,clearance:Math.max(lowX-(q.x+r),(q.x-r)-highX,lowZ-(q.z+r),(q.z-r)-highZ)})
}
assert.equal(propIDs.length,26)
// Exact periodic terrain interpolation: all 3m vertices influencing
// center rectangle AND its ±1m original gradient queries are zero.
let latticeWords=0
for(let z=-354;z<=-237;z+=3)for(let x=-6;x<=0;x+=3){assert.equal(elevation(x,z),0);latticeWords++}
// Reef SDF simplifies to z+290 in this narrow longitudinal support
// rectangle even inside the environmental reef: a<0, b>a. For b<0,
// min(max(a,b),0)==b and hypot(...)=0. No geometric water floor.
const support={x:[lowX-halo,highX+halo],z:[lowZ-halo,highZ+halo]}
assert.deepEqual(support,{x:[-13,7],z:[-360,-231]})
assert(support.x[0]>-320&&support.x[1]<320)
for(const x of support.x)for(const z of support.z)assert([116,117,134,135].includes(chunkIndex(x,z)))
assert.equal(support.z[0]+290,-70)
let probes=0,sourceProps=0,postEnvelopeObservations=0,wetProbes=0
for(let ix=0;ix<=16;ix++)for(let iz=0;iz<=444;iz++){
 const x=lowX+ix/8,z=Math.min(highZ-.000001,lowZ+iz/4)
 assert.equal(chunkIndex(x,z),116);assert.equal(region(x,z),1)
 const f=floorAt(x,z,0);assert.equal(f.y,0);assert.equal(f.gx,0);assert.equal(f.gz,0);assert(!f.ramp&&!f.structure)
 assert(street(x,z)<=4);assert(!insideSolid(x,.7,z,2.5));assert(!rampBlocksStop(x,z,0))
 assert.equal(bodyWallCandidates(x,z).length,0)
 for(const q of contactsAt(x,z)){
  sourceProps++
  const range=manifest.streetRecords[q.id].queryRange
  if(Math.abs(wrap(q.x-x))<=range&&Math.abs(wrap(q.z-z))<=range){
   assert.equal(q.id,8001);assert.equal(q.kind,'post');postEnvelopeObservations++
   assert(!streetTouches(q,q.x-x,q.z-z,0,1,2.06))
  }
 }
 for(const dx of [-halo,halo])for(const dz of [-halo,halo]){
  const X=x+dx,Z=z+dz;assert([116,117,134,135].includes(chunkIndex(X,Z)))
  assert(Math.abs(reefBoundary(X,Z)-(Z+290))<1e-12)
 }
 if(oceanDepth(x,z)>0)wetProbes++
 probes++
}
const start=tape.rows.findIndex(q=>q.owner===116)+1,stop=tape.rows.findIndex(q=>q.pose[1]<lowZ)+1,wet=tape.rows.findIndex(q=>q.depth>0)+1,full=tape.rows.findIndex(q=>q.depth===1)+1
assert.deepEqual([start,stop,wet,full],[552,769,645,694])
const postTicks=[]
for(let i=start-1;i<stop-1;i++){
 const row=tape.rows[i]
 assert.equal(row.pose[0],-3);assert.equal(row.pose[2],0);assert.equal(row.region,1)
 assert.equal(row.grip,1);assert.equal(row.loose,0);assert.equal(row.rank,2);assert.equal(row.overdrive,.063);assert.equal(row.refill,0)
 assert(!row.weather&&!row.gateEnabled&&!row.ramp&&!row.structure&&!row.airborne)
 assert.equal(row.wallHits,0);assert.equal(row.streetHits,0);assert.deepEqual(row.ground,[0,0,0])
 assert.deepEqual(row.postTouches,[])
 if(row.postQueries.length){assert.deepEqual(row.postQueries,[8001]);postTicks.push(i+1)}
}
assert.deepEqual(postTicks,Array.from({length:18},(_,i)=>740+i))
assert.equal(chunkIndex(-3,lowZ-9),116);assert.equal(chunkIndex(3,lowZ-9),117)
assert.equal(chunkIndex(-3,tape.rows[stop-1].pose[1]-9),98);assert.equal(chunkIndex(3,tape.rows[stop-1].pose[1]-9),99)
const firstWet=tape.rows[wet-1];assert.equal(firstWet.grip,1)
assert.equal(tape.rows[full-1].grip,1);assert(postEnvelopeObservations>0)
assert.equal(!!challengeGatesActive({prototype:0},false),false)
assert.equal(!!challengeGatesActive({prototype:0},true),true)
// Audit original revision, not the current checkout's newer unrelated files.
const rev=pins.sourceRevision
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',rev+':src'),pins.sourceTree)
const uses=git('grep','-n','-E','oceanDepth|reefBoundary',rev,'--','src').split('\n').map(l=>l.slice(rev.length+1))
const paths=[...new Set(uses.map(l=>l.split(':')[0]))].sort()
const expected=['src/city/air.js','src/city/atlas.js','src/city/monuments.js','src/city/orchid-stems.js','src/city/orchid-wash-art.js','src/city/reef-boundary.js','src/city/siren-dune-art.js','src/city/street-plan.js','src/main.js','src/replay/ui.js','src/split-view.js']
assert.deepEqual(paths,expected)
const original=p=>git('show',rev+':'+p),surface=original('src/city/drive.js'),weather=original('src/conditions.js'),reef=original('src/city/reef-boundary.js')
assert(surface.includes('r.grip=(p.loose?grip+(trail.grip-grip)*p.loose:grip)*game.grip*(game.weather?.grip??1)'))
assert(!surface.includes('oceanDepth')&&!surface.includes('reefBoundary'))
assert(weather.includes('w.grip=1-wet*.205-snow*.104'))
assert(reef.includes('new T.ShaderMaterial')&&reef.includes('transparent:true,depthWrite:false,forceSinglePass:true'))
const usePins=paths.map(p=>({p,git:git('rev-parse',rev+':'+p)}))
const {City}=await source('src/city/drive.js'),{setWeather,sampleWeather}=await source('src/conditions.js'),g=new City(123,31,'sport')
setWeather(g,'rain');assert.equal(sampleWeather(g.weather,0),.795)
console.log(JSON.stringify({owner:116,bounds:{x:[lowX,highX],z:[lowZ,highZ],zUpperExclusive:true},halo,support,analyticalReefBoundaryMin:-70,wallMask:{col,first,last},staticClearance,propClearance,latticeWords,probes,sourceProps,wetProbes,postEnvelopeObservations,postTicks,sourceEntry:start,physicalPrefixLastTick:stop-1,supportEnvelopeRefusal:stop,actualCenterWetTick:wet,actualCenterFullDepthTick:full,sourceMissingNextOwners:[98,99],exit:tape.rows[stop-1],wetFirst:firstWet,sourceCheckpointAtStop:tape.rows[stop-2].recovery,sourceRainGrip:.795,nativeRainAdmitted:false,sourceUsePins:usePins,sourceUses:uses,environmentalRenderingAudioReplayStillUnqualified:true},null,2))
