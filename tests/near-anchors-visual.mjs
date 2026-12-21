import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {nearAnchorViews} from '../src/course-design/near-anchors.js'

// Actual World, rolling road.wasm, model, route meshes, sky and lens.
// Fixed diagnostic poses, no HUD/client traffic. The release menu and
// trusted throttle are exercised separately by landscape-downhill-matrix.
const option=name=>process.argv.find(arg=>arg.startsWith('--'+name+'='))?.split('=').slice(1).join('=')
const out=resolve(option('out')??'near-anchors-proof')
const root=resolve(option('root')??fileURLToPath(new URL('../',import.meta.url)))
const viewport={width:Number(option('width')??896),height:Number(option('height')??414)}
// Six comparable approach poses for the short-range, wide-screen audit.
const lastSix=process.argv.includes('--last-six')
const routes=lastSix?[[9,[[404,'Kestrel Shelf']]],[10,[[471,'Vesper Relay']]],[11,[[1074,'Sunline FM']]],
  [12,[[1489,'Lantern Rest']]],[13,[[2050,'Black Sun']]],[14,[[434,'Orbital Descent']]]]:['salt','kestrel','vesper','sunline','lanternRest'].map((theme,i)=>[i+8,nearAnchorViews[theme]])
await mkdir(out,{recursive:true})
const cache=await mkdtemp(join(tmpdir(),'near-anchors-fixture-'))
const modules=dirname(dirname(fileURLToPath(import.meta.resolve('vite/package.json'))))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false,fs:{allow:[root,modules]}},
  plugins:[{name:'near-anchors-fixture',configureServer(app){app.middlewares.use((req,res,next)=>{
    if(req.url!=='/near-anchors-view')return next()
    res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Sunline captures</title><style>html,body{margin:0;overflow:hidden;width:100%;height:100%}#world{position:fixed;inset:0;display:block;width:100vw;height:100dvh}#dash{display:none}</style><canvas id=world></canvas><canvas id=dash></canvas>')
  })}}]})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...phone,viewport,deviceScaleFactor:1,serviceWorkers:'block'})
  const errors=[],network=[]
  await ctx.route('**/*',r=>{
    const req=r.request()
    if(new URL(req.url()).origin===origin&&['GET','HEAD'].includes(req.method()))return r.continue()
    network.push(req.url());return r.abort()
  })
  await ctx.routeWebSocket('**/*',s=>{network.push(s.url());s.close()})
  const page=await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(origin+'/near-anchors-view')
  const rows=await page.evaluate(async routes=>{
    let seed=1199
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [{makeWorld},{Drift},{tougeCourse,selectPass},{normalizeGraphics}]=await Promise.all([
      import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/graphics.js')])
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,
      {ios:true,android:false,tier:'standard'},normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:100}),'eco')
    w.setRange('near')
    const race=new Drift(19,29),gl=w.renderer.getContext()
    const report=[]
    for(const [index,stations] of routes){
      selectPass(index)
      race.course=tougeCourse(1,index)
      for(const [station,label] of stations){
      Object.assign(race.player,{s:station,v:0,x:0,heading:0,steer:0,yaw:0,airY:0})
      race.time=18
      for(let i=0;i<2;i++)w.draw(race,false,'chase',0,0,false)
      const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
      const pixels=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
      const ctx=canvas.getContext('2d'),image=ctx.createImageData(W,H)
      for(let y=0;y<H;y++)image.data.set(pixels.subarray(y*W*4,(y+1)*W*4),(H-y-1)*W*4)
      ctx.putImageData(image,0,0)
      function features(x0,x1,y0,y1){
        // Count significant horizontal nearby-pixel transitions in a side
        // area. Unlike average brightness this rejects a flat warm sky.
        let edges=0,samples=0
        for(let y=Math.round(y0*H);y<y1*H;y+=2)for(let x=Math.round(x0*W);x<x1*W-3;x+=2){
          const a=(y*W+x)*4,b=a+12
          const d=Math.abs(image.data[a]-image.data[b])+Math.abs(image.data[a+1]-image.data[b+1])+Math.abs(image.data[a+2]-image.data[b+2])
          if(d>45)edges++
          samples++
        }
        return {edges,samples}
      }
      const {draws,triangles,passStream,resolution,quality,drawDistance}=w.report()
      report.push({index,station,label,css:[innerWidth,innerHeight],draws,triangles,passStream,resolution,quality,drawDistance,
        glError:gl.getError(),left:features(.01,.34,.25,.71),right:features(.66,.99,.25,.71),
        image:canvas.toDataURL('image/png').split(',')[1]})
      }
    }
    return report
  },routes)
  assert.deepEqual(errors,[]);assert.deepEqual(network,[])
  for(const row of rows){
    const {image,...receipt}=row
    const png=Buffer.from(image,'base64')
    assert.deepEqual(row.css,[viewport.width,viewport.height],'The fixture must not stretch its CSS viewport to fit a supersampled canvas')
    assert(row.draws>0&&row.triangles>0&&row.glError===0)
    assert.equal(row.drawDistance.valley,213)
    assert.equal(row.drawDistance.mode,'near')
    assert(png.length>12000)
    const name=String(row.index).padStart(2,'0')+'-'+String(row.station).padStart(4,'0')+'-'+row.label.toLowerCase().replaceAll(' ','-')+'.png'
    receipt.file=name
    receipt.sha256=createHash('sha256').update(png).digest('hex')
    await writeFile(join(out,name),png)
    console.error(JSON.stringify(receipt))
    Object.assign(row,receipt);delete row.image
  }
  assert.equal(new Set(rows.map(r=>r.sha256)).size,routes.reduce((n,[,s])=>n+s.length,0))
  await writeFile(join(out,'receipt.json'),JSON.stringify(rows,null,2)+'\n')
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
