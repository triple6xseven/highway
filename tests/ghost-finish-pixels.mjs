// Offline integration gate: synthetic garage art, actual Three material,
// actual sampled pass-ghost slot. No public game pages or record services.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const cache=await mkdtemp(join(tmpdir(),'ghost-finish-vite-'))
const server=await createServer({cacheDir:cache,logLevel:'error',server:{host:'127.0.0.1',port:0}})
let browser
try{
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,
    args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(origin+'/')?r.abort():r.request().url()===origin+'/fixture'?
    r.fulfill({contentType:'text/html',body:'<div id=hud></div>'}):r.continue())
  await page.goto(origin+'/fixture')
  const proof=await page.evaluate(async ()=>(await import('/tests/ghost-finish-render.js')).finishFrameProof())
  assert.deepEqual(errors,[])
  assert(proof.bodyPixels>100&&proof.decalPixels>10&&proof.jetPixels>10,JSON.stringify(proof))
  assert.equal(proof.restoredPixels,0);assert.deepEqual(proof.ink,[0,1,0])
  assert(proof.boostDraws>proof.idleDraws)
  console.log(proof)
}finally{await browser?.close();await server.close();await rm(cache,{force:true,recursive:true})}
