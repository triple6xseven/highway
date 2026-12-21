import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Enter a real, offline downhill run. Check the diagnostics alongside the
// default touch controls, including after rotating the same phone.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    // Force the common five-line starting panel even when the runner's GPU
    // returns timer queries quickly. The later six-line sample must fit.
    const extension=WebGL2RenderingContext.prototype.getExtension
    WebGL2RenderingContext.prototype.getExtension=function(name){
      return name==='EXT_disjoint_timer_query_webgl2'?null:extension.call(this,name)
    }
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',muted:true,quality:'eco',graphics:{telemetry:true}}))
  })
  const page=await ctx.newPage()
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#downhill').tap()
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
  await page.waitForFunction(()=>document.querySelector('#perfStats').textContent.includes('FPS'))
  for(const [width,height] of [[896,414],[667,375],[568,320],[320,568],[375,667],[414,896]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    const problems=await page.evaluate(()=>{
      const stats=document.getElementById('perfStats'),live=stats.textContent
      if(live.includes('GPU '))return ['test must start without GPU timer data']
      // Exercise the extra row on platforms without GPU timer queries, too.
      stats.textContent='60 FPS · 896×414 · L0\nFrame p95 16.8 ms\nSim 0.1 · CPU draw 5.2\nGPU 3.1 · p95 4.7 ms\n20 calls · 57k tris\nSlip 0° · yaw 0°/s'
      try{
        const r=stats.getBoundingClientRect()
        const overlap=b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top
        const hits=[...document.querySelectorAll('#hud button,#passMeter,#angleMeter,#speed')]
          .filter(e=>e.offsetWidth&&e.offsetHeight&&getComputedStyle(e).visibility==='visible'&&overlap(e.getBoundingClientRect()))
          .map(e=>e.id)
        if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)hits.push('off screen')
        const text=document.createRange()
        text.selectNodeContents(stats)
        for(const line of text.getClientRects())if(line.width&&(line.left<r.left-1||line.right>r.right+1||line.top<r.top-1||line.bottom>r.bottom+1)){hits.push('text outside panel');break}
        return hits
      }finally{stats.textContent=live}
    })
    assert.deepEqual(problems,[],'Downhill diagnostics: '+width+'×'+height)
  }
  assert.deepEqual(errors,[])
  console.log('Passed: downhill telemetry clears timer and driving controls at six phone viewports')
}finally{
  await browser?.close()
  await server.close()
}
