import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route(url+'smoke-depth',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url+'smoke-depth')
  const rows=await page.evaluate(async()=>{
    const [T,{makeSkid,makeTyreSmoke,setTyreSmokeVolume},{makeSmokeDepth},{makeLens}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/skid.js'),import('/src/pc-smoke-depth.js'),import('/src/lens.js')])
    const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
    renderer.setClearColor(0,0)
    const gl=renderer.getContext(),scope=makeSmokeDepth(renderer),rows=[]
    let checks=0
    const status=gl.checkFramebufferStatus.bind(gl)
    gl.checkFramebufferStatus=(...args)=>{checks++;return status(...args)}
    const scene=new T.Scene()
    // Actual player smoke owner and remote ghost owner: both must join
    // the same copy without duplicating attachments or a scene pass.
    makeSkid(scene,(d,x,out)=>out.set(x,0,-d))
    const local=scene.children[1],remote=makeTyreSmoke(4)
    scene.add(remote)
    for(const mesh of [local,remote]){
      mesh.geometry.instanceCount=1
      mesh.geometry.attributes.origin.setXYZW(0,0,0,-6,1.35)
      mesh.geometry.attributes.params.setXYZW(0,.39,.72,1,.6)
      setTyreSmokeVolume(mesh,true,true,new T.Vector3())
    }
    const density=new T.DataTexture(new Uint8Array(64).fill(255),8,8,T.RedFormat)
    density.generateMipmaps=true;density.minFilter=T.LinearMipmapLinearFilter;density.magFilter=T.LinearFilter
    density.wrapS=density.wrapT=T.RepeatWrapping;density.needsUpdate=true
    local.material.uniforms.clouds.value=remote.material.uniforms.clouds.value=density
    const wall=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({color:0x000000}))
    scene.add(wall)
    const late=new T.Mesh(new T.PlaneGeometry(.2,.2),new T.MeshBasicMaterial({color:0x00ff00,transparent:true,depthWrite:false}))
    late.position.set(.38,.65,-2);late.renderOrder=10;scene.add(late)
    for(const [w,h] of [[320,180],[180,320]]){
      renderer.setSize(w,h)
      const camera=new T.PerspectiveCamera(54,w/h,.2,520)
      camera.setViewOffset(w,h,12,-7,w,h)
      const depth=new T.DepthTexture(w,h,T.UnsignedIntType)
      const target=new T.WebGLRenderTarget(w,h,{depthTexture:depth})
      function read(useDepth){
        renderer.setRenderTarget(target)
        if(useDepth)scope.begin(scene,camera,target)
        try{renderer.render(scene,camera)}finally{scope.end()}
        const bytes=new Uint8Array(w*h*4)
        renderer.readRenderTargetPixels(target,0,0,w,h,bytes)
        renderer.setRenderTarget(null)
        const x=Math.floor(w/2-12),y=Math.floor(h/2-7),i=(y*w+x)*4
        const score=bytes[i]+bytes[i+1]+bytes[i+2]
        let latePixels=0
        for(let j=0;j<bytes.length;j+=4)latePixels+=bytes[j+1]>240&&bytes[j]<5&&bytes[j+2]<5
        return {score,latePixels}
      }
      local.visible=remote.visible=false
      const start=scope.report(),idle=read(true),idleReport=scope.report()
      local.visible=true
      const values=[]
      for(const z of [-4.3,-5.4,-6.5,-7.7]){
        wall.position.z=z
        const old=read(false),now=read(true)
        values.push({z,old,now})
      }
      remote.visible=true
      const warmChecks=checks,before=scope.report().copies
      const both=read(true)
      const queriesForBoth=checks-warmChecks,copiesForBoth=scope.report().copies-before
      const live=[local.material.uniforms.smokeDepthLive.value,remote.material.uniforms.smokeDepthLive.value]
      const fallback=read(false)
      const cleared=[local.material.uniforms.smokeDepthLive.value,remote.material.uniforms.smokeDepthLive.value]
      const beforeScissor=scope.report().copies
      target.scissorTest=true
      const scissored=read(true)
      target.scissorTest=false
      const scissorCopies=scope.report().copies-beforeScissor
      const oversized=new T.WebGLRenderTarget(4096,4096,{depthTexture:new T.DepthTexture(4096,4096,T.UnsignedIntType)})
      scope.begin(scene,camera,oversized)
      const capped=scope.report()
      oversized.dispose()
      scope.release()
      const released=scope.report()
      // A refused private FBO is freed immediately and never retried every
      // frame. The source scene, late transparent mesh and target stay valid.
      const probe=gl.checkFramebufferStatus
      let failedChecks=0
      gl.checkFramebufferStatus=(...args)=>{failedChecks++;return gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT}
      let failed,failedAgain,failedReport
      try{failed=read(true);failedAgain=read(true);failedReport=scope.report()}finally{gl.checkFramebufferStatus=probe;scope.release()}
      target.dispose()
      // Real lens path owns exactly the same scope, leaves no persistent
      // binding after resolve, and skips all copies on compact/phone tiers.
      const lens=makeLens(renderer)
      lens.resize(w,h,'ultra','fxaa',true,true)
      lens.draw(scene,camera)
      const lensReport=lens.smokeDepthReport()
      lens.resize(w,h,'ultra','fxaa',false,false)
      lens.draw(scene,camera)
      const disabled=lens.smokeDepthReport()
      lens.releaseGPU()
      const compact=makeLens(renderer,{mobileSafePc:true})
      compact.resize(w,h,'ultra','fxaa',true,true)
      compact.draw(scene,camera)
      const phone=compact.smokeDepthReport();compact.releaseGPU()
      rows.push({w,h,start,idle,idleReport,values,both,queriesForBoth,copiesForBoth,live,fallback,cleared,scissored,scissorCopies,capped,released,failedChecks,failed,failedAgain,failedReport,lensReport,disabled,phone,error:gl.getError()})
      local.visible=remote.visible=false
    }
    density.dispose();scope.release()
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    renderer.dispose()
    return rows
  })
  console.log(JSON.stringify(rows))
  assert.deepEqual(errors,[])
  for(const row of rows){
    const [front,insideFront,insideBack,behind]=row.values
    assert.equal(front.now.score,0)
    assert.equal(insideFront.old.score,0);assert(insideFront.now.score>5)
    assert(insideBack.now.score>insideFront.now.score&&insideBack.now.score<insideBack.old.score)
    assert(Math.abs(behind.now.score-behind.old.score)<=2)
    assert(row.values.every(v=>v.old.latePixels>0&&v.now.latePixels===v.old.latePixels))
    assert.equal(row.start.allocatedPixels,0);assert.equal(row.idleReport.allocatedPixels,0)
    assert.equal(row.queriesForBoth,0);assert.equal(row.copiesForBoth,1);assert.deepEqual(row.live,[1,1]);assert.deepEqual(row.cleared,[0,0])
    assert.equal(row.scissorCopies,0);assert.deepEqual(row.scissored,row.fallback);assert.equal(row.capped.allocatedPixels,0)
    assert.equal(row.failedChecks,1);assert.deepEqual(row.failed,row.fallback);assert.deepEqual(row.failedAgain,row.fallback)
    assert.equal(row.failedReport.allocatedPixels,0)
    assert.equal(row.released.allocatedPixels,0);assert.equal(row.lensReport.copies,1)
    assert.equal(row.disabled.allocatedPixels,0);assert.equal(row.disabled.copies,1)
    assert.equal(row.phone.allocatedPixels,0);assert.equal(row.phone.copies,0);assert.equal(row.error,0)
  }
}finally{await browser?.close();await server.close()}
