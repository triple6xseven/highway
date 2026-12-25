// Production mountain stream & Three renderer, no audio/network or GPU tricks.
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
const cache=await mkdtemp(join(tmpdir(),'cathedral-emergence-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'eclipse-test-page',configureServer(s){s.middlewares.use((request,response,next)=>{
    if(request.url!=='/eclipse-fixture')return next()
    response.setHeader('content-type','text/html');response.end('<!doctype html><meta charset=utf-8>')
  })}}]})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/eclipse-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{makeTouge},{asphalt},{tougeCourse},{eclipseEmergence,eclipseRiseOffset},{eclipseBranchCenter}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/touge-scenery.js'),import('/src/asphalt.js'),
      import('/src/touge-track.js'),import('/src/course-design/eclipse-cathedral-scenery.js'),import('/src/course-design/eclipse-cathedral-contract.js')])
    const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(61,16/9,.1,850)
    renderer.setSize(960,540,false)
    const noise=asphalt(),u={clock:{value:0},rough:{value:noise},valleyRange:{value:335},resolution:{value:new T.Vector2(960,540)}}
    const stream=makeTouge(scene,u,null,15),course=tougeCourse(1,15),gl=renderer.getContext()
    const rows=[]
    for(const [s,lane] of [[30,0],[155,0],[550,-1],[620,-1],[674,-1],[620,-1]]){
      const x=eclipseBranchCenter(s,lane)
      camera.position.set(x,5.1,10)
      camera.lookAt(x,2.4,-55)
      for(let i=0;i<5;i++){stream(camera,course,s);renderer.render(scene,camera)}
      const png=renderer.domElement.toDataURL('image/png').split(',')[1]
      rows.push({s,x,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        pose:eclipseEmergence.map(mark=>eclipseRiseOffset(s,mark)),png})
    }
    const error=gl.getError()
    // Fixed viewpoint test isolates the effect itself. The actual live pose
    // above sets every shared uniform; this captures the two endpoint
    // transforms from the same camera. No geometry or renderer is changed.
    const poseMaterial=new Set(),poses=new Set()
    scene.traverse(node=>{if(node.geometry?.hasAttribute('eclipseId'))poseMaterial.add(node.material)})
    // The halo and opaque materials share the exact same uniform object.
    for(const mat of poseMaterial)if(mat.uniforms?.eclipsePose)poses.add(mat.uniforms.eclipsePose.value)
    const pose=[...poses][0]
    if(!pose)throw Error('Missing production eclipse pose uniform')
    const original=pose.slice()
    const k=eclipseEmergence.findIndex(mark=>mark.station===720)+1
    pose[k*2]=eclipseEmergence[k-1].depth;renderer.render(scene,camera)
    const buried=renderer.domElement.toDataURL('image/png').split(',')[1],buriedDraws=renderer.info.render.calls
    pose[k*2]=0;renderer.render(scene,camera)
    const upright=renderer.domElement.toDataURL('image/png').split(',')[1],uprightDraws=renderer.info.render.calls
    pose.set(original);renderer.render(scene,camera)
    const restored=renderer.domElement.toDataURL('image/png').split(',')[1]
    stream.release();renderer.dispose();noise.dispose()
    return {rows,error,buried,upright,restored,buriedDraws,uprightDraws}
  })
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  assert.notEqual(result.buried,result.upright,'The same rendered viewpoint differs when a model rises')
  assert.equal(result.buriedDraws,result.uprightDraws)
  assert.equal(result.restored,result.rows.at(-1).png)
  assert.equal(result.rows.at(-1).png,result.rows.at(-3).png,'Seeking to the same pose reproduces the frame')
  for(const [i,{png,...row}] of result.rows.entries()){
    if(photos)await writeFile(join(photos,`approach-${i}-s${row.s}.png`),Buffer.from(png,'base64'))
    console.log(JSON.stringify(row))
  }
  if(photos){
    await writeFile(join(photos,'fixed-view-buried.png'),Buffer.from(result.buried,'base64'))
    await writeFile(join(photos,'fixed-view-upright.png'),Buffer.from(result.upright,'base64'))
  }
  console.log(`Fixed viewpoint: ${result.buriedDraws} draw calls in both positions`)
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
