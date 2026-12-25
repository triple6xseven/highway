import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/pc-motion-city-vite',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'motion'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'motion')
  const result=await page.evaluate(async()=>{
    const [T,{createObjectMotionBlur},{makeCityTraffic},{makeCar}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-object-motion.js'),import('/src/city/traffic-view.js'),import('/src/cars.js')])
    const w=384,h=176,r=new T.WebGLRenderer(),rt=new T.WebGLRenderTarget(w,h),camera=new T.PerspectiveCamera(54,w/h,.1,80),res=new T.Vector2(w,h)
    camera.position.y=.9
    const reports=[]
    for(const kind of ['rider','traffic']){
      const scene=new T.Scene();scene.matrixWorldAutoUpdate=false;scene.background=new T.Color(0x151515);scene.fog=new T.Fog(0x000000,100,180)
      const local=makeCar(0x124bff,'hero',0,{},true),wall=new T.Mesh(new T.BoxGeometry(.37,2,1.5),new T.MeshBasicMaterial({color:0x00ff00}))
      local.position.set(1.7,-.3,-7);wall.position.set(-.65,.3,-9);scene.add(local,wall)
      let car,move,observe,samples,actor={x:0,y:0,z:-13},owner={}
      const motion=createObjectMotionBlur(scene,null,{capacity:5,worldPeriod:2400})
      const start=()=>motion.begin(camera,0,1/60,res,true)
      if(kind==='rider'){
        car=makeCar(0xff3527,'hero',0,{},true)
        scene.add(car);car.userData.shadow.visible=false
        for(const m of car.children[0].children[0].children)m.visible=false
        move=x=>car.position.set(x,0,-13)
        observe=()=>motion.observeWorld(0,car,actor,owner)
        samples=()=>scene.children.slice(3,6).map(m=>m.matrix.elements[12])
        move(0)
      }else{
        const u={reach:{value:300},storm:{value:new T.Vector4()},squall:{value:new T.Vector4()},
          zenith:{value:new T.Vector3(.2,.3,.6)},haze:{value:new T.Vector3(.1,.15,.3)},accent:{value:new T.Vector3(.8,.3,.2)},
          abyss:{value:0},submerged:{value:0}}
        makeCityTraffic(scene,u)
        const [sedans,trucks,chips]=scene.children.slice(2)
        car=sedans;trucks.visible=chips.visible=false;sedans.count=2
        const matrix=(x,z,paint,brake)=>{const a=new T.Matrix4().makeTranslation(x,0,z);a.elements[3]=paint;a.elements[7]=brake;return a}
        // A differently painted unselected row remains fully intact.
        sedans.setMatrixAt(0,matrix(-4,-13,1,0))
        move=x=>{sedans.setMatrixAt(1,matrix(x,-13,0,1));sedans.instanceMatrix.needsUpdate=true}
        observe=()=>motion.observeInstanceWorld(3,sedans,1,actor,owner)
        const row=new T.Matrix4()
        samples=()=>scene.children.slice(5,8).map(m=>{m.getMatrixAt(0,row);return row.elements[12]})
        move(0)
      }
      const draw=()=>{
        // City scene uses explicit world-matrix updates instead of a default
        // recursive renderer traversal.
        scene.updateMatrixWorld(true)
        r.setRenderTarget(rt);r.render(scene,camera)
        const out=new Uint8Array(w*h*4);r.readRenderTargetPixels(rt,0,0,w,h,out);return out
      }
      const equal=(x,y,p)=>x[p]===y[p]&&x[p+1]===y[p+1]&&x[p+2]===y[p+2]&&x[p+3]===y[p+3]
      start();observe();draw();motion.end();actor.x=.8;move(.8)
      start();const taps=observe(),blur=draw(),positions=[.8,...samples()];motion.end()
      const refs=positions.map(x=>{move(x);return draw()})
      let mismatch=0,changed=0,spectatorChanged=0,unchangedPixels=0
      for(let i=0;i<w*h;i++){
        const p=i*4,tap=(2*(i%w%2)+3*(Math.floor(i/w)%2))%4
        if(!equal(blur,refs[tap],p))mismatch++
        if(!equal(blur,refs[0],p))changed++
        if(refs.every(x=>equal(x,refs[0],p))){
          unchangedPixels++
          if(!equal(blur,refs[0],p))spectatorChanged++
        }
      }
      move(.8);motion.dispose();const restored=draw(),offMatch=restored.every((v,i)=>v===refs[0][i])
      start();observe();motion.end();camera.position.x=.4;start();const onlyCamera=observe();motion.end();camera.position.x=0;camera.updateMatrixWorld(true)
      motion.dispose();local.userData.release();car.userData.release?.()
      const err=r.getContext().getError()
      reports.push({kind,taps,positions,mismatch,changed,unchangedPixels,spectatorChanged,offMatch,onlyCamera,err})
    }
    rt.dispose();r.dispose();return reports
  })
  console.log(result,errors);assert.deepEqual(errors,[])
  for(const entry of result){assert.equal(entry.taps,entry.kind==='rider'?6:3);assert(entry.changed>25);assert.equal(entry.mismatch,0);assert.equal(entry.spectatorChanged,0);assert.equal(entry.onlyCamera,0);assert(entry.offMatch);assert.equal(entry.err,0)}
}finally{await browser?.close();await server.close()}
