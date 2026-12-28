// Test-only genuine original-source terrain geometry/LOD/height resources.
// No physical archive, app resource registration, GPU, camera or runtime admission.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,mkdir,readFile,writeFile,rm,symlink,realpath,readdir,lstat} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve,basename} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const here=fileURLToPath(new URL('.',import.meta.url))
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const lab='native/ios/city-lab'
const base='2a4fddd0c5817cd05c99e63ab182ab2e11252231',baseTree='9aa821382091ab57da52467205d48cefc39edce8'
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const rootName='CityTerrainVisualContextV1',manifestName='TerrainVisualContextManifest.json'
const files={regions:'TerrainRegions.bin',vertices:'TerrainLODVertices.bin',indices:'TerrainLODIndices.bin',height:'HeightField.r32f'}
const names=[manifestName,...Object.values(files)].sort()
const specs=[['flat',4,6],['full',441,2400],['step2',197,936],['step4',112,426]]
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const f32=a=>{const b=Buffer.alloc(a.length*4);a.forEach((v,i)=>b.writeFloatLE(v,4*i));return b}
const u16=a=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>{assert(Number.isInteger(v)&&v>=0&&v<=65535);b.writeUInt16LE(v,2*i)});return b}
const word=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b.readUInt32LE()}
const count=1296,columns=36,ownerColumns=18,world=2160,half=1080,cell=3,patchWidth=60,regionStride=32
const mod=(n,d)=>(n%d+d)%d
// This is the actual original grid's wrap expression (confirmed below).
const wrap=n=>n-world*Math.floor((n+half)/world)
const key=id=>{assert(Number.isInteger(id)&&id>=0&&id<count);const row=Math.floor(id/columns),col=id%columns;return {id,row,col,x:col*patchWidth-1050,z:row*patchWidth-1050,owner:Math.floor(row/2)*ownerColumns+Math.floor(col/2)}}
const owner=(x,z)=>Math.floor((wrap(z)+half)/120)*ownerColumns+Math.floor((wrap(x)+half)/120)
const nearestPatch=(x,z)=>Math.round((wrap(z)+1050)/60)*36+Math.round((wrap(x)+1050)/60)
const districtFinish=(x,z)=>{const a=wrap(x),b=wrap(z),courtX=a-480,courtZ=b-480,temple=a+480;return (Math.abs(a)<104&&Math.abs(b)<104)||(Math.abs(courtX)<249&&Math.abs(courtZ)<280)||(Math.abs(temple)<50.43&&Math.abs(b)<278)}
function regionAt(b,id){
 const p=id*regionStride,k=key(id),flags=b.readUInt32LE(p+24)
 assert.equal(b.readUInt32LE(p+28),0);assert((flags&~7)===0)
 return {...k,low:b.readFloatLE(p),high:b.readFloatLE(p+4),full:b.readDoubleLE(p+8),coarse:b.readDoubleLE(p+16),flat:!!(flags&1),curved:!!(flags&2),districtFinish:!!(flags&4)}
}
function heightSample(b,x,z){
 assert(Number.isInteger(x)&&Number.isInteger(z)&&x%3===0&&z%3===0)
 return b.readFloatLE(4*(mod((z+half)/cell,720)*720+mod((x+half)/cell,720)))
}
const eligible=r=>r.flat?[0]:r.curved?[1]:[1,2,3]
function elevation(b,x,z){
 const u=(wrap(x)+half)/cell,v=(wrap(z)+half)/cell,i=Math.floor(u),j=Math.floor(v),a=u-i,c=v-j
 const at=(p,q)=>b.readFloatLE(4*(mod(q,720)*720+mod(p,720)))
 const A=at(i,j),B=at(i,j+1),C=at(i+1,j+1),D=at(i+1,j)
 // Source atlas heightAt's precise arithmetic/order and diagonal.
 const edge=a*D+c*B
 return a+c<=1?edge+A*(1-a-c):(1-c)*D+(1-a)*B+(a+c-1)*C
}
const sourceReceiptPath=join(root,lab,'frame/terrain/advanced-visual-source-qualification/ExpectedStaticSource.json')
const oldTerrain=join(root,lab,'frame/terrain/fixtures')
const referencePath=join(here,'ExpectedManifest.json')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()

