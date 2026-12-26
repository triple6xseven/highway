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
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'pass-shadow'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
    await ctx.routeWebSocket('**/*',s=>s.close())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'pass-shadow')
    const result=await page.evaluate(async()=>{
      const [{makeWorld},{Drift},{startPass},{City},{climbs,crest},{ridgePoint},{normalizeGraphics}]=await Promise.all([
        import('/src/world.js'),import('/src/drift.js'),import('/src/touge-run.js'),import('/src/city/drive.js'),
        import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:60,shadows:'auto',reflections:'simple',pc:true})
      const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
      const gl=w.renderer.getContext(),renderer=w.renderer
      w.customize(31,0xffffff,false,0xffffff,'',0)
      let receivers=0
      const draw=renderer.render.bind(renderer)
      renderer.render=(scene,camera)=>{
        if(scene?.isScene)scene.traverseVisible(o=>{if(o.isMesh&&o.material?.customProgramCacheKey?.().includes('-pc-pass-shadow-v1'))receivers++})
        return draw(scene,camera)
      }
      const weather=(rain=0)=>({rain,wet:rain,fog:rain,dusk:rain?.9:.2,snow:0,flash:0,thunder:0,direction:.2})
      function tick(g,step=.05){
        receivers=0;g.time+=step
        w.draw(g,false,'chase',step,0,false)
        const r=w.report()
        return {env:r.pcEnvironmentShadow,ready:r.pcShadowReady,strength:r.pcSunShadowStrength,contact:r.shadows,receivers,
          reflection:r.pcReflectionReady,full:r.pcFullEffects,draws:r.draws,error:gl.getError()}
      }
      const series=g=>Array.from({length:6},()=>tick(g))
      try{
        const standalone=[]
        for(const [index,direction,station] of [[3,1,385],[8,1,385],[11,1,385],[2,1,385]]){
          const g=new Drift(23223,31)
          if(!startPass(g,'practice',direction,{index}))throw Error('Pass fixture')
          g.player.s=station;g.time=21;g.weather=weather()
          const dry=series(g)
          let both=null,tunnel=null
          if(index===3){
            gfx.reflections='full';w.setQuality('ultra',true);both=series(g)
            gfx.reflections='simple';w.setQuality('ultra',true)
            g.player.s=980
            if(!g.course.tunnel(g.player.s))throw Error('Missing authored tunnel')
            tunnel=tick(g);g.player.s=station
          }
          g.weather=weather(1);const rain=series(g)
          g.weather=weather();gfx.shadows='off';w.setQuality('ultra',true);const off=tick(g)
          gfx.shadows='auto';w.setQuality('ultra',true)
          standalone.push({index,dry,rain,off,both,tunnel})
        }
        let state,deadline=Date.now()+100000
        while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
        const city=new City(23223,31,'sport'),connected=[]
        for(const index of [3,8]){
          const gate=climbs[index]
          if(!city.travel(gate.id,0,ridgePoint(gate,crest-385,0)))throw Error('Connected route fixture')
          city.time=22;city.weather=weather()
          connected.push({index,dry:series(city)})
        }
        gfx.pc=false;w.setQuality('ultra',true);const off=tick(city)
        return {standalone,connected,off}
      }finally{renderer.render=draw;w.dispose()}
    })
    const compact=await page.evaluate(async()=>{
      const [{makeWorld},{Drift},{startPass},{normalizeGraphics}]=await Promise.all([
        import('/src/world.js'),import('/src/drift.js'),import('/src/touge-run.js'),import('/src/graphics.js')])
      const canvas=document.createElement('canvas'),dash=document.createElement('canvas')
      document.body.append(canvas,dash)
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:60,shadows:'auto',reflections:'simple',pc:true})
      const w=await makeWorld(canvas,dash,null,{ios:true,android:false,tier:'compact'},gfx,'ultra')
      try{
        const g=new Drift(23223,31)
        if(!startPass(g,'practice',1,{index:3}))throw Error('Compact pass fixture')
        g.player.s=385;g.time=21;g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
        for(let i=0;i<5;i++){g.time+=.05;w.draw(g,false,'chase',.05,0,false)}
        const r=w.report()
        return {full:r.pcFullEffects,env:r.pcEnvironmentShadow,strength:r.pcSunShadowStrength,error:w.renderer.getContext().getError()}
      }finally{w.dispose();canvas.remove();dash.remove()}
    })
    console.log(JSON.stringify({...result,compact}))
    assert.deepEqual(errors,[])
    const validate=rows=>{
      const last=rows.at(-1)
      assert(last.ready&&last.receivers>0&&last.strength>0,JSON.stringify(last))
      const report=last.env
      assert(report.passSections>0&&report.passTriangles>0,JSON.stringify(last))
      assert(report.nearDraws<=8&&report.farDraws<=8&&report.nearTriangles<=12000&&report.farTriangles<=12000)
      assert(rows.every(r=>r.error===0&&!r.reflection&&r.env.sourceTriangles<=48000&&r.env.built<=2&&r.env.cacheBytes<=8*4096*9*4))
    }
    for(const row of result.standalone){
      if(row.index===2)assert(row.dry.every(r=>!r.ready&&r.receivers===0&&r.env.passSections===0))
      else validate(row.dry)
      if(row.both){const last=row.both.at(-1);assert(last.ready&&last.reflection&&last.receivers>0&&last.env.passSections>0&&last.error===0)}
      if(row.tunnel)assert(!row.tunnel.ready&&row.tunnel.strength===0&&row.tunnel.receivers===0&&row.tunnel.env.passSections===0&&row.tunnel.contact>0)
      assert(row.rain.at(-1).strength===0&&row.rain.at(-1).receivers===0&&!row.rain.at(-1).ready)
      assert(row.off.contact===0&&!row.off.ready&&row.off.receivers===0)
    }
    for(const row of result.connected)validate(row.dry)
    assert.equal(result.off.full,false);assert.equal(result.off.receivers,0)
    assert.equal(compact.full,false);assert.equal(compact.env.passSections,0);assert.equal(compact.env.cacheBytes,0);assert.equal(compact.error,0)
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
