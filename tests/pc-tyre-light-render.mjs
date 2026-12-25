// Fixed real GPU draws: compare full optical-depth integration with an
// otherwise identical diagnostic shader which transmits all incident light.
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
  await page.route(url+'tyre-light',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(url+'tyre-light')
  const rows=await page.evaluate(async()=>{
    const [T,{makeTyreSmoke,setTyreSmokeVolume},{tyreVolumeLitFragment,tyreVolumeFragment}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/skid.js'),import('/src/pc-tyre-volume.js')])
    const renderer=new T.WebGLRenderer({antialias:false})
    renderer.setClearColor(0,0)
    const gl=renderer.getContext(),scene=new T.Scene(),cases=[]
    const mesh=makeTyreSmoke(4);mesh.visible=true;mesh.geometry.instanceCount=1
    mesh.geometry.attributes.origin.setXYZW(0,0,0,-6,1.35)
    mesh.geometry.attributes.params.setXYZW(0,0,.72,1,.6)
    scene.add(mesh)
    const {material}=mesh,atlas=material.uniforms.clouds.value
    const constant=new T.DataTexture(new Uint8Array(64).fill(255),8,8,T.RedFormat)
    constant.generateMipmaps=true;constant.minFilter=T.LinearMipmapLinearFilter;constant.magFilter=T.LinearFilter
    constant.wrapS=constant.wrapT=T.RepeatWrapping;constant.needsUpdate=true
    const blocker=new T.Mesh(new T.PlaneGeometry(1.3,4),new T.MeshBasicMaterial({color:0x326e16}))
    blocker.position.set(-.65,0,-3);blocker.visible=false;scene.add(blocker)
    const control=tyreVolumeLitFragment.replace('return exp(-2.15*mist.x*dl*opticalDepth);','return 1.;')
    if(control===tyreVolumeLitFragment)throw Error('Missing secondary transmittance control')
    const same=(a,b)=>a.every((v,i)=>v===b[i])
    const rgbDiff=(a,b)=>{let n=0,peak=0,alpha=0;for(let i=0;i<a.length;i+=4){
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
      n+=d>0;peak=Math.max(peak,d);alpha+=a[i+3]!==b[i+3]
    }return {n,peak,alpha}}
    const switchShader=(source,sun)=>{
      if(material.fragmentShader!==source){material.fragmentShader=source;material.needsUpdate=true}
      material.uniforms.smokeSun={value:sun}
    }
    const right=new T.Vector3(1,0,0),left=new T.Vector3(-1,0,0),citySun=new T.Vector3(-.171,.19,-1).normalize()
    const zero=new T.Vector3()
    for(const [w,h] of [[320,180],[180,320]]){
      renderer.setSize(w,h)
      const target=new T.WebGLRenderTarget(w,h),camera=new T.PerspectiveCamera(54,w/h,.2,520)
      function read(){
        renderer.setRenderTarget(target);renderer.render(scene,camera)
        const bytes=new Uint8Array(w*h*4)
        renderer.readRenderTargetPixels(target,0,0,w,h,bytes)
        renderer.setRenderTarget(null)
        return bytes
      }
      material.uniforms.clouds.value=atlas
      setTyreSmokeVolume(mesh,false);const off=read()
      setTyreSmokeVolume(mesh,true);const compact=read()
      switchShader(tyreVolumeLitFragment,zero);const unlit=read()
      switchShader(tyreVolumeLitFragment,citySun);const textureCount=renderer.info.memory.textures
      const lit=read(),draws=renderer.info.render.calls,newTextures=renderer.info.memory.textures-textureCount
      switchShader(control,citySun);const clear=read()
      // Remove only the secondary light integration for this control; alpha
      // from the six-sample view ray must remain byte-identical.
      const atlasShadow=rgbDiff(lit,clear),atlasAlpha=rgbDiff(lit,compact).alpha
      switchShader(tyreVolumeLitFragment,citySun)
      blocker.visible=true;mesh.visible=false
      const occluder=read()
      mesh.visible=true;const covered=read()
      let protectedPixels=0,blockedChanged=0
      for(let i=0;i<covered.length;i+=4)if(occluder[i+3]>0){
        protectedPixels++
        if(covered[i]!==occluder[i]||covered[i+1]!==occluder[i+1]||covered[i+2]!==occluder[i+2]||covered[i+3]!==occluder[i+3])blockedChanged++
      }
      blocker.visible=false;setTyreSmokeVolume(mesh,true);const restoredVolume=read()
      setTyreSmokeVolume(mesh,false);const restoredOff=read()

      // Saturated 3D noise yields rho=max(0,1-|p|²), removing angular
      // texture asymmetry. Compare left/right extinction, not just phase.
      material.uniforms.clouds.value=constant
      setTyreSmokeVolume(mesh,true)
      switchShader(tyreVolumeLitFragment,right);const a=read()
      switchShader(control,right);const aClear=read()
      switchShader(tyreVolumeLitFragment,left);const b=read()
      switchShader(control,left);const bClear=read()
      let leftLoss=0,rightLoss=0,flipLeft=0,flipRight=0,n=0
      const centerX=(w-1)*.5
      for(let y=Math.floor(h*.44);y<Math.ceil(h*.56);y++)
        for(let x=0;x<w;x++){
          const dx=Math.abs(x-centerX)/h
          if(dx<.075||dx>.18)continue
          const i=4*(y*w+x)
          if(a[i+3]<25)continue
          if(x<centerX){leftLoss+=aClear[i]-a[i];flipLeft+=bClear[i]-b[i]}
          else {rightLoss+=aClear[i]-a[i];flipRight+=bClear[i]-b[i]}
          n++
        }
      cases.push({w,h,atlasShadow,atlasAlpha,protectedPixels,blockedChanged,newTextures,draws,
        noLightSame:same(unlit,compact),restoredVolume:same(restoredVolume,compact),restoredOff:same(restoredOff,off),
        clearAlpha:rgbDiff(a,aClear).alpha,flipAlpha:rgbDiff(a,b).alpha,leftLoss,rightLoss,flipLeft,flipRight,n,error:gl.getError()})
      target.dispose()
    }
    material.uniforms.clouds.value=atlas
    constant.dispose();mesh.geometry.dispose();mesh.material.dispose();blocker.geometry.dispose();blocker.material.dispose()
    renderer.dispose()
    return cases
  })
  console.log(JSON.stringify(rows))
  assert.deepEqual(errors,[])
  for(const row of rows){
    assert(row.atlasShadow.n>100&&row.atlasShadow.peak>=2)
    assert.equal(row.atlasShadow.alpha,0);assert.equal(row.atlasAlpha,0)
    assert.equal(row.clearAlpha,0);assert.equal(row.flipAlpha,0)
    assert(row.protectedPixels>1000&&row.blockedChanged===0)
    assert(row.leftLoss>row.rightLoss*1.25,JSON.stringify(row))
    assert(row.flipRight>row.flipLeft*1.25,JSON.stringify(row))
    assert.equal(row.noLightSame,true);assert.equal(row.restoredVolume,true);assert.equal(row.restoredOff,true)
    assert.equal(row.newTextures,0);assert.equal(row.draws,1);assert.equal(row.error,0)
  }
}finally{await browser?.close();await server.close()}
