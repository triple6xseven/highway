import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'pass-shadow-pixels'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'pass-shadow-pixels')
  const result=await page.evaluate(async()=>{
    const [T,{makePcShadows,passShadowReceiver},{radialFade}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-shadows.js'),import('/src/visibility.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(384,384),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,80)
    camera.position.set(0,8,8);camera.lookAt(0,0,-18);camera.updateMatrixWorld(true)
    const shadow=makePcShadows(r),sun=new T.Vector3(.6,1,0).normalize()
    const colors=g=>{g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));g.computeBoundingSphere();return g}
    const caster=new T.Mesh(colors(new T.BoxGeometry(2.4,4,2.4)),new T.MeshBasicMaterial({vertexColors:true}))
    const pose=new T.Matrix4().makeTranslation(0,2,-6)
    const frame={key:{},route:3,sources:[{mesh:caster,reach:160,matrix:pose}]}
    let disposed=0;caster.geometry.addEventListener('dispose',()=>disposed++)
    // The real source is deliberately not in the visible scene. Its owner
    // provides the explicit current transform, which must not mutate it.
    const original=caster.matrixWorld.clone()
    const floor=new T.Mesh(colors(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2)),passShadowReceiver(
      radialFade(new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,toneMapped:false}),{value:200}),shadow.uniforms))
    floor.position.z=-25;scene.add(floor)
    function read(){r.setRenderTarget(target);r.render(scene,camera);const out=new Uint8Array(384*384*4);r.readRenderTargetPixels(target,0,0,384,384,out);return out}
    const before=read()
    shadow.draw(true,camera,[],sun,[],.46,frame);const first=read(),stats=shadow.report()
    pose.makeTranslation(8,2,-6)
    shadow.draw(true,camera,[],sun,[],.46,frame);const shifted=read(),cached=shadow.report()
    shadow.draw(true,camera,[],sun,[],0,frame);const off=read(),retired=shadow.report()
    let dark=0,moved=0,restored=0,white=0,lightened=0
    for(let i=0;i<before.length;i+=4){
      if(before[i]===255){white++;if(first[i]<before[i]-5)dark++}
      if(first[i]!==shifted[i])moved++
      if(off[i]!==before[i])restored++
      if(first[i]>before[i])lightened++
    }
    const sourceUnchanged=original.equals(caster.matrixWorld)
    return {dark,moved,restored,white,lightened,sourceUnchanged,disposed,stats,cached,retired,error:gl.getError()}
  })
  console.log(result,errors);assert.deepEqual(errors,[])
  assert(result.dark>100&&result.moved>100&&result.white>10000)
  assert.equal(result.lightened,0);assert.equal(result.restored,0)
  assert(result.sourceUnchanged);assert.equal(result.disposed,0)
  assert.equal(result.stats.passSections,1);assert.equal(result.stats.passTriangles,8)
  assert.equal(result.cached.built,0);assert.equal(result.retired.passSections,0);assert.equal(result.error,0)
}finally{await browser?.close();await server.close()}
