// Real standalone and connected downhill scenery, including the moving
// road origin and exact hero clearcoat material. No synthetic source mesh
// is injected into the live worlds.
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
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'pass-reflection'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
    await ctx.routeWebSocket('**/*',s=>s.close())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'pass-reflection')
    const result=await page.evaluate(async()=>{
      const [{makeWorld},{Drift},{startPass},{City},{climbs,crest},{ridgePoint},{normalizeGraphics}]=await Promise.all([
        import('/src/world.js'),import('/src/drift.js'),import('/src/touge-run.js'),import('/src/city/drive.js'),
        import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:60,shadows:'off',reflections:'full',pc:true})
      const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
      const gl=w.renderer.getContext(),renderer=w.renderer
      w.customize(31,0xffffff,false,0xffffff,'',0)
      let materialLive=0
      const draw=renderer.render.bind(renderer)
      renderer.render=(scene,camera)=>{
        if(scene?.isScene)scene.traverseVisible(o=>{if(o.isMesh&&o.material?.defines?.PC_ENVIRONMENT===1&&o.material.uniforms.pcEnvironmentReady.value)materialLive++})
        return draw(scene,camera)
      }
      function tick(g,step=.05){
        materialLive=0;g.time+=step
        w.draw(g,false,'chase',step,0,false)
        const r=w.report()
        return {probe:r.pcDynamicReflection,ready:r.pcReflectionReady,materialLive,full:r.pcFullEffects,error:gl.getError()}
      }
      const series=g=>Array.from({length:9},()=>tick(g))
      try{
        const standalone=[]
        for(const [index,direction,station] of [[2,1,385],[4,-1,1185]]){
          const g=new Drift(23223,31)
          if(!startPass(g,'practice',direction,{index}))throw Error('Pass fixture')
          g.player.s=station;g.time=21
          const captures=series(g)
          // The hero stays at z≈0 in a standalone road frame. A station
          // jump by >15m must retire the old map even without a warp flag.
          g.player.s+=28;const distant=tick(g)
          const reacquired=series(g)
          gfx.reflections='simple';w.setQuality('ultra',true);const simple=tick(g)
          gfx.reflections='full';w.setQuality('ultra',true);const resume=tick(g)
          standalone.push({index,direction,captures,distant,reacquired,simple,resume})
        }
        let state,deadline=Date.now()+100000
        while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
        const city=new City(23223,31,'sport'),gate=climbs[2]
        if(!city.travel(gate.id,0,ridgePoint(gate,crest-385,0)))throw Error('Connected route fixture')
        city.time=22;city.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
        const connected=series(city)
        if(!city.travel('solstice',0,{x:846,z:-921,azimuth:0}))throw Error('City exit')
        const outside=tick(city)
        gfx.pc=false;w.setQuality('ultra',true);const off=tick(city)
        return {standalone,connected,outside,off}
      }finally{renderer.render=draw;w.dispose()}
    })
    console.log(JSON.stringify(result))
    assert.deepEqual(errors,[])
    const validate=rows=>{
      assert(rows.slice(0,5).every(r=>!r.ready),'no partial probe')
      assert(rows.at(-1).ready&&rows.at(-1).materialLive>0,JSON.stringify(rows))
      const report=rows.at(-1).probe
      assert(report.passSources>0&&report.snapshotTriangles>0)
      assert(report.snapshotTriangles<=12000&&report.sourceTriangles<=48000&&report.snapshotSources<=8&&report.passWindows<=4096&&report.passBlocks>0)
      for(let i=1;i<rows.length;i++)assert(rows[i].probe.faceDraws-rows[i-1].probe.faceDraws<=1)
      assert(rows.every(r=>r.error===0))
    }
    for(const row of result.standalone){
      validate(row.captures)
      assert.equal(row.distant.ready,false)
      assert(row.reacquired.at(-1).ready)
      assert.equal(row.simple.ready,false);assert.equal(row.simple.materialLive,0)
      assert.equal(row.resume.ready,false)
    }
    validate(result.connected)
    assert.equal(result.outside.ready,false);assert.equal(result.off.ready,false)
    assert.equal(result.off.materialLive,0);assert.equal(result.off.full,false)
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
