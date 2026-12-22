import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// npm run build is not needed. Real render A/B with the full old moving ribbon.
// Compare actual WebGL pixels and bufferSubData traffic, not just dirty flags.
// The pinned baseline still streams the full rolling ribbon on motion.
const source=execFileSync('git',['show','52dab63859:src/surface.js'],{encoding:'utf8'})
const fixture=resolve('src/__before_surface__.js'), track=resolve('src/__before_touge-track__.js')
const oldTrack=execFileSync('git',['show','52dab63859:src/touge-track.js'],{encoding:'utf8'})
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'baseline-surface-fixture',enforce:'pre',
    resolveId(id){if(id==='/src/__before_surface__.js')return fixture;if(id==='/src/__before_touge-track__.js')return track},
    load(id){if(id===fixture)return source.replace("'./touge-track.js'","'/src/__before_touge-track__.js'");if(id===track)return oldTrack}}]})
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
    const cases=[]
    for(let i=0;i<15;i++)for(const [d,rear,station,range] of [[1,false,420.2,335],[-1,true,770.5,218],[1,true,1961.3,287]])
      cases.push([i,d,rear,station,range])
    // Hold the exact same pose across a range increase (requires a suffix
    // upload) and narrow it again (no new data or buffer upload).
    cases.push([11,1,false,65,215],[11,1,false,65,335],[11,1,false,65,213])
    for(const [route,dir,rear,s,range] of cases){
      const samples=[],bytes=[],triangles=[]
      const course=tougeCourse(dir,route)
      cam.position.set(.13,2.32,rear?-5:6);cam.lookAt(.12,.91,rear?9:-9)
      for(const {road,scene,rgba} of builds){
        road.u.valleyRange.value=range
        uploads=0
        road.update(s,71,true,false,rear,course,true)
        road.finishMountain?.(cam.position)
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
      rows.push({route,dir,s,rear,range,bytes,triangles,painted,different,contact:samples[0].every((v,i)=>v===samples[1][i])})
    }
    if(gl.getError()!==0)throw Error('WebGL error')
    target.dispose();renderer.dispose()
    return rows
  })
  assert.deepEqual(errors,[])
  const sums={frames:rows.length,pixels:0,triangles:[0,0],bytes:[0,0],reduced:0}
  for(const [i,r] of rows.entries()){
    assert.ok(r.painted>1000&&r.contact);assert.equal(r.different,0)
    assert(r.triangles[1]<=r.triangles[0])
    sums.pixels+=844*390
    sums.reduced+=+(r.triangles[0]>r.triangles[1])
    for(let j=0;j<2;j++){sums.triangles[j]+=r.triangles[j];sums.bytes[j]+=r.bytes[j]}
  }
  assert(sums.reduced>15)
  assert.equal(rows.at(-2).bytes[0],0);assert(rows.at(-2).bytes[1]>0)
  assert.deepEqual(rows.at(-1).bytes,[0,0])
  console.log(JSON.stringify(sums))
}finally{await browser?.close();await server.close()}
