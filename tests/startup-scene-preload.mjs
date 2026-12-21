// Run after npm run build. A cold browser must fetch the menu scene inputs
// before entry evaluation, then reuse the responses when the game starts.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const keys=['zxc.webp','islands.glb','road.wasm']
const hits=new Map(keys.map(key=>[key,0]))
const statuses=new Map(keys.map(key=>[key,[]]))
let release
const gate=new Promise(resolve=>{release=resolve})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',
  build:{outDir:process.env.STARTUP_DIST||'dist'},
  preview:{host:'127.0.0.1',port:0},
  plugins:[{name:'hold-entry',configurePreviewServer(server){
    server.middlewares.use((req,res,next)=>{
      const key=new URL(req.url,'http://127.0.0.1').pathname.split('/').pop()
      if(hits.has(key)){
        hits.set(key,hits.get(key)+1)
        res.on('finish',()=>statuses.get(key).push(res.statusCode))
      }
      if(/^index-[\w-]+\.js$/.test(key))gate.then(next)
      else next()
    })
  }}]})
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--no-proxy-server',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:640,height:360}})
  await context.routeWebSocket('**/*',ws=>ws.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true}))
  })
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'commit'})
  await page.waitForFunction(()=>document.readyState!=='loading')
  const baseline=process.argv.includes('--expect-baseline')
  if(!baseline){
    await page.waitForFunction(keys=>keys.every(key=>performance.getEntriesByName(
      new URL(key,document.baseURI).href,'resource').some(r=>r.initiatorType==='link')),keys)
  }
  const early=Object.fromEntries(hits)
  for(const key of keys)assert.equal(early[key],baseline?0:1,'before entry: '+key)
  release()
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  assert.deepEqual(errors,[])
  const total=Object.fromEntries(hits)
  for(const key of keys)assert.equal(total[key],baseline&&key==='zxc.webp'?2:1,'network requests: '+key)
  console.log(JSON.stringify({early,total,statuses:Object.fromEntries(statuses),menuRendered:true}))
}finally{release();await browser?.close();await server.close()}
