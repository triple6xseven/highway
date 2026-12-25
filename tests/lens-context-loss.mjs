// Real WebGL2 loss/restore: app-owned framebuffers, resolve and bloom only.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {realpath} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const root=resolve(process.argv.find((arg,i)=>i>1&&!arg.startsWith('--'))??cwd)
const old=process.argv.includes('--observe-old')
const cycles=process.argv.includes('--one-loss')?1:3
const dependencies=await realpath(join(root,'node_modules'))
const server=await createServer({root,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,dependencies]}}})
server.middlewares.use('/__lens_loss',async(_req,res,next)=>{
 try{
  const html=await server.transformIndexHtml('/__lens_loss',`<!doctype html><canvas id="test"></canvas>
    <script type="module">
      import * as T from 'three';
      import {makeLens} from '/src/lens.js';
      window.fixture={T,makeLens};
    </script>`)
  res.setHeader('content-type','text/html');res.end(html)
 }catch(error){next(error)}
})
let browser
try{
 await server.listen()
 const url=server.resolvedUrls.local[0]+'__lens_loss',origin=new URL(url).origin
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
   args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
 const phone=devices['iPhone 11 Pro Max landscape']
 const page=await browser.newPage({viewport:{width:896,height:414},userAgent:phone.userAgent,hasTouch:true})
 await page.route(u=>u.origin!==origin,r=>r.abort())
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
 await page.goto(url)
 await page.waitForFunction(()=>window.fixture)
 const data=await page.evaluate(async cycles=>{
  const {makeLens,T}=window.fixture
  const canvas=document.getElementById('test')
  const renderer=new T.WebGLRenderer({canvas,antialias:false,depth:false,alpha:false})
  const gl=renderer.getContext()
  const lens=makeLens(renderer),record=[]
  const lensOwned=typeof lens.releaseLostGPU==='function'
  if(lensOwned)canvas.addEventListener('webglcontextlost',lens.releaseLostGPU)
  const normalRender=renderer.render.bind(renderer),targetSet=renderer.setRenderTarget.bind(renderer)
  const targets=new Set();let quad
  renderer.setRenderTarget=(next,...args)=>{if(next)targets.add(next);return targetSet(next,...args)}
  renderer.render=(scene,...args)=>{if(scene.isMesh)quad=scene;return normalRender(scene,...args)}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,2,.1,10)
  scene.background=new T.Color(0x592448)
  lens.storm(new T.Vector4(),new T.Vector4())
  const history=()=>({targets:[...targets].map(target=>target._listeners?.dispose?.length??0),
    quad:quad?.geometry._listeners?.dispose?.length??0,shader:quad?.material._listeners?.dispose?.length??0,
    textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,glError:gl.getError()})
  function pixel(x,y){
   const rgba=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
   return Array.from(rgba)
  }
  function draw(){
   renderer.setSize(1478,683,false);lens.resize(1478,683,'high','auto');lens.draw(scene,camera)
   return pixel(784,318)
  }
  function once(type){return new Promise((ok,fail)=>{
   const timeout=setTimeout(()=>fail(Error(type+' not delivered')),8000)
   canvas.addEventListener(type,()=>{clearTimeout(timeout);ok()},{once:true})
  })}
  const first=draw();record.push({stage:'first',...history(),first})
  // Healthy (or merely synthetically dispatched) events must not free lens resources.
  lens.releaseLostGPU?.()
  const healthy=history()
  for(let n=0;n<cycles;n++){
   const ext=gl.getExtension('WEBGL_lose_context'),lost=once('webglcontextlost');if(!ext)throw Error('Missing context loss fixture extension')
   ext.loseContext();await lost
   record.push({stage:'lost',...history()})
   // Chromium delivers the event before it permits a subsequent restore.
   await new Promise(resolve=>setTimeout(resolve,1250))
   const raised=once('webglcontextrestored');ext.restoreContext();await raised
   await new Promise(resolve=>setTimeout(resolve,100))
   const pixel=draw();record.push({stage:'restored',...history(),pixel})
  }
  renderer.setSize(826,382,false);lens.resize(826,382,'eco','fxaa');lens.draw(scene,camera)
  const afterResize={...history(),pixel:pixel(413,191)}
  for(const target of targets)target.dispose()
  renderer.dispose()
  return {lensOwned,record,healthy,afterResize}
 },cycles)
 if(old){
  assert(errors.length>0&&errors.every(error=>/INVALID_OPERATION: delete/.test(error)),JSON.stringify(errors))
 }else assert.deepEqual(errors,[])
 assert.equal(data.lensOwned,!old)
 // The optional R8 empty-region classification texture belongs to the lens
 // just like its scene and bloom targets (the legacy fixture has only two).
 const targetCount=old?2:3
 const listeners=n=>Array(targetCount).fill(n)
 assert.deepEqual(data.record[0].targets,listeners(1))
 assert.deepEqual(data.healthy.targets,listeners(1))
 assert(data.record[0].first[0]>25,'Real non-black first render')
 const restored=data.record.filter(stage=>stage.stage==='restored')
 const lost=data.record.filter(stage=>stage.stage==='lost')
 for(let i=0;i<restored.length;i++){
  const row=restored[i]
  assert.deepEqual(row.targets,listeners(old?i+2:1))
  assert.equal(row.quad,old?i+2:1)
  assert.equal(row.textures,targetCount)
  assert.equal(row.geometries,1)
  assert.equal(row.glError,0)
  assert.deepEqual(row.pixel,data.record[0].first)
  assert.deepEqual(lost[i].targets,listeners(old?i+1:0))
  assert.equal(lost[i].quad,old?i+1:0)
  assert.equal(lost[i].shader,old?1:0)
 }
 assert.equal(data.afterResize.glError,old?0x0502:0)
 assert(data.afterResize.pixel[0]>25,'Real non-black downscaled render')
 console.log(JSON.stringify({browser:browser.version(),invalidDeletes:errors.length,...data}))
}finally{
 await browser?.close()
 await server.close()
}
