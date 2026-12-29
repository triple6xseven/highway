// Original Three City street placement, original draw producer and point
// window. No substitute meshes, source physics changes, or extra floor data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdtemp,rm,symlink,realpath} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {tmpdir,endianness} from 'node:os'
import {gzipSync,gunzipSync} from 'node:zlib'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const sha=b=>createHash('sha256').update(b).digest('hex')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(endianness(),'LE')
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const mode=process.argv[2];assert(['--write','--check'].includes(mode))
const x41=gunzipSync(await readFile(new URL('../helios-product-visual-admission-x41/SourceDynamic.v1.json.gz',import.meta.url)))
assert.equal(sha(x41),'9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7')
const source=JSON.parse(x41)
assert.deepEqual([source.pin,source.tree,source.rows.length],[pin,tree,1202])
const work=await mkdtemp(join(tmpdir(),'x44-street-source-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'source.tar'),pin,...paths,'package.json','package-lock.json')
 execFileSync('tar',['-xf',join(work,'source.tar'),'-C',work])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 assert.equal(sha(await readFile(join(deps,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(sha(await readFile(join(deps,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 // Expose private original read-only buffers in disposable original source.
 // Exactly one addition AFTER draw closure is defined; not a new selector.
 const f=join(work,'src/city/street-view.js'),raw=await readFile(f),text=raw.toString()
 assert.equal(sha(raw),sha(Buffer.from(git('show',pin+':src/city/street-view.js')+'\n')))
 const marker='  draw.airLights=airLights'
 assert.equal(text.split(marker).length,2)
 await writeFile(f,text.replace(marker,marker+'\n  draw.x44ReadSource=()=>({instances,glows,bulbIndex,streets,palette})'))
 const [T,plan,view,grid,blocks]=await Promise.all(['node_modules/three/build/three.module.js','src/city/street-plan.js','src/city/street-view.js','src/city/atlas.js','src/city/blocks.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.cityVersion,4)
 const scene=new T.Scene(),u={reach:{value:305.76},resolution:{value:new T.Vector2(896,414)}}
 const gen=view.makeStreetProps(scene,u,()=>{});let step;do{step=gen.next()}while(!step.done);const draw=step.value
 const {instances,glows,bulbIndex,streets,palette}=draw.x44ReadSource()
 const kinds=plan.streetKinds,modelNames=[...kinds,'farLamp'];assert.deepEqual(Object.keys(instances),modelNames)
 assert.equal(plan.districts.length,324);assert.equal(bulbIndex.size,2497)
 assert.equal(plan.sites.length,11310)
 const heights={},radii={},rows=[],districts=[],idsSeen=new Set()
 const allBounds=streets.map(x=>[...x.min.toArray(),...x.max.toArray()])
 for(const [tile,items] of plan.districts.entries()){
   const first=rows.length
   for(const o of items){
     if(!instances[o.kind])continue
     assert(kinds.includes(o.kind)&&!idsSeen.has(o.id)&&o.id<65536)
     idsSeen.add(o.id);heights[o.kind]??=o.h;radii[o.kind]??=o.radius
     assert.equal(o.h,heights[o.kind]);assert.equal(o.radius,radii[o.kind])
     const rgb=Array.from(palette.subarray(o.id*3,o.id*3+3),x=>Math.round(x*255))
     assert.deepEqual(rgb.map(x=>Math.fround(x/255)),Array.from(palette.subarray(o.id*3,o.id*3+3)))
     rows.push({id:o.id,kind:kinds.indexOf(o.kind),across:o.across?1:0,rgb,xyz:[o.x,o.y,o.z],delay:o.delay??0,static:[o.cs,o.gx*o.cs-o.gz*o.sn,o.sn,o.gx,o.gx*o.sn+o.gz*o.cs,o.gz]})
     assert.equal(blocks.chunkIndex(o.x,o.z),tile)
   }
   const count=rows.length-first,box=allBounds[tile]
   assert(!count||box.every(Number.isFinite));districts.push({first,count,box:count?box:[0,0,0,0,0,0]})
 }
 const g=glows.geometry,v=g.getAttribute('position'),t=g.getAttribute('tint'),e=g.getAttribute('extent')
 assert.equal(v.count,2497);assert(t.normalized&&v.array instanceof Float32Array&&t.array instanceof Uint8Array)
 g.computeBoundingSphere()
 assert.deepEqual(g.boundingSphere.center.toArray(),[-0.01300048828125,30.118191719055176,0.00048828125])
 assert.equal(g.boundingSphere.radius,1495.1732046869456)
 const header=32,ds=56,rs=64,gs=24,pack=Buffer.alloc(header+324*ds+rows.length*rs+v.count*gs)
 pack.write('HWSTX44\0',0);[1,rows.length,324,v.count,rs,ds].forEach((x,i)=>pack.writeUInt32LE(x,8+4*i))
 for(const [i,d] of districts.entries()){const o=header+i*ds;pack.writeUInt32LE(d.first,o);pack.writeUInt32LE(d.count,o+4);d.box.forEach((v,j)=>pack.writeDoubleLE(v,o+8+j*8))}
 const start=header+324*ds
 for(const [i,r] of rows.entries()){
   const o=start+i*rs;pack.writeUInt16LE(r.id,o);pack[o+2]=r.kind;pack[o+3]=r.across;pack.set(r.rgb,o+4)
   ;[...r.xyz,r.delay].forEach((x,j)=>pack.writeDoubleLE(x,o+8+8*j));r.static.forEach((x,j)=>pack.writeFloatLE(x,o+40+4*j))
 }
 const grow=start+rows.length*rs,glowIDs=[]
 for(const [id,i] of bulbIndex){assert(idsSeen.has(id)&&i===glowIDs.length);glowIDs.push(id);const o=grow+i*gs;pack.writeUInt16LE(id,o);for(let j=0;j<3;j++)pack.writeFloatLE(v.array[i*3+j],o+4+4*j);pack.writeFloatLE(e.array[i],o+16);pack.set(t.array.subarray(i*3,i*3+3),o+20)}
 const manifest={schema:1,kind:'city.street.static.original.placements.x44',sourceRevision:pin,sourceTree:tree,three:187,activation:false,payloadBytes:pack.length,payloadSHA256:sha(pack),rows:rows.length,districts:324,glows:v.count,rowStride:rs,districtStride:ds,glowStride:gs,kinds,heights:kinds.map(k=>heights[k]),radii:kinds.map(k=>radii[k]),sourceSiteCount:plan.sites.length,sourceFiles:{'src/city/street-view.js':sha(raw)},threeSphere:g.boundingSphere.center.toArray(),visualOnly:true}
 const receipt=(row,options={})=>{
   const eye=new T.Vector3().fromArray(row.camera.eye),clip=new T.Matrix4().fromArray(row.camera.glClip)
   const player={x:row.state.x,z:row.state.z,altitude:row.state.altitude}
   const {dx=0,dz=0}=options,offset=new T.Vector3(dx,0,dz)
   eye.add(offset);player.x+=dx;player.z+=dz
   if(dx||dz)clip.multiply(new T.Matrix4().makeTranslation(-dx,0,-dz))
   const frustum=new T.Frustum().setFromProjectionMatrix(clip)
   draw({time:row.time,player,trafficFlow:{clock:row.population.trafficClock},streets:{active:new Map()}},{position:eye},frustum,true,true,false)
   const actual=[]
   for(const name of modelNames){
     const {mesh,state,ids}=instances[name];assert.equal(mesh.visible,mesh.count>0)
     if(!mesh.count)continue
     const n=mesh.count,m=mesh.instanceMatrix.array,c=mesh.instanceColor.array,a=state.array,b=Buffer.alloc(n*96)
     for(let i=0;i<n;i++){
       assert(idsSeen.has(ids[i]))
       for(let j=0;j<16;j++)b.writeFloatLE(m[i*16+j],i*96+j*4)
       for(let j=0;j<3;j++)b.writeFloatLE(c[i*3+j],i*96+64+j*4)
       for(let j=0;j<4;j++)b.writeFloatLE(a[i*4+j],i*96+80+j*4)
     }
     actual.push({kind:name,ids:Array.from(ids.subarray(0,n)),matrixTintEventSHA:sha(b)})
   }
   const indices=Array.from(g.index.array.subarray(g.drawRange.start,g.drawRange.start+g.drawRange.count))
   assert(indices.every((i,j)=>i>=0&&i<v.count&&(!j||i>indices[j-1])))
   if(!dx&&!dz){
     assert.deepEqual([...actual.map(p=>[p.kind,p.ids.length]),['glow',indices.length]],row.population.street)
   }
   return {trace:row.trace,tick:row.tick,batches:actual,glowIDs:indices.map(i=>glowIDs[i])}
 }
 const witnessRows=source.rows.map(row=>receipt(row))
 const controls=[[2160,0],[-2160,2160],[0,-2160],[720,-960],[-840,840]].map(([dx,dz])=>({dx,dz,...receipt(source.rows[0],{dx,dz})}))
 const wire={schema:1,pin,tree,sourceViewsSHA256:sha(x41),packSHA256:sha(pack),rows:witnessRows,controls}
 const manifestBytes=Buffer.from(JSON.stringify(manifest)+'\n'),w=Buffer.from(JSON.stringify(wire)+'\n')
 const files={'StreetPlacements.native.bin':pack,'StreetPlacementsManifest.v1.json':manifestBytes,'SourceStreetViews.v1.json.gz':gzipSync(w,{level:9})}
 for(const [name,bytes] of Object.entries(files)){const p=new URL(name,import.meta.url);if(mode==='--write')await writeFile(p,bytes);assert((await readFile(p)).equals(bytes),'source drift '+name)}
 const all=witnessRows.flatMap(r=>r.batches.flatMap(b=>b.ids)),bulbs=witnessRows.flatMap(r=>r.glowIDs)
 console.log('X44_ORIGINAL_STREET_CAPTURE',JSON.stringify({rows:rows.length,kinds,heights:manifest.heights,radii:manifest.radii,districts:districts.length,glows:v.count,bytes:pack.length,payloadSHA:sha(pack),manifestBytes:manifestBytes.length,manifestSHA:sha(manifestBytes),witnessBytes:w.length,witnessSHA:sha(w),witnessZip:files['SourceStreetViews.v1.json.gz'].length,frames:witnessRows.length,opaque:all.length,opaqueUnique:new Set(all).size,glow:bulbs.length,glowUnique:new Set(bulbs).size,maxGlows:Math.max(...witnessRows.map(r=>r.glowIDs.length)),controls:controls.length}))
}finally{await rm(work,{recursive:true,force:true})}
