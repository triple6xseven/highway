// Fixed perspective scene; check real peripheral geometry and label alignment,
// not just a warped screen-space plane. No physical-phone FPS claim.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/wide-lens-check',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'wide'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'wide')
  const rows=await page.evaluate(async()=>{
    const [T,{makeLens}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/lens.js')])
    const renderer=new T.WebGLRenderer(),gl=renderer.getContext(),reports=[]
    for(const mobile of [false,true])for(const [w,h] of [[384,176],[176,384]]){
      renderer.setSize(w,h,false)
      const lens=makeLens(renderer,{mobileSafePc:mobile});lens.storm(new T.Vector4(),new T.Vector4())
      lens.resize(w,h,'auto','none',false)
      const base=53,cam=new T.PerspectiveCamera(base,w/h,.12,100),scene=new T.Scene()
      scene.background=new T.Color(0x26193f)
      const spread=Math.tan(base*Math.PI/360)
      const points=[
        [.28,.15,0xff0000],[-.65,-.41,0x00ff00],[1.23,.27,0x0000ff],
        [-1.4,-.23,0xffff00],[.13,1.22,0xff00ff],[.27,-1.23,0x00ffff]
      ].map(([x,y,color])=>{
        const mesh=new T.Mesh(new T.PlaneGeometry(.48,.48),new T.MeshBasicMaterial({color}))
        mesh.position.set(x*spread*w/h*10,y*spread*10,-10)
        scene.add(mesh);return {mesh,rgb:[color>>16,(color>>8)&255,color&255]}
      })
      const results=[]
      for(const strength of [0,.4,.7,1]){
        lens.setOptics({fisheye:true,fisheyeOG:false,fisheyeWideStrength:strength,aberration:false})
        cam.fov=lens.framedFov(base);cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
        lens.draw(scene,cam,0)
        const buf=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
        const seen=[],errs=[]
        for(const [index,{mesh,rgb}] of points.entries()){
          let sx=0,sy=0,count=0
          for(let i=0;i<buf.length;i+=4){
            if(rgb.every((value,c)=>Math.abs(buf[i+c]-value)<22)){
              sx+=(i/4%w)+.5;sy+=Math.floor(i/4/w)+.5;count++
            }
          }
          if(count){
            const ndc=lens.projectOptics(mesh.position.clone().project(cam))
            if(Math.abs(ndc.x)<.94&&Math.abs(ndc.y)<.94)errs.push(Math.hypot(sx/count-(1+ndc.x)*w*.5,sy/count-(1+ndc.y)*h*.5))
            seen.push(index)
          }
        }
        let blackEdges=0
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          if(x!==0&&x!==w-1&&y!==0&&y!==h-1)continue
          const i=(y*w+x)*4
          if(Math.max(buf[i],buf[i+1],buf[i+2])<10)blackEdges++
        }
        const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
        const captured=points.filter(({mesh})=>frustum.intersectsObject(mesh)).length
        results.push({strength,fov:cam.fov,seen,labelError:Math.max(...errs),blackEdges,captured,calls:renderer.info.render.calls,error:gl.getError()})
      }
      reports.push({mobile,w,h,results})
      for(const {mesh} of points){mesh.geometry.dispose();mesh.material.dispose()}
      lens.releaseGPU()
    }
    renderer.dispose();return reports
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  for(const row of rows){
    const first=row.results[0],last=row.results.at(-1)
    assert.deepEqual(first.seen,[0,1]);assert(last.seen.length>=5,JSON.stringify(row))
    assert(last.fov>first.fov+25)
    for(const item of row.results){assert(item.labelError<1.6,JSON.stringify(item));assert.equal(item.blackEdges,0);assert.equal(item.error,0);assert.equal(item.calls,item.captured+1)}
  }
}finally{await browser?.close();await server.close()}
