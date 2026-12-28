// Canonical exact original CPU geometry/material export. No WebGL, canvas,
// external asset fetch, game/audio run, geometry simplification or LOD guess.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdir,mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),here=fileURLToPath(new URL('.',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(git('rev-parse',pin+':src'),tree)
const [mode,destination]=process.argv.slice(2);assert(process.argv.length===4&&['--generate','--check'].includes(mode))
assert.equal(process.platform,'linux','canonical source geometry export uses the existing Node Linux reference, not Darwin regeneration')
assert.equal(process.arch,'x64');assert.equal(endianness(),'LE');assert.equal(Number(process.versions.node.split('.')[0]),24)
const out=resolve(destination),work=await mkdtemp(join(tmpdir(),'city-street-mesh-pin-'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
try {
  const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
  const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths,'package.json');execFileSync('tar',['-xf',archive,'-C',work])
  await symlink(await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules')),join(work,'node_modules'),'dir')
  const load=p=>import(pathToFileURL(join(work,p)).href)
  const [T,plan,blocks,street,view,models]=await Promise.all(['node_modules/three/build/three.module.js','src/city/street-plan.js','src/city/blocks.js','src/city/street.js','src/city/street-view.js','src/city/street-models.js'].map(load))
  assert.equal(T.REVISION,'187');assert.equal(JSON.parse(await readFile(join(work,'node_modules/three/package.json'))).version,'0.187.0')
  const sourceNames=['street-view.js','street-plan.js','street-models.js','prop-geometry.js','street.js','street-footprints.js','signals.js','nightlife.js','glow-window.js','paving.js','ocean.js']
  const sourceFiles=Object.fromEntries(await Promise.all(sourceNames.map(async p=>[p,sha(await readFile(join(work,'src/city',p)))])))
  const uniforms={reach:{value:305.76}},scene=new T.Scene(),generator=view.makeStreetProps(scene,uniforms,()=>{})
  let next=generator.next();while(!next.done)next=generator.next();const draw=next.value
  const kinds=[...plan.streetKinds,'farLamp'],meshes=scene.children.filter(m=>m.isInstancedMesh),glow=scene.children.find(m=>m.isPoints)
  assert.equal(kinds.length,19);assert.equal(meshes.length,kinds.length);assert(glow)
  const sourceMaterial=meshes[0].material,glowMaterial=glow.material
  const flags=m=>({type:m.type,side:m.side,transparent:m.transparent,depthWrite:m.depthWrite,depthTest:m.depthTest,blending:m.blending,
    vertexColors:m.vertexColors,toneMapped:m.toneMapped,alphaTest:m.alphaTest,premultipliedAlpha:m.premultipliedAlpha,wireframe:m.wireframe,flatShading:m.flatShading,polygonOffset:m.polygonOffset,fog:m.fog,lights:m.lights,glslVersion:m.glslVersion})
  assert.equal(sourceMaterial.side,T.DoubleSide);assert.equal(sourceMaterial.blending,T.NormalBlending);assert(sourceMaterial.depthWrite&&sourceMaterial.depthTest&&!sourceMaterial.transparent)
  assert(glowMaterial.transparent&&!glowMaterial.depthWrite&&glowMaterial.depthTest);assert.equal(glowMaterial.blending,T.AdditiveBlending)
  assert(sourceMaterial.vertexShader.includes('gl_VertexID%4')&&sourceMaterial.vertexShader.includes('hinge.w<0.')&&sourceMaterial.vertexShader.includes('instanceMatrix[1].w'))
  assert(sourceMaterial.fragmentShader.includes('uniform sampler2D adverts;')&&sourceMaterial.fragmentShader.includes('sRGBTransferEOTF')&&sourceMaterial.fragmentShader.includes('coverageThreshold()'))
  assert(glowMaterial.fragmentShader.includes('gl_PointCoord'))
  const shaders=[];let shaderOffset=0
  for(const [name,value] of [['streetVertex',sourceMaterial.vertexShader],['streetFragment',sourceMaterial.fragmentShader],['glowVertex',glowMaterial.vertexShader],['glowFragment',glowMaterial.fragmentShader]]){
    const bytes=Buffer.from(value,'utf8');shaders.push({name,byteOffset:shaderOffset,byteCount:bytes.length,sha256:sha(bytes),bytes});shaderOffset+=bytes.length
  }
  const materialBytes=Buffer.concat(shaders.map(s=>s.bytes))
  const vertices=[],indices=[],records=[];let firstVertex=0,firstIndex=0
  for(const [i,m] of meshes.entries()){
    const kind=kinds[i],g=m.geometry,position=g.getAttribute('position'),hinge=g.getAttribute('hinge'),tint=g.getAttribute('tint'),index=g.index,event=g.getAttribute('event')
    const p=position.array,h=hinge.array,t=tint.array,ix=index.array,n=position.count,ni=index.count,capacity=kind==='lamp'||kind==='farLamp'||kind==='pot'?130:70
    assert.equal(m.material,sourceMaterial);assert.equal(m.instanceMatrix.count,capacity);assert.equal(m.count,0);assert(!m.frustumCulled)
    assert(event.isInstancedBufferAttribute&&event.count===capacity&&event.itemSize===4)
    assert(p instanceof Float32Array&&h instanceof Float32Array&&t instanceof Uint8Array&&ix instanceof Uint16Array)
    assert.equal(position.itemSize,3);assert.equal(hinge.itemSize,4);assert.equal(tint.itemSize,4);assert.equal(index.itemSize,1)
    assert(!position.normalized&&!hinge.normalized&&!tint.normalized&&!index.normalized)
    assert(n%4===0&&n<=65535&&n===hinge.count&&n===tint.count&&ni===n*1.5&&g.drawRange.start===0&&g.drawRange.count===ni)
    assert(firstVertex%4===0,'global baseVertex must preserve exact GLSL gl_VertexID mod4')
    // Independent original model factory must produce byte-identical
    // geometry before makeStreetProps adds mutable per-instance events.
    const direct=models.streetModel(kind)
    for(const a of ['position','hinge','tint'])assert(raw(direct.getAttribute(a).array).equals(raw(g.getAttribute(a).array)),kind+'/'+a)
    assert(raw(direct.index.array).equals(raw(ix)),kind+'/index')
    direct.dispose()
    const vbytes=Buffer.alloc(n*32),praw=raw(p),hraw=raw(h),traw=raw(t),bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];let mast=0
    const modes=new Set(),parts=new Set()
    for(let v=0;v<n;v++){
      praw.copy(vbytes,v*32,v*12,v*12+12);hraw.copy(vbytes,v*32+12,v*16,v*16+16);traw.copy(vbytes,v*32+28,v*4,v*4+4)
      for(let j=0;j<3;j++){const x=p[v*3+j];assert(Number.isFinite(x));bounds[j]=Math.min(bounds[j],x);bounds[j+3]=Math.max(bounds[j+3],x)}
      for(let j=0;j<4;j++)assert(Number.isFinite(h[v*4+j]));assert(Number.isInteger(h[v*4+3]))
      const part=h[v*4+3];if(part<0)mast++;parts.add(part);modes.add(t[v*4+3])
      // All four corners stay in original order; some authored degenerates
      // are intentional and may never be welded or removed.
      if(v%4===0){const j=v/4*6;assert.deepEqual(Array.from(ix.subarray(j,j+6)),[v,v+1,v+2,v,v+2,v+3])}
    }
    const indicesBytes=Buffer.from(raw(ix));vertices.push(vbytes);indices.push(indicesBytes)
    records.push({assetID:'city.street.'+kind,kind,siteKind:kind==='farLamp'?'lamp':kind,capacity,firstVertex,vertexCount:n,firstIndex,indexCount:ni,
      bounds,hingeParts:parts.size,mastVertices:mast,tintModes:[...modes].sort((a,b)=>a-b),sourceAttributes:{position:sha(praw),hinge:sha(hraw),tint:sha(traw),index:sha(raw(ix))}})
    firstVertex+=n;firstIndex+=ni
  }
  const vertexBytes=Buffer.concat(vertices),indexBytes=Buffer.concat(indices),geometry=Buffer.concat([vertexBytes,indexBytes])
  // Independently observe actual source palette rows and initial point
  // attributes (not a copy of the Swift hash or palette/Glow equations).
  const tiles=[170,171,188,189],owned=plan.sites.filter(o=>tiles.includes(blocks.chunkIndex(o.x,o.z))),props=owned.filter(o=>plan.streetKinds.includes(o.kind))
  assert.equal(owned.length,157);assert.equal(props.length,140)
  const camera=new T.PerspectiveCamera(72,896/414,.08,660.04),frustum=new T.Frustum(),clip=new T.Matrix4(),damage=new street.StreetState(),palette=[],points=[]
  const glowSites=plan.sites.filter(o=>o.kind==='lamp'||o.kind==='kiosk'),glowIndices=new Map(glowSites.map((o,i)=>[o.id,i]))
  const glowPosition=glow.geometry.getAttribute('position'),glowTint=glow.geometry.getAttribute('tint'),glowExtent=glow.geometry.getAttribute('extent')
  assert(glowTint.normalized&&glowTint.array instanceof Uint8Array&&glowTint.itemSize===3&&glowPosition.count===glowSites.length&&glowExtent.count===glowSites.length)
  for(const o of props){const tile=blocks.chunkIndex(o.x,o.z)
    camera.position.set(o.x+2,o.y+5,o.z+12);camera.lookAt(o.x,o.y+o.h*.5,o.z);camera.updateMatrixWorld(true)
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip)
    draw({player:{x:o.x,z:o.z,altitude:o.y},time:0,streets:damage,trafficFlow:{clock:0}},camera,frustum,true,true,false)
    let found=null
    for(const [i,m] of meshes.entries())for(let j=0;j<m.count;j++){
      if(Math.round(m.instanceMatrix.array[j*16+7]/.039)!==o.id)continue
      assert(!found&&kinds[i]===o.kind);found=Buffer.from(raw(m.instanceColor.array.subarray(j*3,j*3+3)))
    }
    assert(found,`missing actual original palette row ${o.id}`);palette.push(Buffer.concat([u32(o.id),u32(tile),found]))
    if(glowIndices.has(o.id)){const i=glowIndices.get(o.id)
      points.push(Buffer.concat([u32(o.id),u32(tile),raw(glowPosition.array.subarray(i*3,i*3+3)),raw(glowTint.array.subarray(i*3,i*3+3)),raw(glowExtent.array.subarray(i,i+1))]))
    }
  }
  assert.equal(points.length,40)
  const declaredTextures=[...sourceMaterial.fragmentShader.matchAll(/uniform sampler2D\s+([^;]+);/g)].flatMap(x=>x[1].split(',').map(s=>s.trim())).sort()
  assert(declaredTextures.includes('adverts'));assert.deepEqual([...new Set(declaredTextures)],declaredTextures)
  const manifest={schema:1,sourceRevision:pin,sourceTree:tree,threeRevision:187,sourceFiles,visualScope:{tileIDs:tiles,ownedStreetIDs:157,visualPropIDs:140,palmIDs:12,invisiblePostIDs:5,
      paletteSHA256:sha(Buffer.concat(palette)),glowPointIDs:40,glowPointSHA256:sha(Buffer.concat(points))},
    geometry:{vertexStride:32,indexStride:2,vertexCount:firstVertex,indexCount:firstIndex,vertexByteCount:vertexBytes.length,indexByteOffset:vertexBytes.length,indexByteCount:indexBytes.length,byteCount:geometry.length,sha256:sha(geometry)},
    material:{byteCount:materialBytes.length,sha256:sha(materialBytes),shaders:shaders.map(({bytes,...s})=>s),streetFlags:flags(sourceMaterial),glowFlags:flags(glowMaterial),
      geometryTintNormalized:false,glowTintNormalized:true,sourceDeclaredTextures:declaredTextures,advertSource:'nightlife.js:lightbox (DOM CanvasTexture; no bitmap in this pack)',
      vertexLayout:['position.float32x3@0','hinge.float32x4@12','tint.rawUInt8x4@28'],indexLayout:'local.uint16le; baseVertex multiple of4',
      materialBinding:'original GLSL source identity only; no native shader/texture/pipeline qualification'},models:records}
  const manifestBytes=Buffer.from(JSON.stringify(manifest,null,2)+'\n')
  if(mode==='--check')assert(manifestBytes.equals(await readFile(join(here,'street-mesh-catalog.v1.json'))),'canonical original descriptor differs')
  await mkdir(out,{recursive:true});await Promise.all([writeFile(join(out,'street-mesh-catalog.v1.json'),manifestBytes),writeFile(join(out,'StreetMeshes.native.bin'),geometry),writeFile(join(out,'StreetMaterial.source.bin'),materialBytes)])
  console.log('CITY_STREET_MESH_SOURCE',JSON.stringify({manifestBytes:manifestBytes.length,manifestSHA256:sha(manifestBytes),geometry:manifest.geometry,materialBytes:materialBytes.length,materialSHA256:manifest.material.sha256,visualScope:manifest.visualScope,
    models:records.map(r=>[r.kind,r.vertexCount,r.indexCount,r.mastVertices,r.tintModes])}))
}finally{await rm(work,{recursive:true,force:true})}