function assertPayload(m,p){
 assert.equal(m.kind,'city-terrain-visual-context-v1-source-only');assert.equal(m.schema,1)
 assert.equal(m.sourceRevision,pin);assert.equal(m.sourceTree,tree)
 assert.equal(m.grid.patchCount,count);assert.equal(m.grid.ownerCount,324);assert.equal(m.regionLayout.strideBytes,regionStride)
 assert.equal(Object.keys(p).length,4);let total=0
 for(const file of Object.values(files)){
  const b=p[file],r=m.files.find(x=>x.name===file);assert(r&&b);assert.equal(b.length,r.bytes,file+' size');assert.equal(sha(b),r.sha256,file+' SHA256');total+=b.length
 }
 assert.equal(total,m.payloadBytes);assert.equal(p[files.regions].length,41472);assert.equal(p[files.height].length,2073600)
 let vo=0,io=0;const perimeter=[],allLevels=[]
 for(let j=0;j<4;j++){
  const [id,n,ni]=specs[j],t=m.templates[j],v=p[files.vertices],i=p[files.indices];assert.deepEqual([t.id,t.vertexCount,t.indexCount,t.vertexOffsetBytes,t.indexOffsetBytes],[id,n,ni,vo,io]);assert.equal(sha(v.subarray(vo,vo+12*n)),t.vertexSHA256);assert.equal(sha(i.subarray(io,io+2*ni)),t.indexSHA256)
  const coords=[],edge=new Set(),triangles=new Set();let area=0
  for(let k=0;k<n;k++){const a=vo+k*12,x=v.readFloatLE(a),y=v.readFloatLE(a+4),z=v.readFloatLE(a+8);assert(Number.isFinite(y)&&Math.abs(y)<1e-12&&Number.isInteger(x)&&Number.isInteger(z)&&x%3===0&&z%3===0&&Math.abs(x)<=30&&Math.abs(z)<=30);coords.push([x,z]);if(Math.abs(x)===30||Math.abs(z)===30)edge.add(x+','+z)}
  assert.equal(new Set(coords.map(x=>x.join(','))).size,n)
  for(let k=0;k<ni;k+=3){const ids=[i.readUInt16LE(io+k*2),i.readUInt16LE(io+(k+1)*2),i.readUInt16LE(io+(k+2)*2)];assert(ids.every(x=>x<n));assert.equal(new Set(ids).size,3);const [a,b,c]=ids.map(x=>coords[x]),signed=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);assert(signed>0);area+=signed*.5;const t=ids.slice().sort((a,b)=>a-b).join(',');assert(!triangles.has(t));triangles.add(t)}
  assert.equal(area,3600);assert.equal(edge.size,j===0?4:80);if(j)for(const x of [-30,30])for(let n=-30;n<=30;n+=3){assert(edge.has(x+','+n));assert(edge.has(n+','+x))}
  perimeter.push(edge);allLevels.push({id,vertices:n,triangles:ni/3,perimeterVertices:edge.size,area})
  vo+=12*n;io+=2*ni
 }
 assert.equal(vo,p[files.vertices].length);assert.equal(io,p[files.indices].length)
 const rb=p[files.regions],hb=p[files.height],regions=[];let flat=0,curved=0,latticeWords=0,edgeWords=0,expandedFullWorldNearVertices=0,expandedFullWorldNearVertexBytes=0
 const expanded=m.templates.map(t=>({id:t.id,eligiblePatches:0,vertexSamples:0,digest:createHash('sha256')}))
 for(let id=0;id<count;id++){
  const r=regionAt(rb,id);assert([r.low,r.high,r.full,r.coarse].every(Number.isFinite)&&r.low<=r.high&&r.full>=0&&r.coarse>=0);assert(!r.flat||!r.curved&&r.low===r.high);assert.equal(r.districtFinish,districtFinish(r.x,r.z))
  if(r.flat||r.curved)assert.equal(r.full+r.coarse,0)
  let lo=Infinity,hi=-Infinity
  for(let z=-30;z<=30;z+=3)for(let x=-30;x<=30;x+=3){const y=heightSample(hb,r.x+x,r.z+z);assert(Number.isFinite(y));lo=Math.min(lo,y);hi=Math.max(hi,y);latticeWords++}
  assert.equal(r.low,lo);assert.equal(r.high,hi);assert.equal(r.flat,lo===hi&&!r.curved)
  // All adjacency including periodic edges. A non-flat LOD has identical
  // 3m perimeter samples; a flat template covers the exact constant edge.
  const right=key(r.row*36+(r.col+1)%36),down=key(((r.row+1)%36)*36+r.col)
  for(let z=-30;z<=30;z+=3){assert.equal(word(heightSample(hb,r.x+30,r.z+z)),word(heightSample(hb,right.x-30,right.z+z)));edgeWords++}
  for(let x=-30;x<=30;x+=3){assert.equal(word(heightSample(hb,r.x+x,r.z+30)),word(heightSample(hb,down.x+x,down.z-30)));edgeWords++}
  flat+=+r.flat;curved+=+r.curved;expandedFullWorldNearVertexBytes+=12*(r.flat?4:441);expandedFullWorldNearVertices+=r.flat?4:441
  for(const level of eligible(r)){
   const t=m.templates[level],v=Buffer.from(p[files.vertices].subarray(t.vertexOffsetBytes,t.vertexOffsetBytes+t.vertexCount*12)),w=expanded[level]
   for(let j=0;j<t.vertexCount;j++)v.writeFloatLE(heightSample(hb,r.x+v.readFloatLE(j*12),r.z+v.readFloatLE(j*12+8)),j*12+4)
   w.digest.update(v);w.eligiblePatches++;w.vertexSamples+=t.vertexCount
  }
  regions.push(r)
 }
 assert.equal(new Set(regions.map(r=>r.owner)).size,324);assert(regions.filter(r=>r.owner===152).length===4&&regions.filter(r=>r.owner===206).length===4)
 assert.equal(edgeWords,2*count*21);assert.equal(latticeWords,count*441)
 return {regions,geometry:{allLevels,flat,curved,nonflat:count-flat,latticeWords,edgeWords,periodicEdges:72,expandedFullWorldNearVertexBytes,expandedFullWorldNearVertices,expandedLOD:expanded.map(({id,eligiblePatches,vertexSamples,digest})=>({id,eligiblePatches,vertexSamples,displacedXYZSHA256:digest.digest('hex')}))}}
}

