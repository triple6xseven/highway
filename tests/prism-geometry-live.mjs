// Part-level WebGL A/B. The old mesh is from the exact previous release.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const fixture=resolve('src/__prisms_before__.js')
const source=execFileSync('git',['show','1b8d30aa80:src/prisms.js'],{encoding:'utf8'})
const server=await createServer({appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'prism-baseline',enforce:'pre',resolveId:id=>id==='/src/__prisms_before__.js'?fixture:null,
    load:id=>id===fixture?source:null}]})
let browser
try{
  server.middlewares.use('/prism-fixture',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html>')})
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const p=await browser.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/GL_OUT_OF_MEMORY|INVALID_(?:OPERATION|VALUE|ENUM)|Shader Error/i.test(m.text()))errors.push(m.text())})
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await p.goto(origin+'/prism-fixture')
  const rows=await p.evaluate(async()=>{
    const [T,old,now,{prismStation}]=await Promise.all([import('/node_modules/three/build/three.module.js'),
      import('/src/__prisms_before__.js'),import('/src/prisms.js'),import('/src/arcade.js')])
    const w=667,h=375,renderer=new T.WebGLRenderer({antialias:true}),gl=renderer.getContext()
    const out=new T.WebGLRenderTarget(w,h,{samples:4})
    renderer.setRenderTarget(out)
    const cam=new T.PerspectiveCamera(54,w/h,.3,333),uniforms={dream:{value:0}}
    const upload=gl.bufferData.bind(gl)
    let bytes=0
    gl.bufferData=(target,size,...rest)=>{
      if(target===gl.ARRAY_BUFFER||target===gl.ELEMENT_ARRAY_BUFFER)bytes+=typeof size==='number'?size:size.byteLength
      return upload(target,size,...rest)
    }
    const scenes=[old,now].map(({makePrisms})=>{
      const scene=new T.Scene(),pixels=new Uint8Array(w*h*4)
      return {scene,pixels,update:makePrisms(scene,uniforms,(d,lane,pos)=>pos.set(.8*lane,0,-d))}
    })
    const rows=[]
    for(let i=0;i<8;i++){
      const s=prismStation(i%4)-[8,19,30,60][i%4],seed=37+i*7
      uniforms.dream.value=i*.41
      cam.position.set(i%2?-1.5:1.75,2.4,1.3)
      cam.lookAt(0,1.3,-25)
      const gpu=[],triangles=[]
      for(const {scene,pixels,update} of scenes){
        bytes=0
        update({seed,player:{s}},true)
        renderer.render(scene,cam)
        gpu.push(bytes);triangles.push(renderer.info.render.triangles)
        renderer.readRenderTargetPixels(out,0,0,w,h,pixels)
      }
      const [a,b]=scenes.map(x=>x.pixels)
      let changed=0,painted=0
      for(let j=0;j<a.length;j+=4){
        if(a[j]||a[j+1]||a[j+2])painted++
        if(a[j]!==b[j]||a[j+1]!==b[j+1]||a[j+2]!==b[j+2]||a[j+3]!==b[j+3])changed++
      }
      rows.push({gpu,triangles,painted,changed,pixels:w*h})
    }
    if(gl.getError()!==0)throw Error('WebGL error')
    out.dispose();renderer.dispose()
    return rows
  })
  assert.deepEqual(errors,[])
  assert.deepEqual(rows[0].gpu,[66936,18696])
  for(const row of rows){
    assert(row.painted>150);assert.equal(row.changed,0)
    assert.deepEqual(row.triangles,[row.triangles[0],row.triangles[0]])
  }
  console.log(JSON.stringify({frames:rows.length,pixels:rows.reduce((n,r)=>n+r.pixels,0),
    changed:0,gpu:rows[0].gpu,minPainted:Math.min(...rows.map(r=>r.painted))}))
}finally{await browser?.close();await server.close()}
