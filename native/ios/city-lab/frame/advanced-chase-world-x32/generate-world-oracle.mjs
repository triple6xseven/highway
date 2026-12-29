// Canonical full-world source camera geometry, actual original ray and
// view.js witnesses. Only source JS/JSON and exact Three are used.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66')
const [packPath,oraclePath,sourceSession,sourcePoses]=process.argv.slice(2)
assert(packPath&&oraclePath&&((!sourceSession&&!sourcePoses)||(sourceSession&&sourcePoses)))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'x32-chase-original-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths,'package.json')
 execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,blocks,grid,walls,column,canopy,copper,orchid,gallery,rock,surface,pass,drive,nitro,rides,mountain]=await Promise.all([
   'node_modules/three/build/three.module.js','src/city/blocks.js','src/city/atlas.js','src/city/walls.js',
   'src/city/column-profile.js','src/city/canopy-stems.js','src/city/copper-stems.js','src/city/orchid-stems.js','src/city/gallery-lamps.js',
   'src/city/rock-footprints.js','src/city/surface-tiles.js','src/city/pass-camera.js','src/drive-camera.js','src/nitro-view.js','src/city/test-rides.js','src/mountain-camera.js'
 ].map(load))
 assert.equal(T.REVISION,'187');assert.equal(blocks.chunks.length,324);assert.equal(grid.tiles,720);assert.equal(grid.cell,3)
 const columnRow=(shape,height,base,tip,dx=0,dz=0)=>({height,base,tip,dx,dz,apothem:shape.apothem,faces:shape.faces})
 const solids=blocks.obstacles.map((b,i)=>{
   assert.equal(b.serial,i)
   const {serial,kind,x,y,z,w,d,h,top,area}=b
   const rail=b.mouthRail?[b.mouthRail.c,b.mouthRail.s,b.mouthRail.hw,b.mouthRail.hd]:null
   let shape='slab',col=null,profile=null
   if(b.copperStem){
     const k=b.copperStem
     shape='copper';col=columnRow(k.shape,k.h,k.base,k.tip,k.dx,k.dz)
   }else if(b.kind==='canopy'){
     const stem=canopy.canopyStem(b);shape='canopy';col=columnRow(column.columnShape(9),canopy.canopyStemHeight(b,stem),stem.base,stem.tip)
   }else if(b.orchidStem){shape='orchid';col=columnRow(column.columnShape(7),h,b.orchidStem.base,b.orchidStem.tip)}
   else if(b.galleryLamp){shape='gallery';col=columnRow(column.columnShape(gallery.galleryLamp.n),h,w*.5,w*.5*gallery.galleryLamp.taper)}
   else if(kind==='rock'){
     const p=rock.rockProfile(b)
     shape='rock';if(p)profile={...p,spurShape:column.columnShape(5),spurs:p.spurs??[]}
   }
   assert(!rail||shape==='slab')
   return {serial,kind,x,y,z,w,d,h,top,area,rail,shape,column:col,profile,dynamic:!!b.tapeBeachShelter}
 })
 const nearby=blocks.chunks.map(t=>t.nearby.map(o=>o.serial))
 const pack={schema:1,sourceRevision:pin,sourceTree:tree,world:2160,obstacles:solids,nearby}
 const packBytes=Buffer.from(JSON.stringify(pack))
 assert.equal(sha(packBytes),'ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182','exact canonical camera world')
 await writeFile(resolve(packPath),packBytes,{flag:'wx'})
 const counts=Object.fromEntries([...new Set(solids.map(s=>s.shape))].map(k=>[k,solids.filter(s=>s.shape===k).length]))
 console.log('X32_CAMERA_WORLD_PACKAGE',JSON.stringify({bytes:packBytes.length,sha:sha(packBytes),solids:solids.length,nearbyRows:nearby.reduce((s,n)=>s+n.length,0),counts,dynamic:solids.filter(s=>s.dynamic).length,profiled:solids.filter(s=>s.profile).length}))
 // Instrument the actual walls.js implementation solely to identify ordered
 // shortening and potential state-dependent shelter queries. Compare every
 // numeric result to unchanged original walls.boomLength.
 const text=await readFile(join(work,'src/city/walls.js'),'utf8'),s=text.indexOf('export function boomLength('),e=text.indexOf('\n}\n',s)+2
 let f=text.slice(s,e).replace('export function boomLength','function boomLength')
 const raw=f
 const anchors=[
   ['let allowed=length','let allowed=length,limits=[],dynamic=false'],
   ['const b=obstacles[i]','const b=obstacles[i],before=allowed;try{'],
   ['if(b.tapeBeachShelter&&shelters?.[b.shelterId])continue','if(b.tapeBeachShelter&&Math.abs(wrap(b.x-p.x))<=b.w*.5+.37+allowed&&Math.abs(wrap(b.z-p.z))<=b.d*.5+.37+allowed)dynamic=true;\n    if(b.tapeBeachShelter&&shelters?.[b.shelterId])continue'],
   ['if(first<last)allowed=first\n  }','if(first<last)allowed=first\n  }finally{if(allowed<before)limits.push(b.serial)}\n  }'],
   ['return allowed','return {allowed,limits,dynamic}']
 ]
 for(const [a,b] of anchors){assert.equal(f.split(a).length,2,a);f=f.replace(a,b)}
 const diagnostic=new Function('solidsAt','wrap','copperStemBoom','canopyStemRadius','canopyBoom','orchidBoom','galleryLampBoom','rockDepthBound','rockProfile','rockBoom',f+';return boomLength;')(blocks.solidsAt,grid.wrap,copper.copperStemBoom,canopy.canopyStemRadius,canopy.canopyBoom,orchid.orchidBoom,gallery.galleryLampBoom,b=>b.area===6?Math.max(b.d*.66,.37*b.d+.275*b.w):b.d*.66,rock.rockProfile,rock.rockBoom)
 const probe=(x,z,sn,cs,y,rise,length)=>{
   const p={x,z},v=diagnostic(p,sn,cs,y,rise,length,[]),allowed=walls.boomLength(p,sn,cs,y,rise,length,[])
   assert.equal(v.allowed,allowed)
   const mx=x-sn*length*.5,mz=z+cs*length*.5,midpointTile=blocks.chunkIndex(mx,mz)
   return {ray:{x,z,sn,cs,y,rise,length},midpointTile,nearby:nearby[midpointTile],allowed,limits:v.limits,dynamic:v.dynamic}
 }
 const rays=[],heights=[],frames=[]
 // One real source object at a time; original static source shape, no
 // fake obstacles. Test both axis and angled rays + actual height slabs.
 for(const b of solids){
   for(const a of [0,Math.PI*.5,Math.PI,.37,-1.23]){
     const sn=Math.sin(a),cs=Math.cos(a),span=Math.min(Math.abs(sn)>1e-10?b.w*.5/Math.abs(sn):Infinity,Math.abs(cs)>1e-10?b.d*.5/Math.abs(cs):Infinity)
     for(const [distance,rise,dy] of [[.2,0,.5],[1.4,1.2,.27],[.7,-1.1,b.h-.08]]){
       const x=b.x+(span+distance)*sn,z=b.z-(span+distance)*cs,y=b.y+dy
       if(y>=-100&&y<=600)rays.push(probe(x,z,sn,cs,y,rise,6.14))
     }
   }
 }
 for(const tile of blocks.chunks)for(const [dx,dz] of [[0,0],[59.25,59.7],[-59.9,17.35],[13.17,-58.63],[2160.47,-2160.19]]){
   const x=tile.x+dx,z=tile.z+dz
   heights.push({x,z,value:grid.elevation(x,z)})
 }
 // Also exercise actual world seam and noncanonical periodic translations.
 for(const x of [-1080.1,-1080,-1079.99,1079.99,1080,1080.1,3240.002])for(const z of [-1080.003,1079.99,1080])heights.push({x,z,value:grid.elevation(x,z)})
 const view=await readFile(join(work,'src/city/view.js'),'utf8'),fovLine=view.match(/camera\.fov=\(fp\?64:portrait\?64:53\)[^\n]*/)?.[0]
 const start=view.indexOf('      const wing=!test&&hero.userData.tallWing'),end=view.indexOf('\n    }\n    const offset=mountainChase',start);assert(start>=0&&end>start&&fovLine)
 const cameraBlock=new Function('p','g','hero','w','h','dt','reset','base','bearing','boom','camera','target','T','boomLength','elevation','wrap','smooth','stockRackLift','bike','heli',
 `const fp=false,bonnet=false,close=false,air=false,test=0,cinema=false,chaseMount=null,comfort=0,portrait=w/h<1,turn=0,tilt=0,drive=0,push=0,roadRush=0,hot=false,sn=Math.sin(bearing),cs=Math.cos(bearing);\n${fovLine}\n${view.slice(start,end)}\nreturn {boom,squeezed,want,rise};`)
 const scene=new T.Scene(),u={reach:{value:0},resolution:{value:new T.Vector2()}}
 const draw=surface.surfaceTiles(scene,new T.MeshBasicMaterial(),u,new T.MeshBasicMaterial())
 const bits=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b.readUInt32LE()}
 const glToMetal=new T.Matrix4().set(1,0,0,0,0,1,0,0,0,0,.5,.5,0,0,0,1)
 function actualCamera(p,bearing,base,dt,reset,prior,w,h,reach){
   const c=new T.PerspectiveCamera(),target=new T.Vector3(),hero={userData:{tallWing:false}}
   const g={player:p,lookBack:false,cinematic:false,streets:{shelters:[]}}
   const calls=[]
   const ray=(p,sn,cs,y,rise,len)=>{const a=probe(p.x,p.z,sn,cs,y,rise,len);calls.push(a);return a.allowed}
   c.near=.23;c.far=915;c.aspect=w/h
   const a=cameraBlock(p,g,hero,w,h,dt,reset,base,bearing,prior,c,target,T,ray,grid.elevation,grid.wrap,grid.smooth,mountain.stockRackLift,rides.bike,rides.heli)
   const mount=new drive.DriveCamera(),passChase=pass.passChase(),nv=new nitro.NitroView()
   assert.equal(nv.update(0,dt,false,reset),0)
   const offset=passChase(g,c,w,h,null,false,false,dt,0,0,reset,false,0,'chase',null);assert.equal(offset,undefined)
   mount.apply(c,p,dt,false,reset,false,true,0);pass.commitCityProjection(c,w,h,offset);c.updateMatrixWorld(true)
   const clip=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
   const frustum=new T.Frustum().setFromProjectionMatrix(clip)
   u.reach.value=reach;u.resolution.value.set(w,h);draw(p,frustum,c.position)
   const bins=scene.children.map(m=>{
     const x=m.geometry.attributes.tileOrigin.array,out=[]
     for(let i=0;i<m.geometry.instanceCount;i++){const wx=x[i*2],wz=x[i*2+1],id=((grid.wrap(wz)+1050)/60)*36+(grid.wrap(wx)+1050)/60
       out.push([id,bits(wx),bits(wz)])
     }
     return out
   })
   const eye=c.position.toArray(),terrainHeight=grid.elevation(eye[0],eye[2])
   return {x:p.x,z:p.z,grade:p.grade,bearing,base,dt,reset,prior,w,h,reach,eye,target:target.toArray(),fov:c.fov,boom:a.boom,squeezed:a.squeezed,terrainHeight,calls,permitted:!calls.some(r=>r.dynamic),
     glClip:clip.elements,metalClip:new T.Matrix4().multiplyMatrices(glToMetal,clip).elements,bins:bins,clamped:eye[1]===terrainHeight+.71&&terrainHeight+.71>base+a.rise+1e-9}
 }
 // Source-derived controlled ground camera queries over actual 324
 // regions. These are not gameplay teleports or claimed physical admissions.
 for(const t of blocks.chunks)for(const [heading,w,h,reach] of [[0,896,414,305.76],[Math.PI,414,896,464]]){
   const x=t.x,z=t.z,p={x,z,grade:.05,roll:0,bank:0,ridge:0,airPitch:0,airY:0,v:0,prototype:0}
   const base=grid.elevation(x,z)
   frames.push(actualCamera(p,heading,base,0,true,9,w,h,reach))
 }
 // Castle approach, genuine source squeeze and damping, with deliberate
 // reset/bearing choices; not inferred from a fake physics integration.
 for(const z of [120,180,240,300,360,420,480,540,600,660,708,747,767,780]){
   const x=480,p={x,z,grade:.02,roll:0,bank:0,ridge:0,airPitch:0,airY:0,v:0,prototype:0},base=grid.elevation(x,z)
   frames.push(actualCamera(p,0,base,1/60,false,.4,896,414,305.76))
 }
 let actualPoseFrames=0
 if(sourceSession){
   const session=JSON.parse(await readFile(sourceSession)),poses=JSON.parse(await readFile(sourcePoses))
   assert.equal(session.sourceRevision,pin);assert.equal(poses.pin,pin)
   for(const trace of poses.traces){
     const raw=session.traces.find(x=>x.name===trace.name);assert(raw)
     let prior=9
     for(const [i,sample] of trace.samples.entries()){
       const v=sample.tick?raw.rows[sample.tick-1].expected:raw.initial,b=v.pose.body
       const p={...b,grade:v.pose.grade,roll:v.tyres.suspension.roll,airPitch:v.pose.airPitch,airY:0,ridge:0,prototype:0,reverse:v.pose.reverse,nitro:v.controls.assists.nitro}
       const dims=i%29<17?[896,414]:[414,896]
       const row=actualCamera(p,sample.bearing,sample.base,sample.dt,sample.reset,prior,...dims,305.76);prior=row.boom
       frames.push({...row,actualPose:{trace:trace.name,tick:sample.tick}});actualPoseFrames++
     }
   }
 }
 const shortened=rays.filter(r=>r.allowed<r.ray.length),supported=shortened.filter(r=>!r.dynamic)
 const limitingShapes=Object.fromEntries([...new Set(supported.flatMap(r=>r.limits.map(id=>solids[id].shape)))].map(k=>[k,supported.filter(r=>r.limits.some(id=>solids[id].shape===k)).length]))
 const witness={schema:1,sourceRevision:pin,sourceTree:tree,packSHA256:sha(packBytes),stats:{rays:rays.length,shortened:shortened.length,dynamic:rays.filter(r=>r.dynamic).length,limitingShapes,heights:heights.length,frames:frames.length,actualPoseFrames,refusedFrames:frames.filter(f=>!f.permitted).length,clamped:frames.filter(f=>f.clamped&&f.permitted).length},rays,heights,frames}
 const bytes=Buffer.from(JSON.stringify(witness));if(!sourceSession)assert.equal(sha(bytes),'477f8b6889628b39d3176d94a104cf27c5af90dc2d5765a60207b95961bcfa96','exact canonical full-world camera witness');await writeFile(resolve(oraclePath),bytes,{flag:'wx'})
 console.log('X32_CAMERA_ACTUAL_SOURCE',JSON.stringify({sha:sha(bytes),bytes:bytes.length,...witness.stats}))
}finally{await rm(work,{recursive:true,force:true})}
