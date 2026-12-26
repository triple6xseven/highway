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
   const {makePalms}=await import('/src/city/nightlife.js'),{leafTransmissionGLSL}=await import('/src/city/leaf-light.js')
   const {palm}= (await import('/src/island-assets.js')).islandGeometry(await new GLTFLoader().loadAsync('/public/islands.glb'))
   const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setSize(680,500,false)
   const scene=new T.Scene();scene.background=new T.Color(0x515151)
   const u={reach:{value:5000},haze:{value:new T.Vector3(.2,.3,.4)},submerged:{value:0},abyss:{value:0},storm:{value:new T.Vector4()},lampOrigin:{value:new T.Vector4(0,9,1,0)},pcEffects:{value:0}}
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
     let litNeedles=0
     if(index===1){
       // An actual projected headlamp cone lights the low branches only
       // when it is aimed at the tree, not when it points away.
       pc.uniforms.firLampHeight.value=1.6
       const toward=snap(camera);u.lampOrigin.value.z=-1;const away=snap(camera)
       for(let i=0;i<toward.p.length;i+=4)
         if(toward.p[i+2]>away.p[i+2]+2)litNeedles++
       if(litNeedles<=20)throw Error('Missing local headlight receiver: '+litNeedles)
       u.lampOrigin.value.z=1;pc.uniforms.firLampHeight.value=-1.e4
     }
     const shader=pc.fragmentShader
     // Hold optical depth fixed without changing the mask, normals or
     // lighting. Real foliage must respond to its authored depth gradient.
     const fixedDepth=shader.replace('leafDepth);','1.0);')
     if(fixedDepth===shader)throw Error('Missing varying optical depth')
     pc.fragmentShader=fixedDepth;pc.needsUpdate=true
     const fixed=snap(camera)
     let depthChanges=0
     for(let i=0;i<on.p.length;i+=4)
       depthChanges+=Math.max(...[0,1,2].map(j=>Math.abs(fixed.p[i+j]-on.p[i+j])))>2
     pc.fragmentShader=shader.replace(/gl_FragColor=vec4\(mix\(lit[^;]+;/,'gl_FragColor=vec4(blade,0.,0.,1.);')
     pc.needsUpdate=true
     // Capture the original authored blade footprint, not its near PC cutout:
     // a newly exposed background/trunk pixel was previously covered by needles.
     u.submerged.value=1;const mask=snap(camera);u.submerged.value=0
     pc.fragmentShader=shader;pc.needsUpdate=true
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
     reports.push({index,litNeedles,changed,claimed,wood,woodChanges,bladePixels,restored,deepChanged,depthChanges,draws:[old.draw,on.draw],tris:[old.tris,on.tris],sameStock:target.material===stock,error:r.getContext().getError()})
   }
   // A controlled two-sided optical sheet independently checks directional
   // illumination, grazing attenuation and Beer-Lambert thickness.
   const optical=new T.Scene(),screen=new T.WebGLRenderTarget(48,48)
   const camera=new T.OrthographicCamera(-1,1,1,-1,.1,20)
   const mat=new T.ShaderMaterial({
     uniforms:{thickness:{value:.22},dry:{value:1},mode:{value:0},ink:{value:new T.Vector3(.15,.55,.09)},tile:{value:new T.Vector2()}},
     side:T.DoubleSide,vertexShader:`varying vec3 p;
       void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
     fragmentShader:leafTransmissionGLSL+`varying vec3 p;
       uniform vec3 ink;uniform float thickness,dry,mode;uniform vec2 tile;
       void main(){
         vec3 face=cross(dFdx(p),dFdy(p));
         vec3 c=mode>.5?ornamentalLeafTransmission(ink,p,face,dry,tile):
           leafTransmission(ink,p,face,dry,thickness);
         gl_FragColor=vec4(c,1.);
       }`})
   optical.add(new T.Mesh(new T.PlaneGeometry(10,10),mat))
   function pixel({front=false,angle=false,depth=.22,dry=1,ornament=false,uv=[0,0]}={}){
     camera.position.set(angle?6:0,0,front?-4:angle?1.5:4);camera.lookAt(0,0,0);camera.updateMatrixWorld(true)
     mat.uniforms.thickness.value=depth;mat.uniforms.dry.value=dry;mat.uniforms.mode.value=+ornament
     mat.uniforms.tile.value.set(...uv)
     r.setRenderTarget(screen);r.render(optical,camera);const p=new Uint8Array(4)
     r.readRenderTargetPixels(screen,24,24,1,1,p);return [...p.slice(0,3)]
   }
   const control={base:pixel({dry:0}),front:pixel({front:true}),thin:pixel(),thick:pixel({depth:1.75}),
     grazing:pixel({angle:true}),dim:pixel({dry:.35}),flowerBase:pixel({ornament:true,dry:0}),
     flowerFront:pixel({ornament:true,front:true}),flowerRoot:pixel({ornament:true,uv:[0,0]}),
     flowerTip:pixel({ornament:true,uv:[1,1]})}
   mat.dispose();optical.children[0].geometry.dispose();screen.dispose();r.dispose();return {reports,control}
 })
 console.log(JSON.stringify({result,errs}));assert.deepEqual(errs,[])
 for(const i of result.reports){assert.ok(i.changed>12);assert.ok(i.depthChanges>12);assert.ok(i.wood>10);assert.ok(i.woodChanges===0);assert.ok(i.bladePixels>10);assert.equal(i.restored,0);assert.equal(i.deepChanged,0);assert.ok(i.sameStock);assert.equal(i.error,0);assert.equal(i.draws[0],i.draws[1]);assert.equal(i.tris[0],i.tris[1])}
 const c=result.control
 const energy=p=>p.reduce((a,b)=>a+b,0)
 assert.deepEqual(c.front,c.base)
 assert(energy(c.thin)>energy(c.thick)&&energy(c.thick)>=energy(c.base))
 assert(energy(c.thin)>energy(c.grazing)&&energy(c.grazing)>=energy(c.base))
 assert(energy(c.thin)>energy(c.dim)&&energy(c.dim)>energy(c.base))
 assert.deepEqual(c.flowerFront,c.flowerBase)
 assert(energy(c.flowerTip)>energy(c.flowerRoot)&&energy(c.flowerRoot)>energy(c.flowerBase))
}finally{await browser?.close();server.close()}
