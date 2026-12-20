
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import inbox from '../diagnostics/worker.js'
import {storage} from './ride-fixture.js'
import {areas,columns,endpoint,limit,modes,spikeColumns,summaryColumns,version} from '../diagnostics/format.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',preview:{host:'127.0.0.1',port:0,open:false}})
const db=storage()
let browser
try{
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']
  })
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,serviceWorkers:'block'})
  const bodies=[]
  const cors={
    'access-control-allow-origin':new URL(url).origin,
    'access-control-allow-methods':'POST',
    'access-control-allow-headers':'Content-Type'
  }
  await context.route('**/*',async route=>{
    const req=route.request()
    if(req.url().startsWith(url))return route.continue()
    if(req.url()!==endpoint)return route.abort()
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors})
    assert.equal(req.method(),'POST')
    const body=req.postData()
    bodies.push(body)
    const result=await inbox.fetch(new Request(endpoint,{method:'POST',headers:{
      'Origin':'https://triple6xseven.github.io','Content-Type':req.headers()['content-type'],
      'Content-Length':String(Buffer.byteLength(body))
    },body}),{RIDES:db})
    // Simulate losing the acknowledgement after storage, not merely a
    // request that never reached the inbox.
    return route.fulfill({status:bodies.length===1&&result.ok?503:result.status,headers:cors,json:await result.json()})
  })
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    window.diagnosticsOnline=true
    Object.defineProperty(navigator,'onLine',{get:()=>window.diagnosticsOnline})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      muted:true,quickMode:'solo',nick:'PrivateNick',quality:'eco',variant:0
    }))
  })
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  const message=(part)=>page.waitForFunction(text=>
    document.querySelector('#serverRideStatus').textContent.includes(text),part)
  const unlock=async()=>{
    for(let i=0;i<9;i++)await tap('helpTab')
    assert(await el('serverRide').isHidden())
    await tap('helpTab')
    assert(await el('serverRide').isVisible())
  }

  await page.goto(url)
  await ready()
  await tap('settings')
  await unlock()
  assert.equal(await el('serverRecord').getAttribute('aria-pressed'),'false')
  assert(await el('serverSend').isDisabled())
  await tap('serverRecord')
  assert.equal(await el('serverRecord').getAttribute('aria-pressed'),'true')
  await tap('close')
  await tap('downhill')
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>highwayReport().descent?.elapsed>1100)
  await page.keyboard.up('w')
  await tap('pause')
  await tap('helpTab')
  await tap('serverRecord')
  await message('Ready to send')
  assert.equal(bodies.length,0,'Recording and stopping must not upload')

  await page.evaluate(()=>window.diagnosticsOnline=false)
  await tap('serverSend')
  await message('Offline')
  assert.equal(bodies.length,0,'Offline must not consume the unsent recording')
  await page.evaluate(()=>window.diagnosticsOnline=true)
  await tap('serverSend')
  await message('Upload failed')
  await tap('serverSend')
  await message('Log #1 saved')
  assert.equal(db.keys().length,1,'A lost acknowledgement must not store a second ride')
  assert.equal(bodies.length,2)
  assert.equal(bodies[0],bodies[1],'Retry must preserve the recording and its receipt')
  assert(!bodies[1].includes('PrivateNick'))
  assert(bodies[1].length<limit)
  const [meta,rows,spikes]=bodies[1].split('\n').map(line=>JSON.parse(line))
  assert.equal(meta[0],version)
  assert.equal(meta[3].length,summaryColumns.length)
  assert.equal(meta[3][summaryColumns.indexOf('platform')],1,'The iPhone profile should be identified as iOS')
  assert(meta[3][summaryColumns.indexOf('durationMs')]>1000)
  assert(rows.every(row=>row.length===columns.length))
  assert(spikes.every(row=>row.length===spikeColumns.length))
  assert(rows.some(row=>row[columns.indexOf('area')]===areas.indexOf('Foxfire Steps')&&
    row[columns.indexOf('mode')]===modes.indexOf('downhill')&&row[columns.indexOf('rendered')]>0))
  assert(await el('serverSend').isDisabled())

  await tap('serverRecord')
  await tap('serverRecord')
  await tap('serverDiscard')
  assert(await el('serverSend').isDisabled())
  assert.equal(bodies.length,2,'Discard must not upload')
  await page.reload()
  await ready()
  await tap('settings')
  await tap('helpTab')
  assert(await el('serverRide').isHidden())
  assert.deepEqual(errors,[])
  console.log('Mobile diagnostics: unlock, downhill samples, offline, retry, discard and reset verified')
}finally{
  db.close()
  await Promise.all([browser?.close(),server.close()])
}
