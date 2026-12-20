// npm run build, then node tests/ramanchik-garage.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:320,height:568},
    deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key)){
      const tunes=[]
      tunes[31]={paint:4,rim:2,stripe:true}
      localStorage.setItem(key,JSON.stringify({variant:31,tunes,quickMode:'solo',
        quality:'eco',muted:true,view:'chase',handling:'sport',weather:'clear'}))
    }
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const displayName='TAXI RAMANCHIK'
  const taxi=el('catalog').getByRole('button',{name:displayName,exact:true})
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function catalog(){
    await tap('browseCars')
    await taxi.scrollIntoViewIfNeeded()
    assert.equal(await taxi.getAttribute('aria-description'),'Taxi · RWD')
    assert.equal(await taxi.locator('b').textContent(),displayName)
    assert.equal(await taxi.locator('small').textContent(),'33 · Taxi · RWD')
    const bounds=await taxi.evaluate(card=>{
      const r=card.getBoundingClientRect(),scroll=card.parentElement.getBoundingClientRect()
      const inside=(inner,outer)=>inner.left>=outer.left-.6&&inner.right<=outer.right+.6&&
        inner.top>=outer.top-.6&&inner.bottom<=outer.bottom+.6
      const children=[...card.children].map(node=>{
        const text=document.createRange()
        text.selectNodeContents(node)
        return inside(text.getBoundingClientRect(),r)
      })
      return {children,visible:inside(r,scroll),target:r.height,
        hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===card}
    })
    assert.deepEqual(bounds.children,[true,true],'New Taxi subtitle and exact name fit the catalog card')
    assert(bounds.target>=42&&bounds.visible&&bounds.hit,JSON.stringify(bounds))
  }
  async function nameFits(){
    await page.waitForFunction(name=>document.getElementById('model')?.textContent===name,displayName)
    assert.match(await el('handling').textContent(),/taxi.*RWD/i)
    assert(await el('model').evaluate(node=>{
      const text=document.createRange()
      text.selectNodeContents(node)
      const r=text.getBoundingClientRect(),outer=node.parentElement.getBoundingClientRect()
      return r.left>=outer.left-2&&r.right<=outer.right+2
    }),'No horizontal title clipping in the selected-car chooser')
  }
  const prefs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  await page.goto(url)
  await ready()
  await tap('openGarage')
  assert.equal(await el('model').textContent(),'ZXC mobile')
  const existing=(await prefs()).tunes.slice(0,32)
  await catalog()
  await taxi.tap()
  await nameFits()
  await tap('garageSpecs')
  const figures=el('specPanel').locator('.carFacts b')
  assert.deepEqual((await figures.allTextContents()).slice(0,5),['7.37 s','237 km/h','40.5 m','244 hp','1640 kg'])

  await page.setViewportSize({width:896,height:414})
  await nameFits()
  await catalog()
  assert.equal(await taxi.getAttribute('aria-pressed'),'true')
  await taxi.tap()
  await tap('garageFinish')
  assert.equal(await el('paints').getByRole('button',{name:'Solar paint'}).getAttribute('aria-pressed'),'true')
  assert.equal(await el('wheels').getByRole('button',{name:'Graphite rim'}).getAttribute('aria-pressed'),'true')
  async function menuNameFits(){
    const title=el('openGarage').locator('b')
    assert.equal(await title.textContent(),displayName)
    assert(await title.evaluate(node=>{
      const text=document.createRange()
      text.selectNodeContents(node)
      const outer=node.closest('button').getBoundingClientRect()
      return [...text.getClientRects()].some(r=>r.width>0)&&[...text.getClientRects()].every(r=>
        r.left>=outer.left-.6&&r.right<=outer.right+.6&&r.top>=outer.top-.6&&r.bottom<=outer.bottom+.6)
    }),'No clipping on the main-menu Garage label')
  }
  await tap('select')
  await menuNameFits()
  await page.reload()
  await ready()
  await menuNameFits()
  const saved=await prefs()
  assert.equal(saved.variant,32)
  assert.deepEqual(saved.tunes.slice(0,32),existing)
  await page.setViewportSize({width:320,height:568})
  await menuNameFits()
  await page.setViewportSize({width:896,height:414})

  const drive=!process.argv.includes('--garage-only')
  if(drive){
    await tap('city')
    await page.waitForFunction(()=>{
      const r=highwayReport()
      return r.phase==='drive'&&!!r.city&&r.variant===32&&r.setup?.name==='RAMANCHIK'
    })
    const initial=await page.evaluate(()=>highwayReport().metres)
    const gas=await el('gas').boundingBox()
    assert(gas&&gas.width>0&&gas.height>0)
    const cdp=await context.newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]})
    try{
      await page.waitForFunction(before=>{
        const r=highwayReport()
        return r.phase==='drive'&&r.variant===32&&r.setup?.name==='RAMANCHIK'&&r.speed>3&&r.metres>before+1
      },initial)
    }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  assert.deepEqual(errors,[])
  console.log('RAMANCHIK: visible Catalog/Specs on 320×568 and 896×414, original garage saves intact, selection persists'+
    (drive?', and City touch throttle moves the actual taxi':''))
}finally{
  await browser?.close()
  await server.close()
}
