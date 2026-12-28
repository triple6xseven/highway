// Actual source renderer geometry + stock material. No generated substitute
// terrain, procedural palette approximation, Blender assets or game run.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const fixtures=fileURLToPath(new URL('../fixtures/',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const sha=data=>createHash('sha256').update(data).digest('hex')
const [mode,oraclePath]=process.argv.slice(2)
assert(['--write','--check'].includes(mode)&&oraclePath)
assert.equal(git('rev-parse',pin+':src'),tree)
const dir=await mkdtemp(join(tmpdir(),'city-terrain-render-source-'))
try {
  const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
  git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json')
  execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
  const moduleRoot=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'))
  await symlink(moduleRoot,join(dir,'node_modules'),'dir')
  const pkg=JSON.parse(await readFile(join(dir,'package.json'),'utf8'))
  assert.equal(JSON.parse(await readFile(join(moduleRoot,'three/package.json'),'utf8')).version,pkg.dependencies.three)
  const load=p=>import(pathToFileURL(join(dir,p)).href)
  const [T,a,b,s,p,asphalt,ink,ocean]=await Promise.all([
    load('node_modules/three/build/three.module.js'),load('src/city/atlas.js'),load('src/city/blocks.js'),
    load('src/city/surface-tiles.js'),load('src/city/paving.js'),load('src/asphalt.js'),load('src/city/ink.js'),load('src/city/ocean.js')])
  const u={},scene=new T.Scene()
  p.makeGround(scene,u,false)
  assert.equal(a.cityVersion,4);assert.equal(T.REVISION,'187');assert.equal(scene.children.length,8)
  const [flat,full]=scene.children
  assert.deepEqual([flat.geometry.attributes.position.count,flat.geometry.index.count,full.geometry.attributes.position.count,full.geometry.index.count],[4,6,441,2400])
  const inner=full.material,outer=scene.children[5].material
  assert.deepEqual(inner.defines,{INSIDE_ROAD:1});assert.deepEqual(outer.defines,{})
  assert.equal(inner.vertexShader,outer.vertexShader);assert.equal(inner.fragmentShader,outer.fragmentShader)
  const shaderVertex=Buffer.from(inner.vertexShader),shaderFragment=Buffer.from(inner.fragmentShader)
  for(const clause of ['p.xz+=tileOrigin','p.y=texture2D(heightField,uv).r','hasDistrictFinish=int','localInk=texture2D(gardens','trailMark=dirtRoute'])assert(inner.vertexShader.includes(clause))
  for(const clause of ['float road=1.-smoothstep(10.47,10.64,a)','vec3 neon=mix','plaza=1.-smoothstep(72.,73.,focus)','texture2D(cityInk','gl_FragColor=sRGBTransferEOTF'])assert(inner.fragmentShader.includes(clause))
  const fields=u.heightField.value.image
  assert.equal(fields.data,a.heights);assert.equal(fields.width,720);assert.equal(fields.height,720)
  assert.equal(u.heightField.value.magFilter,T.NearestFilter);assert.equal(u.heightField.value.minFilter,T.NearestFilter)
  const sample=(x,z)=>{const i=Math.floor((a.wrap(x)+a.half+a.cell*.5)/a.cell)%a.tiles,j=Math.floor((a.wrap(z)+a.half+a.cell*.5)/a.cell)%a.tiles;return fields.data[j*a.tiles+i]}
  const words=f=>{const out=Buffer.alloc(4);out.writeFloatLE(f);return out.readUInt32LE()}
  function floatBytes(values){const d=Buffer.alloc(values.length*4);values.forEach((v,i)=>d.writeFloatLE(v,i*4));return d}
  function ushortBytes(values){const d=Buffer.alloc(values.length*2);values.forEach((v,i)=>d.writeUInt16LE(v,i*2));return d}
  const templates=[],indexParts=[];let io=0
  for(const [id,m] of [['flat',flat],['full',full]]){
    const source=Array.from(m.geometry.index.array),d=ushortBytes(source)
    templates.push({id,offsetBytes:io,indexCount:source.length});indexParts.push(d);io+=d.length
  }
  const areas=s.terrainRegionSteps(false).next().value,scope=[170,171,188,189],patches=[],oracle=[],vertexParts=[];let vo=0
  for(const r of areas){
    const owner=b.chunkIndex(r.x,r.z);if(!scope.includes(owner))continue
    const cx=r.x,cz=r.z,id=((cz+1080-30)/60)*36+(cx+1080-30)/60
    assert.equal(r.curved,false)
    // Full original near-driving-envelope detail, never a reconstructed
    // plane. The original source itself uses a four-vertex flat bin.
    const g=(r.flat?flat:full).geometry,pos=g.attributes.position.array,values=[]
    assert(Number.isInteger(id));assert.equal(pos.length,g.attributes.position.count*3)
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],z=pos[i+2],y=sample(cx+x,cz+z)
      assert.equal(y,a.elevation(cx+x,cz+z),'actual shader field sample at source patch vertex')
      values.push(x,y,z)
    }
    const bytes=floatBytes(values),key='city.terrain.v4.patch.'+id
    // Exact original stock vertex shader's flat primitive finish flag.
    const pad=31,centralX=a.wrap(cx),centralZ=a.wrap(cz),courtX=centralX-a.district,courtZ=centralZ-a.district,temple=centralX+a.district
    const districtFinish=(Math.abs(centralX)<73+pad&&Math.abs(centralZ)<73+pad)||(Math.abs(courtX)<218+pad&&Math.abs(courtZ)<249+pad)||(Math.abs(temple)<19.43+pad&&Math.abs(centralZ)<247+pad)
    const patch={id,key,owner,centerX:cx,centerZ:cz,topology:r.flat?'flat':'full',offsetBytes:vo,vertexCount:g.attributes.position.count,low:r.low,high:r.high,districtFinish}
    patches.push(patch);vertexParts.push(bytes);vo+=bytes.length
    // Separate actual Three position/index/height observation consumed by
    // Swift host test, not a readback of the packed artifact.
    oracle.push({id,originalLocalXZ:Array.from(pos).filter((_,i)=>i%3!==1).map(words),heightWords:values.filter((_,i)=>i%3===1).map(words),indices:Array.from(g.index.array)})
  }
  assert.equal(patches.length,16);assert.equal(patches.filter(p=>p.topology==='flat').length,4)
  const vertices=Buffer.concat(vertexParts),indices=Buffer.concat(indexParts)
  assert.equal(vertices.length,63696);assert.equal(indices.length,4812)
  function finish(gen){let s;do{s=gen.next()}while(!s.done);return s.value}
  const rough=asphalt.asphalt();finish(ink.bakeStreetLight(u));const tide=finish(ocean.tideField())
  function texture(id,t,role){const data=t.image.data,bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);return {id,width:t.image.width,height:t.image.height,byteCount:bytes.length,sha256:sha(bytes),format:data instanceof Float32Array?'r32float-le':'rgba8-linear',wrap:'repeat',mag:t.magFilter===T.NearestFilter?'nearest':'linear',min:t.minFilter===T.NearestFilter?'nearest':t.generateMipmaps?'linear-mipmap-linear':'linear',mipmaps:t.generateMipmaps,role}}
  const textures=[texture('heightField',u.heightField.value,'original displacement; baked into packed vertices'),texture('bendField',u.bendField.value,'lane shift source'),texture('gardens',u.gardens.value,'vertex biome weights'),texture('rough',rough,'authored procedural asphalt/stone/noise'),texture('cityInk',u.cityInk.value,'base obstacle light atlas; additional scene brush stamps not included'),texture('tideMap',tide,'source water caustic field; inactive in dry witness')]
  const sourceFiles=['src/city/surface-tiles.js','src/city/paving.js','src/city/atlas.js','src/city/grid.js','src/city/ink.js','src/city/ocean.js','src/asphalt.js','src/city/air.js','src/city/trails.js','src/city/pockets.js']
  const source=Object.fromEntries(await Promise.all(sourceFiles.map(async n=>[n,sha(await readFile(join(dir,n)))])))
  const manifest={schema:1,cityVersion:4,sourceRevision:pin,sourceTree:tree,threeRevision:T.REVISION,units:'metres',axes:'right-handed +x east +y up +z south',vertexLayout:'float32-le xyz local-xz displaced-y',indexLayout:'uint16-le triangle-list',vertexBytes:vertices.length,indexBytes:indices.length,vertexSHA256:sha(vertices),indexSHA256:sha(indices),templates,patches,material:{id:'city.paving.stock',sourceFiles:source,vertexShaderSHA256:sha(shaderVertex),fragmentShaderSHA256:sha(shaderFragment),insideDefine:'INSIDE_ROAD=1',outerDefine:'none',colorPipeline:'procedural fragment sRGBTransferEOTF, no vertex RGB',textures,unqualified:['late scene brush stamps','desktop/PC shader','water/pools','other City meshes','native Metal material']}}
  const outputs={'TerrainVertices.bin':vertices,'TerrainIndices.bin':indices,'TerrainVertex.glsl':shaderVertex,'TerrainFragment.glsl':shaderFragment,'TerrainManifest.json':Buffer.from(JSON.stringify(manifest,null,2)+'\n')}
  for(const [name,bytes] of Object.entries(outputs)){
    if(mode==='--write')await writeFile(join(fixtures,name),bytes)
    else assert.deepEqual(await readFile(join(fixtures,name)),bytes,`source artifact changed: ${name}`)
  }
  await writeFile(oraclePath,JSON.stringify({pin,tree,patches:oracle,textures,vertexShaderSHA256:sha(shaderVertex),fragmentShaderSHA256:sha(shaderFragment)}))
  console.log('CITY_TERRAIN_ORIGINAL_SOURCE',JSON.stringify({patches:patches.length,flat:4,full:12,vertices:vertices.length/12,indexTemplateBytes:indices.length,material:manifest.material.id,shaderSHA256:manifest.material.fragmentShaderSHA256}))
  // Optional keep a source-only temporary directory for the separate WebGL
  // color witness, which exercises the *actual* source shader and payload.
  if(process.env.HIGHWAY_TERRAIN_WEBGL_SOURCE){
    const out=process.env.HIGHWAY_TERRAIN_WEBGL_SOURCE
    await writeFile(join(dir,'terrain-witness-ready.json'),JSON.stringify(manifest))
    execFileSync('cp',['-R',join(dir,'src'),out]);await writeFile(join(out,'package.json'),JSON.stringify(pkg))
    await symlink(moduleRoot,join(out,'node_modules'),'dir')
  }
}finally{await rm(dir,{recursive:true,force:true})}
