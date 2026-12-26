// The real drive path, actual car exhaust metadata and lens resolve,
// across an ordinary highway, standalone downhill and connected City.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:544,height:252},deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'heat-live'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
    await ctx.routeWebSocket('**/*',s=>s.close())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'heat-live')
    const result=await page.evaluate(async()=>{
      const [{makeWorld},{Race},{Drift},{startPass},{City},{normalizeGraphics}]=await Promise.all([
        import('/src/world.js'),import('/src/race.js'),import('/src/drift.js'),import('/src/touge-run.js'),
        import('/src/city/drive.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:60,shadows:'off',reflections:'simple',pc:true,experimental:{heatHaze:true}})
      const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
      const gl=w.renderer.getContext(),renderer=w.renderer,render=renderer.render.bind(renderer)
      let heroShadow=null,heroGeometry=null,heroCascade=false,airborneShadow=false
      renderer.render=(scene,camera)=>{
        if(scene?.isScene)scene.traverseVisible(o=>{
          if(o.userData?.exhaust&&o.userData?.shadow&&o.userData.paint?.getHex()===0xffffff){
            heroShadow=o.userData.shadow.visible
            heroGeometry=o.children[0]?.children[0]?.geometry
          }
          if(o.isMesh&&o.material?.uniforms?.shade&&o.renderOrder===-2)airborneShadow=true
          if(camera.isOrthographicCamera&&o.isMesh&&heroGeometry&&o.geometry===heroGeometry)heroCascade=true
        })
        return render(scene,camera)
      }
      function frames(g,view='chase',reduced=false){
        const records=[]
        for(let i=0;i<5;i++){
          heroShadow=null;heroCascade=false;airborneShadow=false;g.time+=.05;w.draw(g,false,view,.05,0,reduced)
          const r=w.report();records.push({haze:r.pcHeatHaze,depth:r.pcHeatDepth,ao:r.pcAmbientOcclusion,full:r.pcFullEffects,draws:r.draws,heroShadow,heroCascade,airborneShadow,error:gl.getError()})
        }
        return records
      }
      let result
      try{
        w.customize(0,0xffffff,false,0xffffff,'',0)
        const road=new Race(23223,0)
        road.time=21;road.player.s=385;road.player.v=29
        const highway=frames(road),reduced=frames(road,'chase',true),cockpit=frames(road,'cockpit')
        gfx.shadows='auto';w.setQuality('ultra',true);const shadowOff=frames(road);road.player.airY=1;const airborneOff=frames(road)
        gfx.experimental.playerShadow=true;w.setQuality('ultra',true);const airborneOn=frames(road);road.player.airY=0;const shadowOn=frames(road)
        gfx.experimental.playerShadow=false;gfx.shadows='off';w.setQuality('ultra',true)
        const pass=new Drift(23223,0)
        if(!startPass(pass,'practice',1,{index:2}))throw Error('Downhill fixture')
        pass.time=21;pass.player.s=385;pass.player.v=29
        const downhill=frames(pass)
        let state,deadline=Date.now()+100000
        while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
        const city=new City(23223,0,'sport')
        if(!city.travel('glass',0,{x:-480,z:220,azimuth:0}))throw Error('City fixture')
        city.time=22;city.player.v=29;city.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
        const cityFrames=frames(city)
        gfx.pc=false;w.setQuality('ultra',true);const off=frames(city)
        result={highway,reduced,cockpit,shadowOff,shadowOn,airborneOff,airborneOn,downhill,city:cityFrames,off}
      }finally{renderer.render=render;w.dispose()}
      const canvas=document.createElement('canvas'),dash=document.createElement('canvas')
      document.body.append(canvas,dash)
      gfx.pc=true
      const compact=await makeWorld(canvas,dash,null,{ios:true,android:false,tier:'compact'},gfx,'ultra')
      try{
        const road=new Race(23223,0);road.time=21;road.player.s=385;road.player.v=29
        const rows=[]
        for(let i=0;i<5;i++){road.time+=.05;compact.draw(road,false,'chase',.05,0,false);const r=compact.report()
          rows.push({haze:r.pcHeatHaze,depth:r.pcHeatDepth,ao:r.pcAmbientOcclusion,full:r.pcFullEffects,error:compact.renderer.getContext().getError()})}
        return {...result,compact:rows}
      }finally{compact.dispose();canvas.remove();dash.remove()}
    })
    console.log(JSON.stringify(result))
    assert.deepEqual(errors,[])
    for(const mode of ['highway','downhill','city'])assert(result[mode].some(r=>r.full&&r.ao&&r.haze&&r.depth),mode)
    assert(result.shadowOff.every(r=>r.heroShadow===false&&!r.heroCascade))
    assert(result.shadowOn.some(r=>r.heroShadow===true&&r.heroCascade))
    assert(result.airborneOff.every(r=>!r.airborneShadow))
    assert(result.airborneOn.some(r=>r.airborneShadow))
    for(const mode of ['reduced','cockpit','off'])assert(result[mode].every(r=>!r.haze&&!r.depth),mode)
    assert(result.compact.some(r=>r.haze)&&result.compact.every(r=>!r.depth&&!r.ao&&!r.full))
    assert(Object.values(result).flat().every(r=>r.error===0))
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
