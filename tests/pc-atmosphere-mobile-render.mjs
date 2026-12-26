// Fixed City positions and projection, actual WebGL fragment/depth path.
// This is a geometric and optical check, not an iPhone frame-time claim.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route(url+'mobile-air',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url+'mobile-air')
  const rows=await page.evaluate(async()=>{
    const [T,{makePcAtmosphere},{elevation}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-atmosphere.js'),import('/src/city/atlas.js')])
    const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,alpha:false})
    renderer.setClearColor(0x211831)
    const gl=renderer.getContext(),cases=[],sun=new T.Vector3(-.171,.19,-1).normalize()
    for(const [w,h] of [[320,180],[180,320]])for(const [location,x,z] of [['Solstice',846,-921],['Orchid',-480,-374]]){
      renderer.setSize(w,h)
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.23,915)
      camera.position.set(x,elevation(x,z)+2.7,z)
      camera.lookAt(x-.171*10,camera.position.y+1.9,z-10)
      camera.setViewOffset(w,h,12,-7,w,h)
      camera.updateMatrixWorld(true)
      // A foreground blocker represents opaque car/masonry geometry. Its
      // center-plane depth is nearer than the first full or compact slab.
      const block=new T.Mesh(new T.PlaneGeometry(1.7,3),new T.MeshBasicMaterial({color:0x326e16}))
      block.position.set(-.65,0,-5).applyQuaternion(camera.quaternion).add(camera.position)
      block.quaternion.copy(camera.quaternion);scene.add(block)
      const full=makePcAtmosphere(),compact=makePcAtmosphere({mobileSafe:true})
      function read(){
        renderer.render(scene,camera)
        const bytes=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        return bytes
      }
      const baseline=read()
      full.update(scene,true,20,0,sun);const desktop=read()
      full.dispose();compact.update(scene,true,20,0,sun);const mobile=read()
      const calls=renderer.info.render.calls
      // Same camera, air mass and opaque blocker. Only rotate the car to
      // distinguish a real chassis-space source from a screen-space wash.
      const car=new T.Object3D()
      car.position.set(x,camera.position.y-2.7,z-5)
      const turned=[]
      for(const volume of [compact,full]){
        compact.dispose()
        volume.update(scene,true,20,0,sun,car)
        const forward=read()
        car.rotation.y=Math.PI
        volume.update(scene,true,20,0,sun,car)
        const back=read()
        let lit=0,blocked=0,peak=0
        for(let i=0;i<back.length;i+=4){
          const d=Math.max(Math.abs(forward[i]-back[i]),Math.abs(forward[i+1]-back[i+1]),Math.abs(forward[i+2]-back[i+2]))
          lit+=d>=3;peak=Math.max(peak,d)
          if(baseline[i+1]>baseline[i]&&baseline[i+1]>baseline[i+2]&&d>0)blocked++
        }
        turned.push({lit,blocked,peak})
        car.rotation.y=0;volume.dispose()
      }
      const restored=read()
      let protectedPixels=0,desktopBlocked=0,mobileBlocked=0,desktopChanged=0,mobileChanged=0,n=0,delta=0,maxDelta=0,restoredChanged=0
      for(let i=0;i<baseline.length;i+=4){
        const blocked=baseline[i+1]>baseline[i]&&baseline[i+1]>baseline[i+2]
        let d=0,m=0,c=0,r=0
        for(let j=0;j<3;j++){
          d=Math.max(d,Math.abs(baseline[i+j]-desktop[i+j]))
          m=Math.max(m,Math.abs(baseline[i+j]-mobile[i+j]))
          c=Math.max(c,Math.abs(desktop[i+j]-mobile[i+j]))
          r=Math.max(r,Math.abs(baseline[i+j]-restored[i+j]))
        }
        restoredChanged+=r>0
        if(blocked){protectedPixels++;desktopBlocked+=d>0;mobileBlocked+=m>0}
        else {n++;desktopChanged+=d>0;mobileChanged+=m>0;delta+=c;maxDelta=Math.max(maxDelta,c)}
      }
      cases.push({w,h,location,protectedPixels,desktopBlocked,mobileBlocked,desktopChanged,mobileChanged,
        meanDelta:delta/n,maxDelta,restoredChanged,calls,turned,error:gl.getError()})
      block.geometry.dispose();block.material.dispose()
    }
    renderer.dispose()
    return cases
  })
  assert.deepEqual(errors,[])
  for(const row of rows){
    assert(row.protectedPixels>1000&&row.desktopChanged>1000&&row.mobileChanged>1000)
    assert.equal(row.desktopBlocked,0);assert.equal(row.mobileBlocked,0)
    assert.equal(row.restoredChanged,0)
    assert.equal(row.calls,2);assert.equal(row.error,0)
    assert(row.meanDelta<20)
    for(const result of row.turned){assert(result.lit>20,JSON.stringify(row));assert.equal(result.blocked,0)}
  }
  console.log(JSON.stringify(rows))
}finally{await browser?.close();await server.close()}
