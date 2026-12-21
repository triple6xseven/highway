import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// For the surface optimization: all imports except surface.js remain identical.
// Compare actual WebGL pixels and bufferSubData traffic, not just dirty flags.
assert(process.argv[2],'Supply the baseline src/surface.js')
const source=await readFile(process.argv[2],'utf8')
const fixture=resolve('src/__before_surface__.js')
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'baseline-surface-fixture',enforce:'pre',
    resolveId(id){if(id==='/src/__before_surface__.js')return fixture},
    load(id){if(id===fixture)return source}}]})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'surface-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'surface-fixture')
  const rows=await page.evaluate(async()=>{
    const [T,before,after,{Visibility},{tougeCourse},binary]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/__before_surface__.js'),import('/src/surface.js'),
      import('/src/visibility.js'),import('/src/touge-track.js'),WebAssembly.compileStreaming(fetch('/road.wasm'))])
    const w=320,h=180,renderer=new T.WebGLRenderer(),gl=renderer.getContext(),target=new T.WebGLRenderTarget(w,h)
    const cam=new T.PerspectiveCamera(54,w/h,.23,520)
    let uploads=0
    const sub=gl.bufferSubData.bind(gl)
    gl.bufferSubData=(target,offset,data,...range)=>{
      if(target===gl.ARRAY_BUFFER)uploads+=range.length===2?range[1]*data.BYTES_PER_ELEMENT:data.byteLength
      return sub(target,offset,data,...range)
    }
    const builds=[before,after].map(({surface})=>{
      const scene=new T.Scene(),road=surface(scene,new WebAssembly.Instance(binary).exports),{u}=road
      new Visibility(u).update(0,'ultra',0)
      u.storm={value:new T.Vector4(.65,.65,.14,.3)}
      u.resolution.value.set(w,h);u.aspect.value=w/h;u.clock.value=13.7;u.detail.value=u.fullMirror.value=1
      return {road,scene,rgba:new Uint8Array(w*h*4)}
    })
    renderer.setRenderTarget(target)
    const rows=[]
    for(const [mode,s,rear,seed] of [
      ['highway',901,false,79],['arcade',8,false,79],['drift',1664,false,79],
      ['pass',1500,true,79],['highway',981,true,23],['arcade',320,true,89]]){
      const draws=[],bytes=[],course=mode==='pass'?tougeCourse(-1,4):null
      cam.position.set(.13,2.32,rear?-5:6);cam.lookAt(.12,.91,rear?9:-9)
      for(const {road,scene,rgba} of builds){
        const update=()=>road.update(s,seed,!!course||mode==='drift',mode==='arcade',rear,course)
        update();renderer.render(scene,cam)
        uploads=0;update();renderer.render(scene,cam)
        bytes.push(uploads);draws.push(renderer.info.render.calls)
        renderer.readRenderTargetPixels(target,0,0,w,h,rgba)
      }
      const [a,b]=builds.map(x=>x.rgba);let different=0,painted=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])different++
        if(a[i]||a[i+1]||a[i+2])painted++
      }
      rows.push({mode,s,rear,draws,stationaryUploadBytes:bytes,painted,different})
    }
    if(gl.getError()!==0)throw Error('WebGL error')
    target.dispose();renderer.dispose()
    return rows
  })
  assert.deepEqual(errors,[]);console.log(JSON.stringify(rows))
  for(const r of rows){
    assert.deepEqual(r.draws,[1,1]);assert.ok(r.painted>1000);assert.equal(r.different,0)
    assert.deepEqual(r.stationaryUploadBytes,[r.mode==='pass'?0:67480,0])
  }
}finally{await browser?.close();await server.close()}
