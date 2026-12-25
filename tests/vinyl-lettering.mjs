import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

// Exercise the actual editor, storage and vector decoder; no GPU/garage scene required.
const modules=new Set(['vinyl','vinyl-lab','vinyl-book','dialog-session','paint'].map(n=>'/src/'+n+'.js'))
const server=createServer(async(req,res)=>{
  if(modules.has(req.url)){
    res.writeHead(200,{'content-type':'text/javascript'})
    res.end(await readFile(new URL('..'+req.url,import.meta.url)))
  }else if(req.url==='/'){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8'})
    res.end('<!doctype html><main id="garage"><button id="garageVinyl">Open studio</button></main>')
  }else{res.writeHead(404);res.end()}
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-accelerated-2d-canvas']})
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:'+server.address().port)
  const open=()=>page.evaluate(async()=>{
    const {vinylLab}=await import('/src/vinyl-lab.js')
    const variant=7,tune={paint:0,ink:localStorage.getItem('test.ink')}
    const edit=vinylLab({variant,tunes:{[variant]:tune}},{},()=>{},()=>localStorage.setItem('test.ink',tune.ink))
    edit()
  })
  await open()
  await page.getByRole('button',{name:'+ Sticker',exact:true}).click()
  await page.getByRole('button',{name:'СЕЛА ДАЛА',exact:true}).click()
  await page.getByRole('button',{name:'Apply',exact:true}).click()
  await page.reload()
  await open()
  assert.equal(await page.locator('[data-do=kind]').textContent(),'СЕЛА ДАЛА')
  const result=await page.evaluate(async()=>{
    const {readDesign,printWire,fromWire}=await import('/src/vinyl-book.js')
    const {canvasSheet}=await import('/src/vinyl.js')
    const layers=readDesign(7,localStorage.getItem('test.ink'))
    const left=0,right=128
    const pixels=(canvas,y)=>canvas.getContext('2d').getImageData(0,y,512,128).data
    const bytesEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
    const original=canvasSheet(layers),restored=fromWire(printWire(layers),true)
    const a=pixels(original,left),b=pixels(original,right)
    const colored=p=>p.reduce((sum,v,i)=>sum+(i%4===3&&v>0?1:0),0)
    return {layers,ink:colored(a),readableBoth:bytesEqual(a,b),identicalLAN:bytesEqual(a,pixels(restored,left))&&bytesEqual(b,pixels(restored,right))}
  })
  assert.deepEqual(result.layers,[[27,0,500,610,52,0,0xfdf6ee]])
  assert.ok(result.ink>1000,'nonempty die-cut art')
  assert.ok(result.readableBoth,'right-side lettering must not be backwards')
  assert.ok(result.identicalLAN,'received vector art must match')
  console.log(result)
}finally{await browser?.close();await new Promise(ok=>server.close(ok))}
