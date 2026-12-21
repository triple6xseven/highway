import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// For the surface optimization: all imports except surface.js remain identical.
// Compare actual WebGL pixels and bufferSubData traffic, not just dirty flags.
// The pinned baseline still streams the full rolling ribbon on motion.
const source=execFileSync('git',['show','ab60bebb2c:src/surface.js'],{encoding:'utf8'})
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
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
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
    const w=844,h=390,renderer=new T.WebGLRenderer(),gl=renderer.getContext(),target=new T.WebGLRenderTarget(w,h)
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
    const cases=[
      ['highway',901,false,79,284.01],['highway',901,false,79,428], // first bufferData sent every row
      ['highway',902,false,79,284.01],['highway',902,false,79,286], // just one new row at rest
      ['highway',901,false,79,284],['highway',901,false,79,285.999],
      ['highway',981,true,23,284],['arcade',8,false,79,284],['arcade',320,true,89,405.6],
      ['drift',1664.25,false,79,284],['drift',1664.51,true,79,284],
      ['pass',1500,true,79,284],['orbital',1760,false,79,284],['highway',901,false,79,284]
    ]
    for(const [mode,s,rear,seed,range] of cases){
      const samples=[],bytes=[],triangles=[]
      const course=mode==='pass'?tougeCourse(-1,4):mode==='orbital'?tougeCourse(1,14):null
      cam.position.set(.13,2.32,rear?-5:6);cam.lookAt(.12,.91,rear?9:-9)
      for(const {road,scene,rgba} of builds){
        road.u.roadRange.value=range
        uploads=0
        road.update(s,seed,!!course||mode==='drift',mode==='arcade',rear,course)
        renderer.render(scene,cam)
        bytes.push(uploads);triangles.push(renderer.info.render.triangles)
        samples.push([1,18,285,426].map(d=>road.at(d*(rear?-1:1),.6,new T.Vector3()).toArray()).flat())
        renderer.readRenderTargetPixels(target,0,0,w,h,rgba)
      }
      const [a,b]=builds.map(x=>x.rgba);let different=0,painted=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])different++
        if(a[i]||a[i+1]||a[i+2])painted++
      }
      rows.push({mode,s,rear,range,bytes,triangles,painted,different,contact:samples[0].every((v,i)=>v===samples[1][i])})
    }
    if(gl.getError()!==0)throw Error('WebGL error')
    target.dispose();renderer.dispose()
    return rows
  })
  assert.deepEqual(errors,[]);console.log(JSON.stringify(rows))
  for(const r of rows){
    assert.ok(r.painted>1000&&r.contact);assert.equal(r.different,0)
    if(r.mode==='pass'||r.mode==='orbital'){
      assert.equal(r.triangles[0],r.triangles[1]);assert.equal(r.bytes[0],r.bytes[1])
    }else{
      assert(r.triangles[1]<r.triangles[0])
      if(r.bytes[0])assert(r.bytes[1]<r.bytes[0])
    }
  }
  assert.deepEqual(rows[1].bytes,[0,0]);assert.deepEqual(rows[3].bytes,[0,280])
  assert(rows.filter(r=>r.bytes[0]&&r.bytes[1]<r.bytes[0]).length>=5)
}finally{await browser?.close();await server.close()}
