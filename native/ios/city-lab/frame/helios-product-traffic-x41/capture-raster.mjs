// Actual source Three camera, shader and original mesh instances on a
// real WebGL2 sRGB target. GPU draws the exact sealed source matrix words;
// this is not a second browser physics replay or a native Metal claim.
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
const [trafficPath,advancedPath,threePath,out]=process.argv.slice(2)
assert.equal(process.argv.length,6,'TRAFFIC_ORACLE ADVANCED_ORACLE THREE_DIR OUTPUT_DIR')
const sha=b=>createHash('sha256').update(b).digest('hex')
const [trafficBytes,advancedBytes]=await Promise.all([trafficPath,advancedPath].map(p=>readFile(p)))
assert.equal(sha(trafficBytes),'dbc5ea2835d8706be9d09f1b8f1960428ad120acf3d41e6f236b837b65c022cd')
assert.equal(sha(advancedBytes),'de5b15a986dc0104a356ea6ec2f8eba835971ec870da1dc25aef3d2de76f96ff')
const traffic=JSON.parse(trafficBytes),advanced=JSON.parse(advancedBytes),pin=traffic.pin,tree=traffic.tree
const git=(...args)=>exec('git',['-C',root,...args],{maxBuffer:48*1024*1024})
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
const three=await realpath(resolve(threePath))
assert.equal(JSON.parse(await readFile(join(three,'package.json'))).version,'0.187.0')
const cases=[]
for(const [start,ticks] of [['helios134',[0,162,200,600]],['helios135',[93,161,200,600]]]){
 for(const tick of ticks){
  const v=traffic.traces.find(t=>t.start===start).rows[tick].views.find(v=>v.name==='chase'),cam=advanced.traces.find(t=>t.name===start).rows[tick].camera
  assert.deepEqual(v.clip,cam.glClip);assert.equal(v.chips,0)
  cases.push({start,tick,material:v.material,w:v.width,h:v.height,view:cam.view,projection:cam.glProjection,eye:cam.eye,
    rows:[false,true].map(truck=>v.rows.filter(r=>r.words&&r.truck===truck).map(r=>({id:r.id,words:r.words})))})
 }
}
const work=await mkdtemp(join(tmpdir(),'x41-traffic-raster-'))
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
  const renderer=new T.WebGLRenderer({antialias:false}),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  camera.matrixAutoUpdate=camera.matrixWorldAutoUpdate=false
  renderer.setClearColor(0,1);renderer.outputColorSpace=T.SRGBColorSpace
  const u={reach:{value:1},zenith:{value:new T.Vector3()},haze:{value:new T.Vector3()},accent:{value:new T.Vector3()},storm:{value:new T.Vector4()},abyss:{value:0}}
  makeCityTraffic(scene,u)
  const [sedan,truck,chips]=scene.children;chips.visible=false;chips.count=0
  const gl=renderer.getContext(),samples=[]
  function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
  for(const c of cases){
   renderer.setSize(c.w,c.h,false)
   const target=new T.WebGLRenderTarget(c.w,c.h,{colorSpace:T.SRGBColorSpace,depthBuffer:true,stencilBuffer:false,samples:0})
   target.texture.colorSpace=T.SRGBColorSpace
   camera.matrixWorldInverse.fromArray(c.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.position.fromArray(c.eye)
   camera.projectionMatrix.fromArray(c.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   const m=c.material
   u.reach.value=m[13][0];u.zenith.value.fromArray(m[1]);u.haze.value.fromArray(m[2]);u.accent.value.fromArray(m[3]);u.storm.value.fromArray(m[10]);u.abyss.value=m[12][3]
   for(const [k,mesh] of [sedan,truck].entries()){
    const words=new Uint32Array(mesh.instanceMatrix.array.buffer,mesh.instanceMatrix.array.byteOffset,mesh.instanceMatrix.array.length)
    for(const [i,row] of c.rows[k].entries())words.set(row.words,i*16)
    mesh.instanceMatrix.needsUpdate=true;mesh.count=c.rows[k].length;mesh.visible=mesh.count>0
   }
   function render(){
    renderer.setRenderTarget(target);renderer.clear(true,true,true);renderer.render(scene,camera)
    const actual=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING)
    if(actual!==gl.SRGB)throw Error('not original sRGB attachment')
    const pix=new Uint8Array(c.w*c.h*4);renderer.readRenderTargetPixels(target,0,0,c.w,c.h,pix);return pix
   }
   const pix=render(),again=render()
   let covered=0
   for(let i=0;i<pix.length;i+=4){if(pix[i]||pix[i+1]||pix[i+2])covered++;if(pix[i+3]!==255)throw Error('alpha')}
   if(!pix.every((x,i)=>x===again[i]))throw Error('source raster repeat changed')
   if(c.rows.flat().length>0 && covered===0)throw Error('nonempty source emitted no raster')
   if(!c.rows.flat().length && covered!==0)throw Error('zero source IDs emitted raster')
   samples.push({covered,b64:base64(pix)})
   renderer.setRenderTarget(null);target.dispose()
  }
  const contextErr=gl.getError(),description=gl.getParameter(gl.VERSION)
  renderer.dispose()
  return {samples,contextErr,description}
 },cases)
 assert.deepEqual(errors,[]);assert.equal(result.contextErr,0)
 const buffers=[],manifest={schema:1,sourceRevision:pin,sourceTree:tree,trafficSHA256:sha(trafficBytes),advancedSHA256:sha(advancedBytes),width:896,height:414,orientation:'RGBA8_sRGB_lowerLeft',cases:[]}
 for(const [i,s] of result.samples.entries()){
  const raw=Buffer.from(s.b64,'base64'),c=cases[i];assert.equal(raw.length,c.w*c.h*4)
  manifest.cases.push({start:c.start,tick:c.tick,ids:c.rows.map(b=>b.map(r=>r.id)),covered:s.covered,sha256:sha(raw)})
  buffers.push(raw)
 }
 const raw=Buffer.concat(buffers),gzip=gzipSync(raw,{level:9})
 manifest.rawSHA256=sha(raw);manifest.gzipSHA256=sha(gzip)
 await mkdir(out,{recursive:true})
 await writeFile(join(out,'OriginalTrafficRaster.v1.rgba.gz'),gzip,{flag:'wx'})
 await writeFile(join(out,'OriginalTrafficRaster.v1.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
 console.log('X41_ORIGINAL_SOURCE_WEBGL',result.description,manifest)
}finally{await browser?.close();await server?.close();await rm(work,{recursive:true,force:true})}
