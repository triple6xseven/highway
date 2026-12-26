// Desktop-only full PC layer: actual City draw, real moving traffic and
// existing public report. Software WebGL checks function, not phone FPS.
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
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'pc-full-city-fixture'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
    await ctx.routeWebSocket('**/*',s=>s.close())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'pc-full-city-fixture')
    const result=await page.evaluate(async()=>{
      let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:80,shadows:'auto'})
      const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
      const gl=w.renderer.getContext(),g=new City(23223,31,'sport')
      let state,deadline=Date.now()+100000
      while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
      w.customize(31,0xffffff,false,0xffffff,'',0)
      function report(){
        const r=w.report()
        return {full:r.pcFullEffects,ao:r.pcAmbientOcclusion,shadow:r.pcShadowReady,
          environment:r.pcEnvironmentShadow,sunStrength:r.pcSunShadowStrength,contactRange:r.shadows,motion:r.pcMotionTaps,smokeDepth:r.pcSmokeDepth,samples:r.samples,draws:r.draws,error:gl.getError()}
      }
      function view(pc){gfx.pc=pc;w.setQuality('ultra',true);for(let n=0;n<5;n++)w.draw(g,false,'chase',0,0,false);return report()}
      const read=()=>{const p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p);return p}
      const count=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)n+=a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2];return n}
      const cases=[]
      try{
        for(const [name,x,z,azimuth] of [['Solstice',846,-921,Math.atan2(12,16)],['Orchid',-420,-495,0],['Asterion',-480,220,0]]){
          if(!g.travel('glass',0,{x,z,azimuth}))throw Error('Invalid City parking: '+name)
          g.time=20;g.trafficFlow.clock=20;g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
          view(false);const a=view(false),base=read();for(let n=0;n<5;n++)w.draw(g,false,'chase',0,0,false);const repeat=read()
          // Two pre-toggle stock witnesses avoid a single lucky near-zero
          // raster-edge sample setting the restoration bound.
          for(let n=0;n<5;n++)w.draw(g,false,'chase',0,0,false)
          const third=read(),stockRepeat=Math.max(count(base,repeat),count(repeat,third),count(base,third))
          const b=view(true),full=read()
          const c=view(false),restored=read()
          cases.push({name,stock:a,pc:b,off:c,changed:count(base,full),stockRepeat,restored:count(third,restored)})
        }
        // Real scheduled traffic moves while the camera remains parked.
        // Changes to the visible actor row never change game state.
        if(!g.travel('rush',0,{x:242.8,z:211,azimuth:0}))throw Error('Traffic parking')
        g.trafficFlow.clock=1;view(true)
        let motion=0,last
        for(let i=0;i<36;i++){
          g.trafficFlow.clock+=1/30;g.time+=1/30
          w.draw(g,false,'chase',1/30,0,false)
          last=report();motion=Math.max(motion,last.motion)
          if(motion>0)break
        }
        // A controlled sliding pose sequence submits the real City's local
        // skid owner through the real lens (no synthetic mesh injection).
        if(!g.travel('solstice',0,{x:846,z:-921,azimuth:0}))throw Error('Smoke parking')
        g.time=20;view(true)
        const initialCopies=report().smokeDepth.copies
        for(let i=0;i<24;i++){
          const p=g.player
          p.s+=.6;p.z-=.6;p.v=22;p.slip=.56;p.yaw=.35
          p.airY=0;p.airborne=false
          if(p.dynamics){p.dynamics.frontLoad=3500;p.dynamics.rearLoad=3500}
          g.time+=1/30
          w.draw(g,false,'chase',1/30,0,false)
          if(report().smokeDepth.copies>=initialCopies+3)break
        }
        const driftSmoke=report().smokeDepth
        gfx.shadows='off';w.setQuality('ultra',true);w.draw(g,false,'chase',0,0,false)
        const disabledShadows=report()
        gfx.pc=false;w.setQuality('ultra',true);w.draw(g,false,'chase',0,0,false)
        return {cases,motion,last,driftSmoke,initialCopies,disabledShadows,disabled:report()}
      }finally{w.dispose()}
    })
    console.log(JSON.stringify(result))
    assert.deepEqual(errors,[])
    for(const c of result.cases){
      assert.equal(c.stock.full,false);assert.equal(c.stock.ao,false)
      assert.equal(c.pc.full,true);assert.equal(c.pc.ao,true)
      assert.equal(c.pc.samples,0);assert(c.pc.draws>0)
      assert(c.changed>100)
      // Two stock-only renders can differ at a few raster-edge pixels
      // (Orchid 20, Glassline 6 in the observed fixed pose). A restoration
      // may not exceed this measured stock noise budget materially.
      assert(c.stockRepeat<=80&&c.restored<=80)
      assert(c.restored<=Math.max(2,2*c.stockRepeat),'PC-off must restore stock within its own repeat-control noise')
      assert.equal(c.off.full,false);assert.equal(c.off.ao,false)
      assert.equal(c.off.shadow,false)
      assert.equal(c.stock.error,0);assert.equal(c.pc.error,0);assert.equal(c.off.error,0)
      assert(c.pc.sunStrength>=0&&c.pc.sunStrength<=.52)
    }
    assert(result.cases.some(c=>c.pc.environment?.draws>0&&c.pc.environment?.triangles>0&&c.pc.sunStrength>0),'actual visible sunlit City geometry should cast')
    assert(result.cases.some(c=>!c.pc.shadow&&c.pc.sunStrength===0&&c.pc.contactRange>0),'a night district should keep contact range without directional maps')
    for(const c of result.cases){
      const e=c.pc.environment
      assert(e.nearDraws<=8&&e.farDraws<=8&&e.nearTriangles<=12000&&e.farTriangles<=12000)
    }
    assert(result.motion>0,'actual City traffic should submit motion samples')
    assert(result.driftSmoke.copies>result.initialCopies&&result.driftSmoke.allocatedPixels>0,'actual City skid owner should request depth')
    assert.equal(result.disabled.smokeDepth.allocatedPixels,0)
    assert.equal(result.disabledShadows.shadow,false);assert.equal(result.disabledShadows.contactRange,0)
    assert.equal(result.disabledShadows.ao,true)
    assert.equal(result.disabled.full,false);assert.equal(result.disabled.ao,false)
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
