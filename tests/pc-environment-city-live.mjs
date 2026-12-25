// Actual City entry with a real local car, six incrementally updated probe
// faces, feature gates and a teleport. Software WebGL, not a phone FPS claim.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:544,height:252},deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'pc-reflect-fixture'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
    await ctx.routeWebSocket('**/*',s=>s.close())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'pc-reflect-fixture')
    const result=await page.evaluate(async()=>{
      let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:80,shadows:'auto',reflections:'full',pc:true})
      const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
      const gl=w.renderer.getContext(),renderer=w.renderer,g=new City(23223,31,'sport')
      let state,deadline=Date.now()+100000
      while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
      w.customize(31,0xffffff,false,0xffffff,'',0)
      function park(x,z,azimuth){if(!g.travel('solstice',0,{x,z,azimuth}))throw Error('Invalid City parking')}
      park(846,-921,Math.atan2(12,16));g.time=21;g.trafficFlow.clock=20
      g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
      let materialLive=0
      const draw=renderer.render.bind(renderer)
      renderer.render=(scene,camera)=>{
        if(scene?.isScene)scene.traverseVisible(o=>{if(o.isMesh&&o.material?.defines?.PC_ENVIRONMENT===1)materialLive++})
        return draw(scene,camera)
      }
      function tick(){
        materialLive=0;g.time+=.05
        w.draw(g,false,'chase',.05,0,false)
        const r=w.report()
        return {probe:r.pcDynamicReflection,ready:r.pcReflectionReady,materialLive,full:r.pcFullEffects,
          facade:r.pcFacadeDetail,smoke:r.pcIlluminatedSmoke,fleet:r.pcFleetMotion,error:gl.getError()}
      }
      try{
        const capture=[]
        for(let i=0;i<10;i++)capture.push(tick())
        gfx.reflections='simple';w.setQuality('ultra',true);const simple=tick()
        gfx.reflections='full';w.setQuality('ultra',true);const resume=tick()
        for(let i=0;i<8;i++)tick()
        park(-420,-495,0);const warp=tick()
        gfx.pc=false;w.setQuality('ultra',true);const off=tick()
        return {capture,simple,resume,warp,off}
      }finally{renderer.render=draw;w.dispose()}
    })
    console.log(JSON.stringify(result))
    assert.deepEqual(errors,[])
    const first=result.capture[0],last=result.capture.at(-1)
    assert.equal(first.ready,false,'no partially initialized cube')
    assert(result.capture.slice(0,5).every(r=>!r.ready),'publish only a completed six-face capture')
    assert.equal(last.ready,true)
    assert(last.materialLive>0,'actual local hero material uses the captured cubemap')
    assert(last.probe.completed>=1)
    assert(last.probe.snapshotSources>0&&last.probe.snapshotTriangles>0&&last.probe.snapshotTriangles<=12000)
    assert.equal(last.probe.size,64)
    for(const r of [...result.capture,result.simple,result.resume,result.warp,result.off])assert.equal(r.error,0)
    assert.equal(result.simple.ready,false);assert.equal(result.simple.materialLive,0)
    assert.equal(result.simple.full,true);assert.equal(result.simple.facade,true)
    assert.equal(result.resume.ready,false);assert.equal(result.warp.ready,false)
    assert.equal(result.off.ready,false);assert.equal(result.off.materialLive,0);assert.equal(result.off.full,false)
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
