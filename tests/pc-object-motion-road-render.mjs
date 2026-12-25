import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/pc-motion-road-vite',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'motion'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'motion')
  const result=await page.evaluate(async()=>{
    const [T,{createObjectMotionBlur},{makeTraffic}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-object-motion.js'),import('/src/cars.js')])
    const w=384,h=176,r=new T.WebGLRenderer(),rt=new T.WebGLRenderTarget(w,h),camera=new T.PerspectiveCamera(54,w/h,.1,80),res=new T.Vector2(w,h)
    const scene=new T.Scene();scene.background=new T.Color(0x151515)
    scene.fog=new T.Fog(0x151515,100,180)
    camera.position.set(0,1.3,1);camera.lookAt(0,.5,-12)
    const at=(d,x,v)=>v.set(x+.001*d*d,0,-d)
    const update=makeTraffic(scene,{},at,{traffic:20}),[batch]=scene.children
    // Current owner is deliberately compacted from row 0 to row 1.
    // The unselected, separately painted third row is screen-door faded.
    const actor={id:0,s:12,x:0,brake:.6},spectator={id:3,s:10,x:3.4,brake:0},fading={id:6,s:18,x:-4.3,brake:.2},player={s:0}
    const motion=createObjectMotionBlur(scene,at,{capacity:6})
    function draw(){r.setRenderTarget(rt);r.render(scene,camera);const out=new Uint8Array(w*h*4);r.readRenderTargetPixels(rt,0,0,w,h,out);return out}
    function frame(row){
      motion.begin(camera,player.s,1/60,res,true)
      return motion.observeInstanceRoad(3,batch,row,actor,actor.id)
    }
    update([actor,spectator,fading],player,false,false,false);frame(0);draw();motion.end()
    actor.x=.8;actor.brake=.35;player.s=.4
    update([spectator,actor,fading],player,false,false,false)
    const fade=batch.geometry.attributes.hwOpacity.getX(2)
    const taps=frame(1),blur=draw(),samples=scene.children.slice(4)
    const actual=new T.Matrix4();batch.getMatrixAt(1,actual)
    const positions=[actual,...samples.map(mesh=>{const m=new T.Matrix4();mesh.getMatrixAt(0,m);return m})]
    const paint=Array.from(batch.geometry.attributes.livery.array.slice(4,8))
    const tapPaint=samples.map(m=>Array.from(m.geometry.attributes.livery.array))
    motion.end()
    const refs=positions.map(m=>{batch.setMatrixAt(1,m);batch.instanceMatrix.needsUpdate=true;return draw()})
    const equal=(x,y,p)=>x[p]===y[p]&&x[p+1]===y[p+1]&&x[p+2]===y[p+2]&&x[p+3]===y[p+3]
    let mismatch=0,changed=0,spectatorChanged=0,unchangedPixels=0
    for(let i=0;i<w*h;i++){
      const p=i*4,tap=(2*(i%w%2)+3*(Math.floor(i/w)%2))%4
      if(!equal(blur,refs[tap],p))mismatch++
      if(!equal(blur,refs[0],p))changed++
      if(refs.every(x=>equal(x,refs[0],p))){
        unchangedPixels++;if(!equal(blur,refs[0],p))spectatorChanged++
      }
    }
    batch.setMatrixAt(1,actual);batch.instanceMatrix.needsUpdate=true
    motion.dispose();const restored=draw(),offMatch=restored.every((v,i)=>v===refs[0][i])
    frame(1);motion.end();player.s+=.6;update([actor,spectator,fading],player,false,false,false)
    camera.position.x=.4;const onlyCameraAndOrigin=frame(0);motion.end()
    motion.dispose()
    const err=r.getContext().getError()
    rt.dispose();r.dispose()
    return {taps,positions:positions.map(m=>m.elements[12]),mismatch,changed,unchangedPixels,spectatorChanged,offMatch,onlyCameraAndOrigin,fade,paint,tapPaint,err}
  })
  console.log(result,errors);assert.deepEqual(errors,[])
  assert.equal(result.taps,3);assert(result.changed>25);assert.equal(result.mismatch,0)
  assert.equal(result.spectatorChanged,0);assert.equal(result.onlyCameraAndOrigin,0)
  assert(result.fade>0&&result.fade<1);assert(result.offMatch);assert.equal(result.err,0)
  for(const sample of result.tapPaint)assert.deepEqual(sample,result.paint)
}finally{await browser?.close();await server.close()}
