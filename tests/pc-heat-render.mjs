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
  const width=640,height=360
  r.setSize(width,height,false)
  const gl=r.getContext(),lens=makeLens(r),s=new T.Scene(),v=new T.PerspectiveCamera(54,width/height,.1,80)
  v.position.set(0,3.8,7.2);v.lookAt(0,.52,-3.0)
  const ground=new T.ShaderMaterial({vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p; void main(){float c=step(.0,sin(p.x*11.)*sin(p.y*11.));gl_FragColor=vec4(vec3(.12+c*.65),1.);}'})
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),ground);floor.rotation.x=-Math.PI*.5;s.add(floor)
  const hero=new T.Group(),suspension=new T.Group()
  suspension.position.y=.347;hero.add(suspension)
  const red=new T.MeshBasicMaterial({color:0xe83129})
  const body=new T.Mesh(new T.BoxGeometry(1.9,.65,4.4),red)
  body.position.y=.36;suspension.add(body)
  const tyres=new T.InstancedMesh(new T.BoxGeometry(.24,.56,.64),red,4)
  hero.add(tyres)
  for(let i=0;i<4;i++){tyres.setMatrixAt(i,new T.Matrix4().makeTranslation(i%2?-1:1,.3,i<2?-1.38:1.38))}
  s.add(hero)
  hero.userData.exhaust=[[-.62,.21,2.28],[.62,.21,2.28]]
  lens.storm(new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0))
  canvas.addEventListener('webglcontextlost',lens.releaseLostGPU)
  function draw(pc,strength=0,aa='none',t=.5,send=true){
    lens.resize(width,height,'high',aa,pc);if(send)lens.heat(v,hero,t,strength);lens.draw(s,v)
    const rgba=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    const samples=lens.samples();return {rgba,samples,glError:gl.getError()}
  }
  function delta(a,b){
    let changed=0,carPixel=0,carChanged=0,extent=[width,height,0,0]
    for(let i=0;i<a.rgba.length;i+=4){
      const car=a.rgba[i]>a.rgba[i+1]+35
      if(car)carPixel++
      if(a.rgba[i]!==b.rgba[i]||a.rgba[i+1]!==b.rgba[i+1]||a.rgba[i+2]!==b.rgba[i+2]){
        changed++;if(car)carChanged++
        const x=i/4%width,y=Math.floor(i/4/width)
        extent=[Math.min(extent[0],x),Math.min(extent[1],y),Math.max(extent[2],x),Math.max(extent[3],y)]
      }
    }
    return {changed,carPixel,carChanged,extent}
  }
  const old=draw(false),off=draw(false,1)
  const normal=draw(true),hot=draw(true,1),hotLater=draw(true,1,'none',1.25)
  const stale=draw(true,1,'none',.5,false)
  const aaBase=draw(true,0,'auto'),aaHot=draw(true,1,'auto')
  const once=n=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error(n)),4000);canvas.addEventListener(n,e=>{clearTimeout(t);resolve()},{once:true})})
  const ext=gl.getExtension('WEBGL_lose_context'),lost=once('webglcontextlost');ext.loseContext();await lost
  await new Promise(r=>setTimeout(r,1400));const recovery=once('webglcontextrestored');ext.restoreContext();await recovery;await new Promise(r=>setTimeout(r,60))
  const restored=draw(true,1)
  v.position.set(5,2.3,1.8);v.lookAt(0,.6,-.5)
  hero.userData.exhaust=[[1.01,.237,.53],[1.01,.237,.688]];hero.userData.exhaustSide=1
  const sideBase=draw(true),sideHot=draw(true,1)
  hero.visible=false
  const hiddenBase=draw(true),hiddenHot=draw(true,1)
  return {off:delta(old,off),main:delta(normal,hot),moving:delta(hot,hotLater),stale:delta(normal,stale),aa:delta(aaBase,aaHot),samples:aaHot.samples,restored:delta(hot,restored),
    side:delta(sideBase,sideHot),hidden:delta(hiddenBase,hiddenHot),errors:[old,off,normal,hot,aaBase,aaHot,restored,sideBase,sideHot,hiddenBase,hiddenHot].map(x=>x.glError)}
 })
 console.log(JSON.stringify(output))
 assert.deepEqual(errors,[]);assert(output.main.changed>50,'visible and localized refraction')
 assert(output.main.changed<640*360*.08)
 assert.equal(output.main.carChanged,0)
 assert(output.moving.changed>50)
 assert.equal(output.off.changed,0);assert.equal(output.stale.changed,0);assert.equal(output.restored.changed,0)
 assert(output.aa.changed>50);assert.equal(output.aa.carChanged,0)
 assert.equal(output.hidden.changed,0)
 assert(output.side.changed>10);assert.equal(output.side.carChanged,0)
 assert(output.errors.every(x=>x===0))
}finally{await browser?.close();server.close()}
