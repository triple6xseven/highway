import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Actual additive shader, same camera and target. Compare the previous full
// indexed draw with the trimmed range, including the alpha channel.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'shaft-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'shaft-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{makeTide}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/city/tide.js')])
    const town=new T.Scene(),u={abyss:{value:.83},tideTime:{value:0}}
    const draw=makeTide(town,u,{manta:new T.BufferGeometry()},()=>{})
    const beam=town.children[0].children.find(o=>o.material?.vertexShader?.includes('gl_VertexID/4'))
    const scene=new T.Scene();scene.add(beam)
    const w=384,h=180,renderer=new T.WebGLRenderer(),rt=new T.WebGLRenderTarget(w,h)
    renderer.setRenderTarget(rt);renderer.setClearColor(0x000000,0)
    const camera=new T.PerspectiveCamera(61,w/h,.18,915),frustum={intersectsBox:()=>false,intersectsSphere:()=>false}
    const full=new Uint8Array(w*h*4),trimmed=full.slice()
    const result={frames:0,litPixels:0,comparedPixels:0,changedPixels:0,originalTriangles:0,trimmedTriangles:0}
    function capture(bytes){
      renderer.render(scene,camera)
      renderer.readRenderTargetPixels(rt,0,0,w,h,bytes)
      return renderer.info.render.triangles
    }
    for(const z of [-180,-246,-348,-487,-650,-715,-870,-1050,2160-490])for(const side of [-1,1]){
      const x=side*20
      camera.position.set(x,5,z);camera.lookAt(x-side*9,8,z+35*side);camera.updateMatrixWorld()
      u.tideTime.value=(z+4000)*.05
      draw({player:camera.position},camera.position,frustum,false,false)
      result.trimmedTriangles+=capture(trimmed)
      beam.visible=true;beam.geometry.setDrawRange(0,beam.geometry.index.count)
      result.originalTriangles+=capture(full)
      for(let j=0;j<full.length;j+=4){
        if(full[j]||full[j+1]||full[j+2])result.litPixels++
        if(full[j]!==trimmed[j]||full[j+1]!==trimmed[j+1]||full[j+2]!==trimmed[j+2]||full[j+3]!==trimmed[j+3])result.changedPixels++
      }
      result.frames++;result.comparedPixels+=w*h
    }
    result.glError=renderer.getContext().getError()
    rt.dispose();renderer.dispose();return result
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[]);assert.equal(result.glError,0)
  assert(result.litPixels>1000&&result.trimmedTriangles<result.originalTriangles*.65)
  assert.equal(result.changedPixels,0)
}finally{await browser?.close();await server.close()}
