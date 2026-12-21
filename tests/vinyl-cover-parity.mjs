import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
const server=createServer(async(req,res)=>{
  if(req.url==='/vinyl.js'){res.writeHead(200,{'content-type':'text/javascript'});res.end(await readFile(new URL('../src/vinyl.js',import.meta.url)))}
  else res.end('<!doctype html>')
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-accelerated-2d-canvas']})
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:'+server.address().port)
  const result=await page.evaluate(async()=>{
    const {liveries,canvasSheet,paintSheet,paintLeftCover}=await import('/vinyl.js')
    const full=canvasSheet(),left=document.createElement('canvas')
    left.width=512;left.height=128
    const a=full.getContext('2d',{willReadFrequently:true}),b=left.getContext('2d',{willReadFrequently:true})
    let samples=0
    for(const livery of liveries){
      paintSheet(full,livery.layers);paintLeftCover(left,livery.layers)
      const x=a.getImageData(0,0,512,128).data,y=b.getImageData(0,0,512,128).data
      if(!x.some(v=>v))throw Error(livery.name+': empty')
      const mismatch=x.findIndex((v,i)=>v!==y[i])
      if(mismatch>=0)throw Error(livery.name+': mismatch at '+mismatch+': '+x[mismatch]+'/'+y[mismatch])
      samples+=x.byteLength
    }
    const layers=liveries.flatMap(l=>l.layers)
    return {designs:liveries.length,samples,old:layers.reduce((v,r)=>v+(r[1]===0?2:1),0),selected:layers.filter(r=>r[1]<2).length}
  })
  assert.equal(result.designs,24)
  console.log(result)
}finally{await browser?.close();await new Promise(ok=>server.close(ok))}
