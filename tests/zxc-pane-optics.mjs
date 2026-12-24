// Look through each real exterior pane at a black and then white cabin target.
// Their RGB difference measures transmission independently of sky reflections.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|ENUM|VALUE)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'glass-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'glass-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{makeCar}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/cars.js')])
    const r=new T.WebGLRenderer(),scene=new T.Scene(),target=new T.WebGLRenderTarget(17,17)
    const cam=new T.PerspectiveCamera(12,1,.1,12),car=makeCar(0xcfd4d9,'hero',31,{},true)
    const optics=car.children[0].children[0].children[0].clone()
    scene.add(optics)
    const buf=new Uint8Array(4)
    function sample(bg){
      scene.background=new T.Color(bg,bg,bg)
      r.setRenderTarget(target);r.render(scene,cam);r.readRenderTargetPixels(target,8,8,1,1,buf)
      if(r.info.render.calls!==1)throw Error('ZXC optics require more than the lamp draw')
      return [...buf].slice(0,3)
    }
    const views=[]
    for(const [name,eye,aim] of [
      ['front',[0,1.065,-4],[0,1.065,-.5]],['rear',[0,1.065,4],[0,1.065,1.4]],
      ...[-1,1].flatMap(s=>[-.17,.75].map(z=>['side '+s+':'+z,[s*4,1.055,z],[0,1.055,z]]))
    ]){
      cam.position.set(...eye);cam.lookAt(...aim)
      const black=sample(0),white=sample(1)
      views.push({name,black,white,transmission:white.map((w,i)=>w-black[i])})
    }
    // The tinted replay must still fade with its car, not leave a pane
    // hanging over the road. Compare on the last side view.
    const u=optics.material.uniforms
    u.echo.value=1;u.coverage.value.set(0,.5)
    const halfBlack=sample(0),halfWhite=sample(1)
    u.coverage.value.set(0,0)
    const goneBlack=sample(0),goneWhite=sample(1)
    const error=r.getContext().getError()
    car.userData.release();target.dispose();r.dispose()
    return {views,halfBlack,halfWhite,goneBlack,goneWhite,error}
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  assert.deepEqual(result.goneBlack,[0,0,0]);assert.deepEqual(result.goneWhite,[255,255,255])
  const full=result.views.at(-1).transmission
  result.halfWhite.forEach((v,i)=>assert(Math.abs(v-result.halfBlack[i]-(255+full[i])/2)<=2,'Half-faded replay'))
  for(const {name,transmission} of result.views){
    // Enough contrast to see the cage, not untinted display glass. Full
    // transmission is 255; an extra pass through the same tint also fails.
    const [low,high]=name.startsWith('side ')?[128,152]:[114,140]
    for(const n of transmission)assert(n>=low&&n<=high,name+': transmission '+n)
  }
}finally{await browser?.close();await server.close()}
