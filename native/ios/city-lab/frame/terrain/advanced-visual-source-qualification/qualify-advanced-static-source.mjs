// Actual original City source-only six-tile visual inventory. Not a new
// native loader, playable stage, runtime texture pack or draw admission.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,mkdir,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),here=fileURLToPath(new URL('.',import.meta.url))
const lab='native/ios/city-lab',pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const base='c0e0f2b9b9f43637adb8967124d50e6443b9ed00',baseTree='e4abdfab5769f712edafe38893791247683e4bef'
const oldIDs=[170,171,188,189],ids=[169,170,171,187,188,189],west=[169,187]
const [mode,advancedRoot,out,negativePack]=process.argv.slice(2)
assert(['--record-reference','--check'].includes(mode)&&advancedRoot&&out&&(process.argv.length===5||mode==='--check'&&process.argv.length===6&&negativePack),'use explicit verified advanced physical folder and new receipt path; optional new negative-only pack path with --check')
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const sha=data=>createHash('sha256').update(data).digest('hex')
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const json=a=>a===undefined?undefined:JSON.parse(JSON.stringify(a)),group=rows=>Object.fromEntries([...new Set(rows)].sort().map(k=>[k,rows.filter(x=>x===k).length]))
const word=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b.readUInt32LE()}
const words=a=>{const b=Buffer.alloc(a.length*4);a.forEach((v,i)=>b.writeUInt32LE(v,4*i));return b}
const floatBytes=a=>{const b=Buffer.alloc(a.length*4);a.forEach((v,i)=>b.writeFloatLE(v,4*i));return b}
const ushortBytes=a=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>{assert(Number.isInteger(v)&&v>=0&&v<=65535);b.writeUInt16LE(v,2*i)});return b}
assert.equal(git('rev-parse',pin+':src'),tree);assert.equal(git('rev-parse',base+'^{tree}'),baseTree)
// Exact independent physical package verification, NOT a source geometry
// exporter. Composed checkout deliberately carries the portable verifier;
// the canonical Linux producer can live in its separate reviewed owner.
const advanced=resolve(advancedRoot)
execFileSync('python3',[join(root,lab,'package/advanced-v1/prepare_advanced_city_assets.py'),'verify',advanced],{stdio:'inherit'})
const physicalBytes=await readFile(join(advanced,'terrain-west.json'))
assert.equal(sha(physicalBytes),'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8')
const physical=JSON.parse(physicalBytes);assert.deepEqual(physical.tiles.map(t=>t.id),ids)
assert.equal(physical.sourceRevision,pin);assert.equal(physical.sourceTree,tree)
const fixed=JSON.parse(await readFile(join(root,lab,'package/CityPracticeAssets.json')))
// All existing declared non-generated visual bytes remain exact. Global
// generated textures are independently regenerated and compared below.
for(const r of fixed.files.filter(x=>x.source)) {
 const payload=await readFile(join(root,r.source));assert.equal(payload.length,r.bytes,r.path);assert.equal(sha(payload),r.sha256,r.path)
}
const oldWorld=JSON.parse(await readFile(join(root,lab,'world/fixtures/HeliosOrbitalTiles.json')))
assert.deepEqual(physical.tiles.filter(t=>oldIDs.includes(t.id)),oldWorld.tiles)
const oldTerrain=join(root,lab,'frame/terrain/fixtures'),oldM=JSON.parse(await readFile(join(oldTerrain,'TerrainManifest.json')))
const oldV=await readFile(join(oldTerrain,'TerrainVertices.bin')),oldI=await readFile(join(oldTerrain,'TerrainIndices.bin'))
const oldPalm=JSON.parse(await readFile(join(root,lab,'frame/fixtures/PalmPlacements.json')))
const dir=await mkdtemp(join(tmpdir(),'city-six-visual-source-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(dir,'node_modules'),'dir')
 const pkg=JSON.parse(await readFile(join(dir,'package.json'))),three=JSON.parse(await readFile(join(deps,'three/package.json')));assert.equal(three.version,pkg.dependencies.three)
 const sourceFiles=['src/city/surface-tiles.js','src/city/paving.js','src/city/atlas.js','src/city/grid.js','src/city/ink.js','src/city/ocean.js','src/asphalt.js','src/city/air.js','src/city/trails.js','src/city/pockets.js','src/city/blocks.js','src/city/blocks-view.js','src/city/prop-geometry.js','src/city/shopfronts.js','src/city/street-plan.js','src/city/street-models.js','src/city/street-view.js','src/city/nightlife.js','src/city/helios-pools.js','src/visibility.js']
 const source=Object.fromEntries(await Promise.all(sourceFiles.map(async p=>[p,sha(await readFile(join(dir,p)))])))
 for(const [p,h] of Object.entries(oldM.material.sourceFiles))assert.equal(source[p],h,p)
 // The exact original ordered makeBlocks tile body is exposed only in an
 // archived temporary source copy, with observations bracketing the actual
 // internal obstacle and storefront calls. No painter/geometry rewritten.
 const viewPath=join(dir,'src/city/blocks-view.js'),code=await readFile(viewPath,'utf8')
 const begin='    mesh.glow=light.glow\n',end='    // Include both programs in the menu\'s existing compile queue.',branch='{obstacle(mesh,b);storefront(mesh,b)}'
 for(const anchor of [begin,end,branch])assert.equal(code.split(anchor).length,2,'exact source observation anchor')
 const tileBody=code.slice(code.indexOf(begin),code.indexOf(end));assert(tileBody.includes(branch)&&tileBody.includes('sidewalk(mesh,c,gate)')&&tileBody.includes('paintMeet(mesh,c)'))
 const observed=tileBody.replace(branch,'{observe("begin",b,mesh.elements);obstacle(mesh,b);observe("obstacleEnd",b,mesh.elements);storefront(mesh,b);observe("end",b,mesh.elements)}')
 await writeFile(viewPath,code+'\nexport {obstacle as __sourceObstacle};\nexport function __sourceTile(c,mesh,light,brush,observe){\n'+observed+'\n}\n')
 const load=p=>import(pathToFileURL(join(dir,p)).href)
 const [T,a,b,s,p,asphalt,ink,ocean,street,streetView,blocksView,shops,pools,visibility]=await Promise.all([
  load('node_modules/three/build/three.module.js'),load('src/city/atlas.js'),load('src/city/blocks.js'),load('src/city/surface-tiles.js'),load('src/city/paving.js'),
  load('src/asphalt.js'),load('src/city/ink.js'),load('src/city/ocean.js'),load('src/city/street-plan.js'),load('src/city/street-view.js'),load('src/city/blocks-view.js'),load('src/city/shopfronts.js'),load('src/city/helios-pools.js'),load('src/visibility.js')])
 assert.equal(T.REVISION,'187');assert.equal(a.cityVersion,4);assert.deepEqual([a.size,a.half,a.block,a.cell,a.tiles],[2160,1080,120,3,720]);assert.equal(physical.world,a.size)
 const physMap=new Map(physical.tiles.map(t=>[t.id,t]));const physicalStatic=new Map(physical.staticRecords.map(r=>[r.serial,r]));const physicalStreet=new Map(physical.streetRecords.map(r=>[r.id,r]))
 assert.equal(physicalStatic.size,45);assert.equal(physicalStreet.size,236)
 for(const r of physical.staticRecords)for(const k of Object.keys(r)) {
  // Existing portal rails use the physical producer's explicit projection
  // of the actual original mouthRail; no visual mesh is inferred from it.
  const object=b.obstacles[r.serial],rail=object.mouthRail
  const actual=k==='rail'?{gate:{index:rail.g.index,id:rail.g.id,pose:rail.g.pose,layout:rail.g.layout,x:rail.g.x,z:rail.g.z,dir:rail.g.dir,roadWidth:rail.g.roadWidth},side:rail.side,from:rail.from,to:rail.to,c:rail.c,s:rail.s,hw:rail.hw,hd:rail.hd}:object[k]
  assert.deepEqual(json(actual),r[k],`static ${r.serial}.${k}`)
 }
 for(const r of physical.streetRecords)for(const k of Object.keys(r).filter(x=>x!=='queryRange'))assert.deepEqual(json(street.sites[r.id][k]),r[k],`street ${r.id}.${k}`)
 const terrainScene=new T.Scene(),u={detail:{value:0},resolution:{value:new T.Vector2(852,393)}}
 const vis=new visibility.Visibility(u);vis.update(0,'eco',0);u.reach={value:vis.city};u.horizon={value:vis.skyline};assert.equal(vis.factor,.08);assert.equal(vis.city,305.76)
 const terrainDraw=p.makeGround(terrainScene,u,false);assert.equal(terrainScene.children.length,8)
 const shapes=terrainScene.children.slice(0,4).map((m,i)=>({name:['flat','full','step2','step4'][i],g:m.geometry}))
 const field=u.heightField.value.image;assert.equal(field.data,a.heights);assert.deepEqual([field.width,field.height],[720,720]);assert.equal(u.heightField.value.magFilter,T.NearestFilter);assert.equal(u.heightField.value.minFilter,T.NearestFilter)
 const sample=(x,z)=>field.data[(Math.floor((a.wrap(z)+a.half+a.cell*.5)/a.cell)%a.tiles)*a.tiles+(Math.floor((a.wrap(x)+a.half+a.cell*.5)/a.cell)%a.tiles)]
 const shapeRows=shapes.map(({name,g})=>({name,vertexCount:g.attributes.position.count,indexCount:g.index.count,positionSHA256:sha(bytes(g.attributes.position.array)),indexSHA256:sha(ushortBytes(Array.from(g.index.array))) }))
 assert.deepEqual([shapeRows[0].vertexCount,shapeRows[0].indexCount,shapeRows[1].vertexCount,shapeRows[1].indexCount],[4,6,441,2400])
 assert.deepEqual(Buffer.concat(shapes.slice(0,2).map(o=>ushortBytes(Array.from(o.g.index.array)))),oldI)
 const inner=terrainScene.children[1].material,outer=terrainScene.children[5].material
 assert.deepEqual(inner.defines,{INSIDE_ROAD:1});assert.deepEqual(outer.defines,{});assert.equal(inner.vertexShader,outer.vertexShader);assert.equal(inner.fragmentShader,outer.fragmentShader)
 const groundShader={vertexSHA256:sha(Buffer.from(inner.vertexShader)),fragmentSHA256:sha(Buffer.from(inner.fragmentShader)),insideDefine:'INSIDE_ROAD=1',outerDefine:'none'}
 assert.equal(groundShader.vertexSHA256,oldM.material.vertexShaderSHA256);assert.equal(groundShader.fragmentSHA256,oldM.material.fragmentShaderSHA256)
 const finish=gen=>{let v;do{v=gen.next()}while(!v.done);return v.value}
 const rough=asphalt.asphalt();finish(ink.bakeStreetLight(u));const tide=finish(ocean.tideField())
 const textures=[['heightField',u.heightField.value],['bendField',u.bendField.value],['gardens',u.gardens.value],['rough',rough],['cityInk',u.cityInk.value],['tideMap',tide]].map(([id,t])=>({id,width:t.image.width,height:t.image.height,byteCount:bytes(t.image.data).length,sha256:sha(bytes(t.image.data))}))
 for(const t of textures){const old=oldM.material.textures.find(x=>x.id===t.id);for(const k of Object.keys(t))assert.equal(t[k],old[k],`${t.id}.${k}`);if(t.id!=='heightField'){const f=fixed.files.find(r=>r.sourceTexture===t.id);assert.equal(t.sha256,f.sha256);assert.equal(t.byteCount,f.bytes)}}
 // Actual source shader displacement vs canonical physical archive. Never
 // turn the physical archive into render triangles or derive visual poses.
 const physicalGrid=new Map();let physicalWords=0
 for(const t of physical.tiles){
  const c=b.chunks[t.id];assert.deepEqual([t.x,t.z],[c.x-60,c.z-60]);assert.deepEqual(t.staticOwned,c.solids.map(o=>o.serial));assert.deepEqual(t.staticNearby,c.nearby.map(o=>o.serial));assert.deepEqual(t.streetOwned,street.districts[t.id].map(o=>o.id))
  const pool=pools.heliosPools.findIndex(o=>b.chunkIndex(o.x,o.z)===t.id);assert.equal(t.pool?.index??-1,pool)
  const data=Buffer.from(t.heights,'base64');assert.equal(data.length,41*41*4)
  physicalGrid.set(t.id,data)
  for(let z=0;z<=40;z++)for(let x=0;x<=40;x++){assert.equal(data.readUInt32LE(4*(z*41+x)),word(sample(t.x+x*3,t.z+z*3)),`physical original source word tile${t.id}`);physicalWords++}
 }
 const areas=s.terrainRegionSteps(false).next().value,patches=[],packed=[],heightMaps=new Map();let patchLatticeWords=0,oldMatches=0
 for(const r of areas){
  const owner=b.chunkIndex(r.x,r.z);if(!ids.includes(owner))continue
  const cx=r.x,cz=r.z,id=((cz+1050)/60)*36+(cx+1050)/60,topology=r.flat?'flat':'full',g=shapes[r.flat?0:1].g,pos=g.attributes.position.array,values=[]
  assert(Number.isInteger(id));const t=physMap.get(owner),data=physicalGrid.get(owner),h=[]
  for(let z=0;z<=20;z++)for(let x=0;x<=20;x++){
   const wx=cx-30+x*3,wz=cz-30+z*3,i=(wx-t.x)/3,j=(wz-t.z)/3;assert(i>=0&&i<=40&&j>=0&&j<=40);const v=word(sample(wx,wz));assert.equal(data.readUInt32LE(4*(j*41+i)),v,`patch${id} source/physical lattice`);h.push(v);patchLatticeWords++
  }
  if(r.flat)assert(h.every(v=>v===h[0]));heightMaps.set(id,h)
  for(let i=0;i<pos.length;i+=3){const x=pos[i],z=pos[i+2],y=sample(cx+x,cz+z);assert.equal(y,a.elevation(cx+x,cz+z));values.push(x,y,z)}
  const vb=floatBytes(values),pad=31,centralX=a.wrap(cx),centralZ=a.wrap(cz),courtX=centralX-a.district,courtZ=centralZ-a.district,temple=centralX+a.district
  const districtFinish=(Math.abs(centralX)<73+pad&&Math.abs(centralZ)<73+pad)||(Math.abs(courtX)<218+pad&&Math.abs(courtZ)<249+pad)||(Math.abs(temple)<19.43+pad&&Math.abs(centralZ)<247+pad)
  const row={id,owner,cx,cz,topology,curved:r.curved,vertexCount:g.attributes.position.count,indexCount:g.index.count,low:r.low,high:r.high,districtFinish,vertexSHA256:sha(vb),latticeSHA256:sha(words(h))}
  if(oldIDs.includes(owner)){
   const old=oldM.patches.find(x=>x.id===id);assert(old);assert.deepEqual([old.owner,old.centerX,old.centerZ,old.topology,old.vertexCount,old.low,old.high,old.districtFinish],[owner,cx,cz,topology,row.vertexCount,row.low,row.high,districtFinish]);assert(!r.curved)
   assert.deepEqual(vb,oldV.subarray(old.offsetBytes,old.offsetBytes+12*old.vertexCount));oldMatches++
  }
  patches.push(row);packed.push(vb)
 }
 assert.equal(patches.length,24);assert.equal(oldMatches,16);assert.equal(patchLatticeWords,24*21*21);assert.equal(physicalWords,6*41*41)
 const loc=new Map(patches.map(p=>[`${p.cx},${p.cz}`,p]));let seams=0,seamWords=0,westJoinSeams=0
 for(const row of patches){for(const [dx,dz] of [[60,0],[0,60]]){const next=loc.get(`${row.cx+dx},${row.cz+dz}`);if(!next)continue;seams++;if(west.includes(row.owner)!==west.includes(next.owner))westJoinSeams++
  const h=heightMaps.get(row.id),k=heightMaps.get(next.id);for(let n=0;n<21;n++){assert.equal(dx?h[n*21+20]:h[420+n],dx?k[n*21]:k[n],`original shared edge ${row.id}→${next.id}`);seamWords++}
 }}
 assert.equal(seams,38);assert.equal(seamWords,38*21);assert.equal(westJoinSeams,4)
 // Actual original terrain visibility function and real Three Frustum. The
 // camera positions here are deterministic static probes, NOT a claim of
 // six-tile original live Chase camera or physical device pixels.
 const probes=[];const patchID=(x,z)=>((a.wrap(z)+1050)/60)*36+(a.wrap(x)+1050)/60
 function observeVisibility(label,x,z,dx,dz){
  const y=a.elevation(x,z),eye=new T.Vector3(x-dx*6.14,y+2.32,z-dz*6.14),camera=new T.PerspectiveCamera(53,852/393,.23,915)
  camera.position.copy(eye);camera.lookAt(x+dx*18,y+1,z+dz*18);camera.updateMatrixWorld(true)
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  terrainDraw({x,z},frustum,eye)
  const rows=[];for(let bin=0;bin<8;bin++){const g=terrainScene.children[bin].geometry,offset=g.attributes.tileOrigin.array
   for(let j=0;j<g.instanceCount;j++){const wx=offset[2*j],wz=offset[2*j+1],id=patchID(wx,wz),owner=b.chunkIndex(wx,wz);assert(Number.isInteger(id));assert.equal(wx,Math.fround(x+a.wrap(a.wrap(wx)-x)));assert.equal(wz,Math.fround(z+a.wrap(a.wrap(wz)-z)));rows.push({id,owner,bin})}
  }
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  const within=rows.filter(r=>ids.includes(r.owner)),old=within.filter(r=>oldIDs.includes(r.owner)),added=within.filter(r=>west.includes(r.owner)),outside=rows.filter(r=>!ids.includes(r.owner))
  for(const r of within)assert(patches.some(p=>p.id===r.id&&p.owner===r.owner))
  return {label,x,z,heading:[dx,dz],allCount:rows.length,oldCount:old.length,westCount:added.length,outsideCount:outside.length,levelCounts:group(rows.map(r=>String(r.bin))),sixRows:within.map(({id,bin})=>[id,bin]),outsideOwners:[...new Set(outside.map(r=>r.owner))].sort((a,b)=>a-b),sourceOrderSHA256:sha(JSON.stringify(rows))}
 }
 for(const t of physical.tiles){const x=t.x+60,z=t.z+60;for(const [name,dx,dz] of [['E',1,0],['W',-1,0],['N',0,-1],['S',0,1]])probes.push(observeVisibility(`${t.id}-${name}`,x,z,dx,dz))}
 for(const z of [60,180])for(const x of [-120.01,-119.99])for(const [name,dx] of [['E',1],['W',-1]])probes.push(observeVisibility(`west-seam-${x}-${z}-${name}`,x,z,dx,0))
 const torus=observeVisibility('torus-baseline',-179,61,-1,0);probes.push(torus)
 for(const k of [-1,1]){const r=observeVisibility(`torus-copy-${k}`,-179+k*a.size,61-k*a.size,-1,0);assert.deepEqual(r.sixRows,torus.sixRows);assert.equal(r.sourceOrderSHA256,torus.sourceOrderSHA256);probes.push(r)}
 assert(probes.some(r=>r.westCount>0));assert(probes.some(r=>r.outsideCount>0))
 // Actual source-owned static tile writer and authored geometry, not
 // physical collider boxes. All source vertex/tint/index bytes are witnessed
 // with original writer lane welding; deferred glow/brush calls retained by
 // digest only. No Canvas atlas / actual draw/pixel qualification here.
 const facade=blocksView.facadeMaterial({pcEffects:{value:0}},false,false);assert.equal(facade.side,T.DoubleSide);assert.deepEqual(facade.defines,{})
 const facadeShader={vertexSHA256:sha(Buffer.from(facade.vertexShader)),fragmentSHA256:sha(Buffer.from(facade.fragmentShader)),doubleSided:true,defines:'none'}
 const attr=(g,n)=>{const a=g.getAttribute(n);assert(a);return {count:a.count,itemSize:a.itemSize,type:a.array.constructor.name,normalized:a.normalized,bytes:bytes(a.array).length,sha256:sha(bytes(a.array))}}
 const geoReceipt=g=>({position:attr(g,'position'),tint:attr(g,'tint'),indexCount:g.index.count,indexType:g.index.array.constructor.name,indexSHA256:sha(bytes(g.index.array))})
 const corner=(g,id)=>({p:Array.from(g.attributes.position.array.subarray(id*3,id*3+3)).map(word),t:Array.from(g.attributes.tint.array.subarray(id*4,id*4+4)),uv:[id%4===1||id%4===2?1:0,id%4>=2?1:0]})
 const tiles=[],towers=[];let towerWords=0
 const writer=new blocksView.TileWriter();writer.templeFinish=false
 for(const tile of physical.tiles){
  const c=b.chunks[tile.id],spans=new Map(),glow=[],brush=[]
  function observe(phase,b,offset){assert(b.kind==='tower');let row=spans.get(b.serial);if(phase==='begin'){assert(!row);row={serial:b.serial,start:offset};spans.set(b.serial,row)}else if(phase==='obstacleEnd'){assert(row&&offset>row.start);row.bodyEnd=offset}else{assert(row&&row.bodyEnd<=offset);row.end=offset}}
  blocksView.__sourceTile(c,writer,{glow:(...args)=>glow.push(args)},(...args)=>brush.push(args),observe)
  const g=writer.finish();assert.deepEqual(Object.keys(g.attributes).sort(),['position','tint']);assert(g.attributes.position.array instanceof Float32Array&&g.attributes.tint.array instanceof Uint8Array&&!g.attributes.tint.normalized)
  const expected=tile.staticOwned.filter(id=>physicalStatic.get(id).kind==='tower');assert.deepEqual([...spans.keys()],expected)
  for(const r of spans.values()){
   const o=b.obstacles[r.serial],indices=Array.from(g.index.array.subarray(r.start,r.end));assert(indices.length>36&&indices.length%3===0)
   const direct=new blocksView.TileWriter();direct.templeFinish=false;const dg=[],db=[];direct.glow=(...args)=>dg.push(args);direct.brush=(...args)=>db.push(args)
   blocksView.__sourceObstacle(direct,o);assert.equal(direct.elements,r.bodyEnd-r.start);shops.storefront(direct,o);const mesh=direct.finish();assert.equal(mesh.index.count,indices.length)
   const modeSet=new Set(),body=[]
   for(let i=0;i<indices.length;i++){
    const left=corner(g,indices[i]),right=corner(mesh,mesh.index.array[i]);assert.deepEqual(left.p,right.p,`tower${r.serial} exact source position`);assert.deepEqual(left.t,right.t);if(left.t[3]>4)assert.deepEqual(left.uv,right.uv,`tower${r.serial} source gl_VertexID lane`);modeSet.add(left.t[3]);if(i<36)body.push(Array.from(g.attributes.position.array.subarray(indices[i]*3,indices[i]*3+3)));towerWords+=left.p.length+left.t.length+(left.t[3]>4?2:0)
   }
   const bounds={min:[0,1,2].map(k=>Math.min(...body.map(v=>v[k]))),max:[0,1,2].map(k=>Math.max(...body.map(v=>v[k])))};assert.deepEqual(bounds,{min:[o.x-o.w*.5,o.y,o.z-o.d*.5].map(Math.fround),max:[o.x+o.w*.5,o.top,o.z+o.d*.5].map(Math.fround)})
   towers.push({...r,owner:tile.id,indices:indices.length,sourceSpanSHA256:sha(words(indices)),directGeometry:geoReceipt(mesh),materialModes:[...modeSet].sort((a,b)=>a-b),bodyBounds:bounds,glowCalls:dg.length,brushCalls:db.length,glowSHA256:sha(JSON.stringify(dg)),brushSHA256:sha(JSON.stringify(db))});mesh.dispose()
  }
  // Source static tile mesh includes real authored non-tower surfaces;
  // physical sceneProp/portal is not assumed to be a generated mesh.
  tiles.push({id:tile.id,staticOwned:tile.staticOwned,staticNearby:tile.staticNearby,staticKinds:group(tile.staticOwned.map(id=>physicalStatic.get(id).kind)),streetOwned:tile.streetOwned,streetKinds:group(tile.streetOwned.map(id=>physicalStreet.get(id).kind)),visualGeometry:geoReceipt(g),glowCalls:glow.length,brushCalls:brush.length,glowSHA256:sha(JSON.stringify(glow)),brushSHA256:sha(JSON.stringify(brush))});g.dispose()
 }
 assert.equal(towers.length,15);facade.dispose()
 // Actual authored street recipes and ShaderMaterial as constructed by the
 // original makeStreetProps generator. Observe before interactive state or
 // any actual renderer; dynamic shards/instances are not activated.
 const propScene=new T.Scene(),propUniforms={},gen=streetView.makeStreetProps(propScene,propUniforms,()=>{throw new Error('unexpected street dynamic/brush phase')})
 while(propScene.children.length<street.streetKinds.length+1){assert(!gen.next().done)}gen.return()
 const propNames=[...street.streetKinds,'farLamp'];assert.equal(propScene.children.length,propNames.length)
 const usedKinds=[...new Set(physical.tiles.flatMap(t=>t.streetOwned.map(id=>physicalStreet.get(id).kind)).filter(k=>street.streetKinds.includes(k)))].sort()
 const propMaterial=propScene.children[0].material;assert.equal(propMaterial.side,T.DoubleSide)
 const streetShader={vertexSHA256:sha(Buffer.from(propMaterial.vertexShader)),fragmentSHA256:sha(Buffer.from(propMaterial.fragmentShader)),doubleSided:true}
 const streetModels=propScene.children.map((mesh,i)=>{const g=mesh.geometry,name=propNames[i];assert(mesh.material===propMaterial);return {name,usedInScope:usedKinds.includes(name)||name==='farLamp'&&usedKinds.includes('lamp'),...geoReceipt(g),hinge:attr(g,'hinge'),dynamicEventLayout:{itemSize:g.attributes.event.itemSize,count:g.attributes.event.count},instanceCapacity:mesh.instanceMatrix.count}}).filter(x=>x.usedInScope)
 const palms=street.forest.palm.filter(o=>ids.includes(b.chunkIndex(o.x,o.z))).map(o=>{const {id,x,y,z,angle,scale}=o,owner=b.chunkIndex(x,z);assert(street.districts[owner].includes(street.sites[id]));return {id,owner,x,y,z,angle,scale}}).sort((a,b)=>a.id-b.id)
 assert.deepEqual(palms,oldPalm.palms);assert.equal(street.forest.pine.filter(o=>ids.includes(b.chunkIndex(o.x,o.z))).length,0)
 const westStreet=physical.tiles.filter(t=>west.includes(t.id)).flatMap(t=>t.streetOwned);assert.equal(westStreet.length,77);assert(towers.filter(t=>west.includes(t.owner)).length===7)
 const payload={schema:1,kind:'city-six-static-source-preflight-not-render-admission',base,baseTree,sourceRevision:pin,sourceTree:tree,node:process.version,v8:process.versions.v8,three:T.REVISION,physical:{tileIDs:ids,physicalArchiveSHA256:sha(physicalBytes),staticReferenced:physicalStatic.size,streetReferenced:physicalStreet.size,physicalHeightWords:physicalWords},legacy:{tileIDs:oldIDs,packageBytes:fixed.payloadBytes,terrainPatches:oldMatches,palmIDs:oldPalm.palms.map(o=>o.id),legacyVertexSHA256:sha(oldV),legacyIndexSHA256:sha(oldI)},sourceFiles:source,
   terrain:{patches,templates:shapeRows,nearVertexBytes:Buffer.concat(packed).length,nearVertexSHA256:sha(Buffer.concat(packed)),legacyIndexTemplatesExact:true,patchLatticeWords,seams,seamWords,westJoinSeams,shader:groundShader,textures,visibility:{profile:'actual original Eco/Auto visibility (controlled Three frustum probes, not original live camera)',reach:vis.city,horizon:vis.skyline,viewport:[852,393],probes}},
   tiles,towers,towerSourceCornerComparisons:towerWords,facadeShader,streetShader,streetModels,palms,west:{tileIDs:west,ownedTowers:towers.filter(t=>west.includes(t.owner)).map(t=>t.serial),streetOwned:westStreet.length,streetKinds:group(westStreet.map(id=>physicalStreet.get(id).kind)),palms:palms.filter(p=>west.includes(p.owner)).length,pools:physical.tiles.filter(t=>west.includes(t.id)&&t.pool!=null).length},
   admission:{qualified:false,missing:['six-tile native terrain manifest/loader and bounded visual cache extension; existing 16-patch/four-tile decoder must reject six','actual source visibility includes non-admitted surrounding tiles and original simplified/dissolve bins; no six-tile full-source visual equivalence','full authored static tile geometry/facade and all actual tower resources (separate two-tower source receipt is not composed)','street model/material/native instance and dynamic event owner; physical street collider records are not visual geometry','scene props, portals, pools, distant skyline, glow billboards and actual late cityInk brush application; base global textures alone insufficient','six-tile live material/camera qualification and matching actual Metal draw/readback/device; existing four-tile material/pose/Chase gates remain unchanged']}}
 const receipt=Buffer.from(JSON.stringify(payload)+'\n')
 if(mode==='--check')assert.deepEqual(receipt,await readFile(join(here,'ExpectedStaticSource.json')),'original source receipt changed')
 // Always exclusive create an independent output; never overwrite existing
 // fixture, renderer resource, source asset or package as a side effect.
 await writeFile(resolve(out),receipt,{flag:'wx'})
 // Produce genuine six-source near visual bytes only for the existing native
 // four-owner decoder's negative admission witness, never a package asset.
 // A complete, independently hash-checked candidate still cannot be admitted.
 if(negativePack){
  const destination=resolve(negativePack);assert(destination!==advanced&&destination!==oldTerrain)
  await mkdir(destination)
  const vertices=Buffer.concat(packed),indices=Buffer.concat(shapes.slice(0,2).map(o=>ushortBytes(Array.from(o.g.index.array))))
  let offsetBytes=0
  const meshPatches=patches.map(x=>{const row={id:x.id,key:'city.terrain.v4.patch.'+x.id,owner:x.owner,centerX:x.cx,centerZ:x.cz,topology:x.topology,offsetBytes,vertexCount:x.vertexCount,low:x.low,high:x.high,districtFinish:x.districtFinish};offsetBytes+=x.vertexCount*12;return row})
  assert.equal(offsetBytes,vertices.length);assert.equal(vertices.length,106032)
  const manifest={...oldM,vertexBytes:vertices.length,indexBytes:indices.length,vertexSHA256:sha(vertices),indexSHA256:sha(indices),patches:meshPatches}
  for(const [name,data] of Object.entries({'TerrainManifest.json':JSON.stringify(manifest)+'\n','TerrainVertices.bin':vertices,'TerrainIndices.bin':indices,'TerrainVertex.glsl':inner.vertexShader,'TerrainFragment.glsl':inner.fragmentShader}))await writeFile(join(destination,name),data,{flag:'wx'})
 }

 console.log('CITY_ADVANCED_STATIC_SOURCE_PASS',JSON.stringify({sha256:sha(receipt),patches:patches.length,flat:patches.filter(x=>x.topology==='flat').length,full:patches.filter(x=>x.topology==='full').length,curved:patches.filter(x=>x.curved).length,nearVertexBytes:payload.terrain.nearVertexBytes,oldMatches,physicalWords,patchLatticeWords,seams,seamWords,westJoinSeams,towers:towers.length,westTowers:payload.west.ownedTowers.length,westStreet:payload.west.streetOwned,palms:palms.length,streetModels:streetModels.length,visibilityProbes:probes.length,admission:false}))
} finally {await rm(dir,{recursive:true,force:true})}
