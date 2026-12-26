import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// The old resolve darkened foreground smoke from the opaque depths behind
// it. Keep the same car/floor, view, plume and AO; switch *only* destination
// alpha blending to recreate the former image. Never contact an audio host.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage()
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'smoke-contact'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|ENUM|VALUE)|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'smoke-contact')
  const rows=await page.evaluate(async()=>{
    const [T,{makeLens},{makeTyreSmoke,setTyreSmokeVolume}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/lens.js'),import('/src/skid.js')])
    const r=new T.WebGLRenderer({alpha:false,depth:false}),gl=r.getContext(),lens=makeLens(r),scene=new T.Scene()
    const w=384,h=216,view=new T.PerspectiveCamera(54,w/h,.1,80)
    r.setSize(w,h,false);view.position.set(0,2.4,4.4);view.lookAt(0,.1,0);view.updateMatrixWorld()
    const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({color:new T.Color(.26,.26,.26)}))
    floor.rotation.x=-Math.PI*.5;scene.add(floor)
    const car=new T.Mesh(new T.BoxGeometry(1.7,.74,2.1),new T.MeshBasicMaterial({color:new T.Color(.21,.105,.085)}))
    car.position.y=.57;scene.add(car)
    const mesh=makeTyreSmoke(4);scene.add(mesh)
    const density=new T.DataTexture(new Uint8Array(64).fill(255),8,8,T.RedFormat)
    density.generateMipmaps=true;density.minFilter=T.LinearMipmapLinearFilter;density.magFilter=T.LinearFilter;density.needsUpdate=true
    mesh.material.uniforms.clouds.value=density;mesh.geometry.instanceCount=4
    for(let i=0;i<4;i++)mesh.geometry.attributes.origin.setXYZW(i,.08*i,.44+.03*i,1.28+.07*i,.79)
    const drawHook=mesh.onBeforeRender
    let old=false
    mesh.onBeforeRender=function(...args){drawHook.apply(this,args);if(old)this.material.blending=T.NormalBlending}
    lens.storm(new T.Vector4(),new T.Vector4())
    function draw(count,amount,ao,legacy=false){
      old=legacy;mesh.visible=!!count;mesh.geometry.instanceCount=count
      for(let i=0;i<count;i++)mesh.geometry.attributes.params.setXYZW(i,.4+i*.1,amount,1,1)
      mesh.geometry.attributes.params.needsUpdate=true
      lens.resize(w,h,'ultra','fxaa',true,ao,{depthSmoke:true,filmic:false,bloom:false,saturation:100})
      lens.draw(scene,view);const out=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out)
      return out
    }
    const rows=[]
    for(const mode of ['sprite','volume','lit']){
      setTyreSmokeVolume(mesh,mode!=='sprite',mode==='lit',new T.Vector3())
      const plain=draw(0,0,false),dry=draw(0,0,true),disabled=draw(0,0,true,true)
      let dryMismatch=0,dryAO=0
      for(let i=0;i<dry.length;i+=4){if(dry[i]!==disabled[i])dryMismatch++;if(plain[i]-dry[i]>=3)dryAO++}
      for(const [count,amount] of [[4,.98],[1,.2]]){
        const off=draw(count,amount,false),old=draw(count,amount,true,true),next=draw(count,amount,true)
        let lossBefore=0,lossAfter=0,samples=0,outsideDifference=0,alphaError=0
        for(let i=0;i<next.length;i+=4){
          const x=(i/4)%w
          if((x<.18*w||x>.82*w)&&old[i]!==next[i])outsideDifference++
          if(next[i+3]!==255)alphaError++
          if(off[i]-old[i]>=3&&Math.abs(off[i]-plain[i])>12){
            samples++;lossBefore+=off[i]-old[i];lossAfter+=Math.abs(off[i]-next[i])
          }
        }
        rows.push({mode,count,samples,lossBefore,lossAfter,outsideDifference,alphaError,dryMismatch,dryAO,glError:gl.getError()})
      }
    }
    lens.releaseGPU();mesh.material.dispose();mesh.geometry.dispose();density.dispose();r.dispose()
    return rows
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  for(const a of rows){
    assert(a.samples>20&&a.dryAO>80,JSON.stringify(a))
    assert.equal(a.dryMismatch+a.outsideDifference+a.alphaError+a.glError,0)
    assert(a.lossAfter<a.lossBefore*(a.count===4?(a.mode==='sprite'?.65:.20):.98),JSON.stringify(a))
    if(a.count===1)assert(a.lossAfter>0,'thin smoke must retain part of the background AO')
  }
}finally{await browser?.close();await server.close()}
