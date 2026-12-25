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
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'environment-shadow'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'environment-shadow')
  const result=await page.evaluate(async()=>{
    const [T,{makePcShadows,pcShadowGLSL,pcSurfaceShadowGLSL},{TileWriter,facadeMaterial}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-shadows.js'),import('/src/city/blocks-view.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(384,384),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,80)
    camera.position.set(0,8,8);camera.lookAt(0,0,-18);camera.updateMatrixWorld(true)
    const casterRoot=new T.Group(),shadow=makePcShadows(r),u={reach:{value:200}},inner=facadeMaterial(u,true),outer=facadeMaterial(u,false),sun=new T.Vector3(.6,1,0).normalize()
    const tiles=[];let sourceDisposals=0
    const tile=(x,z,m=inner)=>{
      const writer=new TileWriter();writer.box(x,0,z,2,4,2,0x434456,1)
      // A dynamic transformed gate and a water curtain would falsely shadow
      // separate witness sites if they leaked into the static depth pass.
      writer.box(x+5,0,z,2,4,2,0xffffff,160);writer.box(x-5,0,z,2,4,2,0x0011ff,9)
      const cpu=writer.finish();cpu.computeBoundingBox();cpu.addEventListener('dispose',()=>sourceDisposals++)
      const resident=new T.BufferGeometry(),buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,16,gl.STATIC_DRAW)
      resident.setAttribute('position',new T.GLBufferAttribute(buffer,gl.FLOAT,3,4,1));resident.addEventListener('dispose',()=>sourceDisposals++)
      const mesh=new T.Mesh(resident,m);mesh.userData.window={};mesh.userData.source=cpu;casterRoot.add(mesh);mesh.updateMatrixWorld(true);tiles.push({mesh,cpu,buffer});return mesh
    }
    const a=tile(0,-4),occluder=tile(2.5,-4)
    camera.position.set(6,3,-4);camera.lookAt(0,2,-4);camera.updateMatrixWorld(true)
    const mode={value:0},wall=new T.Mesh(new T.PlaneGeometry(2,4).rotateY(Math.PI/2),new T.ShaderMaterial({uniforms:{...shadow.uniforms,mode},
      vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',fragmentShader:'uniform float mode; varying vec3 world;'+pcShadowGLSL+pcSurfaceShadowGLSL+'void main(){vec3 dx=dFdx(world),dy=dFdy(world);float light=mode<.5?pcShadow(world):pcSurfaceShadow(world,dx,dy);gl_FragColor=vec4(vec3(light),1.);}'}))
    wall.position.set(1,2,-4);scene.add(wall)
    const draw=()=>{r.setRenderTarget(target);r.render(scene,camera);const out=new Uint8Array(384*384*4);r.readRenderTargetPixels(target,0,0,384,384,out);return out}
    const before=draw();shadow.draw(true,camera,[],sun,[a]);const legacy=draw();mode.value=1;const corrected=draw()
    shadow.draw(true,camera,[],sun,[a,occluder]);const blocked=draw(),stats=shadow.report()
    let lit=0,legacyDark=0,correctedDark=0,realShadow=0,realLit=0,min=255
    for(let i=0;i<before.length;i+=4)if(before[i]===255){lit++;if(legacy[i]!==255)legacyDark++;if(corrected[i]!==255)correctedDark++;if(blocked[i]<200){realShadow++;min=Math.min(min,blocked[i])}if(blocked[i]===255)realLit++}
    return {lit,legacyDark,correctedDark,realShadow,realLit,min,stats,glError:gl.getError()}
  })
  console.log(JSON.stringify(result),errors);assert.deepEqual(errors,[])
  assert.deepEqual(errors,[]);assert(result.lit>10000);assert(result.legacyDark>20000);assert.equal(result.correctedDark,0);assert(result.realShadow>1000&&result.realLit>1000);assert(result.min<160);assert.equal(result.glError,0)
}finally{await browser?.close();await server.close()}
