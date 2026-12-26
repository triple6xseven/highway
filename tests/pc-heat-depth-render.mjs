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
  function draw(pc,strength=0,aa='none',t=.5,send=true,ambient=true,controls=null){
    lens.resize(width,height,'high',aa,pc,ambient,{filmic:pc,...controls});if(send)lens.heat(v,hero,t,strength);lens.draw(s,v)
    const rgba=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    const samples=lens.samples();return {rgba,samples,draws:r.info.render.calls,ao:lens.ambientActive(),depth:lens.heatDepthActive(),glError:gl.getError()}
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
  // Camera-facing procedural screen with the same projected checker at
  // different known depths, so the changed-pixel witness is about geometry
  // depth, not a different background image or a wider screen-space mask.
  floor.visible=false
  const screenMat=new T.ShaderMaterial({vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;uniform float blue;void main(){float c=step(.0,sin(q.x*160.)*sin(q.y*90.));vec3 neutral=vec3(.12+c*.65);vec3 color=mix(neutral,vec3(.05+c*.08,.17+c*.15,.50+c*.30),blue);gl_FragColor=vec4(color,1.);}',uniforms:{blue:{value:0}}})
  const background=new T.Mesh(new T.PlaneGeometry(1,1),screenMat);s.add(background)
  const blueMat=screenMat.clone();blueMat.uniforms.blue.value=1
  const foreground=new T.Mesh(new T.PlaneGeometry(1,1),blueMat);s.add(foreground)
  function place(mesh,x0,y0,x1,y1,d){
    const half=d*Math.tan(v.fov*Math.PI/360)
    mesh.scale.set((x1-x0)*2*half*v.aspect/width,(y1-y0)*2*half/height,1)
    mesh.position.copy(v.localToWorld(new T.Vector3(((x0+x1)/width-1)*half*v.aspect,((y0+y1)/height-1)*half,-d)))
    mesh.quaternion.copy(v.quaternion)
  }
  v.updateMatrixWorld(true)
  place(background,0,0,width,height,30)
  foreground.visible=false
  const far=draw(true),farHot=draw(true,1),farLater=draw(true,1,'none',1.25)
  const farDelta=delta(far,farHot)
  // Same projected screen, now entirely in front of the wake.
  place(background,0,0,width,height,1.5)
  const near=draw(true),nearHot=draw(true,1)
  const heatOnly=draw(true,1,'none',.5,true,false,{depthHeat:true})
  place(background,0,0,width,height,4)
  const middle=draw(true),middleHot=draw(true,1)
  place(background,0,0,width,height,1.5)
  // Compact fallback intentionally remains the previous projected effect.
  const compactNear=draw(true,0,'none',.5,true,false),compactNearHot=draw(true,1,'none',.5,true,false)
  place(background,0,0,width,height,30)
  const [x0,y0,x1,y1]=farDelta.extent
  foreground.visible=true
  place(foreground,x0-4,y0-4,(x0+x1)/2,y1+4,1.7)
  const partial=draw(true),partialHot=draw(true,1)
  let blue=0,blueChanged=0,otherChanged=0
  for(let i=0;i<partial.rgba.length;i+=4){
    const protectedPixel=partial.rgba[i+2]>partial.rgba[i]+35
    const changed=partial.rgba[i]!==partialHot.rgba[i]||partial.rgba[i+1]!==partialHot.rgba[i+1]||partial.rgba[i+2]!==partialHot.rgba[i+2]
    if(protectedPixel){blue++;if(changed)blueChanged++}else if(changed)otherChanged++
  }
  const aaBase=draw(true,0,'auto'),aaHot=draw(true,1,'auto')
  let blueAA=0,blueAAChanged=0
  for(let i=0;i<aaBase.rgba.length;i+=4)if(aaBase.rgba[i+2]>aaBase.rgba[i]+35){
    blueAA++;if(aaBase.rgba[i]!==aaHot.rgba[i]||aaBase.rgba[i+1]!==aaHot.rgba[i+1]||aaBase.rgba[i+2]!==aaHot.rgba[i+2])blueAAChanged++
  }
  foreground.visible=false
  const stale=draw(true,1,'none',.5,false)
  const neutral=draw(true,0,'none',.5,true,true,{saturation:0,bloom:false})
  const noFilmic=draw(true,0,'none',.5,true,true,{filmic:false})
  let colored=0
  for(let i=0;i<neutral.rgba.length;i+=4)if(Math.max(neutral.rgba[i],neutral.rgba[i+1],neutral.rgba[i+2])-Math.min(neutral.rgba[i],neutral.rgba[i+1],neutral.rgba[i+2])>1)colored++
  const settings={colored,bloomDraws:[far.draws,neutral.draws],filmicChanged:delta(far,noFilmic).changed,heatOnly:{ao:heatOnly.ao,depth:heatOnly.depth,changed:delta(near,heatOnly).changed}}

  // The already-owned scene depth must survive a real context recovery.
  const once=n=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error(n)),4000);canvas.addEventListener(n,e=>{clearTimeout(t);resolve()},{once:true})})
  const ext=gl.getExtension('WEBGL_lose_context'),lost=once('webglcontextlost');ext.loseContext();await lost
  await new Promise(r=>setTimeout(r,1400));const recovery=once('webglcontextrestored');ext.restoreContext();await recovery;await new Promise(r=>setTimeout(r,60))
  const restored=draw(true,1)
  v.position.set(5,2.3,1.8);v.lookAt(0,.6,-.5);v.updateMatrixWorld(true)
  hero.userData.exhaust=[[1.01,.237,.53],[1.01,.237,.688]];hero.userData.exhaustSide=1
  place(background,0,0,width,height,30)
  const sideBase=draw(true),sideHot=draw(true,1)
  return {settings,far:farDelta,motion:delta(farHot,farLater),near:delta(near,nearHot),middle:delta(middle,middleHot),
    restored:delta(farHot,restored),side:delta(sideBase,sideHot),compact:delta(compactNear,compactNearHot),partial:{blue,blueChanged,otherChanged},aa:{blueAA,blueAAChanged,delta:delta(aaBase,aaHot)},stale:delta(far,stale),errors:[far,farHot,farLater,near,nearHot,middle,middleHot,restored,sideBase,sideHot,compactNear,compactNearHot,partial,partialHot,aaBase,aaHot,stale].map(x=>x.glError)}
 })
 console.log(JSON.stringify(output))
 assert.deepEqual(errors,[])
 assert(output.far.changed>50&&output.far.carChanged===0)
 assert(output.motion.changed>50)
 assert.equal(output.near.changed,0)
 assert.equal(output.settings.colored,0)
 assert(output.settings.bloomDraws[1]<output.settings.bloomDraws[0]&&output.settings.filmicChanged>100)
 assert.equal(output.settings.heatOnly.ao,false);assert.equal(output.settings.heatOnly.depth,true)
 assert.equal(output.settings.heatOnly.changed,0)
 assert(output.middle.changed>0&&output.middle.changed<output.far.changed)
 assert.equal(output.restored.changed,0)
 assert(output.side.changed>10&&output.side.carChanged===0)
 assert(output.compact.changed>50)
 assert(output.partial.blue>100&&output.partial.otherChanged>20)
 assert.equal(output.partial.blueChanged,0)
 assert(output.aa.blueAA>100);assert.equal(output.aa.blueAAChanged,0)
 assert.equal(output.stale.changed,0)
 assert(output.errors.every(x=>x===0))
}finally{await browser?.close();server.close()}
