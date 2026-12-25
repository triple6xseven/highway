// Production Three material, using a fixed puff and a foreground depth
// blocker. This proves drawing and occlusion, not native mobile performance.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route(url+'tyre-volume',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url+'tyre-volume')
  const rows=await page.evaluate(async()=>{
    const [T,{makeTyreSmoke,setTyreSmokeVolume}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/skid.js')])
    const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,alpha:false})
    renderer.setClearColor(0x000000)
    const gl=renderer.getContext(),cases=[]
    const scene=new T.Scene(),mesh=makeTyreSmoke(4);mesh.visible=true;mesh.geometry.instanceCount=1
    mesh.geometry.attributes.origin.setXYZW(0,0,0,-6,1.35)
    mesh.geometry.attributes.params.setXYZW(0,.39,.66,1,.6)
    scene.add(mesh)
    const blocker=new T.Mesh(new T.PlaneGeometry(1.3,4),new T.MeshBasicMaterial({color:0x326e16}))
    blocker.position.set(-.65,0,-3);blocker.visible=false;scene.add(blocker)
    for(const [w,h] of [[320,180],[180,320]]){
      renderer.setSize(w,h)
      const camera=new T.PerspectiveCamera(54,w/h,.2,520)
      camera.setViewOffset(w,h,18,-7,w,h)
      function read(){
        renderer.render(scene,camera)
        const bytes=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        return bytes
      }
      function changed(a,b,mask=null){
        let n=0
        for(let i=0;i<a.length;i+=4)if((!mask||mask(i))&&(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]))n++
        return n
      }
      setTyreSmokeVolume(mesh,false)
      const original=read()
      setTyreSmokeVolume(mesh,true)
      const volume=read()
      blocker.visible=true;mesh.visible=false
      const baseline=read()
      mesh.visible=true
      const blocked=read(),isBlocked=i=>baseline[i+1]>0
      let protectedPixels=0
      for(let i=0;i<baseline.length;i+=4)protectedPixels+=isBlocked(i)
      blocker.visible=false;setTyreSmokeVolume(mesh,false)
      const restored=read()
      setTyreSmokeVolume(mesh,true)
      camera.position.set(6,0,-6);camera.lookAt(0,0,-6)
      const rotated=read()
      cases.push({w,h,changed:changed(original,volume),protectedPixels,
        blocked:changed(baseline,blocked,isBlocked),unblocked:changed(baseline,blocked,i=>!isBlocked(i)),
        restored:changed(original,restored),rotated:changed(volume,rotated),
        calls:renderer.info.render.calls,error:gl.getError()})
    }
    mesh.geometry.dispose();mesh.material.dispose();blocker.geometry.dispose();blocker.material.dispose()
    renderer.dispose()
    return cases
  })
  assert.deepEqual(errors,[])
  for(const row of rows){
    assert(row.changed>500&&row.rotated>500&&row.unblocked>300&&row.protectedPixels>1000)
    assert.equal(row.blocked,0)
    assert.equal(row.restored,0)
    assert.equal(row.calls,1)
    assert.equal(row.error,0)
  }
  console.log(JSON.stringify(rows))
}finally{await browser?.close();await server.close()}
