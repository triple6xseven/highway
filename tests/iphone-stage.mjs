import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Chrome emulates viewport CSS, safe insets and stale phone JS measurements;
// it does not emulate Safari's Home Screen compositor or Home indicator.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const flag=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]
const old=flag('baseline'),photos=flag('photos')
const servers=[]
let browser
async function serve(rev){
  const files=rev?new Map(['src/viewport.js','src/viewport.css'].map(p=>[p,execFileSync('git',['show',rev+':'+p],{cwd:root,encoding:'utf8'})])):new Map()
  const server=await createServer({root,cacheDir:root+'.local/iphone-stage-vite',logLevel:'error',
    plugins:[{name:'legacy-viewport-fixture',enforce:'pre',transform(_,path){
      return files.get(path.slice(root.length).split('?')[0])??null
    }}],
    server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
  servers.push(server)
  await server.listen()
  return server.resolvedUrls.local[0]
}
try{
  if(photos)await mkdir(photos,{recursive:true})
  const url=await serve(),baseline=old?await serve(old):null
  const loopback='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[loopback,'--enable-gpu','--use-angle=d3d11']}:
    {args:[loopback,'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  async function enter(url,width,height,reportedHeight,screenWidth,screenHeight,installed=true){
    const context=await browser.newContext({...phone,viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'})
    const origin=new URL(url).origin
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    await context.addInitScript(({reportedHeight,screenWidth,screenHeight,installed})=>{
      const metric={h:reportedHeight,sw:screenWidth,sh:screenHeight}
      Object.defineProperty(navigator,'standalone',{value:installed})
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      Object.defineProperty(window,'innerHeight',{get:()=>metric.h})
      Object.defineProperties(screen,{width:{get:()=>metric.sw},height:{get:()=>metric.sh}})
      window.replaceMeasurements=(h,sw,sh)=>{
        Object.assign(metric,{h,sw,sh})
        dispatchEvent(new Event('resize'))
        window.visualViewport?.dispatchEvent(new Event('resize'))
        dispatchEvent(new Event('orientationchange'))
      }
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:'eco',
        muted:true,smooth:true,control:'touch',graphics:{adaptiveQuality:false,aa:'none',resolution:70}}))
    },{reportedHeight,screenWidth,screenHeight,installed})
    const page=await context.newPage(),errors=[]
    page.setDefaultTimeout(75000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
    const cdp=await context.newCDPSession(page)
    const inset=async v=>{await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:v})}
    await inset({top:0,left:48,right:48,bottom:29})
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    return {context,page,inset,errors}
  }
  async function snapshot(p){
    return p.evaluate(()=>{
      const geo=id=>{
        const node=document.getElementById(id),r=node.getBoundingClientRect()
        return [r.left,r.top,r.right,r.bottom]
      }
      const root=document.documentElement,hud=document.querySelector('#hud')
      const s=getComputedStyle(hud),v=highwayReport()
      return {viewport:[visualViewport.width,visualViewport.height],stale:innerHeight,
        installed:root.classList.contains('installed'),edge:root.classList.contains('edgePhone'),
        cssStage:getComputedStyle(root).getPropertyValue('--stageHeight').trim(),body:document.body.clientHeight,
        canvas:geo('canvas'),resolution:v.resolution,hud:geo('hud'),gas:geo('gas'),
        menu:geo('menu'),menuFoot:geo('grid'),safe:[s.getPropertyValue('--l'),s.getPropertyValue('--r'),s.getPropertyValue('--b')],phase:v.phase}
    })
  }
  async function tune(q,name,height,width,drive=false,insets={left:0,right:0,bottom:0}){
    if(drive)await q.page.waitForFunction(()=>highwayReport().phase==='drive')
    await q.page.waitForFunction(height=>document.querySelector('#canvas').clientHeight===height,height)
    const r=await snapshot(q.page)
    assert.deepEqual(r.canvas,[0,0,width,height],name)
    assert(r.resolution[0]>0&&Math.abs(r.resolution[1]/r.resolution[0]-height/width)<.005,name+' framebuffer aspect')
    if(!drive)assert.deepEqual(r.menu,[0,0,width,height],name)
    if(drive){
      assert.deepEqual(r.hud,[0,0,width,height],name)
      assert(r.gas[0]>insets.left&&r.gas[2]<=width-insets.right&&r.gas[3]<=height-insets.bottom,
        name+' touch controls outside native insets')
    }
    assert.deepEqual(q.errors,[])
    console.log(name,JSON.stringify(r))
    if(photos&&!drive)await q.page.screenshot({path:join(photos,name+'.png')})
    return r
  }
  if(baseline){
    const old=await enter(baseline,844,390,362,844,362)
    try{
      const r=await snapshot(old.page)
      assert.deepEqual(r.viewport,[844,390])
      assert.equal(r.canvas[3],362)
      assert.equal(r.menu[3],362)
      console.log('legacy_stale_844',JSON.stringify(r))
      if(photos)await old.page.screenshot({path:join(photos,'legacy-stale-844.png')})
    }finally{await old.context.close()}
    const oldWide=await enter(baseline,896,414,381,896,381)
    try{await tune(oldWide,'legacy_896_fallback',414,896)}
    finally{await oldWide.context.close()}
  }
  const q=await enter(url,844,390,362,844,362)
  try{
    await tune(q,'fixed_stale_844',390,844)
    await q.page.locator('#arcade').tap()
    await tune(q,'fixed_drive_844',390,844,true,{left:48,right:48,bottom:29})
    const steady=await q.page.evaluate(async()=>{
      const canvas=document.getElementById('canvas'),frames=[]
      const watch=new MutationObserver(records=>frames.push(...records.map(r=>r.attributeName)))
      watch.observe(canvas,{attributes:true,attributeFilter:['width','height']})
      for(let i=0;i<8;i++){
        visualViewport.dispatchEvent(new Event('resize'))
        await new Promise(resolve=>requestAnimationFrame(resolve))
      }
      watch.disconnect()
      return frames
    })
    assert.deepEqual(steady,[],'Steady visualViewport notifications must not resize the WebGL framebuffer')
    await q.inset({top:47,left:0,right:0,bottom:34})
    await q.page.setViewportSize({width:390,height:844})
    await q.page.evaluate(()=>replaceMeasurements(798,390,798))
    await tune(q,'portrait_after_rotation',844,390,true,{left:0,right:0,bottom:34})
    await q.inset({top:0,left:53,right:47,bottom:21})
    await q.page.setViewportSize({width:896,height:414})
    await q.page.evaluate(()=>replaceMeasurements(381,896,381))
    await tune(q,'landscape_896_after_rotation',414,896,true,{left:53,right:47,bottom:21})
    // WebKit can reserve an actual band in its compositor; never create a
    // framebuffer larger than the DOM available height to try to cover it.
    await q.page.setViewportSize({width:844,height:362})
    await q.page.evaluate(()=>replaceMeasurements(362,844,390))
    await tune(q,'os_clipped_canvas_matches_dom',362,844,true,{left:53,right:47,bottom:21})
    for(let i=0;i<3;i++)await q.page.locator('#switchView').tap()
    await q.page.waitForFunction(()=>highwayReport().view==='cockpit'&&!document.querySelector('#dash').hidden)
    const dash=await q.page.locator('#dash').boundingBox()
    assert.deepEqual(dash,{x:0,y:0,width:844,height:362},'Existing dashboard canvas keeps the same web-view bounds')
  }finally{await q.context.close()}
  const normal=await enter(url,896,414,414,896,414,false)
  try{
    const r=await snapshot(normal.page)
    assert(!r.installed)
    assert.deepEqual(r.canvas,[0,0,896,414])
  }finally{await normal.context.close()}
  console.log('iPhone stage: visible landscape, rotation, inset controls and zero steady resizes verified.')
}finally{
  await browser?.close()
  await Promise.all(servers.map(s=>s.close()))
}
