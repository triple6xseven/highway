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
  const width=512,height=320
  r.setSize(width,height,false)
  const gl=r.getContext(),lens=makeLens(r),s=new T.Scene(),v=new T.PerspectiveCamera(54,width/height,.1,80)
  v.position.set(0,2.4,4.4);v.lookAt(0,.1,0)
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({color:new T.Color(.26,.26,.26)}));floor.rotation.x=-Math.PI*.5;s.add(floor)
  const box=new T.Mesh(new T.BoxGeometry(.8,1.3,1),new T.MeshBasicMaterial({color:new T.Color(.36,.09,.08)}));box.position.set(0,.65,0);s.add(box)
  const plate=new T.Mesh(new T.PlaneGeometry(.24,.17),new T.MeshBasicMaterial({color:new T.Color(.1,.2,.4)}));// Project a genuinely nearer flat plate into the box/pavement AO patch,
  // with a depth separation larger than the AO world radius.
  v.updateMatrixWorld()
  const ray=new T.Vector3(0,142/height*2-1,.5).unproject(v).sub(v.position).normalize()
  plate.position.copy(v.position).addScaledVector(ray,1.3);plate.quaternion.copy(v.quaternion);s.add(plate);plate.visible=false
  lens.storm(new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0))
  canvas.addEventListener('webglcontextlost',lens.releaseLostGPU)
  function draw(pc,ao,aa='none',interior=false){
    lens.resize(width,height,'high',aa,pc,ao);lens.draw(s,v,0,interior?()=>{}:undefined)
    const rgba=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    const samples=lens.samples();return {rgba,samples,active:lens.ambientActive(),glError:gl.getError()}
  }
  function delta(a,b){
    let changed=0,red=0,gray=0,blue=0,bluePixels=0,lightened=0,darkened=0,maxLoss=0,sumLoss=0,extent=[width,height,0,0]
    for(let i=0;i<a.rgba.length;i+=4){
      const car=a.rgba[i]>a.rgba[i+1]+20,background=a.rgba[i+2]>a.rgba[i+1]+15
      if(background)bluePixels++
      if(a.rgba[i]!==b.rgba[i]||a.rgba[i+1]!==b.rgba[i+1]||a.rgba[i+2]!==b.rgba[i+2]){
        changed++;if(car)red++;else if(background)blue++;else gray++
        const loss=a.rgba[i]-b.rgba[i];if(loss>0){darkened++;maxLoss=Math.max(maxLoss,loss);sumLoss+=loss}if(loss<0)lightened++
        const x=i/4%width,y=Math.floor(i/4/width)
        extent=[Math.min(extent[0],x),Math.min(extent[1],y),Math.max(extent[2],x),Math.max(extent[3],y)]
      }
    }
    return {changed,red,gray,blue,bluePixels,lightened,darkened,maxLoss,sumLoss,extent,active:b.active,samples:b.samples}
  }
  box.visible=false
  const flatBase=draw(true,false),flatAO=draw(true,true)
  floor.rotation.x=-Math.PI*.32
  const tiltBase=draw(true,false),tiltAO=draw(true,true);floor.rotation.x=-Math.PI*.5
  box.visible=true
  const baseline=draw(true,false),withAO=draw(true,true)
  plate.visible=true
  const plateBase=draw(true,false),plateAO=draw(true,true)
  plate.visible=false
  const skipped=draw(true,true,'none',true)
  const stock=draw(false,false,'auto'),stockWith=draw(false,true,'auto')
  const back=draw(true,false)
  const once=n=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error(n)),4000);canvas.addEventListener(n,e=>{clearTimeout(t);resolve()},{once:true})})
  draw(true,true);const ext=gl.getExtension('WEBGL_lose_context'),lost=once('webglcontextlost');ext.loseContext();await lost
  const lostAO=lens.ambientActive()
  await new Promise(r=>setTimeout(r,1400));const recovery=once('webglcontextrestored');ext.restoreContext();await recovery;await new Promise(r=>setTimeout(r,60))
  const restored=draw(true,true)
  const errors=[flatBase,flatAO,tiltBase,tiltAO,baseline,withAO,plateBase,plateAO,skipped,stock,stockWith,back,restored].map(x=>x.glError)
  return {flat:delta(flatBase,flatAO),tilt:delta(tiltBase,tiltAO),occlusion:delta(baseline,withAO),plate:delta(plateBase,plateAO),skipped:delta(baseline,skipped),stock:delta(stock,stockWith),back:delta(baseline,back),restored:delta(withAO,restored),lostAO,errors}
 })
 console.log(JSON.stringify(output))
 assert.deepEqual(errors,[]);assert(output.occlusion.changed>50,'visible occlusion')
 assert.equal(output.flat.changed,0);assert.equal(output.tilt.changed,0)
 assert(output.occlusion.gray>50);assert(output.occlusion.maxLoss>=3);assert.equal(output.occlusion.lightened,0)
 assert.equal(output.plate.blue,0);assert(output.plate.bluePixels>100);assert(output.plate.changed<output.occlusion.changed)
 assert.equal(output.stock.changed,0);assert.equal(output.back.changed,0);assert.equal(output.restored.changed,0)
 assert.equal(output.skipped.changed,0);assert.equal(output.skipped.active,false);assert.equal(output.lostAO,false)
 assert(output.errors.every(x=>x===0))
}finally{await browser?.close();server.close()}
