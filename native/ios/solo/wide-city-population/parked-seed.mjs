// Actual original first Orbital frame, independently widened capture. No
// physical tick, fabricated parked car, alternate material or GPU authority.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {wideFisheyeFov} from '../../../../src/lens-optics.js'
const [owner,output]=process.argv.slice(2),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert(owner&&output);const git=(...args)=>execFileSync('git',['-C',owner,...args],{maxBuffer:48*1024*1024});assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
const hash=b=>createHash('sha256').update(b).digest('hex'),temp=await mkdtemp(join(tmpdir(),'hwy-wide-parked-seed-'))
try{
 execFileSync('tar',['-x','-C',temp],{input:git('archive',pin,'src','package.json','package-lock.json')})
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(owner,'node_modules'));await symlink(deps,join(temp,'node_modules'),'dir')
 assert.equal(hash(await readFile(join(deps,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341');assert.equal(hash(await readFile(join(deps,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const load=n=>import(pathToFileURL(join(temp,n)).href)
 const [T,drive,conditions,grid,walls,cars,pass,mountModule,nitro,rides,mountain,meet,blocksView,parked,renderLists]=await Promise.all(['node_modules/three/build/three.module.js','src/city/drive.js','src/conditions.js','src/city/atlas.js','src/city/walls.js','src/cars.js','src/city/pass-camera.js','src/drive-camera.js','src/nitro-view.js','src/city/test-rides.js','src/mountain-camera.js','src/city/meet-view.js','src/city/blocks-view.js','src/city/parked.js','node_modules/three/src/renderers/webgl/WebGLRenderLists.js'].map(load))
 assert.equal(T.REVISION,'187');const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');const p=g.player;assert.deepEqual([p.x,p.z,g.time,g.warps,g.trafficFlow.clock],[0,127,0,0,0]);assert.equal(parked.parked.length,63)
 const view=await readFile(join(temp,'src/city/view.js'),'utf8'),start=view.indexOf('    const trail='),end=view.indexOf('    const offset=mountainChase',start);assert(start>=0&&end>start)
 // Same literal original cameraBlock as the independently pinned X32 oracle.
 const cameraBlock=new Function('p','g','hero','w','h','dt','reset','newRide','yaw','base','boom','drive','roadRush','camera','target','T','angle','smooth','clamp','boomLength','elevation','wrap','stockRackLift','bike','heli','nitroView','chaseMountAllowed','cityChaseBearing',
  'const air=false,test=p.prototype,showFlight=false,body=null,fp=false,bonnet=false,close=false,fromSeat=false,reduced=true,comfort=0,portrait=w/h<1,chaseMount=null,look=null,flightPose=null;\n'+view.slice(start,end)+'\nreturn {yaw,base,boom,drive,roadRush,direction,bearing};')
 const hero=cars.makeCar(0xc2cbd8,'hero',31,{},true);assert(!hero.userData.tallWing)
 const rows=[]
 for(const [w,h,strength] of [[896,414,0],[985,455,0],[985,455,70],[985,455,100]]){
  const camera=new T.PerspectiveCamera(),target=new T.Vector3(),nv=new nitro.NitroView(),mount=new mountModule.DriveCamera(),mountainChase=pass.passChase();camera.near=.23;camera.far=915;camera.aspect=w/h
  cameraBlock(p,g,hero,w,h,0,true,true,0,0,9,0,0,camera,target,T,grid.angle,grid.smooth,grid.clamp,walls.boomLength,grid.elevation,grid.wrap,mountain.stockRackLift,rides.bike,rides.heli,nv,null,null)
  const offset=mountainChase(g,camera,w,h,null,false,false,0,0,0,true,false,0,'chase',null);assert.equal(offset,undefined);mount.apply(camera,p,0,false,true,false,true,0);assert.equal(camera.fov,53)
  camera.fov=wideFisheyeFov(camera.fov,strength/100);pass.commitCityProjection(camera,w,h,offset);camera.updateMatrixWorld(true)
  const clip=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse),frustum=new T.Frustum().setFromProjectionMatrix(clip)
  const scene=new T.Scene(),material=blocksView.facadeMaterial({},false,false),update=meet.buildMeets(scene,material);scene.updateMatrixWorld(true);update(g,frustum,true)
  const list=new renderLists.WebGLRenderLists().get(scene,0);list.init();const batches=[]
  for(const [color,m] of scene.children.entries()){
   const prefix=m.instanceMatrix.array.subarray(0,m.count*16),ids=[]
   for(let i=0;i<m.count;i++){
    const a=prefix.subarray(i*16,i*16+16),match=parked.parked.filter(c=>c.color===color&&Math.fround(p.x+grid.wrap(c.x-p.x))===a[12]&&Math.fround(c.y)===a[13]&&Math.fround(p.z+grid.wrap(c.z-p.z))===a[14]);assert.equal(match.length,1);ids.push(match[0].id)
   }
   if(m.visible){m.computeBoundingSphere();const z=new T.Vector4().copy(m.boundingSphere.center).applyMatrix4(m.matrixWorld).applyMatrix4(clip).z;list.push(m,m.geometry,m.material,0,z,null,camera)}
   batches.push({color,ids,sha:hash(Buffer.from(prefix.buffer,prefix.byteOffset,prefix.byteLength)),center:m.boundingSphere?.center.toArray()??null,radius:m.boundingSphere?.radius??null})
  }
  list.finish();list.sort();rows.push({width:w,height:h,strength,eye:camera.position.toArray(),target:target.toArray(),clip:clip.elements,batches,order:list.opaque.map(r=>scene.children.indexOf(r.object))})
 }
 assert.deepEqual(rows[0].batches.map(x=>x.ids),[[31],[28,32],[29,33],[30]]);assert.deepEqual(rows[0].batches.map(x=>x.sha),['35eb699e56d956a7ecbef17d999d3450be7557135432e934c59e1b0a5f1dcc16','6e86f3452167845211b79856a093d47e837253808787d35201b965a540a07d87','f2181d719582dc93d1e97ccbdee4371b45006ebcabaf8e67443ca06554a83f29','ad4d6b4f94c6cf9b97d62a6ebca6f1aa17752a8df73ef2ffa6f149acd6d15076']);assert.deepEqual(rows[0].order,[0,2,1,3]);
 for(const row of rows)assert.deepEqual(row.eye,rows[0].eye);assert.deepEqual(rows[1].batches,rows[0].batches)
 const out={pin,tree,physicalTicks:0,activation:false,rows};await writeFile(resolve(output),JSON.stringify(out)+'\n',{flag:'wx'});console.log('ASHLEY_WIDE_PARKED_SEED_PASS',JSON.stringify(rows.map(r=>({strength:r.strength,ids:r.batches.map(b=>b.ids),order:r.order,changed:r.batches.some((b,i)=>b.sha!==rows[0].batches[i].sha)}))))
}finally{await rm(temp,{recursive:true,force:true})}
