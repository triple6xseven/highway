import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Draw the actual mountains and lamp shader, comparing the original full
// clouds against the new ordered ranges at fixed mobile-size camera poses.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'halo-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'halo-fixture')
  const result=await page.evaluate(async()=>{
    const [{makeTouge},{tougeCourse},T,{trimHalo}]=await Promise.all([
      import('/src/touge-scenery.js'),import('/src/touge-track.js'),import('/node_modules/three/build/three.module.js'),import('/src/touge-halo-window.js')])
    const renderer=new T.WebGLRenderer(),gl=renderer.getContext()
    const w=717,h=331,range=280,up=new T.Vector3(0,1,0),aim=new T.Vector3(),ball=new T.Sphere()
    const target=new T.WebGLRenderTarget(w,h)
    renderer.setRenderTarget(target)
    const bytes=new Uint8Array(1024)
    let seed=547
    for(let i=0;i<bytes.length;i++)bytes[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
    const rough=new T.DataTexture(bytes,16,16)
    rough.needsUpdate=true
    const u={rough:{value:rough},clock:{value:26},valleyRange:{value:range},resolution:{value:new T.Vector2(w,h)}}
    const former=new Uint8Array(w*h*4),current=new Uint8Array(w*h*4),off=new Uint8Array(w*h*4)
    const read=(scene,camera,into)=>{
      renderer.render(scene,camera)
      const {points,triangles}=renderer.info.render
      renderer.readRenderTargetPixels(target,0,0,w,h,into)
      return {points,triangles}
    }
    const cases=[],localEye=new T.Vector3()
    let visibleControl=0
    for(const index of [1,5])for(const city of [false,true]){
      const scene=new T.Scene()
      scene.fog=new T.Fog(0x443965,23,range*.84)
      const draw=makeTouge(scene,u,city?{section:()=>new T.Group(),showDeck:()=>{}}:null,index)
      const course=tougeCourse(1,index),valley=scene.children[0]
      const camera=new T.PerspectiveCamera(54,w/h,.23,city?915:520)
      const anchor=city?{x:430,y:150,z:-640,turn:index===5?Math.PI:0}:null
      const origin=city?new T.Vector3(anchor.x,anchor.y,anchor.z):null
      for(let piece=0;piece<20;piece++)draw.prepare(piece*120+60,0,index)
      for(const s of [4,40,327,668,1210,1890,2290,2395])for(const rear of [false,true]){
        if(city){
          course.point(s-6,0,camera.position);camera.position.y+=2.32
          course.point(s+5,0,aim);aim.y+=.91
          camera.position.applyAxisAngle(up,anchor.turn).add(origin)
          aim.applyAxisAngle(up,anchor.turn).add(origin)
        }else{camera.position.set(0,2.32,6);aim.set(0,.91,-9)}
        camera.lookAt(aim)
        if(rear)camera.rotateY(Math.PI)
        camera.updateMatrixWorld()
        draw(camera,course,s,anchor)
        scene.updateMatrixWorld(true)
        const plans=valley.children.filter(o=>o.visible).map(o=>{
          const light=o.children[1],g=light.geometry
          return {light,start:g.drawRange.start,count:g.drawRange.count,visible:light.visible}
        })
        const next=read(scene,camera,current)
        // The shipping predecessor already trimmed radially dark points.
        // Compare its vertex submissions separately from the full RGB oracle.
        for(const {light} of plans){
          const g=light.geometry
          ball.copy(g.boundingSphere).applyMatrix4(light.matrixWorld)
          localEye.copy(camera.position)
          light.worldToLocal(localEye)
          light.visible=ball.center.distanceTo(camera.position)<range*.92+.25+ball.radius&&
            trimHalo(g,g.userData.haloBounds,localEye,range*.92+.25)
        }
        const radial=read(scene,camera,former)
        for(const {light} of plans){
          ball.copy(light.geometry.boundingSphere).applyMatrix4(light.matrixWorld)
          light.visible=ball.center.distanceTo(camera.position)<range*.92+.25+ball.radius
          light.geometry.setDrawRange(0,Infinity)
        }
        const prior=read(scene,camera,former)
        for(const {light} of plans)light.visible=false
        read(scene,camera,off)
        let changed=0
        for(let i=0;i<off.length;i++){
          if(current[i]!==former[i])changed++
          if(former[i]!==off[i])visibleControl++
        }
        cases.push({index,city,s,rear,radial:radial.points,points:[prior.points,next.points],triangles:[prior.triangles,next.triangles],changed})
        for(const {light,start,count,visible} of plans){
          light.visible=visible
          light.geometry.setDrawRange(start,count)
        }
      }
      draw.release()
    }
    return {cases,visibleControl,error:gl.getError()}
  })
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  assert(result.visibleControl>0,'Removing lit lamps must change the reference')
  for(const sample of result.cases){
    assert.equal(sample.changed,0,JSON.stringify(sample))
    assert.equal(sample.triangles[0],sample.triangles[1])
    assert(sample.points[1]<=sample.points[0])
  }
  assert(result.cases.every(c=>c.radial>=c.points[1]))
  for(const city of [false,true])assert(result.cases.some(c=>c.city===city&&c.radial>c.points[1]))
  console.log(JSON.stringify(result))
}finally{
  await browser?.close()
  await server.close()
}
