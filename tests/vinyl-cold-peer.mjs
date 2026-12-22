// node tests/vinyl-cold-peer.mjs /path/to/baseline-checkout
// Paired local peers, real software Canvas2D, no WebGL or public relay.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'

const root=fileURLToPath(new URL('../',import.meta.url)),before=resolve(process.argv[2]||'')
assert(process.argv[2],'Supply a clean baseline checkout')
const allowed=new Set(['src/vinyl.js','src/vinyl-book.js','src/vinyl-wire.js','src/print-material.js'])
const server=createServer(async(req,res)=>{
  const [,edition,...parts]=req.url.split('/'),path=parts.join('/')
  if(edition!=='old'&&edition!=='new'){res.writeHead(404).end();return}
  if(!path){res.setHeader('content-type','text/html');res.end('<script type="importmap">{"imports":{"three":"./three.module.js"}}</script>');return}
  const source=allowed.has(path)?join(edition==='old'?before:root,path):
    ['three.module.js','three.core.js'].includes(path)?join(root,'node_modules/three/build',path):null
  if(!source){res.writeHead(404).end();return}
  try{const js=await readFile(source);res.setHeader('content-type','application/javascript');res.end(js)}
  catch{res.writeHead(404).end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
  const origin='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--disable-accelerated-2d-canvas','--disable-dev-shm-usage']})
  const results=[]
  for(const edition of ['old','new']){
    const ctx=await browser.newContext(),p=await ctx.newPage()
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
    await p.goto(origin+'/'+edition+'/')
    const initial=await p.evaluate(async()=>{
      const {saveDesign,prints}=await import('./src/vinyl-book.js'),{canvasSheet}=await import('./src/vinyl.js')
      const layers=Array.from({length:192},(_,i)=>[i%16,i%6,(i*133)%1001,(i*141+103)%1001,8+(i*3)%94,i*7%271-135,(i*888191)%0xffffff])
      const master=canvasSheet(layers),id=saveDesign(2,layers,master)
      return {id,raw:prints.records.get(id),master:master.toDataURL(),stored:Object.keys(localStorage).filter(k=>k.startsWith('highway.vinyl.')).reduce((n,k)=>n+localStorage.getItem(k).length,0)}
    })
    await p.reload() // cold module state, same saved garage design
    const receipt=await p.evaluate(async({id,raw,master})=>{
      const {PrintLink}=await import('./src/vinyl-wire.js'),{PrintCache,fromWire,prints}=await import('./src/vinyl-book.js')
      const {printMaterial}=await import('./src/print-material.js')
      let reads=0,paintCalls=0
      const proto=CanvasRenderingContext2D.prototype,read=proto.getImageData,clear=proto.clearRect
      proto.getImageData=function(...a){reads++;return read.apply(this,a)}
      proto.clearRect=function(...a){paintCalls++;return clear.apply(this,a)}
      const stamps=[],byteCounts=[],readsPer=[],paintsPer=[]
      let remoteExact=true
      for(let i=0;i<15;i++){
        const receiverCache=new PrintCache(),receiver=new PrintLink(()=>{},receiverCache)
        const outbound=[],sender=new PrintLink((seat,packet)=>outbound.push(packet),new PrintCache())
        sender.local({variant:2,ink:id});receiver.driver(1,{ink:id},1)
        const start=performance.now(),pre=reads,full=paintCalls
        sender.receive({id,at:0},1,true,100)
        stamps.push(performance.now()-start)
        readsPer.push(reads-pre);paintsPer.push(paintCalls-full)
        for(let at=2304;at<raw.length;at+=2304)sender.receive({id,at},1,true,100+at)
        for(const packet of outbound)receiver.receive(packet,1,false)
        const received=receiverCache.records.get(id)
        remoteExact&&=received===raw&&outbound.map(p=>p.data).join('')===raw
        if(!i)remoteExact&&=fromWire(received,true).toDataURL()===fromWire(raw,true).toDataURL()
        byteCounts.push(outbound.length);receiver.clear();sender.clear()
      }
      const u={inked:{value:0},printMap:{value:null}},material=printMaterial(u,2)
      prints.records.clear()
      const start=reads
      material.set(id)
      const materialReads=reads-start,localExact=u.printMap.value.image.toDataURL()===master
      material.clear()
      return {stamps,readsPer,paintsPer,materialReads,localExact,remoteExact,slices:byteCounts[0]}
    },initial)
    assert(receipt.localExact&&receipt.remoteExact)
    assert(receipt.slices>1)
    assert(receipt.readsPer.every(x=>edition==='new'?x===0:x>0))
    assert(receipt.paintsPer.every(x=>edition==='new'?x===0:x===1))
    assert(edition==='new'?receipt.materialReads===0:receipt.materialReads>0)
    const sorted=receipt.stamps.slice(1).sort((a,b)=>a-b)
    results.push({edition,bytes:initial.raw.length,storageChars:initial.stored,requests:receipt.slices,
      pixelsCompared:512*512,renderedMasterSame:receipt.localExact,wireAndReceivedArtSame:receipt.remoteExact,
      senderCanvasReads:receipt.readsPer[0],senderFullPaints:receipt.paintsPer[0],materialCanvasReads:receipt.materialReads,medianFirstSliceMs:sorted[7]})
    await ctx.close()
    if(edition==='old')results[0].raw=initial.raw
    else{assert.equal(initial.raw,results[0].raw);delete results[0].raw}
  }
  console.log(JSON.stringify(results,null,2))
}finally{await browser?.close();await new Promise(r=>server.close(r))}
