// Real source trajectories, existing original pose witness, verbatim City
// camera block, actual original boomLength/height/Three projection. No game
// render, audio, server, artificial wall geometry or native state injection.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex')
const [source,posePath,output]=process.argv.slice(2);assert(source&&posePath&&output&&process.argv.length===5);assert.equal(git('rev-parse',pin+':src'),tree)
const session=JSON.parse(await readFile(source)),poses=JSON.parse(await readFile(posePath));assert.equal(session.sourceRevision,pin);assert.equal(poses.pin,pin)
const work=await mkdtemp(join(tmpdir(),'source-city-chase-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths,'package.json');execFileSync('tar',['-xf',archive,'-C',work])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,blocks,grid,walls,pass,drive,nitro,rides,mountain]=await Promise.all(['node_modules/three/build/three.module.js','src/city/blocks.js','src/city/atlas.js','src/city/walls.js','src/city/pass-camera.js','src/drive-camera.js','src/nitro-view.js','src/city/test-rides.js','src/mountain-camera.js'].map(load))
 assert.equal(T.REVISION,'187');const ids=[170,171,188,189],qualified=(x,z)=>ids.includes(blocks.chunkIndex(x,z))
 const fixture=JSON.parse(await readFile(join(root,'native/ios/city-lab/world/fixtures/HeliosOrbitalTiles.json'),'utf8'))
 const pins={170:'5832f24755c914a489b676e2ab4cbe2285605617cf259bc60aa514a5e14987eb',171:'0149f3522ace31f89997280a6d8648bc92684d8d0177a3fb0666f764dfa3b345',188:'3603ee2b037a9d1927042a9ef80cd1ee59275b2e8f15c1c1defb17bf25a6e484',189:'675e3d35c8e55f2c33bb66adca1c4cb28aaae1870fe1089cbe165c8b4941ef73'}
 // Independently regenerate camera-only SHA receipts from the actual source
 // static nearby arrays, source rail local fields and 41² original lattice.
 const unique=new Set(),railIDs=new Set()
 for(const id of ids){
   const t=blocks.chunks[id],pieces=[],u=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);pieces.push(b)},d=n=>{const b=Buffer.alloc(8);b.writeDoubleLE(n===0?0:n);pieces.push(b)},h=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);pieces.push(b)}
   const expected=fixture.tiles.find(t=>t.id===id);assert.deepEqual(t.nearby.map(o=>o.serial),expected.staticNearby)
   u(id);u(t.nearby.length)
   for(const b of t.nearby){
     assert(['tower','sceneProp','portal'].includes(b.kind)&&!b.tapeBeachShelter&&!b.copperStem&&!b.galleryLamp&&!b.orchidStem&&b.area===4)
     const stored=fixture.staticRecords.find(x=>x.serial===b.serial);assert(stored);assert.equal(stored.kind,b.kind)
     unique.add(b.serial);u(b.serial);u(['tower','sceneProp','portal'].indexOf(b.kind));for(const k of ['x','y','z','w','d','h','top','area']){assert.equal(b[k]===0?0:b[k],stored[k]);d(b[k])}
     if(b.mouthRail){railIDs.add(b.serial);u(1);for(const k of ['c','s','hw','hd']){assert.equal(b.mouthRail[k]===0?0:b.mouthRail[k],stored.rail[k]);d(b.mouthRail[k])}}else{assert(!stored.rail);u(0)}
   }
   const col=id%18,row=Math.floor(id/18)
   for(let j=0;j<=40;j++)for(let i=0;i<=40;i++)h(grid.heights[((row*40+j)%grid.tiles)*grid.tiles+(col*40+i)%grid.tiles])
   assert.equal(sha(Buffer.concat(pieces)),pins[id])
 }
 assert.equal(unique.size,38);assert.equal(railIDs.size,4)
 const view=await readFile(join(work,'src/city/view.js'),'utf8'),lens=await readFile(join(work,'src/lens.js'),'utf8'),world=await readFile(join(work,'src/world.js'),'utf8'),wallText=await readFile(join(work,'src/city/walls.js'),'utf8')
 for(const clause of ['const comfort=reduced?0:1,portrait=w/h<1','camera.near=fp||bonnet||g.cinematic ? .1 : .23','camera.far=915','camera.fov=lens.framedFov(camera.fov)','commitCityProjection(camera,w,h,devCameraActive?undefined:offset)'])assert(view.includes(clause))
 assert(world.includes('camera.aspect=aspect'));assert(lens.includes('return wideActive()?updateWide():lensFlags.x?fisheyeFov(fov,lensFlags.x):fov'))
 // Execute the actual original stock FOV expression, branch exterior mount
 // block and actual source pass/mount/projection helpers. The exact reduced
 // bearing/base comes from the independently regenerated pose witness.
 const fovLine=view.match(/camera\.fov=\(fp\?64:portrait\?64:53\)[^\n]*/)?.[0];assert(fovLine)
 const start=view.indexOf('      const wing=!test&&hero.userData.tallWing'),end=view.indexOf('\n    }\n    const offset=mountainChase',start);assert(start>=0&&end>start)
 const body=view.slice(start,end)
 const cameraBlock=new Function('p','g','hero','w','h','dt','reset','base','bearing','boom','camera','target','T','boomLength','elevation','wrap','smooth','stockRackLift','bike','heli',`const fp=false,bonnet=false,close=false,air=false,test=0,cinema=false,chaseMount=null,comfort=0,portrait=w/h<1,turn=0,tilt=0,drive=0,push=0,roadRush=0,hot=false,sn=Math.sin(bearing),cs=Math.cos(bearing);\n${fovLine}\n${body}\nreturn {boom,squeezed,want,rise};`)
 const framed=new Function('fov','wideActive','lensFlags','updateWide','fisheyeFov','return '+lens.match(/return wideActive\(\)\?updateWide\(\):lensFlags\.x\?fisheyeFov\(fov,lensFlags\.x\):fov/)?.[0].slice(7))
 // Source actual boomLength directly called. For diagnostic serial order
 // only, instrument its exact source body (specialized branches below are
 // provably absent in qualified tiles) and assert unchanged numeric result.
 const bs=wallText.indexOf('export function boomLength('),be=wallText.indexOf('\n}\n',bs)+2;assert(bs>=0&&be>bs)
 const original=wallText.slice(bs,be).replace('export function boomLength','function boomLength')
 assert.equal(original.split('if(first<last)allowed=first').length,2)
 const instrumented=original.replace('let allowed=length','let allowed=length,limits=[]').replace('if(first<last)allowed=first','if(first<last){allowed=first;limits.push(b.serial)}').replace('return allowed','return {allowed,limits}')
 const diagnostic=new Function('solidsAt','wrap',instrumented+';return boomLength;')(blocks.solidsAt,grid.wrap)
 const rays=[],stats={shortened:0,rail:0,zero:0},probe=(x,z,sn,cs,y,rise,length)=>{
   const mx=x-sn*length*.5,mz=z+cs*length*.5,id=blocks.chunkIndex(mx,mz),nearby=blocks.solidsAt(mx,mz).map(o=>o.serial)
   const p={x,z},allowed=walls.boomLength(p,sn,cs,y,rise,length,[])
   const traced=ids.includes(id)?diagnostic(p,sn,cs,y,rise,length,[]):null
   if(traced)assert.equal(traced.allowed,allowed)
   return {ray:{x,z,sn,cs,y,rise,length},midpointTile:id,nearby,limits:traced?.limits??[],allowed}
 }
 // Genuine source collider queries, not gameplay teleport. Exercise all 38
 // static objects and four rotated/local rail boxes, axes, height padding,
 // zero and partial clearance, positive/negative rises and midpoint seams.
 for(const serial of unique){
   const b=blocks.obstacles[serial]
   for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5,.37,1.2,2.4,-.7]){
     const sn=Math.sin(a),cs=Math.cos(a)
     // Start just outside the original actual obstacle extent along ray.
     const span=Math.min(Math.abs(sn)>1e-10?b.w*.5/Math.abs(sn):Infinity,Math.abs(cs)>1e-10?b.d*.5/Math.abs(cs):Infinity)
     for(const distance of [0,0.2,1.4,4.7,8.0])for(const rise of [0,1.2,-1.7]){
       const x=b.x+(span+distance)*sn,z=b.z-(span+distance)*cs
       for(const y of [b.y+.5,b.top+.27,b.top+.29]){
         const q=probe(x,z,sn,cs,y,rise,6.14);if(!ids.includes(q.midpointTile))continue
         rays.push(q);if(q.allowed<q.ray.length){stats.shortened++;if(q.allowed===0)stats.zero++;if(q.limits.some(id=>railIDs.has(id)))stats.rail++}
       }
     }
   }
 }
 assert(stats.shortened>100&&stats.rail>0&&stats.zero>0)
 const glToMetal=new T.Matrix4().set(1,0,0,0,0,1,0,0,0,0,.5,.5,0,0,0,1),traces=[]
 let total=0,occluded=0,secondCount=0,terrainClamp=0,reverse=0,refused=0,resizeCount=0
 function makeTrace(name,start,commands,samples,schedule){
   const c=new T.PerspectiveCamera(),target=new T.Vector3(),mount=new drive.DriveCamera(),mountainChase=pass.passChase(),nv=new nitro.NitroView(),hero={userData:{tallWing:false}}
   let boom=9,previousWidth=0,previousHeight=0;const rows=[]
   for(const [i,sample] of samples.entries()){
     const [w,h]=schedule(i),e=sample.expected,p={...e.pose.body,grade:e.pose.grade,roll:e.tyres.suspension.roll,airPitch:e.pose.airPitch,airY:0,ridge:0,prototype:0,reverse:e.pose.reverse,nitro:e.controls.assists.nitro},g={player:p,lookBack:false,cinematic:false,streets:{shelters:[]}}
     if(previousWidth&&(w!==previousWidth||h!==previousHeight))resizeCount++;previousWidth=w;previousHeight=h
     c.near=.23;c.far=915;c.aspect=w/h
     let calls=[],floor=null
     const ray=(p,sn,cs,y,rise,length,shelters)=>{assert.deepEqual(shelters,[]);const receipt=probe(p.x,p.z,sn,cs,y,rise,length);calls.push(receipt);return receipt.allowed}
     const elev=(x,z)=>{floor={x,z,y:grid.elevation(x,z)};return floor.y}
     const reset=sample.reset,r=cameraBlock(p,g,hero,w,h,sample.dt,reset,sample.base,sample.bearing,boom,c,target,T,ray,elev,grid.wrap,grid.smooth,mountain.stockRackLift,rides.bike,rides.heli);boom=r.boom
     assert.equal(nv.update(p.nitro,sample.dt,false,reset),0)
     const offset=mountainChase(g,c,w,h,null,false,false,sample.dt,0,0,reset,false,0,'chase',null);assert.equal(offset,undefined)
     mount.apply(c,p,sample.dt,false,reset,false,true,0);c.fov=framed(c.fov,()=>false,{x:0},()=>{throw Error('wide')},()=>{throw Error('fish')});pass.commitCityProjection(c,w,h,offset);c.updateMatrixWorld(true)
     assert.equal(c.fov,w/h<1?64:53);assert(floor&&calls.length===1+(r.squeezed>0?1:0))
     const permitted=calls.every(q=>ids.includes(q.midpointTile))&&qualified(floor.x,floor.z)
     const projection=glToMetal.clone().multiply(c.projectionMatrix),clip=projection.clone().multiply(c.matrixWorldInverse).elements
     rows.push({tick:sample.tick,dt:sample.dt,reset,width:w,height:h,permitted,eye:c.position.toArray(),target:target.toArray(),fov:c.fov,boom,squeezed:r.squeezed,terrainHeight:floor.y,bearing:sample.bearing,base:sample.base,calls,view:c.matrixWorldInverse.elements.slice(),projection:projection.elements.slice(),clip})
     if(!permitted){refused++;break}
     total++;if(calls[0].allowed<calls[0].ray.length)occluded++;if(calls.length===2)secondCount++;if(c.position.y===floor.y+.71&&floor.y+.71>sample.base+r.rise+1e-10)terrainClamp++;if(p.reverse)reverse++
   }
   const count=rows.at(-1).tick;traces.push({name,start,rows,commands:commands.slice(0,count)})
 }
 for(const trace of poses.traces){
   const raw=session.traces.find(x=>x.name===trace.name);assert(raw)
   const samples=trace.samples.map(s=>({...s,expected:s.tick?raw.rows[s.tick-1].expected:raw.initial}))
   for(const [name,schedule] of [['landscape',()=>[896,414]],['portrait',()=>[414,896]],['resize',i=>i%29<17?[896,414]:[414,896]]])makeTrace(trace.name+'/'+name,trace.start,trace.commands,samples,schedule)
 }
 // Actual source developer starts whose first tick was not admitted. Their
 // genuine initial committed camera is a valid boundary witness, not a
 // simulation restore or a custom injected source display pose.
 for(const trace of session.traces.filter(t=>!t.rows.length)){
   const e=trace.initial,b=e.pose.body;assert.equal(e.pose.slip,0)
   for(const [name,wh] of [['landscape',[896,414]],['portrait',[414,896]]])makeTrace(trace.name+'/'+name,trace.start,[],[{tick:0,dt:0,reset:true,expected:e,bearing:b.azimuth,base:b.altitude}],()=>wh)
 }
 assert(total>1000&&reverse>0&&resizeCount>0)
 await writeFile(output,JSON.stringify({pin,tree,pins,stats,rays,traces,coverage:{total,occluded,secondCount,terrainClamp,reverse,refused,resizeCount},sourceDigests:{view:sha(view),lens:sha(lens),walls:sha(wallText)}}))
 console.log('CITY_ORIGINAL_CHASE',JSON.stringify({total,occluded,secondCount,terrainClamp,reverse,refused,resizeCount,rays:rays.length,...stats,source:pin}))
} finally {await rm(work,{recursive:true,force:true})}
