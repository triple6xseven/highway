// Build first; this drives the packaged /highway/ entry point, not a mock HUD.
// Both real practice packs are held independently. No calls go to a live board.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {saveLocalPassGhost} from '../src/local-pass-ghost.js'
import {passStorageKey} from '../src/mountain-contract.js'
import {carAt} from '../src/city/record-identity.js'
import {validFinish} from '../src/pass-standings.js'

const root=process.env.HIGHWAY_TEST_ROOT??fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  const bundle=await readFile(new URL('../public/solo-paces.hwg',import.meta.url))
  const film=bundle.subarray(bundle.readUInt32BE(4),bundle.readUInt32BE(8))
  const name='Transition QA',row={name,car:carAt(film[6]),handling:'sport',time:film.readUInt32BE(8),drift:film.readUInt32BE(12)}
  const fixtures=new Map(),storage={getItem:k=>fixtures.get(k),setItem:(k,v)=>fixtures.set(k,v)}
  assert(saveLocalPassGhost({city:false,index:0,direction:1,forecast:'clear',division:'standard'},
    row,film,['time','drift'],storage))
  const setRecord=(kind,index,entry,old=false)=>{
    assert.deepEqual(validFinish(entry,'standard'),entry,'invalid fixture finish')
    fixtures.set(passStorageKey(kind,'all','standard',index,old),
      JSON.stringify({time:[entry],drift:entry.drift>0?[entry]:[]}))
  }
  setRecord('descent2',0,row)
  setRecord('descent2',14,{...row,name:'Orbital local',time:105000,drift:0})
  setRecord('descent2',14,{...row,name:'Orbital Old',time:98000,drift:0},true)
  const garageSetups={0:{'000000000000000000aaaaaa':{name:'Night run',tuning:{version:2,preset:'grip',parts:{compound:'sport'}}}}}
  const keys=[...fixtures],pending=new Map(),requests=[],errors=[]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const viewport={width:896,height:414}
  const context=await browser.newContext({...phone,screen:viewport,viewport,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url())
    if(u.origin!==origin||req.method()!=='GET'){requests.push([req.method(),u.pathname]);return route.abort()}
    const path=u.pathname.split('/').pop()
    if(['solo-paces.hwg','solo-extra-paces.hwg'].includes(path)){
      const hold=pending.get(path)
      if(!hold)throw Error('Missing fixture for '+path)
      hold.seen++
      return hold.until.then(()=>route.continue())
    }
    return route.continue()
  })
  for(const path of ['solo-paces.hwg','solo-extra-paces.hwg']){
    let release
    const until=new Promise(resolve=>{release=resolve})
    pending.set(path,{release,until,seen:0})
  }
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(({name,keys,garageSetups})=>{
    // Count only actual copies of fetched pack buffers, not scene or save allocations.
    const raw=new WeakMap(),read=Response.prototype.arrayBuffer,slice=ArrayBuffer.prototype.slice
    window.fixturePracticeCopies={}
    Response.prototype.arrayBuffer=async function(...args){
      const b=await read.apply(this,args),name=new URL(this.url||location.href).pathname.split('/').pop()
      if(name==='solo-paces.hwg'||name==='solo-extra-paces.hwg')raw.set(b,name)
      return b
    }
    ArrayBuffer.prototype.slice=function(a,b){
      const name=raw.get(this)
      if(name){
        const copies=window.fixturePracticeCopies[name]??=[]
        copies.push(b-a)
      }
      return slice.apply(this,arguments)
    }
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({garageSetups,quickMode:'solo',nick:name,
      muted:true,quality:'eco',handling:'sport',control:'touch',showLeader:true,raceReflex:false,
      graphics:{adaptiveQuality:false,target:'30',resolution:60,aa:'none',effects:'off',shadows:'off'}}))
    for(const [key,value] of keys)localStorage.setItem(key,value)
  },{name,keys,garageSetups})
  const page=await context.newPage()
  page.setDefaultTimeout(75000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  const el=id=>page.locator('#'+id)
  const badge=()=>el('passGhost').locator('small').textContent()
  const run=index=>wait(index=>{const r=highwayReport()
    return r.phase==='drive'&&r.descent?.index===index&&r.descent.direction===1
  },index)
  const enter=async id=>{
    await el('downhill').tap()
    await page.locator('#summits nav [data-side="1"]').tap()
    await page.locator('#summits [data-route-id="'+id+'"]').tap()
  }
  const receive=async path=>{
    const response=page.waitForResponse(r=>r.url().endsWith('/'+path))
    assert.equal(pending.get(path).seen,1,'expected one held fetch: '+path)
    pending.get(path).release()
    assert.equal((await response).status(),200)
  }
  const saved=()=>page.evaluate(keys=>({
    keys:keys.map(([key])=>[key,localStorage.getItem(key)]),
    garageSetups:JSON.parse(localStorage.getItem('highway.afterglow.v1')).garageSetups
  }),keys)
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  assert.deepEqual(await saved(),{keys,garageSetups})
  await enter('canyon')
  await run(0)
  assert.equal(pending.get('solo-paces.hwg').seen,1)
  console.log('A mounted; A practice request still held',JSON.stringify({badge:await badge(),pb:await el('descentChip').innerText()}))
  await el('passRanks').tap()
  assert.match(await page.locator('#descentBoard ol').innerText(),/Transition QA/)
  assert(await el('watchPersonal').isVisible(),'A personal replay is not eligible even on its own board')
  await el('leaveDescent').tap()
  await el('pause').tap()
  await wait(()=>highwayReport().phase==='pause')
  assert.equal(await page.evaluate(()=>highwayReport().descent.index),0,'manual pause must retain the current run')
  await el('home').tap()
  await wait(()=>highwayReport().phase==='menu')
  const menuRun=await page.evaluate(()=>highwayReport().descent)
  for(const id of ['descentChip','passRanks','passGhost','restartClimb','descentBoard']){
    assert(await el(id).isHidden(),'retired HUD/control still visible: '+id)
  }
  assert.deepEqual(await saved(),{keys,garageSetups})
  await enter('ridge14')
  await run(14)
  assert.equal(await badge(),'On','A personal PB leaked into B before its own practice returned')
  await receive('solo-extra-paces.hwg')
  console.log('B practice response released')
  await wait(()=>document.querySelector('#passGhost small').textContent.includes('Time'))
  const bBadge=await badge()
  await receive('solo-paces.hwg')
  // Let fetch decode/adoption, paint and several simulation frames complete.
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
  await run(14)
  assert.equal(await badge(),bBadge,'late A load replaced B ghost status')
  console.log('B practice loaded before stale A; current HUD and simulation still owned by B')
  await el('passRanks').tap()
  assert.match(await el('descentTitle').innerText(),/Orbital/i)
  const rows=page.locator('#descentBoard ol')
  assert.match(await rows.innerText(),/Orbital local.*1:45\.000/s)
  assert(!await el('watchPersonal').isVisible(),'A replay offered on B')
  await el('descentScope').selectOption('layout')
  assert.match(await rows.innerText(),/Orbital Old.*1:38\.000/s)
  assert(!await rows.getByText('Orbital local',{exact:true}).count())
  assert.deepEqual(await saved(),{keys,garageSetups})
  assert(!requests.some(([method,path])=>method==='POST'||path.includes('/records-v1/')),JSON.stringify(requests))
  assert.deepEqual(errors,[])
  const staleCopies=await page.evaluate(()=>fixturePracticeCopies['solo-paces.hwg']??[])
  console.log('menu run and late copied bytes',JSON.stringify({menuRun,staleCopies}))
  assert.equal(menuRun,null,'the menu still owns the old ride and its pass recorder')
  assert.deepEqual(staleCopies,[],'the departed route copied and validated fallbacks during the next ride')
  assert.equal(await page.evaluate(()=>fixturePracticeCopies['solo-extra-paces.hwg'].length),2,'the active route needs both fallback lines')
  // Re-enter the previous road: the skipped read did not poison the board cache.
  await el('leaveDescent').tap()
  await el('pause').tap();await el('home').tap()
  await wait(()=>highwayReport().phase==='menu')
  await el('downhill').tap()
  await wait(()=>fixturePracticeCopies['solo-paces.hwg']?.length===2) // the active chooser warms verified model IDs
  await page.locator('#summits nav [data-side="1"]').tap()
  await page.locator('#summits [data-route-id="canyon"]').tap();await run(0)
  await wait(()=>fixturePracticeCopies['solo-paces.hwg'].length===4) // the new board acquires its own sampleable lines
  assert.equal(pending.get('solo-paces.hwg').seen,1,'return should use the existing raw pack')
  assert.deepEqual(await saved(),{keys,garageSetups})
  console.log('PASS 896×414 A → menu → B, out-of-order practice, personal replay eligibility, current/previous layout and garage library unchanged')
}finally{await browser?.close();await server.close()}
