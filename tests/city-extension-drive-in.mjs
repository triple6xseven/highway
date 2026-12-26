// Exercise the real WebGL City renderer at a street, inside its original
// physical lens and on each newly reachable mountain. No map/start action.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:640,height:300},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'gate-test'?
    r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await p.goto(url+'gate-test')
  const result=await p.evaluate(async()=>{
    const [{makeWorld},{City},{climbs,crest,entryGate},{elevation},{normalizeGraphics}]=await Promise.all([
      import('/src/world.js'),import('/src/city/drive.js'),import('/src/city/climbs.js'),import('/src/city/atlas.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'low',resolution:60,shadows:'off',reflections:'simple'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'eco')
    try{
      const deadline=performance.now()+120000
      while(w.requestCityVisuals()!=='ready'){if(performance.now()>deadline)throw Error('City asset timeout');await new Promise(r=>setTimeout(r,10))}
      const gl=w.renderer.getContext(),stats=[]
      for(const g of [climbs[0],...climbs.slice(11)]){
        const city=new City(1,0,'sport'),p=city.player
        const x=g.x-entryGate.side*g.dir,z=g.z-3*g.dir
        if(!city.travel('glass',0,{x,z,altitude:elevation(x,z),azimuth:g.dir>0?Math.PI:0}))throw Error(g.name+' rejected street park')
        const draw=()=>{w.draw(city,false,'chase',1/30,0,false);return w.renderer.info.render.calls}
        const before=draw()
        let mouth=0
        for(let i=0;i<1400&&!city.portalStart;i++){
          city.step(1/120,{throttle:.65})
          if(!mouth&&p.ridge&&p.climb>4)mouth=draw()
        }
        const didCross=city.portalStart&&p.climb>crest&&p.ridge===g.pose
        for(let i=0;i<4;i++)draw()
        stats.push({id:g.id,didCross,draws:[before,mouth,draw()],lost:gl.isContextLost(),error:gl.getError()})
      }
      return stats
    }finally{w.dispose?.()}
  })
  for(const row of result)assert(row.didCross&&row.draws.every(n=>n>0)&&!row.lost&&!row.error,JSON.stringify(row))
  assert.deepEqual(errors,[]);console.log(JSON.stringify(result))
}finally{await browser?.close();await server.close()}
