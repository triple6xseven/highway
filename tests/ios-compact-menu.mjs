// Actual built direct-iOS UI versus untouched browser/desktop chrome.
// The browser fixture injects the UI-level Capacitor platform signal only;
// it is not an authenticated app/network origin or physical Apple test.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
const errors=[]
async function context(native,desktop=false,control="thumb",notched=false){
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext(desktop?{viewport:{width:1280,height:720},serviceWorkers:'block'}:{...phone,screen:{width:896,height:414},viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  if(notched)await ctx.route('**/*.css',async route=>{
    const response=await route.fetch(),source=await response.text()
    // Actual bundled CSS with synthetic hardware inset values. The cloud
    // Chromium protocol does not expose a safe-area emulation command.
    const inset={left:44,right:44,top:0,bottom:21}
    const css=source.replace(/env\(safe-area-inset-(left|right|top|bottom)(?:,[^)]*)?\)/g,(_,side)=>inset[side]+'px')
    await route.fulfill({response,body:css})
  })
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(({native,control})=>{
    if(native)Object.defineProperty(window,'Capacitor',{value:{isNativePlatform:()=>true,getPlatform:()=> 'ios'}})
    Object.defineProperty(navigator,'onLine',{value:false});Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({control,muted:true,quality:'eco',quickMode:'solo',graphics:{adaptiveQuality:false,aa:'none',target:'30',scale:60}}))
  },{native,control})
  const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(String(e));console.error('PAGE ERROR',String(e))});p.setDefaultTimeout(75000)
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.highwayReport?.().draws>0);console.log('READY',{native,desktop})
  return {ctx,p,click:sel=>desktop?p.locator(sel).click():p.locator(sel).tap()}
}
const phase=(p,v)=>p.waitForFunction(v=>window.highwayReport?.().phase===v,v)
const preference=(p,scale)=>p.evaluate(scale=>{
  const r=document.getElementById('interfaceScale');r.value=String(scale);r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))
},scale)
async function layout(e,native){
  const {p,click}=e,measurements=[]
  assert.equal(await p.locator('html').evaluate(x=>x.classList.contains('directIosMenu')),native)
  await click('#settings')
  for(const [w,h,scale] of [[568,320,100],[667,375,100],[896,414,100],[896,414,80],[896,414,110]]){
    await p.setViewportSize({width:w,height:h});await preference(p,scale)
    const result={w,h,scale,tabs:{}}
    for(const tab of ['drive','controls','camera','view','sound','help']){
      await p.locator('#'+tab+'Tab').evaluate(e=>e.click())
      const data=await p.evaluate(()=>{
        const body=document.getElementById('optionBody'),panel=document.getElementById('options')
        body.scrollTop=0;const r=panel.getBoundingClientRect()
        const tabs=[...document.querySelectorAll('#optionTabs button,#options #close')].map(b=>{const q=b.getBoundingClientRect();return [q.width,q.height,b.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2))]})
        return {height:body.clientHeight,scroll:Math.max(0,body.scrollHeight-body.clientHeight),overflow:body.scrollWidth-body.clientWidth,weight:getComputedStyle(document.querySelector('#driveTab')).fontWeight,bounds:[r.left,r.top,r.right,r.bottom],tabs}
      })
      assert(data.overflow<=1,JSON.stringify({w,h,scale,tab,data}))
      assert(data.tabs.every(t=>t[0]>=43.4&&t[1]>=43.4&&t[2]),JSON.stringify({w,h,scale,tab,data}))
      assert(data.bounds[0]>=0&&data.bounds[1]>=0&&data.bounds[2]<=w+.5&&data.bounds[3]<=h+.5)
      result.tabs[tab]=data
    }
    measurements.push(result);console.log('LAYOUT',{native,w,h,scale})
  }
  if(native){
    // Native details keep the original controls, keyboard disclosure and
    // accessible text, and remain collapsed after switching pages.
    for(const [tab,id,inner] of [['drive','compactGhostHelp','worldGhostHelp'],['view','compactOptics','fisheyeReset'],['sound','compactStations','stations']]){
      await click('#'+tab+'Tab')
      const detail=p.locator('#'+id);assert.equal(await detail.evaluate(e=>e.open),false)
      await detail.locator('summary').scrollIntoViewIfNeeded()
      const box=await detail.locator('summary').boundingBox();assert(box&&box.height>=43.4)
      await detail.locator('summary').focus();await p.keyboard.press('Space')
      assert.equal(await detail.evaluate(e=>e.open),true)
      await p.locator('#'+inner).scrollIntoViewIfNeeded();assert(await p.locator('#'+inner).isVisible())
      await detail.locator('summary').scrollIntoViewIfNeeded();await detail.locator('summary').focus();await p.keyboard.press('Space')
      assert.equal(await detail.evaluate(e=>e.open),false)
    }
  }
  await preference(p,100);await p.setViewportSize({width:896,height:414});await click('#close')
  return measurements
}
const driveRects=async p=>p.evaluate(()=>Object.fromEntries(['gas','brake','left','right','pause','nitro','handbrake','stick','autoDrive','burnout'].map(id=>{
  const el=document.getElementById(id);if(!el)return[id,null]
  const r=el.getBoundingClientRect();return[id,{w:r.width,h:r.height,shown:r.width>0&&r.height>0}]
})))
try{
 if(process.argv.includes('--controls-only')){
  let baseline
  for(const native of [false,true]){
    const e=await context(native,false,'touch',true)
    await e.click('#arcade');await phase(e.p,'drive')
    const bounds=await driveRects(e.p)
    for(const id of ['gas','brake','left','right','pause'])assert(bounds[id].shown&&bounds[id].w>=44&&bounds[id].h>=44,JSON.stringify({id,bounds}))
    if(!native)baseline=bounds
    else assert.deepEqual(bounds,baseline)
    if(native){
      await e.p.waitForFunction(()=>highwayReport().replay.seconds>.55)
      await e.click('#pause');await e.click('#home');await phase(e.p,'menu')
      for(const [w,h,scale] of [[568,320,100],[568,320,110],[896,414,80],[896,414,110]]){
        await e.p.setViewportSize({width:w,height:h})
        await e.click('#settings');await preference(e.p,scale)
        const panel=await e.p.locator('#options').boundingBox()
        assert(panel&&panel.x>=43.5&&panel.x+panel.width<=w-43.5&&panel.y+panel.height<=h-20.5,JSON.stringify({w,h,scale,panel}))
        await e.click('#close')
        const r=await e.p.locator('#watchmenu').boundingBox()
        assert(r&&r.x>=43.5&&r.x+r.width<=w-43.5&&r.y+r.height<=h-20.5&&r.width>=43.5&&r.height>=43.5,JSON.stringify({w,h,scale,r}))
      }
      console.log('TOUCH_SAFE_AREA PASS',JSON.stringify(bounds))
    }
    await e.ctx.close()
  }
  assert.deepEqual(errors,[])
 }else{
  const web=await context(false)
  const control=await layout(web,false)
  await web.click('#arcade');await phase(web.p,'drive')
  const legacyRects=await driveRects(web.p)
  await web.p.waitForFunction(()=>window.highwayReport().replay.seconds>.55)
  await web.click('#pause');await phase(web.p,'pause');assert(await web.p.locator('#watchoptions').isVisible())
  await web.ctx.close()
  const app=await context(true),compact=await layout(app,true)
  const reductions=[]
  for(let i=0;i<control.length;i++){
    const a=control[i],b=compact[i],rows={}
    for(const tab of Object.keys(a.tabs))rows[tab]=[a.tabs[tab].scroll,b.tabs[tab].scroll]
    reductions.push({w:a.w,h:a.h,scale:a.scale,scroll:rows})
  }
  console.log('MENU_SCROLL',JSON.stringify(reductions))
  const total=r=>Object.values(r.tabs).reduce((s,t)=>s+t.scroll,0)
  for(let i=0;i<compact.length;i++)assert(total(compact[i])<total(control[i]),JSON.stringify(reductions[i]))
  assert(compact[2].tabs.view.scroll<control[2].tabs.view.scroll&&compact[2].tabs.sound.scroll<control[2].tabs.sound.scroll)
  await app.click('#arcade');await phase(app.p,'drive')
  const newRects=await driveRects(app.p)
  assert.deepEqual(newRects,legacyRects,'Compact menu must not resize actual driving controls')
  console.log('DRIVE_TARGETS',JSON.stringify(newRects))
  await app.p.waitForFunction(()=>window.highwayReport().replay.seconds>.55)
  await app.click('#pause');await phase(app.p,'pause')
  assert.equal(await app.p.locator('#watchoptions').count(),0)
  const previous=await app.p.evaluate(()=>highwayReport().replay.samples)
  assert(previous>10)
  await app.click('#home');await phase(app.p,'menu')
  assert(await app.p.locator('#watchmenu').isVisible())
  assert.equal(await app.p.locator('#cinema').isVisible(),false,'Exit must not start replay')
  assert.equal(await app.p.evaluate(()=>highwayReport().replay.samples),previous)
  for(const [w,h] of [[568,320],[667,375],[896,414],[414,896]]){
    await app.p.setViewportSize({width:w,height:h})
    const b=await app.p.locator('#watchmenu').evaluate(e=>{
      const r=e.getBoundingClientRect(),g=document.getElementById('destinations').getBoundingClientRect(),n=document.getElementById('launchBar').getBoundingClientRect()
      const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
      return {x:r.x,y:r.y,w:r.width,h:r.height,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),overlap:intersects(r,g)||intersects(r,n)}
    })
    assert(b.hit&&!b.overlap&&b.w>=43.4&&b.h>=43.4&&b.x>=0&&b.y>=0&&b.x+b.w<=w+.5&&b.y+b.h<=h+.5,JSON.stringify({w,h,b}))
  }
  await app.p.setViewportSize({width:896,height:414})
  await app.click('#settings');await app.click('#close');assert(await app.p.locator('#watchmenu').isVisible())
  await app.click('#watchmenu');assert(await app.p.locator('#cinema').isVisible());assert.equal(await app.p.locator('#filmPlay').getAttribute('aria-label'),'Play replay')
  assert.equal(await app.p.evaluate(()=>highwayReport().phase),'menu')
  await app.click('#filmPlay');assert.equal(await app.p.locator('#filmPlay').getAttribute('aria-label'),'Pause replay')
  await app.click('#filmExit');assert(await app.p.locator('#watchmenu').isVisible());assert.equal(await app.p.locator('#cinema').isVisible(),false)
  await app.click('#arcade');await phase(app.p,'drive')
  assert.equal(await app.p.locator('#watchmenu').evaluate(e=>e.hidden),true)
  await app.ctx.close()
  const desktop=await context(false,true)
  await desktop.click('#settings')
  assert.equal(await desktop.p.locator('.compactMenuDetails').count(),0)
  assert.equal(await desktop.p.locator('html').evaluate(e=>e.classList.contains('directIosMenu')),false)
  await desktop.click('#close');await desktop.click('#arcade');await phase(desktop.p,'drive')
  await desktop.p.waitForFunction(()=>highwayReport().replay.seconds>.55);await desktop.click('#pause')
  assert(await desktop.p.locator('#watchoptions').isVisible())
  await desktop.ctx.close();assert.deepEqual(errors,[])
  console.log('DIRECT_IOS_COMPACT PASS native menu, Home-only paused replay, web and desktop regression, unchanged drive targets')
 }
}finally{await browser.close();await new Promise((ok,no)=>server.httpServer.close(e=>e?no(e):ok()))}
