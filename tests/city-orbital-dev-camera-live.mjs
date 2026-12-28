// Actual World → City → advanced camera frame with isolated local WebGL.
// --legacy-ground reinstates the precise old callback in the test browser.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const legacy=process.argv.includes('--legacy-ground')
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const errors=[]
  let rewritten=0
  await ctx.route('**/*',async r=>{
    const u=r.request().url()
    if(!u.startsWith(url))return r.abort()
    if(u===url+'bank-camera')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}canvas{display:block;width:896px;height:414px}</style>'})
    if(legacy&&new URL(u).pathname==='/src/city/view.js'){
      const response=await r.fetch(),body=await response.text(),from='if(ground.banked)return p.altitude-p.airY+(x-p.x)*ground.gx+(z-p.z)*ground.gz'
      assert(body.includes(from),'the test must replace exactly the new banked tangent path')
      rewritten++
      return r.fulfill({response,body:body.replace(from,'if(false)return p.altitude-p.airY+(x-p.x)*ground.gx+(z-p.z)*ground.gz')})
    }
    return r.continue()
  })
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  const page=await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'bank-camera')
  const result=await page.evaluate(async()=>{
    const [{makeWorld},{City},{climbByIndex,crest},{ridgePoint,roadFloor},{normalizeGraphics,selectFisheyeMode},{wideFisheyeFov}]=await Promise.all([
      import('/src/world.js'),import('/src/city/drive.js'),import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/graphics.js'),import('/src/lens-optics.js')])
    const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:60,shadows:'off',reflections:'simple',pc:true,
      experimental:{ssao:false,volumetricSmoke:false,motionBlur:false,fog:false,directLighting:false,headlightSurfaces:true,dynamicReflections:false}})
    const defaultOptics=gfx.experimental
    // Keep the original stock-lens bank regression at the original angles.
    // Wide Fisheye is now the game default, but opening the capture FOV
    // moves the near-plane corners without moving the physical camera eye.
    gfx.experimental=selectFisheyeMode(defaultOptics,'off')
    const world=await makeWorld(canvas,dash,null,{ios:true,android:false,tier:'compact'},gfx,'ultra')
    try{
      const limit=Date.now()+100000
      let state
      while((state=world.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>limit)throw Error('City preparation '+state);await new Promise(r=>setTimeout(r,15))}
      const city=new City(1,1,'sport'),gate=climbByIndex(14)
      if(!city.travel(gate.id,0,ridgePoint(gate,crest-1737.5,4)))throw Error('Native Orbital park failed')
      roadFloor(city.player,city.ground)
      city.player.v=30;city.player.slip=.25
      world.setDevCamera('axle-study')
      const r=world.renderer,gl=r.getContext()
      let actual
      const render=r.render.bind(r)
      r.render=(scene,camera)=>{
        if(camera.isPerspectiveCamera&&camera.near===.23)actual=camera.clone()
        return render(scene,camera)
      }
      for(let i=0;i<5;i++)world.draw(city,false,'chase',1/60,0,false)
      const report=world.report(),look=report.devCamera
      if(!look.active||!actual)throw Error('Native camera not actually rendered')
      function clearance(q){
        actual.updateMatrixWorld()
        // Query actual tyre geometry independently at the submitted camera's
        // eye and all sampled corners in its final projection matrix.
        const fake={ridge:city.player.ridge},contact={},point=actual.position.clone()
        const ground=(x,z)=>{Object.assign(fake,{x,z,climb:city.player.climb});return roadFloor(fake,contact).y}
        let near=Infinity
        for(const x of [-1,0,1])for(const y of [-1,0,1]){point.set(x,y,-1).unproject(actual);near=Math.min(near,point.y-ground(point.x,point.z))}
        const eye=actual.position.y-ground(actual.position.x,actual.position.z)
        return {eye,near,fov:actual.fov,mode:q.fisheyeMode,strength:q.fisheyeActive,position:actual.position.toArray()}
      }
      const stock=clearance(report),orbitalPower=report.pcHeadlampPower
      // Same deck, same car pose, same rig and renderer: exercise the
      // actual default Wide projection and its lower near-plane corners.
      gfx.experimental=defaultOptics
      world.setQuality('ultra',true)
      actual=null
      for(let i=0;i<5;i++)world.draw(city,false,'chase',1/60,0,false)
      const wideReport=world.report()
      if(!wideReport.devCamera.active||!actual)throw Error('Native wide camera not actually rendered')
      const wide=clearance(wideReport),expectedWideFov=wideFisheyeFov(stock.fov,.7)
      world.setDevCamera('off')
      const flat=climbByIndex(2)
      city.travel(flat.id,0,ridgePoint(flat,crest-385,0));roadFloor(city.player,city.ground)
      for(let i=0;i<3;i++)world.draw(city,false,'bonnet',1/60,0,false)
      const flatPower=world.report().pcHeadlampPower
      return {stock,wide,expectedWideFov,draws:report.draws,orbitalPower,flatPower,glError:gl.getError()}
    }finally{world.dispose();canvas.remove();dash.remove()}
  })
  console.log(JSON.stringify({legacy,rewritten,...result}))
  assert.deepEqual(errors,[])
  assert.equal(result.glError,0)
  assert(result.draws>0)
  assert.equal(result.orbitalPower,0,'native Orbital intentionally suppresses the same road headlamp as standalone')
  assert(result.flatPower>0,'another native route retains its headlights')
  const {stock,wide,expectedWideFov}=result
  assert.equal(stock.mode,'off')
  assert.equal(stock.strength,0)
  assert.equal(wide.mode,'wide')
  assert.equal(wide.strength,.7)
  assert.deepEqual(wide.position,stock.position,'optics must leave the physical camera mount unchanged')
  assert.equal(wide.fov,expectedWideFov)
  assert(wide.fov>stock.fov)
  if(legacy){assert.equal(rewritten,1);assert(stock.eye<-.4&&stock.near<-.5);assert(wide.near<-.5)}
  else{
    assert(stock.eye>1&&stock.near>.65)
    // The widened near plane reaches farther down toward the bank.
    // Require a substantial positive margin, rather than the stock lens's
    // exact minimum, without letting the wider capture intersect the deck.
    assert(wide.eye>1&&wide.near>.4)
  }
}finally{await browser?.close();await server.close()}
