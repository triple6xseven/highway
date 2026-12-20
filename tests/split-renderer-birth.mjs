// Build the production bundle, then run this local browser lifecycle check.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const late=process.argv.includes('--late')
// Keep a valid GLB container, geometry and JSON; only the semantic mesh ID is wrong.
const broken=await readFile(new URL('../dist/islands.glb',import.meta.url))
const end=20+broken.readUInt32LE(12)
const name=broken.indexOf('"name":"Palm"',20)
assert(name>=20&&name<end,'The shipped GLB must contain its Palm node')
broken.write('Pelm',name+8,'ascii')
const nodes=JSON.parse(broken.subarray(20,end).toString()).nodes
assert(nodes.some(n=>n.name==='Pelm')&&!nodes.some(n=>n.name==='Palm'))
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
    const add=window.addEventListener,resize=[],lateObservers=[]
    const Resize=window.ResizeObserver
    window.addEventListener=function(type,fn,options){
      if(type==='resize'&&options?.signal)resize.push(options.signal)
      return add.call(this,type,fn,options)
    }
    window.ResizeObserver=class extends Resize{
      observe(target){
        super.observe(target)
        if(window.failWorldObserver&&target instanceof HTMLCanvasElement&&target.id!=='canvas'){
          window.failWorldObserver=false
          lateObservers.push(this)
          throw new Error('Injected observer registration failure')
        }
      }
      disconnect(){this.disconnected=true;super.disconnect()}
    }
    window.worldRegistrations=()=>({resize:resize.map(s=>s.aborted),observers:lateObservers.map(o=>!!o.disconnected)})
    const contexts=[]
    window.renderers=()=>contexts.map(({canvas,gl})=>({main:canvas.id==='canvas',lost:gl.isContextLost()}))
    HTMLCanvasElement.prototype.getContext=function(...args){
      const gl=getContext.apply(this,args)
      if(args[0]==='webgl2'&&gl&&!contexts.some(item=>item.gl===gl))contexts.push({canvas:this,gl})
      return gl
    }
  })
  let failure=null
  await context.route('**/*',async route=>{
    const {origin:requestOrigin,pathname}=new URL(route.request().url())
    if(requestOrigin!==origin)return route.abort('blockedbyclient')
    if(failure==='network'&&pathname.endsWith('/road.wasm')){
      failure=null
      await route.abort('failed')
      return
    }
    if(failure==='semantic'&&pathname.endsWith('/islands.glb')){
      failure=null
      await route.fulfill({status:200,body:broken,contentType:'model/gltf-binary'})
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

  const failed=[],messages=[]
  const faults=late?['late']:['network','semantic']
  for(const kind of faults){
    failure=kind
    if(kind==='late')await page.evaluate(()=>{window.failWorldObserver=true})
    const [warning]=await Promise.all([
      page.waitForEvent('console',{predicate:m=>m.text().startsWith('Split screen unavailable')}),
      select('#splitStart').click()
    ])
    await select('#twoUp').waitFor({state:'detached'})
    failed.push(await renderers())
    messages.push(warning.text().split('\n')[0])
    console.log('Recovered main menu on '+kind+' failure',failed.at(-1),messages.at(-1))
  }
  if(late)assert.deepEqual(await page.evaluate(()=>window.worldRegistrations()),{resize:[false,true],observers:[true]},
    'Failed assembly must disconnect its observer and abort its own listeners')
  await select('#splitStart').click()
  await select('#twoUp[data-phase="setup"]').waitFor()
  const healthy=await renderers()
  assert.deepEqual(healthy.at(-1),{main:false,lost:false},'Retry opens a separate live renderer')
  assert.equal(healthy.length,faults.length+2,'The main view and all attempted split renderers were observed')
  assert.equal(await select('#twoUp .seatLabel').count(),2)
  await select('#duoBack').click()
  await select('#twoUp').waitFor({state:'detached'})
  const closed=await renderers()
  assert.deepEqual(closed.at(-1),secondaryContext,'Normal close synchronously releases the secondary context')
  assert.deepEqual(closed[0],mainContext,'Returning from split never loses the menu renderer')
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({failed,healthy,closed}))
  assert.deepEqual(failed,faults.map((_,i)=>[mainContext,...Array(i+1).fill(secondaryContext)]),
    'Failed startup must release its secondary WebGL context before reaching the recovered main menu')
  if(!late)assert.match(messages[1],/Invalid islands\.glb: Palm must be a vertex-colored mesh/)
}finally{
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
