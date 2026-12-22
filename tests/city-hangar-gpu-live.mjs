import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Actual WebGL with two local viewports and an optional independent baseline.
// Counts requested buffer storage, not system RAM, VRAM residency or iOS FPS.
const root=fileURLToPath(new URL('../',import.meta.url)),virtual=root+'src/city/__baseline-hangar.js'
const baseline=process.argv[2]&&readFileSync(process.argv[2],'utf8')
const server=await createServer({root,configFile:false,plugins:[{
  name:'previous-hangar',resolveId(id){if(id==='/src/city/__baseline-hangar.js'&&baseline)return virtual},
  load(id){if(id===virtual)return baseline}
}],logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():
    r.request().url()===url+'hangar-proof'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'hangar-proof')
  const result=await page.evaluate(async hasBaseline=>{
    const [T,{hangarView},{makeLens}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/city/hangar-models.js'),import('/src/lens.js')])
    const baseline=hasBaseline?(await import('/src/city/__baseline-hangar.js')).hangarView:null
    const width=448,height=207,compare=(a,b)=>{
      let different=0
      for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])different++
      return different
    }
    function world(make){
      const r=new T.WebGLRenderer(),gl=r.getContext(),lens=makeLens(r)
      document.body.append(r.domElement)
      const scene=new T.Scene(),h=make(scene,{shadowRange:{value:38}}),camera=new T.PerspectiveCamera(54,width/height,.1,80)
      const target=new T.WebGLRenderTarget(width,height)
      camera.position.set(6,3.8,5.3);camera.lookAt(0,1.1,0)
      scene.fog=new T.Fog(0x29184d,22,80)
      scene.background=new T.Color(0x000000)
      const sizes=new WeakMap(),data=gl.bufferData,drop=gl.deleteBuffer
      const totals={up:0,freed:0}
      gl.bufferData=function(target,array,...rest){
        const result=data.call(this,target,array,...rest)
        const binding=target===this.ARRAY_BUFFER?this.ARRAY_BUFFER_BINDING:
          target===this.ELEMENT_ARRAY_BUFFER?this.ELEMENT_ARRAY_BUFFER_BINDING:null
        const n=typeof array==='number'?array:array.byteLength
        if(binding!==null){
          sizes.set(this.getParameter(binding),n)
          totals.up+=n
        }
        return result
      }
      gl.deleteBuffer=function(buffer){
        const result=drop.call(this,buffer)
        if(sizes.has(buffer)){totals.freed+=sizes.get(buffer);sizes.delete(buffer)}
        return result
      }
      const p={prototype:3,altitude:0,azimuth:.1,airY:0,airPitch:.2,bank:.28,v:36,pitch:.1,roll:0,steer:.1,strut:.04,grade:.01}
      function pose(type,dt=0){
        h.begin()
        h.place(0,{...p,prototype:type},0xff6214,0,0,dt)
      }
      function paint(){
        const rgba=new Uint8Array(width*height*4)
        r.setRenderTarget(target);r.info.reset();r.render(scene,camera)
        const calls=r.info.render.calls
        r.readRenderTargetPixels(target,0,0,width,height,rgba)
        r.setRenderTarget(null)
        const error=gl.getError()
        if(error)throw Error('GL error '+error)
        return {rgba,calls}
      }
      r.domElement.addEventListener('webglcontextlost',()=>{
        // Retire the fixture's old framebuffer and the real lens just as
        // World does. Their listeners are not part of the craft under test.
        target.dispose()
        lens.releaseLostGPU()
        h.parkGPU?.()
      })
      r.domElement.addEventListener('webglcontextrestored',()=>h.resetGPU())
      return {pose,paint,h,r,totals,warm:type=>h.warm(type,lens.uploadGeometry),close(){h.parkGPU?.();lens.releaseGPU();target.dispose();r.dispose();r.forceContextLoss();r.domElement.remove()}}
    }
    async function run(make,restores){
      const a=world(make),b=world(make),frames=[],calls=[]
      try{
        const types=[1,2,3],buffers=[]
        for(const type of types){
          const n=a.totals.up
          // The same CPU and prewarm paths used by the game. Include the
          // visible first draw, only the real draw can allocate index buffers.
          for(let i=0;i<5;i++)a.warm(type)
          a.pose(type,1/60);b.pose(type,1/60)
          const draw=a.paint()
          frames.push(draw.rgba);calls.push(draw.calls)
          b.paint()
          buffers.push(a.totals.up-n)
        }
        const pre=a.totals.freed,up=a.totals.up,peer={...b.totals}
        // Ordinary hidden models, e.g. a City overlay, stay resident.
        a.h.begin()
        const hidden=a.totals.freed-pre
        a.pose(3);a.paint()
        const ordinaryReupload=a.totals.up-up
        a.h.parkGPU?.()
        const parked=a.totals.freed-pre
        a.h.parkGPU?.()
        const doublePark=a.totals.freed-pre-parked
        const beforeReentry=a.totals.up,regrown=[]
        for(const type of [3,1,2]){
          const n=a.totals.up
          a.pose(type);regrown.push(compare(a.paint().rgba,frames[type-1]))
          buffers.push(a.totals.up-n)
        }
        const reentry=a.totals.up-beforeReentry
        b.pose(3)
        const otherDiff=compare(b.paint().rgba,frames[2])
        const peerDelta=[b.totals.up-peer.up,b.totals.freed-peer.freed]
        const reopened=a.totals.freed
        a.h.parkGPU?.()
        const nextExit=a.totals.freed-reopened
        let restored=null
        if(restores){
          a.pose(3);a.paint()
          const extension=a.r.getContext().getExtension('WEBGL_lose_context')
          if(!extension)throw Error('WEBGL_lose_context missing')
          const wait=event=>new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error(event+' did not fire')),7000)
            a.r.domElement.addEventListener(event,()=>{clearTimeout(timeout);resolve()},{once:true})
          })
          const lost=wait('webglcontextlost')
          extension.loseContext();await lost
          const ready=wait('webglcontextrestored')
          setTimeout(()=>extension.restoreContext(),50);await ready
          a.pose(3);restored=compare(a.paint().rgba,frames[2])
          const before=a.totals.freed
          a.h.parkGPU()
          if(a.totals.freed<=before)throw Error('Restored buffer generation did not release')
          // Throw on any accidental deletion of stale buffer names.
          if(a.r.getContext().getError())throw Error('Invalid release after context restore')
        }
        return {frames,calls,buffers,parked,doublePark,hidden,ordinaryReupload,regrown,otherDiff,peerDelta,reentry,nextExit,restored,
          painted:frames.map(frame=>compare(frame,new Uint8Array(frame.length).map((_,i)=>i%4===3?255:0)))}
      }finally{a.close();b.close()}
    }
    const before=baseline&&await run(baseline,false),after=await run(hangarView,true)
    const parity=before&&before.frames.map((p,i)=>compare(p,after.frames[i]))
    if(before)delete before.frames
    delete after.frames
    return {before,after,parity}
  },!!baseline)
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[])
  const {before,after,parity}=result
  assert(after.parked>300_000,'all three visible craft retained their buffers')
  assert.equal(after.nextExit,after.parked)
  assert.equal(after.reentry,after.parked)
  assert.equal(after.hidden,0)
  assert.equal(after.ordinaryReupload,0)
  assert.equal(after.doublePark,0)
  assert.deepEqual(after.regrown,[0,0,0])
  assert.deepEqual(after.peerDelta,[0,0])
  assert.equal(after.otherDiff,0)
  assert.equal(after.restored,0)
  assert(after.painted.every(n=>n>500))
  if(before){
    assert.equal(before.parked,0)
    assert.deepEqual(before.calls,after.calls)
    assert.deepEqual(before.buffers.slice(0,3),after.buffers.slice(0,3))
    assert.deepEqual(parity,[0,0,0])
  }
}finally{await browser?.close();await server.close()}
