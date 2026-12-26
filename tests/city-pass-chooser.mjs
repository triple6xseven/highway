import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// After npm run build, measure the shipped UI before any locator can scroll it.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low'}}))
    localStorage.setItem('highway.city.explore1','canyon|ridge1|ridge2|ridge3|ridge4|ridge5|ridge6|ridge7')
  })
  const page=await context.newPage()
  page.setDefaultTimeout(75000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await tap('cityStop')
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const checkedTap=async(locator,label)=>{
    const hit=await locator.evaluate(node=>{
      const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      return {x,y,width:r.width,height:r.height,hit:node.contains(document.elementFromPoint(x,y))}
    })
    assert(hit.hit&&hit.width>=43.95&&hit.height>=43.95,label+' is not a clear 44 px touch target: '+JSON.stringify(hit))
    await page.touchscreen.tap(hit.x,hit.y)
  }
  for(const [width,height] of [[568,320],[320,568]]){
    const size=width+'×'+height
    await page.setViewportSize({width,height})
    await settle()
    await checkedTap(el('passView'),size+' Passes')
    await settle()
    const selected=page.locator('#passList [aria-pressed="true"]')
    assert.equal(await selected.getAttribute('data-pass'),'ridge5','Nearest known route at Glassline')
    const nearest=await selected.evaluate(node=>{
      const r=node.getBoundingClientRect(),clip=node.parentElement.getBoundingClientRect()
      return {top:r.top,bottom:r.bottom,clipTop:clip.top,clipBottom:clip.bottom,mapScroll:document.getElementById('cityMap').scrollTop}
    })
    assert(nearest.top>=nearest.clipTop-1&&nearest.bottom<=nearest.clipBottom+1&&nearest.mapScroll===0,
      size+' selected route is not fully visible inside its own list: '+JSON.stringify(nearest))
    await checkedTap(selected,size+' selected Cloud Orchard row')
    await el('weatherView').focus()
    await page.keyboard.press('Tab')
    const first=await page.evaluate(()=>document.activeElement?.closest('#passPins,#passList')?.id)
    assert(first,size+' Tab landed on an invisible district tile instead of a pass control')
    await checkedTap(el('passStandings'),size+' Records')
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'leaveDescent')
    await page.keyboard.press('Escape')
    assert(await el('descentBoard').isHidden())
    assert(await el('cityMap').isVisible())
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'passStandings','Records returns focus to opener')
    assert.equal(await selected.getAttribute('data-pass'),'ridge5','Records returns to the same pass')
    await checkedTap(el('mapView'),size+' Explore')
    await el('weatherView').focus()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.zone),'0','Explore restores keyboard access to districts')
  }
  await page.setViewportSize({width:896,height:414})
  await settle()
  await tap('passView')
  const route=page.locator('#passList button').filter({hasText:'Ember Circuit'})
  await route.tap()
  const sizes=[[896,414],[414,896],[667,375],[568,320],[375,667],[320,568]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert.equal(await route.getAttribute('aria-pressed'),'true','Rotation changed the selected pass')
    const clipped=await page.evaluate(()=>{
      const map=document.getElementById('cityMap')
      map.scrollTop=0
      const bounds=map.getBoundingClientRect()
      const problems=[]
      for(const id of ['passGuide','passSummit','passStandings']){
        const button=document.getElementById(id),r=button.getBoundingClientRect()
        const x=(r.left+r.right)/2
        if(r.top<bounds.top||r.bottom>bounds.bottom||r.left<bounds.left||r.right>bounds.right||
          ![r.top+3,r.bottom-3].every(y=>button.contains(document.elementFromPoint(x,y)))){
          problems.push(id+' '+Math.round(r.top)+'–'+Math.round(r.bottom)+' within '+Math.round(bounds.top)+'–'+Math.round(bounds.bottom))
        }
      }
      return problems
    })
    assert.deepEqual(clipped,[],width+'x'+height+' pass action tap targets')
  }

  // The compact layout must scroll the route list, not the dialog. Tab through
  // to the last row without a locator action that would scroll it for us.
  const rows=page.locator('#passList button'),last=rows.last(),rowCount=await rows.count()
  await rows.first().focus()
  for(let i=1;i<rowCount;i++)await page.keyboard.press('Tab')
  assert(await last.evaluate(b=>b===document.activeElement),'Last pass should be keyboard reachable')
  const listScroll=await last.evaluate(b=>{
    const list=b.parentElement,end=b.getBoundingClientRect(),box=list.getBoundingClientRect()
    return list.scrollTop>0&&end.bottom<=box.bottom+1&&end.top>=box.top-1&&document.getElementById('cityMap').scrollTop===0
  })
  assert(listScroll,'Last pass should scroll into its own list without pushing the action row out of view')
  assert.equal(await last.getAttribute('data-pass'),'ridge16')
  assert.equal(await last.locator('span').textContent(),'Hidden pass','Undiscovered native Bassline remains hidden')
  assert.equal(await rows.nth(rowCount-4).locator('span').textContent(),'Hidden pass','Unknown mountain passes stay unnamed')
  await page.keyboard.press('Enter')
  assert.equal(await last.getAttribute('aria-pressed'),'true')
  assert(await el('passSummit').isHidden(),'Native Bassline must be discovered before City summit travel')
  assert(await el('passOrbitTeleport').isHidden(),'Native roads never offer old landmark teleport')
  assert(await el('passStandings').isHidden(),'Undiscovered native board is hidden')
  await tap('soloDescentScope')
  const solo=el('soloDescentList').locator('[data-pass="ridge16"]')
  await solo.tap()
  assert(await el('passSummit').isVisible(),'Independent Solo practice remains available before discovery')
  assert.equal(await el('passSummit').innerText(),'Start descent')
  assert(await el('passOrbitTeleport').isHidden()&&await el('passStandings').isHidden())
  await tap('soloDescentScope')
  await rows.nth(rowCount-4).tap()
  assert(await el('passSummit').isHidden(),'Ordinary undiscovered passes still cannot launch from the map')
  assert(await el('passOrbitTeleport').isHidden(),'Street-descent teleport must not spill onto ordinary entries')

  const compactWidth=(await el('districtGrid').boundingBox()).width
  await tap('mapView')
  assert((await el('districtGrid').boundingBox()).width>compactWidth,'Explore map should stay full width')
  await tap('passView')
  await route.tap()
  const {x,y,width,height}=await el('passSummit').boundingBox()
  await page.touchscreen.tap(x+width/2,y+height/2)
  await page.waitForFunction(()=>{
    const r=highwayReport()
    return r.phase==='drive'&&r.city?.pass==='Ember Circuit'&&!r.city.map&&r.descent?.direction===1
  })
  assert.deepEqual(errors,[])
  console.log('Compact Passes reveals the selection, skips blank atlas zones and restores focus after Records. Six viewports and touch Summit verified.')
}finally{
  await browser?.close()
  await server.close()
}
