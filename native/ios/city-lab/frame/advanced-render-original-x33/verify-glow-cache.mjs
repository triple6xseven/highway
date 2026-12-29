// Actual original StreetState lamp hit, actual source glow position mutation
// and actual Three sort-bound cache. A held existing genuine X32 camera is
// used solely to invoke the street update, not claimed as the lamp's view.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),hash=b=>createHash('sha256').update(b).digest('hex')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const [streetPath,advancedPath,out]=process.argv.slice(2)
assert(process.argv.length===5&&streetPath&&advancedPath&&out)
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(process.version,'v24.24.0')
assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const source=await readFile(streetPath),views=await readFile(advancedPath)
assert.equal(source.length,31901450);assert.equal(hash(source),'879a6eadbd24e36e6e83026a15ed5e069abebe9c31fd9e6659c3827a8617aada')
assert.equal(views.length,14876247);assert.equal(hash(views),'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e')
const tape=JSON.parse(source),view=JSON.parse(views).traces[0].rows[0];assert.equal(tape.sourceRevision,pin)
const trace=tape.traces.find(t=>t.name==='local-lamp6033');assert(trace&&trace.rows.length===120)
const temp=await mkdtemp(join(tmpdir(),'x33-source-glow-cache-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(temp,'src.tar'),pin,...paths,'package.json','package-lock.json')
 execFileSync('tar',['-xf',join(temp,'src.tar'),'-C',temp])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(temp,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(temp,p)).href)
 assert.equal(hash(await readFile(join(modules,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(hash(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const [T,renderLists,street,plan,drive,conditions,blocks]=await Promise.all(['node_modules/three/build/three.module.js','node_modules/three/src/renderers/webgl/WebGLRenderLists.js','src/city/street-view.js','src/city/street-plan.js','src/city/drive.js','src/conditions.js','src/city/blocks.js'].map(load))
 assert.equal(T.REVISION,'187')
 const between=(text,start,end)=>{const a=text.indexOf(start),b=text.indexOf(end,a+start.length);assert(a>=0&&b>a);return text.slice(a,b)}
 const session=await readFile(join(root,'native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs'),'utf8'),stock=new drive.City(668,31,'sport').setup
 const {fresh,snapshot}=new Function('assert','drive','conditions','blocks','greenSnapshot','checkpointSnapshot','setup','streetMode','trafficMode','greenMode','checkpointMode','recoverMode','westMode',
  between(session,' function city(start)',' const recovery=')+between(session,' const state=',' const traces=[]')+'\nreturn {fresh,snapshot};'
 )(assert,drive,conditions,blocks,null,null,stock,true,false,false,false,false,false)
 const renderer=await readFile(join(modules,'three/src/renderers/WebGLRenderer.js'),'utf8')
 const project=new Function('currentRenderList','_frustum','_frustumArray','_vector4','_projScreenMatrix','objects','currentRenderState',
  between(renderer,'\t\tfunction projectObject(','\t\tfunction renderScene(')+'\nreturn projectObject;')
 const scene=new T.Scene(),u={reach:{value:305.76},resolution:{value:new T.Vector2(view.width,view.height)}},gen=street.makeStreetProps(scene,u,()=>{})
 let step;do{step=gen.next()}while(!step.done)
 const streetDraw=step.value,glow=scene.children.find(o=>o.isPoints),g=fresh(trace.start)
 const bulbIDs=plan.sites.filter(o=>o.kind==='lamp'||o.kind==='kiosk').map(o=>o.id),index=bulbIDs.indexOf(6033)
 assert.equal(bulbIDs.length,2497);assert(index>=0);assert.equal(plan.sites[6033].kind,'lamp')
 const camera=new T.PerspectiveCamera(),clip=new T.Matrix4().fromArray(view.camera.glClip),frustum=new T.Frustum().setFromProjectionMatrix(clip)
 camera.position.fromArray(view.camera.eye);camera.matrixWorldInverse.fromArray(view.camera.view);camera.projectionMatrix.fromArray(view.camera.glProjection)
 const list=renderLists.WebGLRenderLists().get(scene,0),vec=new T.Vector4()
 const positions=glow.geometry.attributes.position
 const sphere=geo=>({center:geo.boundingSphere.center.toArray(),radius:geo.boundingSphere.radius})
 function renderList(){
  list.init();project(list,frustum,null,vec,clip,{update:o=>o.geometry},{})(scene,camera,0,true);list.finish();list.sort(null,null)
  return list.transparent.find(i=>i.object===glow).z
 }
 assert.equal(glow.geometry.boundingSphere,null)
 const plain=x=>JSON.parse(JSON.stringify(x))
 assert.deepEqual(plain(snapshot(g,0)),trace.initial)
 const initialY=positions.getY(index);streetDraw(g,camera,frustum,true,true,false)
 const warmZ=renderList(),warm=sphere(glow.geometry)
 assert.deepEqual(warm.center,[-.01300048828125,30.118191719055176,.00048828125])
 let damaged=null,damagedRows=0
 for(const [i,row] of trace.rows.entries()){
  g.step(1/120,row.command);assert.deepEqual(plain(snapshot(g,i+1)),row.expected)
  streetDraw(g,camera,frustum,true,true,false)
  const z=renderList()
  assert.deepEqual(sphere(glow.geometry),warm,'actual original cached glow sort sphere changed')
  assert.equal(z,warmZ,'actual original cached glow sort Z changed')
  if(g.streets.active.has(6033)){
   assert.equal(positions.getY(index),-4000);damagedRows++
   if(!damaged){
    const geometry=glow.geometry.clone();geometry.computeBoundingSphere()
    const recomputed=sphere(geometry);assert.notDeepEqual(recomputed,warm)
    const recomputedZ=new T.Vector4().copy(geometry.boundingSphere.center).applyMatrix4(glow.matrixWorld).applyMatrix4(clip).z
    assert.notEqual(recomputedZ,warmZ)
    damaged={tick:i+1,time:g.time,site:6033,index,initialY,actualY:positions.getY(index),warmZ,recomputedZ,warm,recomputed}
   }
  }
 }
 assert(damaged&&damagedRows>0)
 const result={pin,tree,source:'local-lamp6033 original raw replay',sourceSHA256:hash(source),heldDiagnosticCamera:'recover-orbital-stopped initial actual source camera; no lamp camera/scene claim',
  ticks:trace.rows.length,damagedRows,damaged}
 const bytes=Buffer.from(JSON.stringify(result))
 await writeFile(resolve(out),bytes,{flag:'wx'})
 console.log('CITY_X33_ORIGINAL_GLOW_CACHE_PASS',JSON.stringify({bytes:bytes.length,sha256:hash(bytes),...result}))
}finally{await rm(temp,{recursive:true,force:true})}
