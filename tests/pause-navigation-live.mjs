// npm run build && node tests/pause-navigation-live.mjs (optional CHROMIUM_EXECUTABLE)
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {preferenceKey} from '../src/preferences.js'

const server=await preview({base:'/highway/',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:896,height:414},serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(key=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true}))
  },preferenceKey)
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>errors.push(String(e)))
  const click=id=>p.locator('#'+id).click()
  const phase=v=>p.waitForFunction(v=>window.highwayReport?.().phase===v,v)
  const start=async()=>{await click('arcade');await phase('drive');await click('pause');await phase('pause')}
  const check=async(id,offset)=>{
    assert.equal(await p.locator('#optionTabs [aria-selected=true]').getAttribute('id'),id)
    assert.equal(await p.locator('#optionBody').evaluate(el=>el.scrollTop),offset)
  }
  await p.goto(url);await phase('menu')
  await click('settings');await click('soundTab');await click('close')
  await start();await check('driveTab',0)
  await click('viewTab')
  const offset=await p.locator('#optionBody').evaluate(el=>{el.scrollTop=137;return el.scrollTop})
  assert.ok(offset>60,'the landscape fixture must actually scroll')
  await p.keyboard.press('ArrowLeft');await check('cameraTab',0)
  await p.keyboard.press('ArrowRight');await check('viewTab',offset)
  // Traverse twice in a single task. A stale restoration must neither write
  // into Drive nor replace a not-yet-restored position with zero.
  await p.evaluate(()=>{for(let i=0;i<2;i++)for(const id of ['resume','pause'])document.getElementById(id).click()})
  await phase('pause');await check('viewTab',offset)
  await click('home');await phase('menu')
  await click('settings');await phase('settings')
  assert.notEqual(await p.locator('#optionTabs [aria-selected=true]').getAttribute('id'),'viewTab')
  await click('controlsTab');await click('close');await start();await check('viewTab',offset)
  await p.reload();await phase('menu');await start();await check('driveTab',0)
  assert.deepEqual(errors,[])
  console.log('Pause restores the tab and '+offset+'px landscape scroll, survives rapid reopen and separate Settings, and resets on reload.')
}finally{await browser?.close();await server.close()}
