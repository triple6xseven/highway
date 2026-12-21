import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

// Render actual cockpit artwork with the same input on either side of parking.
// Counts RGBA backing-store pixels, not browser process RSS.
const modules=new Set(['/cockpit.js','/emerald.js','/steering-pose.js'])
const server=createServer(async(req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset=utf-8>')}
  else if(modules.has(req.url)){
    res.writeHead(200,{'Content-Type':'text/javascript'})
    res.end(await readFile(new URL('../src'+req.url,import.meta.url)))
  }else{res.writeHead(404);res.end()}
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:'+server.address().port)
  const rows=await page.evaluate(async()=>{
    const {createCockpit}=await import('/cockpit.js'),rows=[]
    const player={boost:.2,brake:.3,slip:.04,tank:.63,steer:.12}
    for(const emerald of [false,true]){
      for(const [w,h] of [[896,414],[414,896]]){
        const layers=[document.createElement('canvas')],make=document.createElement.bind(document)
        // Capture the owner's three private layers, not document-wide HUDs.
        document.createElement=function(...args){
          const el=make(...args)
          if(args[0]==='canvas')layers.push(el)
          return el
        }
        let cockpit
        try{
          cockpit=createCockpit(layers[0],{side:'left',clean:false,project:(...v)=>v.at(-1)})
        }finally{document.createElement=make}
        const active=emerald?layers:layers.slice(0,3)
        const dims=()=>active.map(c=>[c.width,c.height])
        const draw=()=>{
          cockpit.resize(w,h,1.65,'ultra')
          cockpit.draw(.2,127,6730,3,.03,-.01,emerald,player,{yaw:.13,pitch:-.08})
        }
        const rgba=()=>{
          const c=layers[0],bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data
          if(!bytes.some(v=>v!==0))throw Error('Empty cockpit')
          return bytes
        }
        draw()
        const before=dims(),original=rgba()
        for(let i=0;i<2;i++){
          cockpit.release()
          cockpit.release()
          if(!dims().every(([w,h])=>w===1&&h===1))throw Error('Retained backing')
          draw()
          if(JSON.stringify(dims())!==JSON.stringify(before))throw Error('Wrong backing restored')
          const after=rgba()
          if(original.length!==after.length||!original.every((v,k)=>v===after[k]))throw Error('Changed artwork')
        }
        rows.push({emerald,w,h,before,rgbaBefore:before.reduce((n,[x,y])=>n+4*x*y,0),rgbaParked:4*active.length})
      }
    }
    return rows
  })
  assert.equal(rows.length,4)
  console.log(JSON.stringify(rows))
}finally{await browser?.close();await new Promise(ok=>server.close(ok))}
