import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base=fileURLToPath(new URL('../',import.meta.url))
const threeRoot=dirname(fileURLToPath(import.meta.resolve('three')))
const server=createServer(async(req,res)=>{
 try{
 const pathname=req.url
 if(pathname==='/'){res.setHeader('content-type','text/html');res.end('<script type="importmap">{"imports":{"three":"/three/three.module.js"}}</script>');return}
 const file=pathname==='/pc-shadows.js'?resolve(base,'src/pc-shadows.js'):pathname.startsWith('/three/')&&!pathname.includes('..')?resolve(threeRoot,pathname.slice(7)):null
 if(!file){res.statusCode=404;res.end();return}
 res.setHeader('content-type','text/javascript');res.end(await readFile(file))
 }catch(e){res.statusCode=500;res.end(e.message)}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--use-angle=swiftshader']})
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
 const url=`http://127.0.0.1:${server.address().port}/`
 await page.goto(url)
 const result=await page.evaluate(async()=>{
  const [T,{makePcShadows,pcShadowGLSL}]=await Promise.all([import('three'),import('/pc-shadows.js')])
  const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(512,512,false)
  const target=new T.WebGLRenderTarget(512,512),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,80)
  camera.position.set(0,8,8);camera.lookAt(0,0,-18);camera.updateMatrixWorld(true)
  const castScene=new T.Scene(),root=new T.Group();castScene.add(root)
  const geometry=new T.BoxGeometry(1.7,2,2.4),mat=new T.MeshBasicMaterial()
  const near=new T.Mesh(geometry.clone(),mat),far=new T.Mesh(geometry,mat)
  near.position.set(0,1,-3);far.position.set(0,1,-27);root.add(near,far)
  // Wheel-like instanced geometry is transformed exactly by its world matrix
  // and own instance transforms, but the original GL instance buffer remains borrowed-free.
  const instance=new T.InstancedMesh(geometry,mat,1)
  instance.setMatrixAt(0,new T.Matrix4().makeTranslation(3,1,-8));instance.instanceMatrix.needsUpdate=true
  root.add(instance)
  const sun=new T.Vector3(.6,1,0).normalize(),shadow=makePcShadows(renderer)
  const plane=new T.Mesh(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:shadow.uniforms,vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 world;'+pcShadowGLSL+'void main(){gl_FragColor=vec4(vec3(pcShadow(world)),1.);}'
  }))
  plane.position.z=-25;scene.add(plane)
  const sample=(x,z)=>{const a=new Uint8Array(4),p=new T.Vector3(x,0,z).project(camera);renderer.readRenderTargetPixels(target,Math.floor((p.x+1)*256),Math.floor((p.y+1)*256),1,1,a);return a[0]}
  const draw=()=>{renderer.setRenderTarget(target);renderer.render(scene,camera);const pix=new Uint8Array(512*512*4);renderer.readRenderTargetPixels(target,0,0,512,512,pix);let fractional=0,black=0;for(let i=0;i<pix.length;i+=4){if(pix[i]>112&&pix[i]<255)fractional++;if(pix[i]===112)black++}return {near:sample(-.5,-3),far:sample(-.5,-27),instanced:sample(2.5,-8),lit:sample(-4,-8),fractional,black}}
  const before=draw(),beforeMemory=renderer.info.memory.textures
  renderer.setRenderTarget(null);renderer.info.autoReset=false;renderer.info.reset()
  const gl=renderer.getContext(),formats=[]
  const renderDepth=renderer.render.bind(renderer)
  renderer.render=(s,v)=>{
    const map=renderer.getRenderTarget()
    if(map?.depthTexture&&map.width===512)formats.push(['RED','GREEN','BLUE','ALPHA'].map(key=>
      gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl['FRAMEBUFFER_ATTACHMENT_'+key+'_SIZE'])))
    return renderDepth(s,v)
  }
  const on=shadow.draw(true,camera,[root],sun),depthCounters={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},enabled=draw()
  renderer.render=renderDepth
  renderer.setRenderTarget(target);near.visible=false;far.material=new T.MeshBasicMaterial({transparent:true,opacity:.8});instance.visible=false
  const rejected=shadow.draw(true,camera,[root],sun),hidden=draw(),sameTarget=renderer.getRenderTarget()===target
  near.visible=true;far.material=mat;instance.visible=true
  root.visible=false;shadow.draw(true,camera,[root],sun);const parentHidden=draw();root.visible=true
  const ghostMaterial=new T.ShaderMaterial({uniforms:{coverage:{value:new T.Vector2(.2,.8)}}})
  far.material=ghostMaterial;shadow.draw(true,camera,[root],sun);const faded=draw();far.material=mat;ghostMaterial.dispose()
  // Move a caster, change an instance matrix, and ensure the old position no
  // longer shadows. Test both translation and matrix updates.
  near.position.set(2,1,-3);instance.setMatrixAt(0,new T.Matrix4().makeTranslation(-3,1,-8));instance.instanceMatrix.needsUpdate=true
  shadow.draw(true,camera,[root],sun);draw();const moved={old:sample(-.5,-3),new:sample(1.5,-3),oldInstance:sample(2.5,-8),newInstance:sample(-3.5,-8)}
  // Replacing a source body kit may dispose the old source geometry. The
  // mirror borrows geometry, refreshes the pointer, and never owns disposal.
  near.geometry.dispose();near.geometry=new T.BoxGeometry(.8,2,.8)
  shadow.draw(true,camera,[root],sun);draw();const replaced={inside:sample(1.4,-3),outside:sample(1.4,-4.05)}
  // Ensure target and explicit caller viewport are preserved even when the
  // first target's draw throws; no false ready flag and no partial map reuse.
  renderer.setViewport(3,5,500,502);renderer.autoClear=false
  const orig=renderer.render;let threw=false
  renderer.render=()=>{throw new Error('forced')}
  try{shadow.draw(true,camera,[root],sun)}catch(e){threw=e.message==='forced'}finally{renderer.render=orig}
  const exception={threw,ready:shadow.uniforms.pcShadowReady.value,restoredTarget:renderer.getRenderTarget()===target,
    viewport:renderer.getCurrentViewport(new T.Vector4()).toArray(),autoClear:renderer.autoClear}
  renderer.autoClear=true;renderer.setViewport(0,0,512,512);renderer.setRenderTarget(null)
  renderer.info.reset();shadow.draw(false,camera,[root],sun);const offCalls=renderer.info.render.calls;const after=draw(),afterMemory=renderer.info.memory.textures
  return {formats,before,on,enabled,rejected,hidden,parentHidden,faded,sameTarget,moved,replaced,exception,after,beforeMemory,afterMemory,depthCounters,offCalls}
 })
 console.log(JSON.stringify({result,errors},null,2))
 assert.deepEqual(errors,[]);assert.deepEqual(result.formats,[[8,0,0,0],[8,0,0,0]])
 assert.equal(result.before.near,255);assert.equal(result.before.far,255);assert.equal(result.before.instanced,255)
 assert.equal(result.on,true);assert(result.enabled.near<160);assert(result.enabled.far<185);assert(result.enabled.instanced<160)
 assert.equal(result.enabled.lit,255);assert(result.enabled.fractional>50)
 assert.equal(result.rejected,false);assert.equal(result.hidden.near,255);assert.equal(result.hidden.far,255);assert.equal(result.hidden.instanced,255)
 assert.deepEqual(result.parentHidden,result.before);assert.equal(result.faded.far,255);assert.equal(result.faded.near,112);
 assert.deepEqual(result.depthCounters,{calls:6,triangles:72});assert.equal(result.offCalls,0)
 assert(result.replaced.inside<160);assert.equal(result.replaced.outside,255)
 assert.equal(result.sameTarget,true);assert.equal(result.moved.old,255);assert(result.moved.new<160);assert.equal(result.moved.oldInstance,255);assert(result.moved.newInstance<160)
 assert.deepEqual(result.exception,{threw:true,ready:0,restoredTarget:true,viewport:[3,5,500,502],autoClear:false})
 assert.deepEqual(result.after,result.before);assert.equal(result.afterMemory,result.beforeMemory)
 console.log('PC shadow witness passed')
}finally{await browser?.close();await new Promise(r=>server.close(r))}
