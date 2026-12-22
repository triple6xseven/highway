// Production Drift input + skid material fixture. A soft GPU cannot predict iPhone FPS.
// Run with CHROMIUM_EXECUTABLE=/path/to/chrome node tests/bench-skid-onset.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:896,height:414}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.route(url+'skid-onset',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url+'skid-onset')
  const rows=await page.evaluate(async()=>{
    const [T,{makeSkid},{Drift},{surface},{Visibility},binary]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/skid.js'),import('/src/drift.js'),import('/src/surface.js'),
      import('/src/visibility.js'),WebAssembly.compileStreaming(fetch('/road.wasm'))])
    const data=[]
    for(const instrument of [false,true]){
      const rnd=new T.WebGLRenderer({antialias:false}),w=896,h=414
      rnd.setSize(w,h)
      const gl=rnd.getContext(),khr=!!gl.getExtension('KHR_parallel_shader_compile')
      let calls=null
      if(instrument)for(const method of ['createProgram','compileShader','linkProgram','getProgramInfoLog','getShaderInfoLog','getActiveUniform','getUniformLocation','getActiveAttrib','bufferData','bufferSubData','texImage2D','texSubImage2D']){
        const original=gl[method].bind(gl)
        gl[method]=function(...args){
          const t=performance.now(),res=original(...args),d=performance.now()-t
          if(calls){const a=calls[method]??=[0,0];a[0]++;a[1]+=d}
          return res
        }
      }
      const scene=new T.Scene(),road=surface(new T.Scene(),new WebAssembly.Instance(binary).exports),{u}=road
      new Visibility(u).update(0,'high',0)
      const skid=makeSkid(scene,road.at),cam=new T.PerspectiveCamera(54,w/h,.21,520)
      cam.position.set(.13,2.38,6);cam.lookAt(.11,.61,-9)
      const rt=new T.WebGLRenderTarget(w,h);rnd.setRenderTarget(rt);rnd.render(scene,cam)
      function run(label,slide){
        const race=new Drift(401,0),p=race.player,phases=[],seen=new Set(),max=[]
        for(let i=0;i<42;i++){
          const input=slide&&i>=9?{steer:.46,nitro:true}:{}
          race.step(1/120,input);race.step(1/120,input)
          road.update(p.s,401,true,false,false)
          skid(p,1/60,0,true,false,false,p)
          calls={}
          const t=performance.now();rnd.render(scene,cam);const submit=performance.now()-t
          const visible=scene.children.map(x=>+x.visible).join('')
          if(!seen.has(visible)){phases.push({i,visible,s:p.s,submit,calls});seen.add(visible)}
          max.push({i,visible,submit})
        }
        data.push({instrument,label,khr,phases,max:max.sort((a,b)=>b.submit-a.submit).slice(0,2)})
      }
      run('straight-cold',false);run('first-slide',true);run('same-slide-warm',true)
      const err=gl.getError();if(err)throw Error('GL '+err)
      rt.dispose();rnd.dispose();rnd.forceContextLoss()
    }
    return data
  })
  assert.deepEqual(errors,[])
  const instrumented=rows.filter(x=>x.instrument)
  assert(instrumented[1].phases.some(x=>x.visible==='110'))
  assert(instrumented[2].phases.every(x=>!x.calls.linkProgram))
  console.log(JSON.stringify(rows,null,2))
}finally{await browser?.close();await server.close()}
