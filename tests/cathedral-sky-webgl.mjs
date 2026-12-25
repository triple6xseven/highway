// Real Sky Sphere render at four chase headings and both handset orientations.
// Local proof only; no online services, external imagery, or actual game state.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const cache=await mkdtemp(join(tmpdir(),'cathedral-sky-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'sky-test-page',configureServer(s){s.middlewares.use((request,response,next)=>{
    if(request.url!=='/sky-fixture')return next()
    response.setHeader('content-type','text/html');response.end('<!doctype html><meta charset=utf-8>')
  })}}]})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/sky-fixture')
  const data=await page.evaluate(async()=>{
    const [T,{passSky},{asphalt}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/touge-sky.js'),import('/src/asphalt.js')])
    const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,520)
    const noise=asphalt(),update=passSky(scene,{clock:{value:0},rough:{value:noise}}),gl=renderer.getContext()
    const [sky,...ridges]=scene.children,orig=sky.geometry,rows=[]
    for(const [w,h,heading,yaw] of [[960,540,0,0],[960,540,.65,0],[960,540,-.82,0],[960,540,Math.PI,0],[414,896,0,0],[896,414,0,0]]){
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();camera.rotation.set(-.065,yaw,0,'YXZ')
      update(camera,heading,800,camera,15);renderer.render(scene,camera)
      const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
      const b=new Uint8Array(a.length)
      // A translation must move the same sky with the camera, not change its
      // apparent size/colour as the player travels toward the backdrop.
      camera.position.set(91,-14,23);update(camera,heading,1400,camera,15);renderer.render(scene,camera)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b)
      camera.position.set(0,0,0)
      let changed=0,painted=0,min=255,max=0
      for(let i=0;i<a.length;i+=4){if(Math.max(a[i],a[i+1],a[i+2]))painted++;if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>2)changed++
        min=Math.min(min,a[i],a[i+1],a[i+2]);max=Math.max(max,a[i],a[i+1],a[i+2])}
      if(sky.geometry!==orig||ridges.some(m=>m.visible))throw Error('Unexpected mesh change')
      rows.push({w,h,heading,yaw,changed,painted,min,max,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,png:renderer.domElement.toDataURL('image/png').split(',')[1]})
    }
    let released=0;sky.material.addEventListener('dispose',()=>released++)
    update(camera,0,0,camera,13);update(camera,0,0,camera,15);update.release()
    const error=gl.getError();renderer.dispose();noise.dispose()
    return {rows,error,released}
  })
  assert.deepEqual(errors,[]);assert.equal(data.error,0);assert.equal(data.released,1)
  for(const [i,{png,...row}] of data.rows.entries()){
    console.log(row)
    assert.equal(row.calls,1);assert.equal(row.textures,1);assert.ok(row.triangles<=1088)
    assert.equal(row.painted,row.w*row.h);assert.ok(row.max-row.min>=35);assert.ok(row.changed<row.w*row.h*.0001)
    if(photos)await writeFile(join(photos,`cathedral-sky-${i}.png`),Buffer.from(png,'base64'))
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
