// Real production terrain and meters in Chromium, using only synthetic numeric bins.
// Local proof only; no online services, external imagery, or actual game state.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const cache=await mkdtemp(join(tmpdir(),'bassline-meter-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'meter-test-page',configureServer(s){s.middlewares.use((request,response,next)=>{
    if(request.url!=='/meter-fixture')return next()
    response.setHeader('content-type','text/html');response.end('<!doctype html><meta charset=utf-8>')
  })}}]})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/meter-fixture')

  const data=await page.evaluate(async()=>{
    const [T,{makeTouge},{asphalt},{tougeCourse}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/touge-scenery.js'),
      import('/src/asphalt.js'),import('/src/touge-track.js')])
    const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.1,850)
    const noise=asphalt(),u={clock:{value:0},rough:{value:noise},valleyRange:{value:335},resolution:{value:new T.Vector2()},
      musicBands:{value:new Float32Array(16)},musicPulse:{value:0},musicBass:{value:0},musicLevel:{value:0},musicActive:{value:0}}
    const stream=makeTouge(scene,u,null,16),course=tougeCourse(1,16),gl=renderer.getContext(),rows=[],shots=[]
    for(const [w,h,s,x] of [[834,468,28,0],[834,468,226,-4],[834,468,1190,0],[468,834,28,0]]){
      renderer.setSize(w,h,false);u.resolution.value.set(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
      camera.position.set(x,5.1,10);camera.lookAt(x,2.4,-55)
      for(let i=0;i<5;i++){stream(camera,course,s);renderer.render(scene,camera)}
      const mesh=scene.getObjectByName('Bassline Spectrum Architecture')
      if(!mesh)throw Error('Missing world-integrated reactive mesh')
      const indexes=mesh.geometry.index.array,attributes=Object.values(mesh.geometry.attributes),versions=attributes.map(a=>a.version)
      const snapshot=(name)=>{
        renderer.render(scene,camera)
        const rgba=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        const png=renderer.domElement.toDataURL('image/png').split(',')[1]
        shots.push({name:s+'-'+w+'-'+name,png})
        return {rgba,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,textures:renderer.info.memory.textures}
      }
      const clear=()=>{u.musicBands.value.fill(0);u.musicPulse.value=u.musicBass.value=u.musicLevel.value=u.musicActive.value=0}
      clear();const idle=snapshot('idle')
      u.musicBands.value.fill(.94,0,8);u.musicBass.value=.86;u.musicLevel.value=.5;u.musicActive.value=1;const low=snapshot('low')
      clear();u.musicBands.value.fill(.94,8,16);u.musicLevel.value=.5;u.musicActive.value=1;const high=snapshot('high')
      clear();u.musicPulse.value=1;u.musicActive.value=1;const pulse=snapshot('transient')
      clear();const restored=snapshot('restored')
      mesh.visible=false;const absent=snapshot('no-meter')
      u.musicBands.value.fill(1);u.musicPulse.value=u.musicBass.value=u.musicLevel.value=u.musicActive.value=1
      const absentLoud=snapshot('no-meter-loud')
      clear();mesh.visible=true
      const diff=(a,b,i)=>Math.max(Math.abs(a.rgba[i]-b.rgba[i]),Math.abs(a.rgba[i+1]-b.rgba[i+1]),Math.abs(a.rgba[i+2]-b.rgba[i+2]))
      let lowChanged=0,highChanged=0,bandsDiffer=0,pulseChanged=0,outside=0,restoreChanged=0
      for(let i=0;i<idle.rgba.length;i+=4){
        const l=diff(idle,low,i)>2,r=diff(idle,high,i)>2,p=diff(idle,pulse,i)>2
        lowChanged+=l;highChanged+=r;pulseChanged+=p
        bandsDiffer+=diff(low,high,i)>2
        restoreChanged+=diff(idle,restored,i)>0
        if(diff(absent,absentLoud,i)>0)outside++
      }
      if(mesh.geometry.index.array!==indexes||attributes.some((a,i)=>a.version!==versions[i]))throw Error('Audio rewrote geometry')
      rows.push({s,w,h,x,lowChanged,highChanged,bandsDiffer,pulseChanged,outside,restoreChanged,
        calls:[idle.calls,low.calls,absent.calls],triangles:idle.tris,addedTris:idle.tris-absent.tris,textures:idle.textures})
    }
    const error=gl.getError(),lost=gl.isContextLost()
    const old=scene.getObjectByName('Bassline Spectrum Architecture');let disposed=0
    old.geometry.addEventListener('dispose',()=>disposed++)
    stream(camera,tougeCourse(1,15),28);renderer.render(scene,camera)
    const retired=!scene.getObjectByName('Bassline Spectrum Architecture')&&disposed===1
    stream.release();renderer.dispose();noise.dispose()
    return {rows,shots,error,lost,retired}
  })
  assert.deepEqual(errors,[]);assert.equal(data.error,0);assert.equal(data.lost,false);assert.equal(data.retired,true)
  for(const row of data.rows){
    console.log(JSON.stringify(row))
    assert(row.lowChanged>100&&row.highChanged>100&&row.bandsDiffer>200&&row.pulseChanged>10)
    assert(row.outside>1000,'physical architecture continues to respond with dedicated meter mesh hidden');assert.equal(row.restoreChanged,0)
    assert.equal(row.calls[0],row.calls[1]);assert.equal(row.calls[0]-row.calls[2],1)
    assert(row.addedTris<=2700)
  }
  if(photos)for(const {name,png} of data.shots)await writeFile(join(photos,name+'.png'),Buffer.from(png,'base64'))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
