// Actual pinned City.step source trajectory receipts plus the original
// Three.js chassis/sprung/instance matrices and actual visual rack/azimuth
// code. No solver state is injected, no web game/audio/network launched.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1',artPin='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(git('rev-parse',pin+':src'),tree)
const [source,output]=process.argv.slice(2);assert(source&&output&&process.argv.length===4)
const traces=JSON.parse(await readFile(source));assert.equal(traces.sourceRevision,pin);assert.equal(traces.sourceTree,tree)
const work=await mkdtemp(join(tmpdir(),'city-pose-source-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths,'package.json');execFileSync('tar',['-xf',archive,'-C',work])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,cars,suspension,steer,takeoff,grid,drive]=await Promise.all(['node_modules/three/build/three.module.js','src/cars.js','src/tumble-presentation.js','src/steering-pose.js','src/city/takeoff-pose.js','src/city/atlas.js','src/city/drive.js'].map(load))
 assert.equal(T.REVISION,'187')
 const stock=new drive.City(668,31,'sport').setup
 assert.equal(stock.name,'ZXC mobile');assert.equal(stock.radius,.35);assert.equal(stock.cgHeight,.445)
 const sourcePaths=['src/cars.js','src/steering-pose.js','src/city/view.js','src/tumble-presentation.js','src/city/takeoff-pose.js','src/city/atlas.js','src/main.js']
 const sourceDigests=Object.fromEntries(await Promise.all(sourcePaths.map(async p=>[p,sha(await readFile(join(work,p)))])))
 // The previous native asset pin's real car source is byte-identical;
 // prove its exact currently used binary layout and stock shape identity.
 assert.equal(sourceDigests['src/cars.js'],'2d6b60722de347e592a389118e8d3ae48a3707bdce4400ebba9350f3f48b1f33')
 assert.equal(git('rev-parse',artPin+':src/cars.js'),git('rev-parse',pin+':src/cars.js'))
 const assets=join(root,'native/ios/renderer/assets'),baseBytes=await readFile(join(assets,'ZxcMobile.json')),sideBytes=await readFile(join(assets,'materials/ZxcMobile.materials.json'))
 assert.equal(sha(baseBytes),'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca');assert.equal(sha(sideBytes),'26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd')
 const base=JSON.parse(baseBytes),side=JSON.parse(sideBytes),parts=side.opaque.parts
 assert.equal(base.sourceRevision,artPin);assert.equal(side.sourceRevision,artPin);assert.equal(base.vehicleId,31);assert.equal(side.vehicleId,31)
 assert.deepEqual(parts.map(({firstVertex,vertexCount,firstIndex,indexCount})=>[firstVertex,vertexCount,firstIndex,indexCount]),[[0,19024,0,45948],[19024,1115,45948,2712],[20139,1115,48660,2712],[21254,1115,51372,2712],[22369,1115,54084,2712]])
 // Pull and execute the *verbatim* non-flight City view bearing block.
 // No substitute camera model. Camera boom, projection and normal-motion
 // mount are outside this scope. Verify exact original call sites and dt.
 const view=await readFile(join(work,'src/city/view.js'),'utf8'),main=await readFile(join(work,'src/main.js'),'utf8')
 for(const source of ['rack.update(p,dt,reset,reduced,g.time,g.setup.radius)','hero.children[0].position.y=.347+p.strut','const roadPitch=cityBodyPitch(g,launch===ignoreLaunch?null:launch)','hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)','chassisPose(hero,p,p.x,p.altitude,p.z,roadPitch,-p.azimuth,p.bank,p.airPitch-p.grade,p.airY,g.setup.cgHeight,','const comfort=reduced?0:1,portrait=w/h<1','const bearing=(cinema?chaseMount.yaw:yaw)+(fp||bonnet?0:turn)+(cinema?chaseMount.shoulder/7:0)'])assert(view.includes(source),source)
 assert(main.includes('playing()?Math.min(.1,step):showroom?Math.min(.085,step):0'))
 const begin=view.indexOf('    const trail=air?0:p.ridge?'),end=view.indexOf('    const cinema=chaseMount&&',begin)
 assert(begin>=0&&end>begin);const sourceBlock=view.slice(begin,end)
 const bearingLine=view.match(/const bearing=\(cinema\?chaseMount\.yaw:yaw\)[^\n]*/)?.[0];assert(bearingLine)
 const originalView=new Function('p','g','dt','reset','yaw','base','T','angle','smooth','clamp',`const air=false,showFlight=false,body=null,fp=false,bonnet=false,comfort=0,flightPose=null,cinema=false,chaseMount=null,turn=0;\n${sourceBlock}\n${bearingLine}\nreturn {direction,bearing,base};`)
 const hero=cars.makeCar(0xc2cbd8,'hero',31,{},true),spring=hero.children[0],mesh=spring.children[0],rims=hero.userData.wheels,tyre=hero.children.find(o=>o.isInstancedMesh)
 assert(tyre&&hero.userData.tallWing===false&&hero.userData.kit===0);hero.updateMatrixWorld(true)
 const neutralBody=mesh.matrixWorld.clone().invert(),neutralWheel=rims.map(o=>o.matrix.clone().invert())
 const reference=[];let total=0,cornerCount=0,maxCorner=0,negativeSpin=0,distinctSpins=0,nonzeroRoll=0,nonzeroBank=0,nonzeroRack=0,curb=0,seams=0,neutralCorners=0,neutralMax=0
 const v=a=>new T.Vector3(...a),part=parts.slice(1),tyreGeo=tyre.geometry
 // Independently compare every original *current* stock packed body/optic
 // triangle position, not merely its predecessor pin or range counts.
 function neutral(source,baked){const e=source.distanceTo(baked);neutralMax=Math.max(neutralMax,e);assert(e<2e-6);neutralCorners++}
 const bodyGeo=mesh.geometry;let cursor=0
 for(let k=0;k<bodyGeo.index.count;k+=3){
   const ids=[0,1,2].map(n=>bodyGeo.index.getX(k+n)),attr=bodyGeo.attributes.position,finish=bodyGeo.attributes.finish
   if(ids.every(i=>finish.getW(i)===4))continue
   const pts=ids.map(i=>new T.Vector3().fromBufferAttribute(attr,i))
   if(pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).lengthSq()===0)continue
   for(const pt of pts)neutral(pt.applyMatrix4(mesh.matrixWorld),v(base.vertices[base.indices[cursor++]].slice(0,3)))
 }
 assert.equal(cursor,parts[0].indexCount)
 const glass=mesh.children.find(o=>o.geometry?.attributes.glazing);assert(glass)
 const optic=glass.geometry;let opt=0
 for(const kind of [1,2])for(let n=0;n<optic.index.count;n+=3){
   const tri=[0,1,2].map(j=>optic.index.getX(n+j));if(optic.attributes.glazing.getX(tri[0])!==kind)continue
   for(const i of tri)neutral(new T.Vector3().fromBufferAttribute(optic.attributes.position,i).applyMatrix4(glass.matrixWorld),v(side.optical.attributes[side.optical.indices[opt++]].slice(0,3)))
 }
 assert.equal(opt,side.optical.indices.length)
 // Map original source triangle corners to actual immutable native baked
 // wheel index ranges once (including negative-scale winding). Retain
 // several independent actual positions for source world-corner checks.
 const wheelPoints=part.map((row,j)=>{
   const mapped=[];let cursor=row.firstIndex
   for(let k=0;k<tyreGeo.index.count;k+=3){
     const ids=[0,1,2].map(n=>tyreGeo.index.getX(k+n)),attr=tyreGeo.attributes.position,finish=tyreGeo.attributes.finish
     if(ids.every(i=>finish.getW(i)===4))continue
     const [a,b,c]=ids.map(i=>new T.Vector3().fromBufferAttribute(attr,i))
     if(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()===0)continue
     for(const n of j%2===0?[0,2,1]:[0,1,2]){
       const src=new T.Vector3().fromBufferAttribute(attr,ids[n]),baked=v(base.vertices[base.indices[cursor++]].slice(0,3))
       neutral(src.clone().applyMatrix4(rims[j].matrix),baked)
       if((cursor-row.firstIndex)%233===0)mapped.push({src,baked})
     }
   }
   assert.equal(cursor,row.firstIndex+row.indexCount);assert(mapped.length>8);return mapped
 })
 for(const trace of traces.traces.filter(t=>t.rows.length>0)){
   const rack=new steer.SteeringPose(),rows=[],schedule=[1,3,2,5,4,6],samples=[{tick:0,expected:trace.initial,dt:0,reset:true}]
   let i=0
   while(i<trace.rows.length){i=Math.min(trace.rows.length,i+schedule[(samples.length-1)%schedule.length]);samples.push({tick:i,expected:trace.rows[i-1].expected,dt:schedule[(samples.length-1)%schedule.length]/120,reset:i===trace.rows.length&&trace.name==='orbital-cross-park'})
     if(i%11===0&&i>0)samples.push({tick:i,expected:trace.rows[i-1].expected,dt:0,reset:false})
   }
   let yaw=0,vertical=0,oldOwner=null
   for(const sample of samples){
     const {tick,expected:e,dt,reset}=sample,{body:b}=e.pose,q=e.tyres.suspension,a=e.controls.assists
     assert.equal(e.ticks,tick);assert(!b.airborne&&!e.source.airY&&!e.source.ridge&&!e.source.traffic&&!e.pose.tumbleRoll&&!e.pose.tumblePitch)
     const p={...b,airY:0,ridge:0,prototype:0,roll:q.roll,pitch:q.pitch,grade:e.pose.grade,bank:e.pose.bank,airPitch:e.pose.airPitch,slip:e.pose.slip,heading:e.pose.heading,reverse:e.pose.reverse,
       tumbleRoll:e.pose.tumbleRoll,tumblePitch:e.pose.tumblePitch,s:e.pose.s,brake:a.brake,dynamics:{wheelAngle:a.wheelAngle,frontWheel:e.pose.frontWheel,rearWheel:e.pose.rearWheel}}
     const g={player:p,time:e.pose.time,warps:0,lookBack:false}
     rack.update(p,dt,reset,true,g.time,stock.radius);assert.equal(rack.angle,a.wheelAngle)
     assert.equal(takeoff.cityTakeoffPose(g),null)
     spring.position.y=.347+p.strut;hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)
     suspension.chassisPose(hero,p,p.x,p.altitude,p.z,takeoff.cityBodyPitch(g,null),-p.azimuth,p.bank,p.airPitch-p.grade,p.airY,stock.cgHeight,p.tumbleRoll,p.tumblePitch,e.ground.gx,e.ground.gz)
     hero.updateMatrixWorld(true)
     const qv=originalView(p,g,dt,reset,yaw,vertical,T,grid.angle,grid.smooth,grid.clamp);yaw=qv.bearing;vertical=qv.base
     const root=hero.matrixWorld.clone(),body=mesh.matrixWorld.clone().multiply(neutralBody),wheels=rims.map((r,j)=>root.clone().multiply(r.matrix).multiply(neutralWheel[j]))
     const corners=[]
     if(total%17===0){
       for(const [j,m] of wheels.entries()){
         // Actual Float32 GPU instance matrix, actual source indexed corners.
         const instance=new T.Matrix4();tyre.getMatrixAt(j,instance)
         for(const pt of wheelPoints[j]){
           const want=pt.src.clone().applyMatrix4(instance).applyMatrix4(root),got=pt.baked.clone().applyMatrix4(m),error=want.distanceTo(got)
           maxCorner=Math.max(maxCorner,error);assert(error<3e-6);cornerCount++;corners.push({wheel:j,point:pt.baked.toArray(),expected:want.toArray()})
         }
       }
     }
     if(rack.frontSpin<0||rack.rearSpin<0)negativeSpin++;if(Math.abs(rack.frontSpin-rack.rearSpin)>.02)distinctSpins++
     if(Math.abs(p.roll)>1e-4)nonzeroRoll++;if(Math.abs(p.bank)>1e-4)nonzeroBank++;if(Math.abs(rack.angle)>1e-4)nonzeroRack++;if(b.kerbLift>0)curb++
     const owner=Math.floor((grid.wrap(p.x)+1080)/120)+18*Math.floor((grid.wrap(p.z)+1080)/120);if(oldOwner!==null&&owner!==oldOwner)seams++;oldOwner=owner
     rows.push({tick,dt,reset,frontSpin:rack.frontSpin,rearSpin:rack.rearSpin,rack:rack.angle,braking:p.brake,...qv,matrices:[root,body,...wheels].map(m=>m.elements.slice()),corners})
     total++
   }
   reference.push({name:trace.name,start:trace.start,commands:trace.rows.map(r=>r.command),samples:rows})
 }
 assert.equal(neutralCorners,56796+4392)
 assert(negativeSpin>0&&distinctSpins>0&&nonzeroRoll>0&&nonzeroBank>0&&nonzeroRack>0&&curb>0&&seams>0)
 await writeFile(output,JSON.stringify({pin,tree,artPin,sourceDigests,parts:parts.map(p=>[p.firstIndex,p.indexCount]),opticalCount:side.optical.indices.length,traces:reference,coverage:{total,cornerCount,maxCorner,neutralCorners,neutralMax,negativeSpin,distinctSpins,nonzeroRoll,nonzeroBank,nonzeroRack,curb,seams}}))
 console.log('CITY_ORIGINAL_VEHICLE_POSE',JSON.stringify({total,cornerCount,maxCorner,neutralCorners,neutralMax,negativeSpin,distinctSpins,nonzeroRoll,nonzeroBank,nonzeroRack,curb,seams,source:pin}))
} finally {await rm(work,{recursive:true,force:true})}
