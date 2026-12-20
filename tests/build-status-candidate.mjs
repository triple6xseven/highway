import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {chromium} from 'playwright'

// Exercise the real menu component with DOM and browser events; hold the
// worker lifecycle under test control. offline-update.mjs uses real workers.
const source=await readFile(new URL('../src/build-status.js',import.meta.url),'utf8')
const style=await readFile(new URL('../src/build-status.css',import.meta.url),'utf8')
const markup=`<!doctype html><meta charset="UTF-8"><link rel="stylesheet" href="/build-status.css">
<div id="menu"><button id="start">Drive</button><button id="alreadyInert" inert>Locked</button></div>
<script type="module">
import {installBuildStatus} from '/build-status.js'
const sw=new EventTarget(),reg=new EventTarget(),controller={state:'activated'}
sw.controller=controller
Object.defineProperty(navigator,'serviceWorker',{value:sw})
const view=installBuildStatus(document.querySelector('#menu'))
view.show(true)
const replies=[]
class TestChannel {
  constructor(){
    const port1={close(){}}
    this.port1=port1
    this.port2={enqueue:data=>()=>port1.onmessage?.({data})}
  }
}
window.MessageChannel=TestChannel
function wait(){
  const worker=Object.assign(new EventTarget(),{state:'installed',postMessage(_,ports){replies.push(ports[0].enqueue)}})
  const before=reg.waiting
  reg.waiting=worker
  if(before){
    before.state='redundant'
    before.dispatchEvent(new Event('statechange'))
  }
  view.setRegistration(reg)
}
window.testUpdate={
  wait,
  reply(i,data){replies[i](data)()},
}
wait()
</script>`
const server=createServer((req,res)=>{
  if(req.url==='/build-status.js')
    return res.writeHead(200,{'Content-Type':'text/javascript'}).end(source.replace("import './build-status.css'",''))
  if(req.url==='/build-status.css')return res.writeHead(200,{'Content-Type':'text/css'}).end(style)
  res.writeHead(200,{'Content-Type':'text/html'}).end(markup)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port
let browser
try{
  browser=await chromium.launch()
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort())
  await page.goto(url)
  const button=page.locator('#buildStatus')
  const text=()=>button.locator('span').textContent()
  const reply=(i,data)=>page.evaluate(([i,data])=>testUpdate.reply(i,data),[i,data])
  const swap=()=>page.evaluate(()=>testUpdate.wait())
  await button.waitFor({state:'visible'})
  assert.equal(await text(),'Tap to update')
  await button.click()
  assert.equal(await text(),'Updating…')
  assert(await page.locator('#start').evaluate(node=>node.inert))
  await reply(0,'other-windows')
  assert.match(await text(),/Close other game tabs/)
  assert(await button.isEnabled())
  assert(!(await page.locator('#start').evaluate(node=>node.inert)))

  await swap()
  assert.equal(await text(),'Tap to update','A previous worker’s retry message must not label a fresh release')
  await button.click()
  await swap()
  assert.equal(await text(),'Tap to update','A replaced worker must release the menu and not keep Updating…')
  assert(await button.isEnabled())
  await button.click()
  await reply(1,'failed')
  assert.equal(await text(),'Updating…','An already queued result cannot retry or unlock the new attempt')
  assert(await page.locator('#start').evaluate(node=>node.inert))
  await reply(2,'failed')
  assert.match(await text(),/Update paused/)
  assert(await page.locator('#alreadyInert').evaluate(node=>node.inert))
  assert(!(await page.locator('#start').evaluate(node=>node.inert)))
  assert.deepEqual(errors,[])
  console.log('Update menu: candidate-specific feedback, replacement unlock and stale reply isolation passed.')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.close(resolve))
}
