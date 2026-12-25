import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/pc-motion-car-vite',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'motion'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'motion')
  const result=await page.evaluate(async()=>{
    const [T,{createObjectMotionBlur}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/pc-object-motion.js')])
    const w=384,h=176,r=new T.WebGLRenderer(),rt=new T.WebGLRenderTarget(w,h),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.1,80),res=new T.Vector2(w,h)
    scene.background=new T.Color(0x151515)
    const {makeCar}=await import('/src/cars.js')
    const car=makeCar(0xff0000,'hero',0,{}),local=makeCar(0x0000ff,'hero',0,{},true),wall=new T.Mesh(new T.BoxGeometry(.4,2,1.5),new T.MeshBasicMaterial({color:0x00ff00}));local.position.set(1.7,-.3,-7);wall.position.set(-.65,.3,-9);scene.add(local,wall,car);car.position.set(0,.15,-12)
    scene.fog=new T.Fog(0x000000,100,180)
    car.userData.shadow.visible=false;for(const m of car.children[0].children[0].children)m.visible=false
    const actor={s:12,x:0},at=(d,x,v)=>v.set(x,0,-d),motion=createObjectMotionBlur(scene,at),owner={}
    const draw=()=>{r.setRenderTarget(rt);r.render(scene,camera);const out=new Uint8Array(w*h*4);r.readRenderTargetPixels(rt,0,0,w,h,out);return out}
    const prepare=()=>{motion.begin(camera,0,1/60,res,true);return motion.observe(0,car,actor,owner)}
    prepare();draw();motion.end();actor.x=.8;car.position.x=.8
    const taps=prepare(),blur=draw(),samples=[car.position.x,...scene.children.slice(3,6).map(m=>m.matrix.elements[12])];motion.end()
    const refs=samples.map(x=>{car.position.x=x;return draw()})
    let mismatch=0,changed=0,blue=0,green=0,exposed=0,localChanged=0
    for(let i=0;i<w*h;i++){
      const p=i*4,tap=(2*(i%w%2)+3*(Math.floor(i/w)%2))%4
      const eq=(x,y)=>x[p]===y[p]&&x[p+1]===y[p+1]&&x[p+2]===y[p+2]&&x[p+3]===y[p+3]
      if(!eq(blur,refs[tap]))mismatch++
      if(!eq(blur,refs[0]))changed++
      if(refs.every(x=>x[p+2]===255&&x[p]===0)){blue++;if(blur[p+2]!==255||blur[p]!==0)localChanged++}
      if(refs.every(x=>x[p+1]===255&&x[p]===0)){green++;if(blur[p+1]!==255||blur[p]!==0)localChanged++}
      if(refs[0][p]===255&&blur[p]!==255&&refs[tap][p]!==255)exposed++
    }
    car.position.x=.8;motion.dispose();const restored=draw(),offMatch=restored.every((v,i)=>v===refs[0][i])
    actor.x=.8;prepare();motion.end();camera.position.x=.7;const onlyCamera=prepare();motion.end()
    const err=r.getContext().getError();motion.dispose();rt.dispose();r.dispose()
    return {taps,samples,mismatch,changed,blue,green,exposed,localChanged,onlyCamera,offMatch,err}
  })
  console.log(result,errors);assert.deepEqual(errors,[]);assert.equal(result.taps,6);assert(result.changed>25);assert.equal(result.mismatch,0);assert.equal(result.onlyCamera,0);assert(result.offMatch);assert.equal(result.err,0)
}finally{await browser?.close();await server.close()}
