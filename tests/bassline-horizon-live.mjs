// Production sky and distant-city programs, synthetic numeric analyser
// values only. No station media, public records, or external services.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const base=process.argv.find(s=>s.startsWith('--base='))?.slice(7)
const cache=await mkdtemp(join(tmpdir(),'bassline-horizon-'))
const oldNames=['touge-sky','touge-far','touge-bassline-sky']
const oldModules=new Map()
if(base)for(const name of oldNames){
  let code=execFileSync('git',['show',base+':src/'+name+'.js'],{cwd:root,encoding:'utf8'})
  if(name==='touge-sky')code=code.replace("'./touge-bassline-sky.js'","'./__baseline-touge-bassline-sky.js'")
  if(name==='touge-far'&&code.includes("'./touge-bassline-sky.js'"))code=code.replace("'./touge-bassline-sky.js'","'./__baseline-touge-bassline-sky.js'")
  oldModules.set(join(root,'src/__baseline-'+name+'.js'),code)
}
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'horizon-fixture',enforce:'pre',resolveId(id){
    if(id.startsWith('/src/__baseline-'))return join(root,id)
    if(id.startsWith('./__baseline-'))return join(root,'src',id)
  },load(id){return oldModules.get(id)},configureServer(s){s.middlewares.use((request,response,next)=>{
    if(request.url!=='/horizon-fixture')return next()
    response.setHeader('content-type','text/html');response.end('<!doctype html><meta charset=utf-8>')
  })}}]})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--use-angle=swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/horizon-fixture')
  const result=await page.evaluate(async useBase=>{
    const [T,{passSky},{makeFarHorizon:makeFarPass},{asphalt},{mountainSampler,tougeCourse}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/touge-sky.js'),import('/src/touge-far.js'),
      import('/src/asphalt.js'),import('/src/touge-track.js')])
    const legacy=useBase?await Promise.all([import('/src/__baseline-touge-sky.js'),import('/src/__baseline-touge-far.js')]):null
    const noise=asphalt(),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
    const gl=renderer.getContext(),u={clock:{value:1.75},rough:{value:noise},
      musicBass:{value:0},musicLevel:{value:0},musicPulse:{value:0},musicBands:{value:new Float32Array(16)}}
    const scene=new T.Scene(),skyRoot=new T.Group()
    scene.add(skyRoot)
    const updateSky=passSky(skyRoot,u),far=makeFarPass(scene,u)
    const camera=new T.PerspectiveCamera(54,1,.1,850),basis=new T.Matrix4(),origin=new T.Vector3(),eye=new T.Vector3(),up=new T.Vector3(0,1,0)
    function setup(route,s,d,w,h,look=0,sky=updateSky,distance=far,root=skyRoot){
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
      camera.position.set(0,6.1,10);camera.rotation.set(-.065,look,0,'YXZ')
      const course=tougeCourse(d,route),sampler=mountainSampler(route),station=course.station(s),theta=course.heading(s)
      sampler.point(station,0,origin)
      const translation=origin.clone().multiplyScalar(-1).applyAxisAngle(up,theta)
      eye.copy(camera.position).applyAxisAngle(up,-theta).add(origin)
      basis.makeRotationY(theta).setPosition(translation)
      root.position.copy(camera.position)
      sky(camera,theta,s,camera,route)
      distance.update(route,sampler,basis,eye,sampler.point(course.length,0,new T.Vector3()))
    }
    function clear(){
      u.musicBands.value.fill(0);u.musicBass.value=u.musicLevel.value=u.musicPulse.value=0
    }
    function mode(which){
      clear()
      if(which==='bass'){u.musicBands.value.fill(.92,0,4);u.musicBass.value=.92;u.musicLevel.value=.60}
      if(which==='mids'){u.musicBands.value.fill(.92,4,10);u.musicLevel.value=.60}
      if(which==='high'){u.musicBands.value.fill(.92,10,16);u.musicLevel.value=.60}
      if(which==='pulse')u.musicPulse.value=.92
      if(which==='all'){u.musicBands.value.fill(1);u.musicBass.value=u.musicLevel.value=u.musicPulse.value=1}
    }
    function capture(w,h,scene,photo=false){
      renderer.render(scene,camera)
      const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
      return {a,draws:renderer.info.render.calls,tris:renderer.info.render.triangles,
        png:photo?renderer.domElement.toDataURL('image/png').split(',')[1]:null}
    }
    function difference(a,b){
      let count=0,max=0,sum=0,painted=0,chromatic=0,bright=0,min=255,alpha=255
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        if(d>2)count++
        max=Math.max(max,d);sum+=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3
        const hi=Math.max(a[i],a[i+1],a[i+2]),lo=Math.min(a[i],a[i+1],a[i+2])
        if(hi>0)painted++
        if(hi>=32&&hi-lo>=24)chromatic++
        if(hi>=95)bright++
        min=Math.min(min,lo);alpha=Math.min(alpha,a[i+3])
      }
      return {changed:count,max,mean:sum/(a.length/4),painted,chromatic,bright,min,alpha}
    }
    const rows=[],shots=[]
    for(const [w,h,s,d,look] of [[896,414,40,1,0],[896,414,1180,1,.26],[896,414,2270,-1,0],[414,896,280,1,0]]){
      setup(16,s,d,w,h,look)
      renderer.setClearColor(0x02030a)
      mode('quiet')
      const quiet=capture(w,h,scene,true),other={}
      shots.push({name:`route16-${s}-${w}-quiet`,png:quiet.png})
      for(const name of ['bass','mids','high','pulse']){
        mode(name);const pic=capture(w,h,scene,true)
        other[name]=pic
        shots.push({name:`route16-${s}-${w}-${name}`,png:pic.png})
      }
      clear();const restored=capture(w,h,scene)
      const farMesh=scene.children[1],sameTris=[...Object.values(other),restored].every(pic=>pic.draws===quiet.draws&&pic.tris===quiet.tris)
      // Real independently reactive geometry, not merely the sky bleeding
      // through an alpha-faded mesh. Hide the sky and retain every far face.
      skyRoot.visible=false
      const farQuiet=capture(w,h,scene)
      mode('all');const farLoud=capture(w,h,scene)
      farMesh.visible=false;const empty=capture(w,h,scene)
      farMesh.visible=true;skyRoot.visible=true
      let previous=null
      if(legacy){
        const oldScene=new T.Scene(),oldRoot=new T.Group();oldScene.add(oldRoot)
        const oldSky=legacy[0].passSky(oldRoot,u),oldFar=legacy[1].makeFarPass(oldScene,u)
        setup(16,s,d,w,h,look,oldSky,oldFar,oldRoot)
        clear()
        const frame=capture(w,h,oldScene,true),oldMesh=oldScene.children[1]
        const a=oldMesh.geometry.attributes.position.array,b=farMesh.geometry.attributes.position.array
        const oi=oldMesh.geometry.index.array,ni=farMesh.geometry.index.array
        const identical=a.length===b.length&&a.every((v,i)=>v===b[i])&&oi.length===ni.length&&oi.every((v,i)=>v===ni[i])
        previous={...difference(frame.a,frame.a),draws:frame.draws,tris:frame.tris,identicalFarPositionsAndIndices:identical}
        shots.push({name:`route16-${s}-${w}-previous`,png:frame.png})
        oldFar.release();oldSky.release()
      }
      rows.push({size:[w,h],station:s,direction:d,look,draws:quiet.draws,tris:quiet.tris,farTriangles:farMesh.geometry.index.count/3,sameTris,previous,
        baseline:difference(quiet.a,quiet.a),bass:difference(quiet.a,other.bass.a),mids:difference(quiet.a,other.mids.a),
        high:difference(quiet.a,other.high.a),pulse:difference(quiet.a,other.pulse.a),
        distinct:difference(other.bass.a,other.high.a),restored:difference(quiet.a,restored.a),far:difference(farQuiet.a,farLoud.a),farVisible:difference(farQuiet.a,empty.a).changed})
    }
    const unchanged=[]
    for(const route of [8,11,13,15]){
      const w=896,h=414
      setup(route,800,1,w,h)
      clear();const a=capture(w,h,scene)
      mode('all');const b=capture(w,h,scene)
      let oldDiff=null
      if(legacy){
        const oldScene=new T.Scene(),oldRoot=new T.Group();oldScene.add(oldRoot)
        const oldSky=legacy[0].passSky(oldRoot,u),oldFar=legacy[1].makeFarPass(oldScene,u)
        setup(route,800,1,w,h,0,oldSky,oldFar,oldRoot)
        clear()
        const previous=capture(w,h,oldScene)
        oldDiff=difference(a.a,previous.a)
        oldFar.release();oldSky.release()
      }
      unchanged.push({route,reactive:difference(a.a,b.a),old:oldDiff})
    }
    const error=gl.getError();far.release();updateSky.release();noise.dispose();renderer.dispose()
    return {rows,unchanged,error,shots}
  },!!base)
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  if(photos)for(const {name,png} of result.shots)await writeFile(join(photos,name+'.png'),Buffer.from(png,'base64'))
  for(const row of result.rows){
    console.log(JSON.stringify(row))
    const pixels=row.size[0]*row.size[1]
    assert.equal(row.baseline.painted,pixels);assert.equal(row.baseline.alpha,255)
    assert(row.baseline.chromatic>pixels*.16,JSON.stringify(row.baseline))
    assert.equal(row.draws,2);assert(row.farTriangles>500&&row.farTriangles<=1000);assert(row.sameTris)
    if(base){
      // Bassline v3 deliberately replaces its far silhouette; retain the
      // same bounded draw/triangle budget and compare the other routes
      // byte-for-byte below. Geometry must remain fixed across music.
      assert.equal(row.previous.draws,row.draws);assert(row.tris<=row.previous.tris+32)
      assert(row.baseline.chromatic>row.previous.chromatic*.8)
    }
    assert.equal(row.restored.max,0,'quiet must restore exact pixels')
    assert(row.bass.changed>pixels*.025&&row.mids.changed>pixels*.015&&row.high.changed>pixels*.005,JSON.stringify(row))
    assert(row.distinct.changed>pixels*.03,'different frequency bands need different world response')
    assert(row.pulse.mean<4,'a single pulse cannot wash the entire horizon')
    if(row.farVisible>1000)assert(row.far.changed>100,'visible far windows must respond independently of sky')
  }
  assert(result.rows.filter(row=>row.far.changed>100).length>=3,'all landscape cases show independently responsive distant architecture')
  for(const row of result.unchanged){
    assert.equal(row.reactive.max,0,'non-Bassline skies cannot respond to its uniforms')
    if(base)assert.equal(row.old.max,0,'existing route pixels differ from the original SHA')
    console.log(JSON.stringify(row))
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
