import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const routes=['Saltglass Causeway','Kestrel Shelf','Vesper Relay']
let browser
try{
  const [url]=server.resolvedUrls.local
  const origin=new URL(url).origin,requests=[],errors=[]
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},
    deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>{
    const location=new URL(r.request().url())
    if(location.origin===origin)return r.continue()
    requests.push(location.pathname)
    if(location.pathname.startsWith('/records-v1/')){
      assert.equal(r.request().method(),'GET')
      const rows={time:[],drift:[]}
      return r.fulfill({headers:{'access-control-allow-origin':'*'},json:{rows,overall:rows,ghosts:{}}})
    }
    return r.abort('blockedbyclient')
  })
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({
      quickMode:'global',muted:true,quality:'eco',view:'chase',control:'touch',
      analog:{control:'arrows'},graphics:{adaptiveQuality:false}
    }))
  })
  const page=await context.newPage()
  const touch=await context.newCDPSession(page)
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function tap(id){await page.locator('#'+id).tap()}
  for(let i=0;i<routes.length;i++){
    const name=routes[i],direction=i===1?-1:1
    await tap('downhill')
    await page.locator('#summits nav [data-side="'+direction+'"]').tap()
    const tile=page.locator('#summits div button').filter({hasText:name})
    assert.match(await tile.innerText(),/Solo/i)
    await tile.tap()
    await page.waitForFunction(([name,direction])=>{
      const r=window.highwayReport?.()
      return r?.phase==='drive'&&r.course?.name===name&&r.course?.direction===direction&&r.draws>0
    },[name,direction])
    const report=await page.evaluate(()=>highwayReport())
    assert.equal(report.quickMode,'global')
    assert.equal(report.openLAN,false,'new course is solo without changing the saved network preference')
    assert(report.triangles>7500&&report.triangles<80000,'mobile scenery submission stays within budget')
    const gas=await page.locator('#gas').boundingBox()
    assert(gas&&gas.width>0,'Gas remains reachable in the normal touch layout')
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
      {x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}
    ]})
    try{await page.waitForFunction(()=>highwayReport().metres>20)}
    finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
    assert.equal(await page.evaluate(()=>highwayReport().hits),0)
    await tap('passRanks')
    assert.equal(await page.locator('#descentScope').inputValue(),'all')
    assert(await page.locator('#descentScope').isEnabled())
    await page.waitForFunction(()=>document.querySelector('#descentBoard footer').textContent.includes('Global'))
    await page.locator('#descentScope').selectOption('local')
    assert.match(await page.locator('#descentBoard footer').innerText(),/on this device/i)
    assert(requests.includes('/records-v1/'+(direction===1?'descent2':'ascent2')+'/clear/standard/'+(8+i)+'/layout2'))
    await tap('leaveDescent')
    await tap('pause')
    await tap('home')
    await page.waitForFunction(()=>highwayReport().phase==='menu')
    console.log(name+': '+(direction===1?'downhill':'uphill')+', touch driving, versioned Global board and separate Local PB')
  }
  assert(!requests.some(path=>/records-v1\/(descent|ascent)2\/[^/]+\/[^/]+\/(8|9|10)$/.test(path)),
    'never read a bare, unversioned board for a rebuilt road')
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
