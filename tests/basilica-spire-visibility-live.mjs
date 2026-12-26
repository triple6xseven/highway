// Browser A/B for the actual City renderer and physical approach. Run
// against the current tree, or pass BASELINE_ROOT --old to witness the
// historical Eco omission without loading a server or a real user save.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const args=process.argv.slice(2),old=args.includes('--old')
const root=resolve(args.find(x=>!x.startsWith('--'))??fileURLToPath(new URL('../',import.meta.url)))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
      r.request().url()===url+'spire-test'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'spire-test')
    const result=await page.evaluate(async()=>{
      const [{makeWorld},{City},{normalizeGraphics},{elevation},{obstacles}]=await Promise.all([
        import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js'),import('/src/city/atlas.js'),import('/src/city/blocks.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,target:'60',aa:'fxaa',effects:'auto',resolution:60,shadows:'off',reflections:'simple'})
      const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'eco')
      const renderer=w.renderer,gl=renderer.getContext(),target=obstacles.find(o=>o.serial===778)
      const submitted=[]
      const real=renderer.renderBufferDirect.bind(renderer)
      renderer.renderBufferDirect=(camera,scene,geometry,material,object,...rest)=>{
        if(object.isInstancedMesh&&geometry.hasAttribute('hwOpacity')&&geometry.hasAttribute('panel')){
          const poses=object.instanceMatrix.array
          for(let i=0;i<object.count;i++){
            const offset=i*16
            if(Math.abs(poses[offset+12]-target.x)<.001&&Math.abs(poses[offset+14]-target.z)<.001)
              submitted.push({vertices:geometry.getAttribute('position').count,opacity:geometry.getAttribute('hwOpacity').getX(i),
                instances:object.count,y:poses[offset+13]})
          }
        }
        return real(camera,scene,geometry,material,object,...rest)
      }
      try{
        const deadline=performance.now()+120000
        while(w.requestCityVisuals()!=='ready'){if(performance.now()>deadline)throw Error('City asset timeout');await new Promise(r=>setTimeout(r,15))}
        const city=new City(1,0,'sport'),p=city.player
        if(!city.travel('glass',0,{x:600,z:508,altitude:elevation(600,508),azimuth:Math.PI/2}))throw Error('Rejected public street start')
        function frame(quality){
          w.setQuality(quality,true)
          for(let i=0;i<2;i++){
            submitted.length=0
            w.draw(city,false,'chase',1/30,0,false)
          }
          return {quality,draws:renderer.info.render.calls,target:submitted.slice(),error:gl.getError(),lost:gl.isContextLost()}
        }
        // Real fuel and steering advance to a known pre-impact location.
        let ticks=0
        while(ticks<600&&p.x<606&&!city.hits){city.step(1/120,{throttle:.65});ticks++}
        if(city.hits||p.x<606)throw Error('Approach fixture diverged')
        const before={ticks,x:p.x,z:p.z,eco:frame('eco'),high:frame('high')}
        while(ticks<600&&!city.hits){city.step(1/120,{throttle:.65});ticks++}
        const after={ticks,x:p.x,z:p.z,impact:p.impact,impactSpeed:p.impactSpeed,hits:city.hits,warps:city.warps,
          eco:frame('eco'),high:frame('high')}
        return {before,after}
      }finally{w.dispose?.()}
    })
    for(const phase of [result.before,result.after]){
      assert(phase.high.target.length>0&&phase.high.target.every(s=>s.opacity===1),'The full-detail stone really rendered')
      if(old)assert.equal(phase.eco.target.length,0,'The historical defect is the omitted solid spire')
      else{
        assert(phase.eco.target.length>0&&phase.eco.target.every(s=>s.opacity===1),'The repaired low-detail stone must really be submitted')
        assert(phase.eco.target[0].vertices<phase.high.target[0].vertices*.45)
      }
      for(const report of [phase.eco,phase.high])assert(report.draws>0&&!report.error&&!report.lost,JSON.stringify(report))
    }
    assert.equal(result.after.ticks,175)
    assert.equal(result.after.hits,1)
    assert.equal(result.after.warps,1)
    assert(result.after.impactSpeed>11.7)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({old,...result}))
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