async function verifyFolder(path){
 const mbytes=await readFile(referencePath),m=JSON.parse(mbytes),d=resolve(path)
 assert.equal(basename(d),rootName);const rootStat=await lstat(d);assert(rootStat.isDirectory()&&!rootStat.isSymbolicLink())
 assert.deepEqual((await readdir(d)).sort(),names)
 const mf=await lstat(join(d,manifestName));assert(mf.isFile()&&!mf.isSymbolicLink()&&mf.size===mbytes.length)
 assert.deepEqual(await readFile(join(d,manifestName)),mbytes,'manifest is not exact reviewed source receipt')
 const p={}
 for(const r of m.files){assert(Object.values(files).includes(r.name));const a=join(d,r.name),s=await lstat(a);assert(s.isFile()&&!s.isSymbolicLink()&&s.size===r.bytes,r.name+' invalid layout/size');p[r.name]=await readFile(a)}
 const actual=assertPayload(m,p);assert.deepEqual(actual.geometry,m.geometry);return {m,p,regions:actual.regions}
}

async function produce(){
 assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(endianness(),'LE')
 assert.equal(git('rev-parse',base+'^{tree}'),baseTree);assert.equal(git('rev-parse',pin+':src'),tree)
 const prevBytes=await readFile(sourceReceiptPath);assert.equal(sha(prevBytes),'0a788cbc02e60d46098fb7d7b31dd8a303e744ab7906db68b4a0e4b6f5424216')
 const prev=JSON.parse(prevBytes),old=JSON.parse(await readFile(join(oldTerrain,'TerrainManifest.json')))
 const pkg=JSON.parse(await readFile(join(root,lab,'package/CityPracticeAssets.json')))
 const oldV=await readFile(join(oldTerrain,'TerrainVertices.bin')),oldI=await readFile(join(oldTerrain,'TerrainIndices.bin'))
 for(const [name,b] of [['TerrainVertices.bin',oldV],['TerrainIndices.bin',oldI]])assert.equal(sha(b),pkg.files.find(x=>x.path==='terrain/'+name).sha256)
 const d=await mkdtemp(join(tmpdir(),'city-terrain-visual-source-'))
 try{
  const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
  git('archive','-o',join(d,'src.tar'),pin,...paths,'package.json','package-lock.json');execFileSync('tar',['-xf',join(d,'src.tar'),'-C',d])
  const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(d,'node_modules'),'dir')
  const lock=JSON.parse(await readFile(join(d,'package-lock.json'))).packages['node_modules/three'],three=JSON.parse(await readFile(join(deps,'three/package.json')))
  assert.equal(three.version,lock.version);assert.equal(three.version,'0.187.0')
  const sourceNames=[...new Set([...Object.keys(old.material.sourceFiles),'src/city/immutable-bake.js','src/city/instance-rows.js','src/city/blocks.js','src/visibility.js'])].sort()
  const sourceFiles=Object.fromEntries(await Promise.all(sourceNames.map(async p=>[p,sha(await readFile(join(d,p)))])))
  for(const [name,h] of Object.entries(old.material.sourceFiles))assert.equal(sourceFiles[name],h)
  const load=p=>import(pathToFileURL(join(d,p)).href)
  const [T,a,s,p,asphalt,ink,ocean,vis,b]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/atlas.js'),load('src/city/surface-tiles.js'),load('src/city/paving.js'),load('src/asphalt.js'),load('src/city/ink.js'),load('src/city/ocean.js'),load('src/visibility.js'),load('src/city/blocks.js')])
  assert.equal(T.REVISION,'187');assert.deepEqual([a.cityVersion,a.size,a.half,a.block,a.cell,a.tiles,a.district],[4,2160,1080,120,3,720,480]);assert.equal(a.heights.length,720*720)
  // Verify wrap/elevation source independently for all admitted keys and
  // actual traffic/visibility near boundary as used below.
  for(const x of [-4320.123,-3240,-1080.001,-1080,-1079.99,-120.01,-120,0,1079.99,1080,2160.25,4320.123])assert.equal(wrap(x),a.wrap(x),'periodic formula')
  const scene=new T.Scene(),u={detail:{value:0},resolution:{value:new T.Vector2(852,393)}},visibility=new vis.Visibility(u)
  function quality(q){visibility.update(0,q,0);u.reach={value:visibility.city};u.horizon={value:visibility.skyline}}
  quality('eco')
  const finish=gen=>{let v;do{v=gen.next()}while(!v.done);return v.value}
  const draw=p.makeGround(scene,u,false),baked=finish(s.terrainRegionSteps(false))
  assert.equal(baked.length,count);assert.equal(scene.children.length,8)
  const heightTex=u.heightField.value;assert(heightTex.image.data===a.heights);assert.equal(heightTex.magFilter,T.NearestFilter);assert.equal(heightTex.minFilter,T.NearestFilter)
  const hb=f32(Array.from(heightTex.image.data));assert.deepEqual(hb,bytes(a.heights))
  const rough=asphalt.asphalt();finish(ink.bakeStreetLight(u));const tide=finish(ocean.tideField())
  const textures=[['heightField',heightTex],['bendField',u.bendField.value],['gardens',u.gardens.value],['rough',rough],['cityInk',u.cityInk.value],['tideMap',tide]].map(([id,t])=>{
   const legacy=old.material.textures.find(x=>x.id===id);assert.deepEqual([t.image.width,t.image.height,bytes(t.image.data).length,sha(bytes(t.image.data))],[legacy.width,legacy.height,legacy.byteCount,legacy.sha256])
   const external=pkg.files.find(x=>x.sourceTexture===id)
   if(id!=='heightField')assert.deepEqual([external.bytes,external.sha256],[legacy.byteCount,legacy.sha256])
   return {...legacy,role:id==='heightField'?'original nearest source displacement; shared by every draw template':legacy.role,storage:id==='heightField'?{kind:'payload',path:files.height}:{kind:'existing-source-resource',path:external.path,packageSourceRevision:pin}}
  })
  const inner=scene.children[1].material,outer=scene.children[5].material
  assert.deepEqual(inner.defines,{INSIDE_ROAD:1});assert.deepEqual(outer.defines,{});assert.equal(inner.vertexShader,outer.vertexShader);assert.equal(inner.fragmentShader,outer.fragmentShader)
  const shader={vertexPath:'terrain/TerrainVertex.glsl',fragmentPath:'terrain/TerrainFragment.glsl',vertexSHA256:sha(Buffer.from(inner.vertexShader)),fragmentSHA256:sha(Buffer.from(inner.fragmentShader)),insideDefine:'INSIDE_ROAD=1',outerDefine:'none',colorPipeline:old.material.colorPipeline,storage:'existing-source-resource'}
  assert.equal(shader.vertexSHA256,old.material.vertexShaderSHA256);assert.equal(shader.fragmentSHA256,old.material.fragmentShaderSHA256)
  assert.deepEqual(await readFile(join(oldTerrain,'TerrainVertex.glsl')),Buffer.from(inner.vertexShader));assert.deepEqual(await readFile(join(oldTerrain,'TerrainFragment.glsl')),Buffer.from(inner.fragmentShader))
  const rb=Buffer.alloc(count*regionStride);let f32Bounds=0
  for(let id=0;id<count;id++){
   const r=baked[id],k=key(id),off=id*regionStride;assert.deepEqual([r.x,r.z,b.chunkIndex(r.x,r.z)],[k.x,k.z,k.owner]);assert.equal(owner(k.x,k.z),k.owner)
   assert.equal(Math.fround(r.low),r.low);assert.equal(Math.fround(r.high),r.high);f32Bounds+=2
   rb.writeFloatLE(r.low,off);rb.writeFloatLE(r.high,off+4);rb.writeDoubleLE(r.full,off+8);rb.writeDoubleLE(r.coarse,off+16);rb.writeUInt32LE(+r.flat+2*(+r.curved)+4*(+districtFinish(r.x,r.z)),off+24)
   const recovered=regionAt(rb,id);for(const n of ['x','z','low','high','full','coarse','flat','curved'])assert.equal(recovered[n],r[n],`source region ${id}.${n}`)
  }
  let vo=0,io=0;const vertices=[],indices=[],templates=[]
  for(let j=0;j<4;j++){
   const [id,n,ni]=specs[j],g=scene.children[j].geometry,other=scene.children[j+4].geometry
   assert(g.attributes.position===other.attributes.position);assert(g.index===other.index)
   const v=f32(Array.from(g.attributes.position.array)),i=u16(Array.from(g.index.array));assert.equal(v.length,n*12);assert.equal(i.length,ni*2);assert.deepEqual(v,bytes(g.attributes.position.array))
   templates.push({id,vertexCount:n,indexCount:ni,vertexOffsetBytes:vo,indexOffsetBytes:io,vertexSHA256:sha(v),indexSHA256:sha(i)});vo+=v.length;io+=i.length;vertices.push(v);indices.push(i)
  }
  assert.deepEqual(Buffer.concat(indices.slice(0,2)),oldI)
  // Compare the packed visual sampling with the actual original Float32
  // source texture and integer-lattice elevation over every eligible LOD.
  // This is a source/CPU word witness, not a Metal raster/pixel claim.
  let eligibleLODHeightWords=0,sourceElevationSignedZeroDifferences=0
  for(let id=0;id<count;id++){
   const r=regionAt(rb,id)
   for(const level of eligible(r)){
    const v=vertices[level],t=templates[level]
    for(let j=0;j<t.vertexCount;j++){
     const x=r.x+v.readFloatLE(j*12),z=r.z+v.readFloatLE(j*12+8),h=heightSample(hb,x,z)
     const source=a.heights[mod((z+half)/cell,720)*720+mod((x+half)/cell,720)]
     assert.equal(word(h),word(source));const cpu=a.elevation(x,z);assert(h===cpu)
     if(!Object.is(h,cpu))sourceElevationSignedZeroDifferences++
     eligibleLODHeightWords++
    }
   }
  }

  // Regenerate exact six near meshes using only the actual shared source
  // template and visual height texture; compare all X27 and legacy bytes.
  const near=[];let oldMatches=0
  for(const x of prev.terrain.patches){
   const r=regionAt(rb,x.id),t=templates[r.flat?0:1],v=vertices[r.flat?0:1];assert.equal(r.owner,x.owner);assert.deepEqual([r.x,r.z,r.low,r.high,r.districtFinish,r.curved],[x.cx,x.cz,x.low,x.high,x.districtFinish,x.curved]);assert.equal(t.vertexCount,x.vertexCount)
   const out=Buffer.from(v)
   for(let j=0;j<t.vertexCount;j++){const wx=r.x+v.readFloatLE(j*12),wz=r.z+v.readFloatLE(j*12+8),h=heightSample(hb,wx,wz);assert.equal(h,a.elevation(wx,wz));out.writeFloatLE(h,j*12+4)}
   assert.equal(sha(out),x.vertexSHA256);near.push(out)
   const oldPatch=old.patches.find(y=>y.id===x.id);if(oldPatch){assert.deepEqual(out,oldV.subarray(oldPatch.offsetBytes,oldPatch.offsetBytes+12*oldPatch.vertexCount));oldMatches++}
  }
  assert.equal(oldMatches,16);assert.equal(near.length,24);assert.equal(sha(Buffer.concat(near)),prev.terrain.nearVertexSHA256)
  const payload={[files.regions]:rb,[files.vertices]:Buffer.concat(vertices),[files.indices]:Buffer.concat(indices),[files.height]:hb}
  const m={schema:1,kind:'city-terrain-visual-context-v1-source-only',base,baseTree,sourceRevision:pin,sourceTree:tree,cityVersion:4,profile:{platform:'linux',architecture:'x64',node:process.version,v8:process.versions.v8,three:three.version,threeRevision:T.REVISION,threeLockIntegrity:lock.integrity},sourceFiles,
   grid:{units:'metres',axes:'right-handed +x east +y up +z south',worldSize:2160,half:1080,cell:3,heightColumns:720,heightRows:720,patchWidth:60,patchColumns:36,patchRows:36,patchCount:1296,ownerWidth:120,ownerColumns:18,ownerRows:18,ownerCount:324,order:'row-major z then x; canonical center = column*60-1050,row*60-1050; ownerID=(row/2 floored)*18+(column/2 floored)',periodic:true},
   regionLayout:{strideBytes:32,low:{offset:0,type:'float32-le'},high:{offset:4,type:'float32-le'},full:{offset:8,type:'float64-le',meaning:'original error(2)'},coarse:{offset:16,type:'float64-le',meaning:'original error(4)'},flags:{offset:24,type:'uint32-le',flat:1,curved:2,districtFinish:4},reserved:{offset:28,type:'uint32-le',requiredValue:0}},
   visualLayout:{vertexStride:12,vertex:'float32-le original shared XYZ local metres, y replaced by periodic nearest height field in stock vertex shader',indexStride:2,index:'uint16-le triangle-list template-local',height:'r32float-le 720x720 row-major z,x periodic nearest',bins:['inner-flat','inner-full','inner-step2','inner-step4','outer-flat','outer-full','outer-step2','outer-step4']},
   templates,material:{id:'city.paving.stock',shader,textures,unqualified:old.material.unqualified},files:Object.entries(payload).map(([name,b])=>({name,bytes:b.length,sha256:sha(b)})),payloadBytes:Object.values(payload).reduce((n,b)=>n+b.length,0),
   sourceRoundtrips:{f32Bounds,allRegionRows:count,eligibleLODHeightWords,sourceElevationSignedZeroDifferences,oldNearMatches:oldMatches,sixNearMatches:near.length,sixNearSHA256:sha(Buffer.concat(near)),previousX27SHA256:sha(prevBytes)}}
  const verified=assertPayload(m,payload);m.geometry=verified.geometry;assert.equal(eligibleLODHeightWords,m.geometry.expandedLOD.reduce((n,r)=>n+r.vertexSamples,0))
  // Source draw vs separately decoded metadata selection, original Three
  // exact box test, stable original order and all eight bin semantics.
  const select=(x,z,eye,frustum)=>{
   const groups=Array.from({length:8},()=>[]),reach=u.reach.value+30*1.42,reach2=reach*reach,solid2=(u.reach.value*.79-.1)**2,tol=Math.min(.004,1.42/Math.max(400,u.resolution.value.y)),radius=30
   const r=Math.ceil(reach/60+.5),end=Math.min(r+1,36-r),baseX=Math.floor((x+1080)/60),baseZ=Math.floor((z+1080)/60),box=new T.Box3()
   for(let j=-r;j<end;j++){
    const row=mod(baseZ+j,36),dz=wrap(row*60-1050-z),wz=z+dz,dz2=dz*dz;if(dz2>reach2)continue
    for(let i=-r;i<end;i++){
     const col=mod(baseX+i,36),dx=wrap(col*60-1050-x),wx=x+dx,d2=dx*dx+dz2;if(d2>reach2)continue
     const region=verified.regions[row*36+col];box.min.set(wx-radius,region.low-.04,wz-radius);box.max.set(wx+radius,region.high+.04,wz+radius);if(!frustum.intersectsBox(box))continue
     let bin=region.flat?0:1;if(bin&&!region.curved&&d2>113*113){const max=(Math.sqrt(d2)-radius)*tol;bin=region.coarse<max?3:region.full<max?2:1}
     const farX=Math.abs(wx-eye.x)+radius,farZ=Math.abs(wz-eye.z)+radius,farY=Math.max(Math.abs(region.low-eye.y),Math.abs(region.high-eye.y))
     if(farX*farX+farZ*farZ+farY*farY>=solid2)bin+=4
     groups[bin].push({id:region.id,owner:region.owner,bin,wx:Math.fround(wx),wz:Math.fround(wz)})
    }
   }
   return groups.flat()
  }
  let probes=0,selectedRows=0,outsideSix=0;const seen=new Set(),bins=Array(8).fill(0),reachStats={},witnesses=[]
  const observe=(label,x,z,dx,dz,earlier)=>{
   const y=a.elevation(x,z);assert.equal(elevation(hb,x,z),y,'exact source packed visual camera height')
   const eye=new T.Vector3(x-dx*6.14,y+2.32,z-dz*6.14),camera=new T.PerspectiveCamera(53,852/393,.23,915)
   camera.position.copy(eye);camera.lookAt(x+dx*18,y+1,z+dz*18);camera.updateMatrixWorld(true)
   const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),rows=[]
   draw({x,z},frustum,eye)
   for(let bin=0;bin<8;bin++){const g=scene.children[bin].geometry,o=g.attributes.tileOrigin.array;for(let j=0;j<g.instanceCount;j++){const wx=o[2*j],wz=o[2*j+1],id=nearestPatch(wx,wz),owner=b.chunkIndex(wx,wz);assert.equal(key(id).owner,owner);rows.push({id,owner,bin,wx,wz});seen.add(id);bins[bin]++;outsideSix+=Number(![169,170,171,187,188,189].includes(owner))}}
   const computed=select(x,z,eye,frustum);assert.deepEqual(computed,rows,label+' exact source bin + row + origin')
   assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);probes++;selectedRows+=rows.length
   if(earlier){const plain=rows.map(({id,owner,bin})=>({id,owner,bin}));assert.equal(sha(JSON.stringify(plain)),earlier.sourceOrderSHA256,label+' prior X27 source witness');assert.equal(rows.length,earlier.allCount);witnesses.push({label,rows:rows.length,sourceOrderSHA256:earlier.sourceOrderSHA256})}
   return rows
  }
  for(const w of prev.terrain.visibility.probes)observe(w.label,w.x,w.z,...w.heading,w)
  assert.equal(witnesses.length,35)
  const coverageDigest=createHash('sha256')
  for(const q of ['eco','ultra']){
   quality(q);const rowsBefore=selectedRows,seenBefore=seen.size
   for(let r=0;r<18;r++)for(let c=0;c<18;c++)for(const [dx,dz] of [[1,0],[-1,0],[0,-1],[0,1]]){
    const x=c*120-1020,z=r*120-1020,rows=observe(`${q}-${r*18+c}-${dx},${dz}`,x,z,dx,dz);coverageDigest.update(JSON.stringify(rows)+'\n')
   }
   reachStats[q]={reach:visibility.city,horizon:visibility.skyline,probes:1296,selectedRows:selectedRows-rowsBefore,newPatchIDs:seen.size-seenBefore}
  }
  assert.equal(seen.size,count);assert(bins.every(n=>n>0));assert.equal(probes,35+2592)
  m.visibility={actualOriginalProbes:probes,priorX27Exact:witnesses,selectedRows,uniquePatchIDs:seen.size,outsideSix,bins,qualityProfiles:reachStats,allWorldDigest:coverageDigest.digest('hex'),scope:'original source terrain draw with real Three frustum, controlled static camera; no app/GPU claim'}
  m.admission={qualified:false,missing:['native authenticated visual cache and complete source visibility/bin ownership','source material, late ink, full static roads/buildings/portals/scenery/pools/palms and actual live texture sampling','native dynamic traffic render identity/geometry/material and source pose integration','actual Apple Metal draw/readback and matching presented frame']};return {m,p:payload}
 }finally{await rm(d,{recursive:true,force:true})}
}

