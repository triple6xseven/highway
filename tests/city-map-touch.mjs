// npm run build && node tests/city-map-touch.mjs
// Measure the packaged modal on a phone-sized viewport before Playwright has
// an opportunity to scroll or retry a touch. This is not a hardware test.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low'}}))
    localStorage.setItem('highway.city.explore1','canyon|ridge1|ridge2|ridge3|ridge4|ridge5|ridge6|ridge7')
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const boxCheck=(ids,label)=>page.evaluate(ids=>{
    const cap=document.querySelector('#cityMap').getBoundingClientRect()
    return ids.flatMap(id=>{
      const node=document.getElementById(id)
      if(!node||node.hidden||!node.getClientRects().length)return [id+': hidden']
      const r=node.getBoundingClientRect(),center=(r.x+r.right)*.5
      const points=[[center,r.y+4],[center,r.bottom-4],[r.x+4,(r.y+r.bottom)*.5],[r.right-4,(r.y+r.bottom)*.5]]
      if(r.width<43.95||r.height<43.95||r.left<cap.left||r.right>cap.right||r.top<cap.top||r.bottom>cap.bottom||
         !points.every(([x,y])=>node.contains(document.elementFromPoint(x,y)))){
        return [id+': '+[r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10).join('/')+' inside '+Math.round(cap.height)]
      }
      return []
    })
  },ids).then(rows=>assert.deepEqual(rows,[],label))

  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await el('cityStop').focus()
  await page.keyboard.press('Enter')
  const shell=['mapView','passView','pinView','bookView','weatherView','cityHangar','leaveMap']
  const choices=['markSpot','travelSpot']
  const sizes=[[896,414],[667,375],[568,320],[414,896],[320,568]]
  const tested=[]
  for(const [width,height] of sizes){
    const tag=width+'×'+height
    await page.setViewportSize({width,height})
    await settle()
    await page.evaluate(()=>{document.querySelector('#cityMap').scrollTop=0;document.querySelector('#mapAside').scrollTop=0})
    await boxCheck(shell,tag+' map tabs')
    if(width>height){
      const shape=await page.evaluate(()=>{
        const panel=document.querySelector('#cityMap'),aside=document.querySelector('#mapAside')
        return [panel.scrollHeight-panel.clientHeight,aside.scrollHeight-aside.clientHeight]
      })
      await boxCheck(choices,tag+' initial actions '+shape)
      await page.evaluate(()=>{document.querySelector('#mapAside').scrollTop=4000})
      await boxCheck(choices,tag+' actions after scrolling details')
      assert.equal(await el('cityMap').evaluate(n=>n.scrollTop),0,'ancillary scroll moved the modal')
    }else{
      await el('travelSpot').scrollIntoViewIfNeeded()
      await boxCheck(choices,tag+' scrolled actions')
    }
    const row=page.locator('#mapSites button').first()
    await row.scrollIntoViewIfNeeded()
    assert.ok((await row.boundingBox()).height>=43.95,tag+' location row hit area '+JSON.stringify(await row.boundingBox()))
    tested.push(tag)
    console.log(tag+' Explore targets verified')
  }

  await page.setViewportSize({width:568,height:320})
  await settle()
  const district=page.locator('#districtGrid [data-zone="3"]')
  await district.focus()
  await page.keyboard.press('Enter')
  assert.equal(await district.getAttribute('aria-pressed'),'true')
  assert.match(await el('districtName').textContent(),/Asterion/)
  await el('markSpot').focus()
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'travelSpot')
  await boxCheck(choices,'keyboard focus keeps action row visible')
  assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineOffset),'-3px')
  await page.keyboard.press('Escape')
  assert.equal(await el('cityMap').evaluate(d=>d.open),false)
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'cityStop','map must return keyboard focus to its opener')

  await tap('cityStop')
  await tap('passView')
  const pass=page.locator('#passList button').filter({hasText:'Ember Circuit'})
  await pass.tap()
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await settle()
    assert.equal(await pass.getAttribute('aria-pressed'),'true')
    await boxCheck(['passGuide','passSummit','passStandings'],width+'×'+height+' pass options')
  }
  assert.deepEqual(errors,[])
  console.log('City map touch + keyboard:',tested.join(', '))
}finally{
  await browser?.close()
  await server.close()
}
