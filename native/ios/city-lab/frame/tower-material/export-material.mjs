// Run exact pinned user-owned texture producers and shader; no game entry,
// no remote art/music, and no new texture pixels authored here.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../',import.meta.url)),pack=join(here,'../tower-pack')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const sha=data=>createHash('sha256').update(data).digest('hex')
const [mode,dest]=process.argv.slice(2);assert(['--record-profile','--check'].includes(mode)&&dest&&process.argv.length===4)
assert.equal(git('rev-parse',pin+':src'),tree)
const dir=await mkdtemp(join(tmpdir(),'stock-tower-material-'))
try {
  const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
  git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
  const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(dir,'node_modules'),'dir')
  const load=p=>import(pathToFileURL(join(dir,p)).href)
  const [T,blocks,ads,shops,asphalt]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/blocks-view.js'),load('src/city/nightlife.js'),load('src/city/shopfronts.js'),load('src/asphalt.js')])
  assert.equal(T.REVISION,'187');assert.equal(JSON.parse(await readFile(join(modules,'three/package.json'),'utf8')).version,'0.187.0')
  const manifest=JSON.parse(await readFile(join(pack,'TowerManifest.json'),'utf8'))
  const mat=blocks.facadeMaterial({},false,false)
  assert.deepEqual(mat.defines,{});assert.equal(mat.side,T.DoubleSide)
  const vertex=Buffer.from(mat.vertexShader),fragment=Buffer.from(mat.fragmentShader)
  assert.equal(sha(vertex),manifest.material.vertexShaderSHA256);assert.equal(sha(fragment),manifest.material.fragmentShaderSHA256)
  assert.deepEqual(vertex,await readFile(join(pack,'TowerFacadeVertex.glsl')));assert.deepEqual(fragment,await readFile(join(pack,'TowerFacadeFragment.glsl')))
  // The host raster profile is explicit. No claim its text, font fallback,
  // compositing or antialiasing equals a browser/iPhone's Canvas2D pixels.
  const canvasDir=await realpath(process.env.HIGHWAY_HOST_CANVAS??join(modules,'@napi-rs/canvas'))
  const canvasMeta=JSON.parse(await readFile(join(canvasDir,'package.json'),'utf8'))
  assert.equal(canvasMeta.name,'@napi-rs/canvas');assert.equal(canvasMeta.version,'0.1.100')
  const {createCanvas,GlobalFonts}=await import(pathToFileURL(join(canvasDir,'index.js')).href)
  const trace=[],operations=[]
  function recordArg(a){return typeof a==='object'&&a!==null?{handle:a.__receiptHandle}:a}
  // Proxy records actual original drawing API calls; the real host Canvas2D
  // performs each operation. Not a made-up flat texture fallback.
  let handle=0
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas');const c=createCanvas(1,1);operations.push(['createElement',tag]);const native=c.getContext('2d')
    const ctx=new Proxy(native,{
      get(target,key){const v=target[key];if(typeof v!=='function')return v;return(...args)=>{
        operations.push(['call',key,...args.map(recordArg)]);const result=v.apply(target,args)
        if(!/^create(?:Linear|Radial)Gradient$/.test(key))return result
        const id=++handle;return {__receiptHandle:id,__rawGradient:result,addColorStop(...a){operations.push(['gradient',id,'addColorStop',...a]);result.addColorStop(...a)}}
      }},set(target,key,value){operations.push(['set',key,recordArg(value)]);target[key]=value?.__receiptHandle ? value.__rawGradient : value;return true}
    })
    return new Proxy(c,{get(target,key){if(key==='getContext')return type=>{assert.equal(type,'2d');operations.push(['getContext',type]);return ctx};if(key==='__rawCanvas')return target;const v=target[key];return typeof v==='function'?v.bind(target):v},set(target,key,value){operations.push(['canvas',key,value]);target[key]=value;return true}})
  }}
  const textures={rough:asphalt.asphalt()}
  for(const [id,bake] of [['adverts',ads.lightbox],['stores',shops.shopSheet]]){
    operations.length=0;handle=0;textures[id]=bake();trace.push([id,JSON.parse(JSON.stringify(operations))]);assert(operations.some(a=>a[0]==='call'&&a[1]==='fillText'))
  }
  delete globalThis.document
  const terrain=JSON.parse(await readFile(join(here,'../terrain/fixtures/TerrainManifest.json'),'utf8'))
  const roughPin=terrain.material.textures.find(x=>x.id==='rough')
  assert.equal(roughPin.sha256,'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3')
  const info=[];await mkdir(dest,{recursive:true})
  for(const [id,tex] of Object.entries(textures)){
    const {width:w,height:h}=tex.image;const canvas=id!=='rough'
    assert.deepEqual([w,h],id==='stores'?[1024,1024]:id==='adverts'?[512,1024]:[512,512]);assert.equal(tex.flipY,canvas)
    assert.equal(tex.colorSpace,T.NoColorSpace);assert.equal(tex.format,T.RGBAFormat);assert.equal(tex.type,T.UnsignedByteType);assert.equal(tex.generateMipmaps,true)
    assert.equal(tex.magFilter,T.LinearFilter);assert.equal(tex.minFilter,T.LinearMipmapLinearFilter);assert.equal(tex.wrapS,canvas?T.ClampToEdgeWrapping:T.RepeatWrapping);assert.equal(tex.wrapT,tex.wrapS);assert.equal(tex.anisotropy,canvas?2:1)
    const raw=canvas?Buffer.from(tex.image.__rawCanvas.getContext('2d').getImageData(0,0,w,h).data):Buffer.from(tex.image.data)
    assert.equal(raw.length,w*h*4)
    const gpu=Buffer.alloc(raw.length)
    for(let y=0;y<h;y++)raw.copy(gpu,(canvas?h-1-y:y)*w*4,y*w*4,(y+1)*w*4)
    if(canvas){for(let i=3;i<raw.length;i+=4)assert.equal(raw[i],255,'source canvas is opaque')}
    else{assert.equal(sha(raw),roughPin.sha256);assert.deepEqual(gpu,raw)}
    await writeFile(join(dest,id+'.rgba'),gpu)
    const commands=trace.find(t=>t[0]===id)?.[1]
    info.push({id,width:w,height:h,byteCount:gpu.length,canonicalSHA256:sha(gpu),rawSourceSHA256:sha(raw),sourceFlipY:tex.flipY,encoding:'rgba8-unorm-no-srgb-decode',wrap:canvas?'clamp-to-edge':'repeat',mag:'linear',min:'linear-mipmap-linear',mipmaps:true,anisotropy:tex.anisotropy,commandCount:commands?.length??0,commandSHA256:commands?sha(Buffer.from(JSON.stringify(commands))):null})
    if(commands)await writeFile(join(dest,id+'-source-commands.json'),JSON.stringify(commands))
  }
  const chunk=T.ShaderChunk.colorspace_pars_fragment
  assert(chunk.includes('vec3( 0.0521327014 )')&&chunk.includes('value.rgb * 0.9478672986')&&chunk.includes('value.rgb * 0.0773993808'))
  await writeFile(join(dest,'colorspace.glsl'),chunk)
  // Actual Three r187 ShaderMaterial highp prefix and compatibility macros.
  const webglProgram=await readFile(join(modules,'three/src/renderers/webgl/WebGLProgram.js'),'utf8')
  const precision=webglProgram.match(/let precisionstring = `([^`]+)`;/)[1].replaceAll('${parameters.precision}','highp')+'\n#define HIGH_PRECISION\n'
  assert(webglProgram.includes("precisionstring += '\\n#define HIGH_PRECISION';")&&precision.includes('precision highp sampler2D;'))
  const compat=webglProgram.slice(webglProgram.indexOf('prefixFragment = [',webglProgram.indexOf('// GLSL 3.0 conversion'))).split("].join( '\\n' )")[0]
  const compatibility=[...compat.matchAll(/'([^']*)'/g)].map(m=>m[1]).filter(x=>x.startsWith('#define')||x.startsWith('layout(')).join('\n')+'\n'
  assert(compatibility.includes('#define gl_FragColor pc_fragColor')&&compatibility.includes('layout(location = 0) out highp vec4 pc_fragColor;')&&compatibility.includes('#define varying in')&&compatibility.includes('#define texture2D texture'))
  assert(webglProgram.includes("'uniform vec3 cameraPosition;"))
  const glPrefix=compatibility+precision+'uniform vec3 cameraPosition;\n'
  await writeFile(join(dest,'three-fragment-prefix.glsl'),glPrefix)
  const profile={canvasPackage:canvasMeta.name,canvasVersion:canvasMeta.version,platform:process.platform,arch:process.arch,node:process.version,fontsFamilyListSHA256:sha(Buffer.from(GlobalFonts.families)),qualification:'named-host-skia-canvas-source-raster-only; not browser pixels'}
  const files={};for(const p of ['src/asphalt.js','src/city/nightlife.js','src/city/shopfronts.js','src/city/blocks-view.js'])files[p]=git('rev-parse',pin+':'+p)
  const receipt={schema:1,sourceRevision:pin,sourceTree:tree,threeRevision:T.REVISION,vertexShaderSHA256:sha(vertex),fragmentShaderSHA256:sha(fragment),sourceFiles:files,colorChunkSHA256:sha(Buffer.from(chunk)),threeWebGLProgramSHA256:sha(Buffer.from(webglProgram)),threePrefixSHA256:sha(Buffer.from(glPrefix)),profile,textures:info,canonicalRows:'source GL upload order; Canvas flipped exactly once; DataTexture not flipped',kinds:[0,1,2,4,15,19,22],unqualified:['browser canvas/font pixels','implicit mipmap/anisotropic filtering','derivative/raster/dissolve in native Metal','wet/mist/water/weather','PC facade relief/lighting','render-stage authority']}
  const bytes=JSON.stringify(receipt,null,2)+'\n';await writeFile(join(dest,'material-receipt.json'),bytes)
  if(mode==='--check')assert.equal(bytes,await readFile(join(here,'TowerMaterialReceipt.json'),'utf8'),'named exact raster/source receipt changed')
  console.log('CITY_TOWER_MATERIAL_SOURCE',JSON.stringify({profile,textures:info.map(x=>[x.id,x.byteCount,x.canonicalSHA256,x.commandCount]),source:pin}))
} finally {delete globalThis.document;await rm(dir,{recursive:true,force:true})}