async function writeNew(dir,m,p){
 const name=resolve(dir);assert.equal(basename(name),rootName)
 // Exclusive mkdir; never overwrite another existing resource root.
 await mkdir(name)
 try{
  for(const [file,b] of Object.entries(p))await writeFile(join(name,file),b,{flag:'wx'})
  // Manifest written last. Incomplete/interrupted outputs cannot verify.
  await writeFile(join(name,manifestName),Buffer.from(JSON.stringify(m)+'\n'),{flag:'wx'})
 }catch(e){await rm(name,{recursive:true,force:true});throw e}
}

export {verifyFolder,elevation,owner}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
const [mode,destination]=process.argv.slice(2)
assert(process.argv.length===4&&['--record-reference','--build','--verify'].includes(mode)&&destination,'Require exact mode and new/existing CityTerrainVisualContextV1 folder')
if(mode==='--verify'){
 const {m}=await verifyFolder(destination);console.log('CITY_TERRAIN_VISUAL_CONTEXT_VERIFY_PASS',JSON.stringify({manifestSHA256:sha(await readFile(referencePath)),rows:m.grid.patchCount,templateCount:m.templates.length,payloadBytes:m.payloadBytes,admission:false}))
}else{
 const {m,p}=await produce()
 if(mode==='--build')assert.deepEqual(Buffer.from(JSON.stringify(m)+'\n'),await readFile(referencePath),'original visual source payload receipt changed')
 await writeNew(destination,m,p)
 console.log('CITY_TERRAIN_VISUAL_CONTEXT_SOURCE_PASS',JSON.stringify({manifestSHA256:sha(Buffer.from(JSON.stringify(m)+'\n')),geometry:m.geometry,sourceRoundtrips:m.sourceRoundtrips,visibility:{probes:m.visibility.actualOriginalProbes,rows:m.visibility.selectedRows,outsideSix:m.visibility.outsideSix,bins:m.visibility.bins,unique:m.visibility.uniquePatchIDs},payloadBytes:m.payloadBytes,admission:false}))
}
}
