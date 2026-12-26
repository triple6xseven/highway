import http from 'node:http'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=http.createServer(async(req,res)=>{
 try{
 if(req.url==='/'){
 res.setHeader('content-type','text/html');res.end(`<!doctype html><canvas width="96" height="48"></canvas><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type=module>import * as T from 'three';import {makeLens} from '/src/lens.js';window.fixture={T,makeLens};</script>`)
 }else if(/^\/(?:src|node_modules)\//.test(req.url)&&!req.url.includes('..')){res.setHeader('content-type','text/javascript');res.end(await readFile(path.join(root,req.url)))}else{res.writeHead(404);res.end()}
 }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
 const errors=[];const page=await browser.newPage()
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
 await page.goto('http://127.0.0.1:'+server.address().port)
 await page.waitForFunction(()=>window.fixture)
 const output=await page.evaluate(async()=>{
  const {T,makeLens}=window.fixture,canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,depth:false,alpha:false})
  r.setSize(96,48,false)
  const gl=r.getContext(),lens=makeLens(r),s=new T.Scene(),v=new T.OrthographicCamera(-1,1,1,-1,.1,3)
  v.position.z=1
  const space=new T.ShaderMaterial({vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 p;uniform float intensity;void main(){float lit=float(p.x>.41&&p.x<.59);gl_FragColor=vec4(vec3(intensity*lit),1.);}',uniforms:{intensity:{value:1}}})
  s.add(new T.Mesh(new T.PlaneGeometry(2,2),space));lens.storm(new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0))
  canvas.addEventListener('webglcontextlost',lens.releaseLostGPU)
  function draw(pc,intensity=1,aa='none'){
    space.uniforms.intensity.value=intensity;lens.resize(96,48,'auto',aa,pc,false,{filmic:pc});lens.draw(s,v)
    const row=new Uint8Array(96*4);gl.readPixels(0,24,96,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
    const red=n=>row[4*n];return {center:red(48),edge:red(37),dark:red(0),glError:gl.getError(),samples:lens.samples(),row:Array.from(row).join(',')}
  }
  const old=draw(false),white=draw(true,1),hot=draw(true,4),aa=draw(true,4,'msaa'),back=draw(false)
  draw(true,4)
  const once=n=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error(n)),4000);canvas.addEventListener(n,e=>{clearTimeout(t);resolve()},{once:true})})
  const ext=gl.getExtension('WEBGL_lose_context'),lost=once('webglcontextlost');ext.loseContext();await lost
  await new Promise(r=>setTimeout(r,1400));const recovery=once('webglcontextrestored');ext.restoreContext();await recovery;await new Promise(r=>setTimeout(r,60))
  const restored=draw(true,4)
  // Simulate a driver without float render targets, without changing shader support.
  const second=makeLens(r),get=gl.getExtension.bind(gl)
  gl.getExtension=name=>name==='EXT_color_buffer_float'?null:get(name)
  second.storm(new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0));second.resize(96,48,'auto','none',true,false,{filmic:true});second.draw(s,v)
  const pix=new Uint8Array(4);gl.readPixels(48,24,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix)
  const fallback={center:pix[0],glError:gl.getError()};gl.getExtension=get
  // iOS compatibility: use a real single-sample normalized target for
  // PC even if MSAA was explicitly selected; stock keeps its old target.
  second.releaseGPU()
  const records=[],setTarget=r.setRenderTarget.bind(r)
  r.setRenderTarget=(target,...args)=>{
    if(target&&target.width===96&&target.height===48)records.push({type:target.texture.type,samples:target.samples})
    return setTarget(target,...args)
  }
  const mobile=makeLens(r,{mobileSafePc:true})
  const flash=new T.Vector4()
  mobile.storm(new T.Vector4(),flash)
  function read(lens,pc,quality='ultra',filter='auto',intensity=1,lightning=0){
    records.length=0
    space.uniforms.intensity.value=intensity;flash.y=lightning
    lens.resize(96,48,quality,filter,pc,false,{filmic:pc});lens.draw(s,v)
    const row=new Uint8Array(96*4);gl.readPixels(0,24,96,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
    return {row:Array.from(row).join(','),center:row[48*4],target:records[0],error:gl.getError()}
  }
  const mobileStock=read(mobile,false),mobilePc=read(mobile,true),mobileMsaa=read(mobile,true,'ultra','msaa'),mobileBack=read(mobile,false)
  mobile.releaseGPU()
  const desktop=makeLens(r)
  desktop.storm(new T.Vector4(),flash)
  const desktopStock=read(desktop,false),desktopPc=read(desktop,true),desktopFlash=read(desktop,true,'ultra','none',16,.9)
  desktop.releaseGPU()
  r.setRenderTarget=setTarget
  const safe={mobileStock,mobilePc,mobileMsaa,mobileBack,desktopStock,desktopPc,desktopFlash,byte:T.UnsignedByteType,half:T.HalfFloatType}
  return {old,white,hot,aa,back,restored,fallback,safe}
 })
 const {safe,...regular}=output
 console.log(JSON.stringify(Object.fromEntries(Object.entries(regular).map(([k,{row,...rest}])=>[k,rest]))))
 console.log('PC iOS compatibility / desktop HDR:',JSON.stringify(Object.fromEntries(Object.entries(safe).map(([k,x])=>[k,typeof x==='object'?{center:x.center,target:x.target,error:x.error}:x]))))
 assert.deepEqual(errors,[]);const {old,white,hot,aa,back,restored,fallback}=output
 assert.equal(old.center,255);assert.equal(old.row,back.row)
 assert(white.center>170&&white.center<255);assert(hot.center>white.center)
 assert(white.edge<=1&&hot.edge>10);assert.equal(hot.dark,0)
 assert.equal(hot.row,restored.row);assert(fallback.center>160&&fallback.center<255)
 for(const x of Object.values(regular))assert.equal(x.glError,0)
 const {mobileStock,mobilePc,mobileMsaa,mobileBack,desktopStock,desktopPc,desktopFlash,byte,half}=safe
 for(const x of [mobileStock,mobilePc,mobileMsaa,mobileBack,desktopStock,desktopPc,desktopFlash])assert.equal(x.error,0)
 assert.deepEqual(mobileStock.target,desktopStock.target)
 assert.equal(mobileStock.row,mobileBack.row);assert.equal(mobileStock.row,desktopStock.row)
 assert.deepEqual(mobilePc.target,{type:byte,samples:0})
 assert.deepEqual(mobileMsaa.target,{type:byte,samples:0})
 assert(desktopPc.target.type===half||desktopPc.target.type===byte)
 assert.equal(desktopPc.target.samples,0)
 assert(desktopFlash.center>215,'a bright HDR reflection must not turn black during lightning')
 assert(mobilePc.center>160&&mobilePc.center<255)
}finally{await browser?.close();server.close()}
