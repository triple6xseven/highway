import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=createServer(async (req,res)=>{
  const at=new URL(req.url,'http://127.0.0.1').pathname
  if(at==='/'){
    res.setHeader('content-type','text/html');res.end('<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>');return
  }
  if(!at.startsWith('/src/')&&!at.startsWith('/node_modules/three/')&&at!='/public/islands.glb'){res.writeHead(404);res.end();return}
  try{const b=await readFile(path.join(root,at));res.setHeader('content-type',at.endsWith('.json')?'application/json':at.endsWith('.glb')?'application/octet-stream':'text/javascript');res.end(b)}catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']})
 const page=await browser.newPage()
 const errs=[]
 page.on('console',m=>{if(/Shader Error|INVALID_(VALUE|OPERATION|ENUM)|GL_OUT_OF_MEMORY/.test(m.text())){errs.push(m.text());console.log(m.text())}})
 page.on('pageerror',e=>errs.push(e.message));page.on('response',r=>{if(r.status()>=400)errs.push('HTTP '+r.status()+' '+r.url())})
 await page.goto('http://127.0.0.1:'+server.address().port+'/')
 const result=await page.evaluate(async ()=>{
   const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
   const {makePalms}=await import('/src/city/nightlife.js'),{forest}=await import('/src/city/street-plan.js')
   const {palm}= (await import('/src/island-assets.js')).islandGeometry(await new GLTFLoader().loadAsync('/public/islands.glb'))
   const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setSize(680,500,false)
   const scene=new T.Scene();scene.background=new T.Color(0x515151)
   const u={reach:{value:5000},haze:{value:new T.Vector3(.2,.3,.4)},submerged:{value:0},abyss:{value:0},storm:{value:new T.Vector4()},pcEffects:{value:0}}
   const gen=makePalms(scene,u,palm,()=>{});let go;do{go=gen.next()}while(!go.done)
   const update=go.value,mesh=scene.children,frustum=new T.Frustum(...Array.from({length:6},()=>new T.Plane(new T.Vector3(1,0,0),1e6)))
   const updateAll=()=>update({player:{x:0,z:0},time:0},frustum,false,false)
   const snap=(camera)=>{
     r.render(scene,camera);const gl=r.getContext(),p=new Uint8Array(680*500*4);gl.readPixels(0,0,680,500,gl.RGBA,gl.UNSIGNED_BYTE,p);return {p,draw:r.info.render.calls,tris:r.info.render.triangles}}
   const identity=new T.Matrix4(),reports=[]
   for(let index=0;index<mesh.length;index++){
     const target=mesh[index],camera=new T.PerspectiveCamera(42,1.36,.1,100),stock=target.material
     const isolate=()=>{updateAll();for(const m of mesh)m.visible=m===target;target.count=1;target.setMatrixAt(0,identity);target.instanceMatrix.needsUpdate=true}
     camera.position.set(3.2,4.2,16);camera.lookAt(0,4.8,0)
     isolate();const old=snap(camera)
     u.pcEffects.value=1;isolate();const on=snap(camera),pc=target.material
     const shader=pc.fragmentShader
     pc.fragmentShader=shader.replace(/gl_FragColor=vec4\(mix\(lit[^;]+;/,'gl_FragColor=vec4(blade,0.,0.,1.);')
     pc.needsUpdate=true
     const mask=snap(camera);pc.fragmentShader=shader;pc.needsUpdate=true
     let changed=0,claimed=0,wood=0,woodChanges=0,bladePixels=0
     for(let i=0;i<on.p.length;i+=4){
       const blade=mask.p[i]>200&&mask.p[i+1]<4&&mask.p[i+2]<4
       const trunk=mask.p[i]===0&&mask.p[i+1]===0&&mask.p[i+2]===0
       if(trunk)wood++;if(blade)bladePixels++;
       const d=Math.max(...[0,1,2].map(j=>Math.abs(old.p[i+j]-on.p[i+j])))
       if(d){claimed++;if(trunk||!blade)woodChanges++;}
       if(d>2)changed++
     }
     u.submerged.value=1;const deep=snap(camera);u.submerged.value=0
     u.pcEffects.value=0;isolate();const back=snap(camera)
     let restored=0,deepChanged=0;for(let i=0;i<old.p.length;i++){if(old.p[i]!==back.p[i])restored++;if(old.p[i]!==deep.p[i])deepChanged++}
     reports.push({index,changed,claimed,wood,woodChanges,bladePixels,restored,deepChanged,draws:[old.draw,on.draw],tris:[old.tris,on.tris],sameStock:target.material===stock,error:r.getContext().getError()})
   }
   r.dispose();return reports
 })
 console.log(JSON.stringify({result,errs}));assert.deepEqual(errs,[])
 for(const i of result){assert.ok(i.changed>12);assert.ok(i.wood>10);assert.ok(i.woodChanges===0);assert.ok(i.bladePixels>10);assert.equal(i.restored,0);assert.equal(i.deepChanged,0);assert.ok(i.sameStock);assert.equal(i.error,0);assert.equal(i.draws[0],i.draws[1]);assert.equal(i.tris[0],i.tris[1])}
}finally{await browser?.close();server.close()}
