// Fixed connected passes on the real City renderer. Compare PNG/byte hashes
// between independent checkouts, plus actual driver link/reflection calls.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url))
const before=process.argv[2]
assert(before,'usage: node tests/ridge-receiver-cycle.mjs BASELINE')
async function run(browser,root){
  const vite=await createServer({root,configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false,fs:{allow:[root,resolve(root,'node_modules')]}}})
  let ctx
  try{
    await vite.listen()
    const base=vite.resolvedUrls.local[0],origin=new URL(base).origin
    ctx=await browser.newContext({viewport:{width:336,height:182},deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    await ctx.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():r.request().url()===base+'ridge-fixture'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
    await ctx.routeWebSocket('**/*',s=>s.close())
    const p=await ctx.newPage()
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await p.goto(base+'ridge-fixture')
    const result=await p.evaluate(async()=>{
      const [{makeWorld},{City},{climbs,crest},{ridgePoint},{normalizeGraphics}]=await Promise.all([
        import('/src/world.js'),import('/src/city/drive.js'),import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:65,shadows:'off',reflections:'simple',pc:true,
        experimental:{ssao:false,volumetricSmoke:false,motionBlur:false,fog:false,directLighting:false,headlightSurfaces:true,dynamicReflections:false}})
      const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
      const gl=w.renderer.getContext(),src=new WeakMap(),receiver=new WeakSet()
      let links=0,reflect=0,retired=0
      for(const [name,fn] of Object.entries({
        shaderSource:([s,code])=>src.set(s,code),
        attachShader:([p,s])=>{if(src.get(s)?.includes('varying vec3 pcHeadlightWorld;'))receiver.add(p)},
        linkProgram:([p])=>{if(receiver.has(p))links++},
        getActiveUniform:([p])=>{if(receiver.has(p))reflect++},
        deleteProgram:([p])=>{if(receiver.has(p))retired++}
      })){
        const original=gl[name];gl[name]=function(...args){fn(args);return original.apply(this,args)}
      }
      try{
        let d=Date.now()+100000,s
        while((s=w.requestCityVisuals())!=='ready'){if(s==='failed'||Date.now()>d)throw Error('City preparation '+s);await new Promise(r=>setTimeout(r,15))}
        const city=new City(23223,31,'sport'),rows=[]
        for(const [index,station] of [[4,385],[3,385],[4,385],[1,950],[4,385]]){
          const gate=climbs[index]
          if(!city.travel(gate.id,0,ridgePoint(gate,crest-station,0)))throw Error('missing fixture')
          city.time=22;city.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
          for(let frame=0;frame<4;frame++)w.draw(city,false,'chase',0,0,false)
          const b=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,b)
          const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')
          const info=w.report();rows.push({index,station,hash,draws:info.draws,tris:info.triangles,pixels:b.length/4,headlight:info.pcHeadlampPower,links,reflect,retired,error:gl.getError()})
        }
        w.dispose()
        return {rows,final:{links,reflect,retired}}
      }catch(e){w.dispose();throw e}
    })
    assert.deepEqual(errors,[])
    return result
  }finally{await ctx?.close();await vite.close()}
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
try{
  const outputs=[]
  for(const path of [resolve(before),root]){const r=await run(browser,path);outputs.push(r);console.log(JSON.stringify(r))}
  const vals=r=>r.rows.map(({links,reflect,retired,...v})=>v)
  assert.deepEqual(vals(outputs[0]),vals(outputs[1]))
  assert(outputs.every(r=>r.rows.every(v=>v.draws>0&&v.headlight>0&&v.error===0)))
  assert(outputs[1].final.links<outputs[0].final.links)
  assert.equal(outputs[1].final.links,outputs[1].final.retired,'terminal release retires every linked variant')
}finally{await browser.close()}
