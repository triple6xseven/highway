// Actual original City Three building lights; no invented glow, textures,
// replacement camera, generated art or device/GPU claims.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex')
const [mode,output]=process.argv.slice(2)
assert(['--write','--check'].includes(mode)&&process.argv.length===3+(output?1:0))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(endianness(),'LE')
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const x41raw=gunzipSync(await readFile(new URL('../helios-product-visual-admission-x41/SourceDynamic.v1.json.gz',import.meta.url)))
assert.equal(sha(x41raw),'9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7')
const sourceViews=JSON.parse(x41raw);assert.deepEqual([sourceViews.pin,sourceViews.tree,sourceViews.rows.length],[pin,tree,1202])
const work=await mkdtemp(join(tmpdir(),'x42-building-glow-'))
const canvasOps=['save','restore','translate','rotate','fillRect','strokeRect','resetTransform','beginPath','arc','ellipse','fill','fillText','rect','clip','transform','moveTo','lineTo','stroke','closePath']
const props=new Set(['fillStyle','strokeStyle','lineWidth','font','shadowColor','shadowBlur','textAlign','textBaseline'])
globalThis.document={createElement(tag){
  assert.equal(tag,'canvas')
  return {width:0,height:0,getContext(kind){
    assert.equal(kind,'2d');const v=Object.fromEntries(canvasOps.map(k=>[k,()=>{}]))
    v.createLinearGradient=v.createRadialGradient=()=>({addColorStop(){}})
    return new Proxy(v,{get(t,k){assert(k in t,'unexpected canvas read: '+String(k));return t[k]},set(t,k,value){assert(props.has(k),'unexpected Canvas property '+String(k));t[k]=value;return true}})
  }}
}}
const gl={canvas:{addEventListener(name){assert.equal(name,'webglcontextrestored')}},createVertexArray(){return null},createBuffer(){return null},deleteBuffer(){throw Error('unexpected GPU buffer')}}
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'source.tar'),pin,...paths,'package.json','package-lock.json')
 execFileSync('tar',['-xf',join(work,'source.tar'),'-C',work])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 assert.equal(sha(await readFile(join(deps,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(sha(await readFile(join(deps,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const [T,blocksView,blocks,grid,glowWindow]=await Promise.all(['node_modules/three/build/three.module.js','src/city/blocks-view.js','src/city/blocks.js','src/city/atlas.js','src/city/glow-window.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.cityVersion,4)
 const scene=new T.Scene(),u={detail:{value:0},resolution:{value:new T.Vector2(896,414)},pcFoliage:{value:0},clock:{value:0},pcEffects:{value:0},reach:{value:305.76},horizonRange:{value:660.04}}
 const mat=blocksView.facadeMaterial(u,false,false),inner=blocksView.facadeMaterial(u,true,false)
 const gen=blocksView.makeBlocks(scene,u,()=>{},mat,inner,gl,new AbortController().signal)
 let step;do{step=gen.next()}while(!step.done)
 assert.equal(scene.children.length,326)
 const points=scene.children.at(-1),geo=points.geometry,m=points.material
 assert(points.isPoints&&points.visible&&!points.frustumCulled&&m.isShaderMaterial)
 assert(m.transparent&&m.blending===T.AdditiveBlending&&!m.depthWrite&&m.depthTest===true&&!m.premultipliedAlpha)
 assert.equal(m.uniforms,u)
 const v=geo.attributes.position,t=geo.attributes.tint,e=geo.attributes.extent
 assert(v.array instanceof Float32Array&&t.array instanceof Uint8Array&&e.array instanceof Float32Array&&t.normalized)
 assert.equal(v.itemSize,3);assert.equal(t.itemSize,3);assert.equal(e.itemSize,1);assert.equal(v.count,t.count);assert.equal(v.count,e.count)
 const n=v.count,vertices=Buffer.alloc(n*20)
 for(let i=0;i<n;i++){
   for(let j=0;j<3;j++)vertices.writeFloatLE(v.array[3*i+j],20*i+4*j)
   vertices.writeFloatLE(e.array[i],20*i+12);vertices.set(t.array.subarray(i*3,i*3+3),20*i+16)
   assert(v.array.subarray(3*i,3*i+3).every(Number.isFinite)&&e.array[i]>0)
 }
 const pack=Buffer.alloc(24+vertices.length);pack.write('HWBLGW1\0',0);pack.writeUInt32LE(1,8);pack.writeUInt32LE(n,12);pack.writeUInt32LE(20,16);pack.writeUInt32LE(4,20);vertices.copy(pack,24)
 const glslVS=Buffer.from(m.vertexShader),glslFS=Buffer.from(m.fragmentShader)
 const threeState=await readFile(join(deps,'three/src/renderers/webgl/WebGLState.js'))
 assert(threeState.includes('gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE );'))
 const trim=glowWindow.prepareGlowWindow(geo),rows=[],unique=new Set(),eye=new T.Vector3()
 let afterStreet=0,beforeOptics=0,afterOptics=0
 // Call the actual source trim window with the already-qualified moving
 // source camera stream, in exactly its original persistent trace order.
 for(const row of sourceViews.rows){
   const reach=row.terrain.reach;assert.equal(reach,305.76)
   eye.fromArray(row.camera.eye);trim(eye,reach)
   const {start,count}=geo.drawRange;assert.equal(start,0)
   const ids=Array.from(geo.index.array.subarray(start,start+count))
   assert.equal(ids.length,row.population.glowPoints,'actual X41 source draw count changed')
   const order=row.population.ordered.map(r=>r[0]),at=order.indexOf('building.glow')
   assert(at>=0&&order.indexOf('street.glow')>=0&&order.indexOf('player.optics')>=0)
   if(order.indexOf('street.glow')<at)afterStreet++
   if(order.indexOf('player.optics')>at)beforeOptics++;else afterOptics++
   assert(ids.every((v,i)=>v>=0&&v<n&&(i===0||v>ids[i-1])))
   ids.forEach(i=>unique.add(i))
   rows.push({trace:row.trace,tick:row.tick,eye:row.camera.eye,view:row.camera.view,projection:row.camera.glProjection,reach,resolution:[896,414],ids})
 }
 assert.equal(rows.reduce((a,r)=>a+r.ids.length,0),110186)
 assert.deepEqual([afterStreet,beforeOptics,afterOptics],[1202,544,658])
 // Independent synthetic source-filter probes: exact torus/cell/reach
 // boundary and hysteresis cases. Not owner-approved playable poses.
 const controls=[]
 for(const [x,z,r] of [
   [-1080,-1080,305.76],[-1080+1e-8,-1080+1e-8,312],[1080-1e-8,1080-1e-8,313],
   [1080,1080,288],[1080,1080,264],[-60,-60,305.76],[-60,-60,312],
   [-60,-60,313],[-60,-60,312],[-60,-60,288],[-60,-60,264],
   [-60+1e-8,-60-1e-8,305.76],[-60+2160,-60-2160,305.76],[240,180,305.76]
 ]){
   eye.set(x,7,z);trim(eye,r);controls.push({eye:eye.toArray(),reach:r,ids:Array.from(geo.index.array.subarray(0,geo.drawRange.count))})
 }
 const manifest={schema:1,kind:'city.buildings.glow.original.points.x42',sourceRevision:pin,sourceTree:tree,three:187,activation:false,
   sourceDigests:Object.fromEntries(await Promise.all(['src/city/blocks-view.js','src/city/nightlife.js','src/city/glow-window.js','src/city/grid.js'].map(async name=>[name,sha(await readFile(join(work,name)))]))),
   threeWebGLStateSHA256:sha(threeState),points:n,payloadBytes:pack.length,payloadSHA256:sha(pack),vertexBytes:20,
   positionSHA256:sha(Buffer.from(v.array.buffer,v.array.byteOffset,v.array.byteLength)),tintSHA256:sha(t.array),extentSHA256:sha(Buffer.from(e.array.buffer,e.array.byteOffset,e.array.byteLength)),
   vertexSHA256:sha(glslVS),fragmentSHA256:sha(glslFS),glowReach:glowWindow.glowReach,
   primitive:'points',transparent:true,depthWrite:false,depthTest:true,premultipliedAlpha:false,blend:['srcAlpha','one','one','one'],
   clock:'no source clock read in point material; visibility depends on camera/reach',sourceViewsSHA256:sha(x41raw)}
 const manifestBytes=Buffer.from(JSON.stringify(manifest)+'\n')
 const witness=Buffer.from(JSON.stringify({schema:1,pin,tree,packSHA256:sha(pack),views:rows,controls})+'\n')
 assert.equal(n,3943);assert.equal(pack.length,78884)
 assert.equal(sha(pack),'e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764')
 assert.equal(sha(manifestBytes),'3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25')
 assert.equal(sha(witness),'59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93')
 const files={'BuildingGlow.native.bin':pack,'BuildingGlowManifest.v1.json':manifestBytes,'glow.vertex.glsl':glslVS,'glow.fragment.glsl':glslFS}
 for(const [name,bytes] of Object.entries(files)){
   const out=new URL(name,import.meta.url)
   if(mode==='--write')await writeFile(out,bytes)
   assert((await readFile(out)).equals(bytes),'source payload drift '+name)
 }
 const compressedWitness=gzipSync(witness,{level:9})
 const witnessPath=new URL('SourceGlowViews.v1.json.gz',import.meta.url)
 if(mode==='--write')await writeFile(witnessPath,compressedWitness)
 assert((await readFile(witnessPath)).equals(compressedWitness),'source glow witness drift')
 if(output)await writeFile(resolve(output),witness)
 console.log('X42_BUILDING_GLOW_SOURCE',JSON.stringify({n,bytes:pack.length,sha256:sha(pack),manifestBytes:manifestBytes.length,manifestSHA:sha(manifestBytes),vertexSHA:sha(glslVS),fragmentSHA:sha(glslFS),rows:rows.length,draws:rows.reduce((a,r)=>a+r.ids.length,0),unique:unique.size,afterStreet,beforeOptics,afterOptics,controlViews:controls.length,witnessBytes:witness.length,witnessSHA:sha(witness),gzWitness:gzipSync(witness,{level:9}).length}))
}finally{await rm(work,{recursive:true,force:true})}
