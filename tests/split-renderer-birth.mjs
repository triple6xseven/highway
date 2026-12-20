// Build the production bundle, then run this local browser lifecycle check.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']})
  const context=await browser.newContext({viewport:{width:1000,height:640},serviceWorkers:'block'})
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'eco',muted:true,quickMode:'solo'}))
    const getContext=HTMLCanvasElement.prototype.getContext
    const contexts=[]
    window.renderers=()=>contexts.map(({canvas,gl})=>({main:canvas.id==='canvas',lost:gl.isContextLost()}))
    HTMLCanvasElement.prototype.getContext=function(...args){
      const gl=getContext.apply(this,args)
      if(args[0]==='webgl2'&&gl&&!contexts.some(item=>item.gl===gl))contexts.push({canvas:this,gl})
      return gl
    }
  })
  let failRoad=false
  await context.route('**/*',async route=>{
    const {origin:requestOrigin,pathname}=new URL(route.request().url())
    if(requestOrigin!==origin)return route.abort('blockedbyclient')
    if(failRoad&&pathname.endsWith('/road.wasm')){
      failRoad=false
      await route.abort('failed')
      return
    }
    await route.continue()
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  const page=await context.newPage()
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const select=selector=>page.locator(selector)
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  const mainContext={main:true,lost:false}
  const secondaryContext={main:false,lost:true}
  const renderers=()=>page.evaluate(()=>window.renderers())
  assert.deepEqual(await renderers(),[mainContext])
  console.log('Main menu renderer ready')

  const failed=[]
  for(let i=0;i<2;i++){
    failRoad=true
    await Promise.all([
      page.waitForEvent('requestfailed',{predicate:req=>new URL(req.url()).pathname.endsWith('/road.wasm')}),
      select('#splitStart').click()
    ])
    await select('#twoUp').waitFor({state:'detached'})
    failed.push(await renderers())
    console.log('Recovered main menu on asset failure',i+1,failed.at(-1))
  }
  await select('#splitStart').click()
  await select('#twoUp[data-phase="setup"]').waitFor()
  const healthy=await renderers()
  assert.deepEqual(healthy.at(-1),{main:false,lost:false},'Retry opens a separate live renderer')
  assert.equal(healthy.length,4,'The main view and all three attempted split renderers were observed')
  assert.equal(await select('#twoUp .seatLabel').count(),2)
  await select('#duoBack').click()
  await select('#twoUp').waitFor({state:'detached'})
  const closed=await renderers()
  assert.deepEqual(closed.at(-1),secondaryContext,'Normal close synchronously releases the secondary context')
  assert.deepEqual(closed[0],mainContext,'Returning from split never loses the menu renderer')
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({failed,healthy,closed}))
  assert.deepEqual(failed,[[mainContext,secondaryContext],[mainContext,secondaryContext,secondaryContext]],
    'Failed startup must release its secondary WebGL context before reaching the recovered main menu')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
