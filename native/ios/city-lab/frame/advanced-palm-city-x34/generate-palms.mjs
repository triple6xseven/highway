// Real original City forest and real authored source Palm GLB. Calls actual
// makePalms update and reads original Three InstancedMesh rows; no game run.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=d=>createHash('sha256').update(d).digest('hex'),git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert(process.argv.length===3&&process.argv[2]);assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const tmp=await mkdtemp(join(tmpdir(),'x34-palm-source-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(tmp,'source.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(tmp,'source.tar'),'-C',tmp])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(tmp,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(tmp,p)).href)
 const [T,{GLTFLoader},atlas,blocks,plan,nightlife]=await Promise.all(['node_modules/three/build/three.module.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js','src/city/atlas.js','src/city/blocks.js','src/city/street-plan.js','src/city/nightlife.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(JSON.parse(await readFile(join(deps,'three/package.json'))).version,'0.187.0')
 const glb=await readFile(join(root,'public/islands.glb'));assert.equal(sha(glb),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
 const asset=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'')
 let geom;asset.scene.traverse(o=>{if(o.isMesh&&o.name==='Palm')geom=o.geometry});assert(geom);assert.equal(geom.attributes.position.count,3356);assert.equal(geom.index.count,5034)
 const catalogue=plan.forest.palm.map(o=>{
   const {id,x,y,z,angle,scale,h}=o,owner=blocks.chunkIndex(x,z),collider=plan.sites[id]
   assert(plan.districts[owner].includes(collider));assert.equal(collider.kind,'palm');assert.equal(collider.sound,'wood');assert.equal(h,10*scale);assert.deepEqual([x,y,z,h],[collider.x,collider.y,collider.z,collider.h]);return{id,owner,x,y,z,angle,scale,h}
 })
 assert.equal(catalogue.length,76);assert.deepEqual(catalogue.map(x=>x.id),Array.from({length:76},(_,i)=>6538+i))
 const fixture=Buffer.from(JSON.stringify({schema:1,cityVersion:atlas.cityVersion,sourceRevision:pin,sourceTree:tree,world:atlas.size,sourceGeometrySHA256:sha(glb),palms:catalogue})+'\n')
 const out=resolve(process.argv[2]);await mkdir(out);await writeFile(join(out,'PalmCityPlacements.json'),fixture,{flag:'wx'})
 const scene=new T.Scene(),u={reach:{value:292+172*.08},pcFoliage:{value:0}},finish=g=>{let step;do{step=g.next()}while(!step.done);return step.value}
 const update=finish(nightlife.makePalms(scene,u,geom,()=>{})),[palms,pines]=scene.children
 assert(palms.isInstancedMesh&&pines.isInstancedMesh);assert(palms.geometry===geom);assert.equal(palms.instanceMatrix.count,48);assert.equal(pines.instanceMatrix.count,210)
 assert.equal(palms.material.side,T.DoubleSide);assert.equal(palms.material.transparent,false);assert.equal(palms.material.depthWrite,true);assert.equal(palms.material.depthTest,true)
 const cases=[],reach=u.reach.value,seen=new Set(),scope=[170,171,188,189],physical=new Set(catalogue.filter(o=>scope.includes(o.owner)).map(o=>o.id));let maxCount=0,outsideRows=0,pineRows=0
 const test=(label,x,z,eye,target,width,height,time=0,hits=[],specialPlanes=null)=>{
   const camera=new T.PerspectiveCamera(width<height?64:53,width/height,.23,915);camera.position.fromArray(eye);camera.lookAt(...target);camera.updateMatrixWorld(true)
   const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),f=new T.Frustum().setFromProjectionMatrix(clip)
   if(specialPlanes)for(let j=0;j<6;j++)f.planes[j].setComponents(...specialPlanes[j])
   const map=new Map(hits.map(h=>[h.id,{at:h.at,vx:h.vx,vz:h.vz}]))
   // Original source uses actual player centre, not camera eye, and actual
   // active street event map. Controlled event timing is an oracle input,
   // not claimed as a native committed collision.
   update({player:{x,z,altitude:eye[1]-2.32,airY:0},time,streets:{active:map}},f,true,true)
   const ids=new Map(catalogue.map(p=>[`${Math.fround(x+atlas.wrap(p.x-x))},${Math.fround(z+atlas.wrap(p.z-z))}`,p.id]))
   const words=new Uint32Array(palms.instanceMatrix.array.buffer,palms.instanceMatrix.array.byteOffset,palms.instanceMatrix.array.length)
   const rows=[];assert.equal(palms.visible,palms.count>0);assert(palms.count<=31)
   for(let i=0;i<palms.count;i++){
     const p=palms.instanceMatrix.array,id=ids.get(`${p[i*16+12]},${p[i*16+14]}`);assert(id!==undefined);rows.push({id,words:Array.from(words.slice(i*16,i*16+16))});seen.add(id);if(!physical.has(id))outsideRows++
   }
   assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);maxCount=Math.max(maxCount,rows.length);pineRows+=pines.count
   cases.push({label,x,z,eye,target,width,height,time,reach,planes:f.planes.map(p=>[...p.normal.toArray(),p.constant]),clip:clip.elements,hits,rows,pineCount:pines.count,controlled:!!specialPlanes})
 }
 const direction=(label,x,z,heading,width=896,height=414,delta=0,time=0,hits=[])=>{
   const y=atlas.elevation(atlas.wrap(x),atlas.wrap(z)),sn=Math.sin(heading),cs=Math.cos(heading)
   test(label,x,z,[x-6.14*sn+delta,y+2.32,z+6.14*cs],[x+5*sn,y+.91,z-5*cs],width,height,time,hits)
 }
 // Real Three frusta at original authored locations, not live Stage claims.
 for(const a of catalogue)for(const h of [0,Math.PI/2,Math.PI,3*Math.PI/2])direction('site-'+a.id+'-'+h,a.x,a.z,h)
 for(const [x,z] of [[0,127],[-119,239],[119,0],[-100,60],[60,180],[-.01,119.99],[.01,120.01],[-.01,120.01],[.01,119.99],[2160,2287],[-2160,-2033],[-1080,1079.99],[1079.99,-1080]])for(const h of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
   direction('scope-'+x+'-'+z+'-'+h,x,z,h);direction('portrait-'+x+'-'+z+'-'+h,x,z,h,414,896)
 }
 // Actual source with controlled damage and exact boundary ages (physical
 // owned palm only). Restore event and no-hit after destruction/return.
 const a=catalogue.find(x=>x.id===6559),hit={id:a.id,at:0,vx:23,vz:-11}
 for(const time of [0,.5,1.8,1.80000001,15.999,16,16.125,16.49999,16.5,16.58,18])direction('damage-'+time,a.x,a.z,0,896,414,0,time,[hit])
 direction('damage-reset',a.x,a.z,0,896,414,0,19,[])
 // All-visible controlled planes still use actual source update and 31
 // budget; not a legal runtime projection, only independent order stress.
 const wide=[[1,0,0,10000],[-1,0,0,10000],[0,1,0,10000],[0,-1,0,10000],[0,0,1,10000],[0,0,-1,10000]]
 for(let z=-30;z<=480;z+=30)for(let x=-90;x<=90;x+=30)test('budget-'+x+'-'+z,x,z,[x,10,z+6],[x,2,z-5],896,414,0,[],wide)
 assert.equal(seen.size,76);assert(maxCount>0);assert(outsideRows>0)
 const source=Buffer.from(JSON.stringify({schema:1,sourceRevision:pin,sourceTree:tree,fixtureSHA256:sha(fixture),cases})+'\n');await writeFile(join(out,'PalmCitySourceCases.json'),source,{flag:'wx'})
 console.log('X34_PALM_SOURCE',JSON.stringify({placements:catalogue.length,tiles:new Set(catalogue.map(x=>x.owner)).size,physical:physical.size,fixtureBytes:fixture.length,fixtureSHA:sha(fixture),cases:cases.length,rows:cases.reduce((a,b)=>a+b.rows.length,0),outsideRows,pineRows,maxCount,sourceSHA:sha(source)}))
}finally{await rm(tmp,{recursive:true,force:true})}
