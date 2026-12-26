import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:1194,height:552},deviceScaleFactor:3,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[]
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'wide-high'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}canvas{width:100vw;height:100vh;position:fixed;inset:0}</style><canvas id="world"></canvas><div id="dash"></div>'}):r.continue())
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await p.goto(url+'wide-high')
  const rows=await p.evaluate(async()=>{
    const [{makeWorld},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({}),w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'compact'},gfx,'ultra')
    try{
      const report=()=>{const q=w.report();return {resolution:q.resolution,samples:q.samples,adaptive:q.adaptiveQuality,aa:gfx.aa,savedScale:gfx.resolution,error:w.renderer.getContext().getError()}}
      const auto=report()
      gfx.adaptiveQuality=false;w.setQuality('ultra',true);const locked=report()
      gfx.adaptiveQuality=true;gfx.aa='msaa';w.setQuality('ultra',true);const explicit=report()
      gfx.aa='auto';w.setQuality('ultra',true);const restored=report()
      return {auto,locked,explicit,restored}
    }finally{w.dispose()}
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  const {auto,locked,explicit,restored}=rows
  assert.deepEqual(auto.resolution,[2388,1104]);assert.equal(auto.samples,0)
  assert(locked.resolution[0]*locked.resolution[1]>auto.resolution[0]*auto.resolution[1]*1.5)
  assert(locked.samples>0);assert.deepEqual(explicit.resolution,locked.resolution);assert(explicit.samples>0)
  assert.deepEqual(restored.resolution,auto.resolution);assert.equal(restored.samples,0)
  assert(Object.values(rows).every(r=>r.error===0&&r.savedScale===100));assert.equal(auto.aa,'auto')
}finally{await browser?.close();await server.close()}
