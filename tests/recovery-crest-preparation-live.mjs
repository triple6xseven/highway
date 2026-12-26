// Native WebGL witness: use identical recovery pulse frames, with optional
// off-screen texture/program preparation in a different callback. No benchmark
// here claims that a driver call is non-blocking or that physical iOS is tested.
// CHROMIUM_PATH=... node tests/recovery-crest-preparation-live.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join,basename} from 'node:path'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(String(err)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url()),path=url.pathname
    if(url.origin!==origin)return r.abort()
    if(path==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><script type=importmap>{"imports":{"three":"/three/three.module.js"}}</script>'})
    if(!/^\/(?:three|src)\/(?:[\w-]+\/)*[\w.-]+\.js$/.test(path))return r.abort()
    const file=path.startsWith('/three/')?'node_modules/three/build/'+basename(path):path.slice(1)
    return r.fulfill({contentType:'text/javascript',body:await readFile(join(root,file))})
  })
  await page.goto(origin)
  const rows=await page.evaluate(async()=>{
    const T=await import('three'),{createRecoveryCrests}=await import('/src/recovery-crest.js')
    const width=336,height=156
    function run(prepared){
      const renderer=new T.WebGLRenderer({antialias:false}),gl=renderer.getContext()
      renderer.setSize(width,height);const target=new T.WebGLRenderTarget(width,height)
      const camera=new T.PerspectiveCamera(54,width/height,.1,100);camera.position.set(0,3.8,7);camera.lookAt(0,2.4,0);camera.updateMatrixWorld()
      const scene=new T.Scene(),hero=new T.Group();scene.background=new T.Color(0x302746)
      scene.fog=new T.Fog(0x302746,28,58)
      const body=new T.Mesh(new T.BoxGeometry(1.7,.8,3.5),new T.MeshBasicMaterial({color:0x493653}));body.position.y=.4;hero.add(body);scene.add(hero)
      const fx=createRecoveryCrests(),events=[]
      for(const name of ['linkProgram','getActiveUniform','texStorage2D','texSubImage2D','bufferData']){
        const fn=gl[name];gl[name]=function(...args){
          events.push([name,...name==='texStorage2D'?args.slice(1,5):[]]);return fn.apply(this,args)
        }
      }
      function counters(){return {shaders:renderer.info.programs.length,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries}}
      function difference(before){return Object.fromEntries(Object.entries(counters()).map(([k,v])=>[k,v-before[k]]))}
      function frame(remaining){
        events.length=0;const before=counters();fx.draw(scene,0,hero,remaining)
        renderer.setRenderTarget(target);renderer.render(scene,camera)
        const delta=difference(before),calls=events.slice(),pixels=new Uint8Array(width*height*4)
        renderer.readRenderTargetPixels(target,0,0,width,height,pixels)
        return {delta,calls,pixels:Array.from(pixels)}
      }
      const before=frame(0),nativeKHR=renderer.extensions.has('KHR_parallel_shader_compile')
      let prep
      if(prepared){
        const counts=counters();events.length=0
        // Deliberately invoke the requested prepare operations here, away
        // from the visible frame. Runtime must gate these on its own idle
        // ownership and KHR completion, not synchronously wait for a draw.
        const sprite=fx.prepareLocal();if(sprite.parent)throw Error('Prepared sprite attached')
        renderer.compile(sprite,camera,scene)
        renderer.properties.get(sprite.material).currentProgram.getUniforms()
        renderer.initTexture(sprite.material.map)
        const guard=new T.Mesh(sprite.geometry,new T.MeshBasicMaterial({visible:false}));guard.frustumCulled=false
        const clear=renderer.autoClear;renderer.autoClear=false
        renderer.render(guard,camera);renderer.autoClear=clear;guard.material.dispose()
        // Do not dispose the shared quad. The actual first draw keeps it.
        prep={delta:difference(counts),calls:events.slice(),draws:renderer.info.render.calls}
      }
      const frames=[.9,.76,.53,.1,0].map(frame),error=gl.getError()
      fx.dispose();body.geometry.dispose();body.material.dispose();target.dispose();renderer.dispose()
      return {prepared,prep,nativeKHR,before,frames,error}
    }
    const cold=run(false),warm=run(true)
    const changed=[]
    for(let i=0;i<cold.frames.length;i++){
      const a=cold.frames[i].pixels,b=warm.frames[i].pixels;let diffs=0
      for(let j=0;j<a.length;j++)diffs+=+(a[j]!==b[j]);changed.push(diffs)
    }
    for(const lane of [cold,warm]){delete lane.before.pixels;for(const f of lane.frames)delete f.pixels}
    return {cold,warm,changed}
  })
  const {cold,warm,changed}=rows
  assert.deepEqual(errors,[]);assert.equal(cold.error,0);assert.equal(warm.error,0)
  assert.deepEqual(changed,[0,0,0,0,0]);assert.equal(cold.frames[0].delta.shaders,1)
  assert.equal(cold.frames[0].delta.textures,1);assert.equal(cold.frames[0].delta.geometries,1)
  assert.deepEqual(warm.prep.delta,{shaders:1,textures:1,geometries:1});assert.equal(warm.prep.draws,0)
  for(const frame of warm.frames){
    assert.deepEqual(frame.delta,{shaders:0,textures:0,geometries:0})
    assert(!frame.calls.some(([name])=>name==='linkProgram'||name==='getActiveUniform'||name.startsWith('tex')))
  }
  console.log(JSON.stringify(rows))
}finally{await browser.close()}
