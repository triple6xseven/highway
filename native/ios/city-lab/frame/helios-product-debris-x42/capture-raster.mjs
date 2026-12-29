// Actual original source Three MeshBasicMaterial + IcosahedronGeometry,
// with the exact source-observed Float32 transforms and instance colors.
import assert from 'node:assert/strict'
import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,mkdir,readFile,writeFile,symlink,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const [oraclePath,threePath,out]=process.argv.slice(2)
assert.equal(process.argv.length,5,'EXACT_DEBRIS_ORACLE THREE_DIR OUTPUT_DIR')
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=await readFile(oraclePath)
assert.equal(sha(bytes),'a21eeb6021133744383a21280198fd72e1bad912f61233ef6abfe8a7f1a26bea')
const source=JSON.parse(bytes),pin=source.pin,tree=source.tree
const git=(...args)=>exec('git',['-C',root,...args],{maxBuffer:48*1024*1024})
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
const three=await realpath(resolve(threePath))
assert.equal(JSON.parse(await readFile(join(three,'package.json'))).version,'0.187.0')
const cases=[]
for(const [tick,eco,quiet] of [[285,false,false],[286,false,false],[350,false,false],[285,true,false],[350,true,false],[285,false,true],[435,false,false],[436,false,false]]){
 const row=source.live[tick];assert.equal(row.tick,tick)
 const v=row.views.find(v=>v.query.eco===eco&&v.query.quiet===quiet)
 assert(v)
 cases.push({tick,eco,quiet,ids:v.ids,words:v.words,colors:v.colors,eye:v.eye,projection:v.projection,view:v.view})
}
const work=await mkdtemp(join(tmpdir(),'x42-debris-raster-'))
let browser,server
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').toString().trim().split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths);exec('tar',['-xf',join(work,'src.tar'),'-C',work])
 await writeFile(join(work,'package.json'),'{"type":"module"}')
 await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir')
 await writeFile(join(work,'index.html'),'<!doctype html><html></html>')
 server=await createServer({root:work,cacheDir:join(work,'cache'),logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[work,three]}}})
 await server.listen();const [url]=server.resolvedUrls.local
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
 await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.continue());await page.goto(url)
 const result=await page.evaluate(async cases=>{
  const [T,{makeCityTraffic}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/city/traffic-view.js')])
  const width=512,height=512,renderer=new T.WebGLRenderer({antialias:false}),scene=new T.Scene(),camera=new T.OrthographicCamera()
  camera.matrixAutoUpdate=camera.matrixWorldAutoUpdate=false;renderer.setSize(width,height,false)
  renderer.setClearColor(0,1);renderer.outputColorSpace=T.SRGBColorSpace
  scene.fog=new T.Fog(0x26193f,1600,2000)
  makeCityTraffic(scene,{reach:{value:300}})
  const [sedan,truck,chips]=scene.children;sedan.visible=truck.visible=false
  const gl=renderer.getContext(),samples=[]
  function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
  // Source constructor creates instanceColor lazily with first actual set.
  // Preserve its genuine GPU layout; the active prefix is replaced only
  // with the observed original source color words thereafter.
  chips.setColorAt(0,new T.Color(0xffffff))
  for(const c of cases){
   const target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,depthBuffer:true,stencilBuffer:false,samples:0})
   target.texture.colorSpace=T.SRGBColorSpace
   camera.matrixWorldInverse.fromArray(c.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.position.fromArray(c.eye)
   camera.projectionMatrix.fromArray(c.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   new Uint32Array(chips.instanceMatrix.array.buffer, chips.instanceMatrix.array.byteOffset,chips.instanceMatrix.array.length).set(c.words)
   new Uint32Array(chips.instanceColor.array.buffer, chips.instanceColor.array.byteOffset,chips.instanceColor.array.length).set(c.colors)
   chips.instanceMatrix.needsUpdate=chips.instanceColor.needsUpdate=true
   chips.count=c.ids.length;chips.visible=chips.count>0
   function render(){
    renderer.setRenderTarget(target);renderer.clear(true,true,true);renderer.render(scene,camera)
    if(gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING)!==gl.SRGB)throw Error('not original sRGB attachment')
    const pix=new Uint8Array(width*height*4);renderer.readRenderTargetPixels(target,0,0,width,height,pix);return pix
   }
   const pix=render(),again=render()
   let covered=0
   for(let i=0;i<pix.length;i+=4){if(pix[i]||pix[i+1]||pix[i+2])covered++;if(pix[i+3]!==255)throw Error('alpha')}
   if(!pix.every((x,i)=>x===again[i]))throw Error('original A/A changed')
   if(c.ids.length===0&&covered!==0)throw Error('quiet/expired original emitted raster')
   samples.push({covered,b64:base64(pix)})
   renderer.setRenderTarget(null);target.dispose()
  }
  const contextErr=gl.getError(),description=gl.getParameter(gl.VERSION)
  renderer.dispose()
  return {samples,contextErr,description}
 },cases)
 assert.deepEqual(errors,[]);assert.equal(result.contextErr,0)
 const buffers=[],manifest={schema:1,sourceRevision:pin,sourceTree:tree,oracleSHA256:sha(bytes),width:512,height:512,orientation:'RGBA8_sRGB_lowerLeft',cases:[]}
 for(const [i,s] of result.samples.entries()){
  const raw=Buffer.from(s.b64,'base64'),c=cases[i];assert.equal(raw.length,512*512*4)
  manifest.cases.push({tick:c.tick,eco:c.eco,quiet:c.quiet,ids:c.ids,covered:s.covered,sha256:sha(raw)})
  buffers.push(raw)
 }
 const raw=Buffer.concat(buffers),gzip=gzipSync(raw,{level:9})
 manifest.rawSHA256=sha(raw);manifest.gzipSHA256=sha(gzip)
 assert(manifest.cases[0].covered>10&&manifest.cases[1].covered>10&&manifest.cases[2].covered>10)
 await mkdir(out,{recursive:true})
 await writeFile(join(out,'OriginalDebrisRaster.v1.rgba.gz'),gzip,{flag:'wx'})
 await writeFile(join(out,'OriginalDebrisRaster.v1.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
 console.log('X42_ORIGINAL_SOURCE_WEBGL',result.description,manifest)
}finally{await browser?.close();await server?.close();await rm(work,{recursive:true,force:true})}
