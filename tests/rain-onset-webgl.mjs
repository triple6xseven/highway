// A forced, seeded forecast goes through the shipped shader and actual WebGL
// instanced draw. This verifies submission cost, not iPhone FPS.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],serviceWorkers:'block'})
  await context.route('**/*',r=>{
    const incoming=r.request().url()
    if(incoming===url+'rain-onset-fixture')return r.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'})
    return incoming.startsWith(url)?r.continue():r.abort('blockedbyclient')
  })
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  await page.goto(url+'rain-onset-fixture')
  const runs=await page.evaluate(async()=>{
    const {Scene,PerspectiveCamera,Vector2,WebGLRenderer}=await import('/node_modules/three/build/three.module.js')
    const {rainCurtain}=await import('/src/rain.js')
    const {setWeather}=await import('/src/conditions.js')
    const canvas=document.querySelector('canvas'),renderer=new WebGLRenderer({canvas})
    const camera=new PerspectiveCamera(54,1477/683,.1,520)
    renderer.setSize(1477,683,false)
    const fixtures=[true,false].map(phone=>{
      const scene=new Scene(),u={resolution:{value:new Vector2(1477,683)},clock:{value:0},submerged:{value:0}}
      const curtain=rainCurtain(u,{storm(){}},phone)
      const g={seed:668,time:0,player:{s:0,v:29,steer:.25},surface:{}}
      function draw(dt=1/60){
        u.clock.value+=dt
        curtain.apply(scene,g,false,false,dt)
        renderer.render(scene,camera)
        const {triangles,calls}=renderer.info.render
        return {...curtain.report(),triangles,calls,grip:g.surface.grip,rain:g.weather?.rain??0}
      }
      const dry=draw()
      setWeather(g,'rain')
      const first=draw()
      let wet
      for(let i=0;i<36;i++)wet=draw()
      curtain.releaseGPU()
      return {phone,dry,first,wet,parked:curtain.report()}
    })
    renderer.dispose()
    return fixtures
  })
  const [phone,desktop]=runs
  for(const {dry,wet,parked} of runs){
    assert.equal(dry.calls,0)
    assert.equal(dry.triangles,0)
    assert.equal(wet.calls,1)
    assert.equal(wet.rain,1)
    assert.equal(wet.grip,.795)
    assert.equal(wet.triangles,2*wet.curtain)
    assert(!parked.attached)
  }
  assert(phone.first.triangles>0&&phone.first.triangles<=12)
  assert(phone.wet.triangles<=352)
  assert.equal(phone.wet.pane,0)
  assert.equal(desktop.first.triangles,2240)
  assert.equal(desktop.wet.pane,1)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({renderBuffer:[1477,683],seed:668,phone,desktop}))
}finally{await browser?.close();await server.close()}
