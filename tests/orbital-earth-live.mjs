// The authentic Earth atlas is one lazy texture with an Eco-size upload.
// Run with Chromium installed, node tests/orbital-earth-live.mjs.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  const atlas=[]
  page.on('request',req=>{if(new URL(req.url()).pathname.endsWith('/orbital-earth.webp'))atlas.push(req.url())})
  page.on('pageerror',m=>errors.push(m.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'earth-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'earth-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{passSky}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/touge-sky.js')])
    const r=new T.WebGLRenderer({preserveDrawingBuffer:true})
    const gl=r.getContext(),world=new T.Scene(),skyRoot=new T.Group()
    const texture=new T.Texture(),detail={value:2}
    world.add(skyRoot)
    const update=passSky(skyRoot,{clock:{value:0},rough:{value:texture},detail})
    const mesh=skyRoot.children[0]
    const camera=new T.PerspectiveCamera(56,896/414,.12,520)
    r.setSize(520,296)
    camera.updateMatrixWorld()
    const nap=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const draw=(route,head=0)=>{
      update(camera,head,0,camera,route)
      r.render(world,camera)
      return [r.info.render.calls,r.info.memory.textures]
    }
    const ready=async()=>{
      for(let tries=0;tries<100;tries++){
        if(mesh.material.uniforms.earthReady?.value)return
        await nap(35)
      }
      throw Error('Orbital Earth atlas did not load from the game')
    }
    const pixels=()=>{
      const out=new Uint8Array(520*296*4)
      gl.readPixels(0,0,520,296,gl.RGBA,gl.UNSIGNED_BYTE,out)
      let hash=0
      for(const q of out)hash=(Math.imul(hash,1664525)+q+1013904223)|0
      return hash
    }
    const legacy=draw(13),legacyPixels=pixels()
    draw(14)
    await ready()
    const active=draw(14),atlas=mesh.material.uniforms.earthAtlas.value
    const high=[atlas.image.width,atlas.image.height],before=pixels()
    const extension=gl.getExtension('WEBGL_lose_context')
    if(!extension)throw Error('Missing context teardown coverage')
    const event=type=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error(type+' did not fire')),8000)
      r.domElement.addEventListener(type,e=>{clearTimeout(timer);e.preventDefault();resolve()},{once:true})
    })
    let lostDisposal=0
    atlas.addEventListener('dispose',()=>lostDisposal++)
    // The full game dispatches this through makeTouge.loseFarGPU. Clear
    // old context handles before Three installs a fresh texture manager.
    r.domElement.addEventListener('webglcontextlost',update.release,{once:true})
    let accepting=event('webglcontextlost')
    extension.loseContext();await accepting
    // Restore in a later browser turn. The same decoded atlas remains usable.
    accepting=event('webglcontextrestored')
    await nap(160);extension.restoreContext();await accepting
    draw(14)
    await ready()
    const restored=draw(14),restoredPixels=pixels()
    const currentAtlas=mesh.material.uniforms.earthAtlas.value
    const newAtlas=currentAtlas!==atlas
    let disposed=0
    currentAtlas.addEventListener('dispose',()=>disposed++)
    update.release()
    const memoryAfterRelease=r.info.memory.textures
    const againLegacy=draw(13),againPixels=pixels()
    detail.value=0
    draw(14)
    await ready()
    const eco=draw(14),image=mesh.material.uniforms.earthAtlas.value.image
    const compact=[image.width,image.height]
    const reverse=draw(14,Math.PI),reversePixels=pixels()
    const error=gl.getError()
    update.release();r.dispose();texture.dispose()
    return {legacy,legacyPixels,againLegacy,againPixels,active,high,before,restored,restoredPixels,
      newAtlas,lostDisposal,memoryAfterRelease,disposed,eco,compact,reverse,reversePixels,error}
  })
  console.log(JSON.stringify({atlasRequests:atlas.length,...result,errors}))
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  assert(atlas.length>=1&&atlas.length<=3,'Only Orbital may request Earth; native cache may coalesce repeat requests')
  assert.deepEqual(result.legacy,[1,0])
  assert.deepEqual(result.againLegacy,[1,0])
  assert.equal(result.legacyPixels,result.againPixels,'Black Sun unchanged after orbital rendering and context restoration')
  assert.deepEqual(result.active,[1,1])
  assert.deepEqual(result.high,[2048,1024])
  assert.deepEqual(result.restored,[1,1])
  assert.equal(result.before,result.restoredPixels,'Identical Earth after true WebGL restoration')
  assert(result.newAtlas)
  assert.equal(result.lostDisposal,1)
  assert.equal(result.memoryAfterRelease,0)
  assert.equal(result.disposed,1)
  assert.deepEqual(result.eco,[1,1])
  assert.deepEqual(result.compact,[1024,512])
  assert.deepEqual(result.reverse,[1,1])
  assert.notEqual(result.reversePixels,result.before)
}finally{await browser?.close();await server.close()}
